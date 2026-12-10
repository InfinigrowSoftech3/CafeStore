import express from 'express';
import mongoose from 'mongoose';
import Razorpay from 'razorpay';
import Order, { getNextOrderNumber } from '../models/Order.js';
import Payment from '../models/Payment.js';
import PaymentLedger from '../models/PaymentLedger.js';
import FulfilmentAlert from '../models/FulfilmentAlert.js';
import Tenant from '../models/Tenant.js';
import { decryptTenantCredentials } from '../utils/tenantSecrets.js';
import Product from '../models/Product.js';
import Table from '../models/Table.js';
import DiningSession from '../models/DiningSession.js';
import DiningBill from '../models/DiningBill.js';
import Customer from '../models/Customer.js';
import { normalizePhoneNumber } from '../utils/phoneNormalizer.js';
import { authorizeRoles, cashiers, kitchenStaff, orderReaders, ownerOrManager, protect } from '../middleware/auth.js';
import { createReceiptData, ensureReceiptNumber, generateReceiptPdf } from '../services/receipt.js';
import {
  generateOrderAccessToken,
  generateIdempotentAccessToken,
  hashAccessToken,
  verifyAccessToken,
  validateAndFetchProductPrices,
  calculateServerTotals,
} from '../utils/orderSecurity.js';
import { confirmOrderAndDeduct, restoreForOrder, validateInventoryForOrder } from '../services/inventoryService.js';
import { requireActiveDiningSession } from '../utils/diningSession.js';
import { verifyTableQrToken } from '../utils/tableQr.js';
import { withMongoTransaction } from '../utils/mongoTransaction.js';
import { openLiveStream, publishLiveUpdate, publishNewOrder, publishOrderUpdate, publishTableStatus, tenantChannel } from '../services/liveUpdates.js';
import { writeAuditLog } from '../services/auditLog.js';
import { incrementMetric } from '../utils/metrics.js';
import Coupon from '../models/Coupon.js';
import { calculateCouponDiscount, claimCoupon, findAvailableCoupon, normalizeCouponCode } from '../services/couponService.js';
import { awardLoyaltyPoints, reverseLoyaltyPoints } from '../services/loyaltyService.js';
import { syncTableStatusForOrder } from '../services/tableLifecycle.js';
import {
  getVersionedCache,
  setVersionedCache,
  invalidateOrderCaches,
  coalesceInFlight,
  serveVersionedJson,
} from '../utils/cache.js';
import { resolveFulfilmentAlerts, retryOrderFulfilment } from '../services/fulfilmentService.js';

const router = express.Router();

const publicReceiptUrl = (req, orderId, accessToken) => {
  const baseUrl = process.env.PUBLIC_APP_URL || process.env.CUSTOMER_APP_URL || process.env.CLIENT_URL || (process.env.NODE_ENV === 'production' ? 'https://cafestore-customer.vercel.app' : `https://${req.get('host')}`);
  if (!baseUrl) return '';
  return `${baseUrl.replace(/\/$/, '')}/receipt/${orderId}?accessToken=${encodeURIComponent(accessToken)}`;
};

const getAuthorizedReceipt = async (req) => {
  const { accessToken } = req.query;
  if (!accessToken) {
    const error = new Error('Access token is required.');
    error.status = 401;
    throw error;
  }
  if (!mongoose.isValidObjectId(req.params.id)) {
    const error = new Error('Invalid order ID.');
    error.status = 400;
    throw error;
  }
  const order = await Order.findById(req.params.id).lean();
  if (!order) {
    const error = new Error('Order not found.');
    error.status = 404;
    throw error;
  }
  if (!verifyAccessToken(accessToken, order.accessTokenHash)) {
    const error = new Error('Invalid access token.');
    error.status = 403;
    throw error;
  }

  let bill = null;
  if (order.diningSessionId) {
    bill = await DiningBill.findOne({ diningSessionId: order.diningSessionId });
    if (!bill) bill = await DiningBill.create({ diningSessionId: order.diningSessionId });
    await ensureReceiptNumber(bill);
  }

  const orders = order.diningSessionId
    ? await Order.find({ diningSessionId: order.diningSessionId, orderStatus: { $ne: 'cancelled' } }).sort({ createdAt: 1 }).lean()
    : [order];

  const receipt = await createReceiptData({
    orders,
    bill,
    tableNumber: order.tableNumber,
    tenantSettings: req.tenant.settings,
    receiptUrl: publicReceiptUrl(req, order._id, accessToken),
  });
  return { order, bill, receipt };
};

