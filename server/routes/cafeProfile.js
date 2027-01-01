import express from 'express';
import Tenant from '../models/Tenant.js';
import Branch from '../models/Branch.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import Customer from '../models/Customer.js';
import Table from '../models/Table.js';
import { protect, authorizeRoles, authorizeRolesOrPermissions } from '../middleware/auth.js';
import { runWithTenant, runWithSystemTenantAccess } from '../utils/tenantContext.js';
import { publicTenantSettings } from '../utils/tenantSecrets.js';
import { sendApiError } from '../utils/apiResponse.js';
import {
  applyAppearanceSettings,
  applyPaymentGatewaySettings,
  getPaymentGatewayStatus,
} from '../services/cafeSettingsService.js';

const router = express.Router();
const canEditAppearance = authorizeRolesOrPermissions(['owner', 'admin'], ['settings.manage']);

const assertAuthorizedCafeRequest = (req, res) => {
  if (!req.user?.tenantId) {
    sendApiError(res, 403, 'CAFE_MEMBERSHIP_REQUIRED', 'No café membership is associated with this account.');
    return false;
  }
  const requestedCafeId =
    req.headers['x-cafe-id'] ||
    req.headers['x-tenant-id'] ||
    req.query?.cafeId ||
    req.query?.tenantId ||
    null;

  if (requestedCafeId && String(requestedCafeId) !== String(req.user.tenantId)) {
    sendApiError(res, 403, 'CAFE_ACCESS_DENIED', 'You do not have access to this cafe.');
    return false;
  }
  return true;
};

// GET /api/cafe/profile — Authenticated cafe profile derived strictly from user session
router.get('/profile', protect, async (req, res, next) => {
  try {
    if (!assertAuthorizedCafeRequest(req, res)) return;
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');

    const cafeId = req.user.tenantId;
    const [tenant, branches] = await Promise.all([
      runWithSystemTenantAccess(async () => await Tenant.findById(cafeId).lean()),
      runWithTenant(cafeId, async () => await Branch.find({ active: true }).sort({ isMain: -1, createdAt: 1 }).lean()),
    ]);

    if (!tenant) {
      return sendApiError(res, 404, 'TENANT_NOT_FOUND', 'Café not found.');
    }

    const serialized = publicTenantSettings(tenant);
    return res.json({
      success: true,
      cafeId: serialized.id,
      cafe: serialized,
      branding: serialized.branding,
      branches,
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/cafe/branding — Alias to authenticated cafe branding
router.get('/branding', protect, async (req, res, next) => {
  try {
    if (!assertAuthorizedCafeRequest(req, res)) return;
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');

    const cafeId = req.user.tenantId;
    const [tenant, branches] = await Promise.all([
      runWithSystemTenantAccess(async () => await Tenant.findById(cafeId).lean()),
      runWithTenant(cafeId, async () => await Branch.find({ active: true }).sort({ isMain: -1, createdAt: 1 }).lean()),
    ]);

    if (!tenant) {
      return sendApiError(res, 404, 'TENANT_NOT_FOUND', 'Café not found.');
    }

    const serialized = publicTenantSettings(tenant);
    return res.json({
      success: true,
      cafeId: serialized.id,
      branding: serialized.branding,
      tenant: serialized,
      branches,
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/cafe/dashboard — Scoped dashboard summary strictly for authenticated cafe
router.get('/dashboard', protect, async (req, res, next) => {
  try {
    if (!assertAuthorizedCafeRequest(req, res)) return;
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');

    const cafeId = req.user.tenantId;
    const tenant = await runWithSystemTenantAccess(async () => await Tenant.findById(cafeId).lean());
    if (!tenant) {
      return sendApiError(res, 404, 'TENANT_NOT_FOUND', 'Café not found.');
    }

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [ordersCount, productsCount, customersCount, tablesCount, todayRevenueAgg] = await runWithTenant(
      cafeId,
      () =>
        Promise.all([
          Order.countDocuments({}),
          Product.countDocuments({}),
          Customer.countDocuments({}),
          Table.countDocuments({ active: true }),
          Order.aggregate([
            { $match: { createdAt: { $gte: startOfToday }, paymentStatus: 'paid' } },
            { $group: { _id: null, revenue: { $sum: '$total' }, orders: { $sum: 1 } } },
          ]),
        ])
    );

    const todaySummary = todayRevenueAgg[0] || { revenue: 0, orders: 0 };
    const serialized = publicTenantSettings(tenant);

    return res.json({
      success: true,
      cafeId: serialized.id,
      cafe: serialized,
      dashboardTitle: `${serialized.name} Admin`,
      stats: {
        totalOrders: ordersCount,
        totalProducts: productsCount,
        totalCustomers: customersCount,
        activeTables: tablesCount,
        todayRevenue: todaySummary.revenue || 0,
        todayOrders: todaySummary.orders || 0,
      },
    });
  } catch (error) {
    next(error);
  }
});

// PATCH /api/cafe/settings/appearance — Independent appearance & branding update (never touches payment credentials)
router.patch('/settings/appearance', protect, canEditAppearance, async (req, res, next) => {
  try {
    if (!assertAuthorizedCafeRequest(req, res)) return;
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');

    const payload = req.body?.settings && typeof req.body.settings === 'object'
      ? req.body.settings
      : (req.body || {});

    const result = await applyAppearanceSettings({
      cafeId: req.user.tenantId,
      payload,
    });
    return res.json(result);
  } catch (error) {
    if (error?.status) {
      return sendApiError(res, error.status, error.code || 'VALIDATION_ERROR', error.message, error.field ? { field: error.field } : undefined);
    }
    next(error);
  }
});

// GET /api/cafe/settings/payment-gateway — Payment gateway connection status (secrets never exposed)
router.get('/settings/payment-gateway', protect, authorizeRoles('owner'), async (req, res, next) => {
  try {
    if (!assertAuthorizedCafeRequest(req, res)) return;
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    const result = await getPaymentGatewayStatus(req.user.tenantId);
    return res.json({
      success: true,
      cafeId: String(req.user.tenantId),
      ...result,
    });
  } catch (error) {
    if (error?.status) {
      return sendApiError(res, error.status, error.code || 'VALIDATION_ERROR', error.message);
    }
    next(error);
  }
});

// PATCH /api/cafe/settings/payment-gateway — Dedicated Razorpay configuration & credential validation
router.patch('/settings/payment-gateway', protect, authorizeRoles('owner'), async (req, res, next) => {
  try {
    if (!assertAuthorizedCafeRequest(req, res)) return;
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');

    const paymentPayload = req.body?.payment && typeof req.body.payment === 'object'
      ? req.body.payment
      : (req.body || {});

    const result = await applyPaymentGatewaySettings({
      cafeId: req.user.tenantId,
      paymentPayload,
      wizardProgress: req.body?.wizardProgress,
    });
    return res.json(result);
  } catch (error) {
    if (error?.status) {
      return res.status(error.status).json({
        error: error.message,
        code: error.code || 'VALIDATION_ERROR',
        ...(error.field ? { field: error.field } : {}),
      });
    }
    next(error);
  }
});

export default router;
