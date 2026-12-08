import express from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import Tenant from '../models/Tenant.js';
import User from '../models/User.js';
import Table from '../models/Table.js';
import Product from '../models/Product.js';
import Category from '../models/Category.js';
import Branch from '../models/Branch.js';
import { runWithSystemTenantAccess, runWithTenant } from '../utils/tenantContext.js';
import { sendApiSuccess, sendApiError } from '../utils/apiResponse.js';
import { parsePagination, formatPagination } from '../utils/pagination.js';
import { getRedisClient } from '../config/redis.js';
import { protect, authorizeRolesOrPermissions } from '../middleware/auth.js';
import {
  BACKEND_THEME_PALETTES,
  VALID_APPEARANCES,
  VALID_LOGO_SHAPES,
  VALID_LOGO_TEMPLATES,
  VALID_LOGO_TYPES,
  VALID_LOGO_TYPOGRAPHIES,
  VALID_THEMES,
  deriveCafeInitials,
  normalizeCafeBranding,
} from '../config/themes.js';
import { publicTenantSettings } from '../utils/tenantSecrets.js';
import { bumpCacheVersion } from '../utils/cache.js';
import { ensureMainBranch } from './branches.js';
import { emitCafeBrandingUpdated } from '../services/socketServer.js';
import {
  ALLOWED_LOGO_EXTENSIONS,
  ALLOWED_LOGO_MIME_TYPES,
  MAX_LOGO_FILE_SIZE,
  cleanupUnusedLocalLogoAsset,
  storeCafeLogoAsset,
  validateAndPrepareLogoUpload,
  validateTenantLogoAssetUrl,
} from '../utils/logoStorage.js';
import path from 'path';

const router = express.Router();

const canEditBranding = authorizeRolesOrPermissions(['owner', 'admin'], ['settings.manage']);

const logoUploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_LOGO_FILE_SIZE, files: 1 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mime = String(file.mimetype || '').toLowerCase();
    if (!ALLOWED_LOGO_EXTENSIONS.has(ext) || !ALLOWED_LOGO_MIME_TYPES.has(mime)) {
      return cb(new Error('Only PNG, JPG/JPEG, SVG, and WEBP logo files are allowed.'), false);
    }
    cb(null, true);
  },
}).single('logo');

const runLogoUpload = (req, res, next) => {
  logoUploadMiddleware(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') {
      return sendApiError(res, 413, 'FILE_TOO_LARGE', 'Logo file must be 5 MB or smaller.');
    }
    return sendApiError(res, 400, 'INVALID_LOGO_FILE', err.message || 'Invalid logo file upload.');
  });
};

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