// POST /api/orders — Create order (public)
// SECURITY: Accepts only productId, quantity, variantId, addonIds
// Backend fetches real prices from MongoDB
router.post('/', async (req, res) => {
  try {
    const { tableNumber, tableToken, customer, items, paymentMethod, notes } = req.body;
    const couponCode = normalizeCouponCode(req.body?.couponCode);

    // Validate required fields
    const tableClaims = verifyTableQrToken(tableToken);
    if (!tableClaims) return res.status(400).json({ error: 'A valid, unexpired table QR token is required.' });
    if (String(tableClaims.tenantId) !== String(req.tenantId)) return res.status(404).json({ error: 'Invalid table QR code.' });

    if (!customer?.name?.trim() || !customer?.phone?.trim()) {
      return res.status(400).json({ error: 'Customer name and phone are required.' });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'At least one item is required.' });
    }

    if (!['razorpay', 'cash'].includes(paymentMethod)) {
      return res.status(400).json({ error: 'Invalid payment method.' });
    }

    // Check idempotency key and phone syntax synchronously before hitting MongoDB
    const rawIdempotencyKey = req.body?.idempotencyKey || req.headers['idempotency-key'];
    if (typeof rawIdempotencyKey !== 'string' || rawIdempotencyKey.trim().length < 8 || rawIdempotencyKey.trim().length > 100) {
      return res.status(400).json({ error: 'A unique idempotency key between 8 and 100 characters is required.' });
    }
    const idempotencyKey = rawIdempotencyKey.trim();

    const normalizedPhone = normalizePhoneNumber(customer.phone);
    if (!normalizedPhone) {
      return res.status(400).json({ error: 'Customer phone number is invalid.' });
    }
    const customerName = String(customer.name).trim();
    const customerEmail = typeof customer.email === 'string' ? customer.email.trim().toLowerCase() : '';
    const explicitMarketingConsent = customer.marketingConsent === true;

    // Fetch table, idempotent order, and product prices in parallel
    const [table, existingOrder, validatedItems] = await Promise.all([
      Table.findOne({ _id: tableClaims.tableId, active: true }).lean(),
      Order.findOne({ idempotencyKey }).lean(),
      validateAndFetchProductPrices(items, Product, req.tenantId),
    ]);

    if (!table) {
      return res.status(400).json({ error: 'Invalid or inactive table.' });
    }
    if (table.tenantId && String(table.tenantId) !== String(req.tenantId)) {
      return res.status(403).json({ error: 'Table does not belong to this café.' });
    }
    const normalizedTableNumber = table.tableNumber;
    if (tableNumber !== undefined && Number(tableNumber) !== normalizedTableNumber) {
      return res.status(400).json({ error: 'Table number does not match the signed table QR token.' });
    }

    if (existingOrder) {
      const derivedToken = generateIdempotentAccessToken(idempotencyKey);
      if (verifyAccessToken(derivedToken, existingOrder.accessTokenHash)) {
        return res.status(200).json({
          order: {
            _id: existingOrder._id,
            orderNumber: existingOrder.orderNumber,
            tableNumber: existingOrder.tableNumber,
            customer: existingOrder.customer,
            items: existingOrder.items,
            subtotal: existingOrder.subtotal,
            discount: existingOrder.discount || 0,
            couponCode: existingOrder.couponCode || '',
            tax: existingOrder.tax,
            total: existingOrder.total,
            paymentMethod: existingOrder.paymentMethod,
            paymentStatus: existingOrder.paymentStatus,
            cashVerificationStatus: existingOrder.cashVerificationStatus,
            orderStatus: existingOrder.orderStatus,
            createdAt: existingOrder.createdAt,
          },
          accessToken: derivedToken,
          idempotent: true,
        });
      }
    }

    // Parallelize recent-duplicate guard, inventory pre-check, and optional dining session lookup
    const [recentDuplicate, inventoryErrors, resolvedSession] = await Promise.all([
      Order.findOne({
        tableNumber: normalizedTableNumber,
        'customer.name': customerName,
        'customer.phone': { $in: [normalizedPhone, String(customer.phone).trim()] },
        paymentMethod,
        orderStatus: { $ne: 'cancelled' },
        paymentStatus: { $nin: ['failed', 'cancelled'] },
        idempotencyKey: { $ne: idempotencyKey },
        ...(req.body?.replacedOrderId && mongoose.isValidObjectId(req.body.replacedOrderId)
          ? { _id: { $ne: req.body.replacedOrderId } }
          : {}),
        createdAt: { $gte: new Date(Date.now() - 2000) },
      }).sort({ createdAt: -1 }).select('items').lean(),
      validateInventoryForOrder(validatedItems),
      req.body?.diningSessionToken
        ? requireActiveDiningSession(req.body.diningSessionToken).catch(() => null)
        : Promise.resolve(null),
    ]);

    if (recentDuplicate && recentDuplicate.items?.length === validatedItems.length) {
      const sameItems = validatedItems.every((item, idx) => {
        const existing = recentDuplicate.items[idx];
        return existing && String(existing.product) === String(item.product) && existing.quantity === item.quantity;
      });
      if (sameItems) {
        return res.status(409).json({
          error: 'An identical order was just placed. Please wait a moment.',
          code: 'DUPLICATE_ORDER_ATTEMPT',
          orderId: recentDuplicate._id,
        });
      }
    }

    let diningSessionId = null;
    if (resolvedSession && Number(resolvedSession.tableNumber) === normalizedTableNumber) {
      diningSessionId = resolvedSession._id;
    }
    if (inventoryErrors.length > 0) {
      return res.status(409).json({
        error: 'Some items are no longer available in the requested quantity.',
        code: 'INVENTORY_INSUFFICIENT',
        details: inventoryErrors.map(e => ({
          inventoryItem: e.inventoryItem,
          needed: e.needed,
          available: e.available,
          unit: e.unit,
        })),
      });
    }

    // Calculate totals server-side
    const taxRate = Number(req.tenant.settings?.taxRate ?? 5);
    const baseTotals = calculateServerTotals(validatedItems, taxRate);
    const subtotal = baseTotals.subtotal;
    const coupon = couponCode ? await findAvailableCoupon(couponCode) : null;
    if (couponCode && !coupon) return res.status(400).json({ error: 'Coupon is invalid, expired, or fully redeemed.' });
    if (coupon && subtotal < coupon.minimumSubtotal) return res.status(400).json({ error: `Minimum cart subtotal is ₹${coupon.minimumSubtotal}.` });
    const discount = coupon ? calculateCouponDiscount(coupon, subtotal) : 0;
    const tax = Number(((subtotal - discount) * taxRate / 100).toFixed(2));
    const total = Number((subtotal - discount + tax).toFixed(2));

    // Defer customer revenue/order stats & coupon redemption for online payments until gateway verification succeeds.
    const isOnlinePayment = paymentMethod === 'razorpay';
    const shouldConfirmCashImmediately = paymentMethod === 'cash' && req.body?.confirmCashOrder === true;
    const now = new Date();
    const customerUpsertOps = {
      $setOnInsert: {
        tenantId: req.tenantId,
        name: customerName || 'Guest',
        phone: normalizedPhone,
        email: customerEmail || '',
        marketingConsent: explicitMarketingConsent,
        marketingConsentAt: explicitMarketingConsent ? now : null,
        firstOrderAt: now,
        status: 'active',
        ...(isOnlinePayment ? { totalOrders: 0, totalSpent: 0 } : {}),
      },
      $set: { lastOrderAt: now },
      ...(isOnlinePayment ? {} : { $inc: { totalOrders: 1, totalSpent: total } }),
    };
    let customerDoc;
    const upsertCustomerPromise = (async () => {
      try {
        return await Customer.findOneAndUpdate(
          { phone: normalizedPhone },
          customerUpsertOps,
          { new: true, upsert: true }
        );
      } catch (upsertErr) {
        if (upsertErr?.code === 11000) {
          return Customer.findOneAndUpdate(
            { phone: normalizedPhone },
            isOnlinePayment
              ? { $set: { lastOrderAt: now } }
              : { $set: { lastOrderAt: now }, $inc: { totalOrders: 1, totalSpent: total } },
            { new: true }
          );
        }
        throw upsertErr;
      }
    })();

    // Generate secure access token & allocate order number in parallel with Customer stats upsert
    const accessToken = idempotencyKey
      ? generateIdempotentAccessToken(idempotencyKey)
      : generateOrderAccessToken();
    const accessTokenHash = hashAccessToken(accessToken);

    const [upsertedCustomer, preAllocatedOrderNumber] = await Promise.all([
      upsertCustomerPromise,
      getNextOrderNumber(req.tenantId),
    ]);
    customerDoc = upsertedCustomer;

    const customerPatch = {};
    if (customerName && (!customerDoc.name || customerDoc.name.toLowerCase() === 'guest')) {
      customerPatch.name = customerName;
    }
    if (customerEmail && !customerDoc.email) {
      customerPatch.email = customerEmail;
    }
    if (explicitMarketingConsent && !customerDoc.marketingConsent && customerDoc.status !== 'blocked') {
      customerPatch.marketingConsent = true;
      customerPatch.marketingConsentAt = now;
      customerPatch.marketingOptOutAt = null;
      if (customerDoc.status === 'unsubscribed') {
        customerPatch.status = 'active';
      }
    }
    if (Object.keys(customerPatch).length > 0) {
      customerDoc = await Customer.findOneAndUpdate(
        { _id: customerDoc._id },
        { $set: customerPatch },
        { new: true }
      ) || customerDoc;
    }

    const needsTableUpdate = table.status !== 'OCCUPIED' ||
      (diningSessionId && String(table.currentSessionId || '') !== String(diningSessionId));

    // Create order with server-calculated totals only
    let order;
    let couponClaimed = false;
    const createOrderAndPayment = async (session) => {
        try {
        if (coupon && !isOnlinePayment) {
          const claimed = await claimCoupon(coupon, session);
          if (!claimed) {
            const error = new Error('Coupon is no longer available.');
            error.status = 409;
            throw error;
          }
          couponClaimed = true;
        }
        [order] = await Order.create([{
      orderNumber: preAllocatedOrderNumber,
      tableNumber: normalizedTableNumber,
      diningSessionId: diningSessionId || undefined,
      customerId: customerDoc._id,
      customer: {
        name: customerName,
        phone: normalizedPhone,
        email: customerDoc.email || customerEmail,
        marketingConsent: customerDoc.marketingConsent,
      },
      items: validatedItems,
      subtotal,
      discount,
      couponCode: coupon?.code || '',
      couponClaimed: Boolean(coupon && !isOnlinePayment && couponClaimed),
      customerStatsRecorded: !isOnlinePayment,
      tax,
      total,
      taxRate,
      currency: String(req.tenant.settings?.currency || 'INR'),
      paymentMethod,
      paymentStatus: 'pending',
      cashVerificationStatus: paymentMethod === 'cash' ? 'pending' : 'not_required',
      orderStatus: 'pending',
      notes: String(notes || '').slice(0, 500),
      accessTokenHash,
      idempotencyKey: idempotencyKey || undefined,
      statusHistory: [{
        status: 'pending',
        previousStatus: null,
        changedAt: new Date(),
        reason: 'Order placed',
      }],
        }], { session });

        await Payment.create([{
          orderId: order._id,
          idempotencyKey: idempotencyKey || `order:${order._id}`,
          provider: paymentMethod,
          amount: total,
          currency: String(req.tenant.settings?.currency || 'INR'),
          status: 'pending',
        }], { session });

        } catch (error) {
          if (!session && couponClaimed) {
            await Coupon.updateOne({ _id: coupon._id, usageCount: { $gt: 0 } }, { $inc: { usageCount: -1 } });
            couponClaimed = false;
          }
          if (!session && order?._id) await Order.deleteOne({ _id: order._id });
          if (!session && order?._id) await Payment.deleteOne({ orderId: order._id });
          throw error;
        }
    };
    await withMongoTransaction(createOrderAndPayment, () => createOrderAndPayment(undefined));

    // If customer explicitly confirmed Cash Payment at checkout, transition order to CONFIRMED immediately
    // and deduct inventory so Admin Dashboard & KDS receive it as a ready-to-prepare cash order with PENDING payment.
    if (shouldConfirmCashImmediately) {
      try {
        const confirmResult = await confirmOrderAndDeduct(order._id, {
          additionalUpdates: {
            cashVerificationStatus: 'confirmed',
          },
          reason: 'Customer confirmed Cash Payment',
        });
        order = confirmResult.order;
      } catch (confirmErr) {
        if (couponClaimed && coupon?._id) {
          await Coupon.updateOne({ _id: coupon._id, usageCount: { $gt: 0 } }, { $inc: { usageCount: -1 } }).catch(() => {});
        }
        await Customer.updateOne(
          { _id: customerDoc._id },
          { $inc: { totalOrders: -1, totalSpent: -total } }
        ).catch(() => {});
        await Promise.all([
          Order.deleteOne({ _id: order._id }),
          Payment.deleteOne({ orderId: order._id }),
        ]).catch(() => {});
        const status = confirmErr.statusCode || confirmErr.status || 409;
        return res.status(status).json({
          error: confirmErr.message || 'Unable to confirm cash order due to inventory.',
          code: confirmErr.code || 'ORDER_CONFIRM_FAILED',
          details: confirmErr.details,
        });
      }
    }

    // If switching to Cash after a failed/cancelled online attempt, cancel the abandoned online order cleanly.
    const replacedOrderId = req.body?.replacedOrderId;
    const replacedOrderAccessToken = req.body?.replacedOrderAccessToken;
    if (
      shouldConfirmCashImmediately &&
      replacedOrderId &&
      mongoose.isValidObjectId(replacedOrderId) &&
      typeof replacedOrderAccessToken === 'string' &&
      replacedOrderAccessToken.length > 0
    ) {
      try {
        const priorOrder = await Order.findById(replacedOrderId);
        if (
          priorOrder &&
          priorOrder.paymentMethod === 'razorpay' &&
          priorOrder.paymentStatus !== 'paid' &&
          verifyAccessToken(replacedOrderAccessToken, priorOrder.accessTokenHash)
        ) {
          if (priorOrder.orderStatus !== 'cancelled') {
            priorOrder.orderStatus = 'cancelled';
            if (priorOrder.paymentStatus !== 'failed') {
              priorOrder.paymentStatus = 'cancelled';
            }
            priorOrder.paymentFailureReason = priorOrder.paymentFailureReason || 'Customer switched to Cash Payment';
            priorOrder.statusHistory.push({
              status: 'cancelled',
              previousStatus: priorOrder.orderStatus,
              changedAt: new Date(),
              reason: 'Replaced by explicit Cash Payment order',
            });
            await priorOrder.save();
          }
          await Payment.updateOne(
            { orderId: priorOrder._id, status: { $ne: 'captured' } },
            { $set: { status: 'cancelled', cancelledAt: new Date() } }
          );
        }
      } catch {
        // Non-fatal cleanup of prior unpaid online attempt
      }
    }

    const customerSnapshot = {
      customerId: customerDoc._id,
      name: customerName,
      phone: normalizedPhone,
      email: customerDoc.email || customerEmail || '',
    };

    if (diningSessionId) {
      await DiningSession.updateOne(
        { _id: diningSessionId },
        { $set: { customer: customerSnapshot } }
      ).catch(() => {});
    }

    if (!isOnlinePayment || diningSessionId) {
      if (needsTableUpdate || !table.currentCustomer?.name) {
        const updatedTable = await Table.findOneAndUpdate(
          {
            _id: table._id,
            ...(diningSessionId ? {} : { status: { $ne: 'OCCUPIED' } }),
          },
          {
            $set: {
              status: 'OCCUPIED',
              currentCustomer: customerSnapshot,
              reservation: {},
              ...(diningSessionId ? { currentSessionId: diningSessionId } : {}),
            },
          },
          { new: true }
        ).lean().catch(() => null);
        if (updatedTable) {
          publishTableStatus(updatedTable);
        }
      }
    }

    // Online (razorpay) orders MUST NOT appear in Admin Dashboard or KDS until backend verifies payment!
    if (!isOnlinePayment) {
      publishNewOrder(order);
    }
    invalidateOrderCaches(req.tenantId, { todayOnly: true }).catch(() => {});

    // Return order with access token (only on creation)
    res.status(201).json({
      order: {
        _id: order._id,
        orderNumber: order.orderNumber,
        tableNumber: order.tableNumber,
        customerId: order.customerId,
        customer: order.customer,
        items: order.items,
        subtotal: order.subtotal,
        discount: order.discount || 0,
        couponCode: order.couponCode || '',
        tax: order.tax,
        taxRate: order.taxRate,
        currency: order.currency || req.tenant.settings?.currency || 'INR',
        total: order.total,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        cashVerificationStatus: order.cashVerificationStatus,
        orderStatus: order.orderStatus,
        createdAt: order.createdAt,
      },
      accessToken,
    });
  } catch (error) {
    console.error('Order creation error:', error);
    if (error?.code === 11000) {
      const duplicateKey = String(req.body?.idempotencyKey || req.headers['idempotency-key'] || '').trim().slice(0, 100);
      if (duplicateKey) {
        const existingOrder = await Order.findOne({ idempotencyKey: duplicateKey }).catch(() => null);
        if (existingOrder) {
          const accessToken = generateIdempotentAccessToken(duplicateKey);
          return res.status(200).json({
            order: {
              _id: existingOrder._id,
              orderNumber: existingOrder.orderNumber,
              tableNumber: existingOrder.tableNumber,
              customer: existingOrder.customer,
              items: existingOrder.items,
              subtotal: existingOrder.subtotal,
              discount: existingOrder.discount || 0,
              couponCode: existingOrder.couponCode || '',
              tax: existingOrder.tax,
              total: existingOrder.total,
              paymentMethod: existingOrder.paymentMethod,
              paymentStatus: existingOrder.paymentStatus,
              cashVerificationStatus: existingOrder.cashVerificationStatus,
              orderStatus: existingOrder.orderStatus,
              createdAt: existingOrder.createdAt,
            },
            accessToken,
            idempotent: true,
          });
        }
      }
    }
    if ((error.status || 400) >= 500) {
      incrementMetric('orderCreationFailures');
    }
    res.status(error.status || 400).json({ error: error.message, code: error.code || 'ORDER_ERROR' });
  }
});

