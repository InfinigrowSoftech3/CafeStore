import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { io as ioClient } from 'socket.io-client';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = process.env.MONGO_TEST_URI || `mongodb://127.0.0.1:27017/cafe_pos_kds_rt_${process.pid}`;
process.env.JWT_SECRET ||= 'integration-test-jwt-secret-with-more-than-32-bytes-pos-kds-rt';
process.env.TABLE_QR_SECRET ||= 'integration-test-table-qr-secret-with-32-bytes';

const { createApp } = await import('../index.js');
const { initSocketServer, closeSocketServer } = await import('../services/socketServer.js');
import Tenant from '../models/Tenant.js';
import User from '../models/User.js';
import Branch from '../models/Branch.js';
import Category from '../models/Category.js';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import { runWithTenant } from '../utils/tenantContext.js';

const waitForSocketEvent = (socket, eventName, predicate = () => true, timeoutMs = 4000) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(eventName, handler);
      reject(new Error(`Timed out waiting for socket event "${eventName}"`));
    }, timeoutMs);

    const handler = (payload) => {
      try {
        if (predicate(payload)) {
          clearTimeout(timer);
          socket.off(eventName, handler);
          resolve(payload);
        }
      } catch (err) {
        clearTimeout(timer);
        socket.off(eventName, handler);
        reject(err);
      }
    };

    socket.on(eventName, handler);
  });

const connectSocket = (baseUrl, auth) =>
  new Promise((resolve, reject) => {
    const socket = ioClient(baseUrl, {
      auth,
      transports: ['websocket', 'polling'],
      reconnection: false,
      forceNew: true,
    });
    const timer = setTimeout(() => {
      socket.close();
      reject(new Error('Socket connect timeout'));
    }, 4000);
    socket.on('socket:ready', (meta) => {
      clearTimeout(timer);
      resolve({ socket, meta });
    });
    socket.on('connect_error', (err) => {
      clearTimeout(timer);
      socket.close();
      reject(err);
    });
  });

