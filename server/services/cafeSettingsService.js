import mongoose from 'mongoose';
import Tenant from '../models/Tenant.js';
import Branch from '../models/Branch.js';
import {
  BACKEND_THEME_PALETTES,
  THEME_ALIASES,
  VALID_APPEARANCES,
  VALID_THEMES,
} from '../config/themes.js';
import {
  decryptTenantCredentials,
  encryptTenantCredentials,
  isMaskedSecretPlaceholder,
  publicTenantSettings,
} from '../utils/tenantSecrets.js';
import { isLivePaymentKeyForbidden } from '../config/env.js';
import { bumpCacheVersion } from '../utils/cache.js';
import { emitCafeBrandingUpdated } from './socketServer.js';
import { validateTenantLogoAssetUrl } from '../utils/logoStorage.js';
import { runWithTenant } from '../utils/tenantContext.js';

const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;

export const normalizeThemeInput = (rawTheme) => {
  if (rawTheme === undefined || rawTheme === null) return undefined;
  const normalized = String(rawTheme).trim().toLowerCase();
  if (normalized === 'stone-grey' || normalized === 'stone_grey' || normalized === 'stone-slate') {
    return 'stone';
  }
  if (THEME_ALIASES[normalized]) {
    return THEME_ALIASES[normalized];
  }
  return normalized;
};

export const formatPaymentStatus = (encryptedCredentials) => {
  let credentials;
  try {
    credentials = decryptTenantCredentials(encryptedCredentials);
  } catch {
    credentials = { keyId: '', keySecret: '', webhookSecret: '' };
  }
  const keyId = credentials?.keyId || '';
  const hasKeySecret = Boolean(credentials?.keySecret);
  const hasWebhookSecret = Boolean(credentials?.webhookSecret);
  const configured = Boolean(keyId && hasKeySecret && hasWebhookSecret);
  return {
    keyId,
    configured,
    hasKeySecret,
    hasWebhookSecret,
  };
};

export const getPaymentGatewayStatus = async (cafeId) => {
  const tenant = await Tenant.findById(cafeId).select('+paymentCredentialsEncrypted').lean();
  if (!tenant) {
    const err = new Error('Café not found.');
    err.status = 404;
    err.code = 'TENANT_NOT_FOUND';
    throw err;
  }
  return {
    tenant: publicTenantSettings(tenant),
    payment: formatPaymentStatus(tenant.paymentCredentialsEncrypted),
  };
};

const createValidationError = (status, code, error, field) => {
  const err = new Error(error);
  err.status = status;
  err.code = code;
  if (field) err.field = field;
  return err;
};

/**
 * Updates ONLY appearance & branding fields for the authenticated cafe.
 * Never reads, validates, or modifies payment credentials.
 */
