import express from 'express';
import crypto from 'crypto';
import Razorpay from 'razorpay';
import mongoose from 'mongoose';
import Order from '../models/Order.js';
import Payment from '../models/Payment.js';
import PaymentLedger from '../models/PaymentLedger.js';
import Tenant from '../models/Tenant.js';
import Customer from '../models/Customer.js';
import Coupon from '../models/Coupon.js';
import { decryptTenantCredentials } from '../utils/tenantSecrets.js';
import DiningBill from '../models/DiningBill.js';
import DiningSession from '../models/DiningSession.js';
import { protect, ownerOrManager } from '../middleware/auth.js';
import {
  verifyAccessToken,
} from '../utils/orderSecurity.js';
import { confirmOrderAndDeduct } from '../services/inventoryService.js';
import { handlePaidOrderFulfilment } from '../services/fulfilmentService.js';
import { claimCoupon, findAvailableCoupon } from '../services/couponService.js';
import { withMongoTransaction } from '../utils/mongoTransaction.js';
import { publishLiveUpdate, publishNewOrder, publishOrderUpdate, tenantChannel } from '../services/liveUpdates.js';
import { writeAuditLog } from '../services/auditLog.js';
import { awardLoyaltyPoints, reverseLoyaltyPoints } from '../services/loyaltyService.js';
import { syncTableStatusForOrder } from '../services/tableLifecycle.js';
import { isPaymentsEnabled, isLivePaymentKeyForbidden } from '../config/env.js';
import { getVersionedCache, setVersionedCache, invalidateOrderCaches, coalesceInFlight } from '../utils/cache.js';
import { incrementMetric } from '../utils/metrics.js';

const router = express.Router();

const getTenantPaymentConfig = async (req) => {
  if (!isPaymentsEnabled()) {
    const error = new Error('Online payments are currently disabled on this server.');
    error.code = 'PAYMENTS_DISABLED';
    error.status = 503;
    throw error;
  }

  let activeConfig = req.tenantId
    ? await getVersionedCache('paymentConfig', req.tenantId, 'active', 30)
    : null;

  if (!activeConfig) {
    const loadPaymentConfig = async () => {
      const tenant = await Tenant.findById(req.tenantId).select('+paymentCredentialsEncrypted').lean();
      let credentials;
      try {
        credentials = decryptTenantCredentials(tenant?.paymentCredentialsEncrypted);
      } catch {
        credentials = { keyId: '', keySecret: '', webhookSecret: '' };
      }

      const keyId = credentials?.keyId || (process.env.RAZORPAY_KEY_ID && !process.env.RAZORPAY_KEY_ID.includes('xxxx') ? process.env.RAZORPAY_KEY_ID : '');
      const keySecret = credentials?.keySecret || (process.env.RAZORPAY_KEY_SECRET && process.env.RAZORPAY_KEY_SECRET !== 'your_razorpay_secret' ? process.env.RAZORPAY_KEY_SECRET : '');
      const webhookSecret = credentials?.webhookSecret ||
        process.env.RAZORPAY_WEBHOOK_SECRET ||
        (process.env.NODE_ENV !== 'production' ? (process.env.TEST_WEBHOOK_SECRET || '') : '');

      const cfg = { keyId, keySecret, webhookSecret };
      if (req.tenantId && cfg.keyId && cfg.keySecret) {
        await setVersionedCache('paymentConfig', req.tenantId, 'active', cfg, 30);
      }
      return cfg;
    };

    activeConfig = req.tenantId
      ? await coalesceInFlight(`paymentConfig:${String(req.tenantId)}`, loadPaymentConfig)
      : await loadPaymentConfig();
  }

  if (isLivePaymentKeyForbidden(activeConfig.keyId)) {
    const error = new Error('Live payment credentials (rzp_live_*) cannot be used in staging or test payment mode.');
    error.code = 'LIVE_PAYMENT_BLOCKED_IN_STAGING';
    error.status = 503;
    throw error;
  }

  if (
    !activeConfig.keyId ||
    !activeConfig.keySecret ||
    activeConfig.keySecret === 'placeholder_secret' ||
    (process.env.NODE_ENV === 'production' && !activeConfig.webhookSecret)
  ) {
    const error = new Error('Online payments are not configured for this café. Please configure your Razorpay Key ID and Secret in Café Admin Settings.');
    error.code = 'PAYMENT_CONFIG_INVALID';
    error.status = 503;
    throw error;
  }
  return activeConfig;
};

const getRazorpay = async (req, preloadedConfig = null) => {
  const config = preloadedConfig || await getTenantPaymentConfig(req);
  if (typeof req.app.locals.razorpayFactory === 'function') {
    return { client: req.app.locals.razorpayFactory(), ...config };
  }
  return { ...config, client: new Razorpay({ key_id: config.keyId, key_secret: config.keySecret }) };
};

const minorUnits = (amount, currency) => Math.round(Number(amount) * (10 ** new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits));

const getOrderId = (value) => {
  if (!value || !mongoose.isValidObjectId(value)) return null;
  return value;
};

