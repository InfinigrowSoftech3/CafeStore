import express from 'express';
import crypto from 'crypto';
import QRCode from 'qrcode';
import User from '../models/User.js';
import Customer from '../models/Customer.js';
import Tenant from '../models/Tenant.js';
import CafeMember, { syncCafeMemberForUser } from '../models/CafeMember.js';
import AuditEvent from '../models/AuditEvent.js';
import { normalizePhoneNumber } from '../utils/phoneNormalizer.js';
import { runWithSystemTenantAccess } from '../utils/tenantContext.js';
import { effectiveRole, getEffectivePermissions, protect, authorizeRoles, checkIpLockoutForLogin, recordLoginAttemptForIp } from '../middleware/auth.js';
import { getRolePreset } from '../config/rbac.js';
import {
  createAccessToken,
  createCafeSelectionToken,
  createRefreshToken,
  decryptTwoFactorSecret,
  encryptTwoFactorSecret,
  hashRefreshToken,
  REFRESH_TOKEN_TTL_MS,
  generateTotpSecret,
  verifyCafeSelectionToken,
  verifyTotpCode,
  verifyTotpCodeWithStep,
  generateRecoveryCodes,
  verifyRecoveryCode,
} from '../utils/authTokens.js';
import { sendPasswordResetEmail } from '../services/emailService.js';
import { sendSms } from '../services/smsService.js';
import { getRedisClient } from '../config/redis.js';
import { publicTenantSettings } from '../utils/tenantSecrets.js';
import { logLoginFailure, logLoginSuccess } from '../utils/logger.js';

const router = express.Router();

export const setSessionCookies = (res, accessToken, refreshToken) => {
  const isProduction = process.env.NODE_ENV === 'production';
  const cookieOptions = {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: '/',
  };
  res.cookie('brewhaus_access_token', accessToken, { ...cookieOptions, maxAge: 15 * 60 * 1000 });
  res.cookie('brewhaus_refresh_token', refreshToken, { ...cookieOptions, maxAge: REFRESH_TOKEN_TTL_MS });
  res.clearCookie('brewhaus_admin_token', cookieOptions);
};

const clearAuthCookie = (res) => {
  const isProduction = process.env.NODE_ENV === 'production';
  const options = { path: '/', httpOnly: true, secure: isProduction, sameSite: isProduction ? 'none' : 'lax' };
  for (const name of ['brewhaus_access_token', 'brewhaus_refresh_token', 'brewhaus_admin_token']) res.clearCookie(name, options);
};

const issueSessionTokens = async (user, res, { replaceHash = null } = {}) => {
  const accessToken = createAccessToken(user._id, user.tenantId, { tv: user.tokenVersion || 0 });
  const refreshToken = createRefreshToken();
  const refreshHash = hashRefreshToken(refreshToken);
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);
  await runWithSystemTenantAccess(async () => {
    const now = Date.now();
    const doc = await User.findById(user._id).select('+refreshTokenHashes +refreshTokenHash');
    const target = doc || user;
    let hashes = Array.isArray(target.refreshTokenHashes)
      ? target.refreshTokenHashes.filter((entry) => entry && entry.expiresAt && new Date(entry.expiresAt).getTime() > now)
      : [];
    if (replaceHash) {
      hashes = hashes.filter((entry) => entry.tokenHash !== replaceHash);
    }
    hashes.push({ tokenHash: refreshHash, expiresAt });
    if (hashes.length > 10) {
      hashes = hashes.slice(-10);
    }
    target.refreshTokenHash = refreshHash;
    target.refreshTokenExpiresAt = expiresAt;
    target.refreshTokenHashes = hashes;
    await target.save();
  });
  setSessionCookies(res, accessToken, refreshToken);
  return { accessToken, refreshToken };
};

const issueSession = async (user, res) => {
  const { accessToken } = await issueSessionTokens(user, res);
  return accessToken;
};

const getAuthorizedCafesForEmail = async (email) => {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!normalizedEmail) return [];
  return runWithSystemTenantAccess(async () => {
    const users = await User.find({
      email: normalizedEmail,
      deletedAt: null,
      active: { $ne: false },
      status: { $nin: ['suspended', 'inactive'] },
    }).lean();

    for (const u of users) {
      if (u.tenantId) {
        await syncCafeMemberForUser(u).catch(() => {});
      }
    }

    const memberships = await CafeMember.find({
      email: normalizedEmail,
      status: 'active',
    }).lean();

    const cafeMap = new Map();
    const tenantIds = [
      ...new Set([
        ...users.map((u) => (u.tenantId ? String(u.tenantId) : null)),
        ...memberships.map((m) => (m.cafeId ? String(m.cafeId) : null)),
      ].filter(Boolean)),
    ];

    if (tenantIds.length === 0) return [];
    const tenants = await Tenant.find({ _id: { $in: tenantIds }, status: 'active' }).lean();
    const tenantById = new Map(tenants.map((t) => [String(t._id), t]));

    for (const m of memberships) {
      const tid = String(m.cafeId);
      const t = tenantById.get(tid);
      if (!t) continue;
      cafeMap.set(tid, {
        id: tid,
        userId: String(m.userId),
        name: t.settings?.cafeName || t.name,
        slug: t.slug,
        logoUrl: t.branding?.logo || t.settings?.logoUrl || '',
        theme: t.branding?.theme || 'emerald',
        role: String(m.role || 'owner').toUpperCase(),
      });
    }

    for (const u of users) {
      if (!u.tenantId) continue;
      const tid = String(u.tenantId);
      const t = tenantById.get(tid);
      if (!t || cafeMap.has(tid)) continue;
      cafeMap.set(tid, {
        id: tid,
        userId: String(u._id),
        name: t.settings?.cafeName || t.name,
        slug: t.slug,
        logoUrl: t.branding?.logo || t.settings?.logoUrl || '',
        theme: t.branding?.theme || 'emerald',
        role: String(u.role || 'owner').toUpperCase(),
      });
    }

    return Array.from(cafeMap.values());
  });
};

const publicUser = (user, tenant = null, cafes = null) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  employeeId: user.employeeId || '',
  phone: user.phone || '',
  avatarUrl: user.avatarUrl || '',
  status: user.status || (user.active === false ? 'inactive' : 'active'),
  active: user.active !== false,
  branchId: user.branchId || null,
  accessibleBranches: Array.isArray(user.accessibleBranches) ? user.accessibleBranches : [],
  terminals: Array.isArray(user.terminals) && user.terminals.length > 0 ? user.terminals : getRolePreset(user.role).terminals,
  permissions: getEffectivePermissions(user),
  mustChangePassword: Boolean(user.mustChangePassword),
  lastLoginAt: user.lastLoginAt || null,
  lastActiveAt: user.lastActiveAt || null,
  loginCount: user.loginCount || 0,
  twoFactorEnabled: Boolean(user.twoFactorEnabled),
  twoFactorStatus: user.twoFactorEnabled ? 'enabled' : (user.twoFactorSecretEncrypted ? 'disabled' : 'not_configured'),
  tenantId: user.tenantId,
  tenantName: tenant ? (tenant.settings?.cafeName || tenant.name) : undefined,
  tenantSlug: tenant?.slug,
  tenant: tenant ? publicTenantSettings(tenant) : undefined,
  ...(Array.isArray(cafes) ? { cafes } : {}),
});

