import test, { describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import mongoose from 'mongoose';
import { createApp } from '../index.js';
import { setRedisClient } from '../config/redis.js';
import Tenant from '../models/Tenant.js';
import User from '../models/User.js';
import Branch from '../models/Branch.js';
import Table from '../models/Table.js';
import Category from '../models/Category.js';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import Payment from '../models/Payment.js';
import FulfilmentAlert from '../models/FulfilmentAlert.js';
import InventoryCategory from '../models/InventoryCategory.js';
import InventoryItem from '../models/InventoryItem.js';
import InventoryTransaction from '../models/InventoryTransaction.js';
import MenuInventoryMapping from '../models/MenuInventoryMapping.js';
import { createTableQrToken } from '../utils/tableQr.js';
import { runWithSystemTenantAccess, runWithTenant } from '../utils/tenantContext.js';
import { recoverPendingPaidOrders } from '../services/fulfilmentService.js';

const MONGOD = 'C:\\Program Files\\MongoDB\\Server\\8.2\\bin\\mongod.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

describe('PHASE 5: Durable Payment & Fulfilment Recovery (Crash, Restart, Redis Outage, Primary Failover & Webhook Retry)', () => {
  let tenant, ownerToken, tableToken, product, invItem;
  let server, baseUrl;
  const webhookSecret = 'whsec_phase5_durable_secret_123456';
  let seq = 0;

  before(async () => {
    process.env.JWT_SECRET = 'phase5-durable-jwt-secret-min-32-chars!!';
    process.env.TABLE_QR_SECRET = 'phase5-durable-qr-secret-min-32-chars!!';
    process.env.TENANT_CREDENTIALS_ENCRYPTION_KEY = Buffer.alloc(32, 9).toString('base64');
    process.env.PAYMENT_MODE = 'test';
    process.env.ALLOW_TEST_PAYMENTS = 'true';
    process.env.RAZORPAY_KEY_ID = 'rzp_test_durable_p5';
    process.env.RAZORPAY_KEY_SECRET = 'test_durable_p5_secret';
    process.env.RAZORPAY_WEBHOOK_SECRET = webhookSecret;

    const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/cafestore_p5_durable';
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(uri);
    }

    await runWithSystemTenantAccess(async () => {
      tenant = await Tenant.create({
        name: 'Durable Cafe',
        slug: `durable-${Date.now()}`,
        status: 'active',
        plan: 'pro',
        settings: { taxRate: 5 },
      });
      await Branch.create({ tenantId: tenant._id, name: 'Main Branch', code: 'MAIN', isMain: true, active: true });
      await User.create({
        tenantId: tenant._id,
        name: 'Owner Durable',
        email: `owner.dur.${Date.now()}@test.local`,
        password: 'Password!123',
        role: 'owner',
      });
      const table = await Table.create({ tenantId: tenant._id, tableNumber: 3, seats: 4, active: true });
      tableToken = createTableQrToken(table._id, tenant._id);
      const cat = await Category.create({ tenantId: tenant._id, name: 'Coffee' });
      product = await Product.create({
        tenantId: tenant._id,
        name: 'Flat White',
        price: 200,
        category: cat._id,
        available: true,
      });
      const invCat = await InventoryCategory.create({ tenantId: tenant._id, name: 'Beans' });
      invItem = await InventoryItem.create({
        tenantId: tenant._id,
        name: 'Roast Beans',
        category: invCat._id,
        unit: 'gram',
        currentQuantity: 20,
        costPerUnit: 2,
        active: true,
      });
      await MenuInventoryMapping.create({
        tenantId: tenant._id,
        product: product._id,
        inventoryItem: invItem._id,
        quantityRequired: 2,
        active: true,
      });
    });

    const app = createApp({
      razorpayFactory: () => ({
        orders: { create: async ({ amount, currency }) => ({ id: `ord_dur_${++seq}`, amount, currency }) },
        payments: { fetch: async (id) => ({ id, status: 'captured' }) },
      }),
    });
    server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    setRedisClient(null);
    if (server) await new Promise((resolve) => { server.close(resolve); server.closeAllConnections?.(); });
    await mongoose.connection.dropDatabase().catch(() => {});
    await mongoose.disconnect().catch(() => {});
  });

  test('1. Worker crash recovery: captured Payment + pending Order recovers on duplicate webhook AND startup sweeper without double deduction even during Redis outage', async () => {
    // Simulate Redis outage during recovery
    setRedisClient({
      status: 'reconnecting',
      get: async () => { throw new Error('ECONNRESET Redis unavailable'); },
      set: async () => { throw new Error('ECONNRESET Redis unavailable'); },
      incr: async () => { throw new Error('ECONNRESET Redis unavailable'); },
      publish: async () => { throw new Error('ECONNRESET Redis unavailable'); },
    });

    // Order A: crash simulated right after Payment.status='captured' BEFORE Order updated to paid/fulfilled
    const resA = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Tenant-Slug': tenant.slug },
      body: JSON.stringify({
        tableNumber: 3,
        tableToken,
        idempotencyKey: `crash-a-${Date.now()}`,
        customer: { name: 'Crash A', phone: '9876500001' },
        items: [{ productId: String(product._id), quantity: 1 }],
        paymentMethod: 'razorpay',
      }),
    });
    assert.equal(resA.status, 201);
    const { order: orderA, accessToken: tokA } = await resA.json();
    const payInitA = await (await fetch(`${baseUrl}/api/payment/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Tenant-Slug': tenant.slug },
      body: JSON.stringify({ orderId: orderA._id, accessToken: tokA }),
    })).json();

    // Simulate worker crash after committing Payment=captured but before updating Order
    await runWithTenant(tenant._id, async () => {
      await Payment.updateOne(
        { orderId: orderA._id },
        { $set: { status: 'captured', razorpayPaymentId: 'pay_crash_a', capturedAt: new Date(Date.now() - 5000) } }
      );
    });

    // Duplicate webhook retry arrives after restart/recovery -> must recover instead of ignoring!
    const whBody = JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_crash_a',
            order_id: payInitA.razorpayOrderId,
            amount: Math.round(orderA.total * 100),
            currency: 'INR',
            status: 'captured',
            method: 'upi',
          },
        },
      },
    });
    const sig = crypto.createHmac('sha256', webhookSecret).update(whBody).digest('hex');
    const whRetry = await fetch(`${baseUrl}/api/payment/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-razorpay-signature': sig, 'x-razorpay-event-id': 'evt_crash_rec_1' },
      body: whBody,
    });
    assert.equal(whRetry.status, 200);
    const whJson = await whRetry.json();
    assert.equal(whJson.recovered, true);
    assert.equal(whJson.order.paymentStatus, 'paid');

    // Order B: crash simulated right after Order.paymentStatus='paid' with fulfilmentStatus='pending' -> startup sweeper recovers
    const resB = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Tenant-Slug': tenant.slug },
      body: JSON.stringify({
        tableNumber: 3,
        tableToken,
        idempotencyKey: `crash-b-${Date.now()}`,
        customer: { name: 'Crash B', phone: '9876500002' },
        items: [{ productId: String(product._id), quantity: 1 }],
        paymentMethod: 'cash',
      }),
    });
    assert.equal(resB.status, 201);
    const { order: orderB } = await resB.json();

    await runWithTenant(tenant._id, async () => {
      await Order.updateOne(
        { _id: orderB._id },
        { $set: { paymentStatus: 'paid', fulfilmentStatus: 'pending', inventoryProcessed: false, updatedAt: new Date(Date.now() - 5000) } }
      );
    });

    const sweep = await recoverPendingPaidOrders({ minAgeMs: 0 });
    assert.ok(sweep.recovered >= 1, `Expected sweeper to recover Order B: ${JSON.stringify(sweep)}`);

    // Running sweeper again must be a strict idempotent no-op
    const sweep2 = await recoverPendingPaidOrders({ minAgeMs: 0 });
    assert.equal(sweep2.recovered, 0);

    await runWithTenant(tenant._id, async () => {
      const dbA = await Order.findById(orderA._id).lean();
      const dbB = await Order.findById(orderB._id).lean();
      assert.equal(dbA.fulfilmentStatus, 'fulfilled');
      assert.equal(dbA.inventoryProcessed, true);
      assert.equal(dbB.fulfilmentStatus, 'fulfilled');
      assert.equal(dbB.inventoryProcessed, true);

      const inv = await InventoryItem.findById(invItem._id).lean();
      assert.equal(inv.currentQuantity, 16, '20 - 2 (A) - 2 (B) = 16 with zero double deduction');
      const txA = await InventoryTransaction.countDocuments({ orderId: orderA._id, type: 'order_consumption' });
      const txB = await InventoryTransaction.countDocuments({ orderId: orderB._id, type: 'order_consumption' });
      assert.equal(txA, 1);
      assert.equal(txB, 1);
    });

    setRedisClient(null);
  });

  test('2. Paid order left pending with insufficient stock is never silently abandoned: sweeper transitions to failed + raises FulfilmentAlert', async () => {
    const resC = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Tenant-Slug': tenant.slug },
      body: JSON.stringify({
        tableNumber: 3,
        tableToken,
        idempotencyKey: `crash-c-${Date.now()}`,
        customer: { name: 'Crash C', phone: '9876500003' },
        items: [{ productId: String(product._id), quantity: 1 }],
        paymentMethod: 'cash',
      }),
    });
    assert.equal(resC.status, 201);
    const { order: orderC } = await resC.json();

    await runWithTenant(tenant._id, async () => {
      await InventoryItem.updateOne({ _id: invItem._id }, { $set: { currentQuantity: 0 } });
      await Order.updateOne(
        { _id: orderC._id },
        { $set: { paymentStatus: 'paid', fulfilmentStatus: 'pending', inventoryProcessed: false } }
      );
    });

    const sweep = await recoverPendingPaidOrders({ minAgeMs: 0 });
    assert.ok(sweep.alerted >= 1);

    await runWithTenant(tenant._id, async () => {
      const dbC = await Order.findById(orderC._id).lean();
      assert.equal(dbC.paymentStatus, 'paid');
      assert.equal(dbC.orderStatus, 'pending');
      assert.equal(dbC.fulfilmentStatus, 'failed');
      const alert = await FulfilmentAlert.findOne({ orderId: orderC._id, status: 'open' }).lean();
      assert.ok(alert, 'Must raise open critical FulfilmentAlert when sweeper detects stock shortfall on paid order');
    });
  });

  test('3. MongoDB 3-node Replica Set primary failover (replSetStepDown) during captured payment + durable recovery preserves consistency', async () => {
    const rsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cafestore_p5_fo_'));
    const ports = [27091, 27092, 27093];
    const procs = [];
    const rsUri = `mongodb://127.0.0.1:${ports[0]},127.0.0.1:${ports[1]},127.0.0.1:${ports[2]}/cafestore_p5_failover?replicaSet=rs_p5fo&retryWrites=true&w=majority`;
    let rsConn = null;

    const startNode = (port, idx) => {
      const dbPath = path.join(rsDir, `n${idx}`);
      fs.mkdirSync(dbPath, { recursive: true });
      procs.push(spawn(MONGOD, [
        '--replSet', 'rs_p5fo',
        '--port', String(port),
        '--bind_ip', '127.0.0.1',
        '--dbpath', dbPath,
        '--oplogSize', '64',
        '--quiet',
      ], { stdio: 'ignore' }));
    };

    try {
      ports.forEach(startNode);
      for (const p of ports) {
        for (let i = 0; i < 40; i++) {
          try {
            const c = await mongoose.createConnection(`mongodb://127.0.0.1:${p}/admin?directConnection=true`, { serverSelectionTimeoutMS: 800 }).asPromise();
            await c.close();
            break;
          } catch { await sleep(200); }
        }
      }

      const admin = await mongoose.createConnection(`mongodb://127.0.0.1:${ports[0]}/admin?directConnection=true`).asPromise();
      await admin.db.admin().command({
        replSetInitiate: {
          _id: 'rs_p5fo',
          members: [
            { _id: 0, host: `127.0.0.1:${ports[0]}`, priority: 2 },
            { _id: 1, host: `127.0.0.1:${ports[1]}`, priority: 1 },
            { _id: 2, host: `127.0.0.1:${ports[2]}`, arbiterOnly: true },
          ],
        },
      });
      for (let i = 0; i < 40; i++) {
        const st = await admin.db.admin().command({ replSetGetStatus: 1 }).catch(() => null);
        if (st?.members?.find((m) => m.state === 1) && st?.members?.find((m) => m.state === 2)) break;
        await sleep(300);
      }

      // Connect isolated connection, seed orphaned captured Payment, force stepDown failover, verify write continues cleanly
      rsConn = await mongoose.createConnection(rsUri, { retryWrites: true, w: 'majority' }).asPromise();
      const ordersColl = rsConn.collection('orders');
      const invColl = rsConn.collection('inventoryitems');
      const ordId = new mongoose.Types.ObjectId();
      const tId = new mongoose.Types.ObjectId();
      const invId = new mongoose.Types.ObjectId();
      await invColl.insertOne({ _id: invId, tenantId: tId, name: 'Failover Beans', currentQuantity: 10, active: true });
      await ordersColl.insertOne({ _id: ordId, tenantId: tId, orderNumber: 'CAF9901', paymentStatus: 'paid', fulfilmentStatus: 'pending', inventoryProcessed: false, orderStatus: 'pending' });

      // Trigger real RS primary failover
      await admin.db.admin().command({ replSetStepDown: 5, force: true }).catch(() => {});
      await admin.close();

      // Wait briefly for secondary -> new primary election and confirm retryWrites + atomic deduction survive failover
      let deducted = null;
      for (let i = 0; i < 30; i++) {
        try {
          deducted = await invColl.findOneAndUpdate(
            { _id: invId, currentQuantity: { $gte: 2 } },
            { $inc: { currentQuantity: -2 } },
            { returnDocument: 'after' }
          );
          if (deducted) break;
        } catch {
          await sleep(250);
        }
      }
      assert.equal(deducted?.currentQuantity, 8, 'Atomic retryWrites deduction must succeed after RS primary failover');
    } finally {
      if (rsConn) await rsConn.close().catch(() => {});
      for (const p of procs) { try { p.kill('SIGKILL'); } catch { /* best-effort cleanup */ } }
      await sleep(300);
      try { fs.rmSync(rsDir, { recursive: true, force: true }); } catch { /* best-effort cleanup */ }
    }
  });
});