export const applyAppearanceSettings = async ({ cafeId, payload = {} }) => {
  const patch = {};

  const rawName =
    payload.cafeDisplayName !== undefined
      ? payload.cafeDisplayName
      : (payload.cafeName !== undefined ? payload.cafeName : payload.name);
  if (rawName !== undefined) {
    const trimmedName = String(rawName || '').trim();
    if (!trimmedName || trimmedName.length > 100) {
      throw createValidationError(400, 'VALIDATION_ERROR', 'Café name must be between 1 and 100 characters.', 'cafeName');
    }
    patch.name = trimmedName;
    patch['settings.cafeName'] = trimmedName;
    patch['branding.cafeDisplayName'] = trimmedName;
  }

  if (payload.tagline !== undefined) {
    const cleanTagline = String(payload.tagline || '').trim().slice(0, 200);
    patch['settings.tagline'] = cleanTagline;
    patch['branding.tagline'] = cleanTagline;
  }

  const rawLogo = payload.logo !== undefined ? payload.logo : payload.logoUrl;
  if (rawLogo !== undefined) {
    const checkedLogo = validateTenantLogoAssetUrl(rawLogo, cafeId);
    if (!checkedLogo.valid) {
      throw createValidationError(
        checkedLogo.status || 400,
        checkedLogo.code || 'VALIDATION_ERROR',
        checkedLogo.error,
        'logoUrl'
      );
    }
    patch['settings.logoUrl'] = checkedLogo.url;
    patch['branding.logo'] = checkedLogo.url;
    if (checkedLogo.url) {
      patch['branding.logoConfig.type'] = 'custom';
      patch['branding.logoConfig.imageUrl'] = checkedLogo.url;
    }
  }

  let normalizedTheme;
  if (payload.theme !== undefined) {
    normalizedTheme = normalizeThemeInput(payload.theme);
    if (!VALID_THEMES.includes(normalizedTheme)) {
      throw createValidationError(400, 'INVALID_THEME', `Theme must be one of: ${VALID_THEMES.join(', ')}`, 'theme');
    }
    patch['branding.theme'] = normalizedTheme;
    if (normalizedTheme === 'custom') {
      patch['branding.useCustomPrimary'] = true;
    } else {
      const palette = BACKEND_THEME_PALETTES[normalizedTheme];
      patch['branding.primaryColor'] = palette.primaryColor;
      patch['settings.primaryColor'] = palette.primaryColor;
      patch['settings.secondaryColor'] = palette.secondaryColor;
      patch['settings.backgroundColor'] = palette.backgroundColor;
      patch['settings.accentColor'] = palette.accentColor;
      patch['branding.useCustomPrimary'] = false;
    }
  }

  if (payload.primaryColor !== undefined) {
    const hex = String(payload.primaryColor || '').trim().toUpperCase();
    if (!HEX_COLOR_RE.test(hex)) {
      throw createValidationError(400, 'VALIDATION_ERROR', 'Primary color must be a six-digit hex color.', 'primaryColor');
    }
    patch['branding.primaryColor'] = hex;
    patch['settings.primaryColor'] = hex;
    if (normalizedTheme === 'custom') {
      patch['branding.useCustomPrimary'] = true;
    } else if (normalizedTheme && BACKEND_THEME_PALETTES[normalizedTheme]) {
      const presetHex = BACKEND_THEME_PALETTES[normalizedTheme].primaryColor.toUpperCase();
      if (payload.useCustomPrimary === undefined) {
        patch['branding.useCustomPrimary'] = hex !== presetHex;
      }
    } else if (payload.useCustomPrimary === undefined) {
      patch['branding.useCustomPrimary'] = true;
    }
  }

  if (payload.useCustomPrimary !== undefined) {
    patch['branding.useCustomPrimary'] =
      normalizedTheme === 'custom' ? true : Boolean(payload.useCustomPrimary);
  }

  if (payload.secondaryColor !== undefined) {
    const hex = String(payload.secondaryColor || '').trim();
    if (!HEX_COLOR_RE.test(hex)) {
      throw createValidationError(400, 'VALIDATION_ERROR', 'Secondary color must be a six-digit hex color.', 'secondaryColor');
    }
    patch['settings.secondaryColor'] = hex;
  }

  if (payload.backgroundColor !== undefined) {
    const hex = String(payload.backgroundColor || '').trim();
    if (!HEX_COLOR_RE.test(hex)) {
      throw createValidationError(400, 'VALIDATION_ERROR', 'Background color must be a six-digit hex color.', 'backgroundColor');
    }
    patch['settings.backgroundColor'] = hex;
  }

  if (payload.accentColor !== undefined) {
    const hex = String(payload.accentColor || '').trim();
    if (!HEX_COLOR_RE.test(hex)) {
      throw createValidationError(400, 'VALIDATION_ERROR', 'Accent color must be a six-digit hex color.', 'accentColor');
    }
    patch['settings.accentColor'] = hex;
  }

  const rawAppearance = payload.appearance !== undefined ? payload.appearance : payload.appearanceMode;
  if (rawAppearance !== undefined) {
    const normalizedAppearance = String(rawAppearance || '').trim().toLowerCase();
    if (!VALID_APPEARANCES.includes(normalizedAppearance)) {
      throw createValidationError(
        400,
        'INVALID_APPEARANCE',
        `Appearance must be one of: ${VALID_APPEARANCES.join(', ')}`,
        'appearance'
      );
    }
    patch['branding.appearance'] = normalizedAppearance;
  }

  if (payload.wizardProgress && typeof payload.wizardProgress === 'object') {
    if (Array.isArray(payload.wizardProgress.completedSteps)) {
      patch['settings.wizardProgress.completedSteps'] = payload.wizardProgress.completedSteps.map(String);
    }
    if (payload.wizardProgress.currentStep) {
      patch['settings.wizardProgress.currentStep'] = String(payload.wizardProgress.currentStep);
    }
  }

  // Optional branch name update scoped strictly to the authenticated café
  if (payload.branchId && payload.branchName !== undefined) {
    if (!mongoose.isValidObjectId(payload.branchId)) {
      throw createValidationError(400, 'VALIDATION_ERROR', 'Invalid branch ID.', 'branchId');
    }
    const cleanBranchName = String(payload.branchName || '').trim().slice(0, 100);
    if (!cleanBranchName) {
      throw createValidationError(400, 'VALIDATION_ERROR', 'Branch name cannot be empty.', 'branchName');
    }
    const updatedBranch = await runWithTenant(cafeId, async () =>
      Branch.findOneAndUpdate(
        { _id: payload.branchId },
        { $set: { name: cleanBranchName } },
        { new: true }
      ).lean()
    );
    if (!updatedBranch) {
      throw createValidationError(404, 'BRANCH_NOT_FOUND', 'Branch not found for this café.', 'branchId');
    }
  }

  const updatedTenant = Object.keys(patch).length > 0
    ? await Tenant.findByIdAndUpdate(cafeId, { $set: patch }, { new: true, runValidators: true }).lean()
    : await Tenant.findById(cafeId).lean();

  if (!updatedTenant) {
    throw createValidationError(404, 'TENANT_NOT_FOUND', 'Café not found.');
  }

  await bumpCacheVersion('cafe', 'global');
  const serialized = publicTenantSettings(updatedTenant);
  emitCafeBrandingUpdated(cafeId, serialized.branding);

  return {
    success: true,
    cafeId: serialized.id,
    branding: serialized.branding,
    tenant: serialized,
  };
};