const recordLedgerEntry = async ({
  payment,
  orderId,
  diningBillId,
  eventType,
  amount,
  currency = 'INR',
  gatewayTransactionId = '',
  gatewayOrderId = '',
  reason = '',
  metadata = {},
  session = null,
}) => {
  try {
    const entry = {
      eventType,
      amount: amount !== undefined ? amount : (payment?.amount || 0),
      currency: currency || payment?.currency || 'INR',
      gatewayTransactionId: gatewayTransactionId || '',
      metadata,
      timestamp: new Date(),
    };
    if (payment?._id) {
      await Payment.updateOne(
        { _id: payment._id },
        { $push: { ledger: entry } },
        session ? { session } : {}
      );
    }
    const tenantId = payment?.tenantId || metadata?.tenantId;
    if (tenantId) {
      await PaymentLedger.create(
        [{
          tenantId,
          paymentId: payment?._id || new mongoose.Types.ObjectId(),
          orderId: orderId || payment?.orderId || null,
          diningBillId: diningBillId || payment?.diningBillId || null,
          eventType,
          amount: entry.amount,
          currency: entry.currency,
          gatewayTransactionId,
          gatewayOrderId: gatewayOrderId || payment?.razorpayOrderId || '',
          reason,
          metadata,
          recordedAt: new Date(),
        }],
        session ? { session } : {}
      );
    }
  } catch (err) {
    console.error('[Payment Ledger Recording Error]', err.message);
  }
};

const requireOrderAccess = async (req, res, orderId, accessToken) => {
  if (!accessToken) {
    res.status(401).json({ error: 'Order access token is required.' });
    return null;
  }

  const order = await Order.findById(orderId).lean();
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return null;
  }

  if (req.tenantId && order.tenantId && String(order.tenantId) !== String(req.tenantId)) {
    res.status(404).json({ error: 'Order not found.' });
    return null;
  }

  if (!verifyAccessToken(accessToken, order.accessTokenHash)) {
    res.status(403).json({ error: 'Invalid order access token.' });
    return null;
  }

  return order;
};

const publicPaymentState = (order) => ({
  _id: order._id,
  orderNumber: order.orderNumber,
  paymentStatus: order.paymentStatus,
  orderStatus: order.orderStatus,
  paymentFailureReason: order.paymentFailureReason || '',
  paymentTransactionId: order.paymentTransactionId || order.razorpayPaymentId || '',
});

