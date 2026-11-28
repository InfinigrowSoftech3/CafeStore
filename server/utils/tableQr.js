import crypto from 'crypto';
import mongoose from 'mongoose';
import { getTenantContext } from './tenantContext.js';

const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 365 * 2;

const signingSecret = () => {
  const secret = process.env.TABLE_QR_SECRET || process.env.JWT_SECRET;
  if (!secret || String(secret).length < 32) {
    throw new Error('TABLE_QR_SECRET (at least 32 characters) must be configured.');
  }
  return secret;
};

const sign = (payload) => crypto.createHmac('sha256', signingSecret()).update(payload).digest('base64url');

export const createTableQrToken = (tableId, tenantIdOrNow, suppliedNow = Date.now()) => {
  if (!mongoose.isValidObjectId(tableId)) throw new Error('A valid table ID is required.');
  const legacyNow = typeof tenantIdOrNow === 'number' ? tenantIdOrNow : null;
  const tenantId = legacyNow === null ? (tenantIdOrNow || getTenantContext()?.tenantId) : getTenantContext()?.tenantId;
  if (!mongoose.isValidObjectId(tenantId)) throw new Error('A tenant ID is required to sign a table QR code.');
  const now = legacyNow ?? suppliedNow;
  const payload = Buffer.from(JSON.stringify({
    tableId: String(tableId),
    tenantId: String(tenantId),
    exp: Math.floor(now / 1000) + TOKEN_TTL_SECONDS,
  })).toString('base64url');
  return `${payload}.${sign(payload)}`;
};

export const verifyTableQrToken = (token, now = Date.now()) => {
  if (typeof token !== 'string') return null;
  const [payload, suppliedSignature, extra] = token.split('.');
  if (!payload || !suppliedSignature || extra !== undefined) return null;
  let expected;
  try {
    expected = sign(payload);
  } catch {
    return null;
  }
  const supplied = Buffer.from(suppliedSignature);
  const expectedBytes = Buffer.from(expected);
  if (supplied.length !== expectedBytes.length || !crypto.timingSafeEqual(supplied, expectedBytes)) return null;
  try {
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!mongoose.isValidObjectId(claims.tableId) || !mongoose.isValidObjectId(claims.tenantId) || !Number.isInteger(claims.exp) || claims.exp <= Math.floor(now / 1000)) return null;
    return { tableId: claims.tableId, tenantId: claims.tenantId, expiresAt: new Date(claims.exp * 1000) };
  } catch {
    return null;
  }
};

export const verifyTableQrTokenDetailed = (token, now = Date.now()) => {
  if (typeof token !== 'string') return { valid: false, reason: 'INVALID' };
  const [payload, suppliedSignature, extra] = token.split('.');
  if (!payload || !suppliedSignature || extra !== undefined) return { valid: false, reason: 'INVALID' };
  let expected;
  try {
    expected = sign(payload);
  } catch {
    return { valid: false, reason: 'INVALID' };
  }
  const supplied = Buffer.from(suppliedSignature);
  const expectedBytes = Buffer.from(expected);
  if (supplied.length !== expectedBytes.length || !crypto.timingSafeEqual(supplied, expectedBytes)) return { valid: false, reason: 'INVALID' };
  try {
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!mongoose.isValidObjectId(claims.tableId) || !mongoose.isValidObjectId(claims.tenantId) || !Number.isInteger(claims.exp)) return { valid: false, reason: 'INVALID' };
    if (claims.exp <= Math.floor(now / 1000)) {
      return { valid: false, reason: 'EXPIRED', tableId: claims.tableId, tenantId: claims.tenantId, expiresAt: new Date(claims.exp * 1000) };
    }
    return { valid: true, tableId: claims.tableId, tenantId: claims.tenantId, expiresAt: new Date(claims.exp * 1000) };
  } catch {
    return { valid: false, reason: 'INVALID' };
  }
};

export const TABLE_QR_TTL_SECONDS = TOKEN_TTL_SECONDS;

export const DEFAULT_CUSTOMER_APP_URL = 'https://cafestore-customer.vercel.app';

export const LEGACY_CUSTOMER_HOSTS = new Set([
  'client-ten-peach-93.vercel.app',
  'cafestore-ruddy.vercel.app',
  'cafe-client-app.vercel.app',
  'client-seven-sigma-26.vercel.app',
  'admincafe-panel.vercel.app',
]);

/** Returns true when a URL points to a retired Vercel preview host. */
export const isLegacyCustomerUrl = (url) => {
  try {
    const host = new URL(String(url || '').trim()).hostname.toLowerCase();
    return LEGACY_CUSTOMER_HOSTS.has(host);
  } catch {
    return false;
  }
};

/**
 * Resolves the canonical customer storefront base URL from env, ignoring
 * retired Vercel hosts so stale env vars cannot re-poison table QR codes.
 */
export const resolveTrustedCustomerUrl = ({ defaultUrl = DEFAULT_CUSTOMER_APP_URL } = {}) => {
  const candidates = [process.env.CUSTOMER_APP_URL, process.env.CLIENT_URL]
    .flatMap((value) => String(value || '').split(','))
    .map((value) => value.trim().replace(/\/$/, ''))
    .filter(Boolean);

  for (const candidate of candidates) {
    let parsed;
    try {
      parsed = new URL(candidate);
    } catch {
      throw new Error('CUSTOMER_APP_URL is invalid.');
    }
    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) {
      throw new Error('CUSTOMER_APP_URL is invalid.');
    }
    if (process.env.NODE_ENV === 'production' && parsed.hostname === 'localhost') {
      throw new Error('Production QR codes cannot use localhost. Configure CUSTOMER_APP_URL with the live customer domain.');
    }
    if (LEGACY_CUSTOMER_HOSTS.has(parsed.hostname.toLowerCase())) {
      continue;
    }
    return candidate;
  }

  return String(defaultUrl).trim().replace(/\/$/, '');
};
