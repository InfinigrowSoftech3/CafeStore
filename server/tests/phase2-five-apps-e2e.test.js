import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import crypto from 'node:crypto';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = process.env.MONGO_TEST_URI || `mongodb://127.0.0.1:27017/cafe_five_apps_e2e_${process.pid}`;
process.env.JWT_SECRET ||= 'phase2-five-apps-jwt-secret-min-32-chars!!';
process.env.TABLE_QR_SECRET ||= 'phase2-five-apps-qr-secret-min-32-chars!!';
process.env.TENANT_CREDENTIALS_ENCRYPTION_KEY ||= Buffer.alloc(32, 11).toString('base64');
process.env.SUPER_ADMIN_JWT_SECRET ||= 'phase2-super-admin-jwt-secret-32-chars!!';
process.env.SUPER_ADMIN_EMAIL = 'platform.root@cafestore.test';
process.env.SUPER_ADMIN_PASSWORD = 'RootSuperPassword!123';
process.env.RAZORPAY_KEY_ID = 'rzp_test_phase2_e2e_key';
process.env.RAZORPAY_KEY_SECRET = 'phase2_e2e_razorpay_secret_key';
process.env.RAZORPAY_WEBHOOK_SECRET = 'phase2_e2e_webhook_secret_key';
process.env.ALLOW_TEST_PAYMENTS = 'true';

const { createApp } = await import('../index.js');
const { default: SuperAdmin } = await import('../models/SuperAdmin.js');
const { default: Tenant } = await import('../models/Tenant.js');
const { default: Order } = await import('../models/Order.js');
const { default: InventoryItem } = await import('../models/InventoryItem.js');
const { runWithTenant } = await import('../utils/tenantContext.js');

const extractQrToken = (qrUrl) => {
  const u = new URL(qrUrl);
  return u.searchParams.get('token') || u.searchParams.get('tableToken');
};

