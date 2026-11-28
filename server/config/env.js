/**
 * Production Environment Configuration Validator
 * Refuses server startup when running in production with unsafe or default credentials.
 */

const warnedMessages = new Set();
const warnOnce = (message) => {
  if (warnedMessages.has(message)) return;
  warnedMessages.add(message);
  console.warn(message);
};

export const isStagingEnvironment = (env = process.env) => {
  const appEnv = String(env.APP_ENV || env.ENVIRONMENT || '').trim().toLowerCase();
  const nodeEnv = String(env.NODE_ENV || '').trim().toLowerCase();
  return (
    appEnv === 'staging' ||
    appEnv === 'stage' ||
    nodeEnv === 'staging' ||
    env.IS_STAGING === 'true' ||
    /staging/i.test(String(env.RENDER_SERVICE_NAME || ''))
  );
};

export const isExplicitTestPaymentMode = (env = process.env) => {
  const rawPaymentMode = String(env.PAYMENT_MODE || '').trim().toLowerCase();
  return (
    rawPaymentMode === 'test' ||
    env.ALLOW_TEST_PAYMENTS === 'true' ||
    env.ALLOW_TEST_KEYS === 'true' ||
    env.DEMO_PAYMENTS_ENABLED === 'true'
  );
};

export const isLivePaymentKeyForbidden = (keyId, env = process.env) =>
  String(keyId || '').trim().startsWith('rzp_live_') &&
  (isStagingEnvironment(env) || isExplicitTestPaymentMode(env));

export const isPaymentsEnabled = (env = process.env) => {
  const mode = String(env.PAYMENT_MODE || '').trim().toLowerCase();
  if (mode === 'disabled') return false;
  if (env.PAYMENTS_ENABLED === 'false' || env.ENABLE_PAYMENTS === 'false') return false;
  return true;
};