const recordLoginFailure = async (user) => {
  await runWithSystemTenantAccess(async () => {
    user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
    if (user.failedLoginAttempts >= 5) user.loginLockUntil = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();
  });
};

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password, cafeId: requestedCafeIdBody, tenantId: requestedTenantIdBody } = req.body || {};
    const requestedCafeId = String(requestedCafeIdBody || requestedTenantIdBody || '').trim();
    const clientIp = req.ip || req.connection?.remoteAddress || 'unknown';
    const normalizedEmail = String(email || '').trim().toLowerCase();

    if (await checkIpLockoutForLogin(clientIp, normalizedEmail)) {
      return res.status(429).json({ error: 'Too many failed login attempts from this IP. Try again later.', code: 'IP_LOCKED' });
    }

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const candidates = await runWithSystemTenantAccess(async () => {
      return User.find({ email: normalizedEmail, deletedAt: null }).select('+password +failedLoginAttempts +loginLockUntil +twoFactorSecretEncrypted +twoFactorLastCodeStep +recoveryCodes');
    });
    if (!candidates || candidates.length === 0) {
      logLoginFailure(req, 'user_not_found');
      await recordLoginAttemptForIp(clientIp, false, normalizedEmail).catch((err) => console.error('[Auth] Lockout record error:', err.message));
      runWithSystemTenantAccess(async () => {
        try {
          const defaultTenant = await Tenant.findOne({ slug: String(process.env.TENANT_DEFAULT_SLUG || 'brewhaus').toLowerCase() }).select('_id');
          if (defaultTenant) {
            await AuditEvent.create({
              tenantId: defaultTenant._id,
              actorId: null,
              actorEmail: normalizedEmail,
              actorRole: 'unknown',
              action: 'auth.login_failed',
              targetType: 'User',
              targetId: '',
              details: { ip: clientIp, reason: 'user_not_found' },
            });
          }
        } catch { /* ignore audit failure for missing tenant */ }
      }).catch((err) => console.error('[Audit] Log error:', err.message));
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    // Filter active candidates and verify password against candidates
    const activeCandidates = candidates.filter(
      (u) => !(u.deletedAt || u.active === false || u.status === 'suspended' || u.status === 'inactive')
    );
    if (activeCandidates.length === 0) {
      logLoginFailure(req, 'account_suspended');
      return res.status(403).json({
        error: 'Your account has been suspended or deactivated. Please contact your café owner.',
        code: 'ACCOUNT_SUSPENDED',
      });
    }

    const lockedUser = activeCandidates.find((u) => u.loginLockUntil && u.loginLockUntil > new Date());
    if (lockedUser && activeCandidates.length === 1) {
      logLoginFailure(req, 'account_locked');
      await recordLoginAttemptForIp(clientIp, false, normalizedEmail).catch((err) => console.error('[Auth] Lockout record error:', err.message));
      return res.status(423).json({ error: 'Login is temporarily locked. Try again later.', code: 'LOGIN_LOCKED' });
    }

    const passwordMatchedUsers = [];
    for (const candidate of activeCandidates) {
      if (candidate.loginLockUntil && candidate.loginLockUntil > new Date()) continue;
      if (await candidate.comparePassword(password)) {
        passwordMatchedUsers.push(candidate);
      }
    }

    if (passwordMatchedUsers.length === 0) {
      const primary = activeCandidates[0];
      logLoginFailure(req, 'invalid_password');
      recordLoginFailure(primary).catch((err) => console.error('[Auth] Record login failure error:', err.message));
      await recordLoginAttemptForIp(clientIp, false, normalizedEmail).catch((err) => console.error('[Auth] Lockout record error:', err.message));
      runWithSystemTenantAccess(async () => {
        await AuditEvent.create({
          tenantId: primary.tenantId,
          actorId: primary._id,
          actorEmail: primary.email,
          actorRole: primary.role,
          action: 'auth.login_failed',
          targetType: 'User',
          targetId: primary._id,
          details: { ip: clientIp, reason: 'invalid_password' },
        });
      }).catch((err) => console.error('[Audit] Log error:', err.message));
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    // Check tenant status for matched users
    const matchedTenantIds = [...new Set(passwordMatchedUsers.map((u) => (u.tenantId ? String(u.tenantId) : null)).filter(Boolean))];
    const matchedTenants = matchedTenantIds.length > 0
      ? await runWithSystemTenantAccess(async () => Tenant.find({ _id: { $in: matchedTenantIds } }).lean())
      : [];
    const tenantMap = new Map(matchedTenants.map((t) => [String(t._id), t]));

    const activeMatchedUsers = passwordMatchedUsers.filter((u) => {
      if (!u.tenantId) return true;
      const t = tenantMap.get(String(u.tenantId));
      return t && t.status === 'active';
    });

    if (activeMatchedUsers.length === 0) {
      logLoginFailure(req, 'tenant_suspended');
      return res.status(423).json({ error: 'This café account is suspended.', code: 'TENANT_SUSPENDED' });
    }

    // Sync CafeMember records and resolve target user
    for (const u of activeMatchedUsers) {
      if (u.tenantId) {
        await runWithSystemTenantAccess(() => syncCafeMemberForUser(u)).catch(() => {});
      }
    }

    let user = null;
    if (requestedCafeId) {
      user = activeMatchedUsers.find((u) => u.tenantId && String(u.tenantId) === requestedCafeId) || null;
      if (!user) {
        return res.status(403).json({
          error: 'You do not have permission to access this café.',
          code: 'CAFE_ACCESS_DENIED',
        });
      }
    } else if (activeMatchedUsers.length > 1) {
      const authorizedCafes = await getAuthorizedCafesForEmail(normalizedEmail);
      if (authorizedCafes.length > 1) {
        const selectionToken = createCafeSelectionToken(
          normalizedEmail,
          activeMatchedUsers.map((u) => u._id)
        );
        return res.json({
          success: true,
          requiresCafeSelection: true,
          selectionToken,
          cafes: authorizedCafes,
        });
      }
      user = activeMatchedUsers[0];
    } else {
      user = activeMatchedUsers[0];
    }

    if (user.twoFactorEnabled) {
      const secret = decryptTwoFactorSecret(user.twoFactorSecretEncrypted);
      const code = req.body?.twoFactorCode;
      let valid = false;
      let matchedStep = null;
      const verification = verifyTotpCodeWithStep(secret, code, user.twoFactorLastCodeStep || 0);
      if (verification.valid) {
        valid = true;
        matchedStep = verification.step;
      } else if (code && Array.isArray(user.recoveryCodes) && user.recoveryCodes.length > 0) {
        const recoveryCheck = verifyRecoveryCode(user.recoveryCodes, code);
        if (recoveryCheck.valid) {
          valid = true;
          user.recoveryCodes[recoveryCheck.index].used = true;
          user.recoveryCodes[recoveryCheck.index].usedAt = new Date();
        }
      }
      if (matchedStep) {
        user.twoFactorLastCodeStep = matchedStep;
      }
      if (!valid) {
        logLoginFailure(req, 'invalid_2fa');
        recordLoginFailure(user).catch((err) => console.error('[Auth] Record login failure error:', err.message));
        await recordLoginAttemptForIp(clientIp, false, normalizedEmail).catch((err) => console.error('[Auth] Lockout record error:', err.message));
        runWithSystemTenantAccess(async () => {
          await AuditEvent.create({
            tenantId: user.tenantId,
            actorId: user._id,
            actorEmail: user.email,
            actorRole: user.role,
            action: 'auth.login_failed',
            targetType: 'User',
            targetId: user._id,
            details: { ip: clientIp, reason: 'invalid_2fa' },
          });
        }).catch((err) => console.error('[Audit] Log error:', err.message));
        if (!code) {
          return res.status(401).json({ error: 'Two-factor authentication code required.', code: 'TWO_FACTOR_REQUIRED', requiresTwoFactor: true });
        }
        if (verification.replayed) {
          return res.status(401).json({ error: 'Two-factor authentication code already used. Please wait for a new code.', code: 'TWO_FACTOR_REPLAYED', requiresTwoFactor: true });
        }
        return res.status(401).json({ error: 'Invalid or expired two-factor authentication code.', code: 'INVALID_TWO_FACTOR_CODE', requiresTwoFactor: true });
      }
    }

    // Reset login lock, failed attempts, and record login metrics on successful login.
    await runWithSystemTenantAccess(async () => {
      const now = new Date();
      user.failedLoginAttempts = 0;
      user.loginLockUntil = null;
      user.lastLoginAt = now;
      user.lastActiveAt = now;
      user.loginCount = (user.loginCount || 0) + 1;
      await user.save();
    }).catch((err) => console.error('[Auth] Reset failed attempts error:', err.message));

    runWithSystemTenantAccess(async () => {
      await AuditEvent.create({
        tenantId: user.tenantId,
        actorId: user._id,
        actorEmail: user.email,
        actorRole: user.role,
        action: 'auth.login_success',
        targetType: 'User',
        targetId: user._id,
        details: { ip: clientIp },
      });
    }).catch((err) => console.error('[Audit] Log login_success error:', err.message));

    await recordLoginAttemptForIp(clientIp, true, normalizedEmail).catch((err) => console.error('[Auth] Lockout record error:', err.message));
    const { accessToken: token, refreshToken } = await issueSessionTokens(user, res);
    const tenant = user.tenantId
      ? (tenantMap.get(String(user.tenantId)) || await runWithSystemTenantAccess(async () => Tenant.findById(user.tenantId).lean()))
      : null;

    logLoginSuccess(req, {
      userId: String(user._id),
      tenantId: user.tenantId ? String(user.tenantId) : undefined,
      role: user.role,
    });

    const userRole = (user.role === 'owner' || user.role === 'admin') ? 'CAFE_ADMIN' : user.role.toUpperCase();
    const cafes = await getAuthorizedCafesForEmail(normalizedEmail);
    const fallbackCafes = tenant ? [{
      id: String(tenant._id),
      name: tenant.settings?.cafeName || tenant.name,
      slug: tenant.slug,
      role: (user.role || 'owner').toUpperCase(),
    }] : [];
    const effectiveCafes = cafes.length > 0 ? cafes : fallbackCafes;

    res.json({
      success: true,
      data: {
        user: {
          id: String(user._id),
          email: user.email,
          role: userRole,
          tenantName: tenant ? (tenant.settings?.cafeName || tenant.name) : undefined,
          tenantSlug: tenant?.slug,
        },
        cafes: effectiveCafes,
        accessToken: token,
        refreshToken,
      },
      token,
      accessToken: token,
      refreshToken,
      user: {
        ...publicUser(user, tenant, effectiveCafes),
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    if (error.message.includes('JWT secret')) {
      return res.status(500).json({ error: 'Authentication is not configured on the server.' });
    }
    res.status(500).json({ error: 'Server error during login.' });
  }
});

// POST /api/auth/select-cafe — Complete multi-cafe login after selecting an authorized cafe
router.post('/select-cafe', async (req, res) => {
  try {
    const { selectionToken, cafeId } = req.body || {};
    if (!selectionToken || !cafeId) {
      return res.status(400).json({ error: 'Selection token and cafeId are required.' });
    }

    let decoded;
    try {
      decoded = verifyCafeSelectionToken(selectionToken);
    } catch {
      return res.status(401).json({ error: 'Cafe selection session expired. Please sign in again.', code: 'INVALID_TOKEN' });
    }

    const user = await runWithSystemTenantAccess(async () => {
      return User.findOne({
        email: decoded.email,
        tenantId: cafeId,
        deletedAt: null,
        active: { $ne: false },
        status: { $nin: ['suspended', 'inactive'] },
      }).select('+twoFactorSecretEncrypted +twoFactorLastCodeStep +recoveryCodes');
    });

    if (!user || (Array.isArray(decoded.userIds) && !decoded.userIds.includes(String(user._id)))) {
      return res.status(403).json({ error: 'You do not have access to this café.', code: 'CAFE_ACCESS_DENIED' });
    }

    const tenant = await runWithSystemTenantAccess(async () => Tenant.findById(cafeId).lean());
    if (!tenant || tenant.status !== 'active') {
      return res.status(423).json({ error: 'This café account is suspended.', code: 'TENANT_SUSPENDED' });
    }

    await runWithSystemTenantAccess(async () => {
      const now = new Date();
      user.lastLoginAt = now;
      user.lastActiveAt = now;
      user.loginCount = (user.loginCount || 0) + 1;
      await user.save();
    }).catch(() => {});

    const { accessToken: token, refreshToken } = await issueSessionTokens(user, res);
    const cafes = await getAuthorizedCafesForEmail(user.email);

    return res.json({
      success: true,
      token,
      accessToken: token,
      refreshToken,
      user: publicUser(user, tenant, cafes),
    });
  } catch (error) {
    console.error('Select cafe error:', error);
    return res.status(500).json({ error: 'Failed to select café.' });
  }
});

// POST /api/auth/switch-cafe — Switch authenticated user to another cafe they manage
router.post('/switch-cafe', protect, async (req, res) => {
  try {
    const cafeId = String(req.body?.cafeId || req.body?.tenantId || '').trim();
    if (!cafeId) {
      return res.status(400).json({ error: 'Target cafeId is required.' });
    }

    const targetUser = await runWithSystemTenantAccess(async () => {
      const membership = await CafeMember.findOne({
        email: req.user.email,
        cafeId,
        status: 'active',
      }).lean();

      const candidate = await User.findOne({
        email: req.user.email,
        tenantId: cafeId,
        deletedAt: null,
        active: { $ne: false },
        status: { $nin: ['suspended', 'inactive'] },
      });

      if (!membership && !candidate) return null;
      return candidate;
    });

    if (!targetUser) {
      return res.status(403).json({ error: 'You do not have permission to access this café.', code: 'CAFE_ACCESS_DENIED' });
    }

    const tenant = await runWithSystemTenantAccess(async () => Tenant.findById(cafeId).lean());
    if (!tenant || tenant.status !== 'active') {
      return res.status(423).json({ error: 'This café account is suspended.', code: 'TENANT_SUSPENDED' });
    }

    const { accessToken: token, refreshToken } = await issueSessionTokens(targetUser, res);
    const cafes = await getAuthorizedCafesForEmail(targetUser.email);

    return res.json({
      success: true,
      token,
      accessToken: token,
      refreshToken,
      user: publicUser(targetUser, tenant, cafes),
    });
  } catch (error) {
    console.error('Switch cafe error:', error);
    return res.status(500).json({ error: 'Failed to switch café.' });
  }
});

router.post('/logout', async (req, res) => {
  const explicitToken = req.body?.refreshToken || req.headers['x-refresh-token'] || '';
  const cookieToken = req.cookies?.brewhaus_refresh_token || '';
  const targetToken = explicitToken || cookieToken;
  if (targetToken) {
    const providedHash = hashRefreshToken(targetToken);
    await runWithSystemTenantAccess(async () => {
      await User.updateOne(
        { $or: [{ refreshTokenHash: providedHash }, { 'refreshTokenHashes.tokenHash': providedHash }] },
        { $pull: { refreshTokenHashes: { tokenHash: providedHash } } }
      );
      await User.updateOne(
        { refreshTokenHash: providedHash },
        { $set: { refreshTokenHash: '', refreshTokenExpiresAt: null } }
      );
    }).catch(() => {});
  }
  if (!explicitToken || (cookieToken && explicitToken === cookieToken)) {
    clearAuthCookie(res);
  }
  res.json({ success: true });
});

router.post('/refresh', async (req, res) => {
  const explicitRefreshToken = req.body?.refreshToken || req.headers['x-refresh-token'] || '';
  const refreshToken = explicitRefreshToken || req.cookies?.brewhaus_refresh_token;
  if (!refreshToken) return res.status(401).json({ error: 'Refresh session is missing.' });
  const providedHash = hashRefreshToken(refreshToken);
  const now = new Date();
  const user = await runWithSystemTenantAccess(async () => {
    return User.findOne({
      $or: [
        { refreshTokenHash: providedHash, refreshTokenExpiresAt: { $gt: now } },
        { refreshTokenHashes: { $elemMatch: { tokenHash: providedHash, expiresAt: { $gt: now } } } },
      ],
    }).select('+refreshTokenHash +refreshTokenExpiresAt +refreshTokenHashes');
  });
  if (!user) {
    if (!explicitRefreshToken) clearAuthCookie(res);
    return res.status(401).json({ error: 'Refresh session has expired. Please sign in again.' });
  }
  const expectedUserId = String(req.body?.expectedUserId || req.headers['x-expected-user-id'] || '').trim();
  if (expectedUserId && String(user._id) !== expectedUserId) {
    return res.status(401).json({
      error: 'Session mismatch detected. Please sign in again.',
      code: 'SESSION_MISMATCH',
    });
  }
  if (user.deletedAt || user.active === false || user.status === 'suspended' || user.status === 'inactive') {
    if (!explicitRefreshToken) clearAuthCookie(res);
    return res.status(401).json({ error: 'User account is suspended or inactive.', code: 'ACCOUNT_SUSPENDED' });
  }
  try {
    const hashMatchesLegacy = user.refreshTokenHash === providedHash;
    const hashMatchesArray = Array.isArray(user.refreshTokenHashes) && user.refreshTokenHashes.some((entry) => entry.tokenHash === providedHash && entry.expiresAt > now);
    if (!hashMatchesLegacy && !hashMatchesArray) {
      await runWithSystemTenantAccess(async () => {
        await User.updateOne({ _id: user._id }, { $set: { refreshTokenHash: '', refreshTokenExpiresAt: null, refreshTokenHashes: [] } });
        await AuditEvent.create({
          tenantId: user.tenantId,
          actorId: user._id,
          actorEmail: user.email,
          actorRole: user.role,
          action: 'auth.token_reuse_detected',
          targetType: 'User',
          targetId: user._id,
          details: { ip: req.ip },
        });
      });
      if (!explicitRefreshToken) clearAuthCookie(res);
      return res.status(401).json({ error: 'Session invalidated due to token reuse. Please log in again.' });
    }

    const { accessToken: token, refreshToken: newRefreshToken } = await issueSessionTokens(user, res, { replaceHash: providedHash });
    const tenant = user.tenantId
      ? await runWithSystemTenantAccess(async () => Tenant.findById(user.tenantId).lean())
      : null;
    const cafes = await getAuthorizedCafesForEmail(user.email);
    return res.json({ token, accessToken: token, refreshToken: newRefreshToken, user: publicUser(user, tenant, cafes) });
  } catch (error) {
    return res.status(500).json({ error: 'Unable to refresh the admin session.' });
  }
});

// GET /api/auth/me
router.get('/me', protect, async (req, res) => {
  res.set({
    'Cache-Control': 'no-store, no-cache, must-revalidate, private',
    Pragma: 'no-cache',
    Expires: '0',
  });
  const [tenant, cafes] = await Promise.all([
    req.user?.tenantId
      ? runWithSystemTenantAccess(async () => Tenant.findById(req.user.tenantId).lean())
      : Promise.resolve(null),
    getAuthorizedCafesForEmail(req.user?.email),
  ]);
  res.json({
    user: {
      ...publicUser(req.user, tenant, cafes),
      permissions: Array.isArray(req.user?.permissions) ? req.user.permissions : [],
      impersonatedBy: req.impersonatedBy || null,
    },
  });
});

// PUT /api/auth/profile
router.put('/profile', protect, async (req, res) => {
  try {
    const { name, email } = req.body;
    if (!name || !email) {
      return res.status(400).json({ error: 'Name and email are required.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail, _id: { $ne: req.user._id } });
    if (existing) {
      return res.status(400).json({ error: 'Email is already in use by another account.' });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { name: String(name).trim(), email: normalizedEmail },
      { new: true, runValidators: true }
    );

    res.json({ user: { id: user._id, name: user.name, email: user.email, role: user.role } });
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

// PUT /api/auth/password
router.put('/password', protect, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required.' });
    }
    if (String(newPassword).length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters.' });
    }

    const user = await User.findById(req.user._id).select('+password');
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }

    user.password = newPassword;
    user.mustChangePassword = false;
    if (user.status === 'invited' || user.status === 'pending_verification') {
      user.status = 'active';
      user.active = true;
    }
    await user.save();

    res.json({ success: true, message: 'Password changed successfully.' });
  } catch (error) {
    console.error('Password change error:', error);
    res.status(500).json({ error: 'Failed to change password.' });
  }
});

// POST /api/auth/accept-invitation
router.post('/accept-invitation', async (req, res) => {
  try {
    const { token, password, name } = req.body || {};
    if (!token || typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ error: 'A valid invitation token and a password of at least 8 characters are required.' });
    }
    const tokenHash = crypto.createHash('sha256').update(String(token).trim()).digest('hex');
    const user = await runWithSystemTenantAccess(() =>
      User.findOne({
        invitationTokenHash: tokenHash,
        invitationExpiresAt: { $gt: new Date() },
        deletedAt: null,
      }).select('+invitationTokenHash')
    );
    if (!user) {
      return res.status(400).json({ error: 'Invitation link is invalid or has expired.' });
    }
    if (name && String(name).trim()) {
      user.name = String(name).trim().slice(0, 100);
    }
    user.password = password;
    user.status = 'active';
    user.active = true;
    user.mustChangePassword = false;
    user.invitationTokenHash = '';
    user.invitationExpiresAt = null;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await runWithSystemTenantAccess(() => user.save());

    const accessToken = await issueSession(user, res);
    const tenant = user.tenantId
      ? await runWithSystemTenantAccess(() => Tenant.findById(user.tenantId).lean())
      : null;

    await runWithSystemTenantAccess(() =>
      AuditEvent.create({
        tenantId: user.tenantId,
        branchId: user.branchId || null,
        actorId: user._id,
        actorEmail: user.email,
        actorRole: user.role,
        action: 'staff.invitation_accepted',
        targetType: 'User',
        targetId: String(user._id),
        details: { email: user.email },
      })
    ).catch(() => {});

    return res.json({
      success: true,
      token: accessToken,
      user: publicUser(user, tenant),
    });
  } catch (error) {
    return res.status(500).json({ error: 'Unable to complete staff invitation.' });
  }
});

// ─── Two-Factor Authentication (2FA) API Endpoints ─────────────────────────

// GET /api/auth/2fa/status
router.get('/2fa/status', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('+twoFactorSecretEncrypted +twoFactorPendingSecretEncrypted');
    if (!user) return res.status(404).json({ error: 'User not found.' });

    const hasAuthenticator = Boolean(user.twoFactorSecretEncrypted);
    let status = 'not_configured';
    if (user.twoFactorEnabled) {
      status = 'enabled';
    } else if (hasAuthenticator) {
      status = 'disabled';
    }

    res.json({
      success: true,
      status, // 'enabled' | 'disabled' | 'not_configured'
      enabled: Boolean(user.twoFactorEnabled),
      hasAuthenticator,
      hasPendingSetup: Boolean(user.twoFactorPendingSecretEncrypted),
      verifiedAt: user.twoFactorVerifiedAt || null,
      disabledAt: user.twoFactorDisabledAt || null,
    });
  } catch (err) {
    console.error('[Auth 2FA Status] Error:', err);
    res.status(500).json({ error: 'Failed to retrieve 2FA status.' });
  }
});