router.get('/events/admin', protect, orderReaders, (req, res) => openLiveStream(req, res, tenantChannel(req.tenantId, 'admin')));

// GET /api/orders/fulfilment-alerts — List failed fulfilment alerts for admins/managers
router.get('/fulfilment-alerts', protect, ownerOrManager, async (req, res) => {
  try {
    const statusParam = String(req.query.status || 'open').trim();
    const filter = {};
    if (statusParam !== 'all' && ['open', 'resolved', 'dismissed'].includes(statusParam)) {
      filter.status = statusParam;
    }
    const alerts = await FulfilmentAlert.find(filter).sort({ createdAt: -1 }).limit(100).lean();
    return res.json({ success: true, alerts });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Failed to load fulfilment alerts.' });
  }
});

// POST /api/orders/:id/retry-fulfilment — Safe idempotent admin retry for paid unfulfilled orders
router.post('/:id([0-9a-fA-F]{24})/retry-fulfilment', protect, ownerOrManager, async (req, res) => {
  try {
    const result = await retryOrderFulfilment(req.params.id, {
      tenantId: req.tenantId,
      performedBy: req.user?._id,
      req,
    });
    return res.json(result);
  } catch (error) {
    return res.status(error.statusCode || 400).json({
      success: false,
      error: error.message || 'Failed to retry order fulfilment.',
      code: error.code || 'FULFILMENT_RETRY_FAILED',
      details: error.details || null,
    });
  }
});