test('PHASE 2 E2E: All 5 Frontend Apps Real-World Lifecycle & 2-Cafe Isolation', async (t) => {
  await mongoose.connect(process.env.MONGO_URI);
  await mongoose.connection.dropDatabase();

  let gatewayOrderSeq = 0;
  const gatewayPayments = new Map();
  const fakeGateway = {
    orders: {
      create: async ({ amount, currency }) => {
        gatewayOrderSeq += 1;
        return { id: `order_gw_${gatewayOrderSeq}`, amount, currency };
      },
    },
    payments: {
      fetch: async (paymentId) => gatewayPayments.get(paymentId) || { id: paymentId, status: 'captured' },
    },
  };

  const app = createApp({ razorpayFactory: () => fakeGateway });
  let server;
  let baseUrl;
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });

  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.dropDatabase().catch(() => {});
      await mongoose.disconnect();
    }
  });

  const api = async (path, { method = 'GET', body, token, tenantSlug, headers = {} } = {}) => {
    const reqHeaders = { ...headers };
    if (token) reqHeaders.Authorization = `Bearer ${token}`;
    if (tenantSlug) reqHeaders['X-Tenant-Slug'] = tenantSlug;
    let rawBody;
    if (body !== undefined) {
      reqHeaders['Content-Type'] = 'application/json';
      rawBody = typeof body === 'string' ? body : JSON.stringify(body);
    }
    const res = await fetch(`${baseUrl}${path}`, { method, headers: reqHeaders, body: rawBody });
    const text = await res.text();
    let data = text;
    try { data = JSON.parse(text); } catch { /* plain */ }
    return { status: res.status, headers: res.headers, data };
  };

  const runCafeJourney = async (cafeSpec) => {
    // 1. SUPER ADMIN creates the cafe tenant + owner
    const saLogin = await api('/api/platform/admin/login', {
      method: 'POST',
      body: { email: process.env.SUPER_ADMIN_EMAIL, password: process.env.SUPER_ADMIN_PASSWORD },
    });
    assert.equal(saLogin.status, 200, JSON.stringify(saLogin.data));
    const saToken = saLogin.data.token;

    const createCafe = await api('/api/platform/admin/tenants', {
      method: 'POST',
      token: saToken,
      body: {
        name: cafeSpec.name,
        slug: cafeSpec.slug,
        email: cafeSpec.ownerEmail,
        password: cafeSpec.password,
        plan: 'pro',
      },
    });
    assert.equal(createCafe.status, 201, JSON.stringify(createCafe.data));
    const tenantId = createCafe.data.tenant._id;

    // 2. ADMIN PANEL: Owner logs in, creates kitchen & cashier staff, inventory, menu, recipe, table QR
    const ownerLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: cafeSpec.ownerEmail, password: cafeSpec.password },
    });
    assert.equal(ownerLogin.status, 200);
    const ownerToken = ownerLogin.data.token;

    const kitchenUser = await api('/api/users', {
      method: 'POST',
      token: ownerToken,
      body: { name: `${cafeSpec.slug} Chef`, email: cafeSpec.kitchenEmail, password: cafeSpec.password, role: 'kitchen' },
    });
    assert.equal(kitchenUser.status, 201, JSON.stringify(kitchenUser.data));

    const cashierUser = await api('/api/users', {
      method: 'POST',
      token: ownerToken,
      body: { name: `${cafeSpec.slug} Cashier`, email: cafeSpec.cashierEmail, password: cafeSpec.password, role: 'cashier' },
    });
    assert.equal(cashierUser.status, 201, JSON.stringify(cashierUser.data));

    const kitchenToken = (await api('/api/auth/login', { method: 'POST', body: { email: cafeSpec.kitchenEmail, password: cafeSpec.password } })).data.token;
    const cashierToken = (await api('/api/auth/login', { method: 'POST', body: { email: cafeSpec.cashierEmail, password: cafeSpec.password } })).data.token;
    assert.ok(kitchenToken && cashierToken);

    const invCat = await api('/api/inventory/categories', {
      method: 'POST',
      token: ownerToken,
      body: { name: 'Roastery', icon: '☕' },
    });
    assert.equal(invCat.status, 201, JSON.stringify(invCat.data));

    const invItem = await api('/api/inventory/items', {
      method: 'POST',
      token: ownerToken,
      body: {
        name: cafeSpec.beanName,
        category: invCat.data.category._id,
        unit: 'gram',
        currentQuantity: 1000,
        minimumStock: 100,
        costPerUnit: 2,
      },
    });
    assert.equal(invItem.status, 201, JSON.stringify(invItem.data));
    const invItemId = invItem.data.item._id;

    const menuCat = await api('/api/categories', {
      method: 'POST',
      token: ownerToken,
      body: { name: 'Hot Espresso', icon: '☕' },
    });
    assert.equal(menuCat.status, 201, JSON.stringify(menuCat.data));

    const prod = await api('/api/menu', {
      method: 'POST',
      token: ownerToken,
      body: {
        name: cafeSpec.productName,
        price: cafeSpec.price,
        category: menuCat.data.category._id,
        available: true,
      },
    });
    assert.equal(prod.status, 201, JSON.stringify(prod.data));
    const productId = prod.data.product._id;

    const mapping = await api('/api/inventory/mappings', {
      method: 'POST',
      token: ownerToken,
      body: { productId, inventoryItemId: invItemId, quantityRequired: 50 },
    });
    assert.equal(mapping.status, 201, JSON.stringify(mapping.data));

    const tableRes = await api('/api/tables', {
      method: 'POST',
      token: ownerToken,
      body: { tableNumber: 1, seats: 4, label: 'Window 1' },
    });
    assert.equal(tableRes.status, 201, JSON.stringify(tableRes.data));
    const tableId = tableRes.data.table._id;

    const qrRes = await api(`/api/tables/${tableId}/regenerate-qr`, { method: 'POST', token: ownerToken });
    assert.equal(qrRes.status, 200);
    const tableToken = extractQrToken(qrRes.data.table.qrUrl);
    assert.ok(tableToken);

    // 3. KDS subscribes to real-time SSE before customer orders
    const kdsAbort = new AbortController();
    const kdsSseRes = await fetch(`${baseUrl}/api/orders/events/admin`, {
      headers: { Authorization: `Bearer ${kitchenToken}` },
      signal: kdsAbort.signal,
    });
    assert.equal(kdsSseRes.status, 200);
    const kdsChunks = [];
    const kdsReader = kdsSseRes.body.getReader();
    const kdsDecoder = new TextDecoder();
    const kdsPump = (async () => {
      try {
        while (true) {
          const { done, value } = await kdsReader.read();
          if (done) break;
          kdsChunks.push(kdsDecoder.decode(value, { stream: true }));
        }
      } catch { /* closed */ }
    })();

    // 4. CUSTOMER WEBSITE: Validate QR, load menu, start session, place online order
    const qrValidate = await api(`/api/tables/qr/validate?token=${encodeURIComponent(tableToken)}`, {
      tenantSlug: cafeSpec.slug,
    });
    assert.equal(qrValidate.status, 200);
    assert.equal(qrValidate.data.valid, true);

    const menuRes = await api('/api/menu', { tenantSlug: cafeSpec.slug });
    assert.equal(menuRes.status, 200);
    assert.ok(menuRes.data.products.some((p) => p._id === productId));

    const sessRes = await api('/api/session', {
      method: 'POST',
      tenantSlug: cafeSpec.slug,
      body: { tableNumber: 1, tableToken },
    });
    assert.equal(sessRes.status, 201, JSON.stringify(sessRes.data));
    const diningSessionToken = sessRes.data.diningSessionToken;

    const custOrderRes = await api('/api/orders', {
      method: 'POST',
      tenantSlug: cafeSpec.slug,
      body: {
        tableNumber: 1,
        tableToken,
        diningSessionToken,
        idempotencyKey: `e2e-cust-${cafeSpec.slug}-1`,
        customer: { name: cafeSpec.customerName, phone: cafeSpec.customerPhone },
        items: [{ productId, quantity: 2 }], // uses 2 * 50g = 100g beans
        paymentMethod: 'razorpay',
      },
    });
    assert.equal(custOrderRes.status, 201, JSON.stringify(custOrderRes.data));
    const orderId = custOrderRes.data.order._id;
    const accessToken = custOrderRes.data.accessToken;

    // 5. PAYMENT VERIFIED VIA RAZORPAY WEBHOOK
    const createPay = await api('/api/payment/create-order', {
      method: 'POST',
      tenantSlug: cafeSpec.slug,
      body: { orderId, accessToken, diningSessionToken },
    });
    assert.equal(createPay.status, 200, JSON.stringify(createPay.data));
    const rzpOrderId = createPay.data.razorpayOrderId;
    const payAmountPaise = createPay.data.amount;
    const payCurrency = createPay.data.currency;
    const fakePayId = `pay_gw_${cafeSpec.slug}_1`;
    gatewayPayments.set(fakePayId, { id: fakePayId, order_id: rzpOrderId, amount: payAmountPaise, currency: payCurrency, status: 'captured' });

    const webhookPayload = JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: {
          entity: { id: fakePayId, order_id: rzpOrderId, amount: payAmountPaise, currency: payCurrency, status: 'captured' },
        },
      },
    });
    const webhookSig = crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET).update(webhookPayload).digest('hex');
    const webhookRes = await api('/api/payment/webhook', {
      method: 'POST',
      headers: { 'x-razorpay-signature': webhookSig },
      body: webhookPayload,
    });
    assert.equal(webhookRes.status, 200, JSON.stringify(webhookRes.data));

    await new Promise((r) => setTimeout(r, 150));
    kdsAbort.abort();
    await kdsPump;
    const sseFeed = kdsChunks.join('');
    assert.ok(sseFeed.includes('new-order') || sseFeed.includes('payment-update'), `Expected KDS SSE events, got: ${sseFeed}`);

    // 6. KDS RECEIVES & COMPLETES ORDER
    const kdsList = await api('/api/orders?status=confirmed', { token: kitchenToken });
    assert.equal(kdsList.status, 200);
    assert.ok(kdsList.data.orders.some((o) => o._id === orderId));

    for (const nextStatus of ['preparing', 'ready', 'completed']) {
      const upd = await api(`/api/orders/${orderId}/status`, {
        method: 'PATCH',
        token: kitchenToken,
        body: { orderStatus: nextStatus },
      });
      assert.equal(upd.status, 200, `Failed KDS transition to ${nextStatus}: ${JSON.stringify(upd.data)}`);
    }

    // 7. POS SEES UPDATED ORDER & RECEIPT
    const posList = await api('/api/orders?status=completed', { token: cashierToken });
    assert.equal(posList.status, 200);
    const completedOrder = posList.data.orders.find((o) => o._id === orderId);
    assert.ok(completedOrder);
    assert.equal(completedOrder.paymentStatus, 'paid');

    const receiptRes = await fetch(`${baseUrl}/api/orders/admin/${orderId}/receipt`, {
      headers: { Authorization: `Bearer ${cashierToken}` },
    });
    assert.equal(receiptRes.status, 200);
    assert.match(receiptRes.headers.get('content-type') || '', /application\/pdf/);

    // 8. ADMIN INVENTORY & ANALYTICS REFLECT TRANSACTION ACCURATELY
    const invAfter = await api(`/api/inventory/items/${invItemId}`, { token: ownerToken });
    assert.equal(invAfter.status, 200);
    assert.equal(invAfter.data.item.currentQuantity, 900, 'Expected 1000g - 100g (2x50g) = 900g');

    const summary = await api('/api/analytics/summary', { token: ownerToken });
    assert.equal(summary.status, 200);
    assert.equal(summary.data.kpi.totalOrders, 1);
    assert.equal(summary.data.kpi.todayRevenue, custOrderRes.data.order.total);

    return { tenantId, ownerToken, kitchenToken, cashierToken, orderId, productId, tableToken, sseFeed, invItemId };
  };

  const alpha = await runCafeJourney({
    name: 'Phase2 Alpha Roasters',
    slug: 'phase2-alpha',
    ownerEmail: 'owner.alpha@p2.test',
    kitchenEmail: 'chef.alpha@p2.test',
    cashierEmail: 'cashier.alpha@p2.test',
    password: 'CafePassword!123',
    beanName: 'Alpha Single Origin',
    productName: 'Alpha Pour Over',
    price: 300,
    customerName: 'Alpha Guest',
    customerPhone: '9811100001',
  });

  const beta = await runCafeJourney({
    name: 'Phase2 Beta Espresso',
    slug: 'phase2-beta',
    ownerEmail: 'owner.beta@p2.test',
    kitchenEmail: 'chef.beta@p2.test',
    cashierEmail: 'cashier.beta@p2.test',
    password: 'CafePassword!123',
    beanName: 'Beta Dark Roast',
    productName: 'Beta Cortado',
    price: 450,
    customerName: 'Beta Guest',
    customerPhone: '9822200002',
  });

  // 9. CROSS-CAFE ISOLATION ACROSS ALL 5 APPS
  // Customer QR token from Alpha rejected on Beta storefront
  const crossQr = await api(`/api/tables/qr/validate?token=${encodeURIComponent(alpha.tableToken)}`, { tenantSlug: 'phase2-beta' });
  assert.equal(crossQr.status, 404);

  // Customer Menu isolation
  const alphaMenu = await api('/api/menu', { tenantSlug: 'phase2-alpha' });
  assert.equal(alphaMenu.data.products.some((p) => p.name === 'Beta Cortado'), false);

  // KDS & POS order isolation
  const betaOrders = await api('/api/orders', { token: beta.cashierToken });
  assert.equal(betaOrders.data.orders.some((o) => o._id === alpha.orderId), false);
  assert.equal((await api(`/api/orders/admin/${alpha.orderId}/receipt`, { token: beta.cashierToken })).status, 404);

  // Inventory isolation
  assert.equal((await api(`/api/inventory/items/${alpha.invItemId}`, { token: beta.ownerToken })).status, 404);

  // SSE stream of Beta must never mention Alpha order
  assert.equal(beta.sseFeed.includes(alpha.orderId), false);

  // Analytics isolation
  const alphaSummary = await api('/api/analytics/summary', { token: alpha.ownerToken });
  const betaSummary = await api('/api/analytics/summary', { token: beta.ownerToken });
  assert.notEqual(alphaSummary.data.kpi.todayRevenue, betaSummary.data.kpi.todayRevenue);
});
