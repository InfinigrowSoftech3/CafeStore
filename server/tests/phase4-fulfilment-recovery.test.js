import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { createApp } from '../index.js';
import Tenant from '../models/Tenant.js';
import User from '../models/User.js';
import Branch from '../models/Branch.js';
import Table from '../models/Table.js';
import Category from '../models/Category.js';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import Payment from '../models/Payment.js';
import PaymentLedger from '../models/PaymentLedger.js';
import InventoryCategory from '../models/InventoryCategory.js';
import InventoryItem from '../models/InventoryItem.js';
import InventoryTransaction from '../models/InventoryTransaction.js';
import MenuInventoryMapping from '../models/MenuInventoryMapping.js';
import FulfilmentAlert from '../models/FulfilmentAlert.js';
import AuditEvent from '../models/AuditEvent.js';
import { createTableQrToken } from '../utils/tableQr.js';
import { runWithSystemTenantAccess, runWithTenant } from '../utils/tenantContext.js';
import { closeAllLiveStreams } from '../services/liveUpdates.js';

describe('PHASE 4: Concurrent POS Contention, Fulfilment Recovery, Idempotent Webhooks & Safe Refund', () => {
  let server;
  let baseUrl;
  let tenant;
  let ownerToken;
  let cashierToken;
  let table;
  let tableToken;
  let product;
  let invItem;
  const webhookSecret = 'whsec_phase4_fulfilment_test_secret';

  before(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'phase4-fulfilment-jwt-secret-min-32-chars!!';
    process.env.TABLE_QR_SECRET = process.env.TABLE_QR_SECRET || 'phase4-fulfilment-qr-secret-min-32-chars!!';
    process.env.TENANT_CREDENTIALS_ENCRYPTION_KEY = process.env.TENANT_CREDENTIALS_ENCRYPTION_KEY || Buffer.alloc(32, 9).toString('base64');
    process.env.RAZORPAY_KEY_ID = 'rzp_test_phase4_key';
    process.env.RAZORPAY_KEY_SECRET = 'phase4_razorpay_secret_key';
    process.env.RAZORPAY_WEBHOOK_SECRET = webhookSecret;
    process.env.ALLOW_TEST_PAYMENTS = 'true';

    if (!process.env.MONGO_URI) {
      process.env.MONGO_URI = `mongodb://127.0.0.1:27017/cafestore_p4_fulfil_${Date.now()}`;
    }
    await connectDB();
    await Promise.all([
      Order.syncIndexes(),
      Payment.syncIndexes(),
      InventoryTransaction.syncIndexes(),
      FulfilmentAlert.syncIndexes(),
    ]);

    let seq = 0;
    const fakeGateway = {
      orders: { create: async ({ amount, currency }) => ({ id: `ord_p4test_${++seq}`, amount, currency }) },
      payments: {
        fetch: async (id) => ({ id, status: 'captured' }),
        refund: async (paymentId, opts) => ({ id: `rfnd_${++seq}`, payment_id: paymentId, amount: opts.amount, status: 'processed' }),
      },
    };

    await runWithSystemTenantAccess(async () => {
      tenant = await Tenant.create({
        name: 'Fulfilment Test Cafe',
        slug: `fulfil-cafe-${Date.now()}`,
        status: 'active',
        plan: 'pro',
        settings: { taxRate: 5 },
      });
      await Branch.create({ tenantId: tenant._id, name: 'Main Branch', code: 'MAIN', isMain: true, active: true });
      await User.create({ tenantId: tenant._id, name: 'Owner', email: 'owner@fulfil.test', password: 'Password!123', role: 'owner' });
      await User.create({ tenantId: tenant._id, name: 'Cashier', email: 'cashier@fulfil.test', password: 'Password!123', role: 'cashier' });
      table = await Table.create({ tenantId: tenant._id, tableNumber: 1, seats: 4, active: true });
      const cat = await Category.create({ tenantId: tenant._id, name: 'Coffee' });
      product = await Product.create({ tenantId: tenant._id, name: 'Latte', price: 200, category: cat._id, available: true });
      const invCat = await InventoryCategory.create({ tenantId: tenant._id, name: 'Milk & Beans' });
      invItem = await InventoryItem.create({
        tenantId: tenant._id,
        name: 'Specialty Milk Pack',
        category: invCat._id,
        unit: 'pack',
        currentQuantity: 5,
        costPerUnit: 30,
        active: true,
      });
      await MenuInventoryMapping.create({
        tenantId: tenant._id,
        product: product._id,
        inventoryItem: invItem._id,
        quantityRequired: 1,
        active: true,
      });
    });

    tableToken = createTableQrToken(table._id, tenant._id);
    const app = createApp({ razorpayFactory: () => fakeGateway });
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;

    const ownerLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'owner@fulfil.test', password: 'Password!123' }),
    });
    ownerToken = (await ownerLogin.json()).token;

    const cashierLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'cashier@fulfil.test', password: 'Password!123' }),
    });
    cashierToken = (await cashierLogin.json()).token;
  });

  after(async () => {
    closeAllLiveStreams();
    if (server) {
      server.closeIdleConnections?.();
      await new Promise((resolve) => server.close(resolve));
    }
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase().catch(() => {});
      await mongoose.disconnect();
    }
  });

  it('1. 12 concurrent POS requests with stock=5: exactly 5 succeed 201, 7 reject 409 INVENTORY_INSUFFICIENT, zero negative stock or unfulfilled completed orders', async () => {
    const requests = Array.from({ length: 12 }, (_, idx) =>
      fetch(`${baseUrl}/api/pos/orders`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cashierToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          orderType: 'counter',
          paymentMethod: 'cash',
          items: [{ productId: String(product._id), quantity: 1 }],
          idempotencyKey: `pos-race-${idx}-${Date.now()}`,
        }),
      }).then(async (res) => ({ status: res.status, body: await res.json() }))
    );

    const results = await Promise.all(requests);
    const ok201 = results.filter((r) => r.status === 201);
    const rejected409 = results.filter((r) => r.status === 409);

    assert.equal(ok201.length, 5, `Expected 5 succeeded orders, got ${ok201.length} (statuses: ${results.map((r) => r.status)})`);
    assert.equal(rejected409.length, 7, `Expected 7 rejected 409 orders, got ${rejected409.length}`);

    for (const r of ok201) {
      assert.equal(r.body.order.orderStatus, 'completed');
      assert.equal(r.body.order.fulfilmentStatus, 'fulfilled');
      assert.equal(r.body.order.paymentStatus, 'paid');
      assert.equal(r.body.order.inventoryProcessed, true);
    }
    for (const r of rejected409) {
      assert.equal(r.body.code, 'INVENTORY_INSUFFICIENT');
    }

    await runWithTenant(tenant._id, async () => {
      const updatedInv = await InventoryItem.findById(invItem._id).lean();
      assert.equal(updatedInv.currentQuantity, 0);
      assert.ok(updatedInv.currentQuantity >= 0);

      const consumptionCount = await InventoryTransaction.countDocuments({
        inventoryItem: invItem._id,
        type: 'order_consumption',
      });
      assert.equal(consumptionCount, 5);

      const unfulfilledCompleted = await Order.countDocuments({
        orderStatus: 'completed',
        fulfilmentStatus: { $ne: 'fulfilled' },
      });
      assert.equal(unfulfilledCompleted, 0);

      const capturedPayments = await Payment.countDocuments({ status: 'captured' });
      assert.equal(capturedPayments, 5);
    });
  });

  it('2. Captured Razorpay webhook with insufficient stock -> pending + fulfilmentStatus=failed + FulfilmentAlert + SSE + idempotent webhook retry + retry recovery', async () => {
    // Restock 1 temporarily so customer can place order cleanly before stock runs out
    await runWithTenant(tenant._id, async () => {
      await InventoryItem.updateOne({ _id: invItem._id }, { $set: { currentQuantity: 1 } });
      await Product.updateOne({ _id: product._id }, { $set: { available: true } });
    });

    const ordRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Tenant-Slug': tenant.slug },
      body: JSON.stringify({
        tableNumber: 1,
        tableToken,
        idempotencyKey: `rzp-race-ord-${Date.now()}`,
        customer: { name: 'Webhook Guest', phone: '9876543210' },
        items: [{ productId: String(product._id), quantity: 1 }],
        paymentMethod: 'razorpay',
      }),
    });
    assert.equal(ordRes.status, 201);
    const { order, accessToken } = await ordRes.json();

    const payCreateRes = await fetch(`${baseUrl}/api/payment/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Tenant-Slug': tenant.slug },
      body: JSON.stringify({ orderId: order._id, accessToken }),
    });
    assert.equal(payCreateRes.status, 200);
    const { razorpayOrderId } = await payCreateRes.json();

    // Open admin SSE listener BEFORE stockout webhook arrives
    const sseAbort = new AbortController();
    const sseEvents = [];
    const ssePromise = fetch(`${baseUrl}/api/orders/events/admin`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
      signal: sseAbort.signal,
    }).then(async (res) => {
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          const frames = buf.split('\n\n');
          buf = frames.pop() || '';
          for (const f of frames) {
            sseEvents.push(f);
          }
        }
      } catch {
        // aborted
      }
    });
    await new Promise((r) => setTimeout(r, 80));

    // Deplete stock before Razorpay captures webhook
    await runWithTenant(tenant._id, async () => {
      await InventoryItem.updateOne({ _id: invItem._id }, { $set: { currentQuantity: 0 } });
    });

    const webhookBody = JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: `pay_wh_${Date.now()}`,
            order_id: razorpayOrderId,
            amount: Math.round(order.total * 100),
            currency: 'INR',
            status: 'captured',
            method: 'upi',
          },
        },
      },
    });
    const sig = crypto.createHmac('sha256', webhookSecret).update(webhookBody).digest('hex');

    const wh1 = await fetch(`${baseUrl}/api/payment/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': sig,
        'x-razorpay-event-id': `evt_1_${Date.now()}`,
      },
      body: webhookBody,
    });
    assert.equal(wh1.status, 200);

    // Webhook retry idempotency
    const wh2 = await fetch(`${baseUrl}/api/payment/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': sig,
        'x-razorpay-event-id': `evt_2_${Date.now()}`,
      },
      body: webhookBody,
    });
    assert.equal(wh2.status, 200);
    const wh2Json = await wh2.json();
    assert.equal(wh2Json.duplicate, true);

    await new Promise((r) => setTimeout(r, 80));
    sseAbort.abort();
    await ssePromise;

    // Verify SSE received fulfilment-alert
    assert.ok(
      sseEvents.some((frame) => frame.includes('event: fulfilment-alert')),
      `Expected fulfilment-alert SSE event, got: ${sseEvents.join(' | ')}`
    );

    // Check order & alert state: paymentStatus=paid, orderStatus=pending (NEVER completed!), fulfilmentStatus=failed
    await runWithTenant(tenant._id, async () => {
      const storedOrder = await Order.findById(order._id).lean();
      assert.equal(storedOrder.paymentStatus, 'paid');
      assert.equal(storedOrder.orderStatus, 'pending');
      assert.equal(storedOrder.fulfilmentStatus, 'failed');
      assert.equal(storedOrder.inventoryProcessed, false);

      const alerts = await FulfilmentAlert.find({ orderId: order._id, status: 'open' }).lean();
      assert.equal(alerts.length, 1);

      const captureLedgers = await PaymentLedger.countDocuments({
        orderId: order._id,
        eventType: 'payment_captured',
      });
      assert.equal(captureLedgers, 1);

      const failAudit = await AuditEvent.findOne({ targetId: String(order._id), action: 'order.fulfilment_failed' }).lean();
      assert.ok(failAudit);
    });

    // Retry while out of stock fails safely 409
    const earlyRetry = await fetch(`${baseUrl}/api/orders/${order._id}/retry-fulfilment`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    assert.equal(earlyRetry.status, 409);

    // Admin restocks -> retries fulfilment -> succeeds and resolves alert
    await runWithTenant(tenant._id, async () => {
      await InventoryItem.updateOne({ _id: invItem._id }, { $set: { currentQuantity: 4 } });
      await Product.updateOne({ _id: product._id }, { $set: { available: true } });
    });

    const okRetry = await fetch(`${baseUrl}/api/orders/${order._id}/retry-fulfilment`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    assert.equal(okRetry.status, 200);
    const okRetryJson = await okRetry.json();
    assert.equal(okRetryJson.order.fulfilmentStatus, 'fulfilled');
    assert.equal(okRetryJson.order.orderStatus, 'confirmed');
    assert.equal(okRetryJson.order.inventoryProcessed, true);

    // 2nd retry must be idempotent without double deduction
    const dupRetry = await fetch(`${baseUrl}/api/orders/${order._id}/retry-fulfilment`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    assert.equal(dupRetry.status, 200);
    assert.equal((await dupRetry.json()).alreadyProcessed, true);

    await runWithTenant(tenant._id, async () => {
      const invAfter = await InventoryItem.findById(invItem._id).lean();
      assert.equal(invAfter.currentQuantity, 3);
      const openAlerts = await FulfilmentAlert.countDocuments({ orderId: order._id, status: 'open' });
      assert.equal(openAlerts, 0);
      const resolvedAlert = await FulfilmentAlert.findOne({ orderId: order._id, status: 'resolved' }).lean();
      assert.equal(resolvedAlert.resolvedAction, 'retried_fulfilled');
    });
  });

  it('3. Paid unfulfilled order refund workflow cancels order safely without negative/inflated inventory and resolves alert', async () => {
    await runWithTenant(tenant._id, async () => {
      await InventoryItem.updateOne({ _id: invItem._id }, { $set: { currentQuantity: 1 } });
      await Product.updateOne({ _id: product._id }, { $set: { available: true } });
    });

    // Create unpaid customer dine-in order while stock=1
    const createRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Tenant-Slug': tenant.slug },
      body: JSON.stringify({
        tableNumber: 1,
        tableToken,
        idempotencyKey: `unpaid-refund-${Date.now()}`,
        customer: { name: 'Counter Pay Guest', phone: '9876543211' },
        items: [{ productId: String(product._id), quantity: 1 }],
        paymentMethod: 'cash',
      }),
    });
    assert.equal(createRes.status, 201);
    const unpaidOrder = (await createRes.json()).order;
    assert.equal(unpaidOrder.paymentStatus, 'pending');

    // Stock drops to 0 before customer pays at counter
    await runWithTenant(tenant._id, async () => {
      await InventoryItem.updateOne({ _id: invItem._id }, { $set: { currentQuantity: 0 } });
    });

    // Cashier settles order via /pay while stock is 0 -> paid but pending & fulfilmentStatus=failed!
    const payRes = await fetch(`${baseUrl}/api/pos/orders/${unpaidOrder._id}/pay`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${cashierToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentMethod: 'cash', tenderedAmount: unpaidOrder.total }),
    });
    assert.equal(payRes.status, 200);
    const payJson = await payRes.json();
    assert.equal(payJson.order.paymentStatus, 'paid');
    assert.equal(payJson.order.fulfilmentStatus, 'failed');
    assert.equal(payJson.order.orderStatus, 'pending');

    // Verify alert shows up in GET /api/orders/fulfilment-alerts
    const alertsRes = await fetch(`${baseUrl}/api/orders/fulfilment-alerts?status=open`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    assert.equal(alertsRes.status, 200);
    const alertsJson = await alertsRes.json();
    assert.ok(alertsJson.alerts.some((a) => String(a.orderId) === String(unpaidOrder._id)));

    // Owner refunds unfulfilled order
    const refundRes = await fetch(`${baseUrl}/api/orders/${unpaidOrder._id}/refund`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ownerToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmCashRefund: true }),
    });
    assert.equal(refundRes.status, 200);
    const refundJson = await refundRes.json();
    assert.equal(refundJson.order.paymentStatus, 'refunded');
    assert.equal(refundJson.order.fulfilmentStatus, 'cancelled');
    assert.equal(refundJson.order.orderStatus, 'cancelled');
    assert.equal(refundJson.order.inventoryProcessed, false);

    await runWithTenant(tenant._id, async () => {
      const invFinal = await InventoryItem.findById(invItem._id).lean();
      assert.equal(invFinal.currentQuantity, 0, 'Unfulfilled refund must NEVER restore undeducted stock');
      const alertFinal = await FulfilmentAlert.findOne({ orderId: unpaidOrder._id }).lean();
      assert.equal(alertFinal.status, 'resolved');
      assert.equal(alertFinal.resolvedAction, 'refunded');
      const refundLedger = await PaymentLedger.findOne({ orderId: unpaidOrder._id, eventType: 'refund_processed' }).lean();
      assert.ok(refundLedger);
    });
  });
});