router.get('/:id([0-9a-fA-F]{24})/events', async (req, res) => {
  try {
    const order = await Order.findById(req.params.id).select('accessTokenHash').lean();
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    const suppliedToken = req.get('x-order-access-token');
    if (!verifyAccessToken(suppliedToken, order.accessTokenHash)) return res.status(403).json({ error: 'Invalid access token.' });
    return openLiveStream(req, res, tenantChannel(req.tenantId, `order:${req.params.id}`));
  } catch {
    return res.status(500).json({ error: 'Unable to open order updates.' });
  }
});

// GET /api/orders/:id — Retrieve order (requires access token)
router.get('/:id([0-9a-fA-F]{24})', async (req, res) => {
  try {
    const { accessToken } = req.query;

    if (!accessToken) {
      return res.status(401).json({ error: 'Access token is required.' });
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid order ID.' });
    }

    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    // Verify access token
    try {
      if (!verifyAccessToken(accessToken, order.accessTokenHash)) {
        return res.status(403).json({ error: 'Invalid access token.' });
      }
    } catch (e) {
      return res.status(403).json({ error: 'Invalid access token.' });
    }

    // Return only necessary fields to customer
    res.json({
      order: {
        _id: order._id,
        orderNumber: order.orderNumber,
        tableNumber: order.tableNumber,
        customer: order.customer,
        items: order.items,
        subtotal: order.subtotal,
        discount: order.discount || 0,
        couponCode: order.couponCode || '',
        tax: order.tax,
        taxRate: order.taxRate,
        currency: order.currency || req.tenant.settings?.currency || 'INR',
        total: order.total,
        paymentMethod: order.paymentMethod,
        orderStatus: order.orderStatus,
        paymentStatus: order.paymentStatus,
        cashVerificationStatus: order.cashVerificationStatus,
        paymentFailureReason: order.paymentFailureReason || '',
        paymentTransactionId: order.paymentTransactionId || '',
        razorpayOrderId: order.razorpayOrderId || '',
        razorpayPaymentId: order.razorpayPaymentId || '',
        diningSessionId: order.diningSessionId || null,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
        rating: order.rating,
      },
    });
  } catch (error) {
    console.error('Order retrieval error:', error);
    res.status(500).json({ error: 'Failed to retrieve order.' });
  }
});

// GET /api/orders (list) — List orders (admin/staff only)
router.get(['/', '/list/all'], protect, orderReaders, async (req, res) => {
  try {
    res.set('Cache-Control', 'private, no-store');
    const { status, date, branchId, page = '1', limit = '50' } = req.query;
    if (status && !['pending', 'confirmed', 'preparing', 'ready', 'completed', 'cancelled'].includes(status)) {
      return res.status(400).json({ error: 'Invalid order status filter.' });
    }
    if (date && !['today', 'previous', 'all'].includes(date)) return res.status(400).json({ error: 'Invalid date filter.' });
    if (branchId && branchId !== 'all' && !mongoose.isValidObjectId(branchId)) {
      return res.status(400).json({ error: 'Invalid branch ID filter.' });
    }
    if (!/^\d{1,6}$/.test(String(page)) || Number(page) < 1 || !/^\d{1,3}$/.test(String(limit)) || Number(limit) < 1) {
      return res.status(400).json({ error: 'Page and limit must be positive integers.' });
    }
    const pageNumber = Number(page);
    const limitNumber = Math.min(100, Number(limit));
    let query = {};
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Exclude unpaid/failed/cancelled online (razorpay) orders from Admin & KDS feeds unless explicitly requested
    const includeUnpaidOnline = req.query.includeUnpaidOnline === 'true';
    const eligibleOrderFilter = includeUnpaidOnline
      ? {}
      : { $nor: [{ paymentMethod: 'razorpay', paymentStatus: { $nin: ['paid', 'refunded'] } }] };
    Object.assign(query, eligibleOrderFilter);

    if (status) query.orderStatus = status;
    if (branchId && branchId !== 'all') query.branchId = branchId;

    if (date === 'today') {
      query.createdAt = { $gte: today };
    } else if (date === 'previous') {
      query.createdAt = { $lt: today };
    }

    const todayKey = `summary:${today.getFullYear()}-${today.getMonth() + 1}-${today.getDate()}${includeUnpaidOnline ? ':all' : ''}`;
    const computeOrdersResponse = async () => {
      const [cachedStats, cachedPrev] = req.tenantId
        ? await Promise.all([
            getVersionedCache('orderStats', req.tenantId, todayKey, 5),
            getVersionedCache('orderPrevStats', req.tenantId, todayKey, 300),
          ])
        : [null, null];

      const [orders, total, todayAgg, prevAgg] = await Promise.all([
        Order.find(query).sort({ createdAt: -1, _id: -1 }).skip((pageNumber - 1) * limitNumber).limit(limitNumber).lean(),
        Order.countDocuments(query),
        cachedStats
          ? Promise.resolve(null)
          : coalesceInFlight(`orderStats:${String(req.tenantId || 'global')}:${todayKey}`, () =>
              Order.aggregate([
                { $match: { createdAt: { $gte: today }, ...eligibleOrderFilter } },
                {
                  $group: {
                    _id: null,
                    count: { $sum: 1 },
                    revenue: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$total', 0] } },
                    pending: { $sum: { $cond: [{ $in: ['$orderStatus', ['pending', 'confirmed', 'preparing']] }, 1, 0] } },
                    completed: { $sum: { $cond: [{ $eq: ['$orderStatus', 'completed'] }, 1, 0] } },
                  },
                },
              ])
            ),
        cachedStats || cachedPrev
          ? Promise.resolve(null)
          : coalesceInFlight(`orderPrev:${String(req.tenantId || 'global')}:${todayKey}`, () =>
              Order.aggregate([
                { $match: { createdAt: { $lt: today }, ...eligibleOrderFilter } },
                {
                  $group: {
                    _id: null,
                    count: { $sum: 1 },
                    revenue: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$total', 0] } },
                  },
                },
              ])
            ),
      ]);

      let stats = cachedStats;
      if (!stats) {
        const todayStats = todayAgg?.[0] || {};
        const previousStats = cachedPrev || prevAgg?.[0] || { count: 0, revenue: 0 };
        stats = {
          todayCount: todayStats.count || 0,
          todayRevenue: todayStats.revenue || 0,
          previousCount: previousStats.count || 0,
          previousRevenue: previousStats.revenue || 0,
          pending: todayStats.pending || 0,
          completed: todayStats.completed || 0,
        };
        if (req.tenantId) {
          const saves = [setVersionedCache('orderStats', req.tenantId, todayKey, stats, 5)];
          if (!cachedPrev) {
            saves.push(setVersionedCache('orderPrevStats', req.tenantId, todayKey, { count: previousStats.count || 0, revenue: previousStats.revenue || 0 }, 300));
          }
          await Promise.all(saves);
        }
      }

      return { orders, stats, pagination: { page: pageNumber, limit: limitNumber, total, pages: Math.max(1, Math.ceil(total / limitNumber)) } };
    };

    if (req.tenantId && pageNumber <= 3) {
      const listSubKey = `s:${status || 'all'}:d:${date || 'all'}:p:${pageNumber}:l:${limitNumber}:${todayKey}`;
      return await serveVersionedJson(req, res, {
        namespace: 'orderList',
        scope: req.tenantId,
        subKey: listSubKey,
        ttlSeconds: 10,
        loader: computeOrdersResponse,
      });
    }

    const payload = await computeOrdersResponse();
    res.json(payload);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/:id/rating', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid order ID.' });
    const { accessToken, score, comment = '' } = req.body || {};
    if (!Number.isInteger(Number(score)) || Number(score) < 1 || Number(score) > 5) return res.status(400).json({ error: 'Rating must be a whole number from 1 to 5.' });
    if (typeof comment !== 'string' || comment.length > 500) return res.status(400).json({ error: 'Comment must be 500 characters or fewer.' });
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    if (!verifyAccessToken(accessToken, order.accessTokenHash)) return res.status(403).json({ error: 'A valid order access token is required.' });
    if (order.orderStatus !== 'completed' || order.paymentStatus !== 'paid') return res.status(409).json({ error: 'Ratings are available after a paid order has been served.' });
    if (order.rating?.submittedAt) return res.status(409).json({ error: 'A rating has already been submitted for this order.' });
    const rating = { score: Number(score), comment: comment.trim(), submittedAt: new Date() };
    const updated = await Order.findOneAndUpdate(
      { _id: order._id, orderStatus: 'completed', paymentStatus: 'paid', 'rating.submittedAt': { $exists: false } },
      { $set: { rating } },
      { new: true, runValidators: true },
    );
    if (!updated) return res.status(409).json({ error: 'A rating has already been submitted for this order.' });
    return res.status(201).json({ rating: updated.rating });
  } catch (error) {
    return res.status(400).json({ error: error.message || 'Unable to submit rating.' });
  }
});