/**
 * Validates and prepares $set patch fields for Payment Gateway credentials.
 * Preserves existing encrypted secrets unless explicitly cleared, replaced, or Key ID changes.
 */
export const buildPaymentCredentialPatch = ({ existingEncrypted, paymentInput }) => {
  if (paymentInput === undefined || paymentInput === null || typeof paymentInput !== 'object') {
    return {};
  }

  let existingCredentials;
  try {
    existingCredentials = decryptTenantCredentials(existingEncrypted) || {};
  } catch {
    // Ignore an invalid or missing encrypted value and treat it as unconfigured.
  }
  existingCredentials ||= {};

  const rawKeyId = paymentInput.keyId !== undefined ? String(paymentInput.keyId).trim() : undefined;
  const trimmedSecret = paymentInput.keySecret !== undefined ? String(paymentInput.keySecret).trim() : undefined;
  const trimmedWebhook = paymentInput.webhookSecret !== undefined ? String(paymentInput.webhookSecret).trim() : undefined;

  // Treat masked UI placeholder text (e.g. "••••••••") as unedited/omitted so it never overwrites secrets
  const rawKeySecret = isMaskedSecretPlaceholder(trimmedSecret) ? undefined : trimmedSecret;
  const rawWebhookSecret = isMaskedSecretPlaceholder(trimmedWebhook) ? undefined : trimmedWebhook;

  const clearing =
    paymentInput.clear === true ||
    paymentInput.disconnect === true ||
    (rawKeyId === '' && (rawKeySecret === '' || rawKeySecret === undefined) && (rawWebhookSecret === '' || rawWebhookSecret === undefined) && !paymentInput.preserveExisting);

  if (clearing) {
    return { paymentCredentialsEncrypted: '' };
  }

  const shouldPreserve = Boolean(paymentInput.preserveExisting);
  const finalKeyId = rawKeyId !== undefined && rawKeyId !== ''
    ? rawKeyId
    : (shouldPreserve ? (existingCredentials.keyId || '') : (rawKeyId || ''));

  const isChangingKey = Boolean(
    rawKeyId !== undefined &&
    existingCredentials.keyId &&
    rawKeyId !== existingCredentials.keyId
  );

  const canReuseExisting = shouldPreserve && !isChangingKey;

  const finalKeySecret = (rawKeySecret !== undefined && rawKeySecret !== '')
    ? rawKeySecret
    : (canReuseExisting ? (existingCredentials.keySecret || '') : '');

  const finalWebhookSecret = (rawWebhookSecret !== undefined && rawWebhookSecret !== '')
    ? rawWebhookSecret
    : (canReuseExisting ? (existingCredentials.webhookSecret || '') : '');

  if (!finalKeyId) {
    throw createValidationError(400, 'VALIDATION_ERROR', 'Razorpay Key ID is required when configuring payments.', 'keyId');
  }
  if (!/^rzp_(?:test|live)_[a-zA-Z0-9]+$/.test(finalKeyId)) {
    throw createValidationError(400, 'VALIDATION_ERROR', 'Razorpay Key ID must start with rzp_test_ or rzp_live_.', 'keyId');
  }
  if (isLivePaymentKeyForbidden(finalKeyId)) {
    throw createValidationError(
      400,
      'VALIDATION_ERROR',
      'Live Razorpay keys (rzp_live_*) cannot be configured in staging or test payment mode.',
      'keyId'
    );
  }
  if (!finalKeySecret) {
    throw createValidationError(400, 'VALIDATION_ERROR', 'Razorpay Key Secret is required when configuring payments.', 'keySecret');
  }
  if (!finalWebhookSecret) {
    throw createValidationError(400, 'VALIDATION_ERROR', 'Razorpay Webhook Secret is required when configuring payments.', 'webhookSecret');
  }

  return {
    paymentCredentialsEncrypted: encryptTenantCredentials({
      keyId: finalKeyId,
      keySecret: finalKeySecret,
      webhookSecret: finalWebhookSecret,
    }),
  };
};