// ── Current Authenticated Café Branding & Branches ──────────────────────────
// GET /api/cafes/current/branding
router.get('/current/branding', protect, async (req, res, next) => {
  try {
    if (!req.tenantId) {
      return sendApiError(res, 404, 'TENANT_NOT_FOUND', 'Café context not found.');
    }

    const [tenant, branches] = await Promise.all([
      Tenant.findById(req.tenantId).lean(),
      runWithTenant(req.tenantId, async () =>
        Branch.find({ active: true }).sort({ isMain: -1, createdAt: 1 }).lean()
      ),
    ]);

    if (!tenant) {
      return sendApiError(res, 404, 'TENANT_NOT_FOUND', 'Café not found.');
    }

    let resolvedBranches = branches;
    if (resolvedBranches.length === 0) {
      const main = await ensureMainBranch(req.tenantId, tenant.name || 'Main');
      resolvedBranches = main ? [main.toObject ? main.toObject() : main] : [];
    }

    const serialized = publicTenantSettings(tenant);
    return res.json({
      success: true,
      cafeId: serialized.id,
      branding: serialized.branding,
      tenant: serialized,
      branches: resolvedBranches,
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/cafes/current/branches
router.get('/current/branches', protect, async (req, res, next) => {
  try {
    if (!req.tenantId) {
      return sendApiError(res, 404, 'TENANT_NOT_FOUND', 'Café context not found.');
    }
    const tenant = await Tenant.findById(req.tenantId).select('name').lean();
    let branches = await runWithTenant(req.tenantId, async () =>
      Branch.find({ active: true }).sort({ isMain: -1, createdAt: 1 }).lean()
    );
    if (branches.length === 0) {
      const main = await ensureMainBranch(req.tenantId, tenant?.name || 'Main');
      branches = main ? [main.toObject ? main.toObject() : main] : [];
    }
    return res.json({ success: true, branches });
  } catch (error) {
    next(error);
  }
});

// PUT /api/cafes/current/branding
router.put('/current/branding', protect, canEditBranding, async (req, res, next) => {
  try {
    if (!req.tenantId) {
      return sendApiError(res, 404, 'TENANT_NOT_FOUND', 'Café context not found.');
    }

    const body = req.body || {};
    const patch = {};

    const rawName = body.cafeDisplayName !== undefined ? body.cafeDisplayName : body.cafeName;
    if (rawName !== undefined) {
      const trimmedName = String(rawName || '').trim();
      if (!trimmedName || trimmedName.length > 100) {
        return sendApiError(res, 400, 'VALIDATION_ERROR', 'Café name must be between 1 and 100 characters.');
      }
      patch.name = trimmedName;
      patch['settings.cafeName'] = trimmedName;
      patch['branding.cafeDisplayName'] = trimmedName;
    }

    if (body.tagline !== undefined) {
      const cleanTagline = String(body.tagline || '').trim().slice(0, 200);
      patch['settings.tagline'] = cleanTagline;
      patch['branding.tagline'] = cleanTagline;
    }

    const rawLogo = body.logo !== undefined ? body.logo : body.logoUrl;
    if (rawLogo !== undefined) {
      const checkedLogo = validateTenantLogoAssetUrl(rawLogo, req.tenantId);
      if (!checkedLogo.valid) {
        return sendApiError(res, checkedLogo.status || 400, checkedLogo.code || 'VALIDATION_ERROR', checkedLogo.error);
      }
      patch['settings.logoUrl'] = checkedLogo.url;
      patch['branding.logo'] = checkedLogo.url;
      if (checkedLogo.url) {
        patch['branding.logoConfig.type'] = 'custom';
        patch['branding.logoConfig.imageUrl'] = checkedLogo.url;
      }
    }

    if (body.theme !== undefined) {
      if (!VALID_THEMES.includes(body.theme)) {
        return sendApiError(res, 400, 'INVALID_THEME', `Theme must be one of: ${VALID_THEMES.join(', ')}`);
      }
      const palette = BACKEND_THEME_PALETTES[body.theme];
      patch['branding.theme'] = body.theme;
      patch['branding.primaryColor'] = palette.primaryColor;
      patch['settings.primaryColor'] = palette.primaryColor;
      patch['settings.accentColor'] = palette.accentColor;
    } else if (body.primaryColor !== undefined) {
      const hex = String(body.primaryColor || '').trim();
      if (!/^#[0-9a-fA-F]{6}$/.test(hex)) {
        return sendApiError(res, 400, 'VALIDATION_ERROR', 'Primary color must be a valid 6-digit hex code.');
      }
      patch['branding.primaryColor'] = hex;
      patch['settings.primaryColor'] = hex;
    }

    if (body.appearance !== undefined) {
      if (!VALID_APPEARANCES.includes(body.appearance)) {
        return sendApiError(res, 400, 'INVALID_APPEARANCE', `Appearance must be one of: ${VALID_APPEARANCES.join(', ')}`);
      }
      patch['branding.appearance'] = body.appearance;
    }

    // Optional branch name update scoped strictly to the authenticated café
    if (body.branchId && body.branchName !== undefined) {
      if (!mongoose.isValidObjectId(body.branchId)) {
        return sendApiError(res, 400, 'VALIDATION_ERROR', 'Invalid branch ID.');
      }
      const cleanBranchName = String(body.branchName || '').trim().slice(0, 100);
      if (!cleanBranchName) {
        return sendApiError(res, 400, 'VALIDATION_ERROR', 'Branch name cannot be empty.');
      }
      const updatedBranch = await runWithTenant(req.tenantId, async () =>
        Branch.findOneAndUpdate(
          { _id: body.branchId },
          { $set: { name: cleanBranchName } },
          { new: true }
        ).lean()
      );
      if (!updatedBranch) {
        return sendApiError(res, 404, 'BRANCH_NOT_FOUND', 'Branch not found for this café.');
      }
    }

    const updatedTenant = Object.keys(patch).length > 0
      ? await Tenant.findByIdAndUpdate(req.tenantId, { $set: patch }, { new: true, runValidators: true }).lean()
      : await Tenant.findById(req.tenantId).lean();

    if (!updatedTenant) {
      return sendApiError(res, 404, 'TENANT_NOT_FOUND', 'Café not found.');
    }

    await bumpCacheVersion('cafe', 'global');
    const serialized = publicTenantSettings(updatedTenant);
    emitCafeBrandingUpdated(req.tenantId, serialized.branding);

    return res.json({
      success: true,
      cafeId: serialized.id,
      branding: serialized.branding,
      tenant: serialized,
    });
  } catch (error) {
    next(error);
  }
});

// PATCH /api/cafes/current/branding/theme
router.patch('/current/branding/theme', protect, canEditBranding, async (req, res, next) => {
  try {
    if (!req.tenantId) {
      return sendApiError(res, 404, 'TENANT_NOT_FOUND', 'Café context not found.');
    }
    const { theme, appearance } = req.body || {};
    if (!VALID_THEMES.includes(theme)) {
      return sendApiError(res, 400, 'INVALID_THEME', `Theme must be one of: ${VALID_THEMES.join(', ')}`);
    }
    if (appearance !== undefined && !VALID_APPEARANCES.includes(appearance)) {
      return sendApiError(res, 400, 'INVALID_APPEARANCE', `Appearance must be one of: ${VALID_APPEARANCES.join(', ')}`);
    }

    const palette = BACKEND_THEME_PALETTES[theme];
    const patch = {
      'branding.theme': theme,
      'branding.primaryColor': palette.primaryColor,
      'settings.primaryColor': palette.primaryColor,
      'settings.accentColor': palette.accentColor,
      ...(appearance ? { 'branding.appearance': appearance } : {}),
    };

    const updatedTenant = await Tenant.findByIdAndUpdate(
      req.tenantId,
      { $set: patch },
      { new: true, runValidators: true }
    ).lean();

    if (!updatedTenant) {
      return sendApiError(res, 404, 'TENANT_NOT_FOUND', 'Café not found.');
    }

    await bumpCacheVersion('cafe', 'global');
    const serialized = publicTenantSettings(updatedTenant);
    emitCafeBrandingUpdated(req.tenantId, serialized.branding);

    return res.json({
      success: true,
      cafeId: serialized.id,
      branding: serialized.branding,
      tenant: serialized,
    });
  } catch (error) {
    next(error);
  }
});

// ── Café Logo Management Endpoints ──────────────────────────────────────────

// POST /api/cafes/current/logo/upload
router.post('/current/logo/upload', protect, canEditBranding, runLogoUpload, async (req, res, next) => {
  try {
    if (!req.tenantId) {
      return sendApiError(res, 404, 'TENANT_NOT_FOUND', 'Café context not found.');
    }
    if (!req.file) {
      return sendApiError(res, 400, 'VALIDATION_ERROR', 'Please select a logo image file to upload.');
    }

    const prepared = validateAndPrepareLogoUpload({
      buffer: req.file.buffer,
      mimetype: req.file.mimetype,
      originalname: req.file.originalname,
    });

    if (!prepared.valid) {
      return sendApiError(res, 400, 'INVALID_LOGO_FILE', prepared.error);
    }

    const stored = await storeCafeLogoAsset({
      buffer: prepared.buffer,
      tenantId: req.tenantId,
      format: prepared.format,
      ext: prepared.ext,
    });

    return res.status(201).json({
      success: true,
      imageUrl: stored.imageUrl,
      format: stored.format,
      storage: stored.storage,
    });
  } catch (error) {
    next(error);
  }
});

// PUT /api/cafes/current/logo
router.put('/current/logo', protect, canEditBranding, async (req, res, next) => {
  try {
    if (!req.tenantId) {
      return sendApiError(res, 404, 'TENANT_NOT_FOUND', 'Café context not found.');
    }

    const existingTenant = await Tenant.findById(req.tenantId).lean();
    if (!existingTenant) {
      return sendApiError(res, 404, 'TENANT_NOT_FOUND', 'Café not found.');
    }

    const body = req.body || {};
    const existingNormalized = normalizeCafeBranding(existingTenant);
    const supersededPreviousUrl = existingTenant?.branding?.previousLogo?.imageUrl || '';

    const rawLogoConfig = body.logoConfig && typeof body.logoConfig === 'object' ? body.logoConfig : body;
    const rawLogoSettings = body.logoSettings && typeof body.logoSettings === 'object' ? body.logoSettings : {};

    const requestedType = VALID_LOGO_TYPES.includes(rawLogoConfig.type)
      ? rawLogoConfig.type
      : (rawLogoConfig.imageUrl ? 'custom' : existingNormalized.logoConfig.type);

    const nextLogoConfig = {
      type: requestedType,
      imageUrl: '',
      format: '',
      templateId: VALID_LOGO_TEMPLATES.includes(rawLogoConfig.templateId)
        ? rawLogoConfig.templateId
        : existingNormalized.logoConfig.templateId,
      customization: {
        cafeName: String(
          rawLogoConfig.customization?.cafeName ??
          existingNormalized.logoConfig.customization?.cafeName ??
          existingNormalized.cafeDisplayName
        ).trim().slice(0, 100) || existingNormalized.cafeDisplayName,
        initials: String(
          rawLogoConfig.customization?.initials ??
          deriveCafeInitials(
            rawLogoConfig.customization?.cafeName ??
            existingNormalized.cafeDisplayName
          )
        ).trim().toUpperCase().slice(0, 4) || deriveCafeInitials(existingNormalized.cafeDisplayName),
        backgroundColor: HEX_COLOR_RE.test(rawLogoConfig.customization?.backgroundColor || '')
          ? rawLogoConfig.customization.backgroundColor
          : existingNormalized.logoConfig.customization.backgroundColor,
        symbolColor: HEX_COLOR_RE.test(rawLogoConfig.customization?.symbolColor || '')
          ? rawLogoConfig.customization.symbolColor
          : existingNormalized.logoConfig.customization.symbolColor,
        textColor: HEX_COLOR_RE.test(rawLogoConfig.customization?.textColor || '')
          ? rawLogoConfig.customization.textColor
          : existingNormalized.logoConfig.customization.textColor,
        typography: VALID_LOGO_TYPOGRAPHIES.includes(rawLogoConfig.customization?.typography)
          ? rawLogoConfig.customization.typography
          : (existingNormalized.logoConfig.customization.typography || 'display'),
        customColors: rawLogoConfig.customization?.customColors !== undefined
          ? Boolean(rawLogoConfig.customization.customColors)
          : Boolean(existingNormalized.logoConfig.customization.customColors),
      },
    };

    if (requestedType === 'custom') {
      const candidateUrl = rawLogoConfig.imageUrl ?? body.logoUrl ?? body.logo ?? '';
      const checked = validateTenantLogoAssetUrl(candidateUrl, req.tenantId);
      if (!checked.valid) {
        return sendApiError(res, checked.status || 400, checked.code || 'VALIDATION_ERROR', checked.error);
      }
      if (!checked.url) {
        return sendApiError(res, 400, 'VALIDATION_ERROR', 'Custom logo requires a valid uploaded image URL.');
      }
      nextLogoConfig.imageUrl = checked.url;
      nextLogoConfig.format = String(
        rawLogoConfig.format || checked.url.split('.').pop()?.split('?')[0] || 'png'
      ).toLowerCase().slice(0, 16);
    }

    const clampNum = (v, min, max, fallback) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
    };

    const nextLogoSettings = {
      shape: VALID_LOGO_SHAPES.includes(rawLogoSettings.shape)
        ? rawLogoSettings.shape
        : existingNormalized.logoSettings.shape,
      variant: VALID_APPEARANCES.includes(rawLogoSettings.variant)
        ? rawLogoSettings.variant
        : existingNormalized.logoSettings.variant,
      backgroundColor: HEX_COLOR_RE.test(rawLogoSettings.backgroundColor || '')
        ? rawLogoSettings.backgroundColor
        : existingNormalized.logoSettings.backgroundColor,
      symbolColor: HEX_COLOR_RE.test(rawLogoSettings.symbolColor || '')
        ? rawLogoSettings.symbolColor
        : existingNormalized.logoSettings.symbolColor,
      textColor: HEX_COLOR_RE.test(rawLogoSettings.textColor || '')
        ? rawLogoSettings.textColor
        : existingNormalized.logoSettings.textColor,
      zoom: clampNum(rawLogoSettings.zoom, 0.5, 3, existingNormalized.logoSettings.zoom),
      offsetX: clampNum(rawLogoSettings.offsetX, -100, 100, existingNormalized.logoSettings.offsetX),
      offsetY: clampNum(rawLogoSettings.offsetY, -100, 100, existingNormalized.logoSettings.offsetY),
    };

    const previousSnapshot = {
      type: existingNormalized.logoConfig.type,
      imageUrl: existingNormalized.logoConfig.imageUrl || '',
      format: existingNormalized.logoConfig.format || '',
      templateId: existingNormalized.logoConfig.templateId,
      customization: existingNormalized.logoConfig.customization,
      logoSettings: existingNormalized.logoSettings,
    };

    const nextLogoUrl = nextLogoConfig.type === 'custom' ? nextLogoConfig.imageUrl : '';

    const updatedTenant = await Tenant.findByIdAndUpdate(
      req.tenantId,
      {
        $set: {
          'branding.logoConfig': nextLogoConfig,
          'branding.logoSettings': nextLogoSettings,
          'branding.logo': nextLogoUrl,
          'settings.logoUrl': nextLogoUrl,
          'branding.previousLogo': previousSnapshot,
        },
      },
      { new: true, runValidators: true }
    ).lean();

    if (!updatedTenant) {
      return sendApiError(res, 404, 'TENANT_NOT_FOUND', 'Café not found.');
    }

    await bumpCacheVersion('cafe', 'global');
    const serialized = publicTenantSettings(updatedTenant);
    emitCafeBrandingUpdated(req.tenantId, serialized.branding);

    // Safely remove superseded older asset after new logo + previous snapshot are persisted
    if (supersededPreviousUrl && supersededPreviousUrl !== nextLogoUrl && supersededPreviousUrl !== previousSnapshot.imageUrl) {
      await cleanupUnusedLocalLogoAsset({
        candidateUrl: supersededPreviousUrl,
        currentTenantId: req.tenantId,
        TenantModel: Tenant,
      });
    }

    return res.json({
      success: true,
      cafeId: serialized.id,
      branding: serialized.branding,
      tenant: serialized,
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/cafes/current/logo/restore-previous
router.post('/current/logo/restore-previous', protect, canEditBranding, async (req, res, next) => {
  try {
    if (!req.tenantId) {
      return sendApiError(res, 404, 'TENANT_NOT_FOUND', 'Café context not found.');
    }

    const existingTenant = await Tenant.findById(req.tenantId).lean();
    if (!existingTenant) {
      return sendApiError(res, 404, 'TENANT_NOT_FOUND', 'Café not found.');
    }

    const prevLogo = existingTenant?.branding?.previousLogo;
    if (!prevLogo || !VALID_LOGO_TYPES.includes(prevLogo.type)) {
      return sendApiError(res, 400, 'NO_PREVIOUS_LOGO', 'No previous logo configuration is available to restore.');
    }

    if (prevLogo.type === 'custom' && prevLogo.imageUrl) {
      const checked = validateTenantLogoAssetUrl(prevLogo.imageUrl, req.tenantId);
      if (!checked.valid) {
        return sendApiError(res, checked.status || 400, checked.code || 'VALIDATION_ERROR', checked.error);
      }
    }

    const currentNormalized = normalizeCafeBranding(existingTenant);
    const currentSnapshot = {
      type: currentNormalized.logoConfig.type,
      imageUrl: currentNormalized.logoConfig.imageUrl || '',
      format: currentNormalized.logoConfig.format || '',
      templateId: currentNormalized.logoConfig.templateId,
      customization: currentNormalized.logoConfig.customization,
      logoSettings: currentNormalized.logoSettings,
    };

    const restoredLogoUrl = prevLogo.type === 'custom' ? (prevLogo.imageUrl || '') : '';
    const updatedTenant = await Tenant.findByIdAndUpdate(
      req.tenantId,
      {
        $set: {
          'branding.logoConfig': {
            type: prevLogo.type,
            imageUrl: restoredLogoUrl,
            format: prevLogo.format || '',
            templateId: prevLogo.templateId || 'classic-coffee-cup',
            customization: prevLogo.customization || currentNormalized.logoConfig.customization,
          },
          'branding.logoSettings': prevLogo.logoSettings || currentNormalized.logoSettings,
          'branding.logo': restoredLogoUrl,
          'settings.logoUrl': restoredLogoUrl,
          'branding.previousLogo': currentSnapshot,
        },
      },
      { new: true, runValidators: true }
    ).lean();

    await bumpCacheVersion('cafe', 'global');
    const serialized = publicTenantSettings(updatedTenant);
    emitCafeBrandingUpdated(req.tenantId, serialized.branding);

    return res.json({
      success: true,
      cafeId: serialized.id,
      branding: serialized.branding,
      tenant: serialized,
    });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/cafes/current/logo
router.delete('/current/logo', protect, canEditBranding, async (req, res, next) => {
  try {
    if (!req.tenantId) {
      return sendApiError(res, 404, 'TENANT_NOT_FOUND', 'Café context not found.');
    }

    const existingTenant = await Tenant.findById(req.tenantId).lean();
    if (!existingTenant) {
      return sendApiError(res, 404, 'TENANT_NOT_FOUND', 'Café not found.');
    }

    const currentNormalized = normalizeCafeBranding(existingTenant);
    const themePalette = BACKEND_THEME_PALETTES[currentNormalized.theme] || BACKEND_THEME_PALETTES.emerald;
    const oldImageUrl = currentNormalized.logoConfig.type === 'custom' ? currentNormalized.logoConfig.imageUrl : '';
    const supersededPrevUrl = existingTenant?.branding?.previousLogo?.imageUrl || '';

    const defaultLogoConfig = {
      type: 'builtin',
      imageUrl: '',
      format: '',
      templateId: 'classic-coffee-cup',
      customization: {
        cafeName: currentNormalized.cafeDisplayName,
        initials: deriveCafeInitials(currentNormalized.cafeDisplayName),
        backgroundColor: themePalette.primaryColor,
        symbolColor: '#FFFFFF',
        textColor: '#FFFFFF',
        typography: 'display',
        customColors: false,
      },
    };

    const updatedTenant = await Tenant.findByIdAndUpdate(
      req.tenantId,
      {
        $set: {
          'branding.logoConfig': defaultLogoConfig,
          'branding.logo': '',
          'settings.logoUrl': '',
          'branding.previousLogo': {
            type: currentNormalized.logoConfig.type,
            imageUrl: oldImageUrl,
            format: currentNormalized.logoConfig.format || '',
            templateId: currentNormalized.logoConfig.templateId,
            customization: currentNormalized.logoConfig.customization,
            logoSettings: currentNormalized.logoSettings,
          },
        },
      },
      { new: true, runValidators: true }
    ).lean();

    await bumpCacheVersion('cafe', 'global');
    const serialized = publicTenantSettings(updatedTenant);
    emitCafeBrandingUpdated(req.tenantId, serialized.branding);

    if (supersededPrevUrl && supersededPrevUrl !== oldImageUrl) {
      await cleanupUnusedLocalLogoAsset({
        candidateUrl: supersededPrevUrl,
        currentTenantId: req.tenantId,
        TenantModel: Tenant,
      });
    }

    return res.json({
      success: true,
      cafeId: serialized.id,
      branding: serialized.branding,
      tenant: serialized,
    });
  } catch (error) {
    next(error);
  }
});

// ── GET /api/cafes - List All Cafes with Profiles (batched counts, zero N+1) ───
router.get('/', async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req);
    const redis = getRedisClient();
    const cacheKey = `cafes:list:p${page}:l${limit}`;
    if (redis) {
      try {
        const cached = await redis.get(cacheKey);
        if (cached) return res.status(200).json(JSON.parse(cached));
      } catch { /* fallback to DB */ }
    }

    const { list, total } = await runWithSystemTenantAccess(async () => {
      const [tenants, count] = await Promise.all([
        Tenant.find()
          .select('name slug status plan settings createdAt')
          .sort({ name: 1, _id: 1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        Tenant.countDocuments(),
      ]);

      const tenantIds = tenants.map((t) => t._id);
      const [tableCounts, productCounts] = tenantIds.length > 0
        ? await Promise.all([
            Table.aggregate([
              { $match: { tenantId: { $in: tenantIds } } },
              { $group: { _id: '$tenantId', count: { $sum: 1 } } },
            ]),
            Product.aggregate([
              { $match: { tenantId: { $in: tenantIds } } },
              { $group: { _id: '$tenantId', count: { $sum: 1 } } },
            ]),
          ])
        : [[], []];

      const tableCountMap = new Map(tableCounts.map((r) => [String(r._id), r.count]));
      const productCountMap = new Map(productCounts.map((r) => [String(r._id), r.count]));

      const cafesList = tenants.map((t) => ({
        id: String(t._id),
        name: t.settings?.cafeName || t.name,
        slug: t.slug,
        status: t.status,
        plan: t.plan,
        branding: {
          primaryColor: t.settings?.primaryColor || '#c96b18',
          secondaryColor: t.settings?.accentColor || '#1a0f08',
        },
        settings: {
          cafeName: t.settings?.cafeName || t.name,
          logoUrl: t.settings?.logoUrl || '',
          tagline: t.settings?.tagline || '',
          primaryColor: t.settings?.primaryColor || '#c96b18',
          accentColor: t.settings?.accentColor || '#1a0f08',
          currency: t.settings?.currency || 'INR',
          taxRate: Number(t.settings?.taxRate ?? 5),
          address: t.settings?.address || '',
          contactEmail: t.settings?.contactEmail || '',
          contactPhone: t.settings?.contactPhone || '',
          openingHours: t.settings?.openingHours || {},
        },
        tableCount: tableCountMap.get(String(t._id)) || 0,
        productCount: productCountMap.get(String(t._id)) || 0,
        createdAt: t.createdAt,
      }));

      return { list: cafesList, total: count };
    });

    const payload = {
      success: true,
      data: {
        cafes: list,
        pagination: formatPagination(page, limit, total),
      },
    };
    if (redis) {
      try {
        await redis.set(cacheKey, JSON.stringify(payload), 'EX', 15);
      } catch { /* non-fatal */ }
    }
    return res.status(200).json(payload);
  } catch (error) {
    next(error);
  }
});

const slugify = (text) => {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
};

// ── 10. Create Cafe / Start Free Trial ───────────────────────────────────────
// POST /api/cafes
router.post('/', async (req, res, next) => {
  try {
    const { name, ownerEmail, trialDays } = req.body;
    if (!name || !name.trim()) {
      return sendApiError(res, 400, 'VALIDATION_ERROR', 'Cafe name is required.');
    }

    const trimmedName = name.trim();
    const candidateSlug = slugify(trimmedName);
    const normalizedEmail = ownerEmail ? String(ownerEmail).trim().toLowerCase() : '';

    const existingTenant = await runWithSystemTenantAccess(async () => {
      return Tenant.findOne({ slug: candidateSlug }).lean();
    });
    if (existingTenant) {
      return sendApiError(res, 409, 'CAFE_SLUG_EXISTS', 'A cafe with this slug already exists.');
    }

    if (normalizedEmail) {
      const existingUser = await runWithSystemTenantAccess(async () => {
        return User.findOne({ email: normalizedEmail }).lean();
      });
      if (existingUser) {
        return sendApiError(
          res,
          409,
          'OWNER_ALREADY_EXISTS',
          'This email is already associated with an existing cafe owner.'
        );
      }
    }

    const days = Math.max(1, Number(trialDays) || 14);
    const trialEndsAt = new Date(Date.now() + days * 86400000);

    const tenant = await runWithSystemTenantAccess(async () => {
      const tenant = await Tenant.create({
        name: trimmedName,
        slug: candidateSlug,
        status: 'active',
        plan: 'starter',
        subscription: {
          plan: 'starter',
          status: 'trial',
          trialEndsAt,
        },
        settings: {
          cafeName: trimmedName,
          primaryColor: '#075B43',
          accentColor: '#D6AE63',
          currency: 'INR',
          timezone: 'Asia/Kolkata',
          taxRate: 5,
        },
        branding: {
          logo: '',
          cafeDisplayName: trimmedName,
          tagline: '',
          primaryColor: '#075B43',
          theme: 'emerald',
          appearance: 'light',
        },
      });

      await ensureMainBranch(tenant._id, trimmedName).catch(() => {});

      try {
        const catCoffee = await Category.create({
          tenantId: tenant._id,
          name: 'Coffee & Brews',
          icon: '☕',
          active: true,
          sortOrder: 1,
        });
        const catDrinks = await Category.create({
          tenantId: tenant._id,
          name: 'Cold Beverages',
          icon: '🧊',
          active: true,
          sortOrder: 2,
        });
        const catBites = await Category.create({
          tenantId: tenant._id,
          name: 'Burgers & Bites',
          icon: '🍔',
          active: true,
          sortOrder: 3,
        });
        const catPizza = await Category.create({
          tenantId: tenant._id,
          name: 'Pizzas',
          icon: '🍕',
          active: true,
          sortOrder: 4,
        });
        const catDessert = await Category.create({
          tenantId: tenant._id,
          name: 'Desserts & Bakery',
          icon: '🍰',
          active: true,
          sortOrder: 5,
        });

        await Product.create([
          {
            tenantId: tenant._id,
            name: 'Espresso',
            description: 'Rich, bold single shot made with freshly roasted 100% Arabica beans',
            price: 120,
            image: 'https://images.unsplash.com/photo-1510591509098-f4fdc6d0ff04?auto=format&fit=crop&w=800&q=80',
            category: catCoffee._id,
            available: true,
            popular: true,
            rating: 4.8,
            prepTime: 4,
            kitchenStation: 'BAR',
          },
          {
            tenantId: tenant._id,
            name: 'Cappuccino',
            description: 'Double shot espresso layered with silky steamed milk and dusted cocoa',
            price: 160,
            image: 'https://images.unsplash.com/photo-1572442388796-11668a67e53d?auto=format&fit=crop&w=800&q=80',
            category: catCoffee._id,
            available: true,
            popular: true,
            rating: 4.9,
            prepTime: 5,
            kitchenStation: 'BAR',
          },
          {
            tenantId: tenant._id,
            name: 'Iced Latte',
            description: 'Smooth espresso poured over chilled whole milk and crystal ice',
            price: 180,
            image: 'https://images.unsplash.com/photo-1517701550927-30cf4ba1dba5?auto=format&fit=crop&w=800&q=80',
            category: catDrinks._id,
            available: true,
            popular: true,
            rating: 4.8,
            prepTime: 4,
            kitchenStation: 'BAR',
          },
          {
            tenantId: tenant._id,
            name: 'Classic Veg Burger',
            description: 'Crispy herb potato patty, melted cheddar, lettuce, and secret house dressing',
            price: 199,
            image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80',
            category: catBites._id,
            available: true,
            popular: true,
            rating: 4.8,
            prepTime: 12,
            kitchenStation: 'KITCHEN',
          },
          {
            tenantId: tenant._id,
            name: 'Margherita Classica',
            description: 'Wood-fired thin crust, San Marzano tomato sauce, fresh mozzarella, and fresh basil',
            price: 320,
            image: 'https://images.unsplash.com/photo-1604382355076-af4b0eb60143?auto=format&fit=crop&w=800&q=80',
            category: catPizza._id,
            available: true,
            popular: true,
            rating: 4.9,
            prepTime: 15,
            kitchenStation: 'KITCHEN',
          },
          {
            tenantId: tenant._id,
            name: 'Butter Croissant',
            description: 'Flaky, golden-baked layered French pastry served warm with butter',
            price: 150,
            image: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=800&q=80',
            category: catDessert._id,
            available: true,
            popular: false,
            rating: 4.7,
            prepTime: 3,
            kitchenStation: 'BAKERY',
          },
        ]);
      } catch {
        // Non-blocking in case of partial creation
      }

      return tenant;
    });

    return sendApiSuccess(res, 201, {
      cafe: {
        id: String(tenant._id),
        name: tenant.name,
        slug: tenant.slug,
        status: 'TRIAL',
        trialEndsAt: trialEndsAt.toISOString(),
      },
    });
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.slug) {
      return sendApiError(res, 409, 'CAFE_SLUG_EXISTS', 'A cafe with this slug already exists.');
    }
    next(error);
  }
});

export default router;