// PUT, PATCH & GET /api/orders/:id/status — Order status management (admin/staff only)
// SECURITY: Only allows updating orderStatus, NOT paymentStatus
const updateOrderStatusHandler = async (req, res) => {
  try {
    const { orderStatus } = req.body;

    // Only allow these statuses to be set by staff
    const allowedStatuses = ['confirmed', 'preparing', 'ready', 'completed', 'cancelled'];
    if (!orderStatus || !allowedStatuses.includes(orderStatus)) {
      return res.status(400).json({ error: `orderStatus must be one of: ${allowedStatuses.join(', ')}` });
    }

    // EXPLICITLY: Do not allow setting paymentStatus here
    if (req.body.paymentStatus !== undefined) {
      return res.status(400).json({ error: 'Payment status cannot be modified through this endpoint.' });
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid order ID.' });
    }

    const previousOrder = await Order.findById(req.params.id);
    if (!previousOrder) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    // Enforce strict order status state machine transitions
    const VALID_STATUS_TRANSITIONS = {
      pending: ['confirmed', 'preparing', 'cancelled'],
      confirmed: ['preparing', 'cancelled'],
      preparing: ['ready', 'cancelled'],
      ready: ['completed', 'cancelled'],
      completed: [],
      cancelled: [],
    };

    if (previousOrder.orderStatus === orderStatus) {
      return res.json({ order: previousOrder });
    }

    const allowedNext = VALID_STATUS_TRANSITIONS[previousOrder.orderStatus] || [];
    if (!allowedNext.includes(orderStatus)) {
      return res.status(400).json({
        error: `Cannot transition order from "${previousOrder.orderStatus}" to "${orderStatus}".`,
        allowedTransitions: allowedNext,
      });
    }

const syncItemsForOrderStatus = (items = [], targetOrderStatus, actorId = null) => {
  const now = new Date();
  return items.map((item) => {
    const plain = typeof item?.toObject === 'function' ? item.toObject() : { ...item };
    const cur = plain.status || 'pending';
    let next = cur;
    if (targetOrderStatus === 'confirmed' && cur === 'pending') next = 'accepted';
    else if (targetOrderStatus === 'preparing' && ['pending', 'accepted'].includes(cur)) next = 'preparing';
    else if (targetOrderStatus === 'ready' && ['pending', 'accepted', 'preparing'].includes(cur)) next = 'ready';
    else if (targetOrderStatus === 'completed' && cur !== 'cancelled') next = 'completed';
    else if (targetOrderStatus === 'cancelled') next = 'cancelled';

    if (next !== cur) {
      plain.status = next;
      plain.statusUpdatedAt = now;
      plain.statusUpdatedBy = actorId || null;
    }
    return plain;
  });
};

// SINGLE SOURCE TRIGGER: ANY NON-CONFIRMED STATUS -> CONFIRMED (or PREPARING directly from pending)
    const syncedItems = syncItemsForOrderStatus(previousOrder.items, orderStatus, req.user?._id);

    if (orderStatus === 'confirmed' || (!previousOrder.inventoryProcessed && orderStatus === 'preparing')) {
      await confirmOrderAndDeduct(req.params.id, {
        performedBy: req.user?._id,
        additionalUpdates: {
          orderStatus,
        },
      });
      const order = await Order.findByIdAndUpdate(
        req.params.id,
        {
          $set: { orderStatus, items: syncedItems },
          $push: {
            statusHistory: {
              status: orderStatus,
              previousStatus: previousOrder.orderStatus,
              changedAt: new Date(),
              changedBy: req.user?._id || null,
              reason: req.body.reason || `Order ${orderStatus} by staff`,
            },
          },
        },
        { new: true }
      );
      publishOrderUpdate(order);
      invalidateOrderCaches(req.tenantId).catch(() => {});
      return res.json({ order });
    }

    // If order is being cancelled, restore inventory if previously processed
    if (orderStatus === 'cancelled') {
      if (previousOrder.inventoryProcessed && !previousOrder.inventoryRestored) {
        await restoreForOrder(previousOrder._id, {
          performedBy: req.user?._id,
          reason: req.body.reason || 'Order cancelled by staff',
        });
      }
    }

    const order = await Order.findByIdAndUpdate(
      req.params.id,
      {
        $set: { orderStatus, items: syncedItems },
        $push: {
          statusHistory: {
            status: orderStatus,
            previousStatus: previousOrder.orderStatus,
            changedAt: new Date(),
            changedBy: req.user?._id || null,
            reason: req.body.reason || `Status updated to ${orderStatus}`,
          },
        },
      },
      { new: true }
    );

    publishOrderUpdate(order);
    invalidateOrderCaches(req.tenantId).catch(() => {});
    if (['completed', 'cancelled'].includes(orderStatus) && order.tableNumber > 0) {
      await syncTableStatusForOrder(order.tableNumber, req.tenantId);
    }

    res.json({ order });
  } catch (error) {
    console.error('Update order status error:', error.message);
    const status = error.statusCode || error.status || 400;
    res.status(status).json({
      error: error.message,
      code: error.code || 'STATUS_UPDATE_ERROR',
      details: error.details,
    });
  }
};

