import express from 'express';
import mongoose from 'mongoose';
import Razorpay from 'razorpay';
import Tenant from '../models/Tenant.js';
import { decryptTenantCredentials } from '../utils/tenantSecrets.js';
import Table from '../models/Table.js';
import Order from '../models/Order.js';
import DiningBill from '../models/DiningBill.js';
import DiningSession from '../models/DiningSession.js';
import Payment from '../models/Payment.js';
import { createReceiptData, ensureReceiptNumber, generateReceiptPdf } from '../services/receipt.js';
import { cashiers, ownerOrManager, protect, tableServiceStaff } from '../middleware/auth.js';
import {
  createDiningSessionToken,
  hashDiningSessionToken,
  isDiningSessionLive,
  requireActiveDiningSession,
  sessionExpiresAt,
} from '../utils/diningSession.js';
import { verifyTableQrToken } from '../utils/tableQr.js';
import { withMongoTransaction } from '../utils/mongoTransaction.js';
import TableServiceRequest from '../models/TableServiceRequest.js';
import { publishLiveUpdate, publishTableStatus, tenantChannel } from '../services/liveUpdates.js';
import { awardLoyaltyPoints } from '../services/loyaltyService.js';
import { parsePagination, formatPagination } from '../utils/pagination.js';
import { ELIGIBLE_ORDER_CONDITION, syncTableStatusForOrder } from '../services/tableLifecycle.js';
import { isPaymentsEnabled } from '../config/env.js';

const router = express.Router();

// GET /api/session/validate — lightweight token verification (no side-effects except lastActivityAt refresh)
router.get('/validate', async (req, res) => {
  const token = req.query.diningSessionToken;
  if (!token) {
    return res.status(400).json({ valid: false, code: 'SESSION_REQUIRED', error: 'No session token provided.' });
  }
  try {
    const session = await requireActiveDiningSession(token);
    return res.json({
      valid: true,
      tableNumber: session.tableNumber,
      sessionId: session._id,
      status: session.status,
      expiresAt: session.expiresAt,
    });
  } catch (err) {
    return res.status(200).json({ valid: false, code: err.code || 'SESSION_INVALID', error: err.message });
  }
});

const getRazorpay = async (req) => {
  if (!isPaymentsEnabled()) {
    const error = new Error('Online payments are currently disabled on this server.');
    error.code = 'PAYMENTS_DISABLED';
    error.status = 503;
    throw error;
  }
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

  const activeConfig = { keyId, keySecret, webhookSecret };

  if (
    !activeConfig.keyId ||
    !activeConfig.keySecret ||
    activeConfig.keySecret === 'placeholder_secret'
  ) {
    throw new Error('Razorpay credentials are not configured for this cafe. Please configure your Razorpay Key ID and Secret in Cafe Admin Settings.');
  }
  return { ...activeConfig, client: typeof req.app.locals.razorpayFactory === 'function' ? req.app.locals.razorpayFactory() : new Razorpay({ key_id: activeConfig.keyId, key_secret: activeConfig.keySecret }) };
};

const minorUnits = (amount, currency) => Math.round(Number(amount) * (10 ** new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits));

const refreshBill = async (sessionId) => {
  const orders = await Order.find({
    diningSessionId: sessionId,
    orderStatus: { $ne: 'cancelled' },
    ...ELIGIBLE_ORDER_CONDITION,
  }).select('subtotal tax total paymentStatus').lean();
  const subtotal = orders.reduce((sum, order) => sum + order.subtotal, 0);
  const taxTotal = orders.reduce((sum, order) => sum + order.tax, 0);
  const grandTotal = orders.reduce((sum, order) => sum + order.total, 0);
  const paidAmount = orders.filter((order) => order.paymentStatus === 'paid').reduce((sum, order) => sum + order.total, 0);
  const dueAmount = Math.max(0, grandTotal - paidAmount);
  const existing = await DiningBill.findOne({ diningSessionId: sessionId }).select('status receiptNumber').lean();
  const status = dueAmount === 0 && grandTotal > 0
    ? 'PAID'
    : existing?.status === 'PAYMENT_PENDING'
      ? 'PAYMENT_PENDING'
      : existing?.status === 'CASH_PENDING'
        ? 'CASH_PENDING'
        : 'OPEN';
  const bill = await DiningBill.findOneAndUpdate(
    { diningSessionId: sessionId },
    { $set: { subtotal, taxTotal, grandTotal, paidAmount, dueAmount, status } },
    { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true },
  );

  await ensureReceiptNumber(bill);

  return bill;
};