// POST /api/auth/2fa/setup
router.post('/2fa/setup', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('+twoFactorSecretEncrypted +twoFactorPendingSecretEncrypted');
    if (user.twoFactorEnabled) {
      return res.status(409).json({ error: 'Disable two-factor authentication before replacing its authenticator.' });
    }
    if (user.twoFactorSecretEncrypted) {
      return res.status(409).json({ error: 'Remove the existing authenticator before setting up a new one.' });
    }

    const secret = generateTotpSecret();
    user.twoFactorPendingSecretEncrypted = encryptTwoFactorSecret(secret);
    await user.save();

    const tenantName = req.tenant?.name || 'CafeStore';
    const label = encodeURIComponent(`${user.email} (${tenantName})`);
    const issuer = encodeURIComponent(tenantName);
    const otpauthUrl = `otpauth://totp/${label}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;
    const qrCode = await QRCode.toDataURL(otpauthUrl, { width: 260, margin: 1 });

    res.json({
      success: true,
      secret,
      otpauthUrl,
      qrCode,
      enabled: false,
      status: 'not_configured',
    });
  } catch (err) {
    console.error('[Auth 2FA Setup] Error:', err);
    res.status(500).json({ error: 'Failed to initiate 2FA setup.' });
  }
});

// Shared verification handler for setup
const handleVerifySetup = async (req, res) => {
  try {
    const { code } = req.body || {};
    const sanitizedCode = String(code || '').trim();
    if (!sanitizedCode || sanitizedCode.length !== 6) {
      return res.status(400).json({ error: 'Please enter a valid 6-digit authenticator code.' });
    }

    const user = await User.findById(req.user._id).select('+twoFactorPendingSecretEncrypted +twoFactorSecretEncrypted +twoFactorLastCodeStep +recoveryCodes');
    if (!user.twoFactorPendingSecretEncrypted) {
      if (user.twoFactorSecretEncrypted && !user.twoFactorEnabled) {
        return res.status(400).json({ error: 'Authenticator is already configured. Use the Enable 2FA action to reactivate it.' });
      }
      return res.status(400).json({ error: 'No authenticator setup in progress. Please start setup first.' });
    }

    const secret = decryptTwoFactorSecret(user.twoFactorPendingSecretEncrypted);
    const verification = verifyTotpCodeWithStep(secret, sanitizedCode, user.twoFactorLastCodeStep || 0);
    if (!verification.valid) {
      return res.status(400).json({ error: 'Invalid or expired verification code. Please check your authenticator app and try again.' });
    }

    const { plainCodes, hashedCodes } = generateRecoveryCodes(8);

    user.twoFactorSecretEncrypted = user.twoFactorPendingSecretEncrypted;
    user.twoFactorPendingSecretEncrypted = '';
    user.twoFactorEnabled = true;
    user.twoFactorVerifiedAt = new Date();
    user.twoFactorDisabledAt = null;
    user.twoFactorLastCodeStep = 0;
    user.recoveryCodes = hashedCodes;
    await user.save();

    runWithSystemTenantAccess(async () => {
      await AuditEvent.create({
        tenantId: user.tenantId,
        actorId: user._id,
        actorEmail: user.email,
        actorRole: user.role,
        action: 'auth.2fa_enabled',
        targetType: 'User',
        targetId: user._id,
        details: { ip: req.ip },
      }).catch(() => {});
    });

    res.json({
      success: true,
      enabled: true,
      status: 'enabled',
      verifiedAt: user.twoFactorVerifiedAt,
      recoveryCodes: plainCodes,
      message: 'Two-factor authentication configured and activated successfully.',
    });
  } catch (err) {
    console.error('[Auth 2FA Verify Setup] Error:', err);
    res.status(500).json({ error: 'Failed to verify authenticator setup.' });
  }
};

// POST /api/auth/2fa/verify-setup and legacy POST /api/auth/2fa/verify
router.post('/2fa/verify-setup', protect, handleVerifySetup);
router.post('/2fa/verify', protect, handleVerifySetup);

// POST /api/auth/2fa/enable (Reactivate disabled 2FA, or complete setup)
router.post('/2fa/enable', protect, async (req, res) => {
  try {
    const { password, code } = req.body || {};
    const sanitizedCode = String(code || '').trim();

    const user = await User.findById(req.user._id).select('+password +twoFactorSecretEncrypted +twoFactorPendingSecretEncrypted +twoFactorLastCodeStep');
    if (user.twoFactorEnabled) {
      return res.status(400).json({ error: 'Two-factor authentication is already enabled.' });
    }

    // If request is from an initial setup verification without password:
    if (!user.twoFactorSecretEncrypted && user.twoFactorPendingSecretEncrypted) {
      return handleVerifySetup(req, res);
    }

    if (!user.twoFactorSecretEncrypted) {
      return res.status(400).json({ error: 'No authenticator configured. Please set up an authenticator first.' });
    }

    if (!password) {
      return res.status(400).json({ error: 'Account password is required to enable 2FA.' });
    }
    if (!sanitizedCode || sanitizedCode.length !== 6) {
      return res.status(400).json({ error: 'Current 6-digit authenticator verification code is required.' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Incorrect account password.' });
    }

    const secret = decryptTwoFactorSecret(user.twoFactorSecretEncrypted);
    const isValid = verifyTotpCode(secret, sanitizedCode);
    if (!isValid) {
      return res.status(400).json({ error: 'Invalid or expired authenticator code.' });
    }

    user.twoFactorEnabled = true;
    user.twoFactorVerifiedAt = new Date();
    user.twoFactorDisabledAt = null;
    await user.save();

    runWithSystemTenantAccess(async () => {
      await AuditEvent.create({
        tenantId: user.tenantId,
        actorId: user._id,
        actorEmail: user.email,
        actorRole: user.role,
        action: 'auth.2fa_enabled',
        targetType: 'User',
        targetId: user._id,
        details: { ip: req.ip },
      }).catch(() => {});
    });

    res.json({
      success: true,
      enabled: true,
      status: 'enabled',
      verifiedAt: user.twoFactorVerifiedAt,
      message: 'Two-factor authentication has been enabled.',
    });
  } catch (err) {
    console.error('[Auth 2FA Enable] Error:', err);
    res.status(500).json({ error: 'Failed to enable two-factor authentication.' });
  }
});

// POST /api/auth/2fa/disable
router.post('/2fa/disable', protect, async (req, res) => {
  try {
    const { password, code } = req.body || {};
    const sanitizedCode = String(code || '').trim();

    if (!password) {
      return res.status(400).json({ error: 'Account password is required to disable 2FA.' });
    }
    if (!sanitizedCode || sanitizedCode.length !== 6) {
      return res.status(400).json({ error: 'Current 6-digit authenticator verification code is required.' });
    }

    const user = await User.findById(req.user._id).select('+password +twoFactorSecretEncrypted +twoFactorLastCodeStep');
    if (!user.twoFactorEnabled) {
      return res.status(400).json({ error: 'Two-factor authentication is not currently enabled.' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Incorrect account password.' });
    }

    const secret = decryptTwoFactorSecret(user.twoFactorSecretEncrypted);
    const isValid = verifyTotpCode(secret, sanitizedCode);
    if (!isValid) {
      return res.status(400).json({ error: 'Invalid or expired authenticator code.' });
    }

    user.twoFactorEnabled = false;
    user.twoFactorDisabledAt = new Date();
    await user.save();

    runWithSystemTenantAccess(async () => {
      await AuditEvent.create({
        tenantId: user.tenantId,
        actorId: user._id,
        actorEmail: user.email,
        actorRole: user.role,
        action: 'auth.2fa_disabled',
        targetType: 'User',
        targetId: user._id,
        details: { ip: req.ip },
      }).catch(() => {});
    });

    res.json({
      success: true,
      enabled: false,
      status: 'disabled',
      disabledAt: user.twoFactorDisabledAt,
      message: 'Two-factor authentication has been disabled.',
    });
  } catch (err) {
    console.error('[Auth 2FA Disable] Error:', err);
    res.status(500).json({ error: 'Failed to disable two-factor authentication.' });
  }
});

// Shared removal handler
const handleRemoveAuthenticator = async (req, res) => {
  try {
    const { password, code } = req.body || {};
    const sanitizedCode = String(code || '').trim();

    if (!password) {
      return res.status(400).json({ error: 'Account password is required to remove your authenticator.' });
    }

    const user = await User.findById(req.user._id).select('+password +twoFactorSecretEncrypted +twoFactorPendingSecretEncrypted +twoFactorLastCodeStep +recoveryCodes');
    if (!user.twoFactorSecretEncrypted && !user.twoFactorPendingSecretEncrypted) {
      return res.status(400).json({ error: 'No authenticator is configured on this account.' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Incorrect account password.' });
    }

    // Require and verify the OTP code if authenticator is configured
    if (user.twoFactorSecretEncrypted) {
      if (!sanitizedCode || sanitizedCode.length !== 6) {
        return res.status(400).json({ error: 'Current 6-digit authenticator verification code is required.' });
      }
      const secret = decryptTwoFactorSecret(user.twoFactorSecretEncrypted);
      const isValid = verifyTotpCode(secret, sanitizedCode);
      if (!isValid) {
        return res.status(400).json({ error: 'Invalid or expired authenticator code.' });
      }
    }

    user.twoFactorEnabled = false;
    user.twoFactorSecretEncrypted = '';
    user.twoFactorPendingSecretEncrypted = '';
    user.twoFactorVerifiedAt = null;
    user.twoFactorDisabledAt = null;
    user.recoveryCodes = [];
    await user.save();

    runWithSystemTenantAccess(async () => {
      await AuditEvent.create({
        tenantId: user.tenantId,
        actorId: user._id,
        actorEmail: user.email,
        actorRole: user.role,
        action: 'auth.2fa_removed',
        targetType: 'User',
        targetId: user._id,
        details: { ip: req.ip },
      }).catch(() => {});
    });

    res.json({
      success: true,
      enabled: false,
      status: 'not_configured',
      hasAuthenticator: false,
      message: 'Authenticator and recovery codes have been completely removed.',
    });
  } catch (err) {
    console.error('[Auth 2FA Remove] Error:', err);
    res.status(500).json({ error: 'Failed to remove authenticator.' });
  }
};

// DELETE /api/auth/2fa/authenticator and POST /api/auth/2fa/remove
router.delete('/2fa/authenticator', protect, handleRemoveAuthenticator);
router.post('/2fa/remove', protect, handleRemoveAuthenticator);

// POST /api/auth/setup (first-time admin setup)
// SECURITY: Requires ADMIN_SETUP_SECRET to prevent unauthorized admin creation
router.post('/setup', async (req, res) => {
  try {
    const setupSecret = process.env.ADMIN_SETUP_SECRET;

    // Setup endpoint disabled if secret is not configured
    if (!setupSecret || setupSecret === 'your_setup_secret_here') {
      return res.status(403).json({ error: 'Admin setup is not available.' });
    }

    const { name, email, password, setupToken } = req.body;

    // Verify setup token
    if (!setupToken || setupToken !== setupSecret) {
      return res.status(401).json({ error: 'Invalid or missing setup token.' });
    }

    // Check if admin already exists
    const existingAdmin = await runWithSystemTenantAccess(() => User.findOne({ role: { $in: ['owner', 'admin'] } }));
    if (existingAdmin) {
      return res.status(400).json({ error: 'Admin already exists. Setup cannot be repeated.' });
    }

    // Validate input
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }

    if (String(password).length < 12) {
      return res.status(400).json({ error: 'Password must be at least 12 characters.' });
    }
      // Password complexity: min 12 chars, upper, lower, number, symbol
      if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*]).{12,}$/.test(password)) {
        return res.status(400).json({ error: 'Password must be at least 12 characters with uppercase, lowercase, number, and symbol.' });
      }

    const user = await runWithSystemTenantAccess(() => User.create({
      tenantId: req.tenantId || undefined,
      name: String(name).trim(),
      email: String(email).trim().toLowerCase(),
      password,
      role: 'owner',
    }));

    const token = await issueSession(user, res);

    res.status(201).json({
      token,
      user: {
        ...publicUser(user),
      },
    });
  } catch (error) {
    console.error('Setup error:', error);
    res.status(500).json({ error: error.message });
  }
});

// POST /api/auth/forgot-password
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'Email is required.' });

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await runWithSystemTenantAccess(async () => {
      return User.findOne({ email: normalizedEmail });
    });
    if (!user) {
      // Don't reveal if email exists or not
      return res.json({ success: true, message: 'If an account exists, a reset link has been sent.' });
    }

    // Generate reset token (valid for 1 hour)
    const resetToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    await runWithSystemTenantAccess(async () => {
      user.resetPasswordToken = hashedToken;
      user.resetPasswordExpiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
      await user.save();
    });

    const baseAppUrl = process.env.ADMIN_APP_URL || process.env.CUSTOMER_APP_URL || process.env.CLIENT_URL || 'http://localhost:5173';
    const resetUrl = `${baseAppUrl.replace(/\/$/, '')}/reset-password?token=${resetToken}&email=${encodeURIComponent(normalizedEmail)}`;
    try {
      await sendPasswordResetEmail({ to: normalizedEmail, resetUrl });
    } catch (mailErr) {
      console.error('[auth] Failed to send password reset email:', mailErr.message);
    }

    // For development, return token in response (remove in production)
    if (process.env.NODE_ENV !== 'production') {
      return res.json({ success: true, message: 'Reset token generated.', devToken: resetToken });
    }

    res.json({ success: true, message: 'If an account exists, a reset link has been sent.' });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ error: 'Failed to process password reset request.' });
  }
});

// POST /api/auth/reset-password
router.post('/reset-password', async (req, res) => {
  try {
    const { token, email, password } = req.body;
    if (!token || !email || !password) {
      return res.status(400).json({ error: 'Token, email, and new password are required.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    const user = await runWithSystemTenantAccess(async () => {
      return User.findOne({
        email: normalizedEmail,
        resetPasswordToken: hashedToken,
        resetPasswordExpiresAt: { $gt: new Date() },
      }).select('+password');
    });

    if (!user) {
      return res.status(400).json({ error: 'Invalid or expired reset token.' });
    }

    if (String(password).length < 12) {
      return res.status(400).json({ error: 'Password must be at least 12 characters.' });
    }
    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*]).{12,}$/.test(password)) {
      return res.status(400).json({ error: 'Password must be at least 12 characters with uppercase, lowercase, number, and symbol.' });
    }

    await runWithSystemTenantAccess(async () => {
      user.password = password;
      user.resetPasswordToken = '';
      user.resetPasswordExpiresAt = null;
      user.failedLoginAttempts = 0;
      user.loginLockUntil = null;
      await user.save();

      // Revoke all existing sessions
      user.refreshTokenHash = '';
      user.refreshTokenExpiresAt = null;
      await user.save();

      await AuditEvent.create({
        tenantId: user.tenantId,
        actorId: user._id,
        actorEmail: user.email,
        actorRole: user.role,
        action: 'auth.password_reset',
        targetType: 'User',
        targetId: user._id,
        details: { method: 'forgot_password' },
      });
    });

    res.json({ success: true, message: 'Password has been reset successfully.' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ error: 'Failed to reset password.' });
  }
});

const OTP_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes
const OTP_RESEND_COOLDOWN_SEC = 60; // 60 seconds
const OTP_MAX_ATTEMPTS = 5;

const getOtpCooldown = async (phone) => {
  const redis = getRedisClient();
  if (!redis) return null;
  const key = `brewhaus:otp:cooldown:${phone}`;
  try {
    return await redis.get(key);
  } catch {
    return null;
  }
};

const setOtpCooldown = async (phone, seconds = OTP_RESEND_COOLDOWN_SEC) => {
  const redis = getRedisClient();
  if (!redis) return;
  const key = `brewhaus:otp:cooldown:${phone}`;
  try {
    await redis.set(key, '1', 'EX', seconds);
  } catch {
    // Non-fatal
  }
};

const getOtpAttempts = async (phone) => {
  const redis = getRedisClient();
  if (!redis) return 0;
  const key = `brewhaus:otp:attempts:${phone}`;
  try {
    const val = await redis.get(key);
    return val ? parseInt(val, 10) : 0;
  } catch {
    return 0;
  }
};

const incrementOtpAttempts = async (phone, ttlSeconds = 300) => {
  const redis = getRedisClient();
  if (!redis) return 1;
  const key = `brewhaus:otp:attempts:${phone}`;
  try {
    const count = await redis.incr(key);
    if (count === 1) await redis.expire(key, ttlSeconds);
    return count;
  } catch {
    return 1;
  }
};

const clearOtpAttempts = async (phone) => {
  const redis = getRedisClient();
  if (!redis) return;
  const key = `brewhaus:otp:attempts:${phone}`;
  try {
    await redis.del(key);
  } catch {
    // Non-fatal
  }
};

const hashOtp = (code) => {
  const secret = process.env.JWT_SECRET || 'brewhaus-otp-secret-min32chars';
  return crypto.createHmac('sha256', secret).update(String(code)).digest('hex');
};

const verifyOtpHash = (inputCode, storedHash) => {
  if (!inputCode || !storedHash) return false;
  const inputHash = hashOtp(inputCode);
  const inputBuffer = Buffer.from(inputHash);
  const storedBuffer = Buffer.from(storedHash);
  if (inputBuffer.length !== storedBuffer.length) return false;
  return crypto.timingSafeEqual(inputBuffer, storedBuffer);
};

// POST /api/auth/send-otp — Send OTP to phone for login
router.post('/send-otp', async (req, res) => {
  try {
    if (!req.tenantId) {
      return res.status(400).json({ error: 'Cafe tenant context is required for OTP login.' });
    }
    const { phone } = req.body;
    if (!phone) return res.status(400).json({ error: 'Phone number is required.' });

    const normalizedPhone = normalizePhoneNumber(phone);
    if (!normalizedPhone) return res.status(400).json({ error: 'Invalid phone number format.' });

    // Check resend cooldown (Redis + MongoDB fallback)
    const cooldownKey = `${req.tenantId}:${normalizedPhone}`;
    const cooldownActive = await getOtpCooldown(cooldownKey);
    if (cooldownActive) {
      return res.status(429).json({ error: 'Please wait a minute before requesting another OTP.' });
    }

    // Find or create customer
    let customer = await Customer.findOne({ phone: normalizedPhone }).select('+otpLastSentAt +otpAttempts');
    if (customer?.otpLastSentAt && (Date.now() - customer.otpLastSentAt.getTime()) < OTP_RESEND_COOLDOWN_SEC * 1000) {
      return res.status(429).json({ error: 'Please wait a minute before requesting another OTP.' });
    }
    if (!customer) {
      customer = await Customer.create({
        tenantId: req.tenantId,
        name: 'Guest',
        phone: normalizedPhone,
      });
    }

    // Generate cryptographically random 6-digit OTP
    const otpCode = String(crypto.randomInt(100000, 1000000));
    const otpExpiresAt = new Date(Date.now() + OTP_EXPIRY_MS); // 5 minutes

    customer.otpCode = hashOtp(otpCode);
    customer.otpExpiresAt = otpExpiresAt;
    customer.otpAttempts = 0;
    customer.otpLastSentAt = new Date();
    customer.otpVerified = false;
    await customer.save();

    // Reset attempt counter on fresh OTP issue
    await clearOtpAttempts(cooldownKey);
    await setOtpCooldown(cooldownKey, OTP_RESEND_COOLDOWN_SEC);

    const isProduction = process.env.NODE_ENV === 'production';
    const canLogDevCode = !isProduction && (process.env.NODE_ENV === 'test' || (process.env.NODE_ENV === 'development' && process.env.ALLOW_DEV_OTP === 'true'));

    // Outside production, dev verification code logged only when NODE_ENV=development and ALLOW_DEV_OTP=true
    if (canLogDevCode) {
      console.log(`[auth/send-otp] Dev verification code for ${normalizedPhone}: ${otpCode}`);
    }

    // Dispatch SMS via provider
    let smsDispatched = false;
    let smsError = null;
    try {
      await sendSms({
        to: normalizedPhone,
        message: `Your BrewHaus verification code is ${otpCode}. Valid for 5 minutes.`,
      });
      smsDispatched = true;
    } catch (err) {
      smsError = err.message;
    }

    if (!smsDispatched && !canLogDevCode) {
      console.error(`[auth/send-otp] SMS delivery to ${normalizedPhone} failed: ${smsError || 'Provider unconfigured'}`);
      return res.status(503).json({ error: 'SMS service is currently unavailable. Please try again later.' });
    }

    res.json({
      success: true,
      message: 'OTP sent to your phone.',
    });
  } catch (error) {
    console.error('Send OTP error:', error);
    res.status(500).json({ error: 'Failed to send OTP.' });
  }
});

// POST /api/auth/verify-otp — Verify OTP and login
router.post('/verify-otp', async (req, res) => {
  try {
    if (!req.tenantId) {
      return res.status(400).json({ error: 'Cafe tenant context is required for OTP verification.' });
    }
    const { phone, otp } = req.body;
    if (!phone || !otp) return res.status(400).json({ error: 'Phone and OTP are required.' });

    const normalizedPhone = normalizePhoneNumber(phone);
    if (!normalizedPhone) return res.status(400).json({ error: 'Invalid phone number format.' });

    const attemptKey = `${req.tenantId}:${normalizedPhone}`;
    const redisAttempts = await incrementOtpAttempts(attemptKey, 300);

    // Atomic MongoDB attempt increment fallback so brute-force lockout works even without Redis
    const customer = await Customer.findOneAndUpdate(
      { phone: normalizedPhone, otpCode: { $ne: '' } },
      { $inc: { otpAttempts: 1 } },
      { new: true }
    ).select('+otpCode +otpExpiresAt +otpAttempts');

    if (!customer) {
      const existingCustomer = await Customer.findOne({ phone: normalizedPhone }).select('_id');
      if (!existingCustomer) return res.status(404).json({ error: 'No account found with this phone number.' });
      return res.status(400).json({ error: 'No active OTP found. Please request a new OTP.' });
    }

    if (redisAttempts > OTP_MAX_ATTEMPTS || (customer.otpAttempts || 0) > OTP_MAX_ATTEMPTS) {
      await Customer.updateOne(
        { _id: customer._id },
        { $set: { otpCode: '', otpExpiresAt: null, otpAttempts: 0 } }
      );
      return res.status(429).json({ error: 'Maximum verification attempts exceeded. Please request a new OTP.' });
    }

    if (!customer.otpCode || !customer.otpExpiresAt) {
      return res.status(400).json({ error: 'No active OTP found. Please request a new OTP.' });
    }

    if (customer.otpExpiresAt < new Date()) {
      return res.status(400).json({ error: 'OTP has expired.' });
    }

    // Check hashed OTP with timingSafeEqual
    const isValid = verifyOtpHash(otp, customer.otpCode);
    if (!isValid) {
      return res.status(400).json({ error: 'Invalid OTP.' });
    }

    // Mark OTP as verified and reset attempts
    await clearOtpAttempts(attemptKey);
    customer.otpVerified = true;
    customer.otpCode = '';
    customer.otpExpiresAt = null;
    customer.otpAttempts = 0;
    await customer.save();

    // Reuse or create customer User record to prevent E11000 duplicate key crash on repeat logins
    const guestEmail = (customer.email || `${customer.phone}@guest.local`).trim().toLowerCase();
    let tempUser = await User.findOne({ tenantId: req.tenantId, email: guestEmail });
    if (!tempUser) {
      try {
        tempUser = await User.create({
          tenantId: req.tenantId,
          name: customer.name || 'Guest',
          email: guestEmail,
          password: crypto.randomBytes(32).toString('hex'),
          role: 'customer',
          roleAssignments: [{ role: 'customer' }],
        });
      } catch (err) {
        if (err?.code === 11000) {
          tempUser = await User.findOne({ tenantId: req.tenantId, email: guestEmail });
        } else {
          throw err;
        }
      }
    }

    const token = await issueSession(tempUser, res);
    
    res.json({
      token,
      accessToken: token,
      user: {
        ...publicUser(tempUser),
        customerId: customer._id,
        isGuest: true,
      },
    });
  } catch (error) {
    console.error('Verify OTP error:', error);
    res.status(500).json({ error: 'Failed to verify OTP.' });
  }
});

export default router;
