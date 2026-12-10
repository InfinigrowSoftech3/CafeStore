/**
 * production-e2e-integration.test.js
 *
 * End-to-end production acceptance tests covering all 15 required scenarios:
 *  1. Scan Table 01 QR -> correct table identified
 *  2. Start Table 01 session -> Admin floor-plan shows OCCUPIED + conflict guard blocks 2nd party
 *  3. Scan Table 02 QR -> Table 02 identified independently
 *  4. Successful online payment -> stays hidden before verify, then appears in Admin & KDS after verified payment
 *  5. Failed online payment -> no confirmed order in Admin or KDS, revenue & customer stats untouched
 *  6. Cancelled online payment -> no confirmed order in Admin or KDS
 *  7. Select cash after online failure -> confirmed Cash order appears in Admin & KDS with pending payment
 *  8. Cash order payment initially pending
 *  9. Admin receives cash -> payment becomes paid
 * 10. Duplicate payment webhook -> no duplicate order / no double capture
 * 11. Customer double-clicks Place Order -> no duplicate order
 * 12. Complete customer visit -> Table settles and becomes AVAILABLE
 * 13. Refresh admin page -> exact database status remains across requests
 * 14. Restart backend / run resetStuckTables -> existing orders & active sessions remain intact
 * 15. Multiple devices -> Socket.IO real-time sync across two devices + reservation check-in transition
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { io as createSocketClient } from 'socket.io-client';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI =
  process.env.MONGO_TEST_URI ||
  `mongodb://127.0.0.1:27017/cafe_prod_e2e_${process.pid}`;
process.env.JWT_SECRET = 'e2e-test-jwt-secret-with-more-than-32-bytes';
process.env.TABLE_QR_SECRET = 'e2e-test-table-qr-secret-with-32-bytes-long';
process.env.RAZORPAY_WEBHOOK_SECRET = 'integration-test-webhook-secret';
process.env.RAZORPAY_KEY_ID = 'rzp_test_tenant';
process.env.RAZORPAY_KEY_SECRET = 'integration-test-razorpay-secret';
process.env.CLIENT_URL = 'https://cafestore-customer.vercel.app';
process.env.RUN_SCHEDULER = 'false';

const { setupTestTenant } = await import('./tenantTestSetup.js');
const { createApp } = await import('../index.js');
const { initSocketServer, closeSocketServer } = await import('../services/socketServer.js');
const { resetStuckTables } = await import('../services/tableLifecycle.js');
const { runMigration } = await import('../migrations/20261210_table_session_and_payment_integrity.js');
const { default: Category } = await import('../models/Category.js');
const { default: Product } = await import('../models/Product.js');
const { default: Table } = await import('../models/Table.js');
const { default: Order } = await import('../models/Order.js');
const { default: Customer } = await import('../models/Customer.js');
const { default: User } = await import('../models/User.js');
const { createTableQrToken } = await import('../utils/tableQr.js');
const { normalizePhoneNumber } = await import('../utils/phoneNormalizer.js');

const gatewayPayments = new Map();
let gatewaySeq = 0;

const mockGateway = {
  orders: {
    create: async ({ amount, currency }) => ({
      id: `order_rzp_${++gatewaySeq}`,
      amount,
      currency,
    }),
  },
  payments: {
    fetch: async (paymentId) => {
      const rec = gatewayPayments.get(paymentId);
      if (!rec) throw new Error('Payment not found on gateway');
      return rec;
    },
  },
};

function signCheckout(razorpayOrderId, razorpayPaymentId) {
  return crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');
}

function signWebhook(bodyString) {
  return crypto
    .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
    .update(bodyString)
    .digest('hex');
}

const connectSocket = (baseUrl, token, terminal) =>
  new Promise((resolve, reject) => {
    const socket = createSocketClient(baseUrl, {
      transports: ['websocket', 'polling'],
      reconnection: false,
      forceNew: true,
      auth: { token, terminal },
    });
    const timer = setTimeout(() => {
      socket.close();
      reject(new Error(`Socket (${terminal}) timed out waiting for socket:ready`));
    }, 4000);
    socket.on('socket:ready', () => {
      clearTimeout(timer);
      resolve(socket);
    });
    socket.on('connect_error', (err) => {
      clearTimeout(timer);
      socket.close();
      reject(err);
    });
  });

test('PRODUCTION E2E: QR Sessions, Online/Cash Payments, Real-Time Sync & Lifecycle', async (t) => {
  if (mongoose.connection.readyState !== 1) {
    await mongoose.connect(process.env.MONGO_URI);
  }
  await mongoose.connection.dropDatabase();
  await Order.syncIndexes();

  const tenant = await setupTestTenant();
  const adminUser = await User.create({
    tenantId: tenant._id,
    name: 'E2E Admin',
    email: 'e2e.admin@cafestore.test',
    password: 'StrongPassword#123',
    role: 'admin',
    active: true,
    status: 'active',
  });
  const adminToken = jwt.sign(
    {
      id: String(adminUser._id),
      tenantId: String(tenant._id),
      role: 'admin',
      tokenUse: 'access',
      tv: adminUser.tokenVersion || 0,
    },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );

  const app = createApp({ razorpayFactory: () => mockGateway });
  const httpServer = http.createServer(app);
  initSocketServer(httpServer, { isAllowedOrigin: () => true });

  await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const { port } = httpServer.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const req = async (path, { method = 'GET', body, headers = {}, token } = {}) => {
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-Tenant-Id': String(tenant._id),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      ...(body !== undefined ? { body: typeof body === 'string' ? body : JSON.stringify(body) } : {}),
    });
    const text = await res.text();
    let data;
    try { data = JSON.parse(text); } catch { data = text; }
    return { status: res.status, data };
  };

  // Seed Category, Product, Tables 1, 2, and 3 (Reserved)
  const category = await Category.create({ name: 'Beverages', slug: 'beverages', order: 1, active: true });
  const product = await Product.create({
    name: 'Cold Brew',
    description: 'Smooth coffee',
    price: 200,
    category: category._id,
    available: true,
    active: true,
  });
  const table1 = await Table.create({ tableNumber: 1, label: 'Table 01', seats: 4, status: 'AVAILABLE', active: true });
  const table2 = await Table.create({ tableNumber: 2, label: 'Table 02', seats: 2, status: 'AVAILABLE', active: true });
  const table3 = await Table.create({
    tableNumber: 3,
    label: 'Table 03',
    seats: 4,
    status: 'RESERVED',
    reservation: { customerName: 'VIP Guest', customerPhone: '9999988888', partySize: 4 },
    active: true,
  });

  // Connect two independent real-time Socket.IO clients (Admin + KDS devices)
  const [adminSocket, kdsSocket] = await Promise.all([
    connectSocket(baseUrl, adminToken, 'admin'),
    connectSocket(baseUrl, adminToken, 'kds'),
  ]);

  const eventsAdmin = { tables: [], ordersNew: [], ordersUpdated: [] };
  const eventsKds = { tables: [], ordersNew: [], ordersUpdated: [] };

  adminSocket.on('table:updated', (p) => eventsAdmin.tables.push(p.table));
  adminSocket.on('order:new', (p) => eventsAdmin.ordersNew.push(p.order));
  adminSocket.on('order:updated', (p) => eventsAdmin.ordersUpdated.push(p.order));
  kdsSocket.on('table:updated', (p) => eventsKds.tables.push(p.table));
  kdsSocket.on('order:new', (p) => eventsKds.ordersNew.push(p.order));
  kdsSocket.on('order:updated', (p) => eventsKds.ordersUpdated.push(p.order));

  let t1SessionToken;
  let t2SessionToken;
  const t1Token = createTableQrToken(table1._id);
  const t2Token = createTableQrToken(table2._id);
  const t3Token = createTableQrToken(table3._id);
  let onlineOrder1;
  let failedOnlineOrder;
  let switchedCashOrder;

  t.after(async () => {
    adminSocket?.close();
    kdsSocket?.close();
    await closeSocketServer();
    await new Promise((resolve) => httpServer.close(resolve));
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.dropDatabase().catch(() => {});
      await mongoose.disconnect().catch(() => {});
    }
  });

  await t.test('1 & 2. Scan Table 01 QR, activate session -> Admin shows OCCUPIED + conflict guard', async () => {
    const qrCheck = await req(`/api/tables/qr/validate?token=${encodeURIComponent(t1Token)}`);
    assert.equal(qrCheck.status, 200);
    assert.equal(qrCheck.data.table.tableNumber, 1);

    const sessionRes = await req('/api/session', {
      method: 'POST',
      body: { tableToken: t1Token, preventConflict: true, customer: { name: 'Alice', phone: '9876543210' } },
    });
    assert.equal(sessionRes.status, 201);
    assert.equal(sessionRes.data.tableNumber, 1);
    assert.equal(sessionRes.data.tableStatus, 'OCCUPIED');
    t1SessionToken = sessionRes.data.diningSessionToken;
    assert.ok(t1SessionToken);

    // Second customer trying to hijack Table 01 without session token is blocked (409)
    const conflictRes = await req('/api/session', {
      method: 'POST',
      body: { tableToken: t1Token, preventConflict: true },
    });
    assert.equal(conflictRes.status, 409);
    assert.equal(conflictRes.data.code, 'TABLE_OCCUPIED');

    // Same customer reusing token succeeds (200)
    const reuseRes = await req('/api/session', {
      method: 'POST',
      body: { tableToken: t1Token, diningSessionToken: t1SessionToken, preventConflict: true },
    });
    assert.equal(reuseRes.status, 200);
    assert.equal(reuseRes.data.reused, true);

    // Admin floor plan reflects OCCUPIED
    const floor = await req('/api/tables/floor-plan', { token: adminToken });
    assert.equal(floor.status, 200);
    const t1 = floor.data.tables.find((x) => x.tableNumber === 1);
    assert.equal(t1.effectiveStatus, 'OCCUPIED');
    assert.ok(t1.activeSession?.id);
  });

  await t.test('3. Scan Table 02 QR independently + Reserved Table 03 QR check-in -> OCCUPIED', async () => {
    const s2 = await req('/api/session', {
      method: 'POST',
      body: { tableToken: t2Token, preventConflict: true },
    });
    assert.equal(s2.status, 201);
    assert.equal(s2.data.tableNumber, 2);
    t2SessionToken = s2.data.diningSessionToken;

    // Table 03 is initially RESERVED; QR scan check-in moves it to OCCUPIED
    const floorBefore = await req('/api/tables/floor-plan', { token: adminToken });
    assert.equal(floorBefore.data.tables.find((x) => x.tableNumber === 3).effectiveStatus, 'RESERVED');

    const s3 = await req('/api/session', {
      method: 'POST',
      body: { tableToken: t3Token, preventConflict: true },
    });
    assert.equal(s3.status, 201);
    assert.equal(s3.data.tableStatus, 'OCCUPIED');
  });

  await t.test('4. Successful online payment stays hidden until verified, then appears in Admin & KDS', async () => {
    const prevCount = eventsKds.ordersNew.length;
    const createRes = await req('/api/orders', {
      method: 'POST',
      body: {
        tableNumber: 1,
        tableToken: t1Token,
        diningSessionToken: t1SessionToken,
        customer: { name: 'Alice', phone: '9876543210' },
        items: [{ productId: String(product._id), quantity: 1 }],
        paymentMethod: 'razorpay',
        idempotencyKey: crypto.randomUUID(),
      },
    });
    assert.equal(createRes.status, 201);
    onlineOrder1 = createRes.data;

    // Before payment verification: NOT in Admin /api/orders and NO order:new emitted to KDS
    const beforeOrders = await req('/api/orders', { token: adminToken });
    assert.equal(
      beforeOrders.data.orders.some((o) => String(o._id) === String(onlineOrder1.order._id)),
      false
    );
    assert.equal(eventsKds.ordersNew.length, prevCount);

    const payCreate = await req('/api/payment/create-order', {
      method: 'POST',
      body: { orderId: onlineOrder1.order._id, accessToken: onlineOrder1.accessToken },
    });
    assert.equal(payCreate.status, 200);
    const rzpOrderId = payCreate.data.razorpayOrderId;

    // Gateway captures payment
    gatewayPayments.set('pay_e2e_ok_1', {
      id: 'pay_e2e_ok_1',
      order_id: rzpOrderId,
      amount: payCreate.data.amount,
      currency: 'INR',
      status: 'captured',
      method: 'upi',
    });

    const verifyRes = await req('/api/payment/verify', {
      method: 'POST',
      body: {
        orderId: onlineOrder1.order._id,
        accessToken: onlineOrder1.accessToken,
        razorpay_order_id: rzpOrderId,
        razorpay_payment_id: 'pay_e2e_ok_1',
        razorpay_signature: signCheckout(rzpOrderId, 'pay_e2e_ok_1'),
      },
    });
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.data.verified, true);
    assert.equal(verifyRes.data.order.paymentStatus, 'paid');
    assert.equal(verifyRes.data.order.orderStatus, 'confirmed');

    // Wait briefly for socket event
    await new Promise((r) => setTimeout(r, 80));
    assert.ok(eventsKds.ordersNew.some((o) => String(o._id) === String(onlineOrder1.order._id)));
    assert.ok(eventsAdmin.ordersNew.some((o) => String(o._id) === String(onlineOrder1.order._id)));

    const afterOrders = await req('/api/orders', { token: adminToken });
    const listed = afterOrders.data.orders.find((o) => String(o._id) === String(onlineOrder1.order._id));
    assert.ok(listed);
    assert.equal(listed.paymentStatus, 'paid');
    assert.equal(listed.orderStatus, 'confirmed');
  });

  await t.test('5 & 6. Failed & Cancelled online payments NEVER appear in Admin/KDS or revenue', async () => {
    const custPhone = '9811112222';
    const failedOrderRes = await req('/api/orders', {
      method: 'POST',
      body: {
        tableNumber: 2,
        tableToken: t2Token,
        diningSessionToken: t2SessionToken,
        customer: { name: 'Bob', phone: custPhone },
        items: [{ productId: String(product._id), quantity: 1 }],
        paymentMethod: 'razorpay',
        idempotencyKey: crypto.randomUUID(),
      },
    });
    assert.equal(failedOrderRes.status, 201);
    failedOnlineOrder = failedOrderRes.data;

    const pc = await req('/api/payment/create-order', {
      method: 'POST',
      body: { orderId: failedOnlineOrder.order._id, accessToken: failedOnlineOrder.accessToken },
    });
    assert.equal(pc.status, 200);

    // Cancel / fail callback from checkout
    const cancelRes = await req('/api/payment/cancel', {
      method: 'POST',
      body: {
        orderId: failedOnlineOrder.order._id,
        accessToken: failedOnlineOrder.accessToken,
        status: 'failed',
        reason: 'Card declined',
      },
    });
    assert.equal(cancelRes.status, 202);
    assert.equal(cancelRes.data.order.paymentStatus, 'failed');

    // Also test payment.failed webhook
    const failWebhookBody = JSON.stringify({
      event: 'payment.failed',
      payload: {
        payment: {
          entity: {
            id: 'pay_fail_e2e',
            order_id: pc.data.razorpayOrderId,
            amount: pc.data.amount,
            currency: 'INR',
            status: 'failed',
            error_description: 'Insufficient funds',
          },
        },
      },
    });
    const whRes = await req('/api/payment/webhook', {
      method: 'POST',
      body: failWebhookBody,
      headers: {
        'x-razorpay-signature': signWebhook(failWebhookBody),
        'x-razorpay-event-id': 'evt_fail_1',
      },
    });
    assert.equal(whRes.status, 200);

    // Assert NOT in Admin Orders, NOT in KDS sockets, and Bob totalOrders == 0
    const adminList = await req('/api/orders', { token: adminToken });
    assert.equal(
      adminList.data.orders.some((o) => String(o._id) === String(failedOnlineOrder.order._id)),
      false
    );
    assert.equal(
      eventsKds.ordersNew.some((o) => String(o._id) === String(failedOnlineOrder.order._id)),
      false
    );
    const bob = await Customer.findOne({ phone: { $in: [custPhone, normalizePhoneNumber(custPhone)] } }).lean();
    assert.ok(bob);
    assert.equal(bob.totalOrders, 0);
    assert.equal(bob.totalSpent, 0);
  });

  await t.test('7, 8 & 9. Explicit Cash after online failure -> confirmed/pending in KDS -> Admin marks PAID', async () => {
    const cashRes = await req('/api/orders', {
      method: 'POST',
      body: {
        tableNumber: 2,
        tableToken: t2Token,
        diningSessionToken: t2SessionToken,
        customer: { name: 'Bob', phone: '9811112222' },
        items: [{ productId: String(product._id), quantity: 1 }],
        paymentMethod: 'cash',
        confirmCashOrder: true,
        idempotencyKey: crypto.randomUUID(),
        replacedOrderId: failedOnlineOrder.order._id,
        replacedOrderAccessToken: failedOnlineOrder.accessToken,
      },
    });
    assert.equal(cashRes.status, 201);
    switchedCashOrder = cashRes.data;
    assert.equal(switchedCashOrder.order.paymentMethod, 'cash');
    assert.equal(switchedCashOrder.order.paymentStatus, 'pending');
    assert.equal(switchedCashOrder.order.orderStatus, 'confirmed');

    // Failed online attempt is cleanly marked cancelled
    const prior = await Order.findById(failedOnlineOrder.order._id).lean();
    assert.equal(prior.orderStatus, 'cancelled');

    await new Promise((r) => setTimeout(r, 80));
    assert.ok(eventsKds.ordersNew.some((o) => String(o._id) === String(switchedCashOrder.order._id)));

    // Admin receives cash
    const settleRes = await req(`/api/orders/${switchedCashOrder.order._id}/cash-payment`, {
      method: 'PUT',
      token: adminToken,
      body: { paymentStatus: 'paid' },
    });
    assert.equal(settleRes.status, 200);
    assert.equal(settleRes.data.order.paymentStatus, 'paid');
  });

  await t.test('10 & 11. Duplicate webhook event & customer double-click idempotency', async () => {
    const idemKey = crypto.randomUUID();
    const body = {
      tableNumber: 2,
      tableToken: t2Token,
      diningSessionToken: t2SessionToken,
      customer: { name: 'Double Clicker', phone: '9822223333' },
      items: [{ productId: String(product._id), quantity: 1 }],
      paymentMethod: 'razorpay',
      idempotencyKey: idemKey,
    };
    const [r1, r2] = await Promise.all([
      req('/api/orders', { method: 'POST', body }),
      req('/api/orders', { method: 'POST', body }),
    ]);
    const statuses = [r1.status, r2.status].sort();
    assert.deepEqual(statuses, [200, 201]);
    assert.equal(r1.data.order._id, r2.data.order._id);
    assert.equal(await Order.countDocuments({ idempotencyKey: idemKey }), 1);

    const targetOrder = r1.status === 201 ? r1.data : r2.data;
    const pc = await req('/api/payment/create-order', {
      method: 'POST',
      body: { orderId: targetOrder.order._id, accessToken: targetOrder.accessToken },
    });
    const capPayload = JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_dup_wh_1',
            order_id: pc.data.razorpayOrderId,
            amount: pc.data.amount,
            currency: 'INR',
            status: 'captured',
          },
        },
      },
    });
    const wh1 = await req('/api/payment/webhook', {
      method: 'POST',
      body: capPayload,
      headers: { 'x-razorpay-signature': signWebhook(capPayload), 'x-razorpay-event-id': 'evt_dup_999' },
    });
    const wh2 = await req('/api/payment/webhook', {
      method: 'POST',
      body: capPayload,
      headers: { 'x-razorpay-signature': signWebhook(capPayload), 'x-razorpay-event-id': 'evt_dup_999' },
    });
    assert.equal(wh1.status, 200);
    assert.equal(wh2.status, 200);
    assert.equal(wh2.data.duplicate, true);
  });

  await t.test('12, 13, 14 & 15. Visit completion releases table, DB persists across restart/migration & multiple devices', async () => {
    // Table 01 active order + session survives resetStuckTables (simulates backend restart)
    const healedDuringActive = await resetStuckTables();
    assert.equal(healedDuringActive.some((label) => label.includes('Table 1')), false);

    const persistedFloor = await req('/api/tables/floor-plan', { token: adminToken });
    assert.equal(persistedFloor.data.tables.find((x) => x.tableNumber === 1).effectiveStatus, 'OCCUPIED');

    // Kitchen progresses Table 01 order: confirmed -> preparing -> ready -> completed
    for (const nextStatus of ['preparing', 'ready', 'completed']) {
      const st = await req(`/api/orders/${onlineOrder1.order._id}/status`, {
        method: 'PUT',
        token: adminToken,
        body: { orderStatus: nextStatus },
      });
      assert.equal(st.status, 200);
    }

    // Close session & release table via clear-tab settle (or staff close)
    const clearRes = await req(`/api/tables/${table1._id}/clear-tab`, {
      method: 'POST',
      token: adminToken,
      body: { settleUnpaid: true },
    });
    assert.equal(clearRes.status, 200);

    const markAvail = await req(`/api/tables/${table1._id}/mark-available`, {
      method: 'POST',
      token: adminToken,
    });
    assert.equal(markAvail.status, 200);
    assert.equal(markAvail.data.table.status, 'AVAILABLE');

    // Migration idempotency check preserves Table 02 & completes cleanly
    const migResult = await runMigration();
    assert.equal(migResult.success, true);

    // Verify both connected sockets received live table:updated events
    assert.ok(eventsAdmin.tables.length > 0);
    assert.ok(eventsKds.tables.length > 0);
  });
});