router.post('/', async (req, res) => {
  try {
    const rawTableToken = req.body.tableToken || req.headers['x-table-token'] || req.headers['x-qr-token'];
    const claims = verifyTableQrToken(rawTableToken);
    if (!claims) return res.status(400).json({ error: 'A valid, unexpired table QR token is required.' });
    if (String(claims.tenantId) !== String(req.tenantId)) return res.status(404).json({ error: 'Invalid table QR code.' });

    const table = await Table.findOne({ _id: claims.tableId, tenantId: req.tenantId, active: true })
      .select('tableNumber label status currentSessionId currentCustomer reservation');
    if (!table) return res.status(404).json({ error: 'Invalid or inactive table.' });
    if (table.status === 'DISABLED') {
      return res.status(403).json({ error: 'This table is currently unavailable.', code: 'TABLE_DISABLED' });
    }

    const resolvedTableNumber = table.tableNumber;
    if (req.body.tableNumber !== undefined && req.body.tableNumber !== null && req.body.tableNumber !== '') {
      const suppliedNum = Number(req.body.tableNumber);
      if (Number.isInteger(suppliedNum) && suppliedNum !== resolvedTableNumber) {
        return res.status(400).json({ error: 'Table number does not match the signed table QR token.' });
      }
    }

    const customerPayload = req.body?.customer && typeof req.body.customer === 'object'
      ? {
          ...(req.body.customer.name ? { name: String(req.body.customer.name).trim().slice(0, 100) } : {}),
          ...(req.body.customer.phone ? { phone: String(req.body.customer.phone).trim().slice(0, 32) } : {}),
          ...(req.body.customer.email ? { email: String(req.body.customer.email).trim().toLowerCase().slice(0, 150) } : {}),
        }
      : null;

    // Reuse an existing valid session belonging to this caller when table is not freshly CLEANING
    if (table.currentSessionId && table.status !== 'CLEANING' && req.body.diningSessionToken) {
      try {
        const existing = await requireActiveDiningSession(req.body.diningSessionToken);
        if (existing.tableNumber === resolvedTableNumber && String(table.currentSessionId) === String(existing._id)) {
          if (table.status !== 'OCCUPIED' && table.status !== 'WAITING_PAYMENT') {
            table.status = 'OCCUPIED';
            table.paidAt = null;
            if (table.reservation) table.reservation = undefined;
            if (customerPayload?.name || customerPayload?.phone) {
              table.currentCustomer = { ...(table.currentCustomer || {}), ...customerPayload };
            }
            await table.save();
            publishTableStatus(table);
          } else if (customerPayload?.name || customerPayload?.phone) {
            existing.customer = { ...(existing.customer || {}), ...customerPayload };
            await existing.save();
            table.currentCustomer = { ...(table.currentCustomer || {}), ...customerPayload };
            await table.save();
            publishTableStatus(table);
          }
          return res.status(200).json({
            reused: true,
            sessionId: existing._id,
            tableId: table._id,
            tableNumber: resolvedTableNumber,
            tableStatus: table.status,
            session: {
              id: existing._id,
              tableId: table._id,
              tableNumber: resolvedTableNumber,
              status: existing.status,
              expiresAt: existing.expiresAt,
              customer: existing.customer || table.currentCustomer || null,
            },
            table: {
              _id: table._id,
              tableNumber: table.tableNumber,
              label: table.label,
              status: table.status,
              currentSessionId: table.currentSessionId,
            },
            diningSessionToken: req.body.diningSessionToken,
          });
        }
      } catch {
        // Stale or mismatched caller token; evaluate table lock below.
      }
    }

    // Check whether an existing session on this table is still live or expired
    let previousSessionWasLive = false;
    let previousSessionDoc = null;
    if (table.currentSessionId) {
      previousSessionDoc = await DiningSession.findById(table.currentSessionId);
      if (previousSessionDoc && isDiningSessionLive(previousSessionDoc) && table.status !== 'CLEANING') {
        previousSessionWasLive = true;
      } else if (previousSessionDoc && ['ACTIVE', 'IDLE', 'PAYMENT_PENDING'].includes(previousSessionDoc.status)) {
        previousSessionDoc.status = table.status === 'CLEANING' ? 'CLOSED' : 'EXPIRED';
        previousSessionDoc.closedAt = previousSessionDoc.closedAt || new Date();
        await previousSessionDoc.save();
      }
    }

    // Prevent two customers from accidentally creating conflicting active sessions when requested
    if (req.body.preventConflict === true && previousSessionWasLive && ['OCCUPIED', 'WAITING_PAYMENT'].includes(table.status)) {
      return res.status(409).json({
        error: `Table ${String(resolvedTableNumber).padStart(2, '0')} already has an active dining session. Please ask staff for assistance.`,
        code: 'TABLE_OCCUPIED',
        tableNumber: resolvedTableNumber,
        activeSessionStartedAt: previousSessionDoc?.startedAt || null,
      });
    }

    // If table was RESERVED with guest details and caller didn't supply customer info, carry reservation guest info in
    const effectiveCustomer = (customerPayload?.name || customerPayload?.phone)
      ? customerPayload
      : (table.status === 'RESERVED' && (table.reservation?.customerName || table.reservation?.customerPhone))
        ? {
            name: table.reservation.customerName || '',
            phone: table.reservation.customerPhone || '',
          }
        : null;

    const token = createDiningSessionToken();
    const expectedPrevSessionId = table.currentSessionId || null;
    let session;
    let updatedTable;

    const activateSession = async (mongoSession) => {
      const [createdSession] = await DiningSession.create([{
        tenantId: req.tenantId,
        tableId: table._id,
        tokenHash: hashDiningSessionToken(token),
        tableNumber: resolvedTableNumber,
        ...(effectiveCustomer ? { customer: effectiveCustomer } : {}),
        expiresAt: sessionExpiresAt(),
      }], mongoSession ? { session: mongoSession } : {});
      session = createdSession;

      const atomicQuery = {
        _id: table._id,
        tenantId: req.tenantId,
        active: true,
        status: { $ne: 'DISABLED' },
        ...(req.body.preventConflict === true
          ? {
              $or: [
                { status: { $in: ['AVAILABLE', 'RESERVED', 'CLEANING'] } },
                ...(previousSessionWasLive ? [] : [{ currentSessionId: expectedPrevSessionId }, { currentSessionId: null }]),
              ],
            }
          : {}),
      };

      updatedTable = await Table.findOneAndUpdate(
        atomicQuery,
        {
          $set: {
            currentSessionId: session._id,
            status: 'OCCUPIED',
            paidAt: null,
            ...(effectiveCustomer ? { currentCustomer: effectiveCustomer } : { currentCustomer: null }),
          },
          $unset: { reservation: '' },
        },
        { new: true, ...(mongoSession ? { session: mongoSession } : {}) }
      );

      if (!updatedTable) {
        const conflictErr = new Error(`Table ${String(resolvedTableNumber).padStart(2, '0')} is already occupied.`);
        conflictErr.code = 'TABLE_OCCUPIED';
        conflictErr.status = 409;
        throw conflictErr;
      }
    };

    await withMongoTransaction(activateSession, async () => {
      try {
        await activateSession(undefined);
      } catch (err) {
        if (session?._id) {
          await DiningSession.deleteOne({ _id: session._id }).catch(() => {});
        }
        throw err;
      }
    });

    publishTableStatus(updatedTable);

    return res.status(201).json({
      reused: false,
      sessionId: session._id,
      tableId: updatedTable._id,
      tableNumber: resolvedTableNumber,
      tableStatus: updatedTable.status,
      session: {
        id: session._id,
        tableId: updatedTable._id,
        tableNumber: resolvedTableNumber,
        status: session.status,
        expiresAt: session.expiresAt,
        customer: session.customer || null,
      },
      table: {
        _id: updatedTable._id,
        tableNumber: updatedTable.tableNumber,
        label: updatedTable.label,
        status: updatedTable.status,
        currentSessionId: updatedTable.currentSessionId,
        currentCustomer: updatedTable.currentCustomer || null,
      },
      diningSessionToken: token,
    });
  } catch (error) {
    return res.status(error.status || 400).json({ error: error.message, ...(error.code && { code: error.code }) });
  }
});

