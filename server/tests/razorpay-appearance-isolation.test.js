import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = process.env.MONGO_TEST_URI || `mongodb://127.0.0.1:27017/cafe_razorpay_appearance_${process.pid}`;
process.env.JWT_SECRET ||= 'integration-test-jwt-secret-with-more-than-32-bytes';
process.env.TABLE_QR_SECRET ||= 'integration-test-table-qr-secret-with-32-bytes';
process.env.TENANT_CREDENTIALS_ENCRYPTION_KEY ||= Buffer.alloc(32, 31).toString('base64');

const { default: Tenant } = await import('../models/Tenant.js');
const { default: User } = await import('../models/User.js');
const { createAccessToken } = await import('../utils/authTokens.js');
const { decryptTenantCredentials } = await import('../utils/tenantSecrets.js');
const { runWithSystemTenantAccess, runWithTenant } = await import('../utils/tenantContext.js');
const { createApp } = await import('../index.js');

test('Razorpay Credentials & Appearance Settings Isolation Suite', async (t) => {
  if (mongoose.connection.readyState !== 1) {
    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 5000 });
  }

  const app = createApp();
  let server;
  let baseUrl;

  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });

  t.after(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase().catch(() => {});
      await mongoose.connection.close();
    }
  });

  const cafeA = await runWithSystemTenantAccess(() =>
    Tenant.create({
      name: 'Royal Cafe',
      slug: `royal-${Date.now()}`,
      status: 'active',
      plan: 'starter',
      settings: { cafeName: 'Royal Cafe' },
    })
  );
  const cafeB = await runWithSystemTenantAccess(() =>
    Tenant.create({
      name: 'Velvet Cafe',
      slug: `velvet-${Date.now()}`,
      status: 'active',
      plan: 'starter',
      settings: { cafeName: 'Velvet Cafe' },
    })
  );

  const ownerA = await runWithTenant(cafeA._id, () =>
    User.create({
      tenantId: cafeA._id,
      name: 'Owner A',
      email: `owner-a-${Date.now()}@royal.test`,
      password: 'hashed-password-test',
      role: 'owner',
    })
  );
  const ownerB = await runWithTenant(cafeB._id, () =>
    User.create({
      tenantId: cafeB._id,
      name: 'Owner B',
      email: `owner-b-${Date.now()}@velvet.test`,
      password: 'hashed-password-test',
      role: 'owner',
    })
  );

  const tokenA = createAccessToken(ownerA._id, cafeA._id, { role: 'owner' });
  const tokenB = createAccessToken(ownerB._id, cafeB._id, { role: 'owner' });

  const requestAs = async (token, path, options = {}) => {
    const res = await fetch(`${baseUrl}${path}`, {
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(options.headers || {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    const data = await res.json().catch(() => null);
    return { status: res.status, data };
  };

  await t.test('TEST 1 & 7: Connecting Razorpay requires secret only on payment setup, and encrypts credentials', async () => {
    const missingSecretRes = await requestAs(tokenA, '/api/cafe/settings/payment-gateway', {
      method: 'PATCH',
      body: {
        keyId: 'rzp_test_CafeAKey123',
        keySecret: '',
        webhookSecret: 'webhook_A_1',
      },
    });
    assert.equal(missingSecretRes.status, 400);
    assert.equal(missingSecretRes.data?.field, 'keySecret');
    assert.match(missingSecretRes.data?.error, /Razorpay Key Secret is required when configuring payments/i);

    const connectRes = await requestAs(tokenA, '/api/cafe/settings/payment-gateway', {
      method: 'PATCH',
      body: {
        keyId: 'rzp_test_CafeAKey123',
        keySecret: 'secret_A_initial',
        webhookSecret: 'webhook_A_initial',
      },
    });
    assert.equal(connectRes.status, 200);
    assert.equal(connectRes.data?.payment?.configured, true);
    assert.equal(connectRes.data?.payment?.keyId, 'rzp_test_CafeAKey123');
    assert.equal(connectRes.data?.payment?.keySecret, undefined);
    assert.equal(connectRes.data?.payment?.webhookSecret, undefined);
  });

  await t.test('TEST 1, 2 & 3: Saving stone-grey theme and light/dark appearance succeeds and preserves encrypted Razorpay secrets', async () => {
    const beforeDoc = await Tenant.findById(cafeA._id).select('+paymentCredentialsEncrypted').lean();

    const themeRes = await requestAs(tokenA, '/api/cafe/settings/appearance', {
      method: 'PATCH',
      body: {
        theme: 'stone-grey',
        appearanceMode: 'light',
        primaryColor: '#374151',
        secondaryColor: '#6B7280',
        backgroundColor: '#F3F4F6',
        accentColor: '#9CA3AF',
      },
    });
    assert.equal(themeRes.status, 200);
    assert.equal(themeRes.data?.branding?.theme, 'stone');
    assert.equal(themeRes.data?.branding?.appearance, 'light');
    assert.equal(themeRes.data?.branding?.primaryColor, '#374151');

    const darkRes = await requestAs(tokenA, '/api/cafe/settings/appearance', {
      method: 'PATCH',
      body: {
        theme: 'ocean',
        appearanceMode: 'dark',
      },
    });
    assert.equal(darkRes.status, 200);
    assert.equal(darkRes.data?.branding?.theme, 'ocean');
    assert.equal(darkRes.data?.branding?.appearance, 'dark');

    // Verify encrypted payment credentials remained completely untouched
    const afterDoc = await Tenant.findById(cafeA._id).select('+paymentCredentialsEncrypted').lean();
    assert.equal(afterDoc.paymentCredentialsEncrypted, beforeDoc.paymentCredentialsEncrypted);

    const statusRes = await requestAs(tokenA, '/api/cafe/settings/payment-gateway');
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.data?.payment?.configured, true);
    assert.equal(statusRes.data?.payment?.keyId, 'rzp_test_CafeAKey123');
    assert.equal(statusRes.data?.payment?.hasKeySecret, true);
    assert.equal(statusRes.data?.payment?.hasWebhookSecret, true);
  });

  await t.test('TEST 3 & 5: Legacy PUT /api/tenant/settings with preserveExisting + empty/masked secrets never triggers missing secret error or overwrites ciphertext', async () => {
    const legacySave = await requestAs(tokenA, '/api/tenant/settings', {
      method: 'PUT',
      body: {
        settings: {
          cafeName: 'Royal Cafe',
          currency: 'INR',
          timezone: 'Asia/Kolkata',
          taxRate: 5,
          primaryColor: '#374151',
          accentColor: '#9CA3AF',
        },
        payment: {
          keyId: 'rzp_test_CafeAKey123',
          keySecret: '••••••••••••••••',
          webhookSecret: '',
          preserveExisting: true,
        },
      },
    });
    assert.equal(legacySave.status, 200);
    assert.equal(legacySave.data?.payment?.configured, true);

    // Intentionally replace Key Secret while preserving existing Webhook Secret
    const rotateSecretRes = await requestAs(tokenA, '/api/cafe/settings/payment-gateway', {
      method: 'PATCH',
      body: {
        keyId: 'rzp_test_CafeAKey123',
        keySecret: 'secret_A_rotated',
        preserveExisting: true,
      },
    });
    assert.equal(rotateSecretRes.status, 200);
    const updatedDoc = await Tenant.findById(cafeA._id).select('+paymentCredentialsEncrypted').lean();
    const decrypted = decryptTenantCredentials(updatedDoc.paymentCredentialsEncrypted);
    assert.equal(decrypted.keySecret, 'secret_A_rotated');
    assert.equal(decrypted.webhookSecret, 'webhook_A_initial');
  });

  await t.test('TEST 4: Changing themes repeatedly persists selected theme across reloads', async () => {
    for (const theme of ['purple', 'rose', 'emerald', 'stone-grey']) {
      const saveRes = await requestAs(tokenA, '/api/cafe/settings/appearance', {
        method: 'PATCH',
        body: { theme, appearanceMode: theme === 'stone-grey' ? 'dark' : 'light' },
      });
      assert.equal(saveRes.status, 200);
    }
    const reloadRes = await requestAs(tokenA, '/api/cafe/profile');
    assert.equal(reloadRes.status, 200);
    assert.equal(reloadRes.data?.branding?.theme, 'stone');
    assert.equal(reloadRes.data?.branding?.appearance, 'dark');
  });

  await t.test('TEST 6: Multi-cafe credential and appearance isolation between Cafe A and Cafe B', async () => {
    // Configure distinct payment credentials for Cafe B
    const resB = await requestAs(tokenB, '/api/cafe/settings/payment-gateway', {
      method: 'PATCH',
      body: {
        keyId: 'rzp_test_CafeBKey999',
        keySecret: 'secret_B_only',
        webhookSecret: 'webhook_B_only',
      },
    });
    assert.equal(resB.status, 200);

    // Owner A tries to spoof Cafe B ID in header
    const spoofRes = await requestAs(tokenA, '/api/cafe/settings/appearance', {
      method: 'PATCH',
      headers: { 'X-Cafe-Id': String(cafeB._id) },
      body: { theme: 'sunset' },
    });
    assert.equal(spoofRes.status, 403);

    // Verify Cafe B's credentials and theme remain completely unaffected by Cafe A
    const statusB = await requestAs(tokenB, '/api/cafe/settings/payment-gateway');
    assert.equal(statusB.status, 200);
    assert.equal(statusB.data?.payment?.keyId, 'rzp_test_CafeBKey999');
    assert.equal(statusB.data?.tenant?.branding?.theme, 'emerald');
  });
});