export const validateEnv = (env = process.env) => {
  if (isLivePaymentKeyForbidden(env.RAZORPAY_KEY_ID, env) && env.NODE_ENV !== 'production') {
    const err = new Error(
      '[Brewhaus Config Error] Refusing to boot: live Razorpay credentials (rzp_live_*) are forbidden in staging or test payment mode.'
    );
    err.code = 'UNSAFE_PRODUCTION_CONFIG';
    err.errors = [err.message];
    throw err;
  }

  if (env.NODE_ENV !== 'production') {
    return { valid: true, errors: [] };
  }

  const errors = [];

  // 1. JWT_SECRET
  const jwtSecret = env.JWT_SECRET || '';
  if (!jwtSecret || jwtSecret.length < 32) {
    errors.push('JWT_SECRET is required and must be at least 32 characters long.');
  } else if (jwtSecret === 'your_jwt_secret_here_min_32_chars') {
    errors.push('JWT_SECRET cannot be the default placeholder value from .env.example.');
  }

  // 2. TABLE_QR_SECRET (falls back to JWT_SECRET if not explicitly set)
  const tableQrSecret = env.TABLE_QR_SECRET || env.JWT_SECRET || '';
  if (!tableQrSecret || tableQrSecret.length < 32) {
    errors.push('TABLE_QR_SECRET (or JWT_SECRET) is required and must be at least 32 characters long.');
  } else if (tableQrSecret === 'your_table_qr_signing_secret_min_32_chars') {
    errors.push('TABLE_QR_SECRET cannot be the default placeholder value from .env.example.');
  }

  // 3. TENANT_CREDENTIALS_ENCRYPTION_KEY (falls back to JWT_SECRET if not explicitly set)
  const tenantKey = env.TENANT_CREDENTIALS_ENCRYPTION_KEY || env.JWT_SECRET || '';
  if (!tenantKey || tenantKey.length < 32) {
    errors.push('TENANT_CREDENTIALS_ENCRYPTION_KEY (or JWT_SECRET) is required and must be at least 32 characters long.');
  } else if (tenantKey === 'replace_with_32_byte_base64_key') {
    errors.push('TENANT_CREDENTIALS_ENCRYPTION_KEY cannot be the default placeholder value from .env.example.');
  }

  // 4. SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD (optional bootstrap pair)
  // These are only used to create the first platform super admin when the
  // SuperAdmin collection is empty. Existing platform admins can still sign in
  // when the pair is omitted, so missing bootstrap credentials must not stop the
  // API from booting. When either value is provided, both must be valid.
  const superAdminEmail = String(env.SUPER_ADMIN_EMAIL || '').trim();
  const superAdminPassword = String(env.SUPER_ADMIN_PASSWORD || '');
  const hasSuperAdminEmail = Boolean(superAdminEmail);
  const hasSuperAdminPassword = Boolean(superAdminPassword);

  if (!hasSuperAdminEmail && !hasSuperAdminPassword) {
    warnOnce(
      '[Brewhaus Config Warning] SUPER_ADMIN_EMAIL/SUPER_ADMIN_PASSWORD are not configured. ' +
      'First-time super-admin auto-bootstrap is disabled; existing platform admins can still sign in.'
    );
  } else if (!hasSuperAdminEmail || !hasSuperAdminPassword) {
    errors.push('SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD must be configured together, or both omitted.');
  } else {
    if (!superAdminEmail.includes('@') || !superAdminEmail.includes('.')) {
      errors.push('SUPER_ADMIN_EMAIL must be a valid email address.');
    }
    if (superAdminPassword.length < 8) {
      errors.push('SUPER_ADMIN_PASSWORD must be at least 8 characters long.');
    } else if (['password', 'admin', 'superadmin', '12345678', 'SuperAdmin123!', 'SuperAdminTestPass123!'].includes(superAdminPassword)) {
      errors.push('SUPER_ADMIN_PASSWORD cannot be a weak or example default password.');
    }
  }

  // 5. MONGO_URI
  const mongoUri = env.MONGO_URI || '';
  if (!mongoUri) {
    errors.push('MONGO_URI is required in production.');
  } else if (mongoUri.includes('<username>') || mongoUri.includes('<password>') || mongoUri.includes('<cluster>')) {
    errors.push('MONGO_URI cannot contain placeholder values (<username>, <password>, <cluster>) from .env.example.');
  }

  // 6. REDIS_URL (optional: in-memory store and pub/sub fallback enabled when omitted)
  const redisUrl = env.REDIS_URL || '';
  if (!redisUrl) {
    if (env.REQUIRE_REDIS === 'true') {
      errors.push('REDIS_URL is required in production when REQUIRE_REDIS=true.');
    } else {
      warnOnce('[Brewhaus Config Warning] REDIS_URL is not configured. Running with in-memory stores for rate limiting and live updates.');
    }
  }

  // 7. CORS Origins
  const clientUrl = env.CLIENT_URL || '';
  const allowedOrigins = env.STAGING_ALLOWED_ORIGINS || env.ALLOWED_ORIGINS || '';
  if (!clientUrl && !allowedOrigins) {
    errors.push('CORS origins are required in production (CLIENT_URL must be configured).');
  }

  // 8. Razorpay Keys & Payment Mode Policy
  const razorpayKeyId = env.RAZORPAY_KEY_ID || '';
  const razorpayKeySecret = env.RAZORPAY_KEY_SECRET || '';
  const rawPaymentMode = String(env.PAYMENT_MODE || '').trim().toLowerCase();

  // Validate explicit payment mode format if supplied
  if (rawPaymentMode && !['live', 'test', 'disabled'].includes(rawPaymentMode)) {
    errors.push(`PAYMENT_MODE must be either 'live', 'test', or 'disabled'. Received: '${rawPaymentMode}'.`);
  }

  const isPaymentsDisabled = !isPaymentsEnabled(env);

  // Explicit test/sandbox mode requires deliberate opt-in.
  // Hosting on Render or Vercel must NEVER automatically authorize test payment credentials!
  const isExplicitTestMode = isExplicitTestPaymentMode(env);
  const isStagingEnv = isStagingEnvironment(env);

  if (rawPaymentMode === 'live' && env.ALLOW_TEST_PAYMENTS === 'true') {
    errors.push("Conflicting payment configuration: PAYMENT_MODE is set to 'live' but ALLOW_TEST_PAYMENTS is 'true'.");
  }

  if (rawPaymentMode === 'live' && isPaymentsDisabled) {
    errors.push("Conflicting payment configuration: PAYMENT_MODE is set to 'live' but payments are disabled (PAYMENTS_ENABLED=false).");
  }

  if (rawPaymentMode === 'test' && isPaymentsDisabled) {
    errors.push("Conflicting payment configuration: PAYMENT_MODE is set to 'test' but payments are disabled (PAYMENTS_ENABLED=false).");
  }

  if (isPaymentsDisabled) {
    warnOnce(
      '[Brewhaus Config Warning] Online payments are intentionally disabled (PAYMENT_MODE=disabled or PAYMENTS_ENABLED=false). ' +
      'Payment creation and verification endpoints will safely reject requests with 503 Service Unavailable.'
    );
  } else {
    if (!razorpayKeyId) {
      if (!isExplicitTestMode) {
        errors.push('RAZORPAY_KEY_ID is required in production when online payments are enabled. To run without payments, set PAYMENT_MODE=disabled or PAYMENTS_ENABLED=false.');
      } else {
        warnOnce('[Brewhaus Config Warning] RAZORPAY_KEY_ID is missing. Online payments will be disabled in test mode.');
      }
    } else if (razorpayKeyId.startsWith('rzp_test_')) {
      if (!isExplicitTestMode) {
        errors.push('RAZORPAY_KEY_ID must be a live key in production (cannot start with rzp_test_). For isolated staging or sandbox testing, set PAYMENT_MODE=test or ALLOW_TEST_PAYMENTS=true.');
      } else {
        warnOnce('[Brewhaus Config Warning] Running in production with Razorpay TEST key (rzp_test_...). Sandbox payments enabled.');
      }
    } else if (isLivePaymentKeyForbidden(razorpayKeyId, env) || (razorpayKeyId.startsWith('rzp_live_') && (isStagingEnv || isExplicitTestMode))) {
      errors.push('RAZORPAY_KEY_ID cannot be a live key (rzp_live_*) in staging or test payment mode.');
    } else if (razorpayKeyId.includes('xxxx') || razorpayKeyId.includes('placeholder')) {
      errors.push('RAZORPAY_KEY_ID cannot contain placeholder characters (xxxx).');
    }

    if (!razorpayKeySecret) {
      if (!isExplicitTestMode) {
        errors.push('RAZORPAY_KEY_SECRET is required in production when online payments are enabled. To run without payments, set PAYMENT_MODE=disabled or PAYMENTS_ENABLED=false.');
      } else {
        warnOnce('[Brewhaus Config Warning] RAZORPAY_KEY_SECRET is missing. Online payments will be disabled in test mode.');
      }
    } else if (
      razorpayKeySecret === 'your_razorpay_secret' ||
      razorpayKeySecret === 'placeholder_secret'
    ) {
      errors.push('RAZORPAY_KEY_SECRET cannot be a placeholder secret in production.');
    } else if (razorpayKeySecret.startsWith('test_')) {
      if (!isExplicitTestMode) {
        errors.push('RAZORPAY_KEY_SECRET cannot be a test secret in live production mode (set PAYMENT_MODE=test or ALLOW_TEST_PAYMENTS=true for sandbox/testing).');
      } else {
        warnOnce('[Brewhaus Config Warning] Running with Razorpay test secret. Sandbox payments enabled.');
      }
    }

    // Key and Secret consistency check: both live or both test
    if (razorpayKeyId && razorpayKeySecret) {
      const keyIsTest = razorpayKeyId.startsWith('rzp_test_');
      const secretIsTest = razorpayKeySecret.startsWith('test_');
      if (!isExplicitTestMode && (keyIsTest || secretIsTest)) {
        errors.push('Test credentials (rzp_test_ / test_) cannot be used in live production payment mode.');
      }
    }
  }

  if (errors.length > 0) {
    const message =
      `[Brewhaus Production Config Error] Refusing to boot with unsafe configuration. Found ${errors.length} violation(s):\n` +
      errors.map((err, i) => `  ${i + 1}. ${err}`).join('\n');
    const error = new Error(message);
    error.code = 'UNSAFE_PRODUCTION_CONFIG';
    error.errors = errors;
    throw error;
  }

  return { valid: true, errors: [] };
};

export default validateEnv;