router.put('/:id/status', protect, kitchenStaff, updateOrderStatusHandler);
router.patch('/:id/status', protect, kitchenStaff, updateOrderStatusHandler);

// PATCH /api/orders/:id/items/:itemId/status — Update individual item preparation status & sync aggregate order status
router.patch('/:id/items/:itemId/status', protect, kitchenStaff, async (req, res) => {
  try {
    const nextItemStatus = req.body?.status;
    const allowedItemStatuses = ['pending', 'accepted', 'preparing', 'ready', 'completed', 'cancelled'];
    if (!allowedItemStatuses.includes(nextItemStatus)) {
      return res.status(400).json({ error: `Item status must be one of: ${allowedItemStatuses.join(', ')}` });
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid order ID.' });
    }

    const orderDoc = await Order.findById(req.params.id);
    if (!orderDoc) {
      return res.status(404).json({ error: 'Order not found.' });
    }
    if (['cancelled', 'completed'].includes(orderDoc.orderStatus)) {
      return res.status(400).json({ error: `Cannot update items on a ${orderDoc.orderStatus} order.` });
    }

    const { itemId } = req.params;
    let targetIndex = orderDoc.items.findIndex((it) => String(it._id) === String(itemId));
    if (targetIndex === -1 && /^\d+$/.test(String(itemId))) {
      const idxNum = Number(itemId);
      if (idxNum >= 0 && idxNum < orderDoc.items.length) targetIndex = idxNum;
    }
    if (targetIndex === -1) {
      return res.status(404).json({ error: 'Order item not found.' });
    }

    const now = new Date();
    orderDoc.items[targetIndex].status = nextItemStatus;
    orderDoc.items[targetIndex].statusUpdatedAt = now;
    orderDoc.items[targetIndex].statusUpdatedBy = req.user?._id || null;

    // Derive aggregate order preparation status from item statuses
    const activeItems = orderDoc.items.filter((it) => it.status !== 'cancelled');
    const previousOrderStatus = orderDoc.orderStatus;
    let derivedOrderStatus = previousOrderStatus;

    if (activeItems.length > 0) {
      if (activeItems.every((it) => it.status === 'completed')) {
        derivedOrderStatus = 'completed';
      } else if (activeItems.every((it) => ['ready', 'completed'].includes(it.status))) {
        derivedOrderStatus = 'ready';
      } else if (activeItems.some((it) => ['preparing', 'ready', 'completed'].includes(it.status))) {
        derivedOrderStatus = 'preparing';
      } else if (activeItems.some((it) => it.status === 'accepted')) {
        derivedOrderStatus = 'confirmed';
      } else {
        derivedOrderStatus = 'pending';
      }
    }

    if (!orderDoc.inventoryProcessed && ['confirmed', 'preparing', 'ready', 'completed'].includes(derivedOrderStatus)) {
      await confirmOrderAndDeduct(orderDoc._id, {
        performedBy: req.user?._id,
        additionalUpdates: { orderStatus: derivedOrderStatus },
      });
    }

    const updatedItemsPlain = orderDoc.items.map((it) => (typeof it.toObject === 'function' ? it.toObject() : it));
    const updateOps = {
      $set: {
        items: updatedItemsPlain,
        orderStatus: derivedOrderStatus,
      },
    };
    if (derivedOrderStatus !== previousOrderStatus) {
      updateOps.$push = {
        statusHistory: {
          status: derivedOrderStatus,
          previousStatus: previousOrderStatus,
          changedAt: now,
          changedBy: req.user?._id || null,
          reason: `Item "${orderDoc.items[targetIndex].name}" marked ${nextItemStatus}`,
        },
      };
    }

    const updatedOrder = await Order.findByIdAndUpdate(orderDoc._id, updateOps, { new: true });
    publishOrderUpdate(updatedOrder);
    invalidateOrderCaches(req.tenantId).catch(() => {});

    if (derivedOrderStatus === 'completed' && updatedOrder.tableNumber > 0) {
      await syncTableStatusForOrder(updatedOrder.tableNumber, req.tenantId);
    }

    return res.json({ order: updatedOrder });
  } catch (error) {
    const status = error.statusCode || error.status || 400;
    return res.status(status).json({ error: error.message });
  }
});

// GET /api/orders/:id/status — Quick status lookup for staff
router.get('/:id/status', protect, kitchenStaff, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid order ID.' });
    }
    const order = await Order.findById(req.params.id).select('_id orderNumber orderStatus paymentStatus cashVerificationStatus tableNumber updatedAt');
    if (!order) {
      return res.status(404).json({ error: 'Order not found.' });
    }
    return res.json({
      orderId: order._id,
      orderNumber: order.orderNumber,
      orderStatus: order.orderStatus,
      paymentStatus: order.paymentStatus,
      cashVerificationStatus: order.cashVerificationStatus,
      tableNumber: order.tableNumber,
      updatedAt: order.updatedAt,
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

// PUT /api/orders/:id/cash-payment — staff/admin only
// Cash settlement is a separate, constrained payment transition.
router.put('/:id/cash-payment', protect, cashiers, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid order ID.' });
    }

    if (req.body.paymentStatus !== 'paid' || Object.keys(req.body).some((key) => key !== 'paymentStatus')) {
      return res.status(400).json({ error: 'Only paymentStatus=paid is accepted for cash settlement.' });
    }

    const current = await Order.findById(req.params.id);
    if (!current) return res.status(404).json({ error: 'Order not found.' });
    if (current.paymentMethod !== 'cash') {
      return res.status(400).json({ error: 'Only cash orders can be settled here.' });
    }
    if (current.orderStatus === 'cancelled') {
      return res.status(400).json({ error: 'Cancelled order cannot be settled.' });
    }

    // If order is not yet confirmed, confirm & deduct; if already confirmed, idempotent no-op for inventory
    const result = await confirmOrderAndDeduct(current._id, {
      additionalUpdates: {
        paymentStatus: 'paid',
        paymentVerifiedAt: new Date(),
        cashVerificationStatus: 'confirmed',
      },
      performedBy: req.user?._id,
    });
    if (result.order.customerId && result.order.customerStatsRecorded === false) {
      const marked = await Order.findOneAndUpdate(
        { _id: result.order._id, customerStatsRecorded: { $ne: true } },
        { $set: { customerStatsRecorded: true } }
      );
      if (marked) {
        await Customer.updateOne(
          { _id: result.order.customerId },
          { $set: { lastOrderAt: new Date() }, $inc: { totalOrders: 1, totalSpent: result.order.total } }
        ).catch(() => {});
      }
    }
    await awardLoyaltyPoints(result.order._id);
    await Payment.findOneAndUpdate(
      { orderId: current._id, provider: 'cash' },
      { $set: { status: 'captured', capturedAt: new Date() } },
      { new: true, runValidators: true }
    );

    publishOrderUpdate(result.order);
    invalidateOrderCaches(req.tenantId).catch(() => {});
    if (result.order.tableNumber > 0) {
      await syncTableStatusForOrder(result.order.tableNumber, req.tenantId);
    }

    return res.json({ order: result.order });
  } catch (error) {
    console.error('Cash payment settlement error:', error.message);
    const status = error.statusCode || error.status || 400;
    res.status(status).json({
      error: error.message,
      code: error.code || 'CASH_PAYMENT_ERROR',
      details: error.details,
    });
  }
});