/**
 * Updates ONLY payment gateway credentials for the authenticated cafe.
 * Never touches appearance/theme/general fields.
 */
export const applyPaymentGatewaySettings = async ({ cafeId, paymentPayload, wizardProgress }) => {
  const existingTenant = await Tenant.findById(cafeId).select('+paymentCredentialsEncrypted').lean();
  if (!existingTenant) {
    throw createValidationError(404, 'TENANT_NOT_FOUND', 'Café not found.');
  }

  const patch = buildPaymentCredentialPatch({
    existingEncrypted: existingTenant.paymentCredentialsEncrypted,
    paymentInput: paymentPayload || {},
  });

  if (wizardProgress && typeof wizardProgress === 'object') {
    if (Array.isArray(wizardProgress.completedSteps)) {
      patch['settings.wizardProgress.completedSteps'] = wizardProgress.completedSteps.map(String);
    }
    if (wizardProgress.currentStep) {
      patch['settings.wizardProgress.currentStep'] = String(wizardProgress.currentStep);
    }
  }

  const updatedTenant = Object.keys(patch).length > 0
    ? await Tenant.findByIdAndUpdate(cafeId, { $set: patch }, { new: true, runValidators: true }).select('+paymentCredentialsEncrypted').lean()
    : existingTenant;

  await bumpCacheVersion('paymentConfig', cafeId);

  return {
    success: true,
    cafeId: String(updatedTenant._id),
    tenant: publicTenantSettings(updatedTenant),
    payment: formatPaymentStatus(updatedTenant.paymentCredentialsEncrypted),
  };
};