// POST /api/session/cancel — Release an abandoned dining session if it has no confirmed/active orders
router.post('/cancel', async (req, res) => {
  try {
    const token = req.body?.diningSessionToken;
    if (!token) return res.status(400).json({ error: 'diningSessionToken is required.' });
    const session = await DiningSession.findOne({ tokenHash: hashDiningSessionToken(token) });
    if (!session) return res.status(404).json({ error: 'Dining session not found.' });

    const openEligibleOrders = await Order.countDocuments({
      diningSessionId: session._id,
      orderStatus: { $ne: 'cancelled' },
      ...ELIGIBLE_ORDER_CONDITION,
    });

    if (openEligibleOrders > 0) {
      return res.status(409).json({
        error: 'Cannot cancel session while active orders exist.',
        code: 'ACTIVE_ORDERS_EXIST',
      });
    }

    if (['ACTIVE', 'IDLE', 'PAYMENT_PENDING'].includes(session.status)) {
      session.status = 'CANCELLED';
      session.cancelledAt = new Date();
      session.closedAt = new Date();
      await session.save();
    }

    await syncTableStatusForOrder(session.tableNumber, req.tenantId);
    return res.json({ success: true, session });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

router.get('/bill', async (req, res) => {
  try {
    const session = await requireActiveDiningSession(req.query.diningSessionToken);
    const bill = await refreshBill(session._id);
    const orders = await Order.find({
      diningSessionId: session._id,
      orderStatus: { $ne: 'cancelled' },
      ...ELIGIBLE_ORDER_CONDITION,
    }).sort({ createdAt: 1 }).lean();
    return res.json({ bill: { ...bill.toObject(), tableNumber: session.tableNumber }, orders });
  } catch (error) {
    return res.status(403).json({ error: error.message, code: error.code });
  }
});

router.post('/request', async (req, res) => {
  try {
    const session = await requireActiveDiningSession(req.body?.diningSessionToken);
    const type = req.body?.type;
    if (!['waiter', 'bill'].includes(type)) return res.status(400).json({ error: 'Request type must be waiter or bill.' });

    let request = await TableServiceRequest.findOne({ diningSessionId: session._id, type, status: 'open' });
    const created = !request;
    if (!request) request = await TableServiceRequest.create({ diningSessionId: session._id, tableNumber: session.tableNumber, type });
    if (created) publishLiveUpdate(tenantChannel(req.tenantId, 'admin'), 'service-request', { request: request.toObject() });

    if (type === 'bill') {
      const tableDoc = await Table.findOne({ tableNumber: session.tableNumber, tenantId: req.tenantId });
      if (tableDoc && tableDoc.status === 'OCCUPIED') {
        tableDoc.status = 'WAITING_PAYMENT';
        await tableDoc.save();
        publishTableStatus(tableDoc);
      }
    }
    return res.status(created ? 201 : 200).json({ request, alreadyOpen: !created });
  } catch (error) {
    return res.status(403).json({ error: error.message || 'Unable to submit table request.', code: error.code });
  }
});

router.get('/requests', protect, tableServiceStaff, async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20, maxLimit: 100 });
  const filter = { status: 'open' };
  const [requests, total] = await Promise.all([
    TableServiceRequest.find(filter).sort({ createdAt: 1, _id: 1 }).skip(skip).limit(limit).lean(),
    TableServiceRequest.countDocuments(filter),
  ]);
  return res.json({ requests, pagination: formatPagination({ page, limit, total }) });
});