// PUT /api/orders/:id/cash-confirmation — staff verifies the customer/order
router.put('/:id/cash-confirmation', protect, cashiers, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid order ID.' });
    const { decision } = req.body;
    if (!['confirm', 'reject'].includes(decision)) return res.status(400).json({ error: 'Decision must be confirm or reject.' });

    const order = await Order.findOne({
      _id: req.params.id,
      paymentMethod: 'cash',
      cashVerificationStatus: 'pending',
      paymentStatus: 'pending',
      orderStatus: 'pending',
    });

    if (!order) {
      return res.status(409).json({ error: 'Cash order is no longer awaiting verification.' });
    }

    if (decision === 'confirm') {
      // Execute atomic confirmation + inventory deduction
      const result = await confirmOrderAndDeduct(order._id, {
        additionalUpdates: {
          cashVerificationStatus: 'confirmed',
        },
        performedBy: req.user?._id,
      });
      publishOrderUpdate(result.order);
      invalidateOrderCaches(req.tenantId).catch(() => {});
      return res.json({ order: result.order });
    } else {
      order.cashVerificationStatus = 'rejected';
      order.orderStatus = 'cancelled';
      await order.save();
      publishOrderUpdate(order);
      invalidateOrderCaches(req.tenantId).catch(() => {});
      return res.json({ order });
    }
  } catch (error) {
    console.error('Cash confirmation error:', error.message);
    const status = error.statusCode || error.status || 400;
    return res.status(status).json({
      error: error.message,
      code: error.code || 'CASH_CONFIRMATION_ERROR',
      details: error.details,
    });
  }
});

// GET /api/orders/:id/receipt — Download receipt (requires access token)
router.put('/:id/edit', protect, ownerOrManager, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid order ID.' });
    if (!Array.isArray(req.body?.items) || Object.keys(req.body).some((key) => key !== 'items')) {
      return res.status(400).json({ error: 'Only existing item quantities and instructions can be edited.' });
    }
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    if (order.orderStatus !== 'pending' || order.paymentStatus !== 'pending' || order.razorpayOrderId || order.inventoryProcessed) {
      return res.status(409).json({ error: 'Only unconfirmed orders without an initialized payment can be edited.' });
    }
    if (req.body.items.length !== order.items.length) return res.status(400).json({ error: 'Edit each existing item once; adding or replacing items is not supported.' });
    const edits = new Map();
    for (const item of req.body.items) {
      const index = item?.itemIndex;
      const quantity = Number(item?.quantity);
      if (!Number.isInteger(index) || index < 0 || index >= order.items.length || edits.has(index)) return res.status(400).json({ error: 'Each existing item needs one valid itemIndex.' });
      if (!Number.isInteger(quantity) || quantity < 0 || quantity > 99) return res.status(400).json({ error: 'Quantity must be between 0 and 99; use 0 to remove an item.' });
      if (item.specialInstructions !== undefined && typeof item.specialInstructions !== 'string') return res.status(400).json({ error: 'Special instructions must be text.' });
      edits.set(index, { quantity, ...(item.specialInstructions !== undefined && { specialInstructions: item.specialInstructions.trim().slice(0, 120) }) });
    }
    const before = order.items.map((item) => ({ name: item.name, quantity: item.quantity, itemTotal: item.itemTotal }));
    const updatedItems = order.items.flatMap((item, index) => {
      const edit = edits.get(index);
      if (!edit.quantity) return [];
      const plain = item.toObject();
      plain.quantity = edit.quantity;
      plain.itemTotal = Number((plain.price * edit.quantity).toFixed(2));
      if (edit.specialInstructions !== undefined) plain.specialInstructions = edit.specialInstructions;
      return [plain];
    });
    if (!updatedItems.length) return res.status(400).json({ error: 'An order must contain at least one item.' });
    const inventoryErrors = await validateInventoryForOrder(updatedItems);
    if (inventoryErrors.length) return res.status(409).json({ error: 'The edited quantities exceed current inventory.', code: 'INVENTORY_INSUFFICIENT' });
    const { subtotal, tax, total, taxRate } = calculateServerTotals(updatedItems, Number(req.tenant.settings?.taxRate ?? 5));
    const previousItems = order.items;
    const previousTotals = { subtotal: order.subtotal, tax: order.tax, total: order.total, taxRate: order.taxRate };
    const updateOrder = async (session) => {
      const updated = await Order.findOneAndUpdate(
        { _id: order._id, orderStatus: 'pending', paymentStatus: 'pending', razorpayOrderId: '', inventoryProcessed: false },
        { $set: { items: updatedItems, subtotal, tax, total, taxRate } },
        { new: true, runValidators: true, session },
      );
      if (!updated) throw new Error('Order became ineligible for editing.');
      const payment = await Payment.findOneAndUpdate({ orderId: order._id, status: 'pending' }, { $set: { amount: total } }, { new: true, session });
      if (!payment) throw new Error('Pending payment record is missing.');
    };
    await withMongoTransaction(updateOrder, async () => {
      await Order.updateOne({ _id: order._id }, { $set: { items: previousItems, ...previousTotals } });
      await Payment.updateOne({ orderId: order._id, status: 'pending' }, { $set: { amount: order.total } });
    });
    const updatedOrder = await Order.findById(order._id);
    await writeAuditLog({ actor: req.user, action: 'order.edited', targetType: 'Order', targetId: order._id, details: { before, after: updatedOrder.items.map((item) => ({ name: item.name, quantity: item.quantity, itemTotal: item.itemTotal })) } });
    publishOrderUpdate(updatedOrder);
    return res.json({ order: updatedOrder });
  } catch (error) {
    return res.status(error.message?.includes('ineligible') ? 409 : 400).json({ error: error.message || 'Unable to edit order.' });
  }
});