const verifyCheckoutSignature = (razorpayOrderId, razorpayPaymentId, signature, secret) => {
  if (!razorpayOrderId || !razorpayPaymentId || !signature || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${razorpayOrderId}|${razorpayPaymentId}`).digest('hex');
  const suppliedBytes = Buffer.from(String(signature));
  const expectedBytes = Buffer.from(expected);
  return suppliedBytes.length === expectedBytes.length && crypto.timingSafeEqual(suppliedBytes, expectedBytes);
};

const applyDeferredOrderSideEffects = async (order) => {
  if (!order) return;
  if (order.couponCode && !order.couponClaimed) {
    const coupon = await findAvailableCoupon(order.couponCode).catch(() => null);
    if (coupon) {
      await claimCoupon(coupon).catch(() => false);
    }
    await Order.updateOne({ _id: order._id }, { $set: { couponClaimed: true } }).catch(() => {});
  }
  if (order.customerId && order.customerStatsRecorded === false) {
    const claimedStats = await Order.findOneAndUpdate(
      { _id: order._id, customerStatsRecorded: { $ne: true } },
      { $set: { customerStatsRecorded: true } }
    ).catch(() => null);
    if (claimedStats) {
      await Customer.updateOne(
        { _id: order.customerId },
        { $set: { lastOrderAt: new Date() }, $inc: { totalOrders: 1, totalSpent: order.total } }
      ).catch(() => {});
    }
  }
};

const recoverCapturedOrderIfPending = async ({ req, paymentRec, gatewayPayId }) => {
  const existingOrder = paymentRec?.orderId ? await Order.findById(paymentRec.orderId) : null;
  if (
    existingOrder &&
    existingOrder.orderStatus !== 'cancelled' &&
    (existingOrder.paymentStatus !== 'paid' || (!existingOrder.inventoryProcessed && existingOrder.fulfilmentStatus === 'pending'))
  ) {
    const wasUnpaidBefore = existingOrder.paymentStatus !== 'paid';
    const paidOrder = wasUnpaidBefore
      ? (await Order.findOneAndUpdate(
          { _id: existingOrder._id, paymentStatus: { $ne: 'paid' } },
          {
            $set: {
              paymentStatus: 'paid',
              paymentVerifiedAt: new Date(),
              razorpayPaymentId: gatewayPayId,
              paymentTransactionId: gatewayPayId,
              paymentFailureReason: '',
            },
          },
          { new: true }
        ) || existingOrder)
      : existingOrder;
    await applyDeferredOrderSideEffects(paidOrder);
    const recResult = await handlePaidOrderFulfilment(paidOrder, { req, context: 'webhook_crash_recovery' });
    const finalOrder = recResult.order || paidOrder;
    await awardLoyaltyPoints(finalOrder._id);
    if (wasUnpaidBefore) {
      publishNewOrder(finalOrder);
    }
    publishOrderUpdate(finalOrder);
    invalidateOrderCaches(req.tenantId).catch(() => {});
    if (finalOrder.tableNumber > 0) {
      await syncTableStatusForOrder(finalOrder.tableNumber, req.tenantId);
    }
    return { received: true, duplicate: true, recovered: true, order: publicPaymentState(finalOrder) };
  }
  return { received: true, duplicate: true, ...(existingOrder && { order: publicPaymentState(existingOrder) }) };
};

const finalizeVerifiedRazorpayOrder = async ({
  req,
  paymentRecord,
  order,
  gatewayPaymentId,
  gatewayOrderId,
  eventId = '',
  method = '',
  context = 'razorpay_webhook',
}) => {
  const wasUnpaidBefore = order.paymentStatus !== 'paid';
  const updatedPayment = await Payment.findOneAndUpdate(
    { _id: paymentRecord._id, status: { $ne: 'captured' } },
    {
      $set: {
        status: 'captured',
        razorpayPaymentId: gatewayPaymentId,
        failureReason: '',
        ...(eventId ? { webhookEventId: eventId } : {}),
        capturedAt: new Date(),
      },
      ...(eventId ? { $addToSet: { processedWebhookEventIds: eventId } } : {}),
    },
    { new: true, runValidators: true }
  );

  if (!updatedPayment) {
    if (eventId) {
      await Payment.updateOne(
        { _id: paymentRecord._id },
        { $addToSet: { processedWebhookEventIds: eventId } }
      ).catch(() => {});
    }
    return recoverCapturedOrderIfPending({ req, paymentRec: paymentRecord, gatewayPayId: gatewayPaymentId });
  }

  const paidOrder = await Order.findByIdAndUpdate(
    order._id,
    {
      $set: {
        paymentStatus: 'paid',
        paymentVerifiedAt: new Date(),
        razorpayPaymentId: gatewayPaymentId,
        paymentTransactionId: gatewayPaymentId,
        paymentFailureReason: '',
      },
    },
    { new: true }
  ) || order;

  await applyDeferredOrderSideEffects(paidOrder);

  const fulfilResult = await handlePaidOrderFulfilment(paidOrder, {
    req,
    context,
  });
  const confirmedOrder = fulfilResult.order || paidOrder;
  await awardLoyaltyPoints(confirmedOrder._id);

  // Publish as a new order to KDS & Admin Dashboard if this payment verification just released it
  if (wasUnpaidBefore) {
    publishNewOrder(confirmedOrder);
  }
  publishOrderUpdate(confirmedOrder);
  invalidateOrderCaches(req.tenantId).catch(() => {});
  if (confirmedOrder.tableNumber > 0) {
    await syncTableStatusForOrder(confirmedOrder.tableNumber, req.tenantId);
  }

  await recordLedgerEntry({
    payment: paymentRecord,
    orderId: order._id,
    eventType: 'payment_captured',
    amount: paymentRecord.amount,
    currency: paymentRecord.currency,
    gatewayTransactionId: gatewayPaymentId,
    gatewayOrderId,
    metadata: { ...(eventId ? { eventId } : {}), ...(method ? { method } : {}), context },
  });

  return { received: true, duplicate: false, order: publicPaymentState(confirmedOrder) };
};

const verifyWebhookSignature = (rawBody, signature, secret) => {
  if (!Buffer.isBuffer(rawBody) || !signature || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const suppliedBytes = Buffer.from(String(signature));
  const expectedBytes = Buffer.from(expected);
  return suppliedBytes.length === expectedBytes.length && crypto.timingSafeEqual(suppliedBytes, expectedBytes);
};


// POST /api/payment/create-order
router.post('/create-order', async (req, res) => {
  try {
    if (!isPaymentsEnabled()) {
      return res.status(503).json({ error: 'Online payments are currently disabled.', code: 'PAYMENTS_DISABLED' });
    }
    const { orderId, accessToken } = req.body;
    const validOrderId = getOrderId(orderId);
    if (!validOrderId) {
      return res.status(400).json({ error: 'A valid order ID is required.' });
    }

    const [order, cfgSettled] = await Promise.all([
      requireOrderAccess(req, res, validOrderId, accessToken),
      getTenantPaymentConfig(req).then(
        (value) => ({ status: 'fulfilled', value }),
        (reason) => ({ status: 'rejected', reason })
      ),
    ]);
    if (!order || res.headersSent) return;
    if (cfgSettled.status === 'rejected') throw cfgSettled.reason;
    const config = cfgSettled.value;

    if (order.paymentMethod !== 'razorpay') {
      return res.status(400).json({ error: 'This order is not configured for online payment.' });
    }

    if (order.paymentStatus === 'paid') {
      return res.status(400).json({ error: 'Order is already paid.' });
    }

    if (!['pending', 'payment_created', 'failed', 'cancelled'].includes(order.paymentStatus) || ['cancelled', 'completed'].includes(order.orderStatus)) {
      return res.status(400).json({ error: 'Order is not eligible for payment.' });
    }

    const currency = String(order.currency || req.tenant.settings?.currency || 'INR');
    const isRetryAfterFailure = ['failed', 'cancelled'].includes(order.paymentStatus);
    if (order.razorpayOrderId && !isRetryAfterFailure) {
      return res.json({
        razorpayOrderId: order.razorpayOrderId,
        amount: minorUnits(order.total, currency),
        currency,
        keyId: config.keyId,
      });
    }

    const { client: razorpay } = await getRazorpay(req, config);
    const amountInMinorUnits = minorUnits(order.total, currency);
    const razorpayOrder = await razorpay.orders.create({
      amount: amountInMinorUnits,
      currency,
      receipt: isRetryAfterFailure ? `${order.orderNumber}-R${Date.now().toString().slice(-4)}` : order.orderNumber,
      notes: {
        orderId: order._id.toString(),
        tableNumber: order.tableNumber.toString(),
        customerName: order.customer.name,
      },
    });

    if (!razorpayOrder?.id || razorpayOrder.currency !== currency || razorpayOrder.amount !== amountInMinorUnits) {
      return res.status(502).json({ error: 'Payment gateway returned an invalid order.' });
    }

    const createdLedgerTimestamp = new Date();
    const previousOrderSnapshot = {
      razorpayOrderId: order.razorpayOrderId || '',
      paymentStatus: order.paymentStatus,
      paymentFailureReason: order.paymentFailureReason || '',
    };
    let updated;
    const persistGatewayOrder = async (session) => {
      updated = await Order.findOneAndUpdate(
        {
          _id: order._id,
          paymentStatus: { $in: ['pending', 'payment_created', 'failed', 'cancelled'] },
          ...(isRetryAfterFailure ? {} : { razorpayOrderId: '' }),
        },
        {
          $set: {
            razorpayOrderId: razorpayOrder.id,
            paymentStatus: 'payment_created',
            paymentFailureReason: '',
          },
        },
        { new: true, runValidators: true, session }
      ).lean();
      if (updated) {
        const ledgerEntry = {
          eventType: 'payment_created',
          amount: order.total,
          currency,
          gatewayTransactionId: '',
          metadata: { receipt: order.orderNumber, retry: isRetryAfterFailure },
          timestamp: createdLedgerTimestamp,
        };
        const updatedPayment = await Payment.findOneAndUpdate(
          { orderId: order._id, status: { $in: ['pending', 'created', 'failed', 'cancelled'] } },
          {
            $set: { razorpayOrderId: razorpayOrder.id, status: 'created', failureReason: '' },
            $push: { ledger: ledgerEntry },
          },
          { new: true, runValidators: true, session }
        ).lean();
        if (!updatedPayment) throw new Error('Payment intent record is missing. Apply the Phase 1 database migration.');

        await PaymentLedger.create(
          [{
            tenantId: updatedPayment.tenantId || req.tenantId,
            paymentId: updatedPayment._id,
            orderId: order._id,
            diningBillId: null,
            eventType: 'payment_created',
            amount: order.total,
            currency,
            gatewayTransactionId: '',
            gatewayOrderId: razorpayOrder.id,
            reason: '',
            metadata: { receipt: order.orderNumber, retry: isRetryAfterFailure },
            recordedAt: createdLedgerTimestamp,
          }],
          session ? { session } : {}
        );
      }
    };
    await withMongoTransaction(persistGatewayOrder, async () => {
      try {
        await persistGatewayOrder(undefined);
      } catch (error) {
        await Order.updateOne(
          { _id: order._id, razorpayOrderId: razorpayOrder.id },
          { $set: previousOrderSnapshot }
        );
        throw error;
      }
    });

    if (!updated) {
      const current = await Order.findById(order._id);
      if (current?.razorpayOrderId) {
        return res.json({
          razorpayOrderId: current.razorpayOrderId,
          amount: minorUnits(current.total, currency),
          currency,
          keyId: config.keyId,
        });
      }
      return res.status(409).json({ error: 'Order changed while initializing payment.' });
    }

    return res.json({
      razorpayOrderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      keyId: config.keyId,
    });
  } catch (error) {
    incrementMetric('paymentFailures', 1);
    console.error('Razorpay create order error:', error?.error || error.message);
    const status = error.status || (error.code === 'PAYMENT_CONFIG_INVALID' ? 503 : 502);
    const message = error.code === 'PAYMENT_CONFIG_INVALID'
      ? error.message
      : (error?.error?.description || error?.message || 'Payment gateway could not initialize the order. Please check Razorpay keys in Admin Settings.');
    return res.status(status).json({ error: message, ...(error.code && { code: error.code }) });
  }
});

// POST /api/payment/cancel
router.post('/cancel', async (req, res) => {
  try {
    if (!isPaymentsEnabled()) {
      return res.status(503).json({ error: 'Online payments are currently disabled.', code: 'PAYMENTS_DISABLED' });
    }
    const { orderId, accessToken, reason, status } = req.body;
    const validOrderId = getOrderId(orderId);
    if (!validOrderId) return res.status(400).json({ error: 'A valid order ID is required.' });

    const order = await requireOrderAccess(req, res, validOrderId, accessToken);
    if (!order) return;

    if (order.paymentStatus === 'paid') {
      return res.status(400).json({ error: 'Order has already been paid.' });
    }

    const nextPaymentStatus = status === 'failed' ? 'failed' : 'cancelled';
    const failureReason = String(
      reason || (nextPaymentStatus === 'failed' ? 'Online payment failed.' : 'Payment cancelled by customer.')
    ).slice(0, 300);

    const updatedOrder = await Order.findOneAndUpdate(
      { _id: order._id, paymentStatus: { $in: ['pending', 'payment_created', 'failed', 'cancelled'] } },
      { $set: { paymentStatus: nextPaymentStatus, paymentFailureReason: failureReason } },
      { new: true }
    ).lean() || order;

    const paymentRecord = await Payment.findOneAndUpdate(
      { orderId: order._id, status: { $in: ['pending', 'created', 'failed', 'cancelled'] } },
      {
        $set: {
          status: nextPaymentStatus,
          failureReason,
          ...(nextPaymentStatus === 'cancelled' ? { cancelledAt: new Date() } : {}),
        },
      },
      { new: true }
    );

    if (paymentRecord) {
      await recordLedgerEntry({
        payment: paymentRecord,
        orderId: order._id,
        eventType: 'payment_failed',
        amount: paymentRecord.amount,
        currency: paymentRecord.currency,
        gatewayOrderId: order.razorpayOrderId || '',
        reason: failureReason,
        metadata: { status: nextPaymentStatus },
      });
    }

    incrementMetric('paymentFailures', 1);
    return res.status(202).json({
      success: true,
      verified: false,
      message: 'Online payment was unsuccessful. You can retry or choose Cash Payment.',
      order: publicPaymentState(updatedOrder),
    });
  } catch (error) {
    console.error('Payment cancel error:', error.message);
    return res.status(500).json({ error: 'Failed to record payment cancellation.' });
  }
});

// POST /api/payment/webhook — only this signed server-to-server event can mark a Razorpay order paid.
router.post('/webhook', async (req, res) => {
  try {
    if (!isPaymentsEnabled()) {
      return res.status(503).json({ error: 'Online payments are currently disabled.', code: 'PAYMENTS_DISABLED' });
    }
    const config = await getTenantPaymentConfig(req);
    const secret = config.webhookSecret;
    const signature = req.get('x-razorpay-signature');
    if (!secret || !verifyWebhookSignature(req.rawBody, signature, secret)) {
      incrementMetric('paymentFailures', 1);
      return res.status(400).json({ error: 'Invalid Razorpay webhook signature.' });
    }

    const event = req.body?.event;
    const eventId = String(req.get('x-razorpay-event-id') || '').trim().slice(0, 150);
    const refund = req.body?.payload?.refund?.entity;
    if (['refund.processed', 'refund.failed'].includes(event) && refund?.payment_id && refund?.id) {
      const paymentRecord = await Payment.findOne({ razorpayPaymentId: refund.payment_id });
      if (!paymentRecord) return res.status(404).json({ error: 'Payment record for this refund was not found.' });
      if (refund.amount !== minorUnits(paymentRecord.amount, paymentRecord.currency || 'INR')) return res.status(400).json({ error: 'Refund amount does not match the payment record.' });
      if (paymentRecord.status === 'refunded') return res.json({ received: true, duplicate: true });
      if (paymentRecord.refundId && paymentRecord.refundId !== refund.id) return res.status(409).json({ error: 'Refund ID does not match the active refund.' });
      const successful = event === 'refund.processed';
      await Payment.updateOne({ _id: paymentRecord._id, status: { $in: ['refunding', 'captured'] } }, { $set: { status: successful ? 'refunded' : 'captured', refundId: refund.id } });
      if (paymentRecord.orderId) {
        const order = await Order.findByIdAndUpdate(paymentRecord.orderId, { $set: { paymentStatus: successful ? 'refunded' : 'paid' } }, { new: true });
        if (successful) await reverseLoyaltyPoints(paymentRecord.orderId);
        if (order) publishOrderUpdate(order);
        await writeAuditLog({ actor: { email: 'razorpay-webhook', role: 'system' }, action: successful ? 'order.refunded' : 'order.refund_failed', targetType: 'Order', targetId: paymentRecord.orderId, details: { refundId: refund.id, amount: paymentRecord.amount } });
      }

      await recordLedgerEntry({
        payment: paymentRecord,
        orderId: paymentRecord.orderId,
        diningBillId: paymentRecord.diningBillId,
        eventType: successful ? 'refund_processed' : 'refund_failed',
        amount: paymentRecord.amount,
        currency: paymentRecord.currency,
        gatewayTransactionId: refund.id,
        metadata: { refundId: refund.id, eventId: req.get('x-razorpay-event-id') },
      });

      return res.json({ received: true, refundStatus: successful ? 'refunded' : 'failed' });
    }

    // Handle payment.authorized
    const payment = req.body?.payload?.payment?.entity;
    if (event === 'payment.authorized' && payment?.order_id) {
      const paymentRecord = await Payment.findOne({ razorpayOrderId: payment.order_id });
      if (paymentRecord) {
        await recordLedgerEntry({
          payment: paymentRecord,
          orderId: paymentRecord.orderId,
          diningBillId: paymentRecord.diningBillId,
          eventType: 'payment_authorized',
          amount: paymentRecord.amount,
          currency: paymentRecord.currency,
          gatewayTransactionId: payment.id,
          gatewayOrderId: payment.order_id,
          metadata: { eventId: req.get('x-razorpay-event-id') },
        });
      }
      return res.json({ received: true });
    }

    // Handle payment.failed
    if (event === 'payment.failed' && payment?.order_id) {
      incrementMetric('paymentFailures', 1);
      const failureReason = String(payment.error_description || payment.error_reason || 'Payment failed at gateway').slice(0, 300);
      const paymentRecord = await Payment.findOne({ razorpayOrderId: payment.order_id });
      if (paymentRecord) {
        if (eventId && paymentRecord.processedWebhookEventIds?.includes(eventId)) {
          return res.json({ received: true, duplicate: true, ignored: true });
        }
        await Payment.updateOne(
          { _id: paymentRecord._id, status: { $in: ['pending', 'created', 'failed', 'cancelled'] } },
          {
            $set: { status: 'failed', failureReason },
            ...(eventId ? { $addToSet: { processedWebhookEventIds: eventId } } : {}),
          }
        );
        await recordLedgerEntry({
          payment: paymentRecord,
          orderId: paymentRecord.orderId,
          diningBillId: paymentRecord.diningBillId,
          eventType: 'payment_failed',
          amount: paymentRecord.amount,
          currency: paymentRecord.currency,
          gatewayTransactionId: payment.id,
          gatewayOrderId: payment.order_id,
          reason: failureReason,
          metadata: { error: payment.error_description, eventId },
        });
        if (paymentRecord.orderId) {
          await Order.updateOne(
            { _id: paymentRecord.orderId, paymentStatus: { $in: ['pending', 'payment_created', 'cancelled'] } },
            { $set: { paymentStatus: 'failed', paymentFailureReason: failureReason } }
          );
        }
      }
      return res.json({ received: true, ignored: true });
    }

    if (!['payment.captured', 'order.paid'].includes(event) || !payment?.order_id || !payment?.id) {
      return res.json({ received: true, ignored: true });
    }

    const paymentRecord = await Payment.findOne({ razorpayOrderId: payment.order_id });
    if (!paymentRecord) return res.status(404).json({ error: 'Payment record for this Razorpay order was not found.' });
    if (eventId && paymentRecord.processedWebhookEventIds?.includes(eventId)) {
      const existingOrder = paymentRecord.orderId ? await Order.findById(paymentRecord.orderId) : null;
      return res.json({ received: true, duplicate: true, ...(existingOrder && { order: publicPaymentState(existingOrder) }) });
    }
    if (payment.currency !== (paymentRecord.currency || 'INR') || payment.amount !== minorUnits(paymentRecord.amount, paymentRecord.currency || 'INR') || payment.status !== 'captured') {
      return res.status(400).json({ error: 'Captured payment amount, currency, or status does not match the payment record.' });
    }
    if (paymentRecord.status === 'captured') {
      return res.json(await recoverCapturedOrderIfPending({ req, paymentRec: paymentRecord, gatewayPayId: payment.id }));
    }

    if (paymentRecord.diningBillId) {
      const bill = await DiningBill.findById(paymentRecord.diningBillId);
      if (!bill) return res.status(404).json({ error: 'Dining bill for this payment was not found.' });
      if (bill.razorpayOrderId !== payment.order_id || bill.dueAmount !== paymentRecord.amount) {
        return res.status(409).json({ error: 'Dining bill changed after payment initialization.' });
      }
      let updatedBill;
      const settleBillWork = async (session) => {
        updatedBill = await DiningBill.findOneAndUpdate(
          { _id: bill._id, status: { $ne: 'PAID' }, dueAmount: paymentRecord.amount },
          { $set: { paidAmount: bill.grandTotal, dueAmount: 0, status: 'PAID', paidAt: new Date(), razorpayPaymentId: payment.id } },
          { new: true, runValidators: true, ...(session ? { session } : {}) }
        );
        if (!updatedBill) return;
        await Order.updateMany(
          { diningSessionId: bill.diningSessionId, paymentStatus: { $ne: 'paid' }, orderStatus: { $ne: 'cancelled' } },
          { $set: { paymentStatus: 'paid', paymentVerifiedAt: new Date(), razorpayPaymentId: payment.id } },
          session ? { session } : {}
        );
        await DiningSession.findOneAndUpdate(
          { _id: bill.diningSessionId, status: { $ne: 'CLOSED' } },
          { $set: { status: 'CLOSED', closedAt: new Date() } },
          { new: true, ...(session ? { session } : {}) }
        );
        await Payment.updateOne(
          { _id: paymentRecord._id, status: { $ne: 'captured' } },
          { $set: { status: 'captured', razorpayPaymentId: payment.id, webhookEventId: String(req.get('x-razorpay-event-id') || '').slice(0, 150), capturedAt: new Date() } },
          session ? { session } : {}
        );
      };
      await withMongoTransaction(settleBillWork, () => settleBillWork(undefined));
      if (!updatedBill) return res.json({ received: true, duplicate: true });

      await recordLedgerEntry({
        payment: paymentRecord,
        diningBillId: bill._id,
        eventType: 'payment_captured',
        amount: paymentRecord.amount,
        currency: paymentRecord.currency,
        gatewayTransactionId: payment.id,
        gatewayOrderId: payment.order_id,
        metadata: { billId: bill._id, method: payment.method },
      });

      const settledOrders = await Order.find({ diningSessionId: bill.diningSessionId }).lean();
      for (const settledOrder of settledOrders) {
        await awardLoyaltyPoints(settledOrder._id);
        publishOrderUpdate(settledOrder);
      }
      if (settledOrders.length > 0 && settledOrders[0].tableNumber > 0) {
        await syncTableStatusForOrder(settledOrders[0].tableNumber, req.tenantId);
      }
      publishLiveUpdate(tenantChannel(req.tenantId, 'admin'), 'bill-updated', { bill: updatedBill });
      return res.json({ received: true, bill: { _id: updatedBill._id, status: updatedBill.status, dueAmount: updatedBill.dueAmount } });
    }

    const order = await Order.findById(paymentRecord.orderId);
    if (!order) return res.status(404).json({ error: 'Order for this Razorpay payment was not found.' });
    if (order.paymentMethod !== 'razorpay' || order.razorpayOrderId !== payment.order_id) return res.status(400).json({ error: 'Payment method or gateway order mismatch.' });

    const webhookResult = await finalizeVerifiedRazorpayOrder({
      req,
      paymentRecord,
      order,
      gatewayPaymentId: payment.id,
      gatewayOrderId: payment.order_id,
      eventId,
      method: payment.method,
      context: 'razorpay_webhook',
    });

    return res.json(webhookResult);
  } catch (error) {
    incrementMetric('paymentFailures', 1);
    console.error('Razorpay webhook error:', error.message);
    const status = error.statusCode || error.status || 500;
    return res.status(status).json({ error: error.message || 'Unable to process Razorpay webhook.', code: error.code });
  }
});

// POST /api/payment/reconcile — Admin refund and payment reconciliation
router.post('/reconcile', protect, ownerOrManager, async (req, res) => {
  try {
    if (!isPaymentsEnabled()) {
      return res.status(503).json({ error: 'Online payments are currently disabled.', code: 'PAYMENTS_DISABLED' });
    }
    const { orderId, diningBillId } = req.body || {};
    let paymentRecord;
    if (orderId && mongoose.isValidObjectId(orderId)) {
      paymentRecord = await Payment.findOne({ orderId, tenantId: req.tenantId });
    } else if (diningBillId && mongoose.isValidObjectId(diningBillId)) {
      paymentRecord = await Payment.findOne({ diningBillId, tenantId: req.tenantId });
    }

    if (!paymentRecord) {
      return res.status(404).json({ error: 'Payment record not found for reconciliation.' });
    }

    if (req.user?.branchId && paymentRecord.orderId) {
      const order = await Order.findOne({ _id: paymentRecord.orderId, tenantId: req.tenantId });
      if (order && order.branchId && String(order.branchId) !== String(req.user.branchId)) {
        return res.status(403).json({ error: 'Access denied to payments outside your assigned branch.' });
      }
    }

    const ledger = await PaymentLedger.find({ paymentId: paymentRecord._id, tenantId: req.tenantId }).sort({ recordedAt: 1 }).lean();

    return res.json({
      reconciled: true,
      paymentId: paymentRecord._id,
      status: paymentRecord.status,
      amount: paymentRecord.amount,
      currency: paymentRecord.currency,
      provider: paymentRecord.provider,
      razorpayOrderId: paymentRecord.razorpayOrderId,
      razorpayPaymentId: paymentRecord.razorpayPaymentId,
      refundId: paymentRecord.refundId,
      capturedAt: paymentRecord.capturedAt,
      ledger: ledger.length > 0 ? ledger : paymentRecord.ledger,
    });
  } catch (error) {
    console.error('Payment reconciliation error:', error.message);
    return res.status(500).json({ error: 'Failed to reconcile payment.' });
  }
});

// POST /api/payment/verify
router.post('/verify', async (req, res) => {
  try {
    if (!isPaymentsEnabled()) {
      return res.status(503).json({ error: 'Online payments are currently disabled.', code: 'PAYMENTS_DISABLED' });
    }
    const validOrderId = getOrderId(req.body?.orderId);
    if (!validOrderId) return res.status(400).json({ error: 'A valid order ID is required.' });
    const order = await requireOrderAccess(req, res, validOrderId, req.body?.accessToken);
    if (!order) return;

    if (order.paymentStatus === 'paid') {
      return res.status(200).json({
        success: true,
        verified: true,
        message: 'Payment was confirmed.',
        order: publicPaymentState(order),
      });
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
    const config = await getTenantPaymentConfig(req).catch(() => null);

    // Never trust frontend payment success callbacks alone; verify signature AND query Razorpay server API.
    if (razorpay_order_id && razorpay_payment_id && razorpay_signature && config) {
      if (order.razorpayOrderId && razorpay_order_id !== order.razorpayOrderId) {
        return res.status(400).json({
          success: false,
          verified: false,
          error: 'Razorpay order ID mismatch.',
        });
      }
      if (!verifyCheckoutSignature(order.razorpayOrderId || razorpay_order_id, razorpay_payment_id, razorpay_signature, config.keySecret)) {
        return res.status(400).json({
          success: false,
          verified: false,
          error: 'Invalid payment signature.',
        });
      }

      try {
        const { client: razorpay } = await getRazorpay(req, config);
        if (typeof razorpay?.payments?.fetch === 'function') {
          const gatewayPayment = await razorpay.payments.fetch(razorpay_payment_id);
          const expectedCurrency = order.currency || req.tenant?.settings?.currency || 'INR';
          const expectedAmount = minorUnits(order.total, expectedCurrency);

          if (gatewayPayment?.status === 'failed') {
            const failureReason = String(gatewayPayment.error_description || 'Online payment failed.').slice(0, 300);
            const failedOrder = await Order.findOneAndUpdate(
              { _id: order._id, paymentStatus: { $in: ['pending', 'payment_created', 'failed', 'cancelled'] } },
              { $set: { paymentStatus: 'failed', paymentFailureReason: failureReason } },
              { new: true }
            ).lean() || order;
            await Payment.updateOne(
              { orderId: order._id, status: { $ne: 'captured' } },
              { $set: { status: 'failed', failureReason, razorpayPaymentId: razorpay_payment_id } }
            );
            return res.status(402).json({
              success: false,
              verified: false,
              code: 'PAYMENT_FAILED',
              error: 'Online payment was unsuccessful. You can retry or choose Cash Payment.',
              order: publicPaymentState(failedOrder),
            });
          }

          if (
            gatewayPayment &&
            gatewayPayment.status === 'captured' &&
            gatewayPayment.order_id === (order.razorpayOrderId || razorpay_order_id) &&
            gatewayPayment.currency === expectedCurrency &&
            Number(gatewayPayment.amount) === Number(expectedAmount)
          ) {
            const paymentRecord = await Payment.findOne({ orderId: order._id });
            if (paymentRecord) {
              const verifiedResult = await finalizeVerifiedRazorpayOrder({
                req,
                paymentRecord,
                order,
                gatewayPaymentId: gatewayPayment.id,
                gatewayOrderId: gatewayPayment.order_id,
                method: gatewayPayment.method || '',
                context: 'razorpay_server_verify',
              });
              return res.status(200).json({
                success: true,
                verified: true,
                message: 'Payment verified and confirmed.',
                order: verifiedResult.order,
              });
            }
          }
        }
      } catch (gatewayErr) {
        // If server-to-server Razorpay API verification is unavailable or throws, wait cleanly for webhook
        console.warn('Gateway verify fallback to webhook:', gatewayErr?.message);
      }
    } else if (order.razorpayOrderId && config && !['failed', 'cancelled'].includes(order.paymentStatus)) {
      // Polling fallback without payment_id: check Razorpay server API orders.fetchPayments if available
      try {
        const { client: razorpay } = await getRazorpay(req, config);
        if (typeof razorpay?.orders?.fetchPayments === 'function') {
          const list = await razorpay.orders.fetchPayments(order.razorpayOrderId);
          const expectedCurrency = order.currency || req.tenant?.settings?.currency || 'INR';
          const expectedAmount = minorUnits(order.total, expectedCurrency);
          const captured = list?.items?.find(
            (p) =>
              p?.status === 'captured' &&
              p?.order_id === order.razorpayOrderId &&
              p?.currency === expectedCurrency &&
              Number(p?.amount) === Number(expectedAmount)
          );
          if (captured) {
            const paymentRecord = await Payment.findOne({ orderId: order._id });
            if (paymentRecord) {
              const verifiedResult = await finalizeVerifiedRazorpayOrder({
                req,
                paymentRecord,
                order,
                gatewayPaymentId: captured.id,
                gatewayOrderId: captured.order_id,
                method: captured.method || '',
                context: 'razorpay_poll_verify',
              });
              return res.status(200).json({
                success: true,
                verified: true,
                message: 'Payment verified and confirmed.',
                order: verifiedResult.order,
              });
            }
          }
        }
      } catch {
        // Non-fatal: webhook or next poll will finalize
      }
    }

    if (['failed', 'cancelled'].includes(order.paymentStatus)) {
      return res.status(202).json({
        success: false,
        verified: false,
        message: 'Online payment was unsuccessful. You can retry or choose Cash Payment.',
        order: publicPaymentState(order),
      });
    }

    return res.status(202).json({
      success: false,
      verified: false,
      message: 'Payment is awaiting the provider webhook.',
      order: publicPaymentState(order),
    });
  } catch (error) {
    console.error('Payment callback status error:', error.message);
    const status = error.statusCode || error.status || 500;
    return res.status(status).json({ error: error.message || 'Unable to load payment status.', code: error.code });
  }
});

export default router;