test('POS-TO-KDS REAL-TIME SOCKET.IO & STATION INTEGRATION SUITE', async (t) => {
  if (mongoose.connection.readyState !== 1) {
    await mongoose.connect(process.env.MONGO_URI);
  }

  const app = createApp();
  const server = http.createServer(app);
  initSocketServer(server, { isAllowedOrigin: app.locals.isAllowedOrigin });

  let baseUrl;
  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });

  const openSockets = [];
  t.after(async () => {
    for (const s of openSockets) {
      try { s.close(); } catch { /* ignore */ }
    }
    await closeSocketServer();
    await new Promise((resolve) => server.close(resolve));
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.dropDatabase().catch(() => {});
      await mongoose.disconnect();
    }
  });

  const makeToken = (user) =>
    jwt.sign(
      { id: user._id, role: user.role, tenantId: user.tenantId, tokenUse: 'access', tv: user.tokenVersion || 0 },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );

  // Seed 2 independent cafés
  const cafeA = await Tenant.create({ name: 'Infinidine Alpha', slug: `alpha-${Date.now()}` });
  const cafeB = await Tenant.create({ name: 'Other Cafe Beta', slug: `beta-${Date.now()}` });

  const branchA1 = await runWithTenant(cafeA._id, () =>
    Branch.create({ tenantId: cafeA._id, name: 'Main Branch', code: 'MAIN-A1', isMain: true, active: true })
  );
  const branchA2 = await runWithTenant(cafeA._id, () =>
    Branch.create({ tenantId: cafeA._id, name: 'Airport Express', code: 'AIR-A2', isMain: false, active: true })
  );
  const branchB1 = await runWithTenant(cafeB._id, () =>
    Branch.create({ tenantId: cafeB._id, name: 'Beta Main', code: 'MAIN-B1', isMain: true, active: true })
  );

  const cashierA = await runWithTenant(cafeA._id, () =>
    User.create({
      tenantId: cafeA._id,
      name: 'Cashier Alpha',
      email: `cashier-a-${Date.now()}@test.local`,
      password: 'Password123!',
      role: 'cashier',
      branchId: branchA1._id,
      terminals: ['pos'],
      active: true,
    })
  );

  const kitchenA1 = await runWithTenant(cafeA._id, () =>
    User.create({
      tenantId: cafeA._id,
      name: 'Barista A1',
      email: `kds-a1-${Date.now()}@test.local`,
      password: 'Password123!',
      role: 'kitchen',
      branchId: branchA1._id,
      terminals: ['kds'],
      active: true,
    })
  );

  const kitchenA1Dup = await runWithTenant(cafeA._id, () =>
    User.create({
      tenantId: cafeA._id,
      name: 'Chef A1',
      email: `kds-a1b-${Date.now()}@test.local`,
      password: 'Password123!',
      role: 'kitchen',
      branchId: branchA1._id,
      terminals: ['kds'],
      active: true,
    })
  );

  const kitchenA2 = await runWithTenant(cafeA._id, () =>
    User.create({
      tenantId: cafeA._id,
      name: 'Chef Branch 2',
      email: `kds-a2-${Date.now()}@test.local`,
      password: 'Password123!',
      role: 'kitchen',
      branchId: branchA2._id,
      terminals: ['kds'],
      active: true,
    })
  );

  const kitchenB1 = await runWithTenant(cafeB._id, () =>
    User.create({
      tenantId: cafeB._id,
      name: 'Chef Beta',
      email: `kds-b1-${Date.now()}@test.local`,
      password: 'Password123!',
      role: 'kitchen',
      branchId: branchB1._id,
      terminals: ['kds'],
      active: true,
    })
  );

  const catA = await runWithTenant(cafeA._id, () => Category.create({ name: 'Menu', icon: '☕' }));
  const prodCoffeeBar = await runWithTenant(cafeA._id, () =>
    Product.create({
      name: 'Iced Latte',
      price: 220,
      category: catA._id,
      kitchenStation: 'BAR',
      available: true,
    })
  );
  const prodSandwichFood = await runWithTenant(cafeA._id, () =>
    Product.create({
      name: 'Truffle Croissant Sandwich',
      price: 340,
      category: catA._id,
      kitchenStation: 'KITCHEN',
      available: true,
    })
  );

  const tokenCashierA = makeToken(cashierA);
  const tokenKitchenA1 = makeToken(kitchenA1);
  const tokenKitchenA1Dup = makeToken(kitchenA1Dup);
  const tokenKitchenA2 = makeToken(kitchenA2);
  const tokenKitchenB1 = makeToken(kitchenB1);

  await t.test('1. Rejects unauthenticated Socket.IO connections', async () => {
    await assert.rejects(() => connectSocket(baseUrl, {}), /Authentication|Unauthorized/i);
    await assert.rejects(() => connectSocket(baseUrl, { token: 'invalid.jwt.token' }), /Unauthorized|Authentication/i);
  });

  await t.test('2. End-to-end POS -> MongoDB -> Socket.IO order:new -> Station Item Updates -> order:updated -> POS sync & isolation', async () => {
    const posConn = await connectSocket(baseUrl, {
      token: tokenCashierA,
      branchId: String(branchA1._id),
      terminal: 'pos',
    });
    const kdsConn1 = await connectSocket(baseUrl, {
      token: tokenKitchenA1,
      branchId: String(branchA1._id),
      terminal: 'kds',
      station: 'BAR',
    });
    const kdsConn1Dup = await connectSocket(baseUrl, {
      token: tokenKitchenA1Dup,
      branchId: String(branchA1._id),
      terminal: 'kds',
      station: 'KITCHEN',
    });
    const kdsConnBranch2 = await connectSocket(baseUrl, {
      token: tokenKitchenA2,
      branchId: String(branchA2._id),
      terminal: 'kds',
    });
    const kdsConnCafeB = await connectSocket(baseUrl, {
      token: tokenKitchenB1,
      branchId: String(branchB1._id),
      terminal: 'kds',
    });

    openSockets.push(
      posConn.socket,
      kdsConn1.socket,
      kdsConn1Dup.socket,
      kdsConnBranch2.socket,
      kdsConnCafeB.socket
    );

    let branch2ReceivedCount = 0;
    let cafeBReceivedCount = 0;
    let kds1EventCount = 0;
    kdsConnBranch2.socket.on('order:new', () => { branch2ReceivedCount += 1; });
    kdsConnCafeB.socket.on('order:new', () => { cafeBReceivedCount += 1; });
    kdsConn1.socket.on('order:new', () => { kds1EventCount += 1; });

    // Listen for order:new BEFORE POS posts order
    const waitKds1New = waitForSocketEvent(kdsConn1.socket, 'order:new');
    const waitKds1DupNew = waitForSocketEvent(kdsConn1Dup.socket, 'order:new');

    const createRes = await fetch(`${baseUrl}/api/pos/orders`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenCashierA}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        branchId: String(branchA1._id),
        orderType: 'dine_in',
        tableNumber: 0,
        paymentMethod: 'cash',
        sendToKitchen: true,
        items: [
          { productId: String(prodCoffeeBar._id), quantity: 1 },
          { productId: String(prodSandwichFood._id), quantity: 2 },
        ],
        idempotencyKey: `pos-rt-${Date.now()}`,
      }),
    }).catch((err) => {
      throw err;
    });

    // Note: dine_in requires positive integer tableNumber, wait — let's use orderType: 'counter' OR create Table 4
    // Check response: if table required, create counter order cleanly!
    const createdJson = await createRes.json();
    assert.equal(createRes.status, 400); // verifies dine-in table validation; now create counter KOT order

    const posRes = await fetch(`${baseUrl}/api/pos/orders`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenCashierA}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        branchId: String(branchA1._id),
        orderType: 'counter',
        paymentMethod: 'pending',
        sendToKitchen: true,
        items: [
          { productId: String(prodCoffeeBar._id), quantity: 1 },
          { productId: String(prodSandwichFood._id), quantity: 2 },
        ],
        idempotencyKey: `pos-kot-${Date.now()}`,
      }),
    });
    const posBody = await posRes.json();
    assert.equal(posRes.status, 201, JSON.stringify(posBody));
    const createdOrder = posBody.order;
    assert.ok(createdOrder.orderNumber);
    assert.equal(String(createdOrder.branchId), String(branchA1._id));
    assert.equal(createdOrder.orderStatus, 'confirmed');
    assert.equal(createdOrder.paymentStatus, 'pending');
    assert.equal(createdOrder.items[0].kitchenStation, 'BAR');
    assert.equal(createdOrder.items[1].kitchenStation, 'KITCHEN');

    const [ev1, ev2] = await Promise.all([waitKds1New, waitKds1DupNew]);
    assert.equal(ev1.order._id, String(createdOrder._id));
    assert.equal(ev2.order._id, String(createdOrder._id));

    await new Promise((r) => setTimeout(r, 250));
    assert.equal(kds1EventCount, 1, 'KDS terminal must receive order:new exactly once');
    assert.equal(branch2ReceivedCount, 0, 'Different branch KDS must NOT receive Branch 1 order');
    assert.equal(cafeBReceivedCount, 0, 'Different café KDS must NEVER receive Café Alpha order');

    // Step 2b: KDS updates item #1 (BAR) -> preparing -> ready, then item #2 (KITCHEN) -> ready
    const waitPosPreparing = waitForSocketEvent(
      posConn.socket,
      'order:updated',
      (p) => p?.order?._id === String(createdOrder._id) && p.order.orderStatus === 'preparing'
    );

    const item1Id = createdOrder.items[0]._id;
    const item2Id = createdOrder.items[1]._id;

    const patch1 = await fetch(`${baseUrl}/api/orders/${createdOrder._id}/items/${item1Id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenKitchenA1}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'preparing' }),
    });
    assert.equal(patch1.status, 200);
    const posPreparingEv = await waitPosPreparing;
    assert.equal(posPreparingEv.order.orderStatus, 'preparing');
    assert.equal(posPreparingEv.order.items[0].status, 'preparing');

    await fetch(`${baseUrl}/api/orders/${createdOrder._id}/items/${item1Id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenKitchenA1}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'ready' }),
    });

    const waitPosReady = waitForSocketEvent(
      posConn.socket,
      'order:updated',
      (p) => p?.order?._id === String(createdOrder._id) && p.order.orderStatus === 'ready'
    );

    const patch2 = await fetch(`${baseUrl}/api/orders/${createdOrder._id}/items/${item2Id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenKitchenA1Dup}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'ready' }),
    });
    assert.equal(patch2.status, 200);
    const posReadyEv = await waitPosReady;
    assert.equal(posReadyEv.order.orderStatus, 'ready');
    assert.equal(posReadyEv.order.paymentStatus, 'pending', 'Payment status remains separate from kitchen ready status');

    // Verify MongoDB persistence
    const dbOrder = await runWithTenant(cafeA._id, async () => await Order.findById(createdOrder._id).lean());
    assert.equal(dbOrder.orderStatus, 'ready');
    assert.equal(dbOrder.items[0].status, 'ready');
    assert.equal(dbOrder.items[1].status, 'ready');

    // Verify Café B cannot access Café A order over REST either
    const crossCafeRes = await fetch(`${baseUrl}/api/orders?limit=50`, {
      headers: { Authorization: `Bearer ${tokenKitchenB1}` },
    });
    const crossCafeJson = await crossCafeRes.json();
    assert.equal(crossCafeRes.status, 200);
    assert.equal(
      (crossCafeJson.orders || []).some((o) => String(o._id) === String(createdOrder._id)),
      false,
      'Café B cannot list Café Alpha orders'
    );

    // Offline recovery check: disconnect KDS1, create missed order, reconnect & recover via API
    kdsConn1.socket.close();
    const missedRes = await fetch(`${baseUrl}/api/pos/orders`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenCashierA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        branchId: String(branchA1._id),
        orderType: 'counter',
        paymentMethod: 'cash',
        sendToKitchen: true,
        items: [{ productId: String(prodCoffeeBar._id), quantity: 1 }],
        idempotencyKey: `pos-missed-${Date.now()}`,
      }),
    });
    assert.equal(missedRes.status, 201);
    const missedOrder = (await missedRes.json()).order;

    const reconnectedKds = await connectSocket(baseUrl, {
      token: tokenKitchenA1,
      branchId: String(branchA1._id),
      terminal: 'kds',
    });
    openSockets.push(reconnectedKds.socket);

    const recoveryRes = await fetch(`${baseUrl}/api/orders?branchId=${branchA1._id}&limit=100`, {
      headers: { Authorization: `Bearer ${tokenKitchenA1}` },
    });
    const recoveryJson = await recoveryRes.json();
    assert.equal(
      (recoveryJson.orders || []).some((o) => String(o._id) === String(missedOrder._id)),
      true,
      'Reconnected KDS recovers missed order via branch-scoped active orders fetch'
    );
  });
});