router.post('/:id/refund', protect, authorizeRoles('owner', 'manager'), async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid order ID.' });
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    if (order.paymentStatus === 'refunded') return res.json({ order, alreadyRefunded: true });
    if (order.paymentStatus === 'refund_pending') return res.status(202).json({ order, pending: true });
    if (order.paymentStatus !== 'paid') return res.status(409).json({ error: 'Only paid orders can be refunded.' });
    const paymentRecord = await Payment.findOne({ orderId: order._id });
    if (!paymentRecord || paymentRecord.status !== 'captured') return res.status(409).json({ error: 'The captured payment record is unavailable.' });

    const isUnfulfilled = !order.inventoryProcessed && ['failed', 'refund_required', 'pending'].includes(order.fulfilmentStatus);
    if (paymentRecord.provider === 'cash' || ['upi', 'card', 'split'].includes(paymentRecord.provider)) {
      if (paymentRecord.provider === 'cash' && (req.body?.confirmCashRefund !== true || Object.keys(req.body || {}).some((key) => !['confirmCashRefund', 'reason'].includes(key)))) {
        return res.status(400).json({ error: 'Confirm that cash was returned before recording this refund.' });
      }
      const refundId = `${paymentRecord.provider}-${Date.now()}`;
      const orderSet = {
        paymentStatus: 'refunded',
        ...(isUnfulfilled ? { orderStatus: 'cancelled', fulfilmentStatus: 'cancelled', fulfilmentUpdatedAt: new Date() } : {}),
      };
      const cashRefundWork = async (session) => {
        const result = await Order.updateOne(
          { _id: order._id, paymentStatus: 'paid' },
          { $set: orderSet },
          session ? { session } : undefined
        );
        if (result.modifiedCount !== 1) throw new Error('Order refund is already being processed.');
        await reverseLoyaltyPoints(order._id, session);
        const paymentUpdate = await Payment.updateOne(
          { _id: paymentRecord._id, status: 'captured' },
          { $set: { status: 'refunded', refundId } },
          session ? { session } : undefined
        );
        if (paymentUpdate.modifiedCount !== 1) throw new Error('Payment refund is already being processed.');
      };
      await withMongoTransaction(cashRefundWork, () => cashRefundWork(undefined));
      await resolveFulfilmentAlerts(order._id, order.tenantId || req.tenantId, {
        resolvedBy: req.user?._id,
        resolvedAction: 'refunded',
        resolutionNotes: String(req.body?.reason || 'Refunded unfulfilled order').slice(0, 300),
      }).catch(() => {});
      await PaymentLedger.create([{
        tenantId: order.tenantId || req.tenantId,
        paymentId: paymentRecord._id,
        orderId: order._id,
        eventType: 'refund_processed',
        amount: order.total,
        currency: paymentRecord.currency || order.currency || 'INR',
        gatewayTransactionId: refundId,
        reason: String(req.body?.reason || 'Order refund processed'),
        metadata: { actorId: req.user?._id, unfulfilledOrder: isUnfulfilled },
        recordedAt: new Date(),
      }]).catch(() => {});
      const refundedOrder = await Order.findById(order._id);
    await writeAuditLog({ actor: req.user, action: 'order.refunded', targetType: 'Order', targetId: order._id, details: { provider: paymentRecord.provider, amount: order.total, unfulfilledOrder: isUnfulfilled } });
    publishOrderUpdate(refundedOrder);
    invalidateOrderCaches(req.tenantId).catch(() => {});
    return res.json({ order: refundedOrder });
    }

    if (!order.razorpayPaymentId) return res.status(409).json({ error: 'Razorpay payment ID is unavailable.' });
    const claimWork = async (session) => {
      const orderClaim = await Order.updateOne(
        { _id: order._id, paymentStatus: 'paid' },
        {
          $set: {
            paymentStatus: 'refund_pending',
            ...(isUnfulfilled ? { orderStatus: 'cancelled', fulfilmentStatus: 'refund_required', fulfilmentUpdatedAt: new Date() } : {}),
          },
        },
        session ? { session } : undefined
      );
      if (orderClaim.modifiedCount !== 1) throw new Error('Order refund is already being processed.');
      const paymentClaim = await Payment.updateOne(
        { _id: paymentRecord._id, status: 'captured' },
        { $set: { status: 'refunding' } },
        session ? { session } : undefined
      );
      if (paymentClaim.modifiedCount !== 1) throw new Error('Payment refund is already being processed.');
    };
    await withMongoTransaction(claimWork, () => claimWork(undefined));
    // A network failure cannot prove the provider did not accept the request.
    // Keep the claim pending to prevent duplicate refunds; the signed webhook
    // resolves the final state.
    const tenant = await Tenant.findById(req.tenantId).select('+paymentCredentialsEncrypted').lean();
    let credentials;
    try {
      credentials = decryptTenantCredentials(tenant?.paymentCredentialsEncrypted);
    } catch {
      credentials = { keyId: '', keySecret: '' };
    }
    const keyId = credentials?.keyId || (process.env.RAZORPAY_KEY_ID && !process.env.RAZORPAY_KEY_ID.includes('xxxx') ? process.env.RAZORPAY_KEY_ID : '');
    const keySecret = credentials?.keySecret || (process.env.RAZORPAY_KEY_SECRET && process.env.RAZORPAY_KEY_SECRET !== 'your_razorpay_secret' ? process.env.RAZORPAY_KEY_SECRET : '');
    if (!keyId || !keySecret) return res.status(503).json({ error: 'Razorpay credentials are not configured for this café.' });
    const razorpay = typeof req.app.locals.razorpayFactory === 'function'
      ? req.app.locals.razorpayFactory()
      : new Razorpay({ key_id: keyId, key_secret: keySecret });
    const refund = await razorpay.payments.refund(order.razorpayPaymentId, {
      amount: Math.round(order.total * (10 ** new Intl.NumberFormat('en', { style: 'currency', currency: paymentRecord.currency || order.currency || 'INR' }).resolvedOptions().maximumFractionDigits)),
      notes: { orderNumber: order.orderNumber, reason: String(req.body?.reason || 'Customer refund').slice(0, 200) },
    });
    if (!refund?.id) throw new Error('Razorpay refund result is uncertain; the order remains pending webhook confirmation.');
    await Payment.updateOne({ _id: paymentRecord._id, status: 'refunding' }, { $set: { refundId: refund.id } });
    await resolveFulfilmentAlerts(order._id, order.tenantId || req.tenantId, {
      resolvedBy: req.user?._id,
      resolvedAction: 'refund_requested',
      resolutionNotes: String(req.body?.reason || 'Razorpay refund initiated').slice(0, 300),
    }).catch(() => {});
    await PaymentLedger.create([{
      tenantId: order.tenantId || req.tenantId,
      paymentId: paymentRecord._id,
      orderId: order._id,
      eventType: 'refund_requested',
      amount: order.total,
      currency: paymentRecord.currency || order.currency || 'INR',
      gatewayTransactionId: refund.id,
      reason: String(req.body?.reason || 'Customer refund'),
      metadata: { actorId: req.user?._id },
      recordedAt: new Date(),
    }]).catch(() => {});
    await writeAuditLog({ actor: req.user, action: 'order.refund_requested', targetType: 'Order', targetId: order._id, details: { provider: 'razorpay', amount: order.total, refundId: refund.id, status: refund.status } });
    const pendingOrder = await Order.findById(order._id);
    publishOrderUpdate(pendingOrder);
    return res.status(202).json({ order: pendingOrder, refundId: refund.id, pending: true });
  } catch (error) {
    return res.status(400).json({ error: error.message || 'Unable to process refund.' });
  }
});

router.get('/admin/:id/receipt', protect, cashiers, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid order ID.' });
    const order = await Order.findById(req.params.id).lean();
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    let bill = null;
    if (order.diningSessionId) {
      bill = await DiningBill.findOne({ diningSessionId: order.diningSessionId });
      if (!bill) bill = await DiningBill.create({ diningSessionId: order.diningSessionId });
      await ensureReceiptNumber(bill);
    }
    const orders = order.diningSessionId
      ? await Order.find({ diningSessionId: order.diningSessionId, orderStatus: { $ne: 'cancelled' } }).sort({ createdAt: 1 }).lean()
      : [order];
    const receipt = await createReceiptData({ orders, bill, tableNumber: order.tableNumber, tenantSettings: req.tenant.settings });
    const pdfBuffer = await generateReceiptPdf(receipt);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="receipt-${receipt.receiptNumber}.pdf"`);
    return res.send(pdfBuffer);
  } catch (error) {
    console.error('Admin receipt error:', error);
    return res.status(500).json({ error: 'Unable to generate receipt. Please try again.' });
  }
});

router.get('/:id/receipt', async (req, res) => {
  try {
    const { order, receipt } = await getAuthorizedReceipt(req);
    const pdfBuffer = await generateReceiptPdf(receipt);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="receipt-${order.orderNumber}.pdf"`);
    res.send(pdfBuffer);
  } catch (error) {
    console.error('Receipt error:', error);
    res.status(error.status || 500).json({ error: error.status ? error.message : 'Unable to generate receipt. Please try again.' });
  }
});

// GET /api/orders/:id/receipt-data — Live receipt data for the customer view.
router.get('/:id/receipt-data', async (req, res) => {
  try {
    const { receipt } = await getAuthorizedReceipt(req);
    return res.json({ receipt });
  } catch (error) {
    return res.status(error.status || 500).json({ error: error.status ? error.message : 'Unable to load receipt. Please try again.' });
  }
});

export default router;
