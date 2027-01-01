import crypto from 'crypto';
import { normalizeCafeBranding } from '../config/themes.js';

const getKey = () => {
  const value = process.env.TENANT_CREDENTIALS_ENCRYPTION_KEY || '';
  let key;
  if (/^[a-f\d]{64}$/i.test(value)) key = Buffer.from(value, 'hex');
  else if (value) {
    try { key = Buffer.from(value, 'base64'); } catch { key = Buffer.alloc(0); }
  }
  if (!key || key.length !== 32) {
    key = crypto.createHash('sha256').update(process.env.JWT_SECRET || 'cafe-platform-tenant-secrets-salt-2026').digest();
  }
  return key;
};

export const encryptTenantCredentials = (credentials) => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getKey(), iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(credentials), 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((part) => part.toString('base64url')).join('.');
};

export const decryptTenantCredentials = (stored) => {
  if (!stored) return { keyId: '', keySecret: '', webhookSecret: '' };
  const [ivText, tagText, dataText] = String(stored).split('.');
  if (!ivText || !tagText || !dataText) throw new Error('Stored payment credentials are invalid.');
  const decipher = crypto.createDecipheriv('aes-256-gcm', getKey(), Buffer.from(ivText, 'base64url'));
  decipher.setAuthTag(Buffer.from(tagText, 'base64url'));
  return JSON.parse(Buffer.concat([decipher.update(Buffer.from(dataText, 'base64url')), decipher.final()]).toString('utf8'));
};

const MASKED_SECRET_RE = /^[\u2022*•\s]+$/;

export const isMaskedSecretPlaceholder = (value) => {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return Boolean(trimmed) && MASKED_SECRET_RE.test(trimmed);
};

export const publicTenantSettings = (tenant) => {
  if (!tenant) return null;
  const branding = normalizeCafeBranding(tenant);
  const cafeName = branding.cafeDisplayName || tenant.name || 'Café';
  const wizardProgress = {
    completedSteps: Array.isArray(tenant.settings?.wizardProgress?.completedSteps)
      ? tenant.settings.wizardProgress.completedSteps
      : [],
    currentStep: tenant.settings?.wizardProgress?.currentStep || 'branding',
  };
  const settingsObj = {
    cafeName,
    logoUrl: branding.logo,
    logoConfig: branding.logoConfig,
    logoSettings: branding.logoSettings,
    heroImageUrl: tenant.settings?.heroImageUrl || '',
    tagline: branding.tagline,
    primaryColor: branding.primaryColor,
    secondaryColor: branding.secondaryColor,
    backgroundColor: branding.backgroundColor,
    accentColor: branding.accentColor,
    theme: branding.theme,
    appearance: branding.appearance,
    appearanceMode: branding.appearance,
    currency: tenant.settings?.currency || 'INR',
    timezone: tenant.settings?.timezone || 'Asia/Kolkata',
    gstNumber: tenant.settings?.gstNumber || '',
    taxRate: Number(tenant.settings?.taxRate ?? 5),
    address: tenant.settings?.address || '',
    contactEmail: tenant.settings?.contactEmail || '',
    contactPhone: tenant.settings?.contactPhone || '',
    openingHours: tenant.settings?.openingHours || {},
    tableSettings: {
      cleaningStepEnabled: tenant.settings?.tableSettings?.cleaningStepEnabled !== false,
      autoReleaseMinutes: Number(tenant.settings?.tableSettings?.autoReleaseMinutes ?? 5),
    },
    wizardProgress,
  };
  return {
    id: String(tenant._id || ''),
    slug: tenant.slug || '',
    status: tenant.status || 'active',
    name: cafeName,
    cafeName,
    logoUrl: branding.logo,
    logoConfig: branding.logoConfig,
    logoSettings: branding.logoSettings,
    heroImageUrl: settingsObj.heroImageUrl,
    tagline: branding.tagline,
    primaryColor: branding.primaryColor,
    secondaryColor: branding.secondaryColor,
    backgroundColor: branding.backgroundColor,
    accentColor: branding.accentColor,
    theme: branding.theme,
    appearance: branding.appearance,
    appearanceMode: branding.appearance,
    branding,
    currency: settingsObj.currency,
    timezone: settingsObj.timezone,
    gstNumber: settingsObj.gstNumber,
    taxRate: settingsObj.taxRate,
    address: settingsObj.address,
    contactEmail: settingsObj.contactEmail,
    contactPhone: settingsObj.contactPhone,
    openingHours: settingsObj.openingHours,
    tableSettings: settingsObj.tableSettings,
    wizardProgress,
    settings: settingsObj,
  };
};