router.put('/requests/:id/served', protect, tableServiceStaff, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid request ID.' });
  const request = await TableServiceRequest.findOneAndUpdate(
    { _id: req.params.id, status: 'open' },
    { $set: { status: 'served', servedAt: new Date(), servedBy: req.user._id } },
    { new: true, runValidators: true },
  );
  if (!request) return res.status(404).json({ error: 'Open table request not found.' });
  publishLiveUpdate(tenantChannel(req.tenantId, 'admin'), 'service-request-served', { request });
  return res.json({ request });
});

router.get('/bill/receipt-data', async (req, res) => {
  try {
    const session = await requireActiveDiningSession(req.query.diningSessionToken);
    const bill = await refreshBill(session._id);
    const orders = await Order.find({
      diningSessionId: session._id,
      orderStatus: { $ne: 'cancelled' },
      ...ELIGIBLE_ORDER_CONDITION,
    }).sort({ createdAt: 1 }).lean();
    const receipt = await createReceiptData({ orders, bill, tableNumber: session.tableNumber, tenantSettings: req.tenant.settings });
    return res.json({ receipt });
  } catch (error) {
    return res.status(403).json({ error: error.message || 'Unable to load receipt.', code: error.code });
  }
});

router.get('/bill/receipt', async (req, res) => {
  try {
    const session = await requireActiveDiningSession(req.query.diningSessionToken);
    const bill = await refreshBill(session._id);
    const orders = await Order.find({
      diningSessionId: session._id,
      orderStatus: { $ne: 'cancelled' },
      ...ELIGIBLE_ORDER_CONDITION,
    }).sort({ createdAt: 1 }).lean();
    const receipt = await createReceiptData({ orders, bill, tableNumber: session.tableNumber, tenantSettings: req.tenant.settings });
    const pdfBuffer = await generateReceiptPdf(receipt);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="receipt-${receipt.receiptNumber}.pdf"`);
    return res.send(pdfBuffer);
  } catch (error) {
    return res.status(403).json({ error: error.message || 'Unable to generate receipt.', code: error.code });
  }
});

router.post('/bill/cash', async (req, res) => {
  try {
    const session = await requireActiveDiningSession(req.body.diningSessionToken);
    const bill = await refreshBill(session._id);
    if (bill.dueAmount <= 0) return res.status(400).json({ error: 'This bill has no outstanding balance.' });
    bill.status = 'CASH_PENDING';
    bill.cashRequestedAt = new Date();
    await bill.save();

    const tableDoc = await Table.findOne({ tableNumber: session.tableNumber, tenantId: req.tenantId });
    if (tableDoc && tableDoc.status === 'OCCUPIED') {
      tableDoc.status = 'WAITING_PAYMENT';
      await tableDoc.save();
      publishTableStatus(tableDoc);
    }
    return res.json({ bill });
  } catch (error) {
    return res.status(403).json({ error: error.message, code: error.code });
  }
});

router.post('/bill/payment/create', async (req, res) => {
  try {
    if (!isPaymentsEnabled()) {
      return res.status(503).json({ error: 'Online payments are currently disabled on this server.', code: 'PAYMENTS_DISABLED' });
    }
    const session = await requireActiveDiningSession(req.body.diningSessionToken);
    const bill = await refreshBill(session._id);
    if (bill.dueAmount <= 0) return res.status(400).json({ error: 'This bill has no outstanding balance.' });
    const currency = String(req.tenant.settings?.currency || 'INR');
    const razorpay = await getRazorpay(req);
    if (bill.razorpayOrderId) return res.json({ razorpayOrderId: bill.razorpayOrderId, amount: minorUnits(bill.dueAmount, currency), currency, keyId: razorpay.keyId });
    const amountInPaise = minorUnits(bill.dueAmount, currency);
    const gatewayOrder = await razorpay.client.orders.create({ amount: amountInPaise, currency, receipt: `BILL-${bill._id}` });
    if (!gatewayOrder?.id || gatewayOrder.currency !== currency || gatewayOrder.amount !== amountInPaise) return res.status(502).json({ error: 'Payment gateway returned an invalid bill order.' });
    let updatedBill;
    const initializeBillPayment = async (mongoSession) => {
        updatedBill = await DiningBill.findOneAndUpdate(
          { _id: bill._id, razorpayOrderId: '', dueAmount: bill.dueAmount },
          { $set: { razorpayOrderId: gatewayOrder.id, status: 'PAYMENT_PENDING' } },
          { new: true, runValidators: true, session: mongoSession }
        );
        if (updatedBill) {
          await Payment.create([{
            diningBillId: bill._id,
            idempotencyKey: `bill:${bill._id}`,
            provider: 'razorpay',
            amount: bill.dueAmount,
            currency,
            status: 'created',
            razorpayOrderId: gatewayOrder.id,
          }], { session: mongoSession });
        }
    };
    await withMongoTransaction(initializeBillPayment, async () => {
      try {
        await initializeBillPayment(undefined);
      } catch (error) {
        await Payment.deleteOne({ diningBillId: bill._id });
        await DiningBill.updateOne({ _id: bill._id, razorpayOrderId: gatewayOrder.id }, { $set: { razorpayOrderId: '', status: 'OPEN' } });
        throw error;
      }
    });
    if (!updatedBill) {
      const currentBill = await DiningBill.findById(bill._id);
      if (currentBill?.razorpayOrderId) return res.json({ razorpayOrderId: currentBill.razorpayOrderId, amount: minorUnits(currentBill.dueAmount, currency), currency, keyId: razorpay.keyId });
      return res.status(409).json({ error: 'Bill changed while initializing payment.' });
    }
    return res.json({ razorpayOrderId: gatewayOrder.id, amount: gatewayOrder.amount, currency: gatewayOrder.currency, keyId: razorpay.keyId });
  } catch (error) {
    return res.status(500).json({ error: 'Final bill payment initialization failed.' });
  }
});

router.post('/bill/payment/verify', async (req, res) => {
  try {
    const session = await requireActiveDiningSession(req.body?.diningSessionToken);
    const bill = await DiningBill.findOne({ diningSessionId: session._id });
    if (!bill) return res.status(404).json({ error: 'Bill not found.' });
    return res.status(bill.status === 'PAID' ? 200 : 202).json({ success: bill.status === 'PAID', verified: false, message: 'Payment state is controlled by the provider webhook.' });
  } catch (error) {
    return res.status(403).json({ error: error.message || 'Unable to load bill payment status.' });
  }
});

router.put('/bill/:billId/confirm-cash', protect, cashiers, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.billId)) return res.status(400).json({ error: 'Invalid bill ID.' });
    const bill = await DiningBill.findOneAndUpdate(
      { _id: req.params.billId, status: 'CASH_PENDING', dueAmount: { $gt: 0 } },
      { $set: { status: 'PAID', dueAmount: 0, paidAt: new Date(), paidBy: req.user._id }, $currentDate: { updatedAt: true } },
      { new: true, runValidators: true },
    );
    if (!bill) return res.status(409).json({ error: 'Bill is no longer awaiting cash payment.' });
    bill.paidAmount = bill.grandTotal;
    await bill.save();
    const settledOrders = await Order.find(
      { diningSessionId: bill.diningSessionId, paymentStatus: { $ne: 'paid' }, orderStatus: { $ne: 'cancelled' } },
      { _id: 1 }
    ).lean();
    const settledOrderIds = settledOrders.map((order) => order._id);
    await Order.updateMany(
      { _id: { $in: settledOrderIds } },
      { $set: { paymentStatus: 'paid', paymentVerifiedAt: new Date() } },
    );
    for (const order of settledOrders) await awardLoyaltyPoints(order._id);
    await Payment.updateMany(
      { orderId: { $in: settledOrderIds }, provider: 'cash' },
      { $set: { status: 'captured', capturedAt: new Date() } },
    );
    await DiningSession.findOneAndUpdate({ _id: bill.diningSessionId, status: { $ne: 'CLOSED' } }, { $set: { status: 'CLOSED', closedAt: new Date(), closedBy: req.user._id } });

    const sessionDoc = await DiningSession.findById(bill.diningSessionId).lean();
    if (sessionDoc?.tableNumber) {
      await syncTableStatusForOrder(sessionDoc.tableNumber, req.tenantId);
    }

    return res.json({ bill });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

router.put('/:id/close', protect, ownerOrManager, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid session ID.' });
  const session = await DiningSession.findOneAndUpdate(
    { _id: req.params.id, status: { $in: ['ACTIVE', 'IDLE', 'PAYMENT_PENDING'] } },
    { $set: { status: 'CLOSED', closedAt: new Date(), closedBy: req.user._id } },
    { new: true }
  );
  if (!session) return res.status(404).json({ error: 'Active session not found.' });
  if (session.tableNumber) {
    await syncTableStatusForOrder(session.tableNumber, req.tenantId);
  }
  return res.json({ session });
});

export default router;
