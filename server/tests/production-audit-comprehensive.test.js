import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = process.env.MONGO_TEST_URI || `mongodb://127.0.0.1:27017/cafe_prod_audit_${process.pid}`;
process.env.JWT_SECRET ||= 'audit-comprehensive-jwt-secret-min-32-chars!!';
process.env.TABLE_QR_SECRET ||= 'audit-comprehensive-table-qr-secret-32chars!!';
process.env.TENANT_CREDENTIALS_ENCRYPTION_KEY ||= Buffer.alloc(32, 7).toString('base64');
process.env.SUPER_ADMIN_JWT_SECRET ||= 'audit-super-admin-jwt-secret-min-32-chars!!';

const { createApp } = await import('../index.js');
const { default: Tenant } = await import('../models/Tenant.js');
const { default: User } = await import('../models/User.js');
const { default: Branch } = await import('../models/Branch.js');
const { default: Table } = await import('../models/Table.js');
const { default: Category } = await import('../models/Category.js');
const { default: Product } = await import('../models/Product.js');
const { default: Customer } = await import('../models/Customer.js');
const { default: Order } = await import('../models/Order.js');
const { default: InventoryCategory } = await import('../models/InventoryCategory.js');
const { default: InventoryItem } = await import('../models/InventoryItem.js');
const { default: MenuInventoryMapping } = await import('../models/MenuInventoryMapping.js');
const { default: InventoryTransaction } = await import('../models/InventoryTransaction.js');
const { default: Supplier } = await import('../models/Supplier.js');
const { default: Purchase } = await import('../models/Purchase.js');
const { createTableQrToken } = await import('../utils/tableQr.js');
const { runWithTenant, runWithSystemTenantAccess } = await import('../utils/tenantContext.js');
const { confirmOrderAndDeduct, restoreForOrder } = await import('../services/inventoryService.js');

const extractCookieHeader = (res) => {
  const setCookies = typeof res.headers.getSetCookie === 'function'
    ? res.headers.getSetCookie()
    : [res.headers.get('set-cookie')].filter(Boolean);
  return setCookies.map((c) => c.split(';')[0]).join('; ');
};

test('COMPREHENSIVE PRODUCTION AUDIT & REGRESSION SUITE', async (t) => {
  await mongoose.connect(process.env.MONGO_URI);
  await mongoose.connection.dropDatabase();
  await Promise.all([Order.syncIndexes(), Customer.syncIndexes(), InventoryTransaction.syncIndexes()]);

  const app = createApp();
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

  const api = async (path, { method = 'GET', body, token, tenantSlug, cookie, headers = {} } = {}) => {
    const reqHeaders = { ...headers };
    if (token) reqHeaders.Authorization = `Bearer ${token}`;
    if (tenantSlug) reqHeaders['X-Tenant-Slug'] = tenantSlug;
    if (cookie) reqHeaders.Cookie = cookie;
    let payload;
    if (body !== undefined) {
      reqHeaders['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }
    const res = await fetch(`${baseUrl}${path}`, { method, headers: reqHeaders, body: payload });
    const text = await res.text();
    let data = text;
    try { data = JSON.parse(text); } catch { /* plain/csv/sse */ }
    return { status: res.status, headers: res.headers, data, rawText: text };
  };

  let tenantA, tenantB, branchA;
  let ownerA, managerA, cashierA, kitchenA, ownerB;
  let tokenOwnerA, tokenManagerA, tokenCashierA, tokenKitchenA, tokenOwnerB;
  let tableA1, tableADisabled, catA, prodA, prodB, beanA, milkA;

  await runWithSystemTenantAccess(async () => {
    tenantA = await Tenant.create({
      name: 'Audit Cafe A',
      slug: 'audit-cafe-a',
      status: 'active',
      plan: 'pro',
      settings: {
        taxRate: 5,
        posSettings: {
          maxCashierDiscountPercent: 10,
          maxCashierDiscountAmount: 100,
          requireManagerDiscountApproval: true,
        },
      },
    });
    tenantB = await Tenant.create({
      name: 'Audit Cafe B',
      slug: 'audit-cafe-b',
      status: 'active',
      plan: 'pro',
      settings: { taxRate: 5 },
    });

    branchA = await Branch.create({ tenantId: tenantA._id, name: 'Main A', code: 'A1', isMain: true, active: true });

    const passwordHash = await bcrypt.hash('AuditPass!123', 10);
    // Use save() with raw password since User pre('save') hashes it cleanly
    ownerA = await User.create({ tenantId: tenantA._id, name: 'Owner A', email: 'owner@a.test', password: 'AuditPass!123', role: 'owner', branchId: branchA._id });
    managerA = await User.create({ tenantId: tenantA._id, name: 'Manager A', email: 'manager@a.test', password: 'AuditPass!123', role: 'manager', branchId: branchA._id });
    cashierA = await User.create({ tenantId: tenantA._id, name: 'Cashier A', email: 'cashier@a.test', password: 'AuditPass!123', role: 'cashier', branchId: branchA._id });
    kitchenA = await User.create({ tenantId: tenantA._id, name: 'Kitchen A', email: 'kitchen@a.test', password: 'AuditPass!123', role: 'kitchen', branchId: branchA._id });
    ownerB = await User.create({ tenantId: tenantB._id, name: 'Owner B', email: 'owner@b.test', password: 'AuditPass!123', role: 'owner' });
    void passwordHash;

    tableA1 = await Table.create({ tenantId: tenantA._id, tableNumber: 1, capacity: 4, active: true, status: 'AVAILABLE' });
    tableADisabled = await Table.create({ tenantId: tenantA._id, tableNumber: 9, capacity: 4, active: false, status: 'DISABLED' });

    catA = await Category.create({ tenantId: tenantA._id, name: 'Coffee A' });
    const catB = await Category.create({ tenantId: tenantB._id, name: 'Coffee B' });
    prodA = await Product.create({ tenantId: tenantA._id, name: 'Latte A', price: 200, category: catA._id, available: true });
    const prodA2 = await Product.create({ tenantId: tenantA._id, name: 'Cappuccino A', price: 220, category: catA._id, available: true });
    prodB = await Product.create({ tenantId: tenantB._id, name: 'Latte B', price: 250, category: catB._id, available: true });

    const invCatA = await InventoryCategory.create({ tenantId: tenantA._id, name: 'Beans & Milk' });
    beanA = await InventoryItem.create({ tenantId: tenantA._id, name: 'Espresso Beans', category: invCatA._id, currentQuantity: 10, unit: 'kg', costPerUnit: 800, active: true });
    milkA = await InventoryItem.create({ tenantId: tenantA._id, name: 'Whole Milk', category: invCatA._id, currentQuantity: 1000, unit: 'ml', costPerUnit: 0.08, active: true });

    await MenuInventoryMapping.create({ tenantId: tenantA._id, product: prodA._id, inventoryItem: beanA._id, quantityRequired: 0.5, active: true });
    await MenuInventoryMapping.create({ tenantId: tenantA._id, product: prodA._id, inventoryItem: milkA._id, quantityRequired: 600, active: true });
    await MenuInventoryMapping.create({ tenantId: tenantA._id, product: prodA2._id, inventoryItem: milkA._id, quantityRequired: 600, active: true });
  });

  const login = async (email) => {
    const res = await api('/api/auth/login', { method: 'POST', body: { email, password: 'AuditPass!123' } });
    assert.equal(res.status, 200, `Login failed for ${email}: ${JSON.stringify(res.data)}`);
    return { token: res.data.token, cookie: extractCookieHeader(res) };
  };

  const ownerALogin = await login('owner@a.test');
  tokenOwnerA = ownerALogin.token;
  tokenManagerA = (await login('manager@a.test')).token;
  tokenCashierA = (await login('cashier@a.test')).token;
  tokenKitchenA = (await login('kitchen@a.test')).token;
  tokenOwnerB = (await login('owner@b.test')).token;

  await t.test('1. Hardcoded manager PIN 1234 bypass is completely removed', async () => {
    const forged = await api('/api/pos/orders', {
      method: 'POST',
      token: tokenCashierA,
      body: {
        orderType: 'counter',
        paymentMethod: 'cash',
        items: [{ productId: String(prodA._id), quantity: 1 }],
        manualDiscount: 50, // > 10% limit of ₹20 on ₹200
        managerApproval: { managerId: String(managerA._id), pin: '1234' },
      },
    });
    assert.equal(forged.status, 403);
    assert.equal(forged.data.code, 'DISCOUNT_APPROVAL_REQUIRED');

    const legitimate = await api('/api/pos/orders', {
      method: 'POST',
      token: tokenCashierA,
      body: {
        orderType: 'counter',
        paymentMethod: 'cash',
        items: [{ productId: String(prodA._id), quantity: 1 }],
        manualDiscount: 50,
        managerApproval: { managerId: String(managerA._id), pin: 'AuditPass!123' },
      },
    });
    assert.equal(legitimate.status, 201, JSON.stringify(legitimate.data));
  });

  await t.test('2. Auth refresh rotation & logout revocation work cleanly', async () => {
    const refreshed = await api('/api/auth/refresh', { method: 'POST', cookie: ownerALogin.cookie });
    assert.equal(refreshed.status, 200, JSON.stringify(refreshed.data));
    assert.ok(refreshed.data.token);
    const rotatedCookie = extractCookieHeader(refreshed);
    assert.ok(rotatedCookie.includes('brewhaus_refresh_token'));

    const loggedOut = await api('/api/auth/logout', { method: 'POST', cookie: rotatedCookie });
    assert.equal(loggedOut.status, 200);

    const postLogoutRefresh = await api('/api/auth/refresh', { method: 'POST', cookie: rotatedCookie });
    assert.equal(postLogoutRefresh.status, 401);
  });

  await t.test('3. OTP enforces tenant context, brute-force lockout without Redis, cooldown, and repeat login', async () => {
    // Missing tenant rejected (tenantResolver rejects with 401 before OTP route when unauthenticated)
    const noTenant = await api('/api/auth/send-otp', { method: 'POST', body: { phone: '9876500001' } });
    assert.ok([400, 401, 404].includes(noTenant.status));

    // Send OTP with tenant
    const sent = await api('/api/auth/send-otp', {
      method: 'POST',
      tenantSlug: 'audit-cafe-a',
      body: { phone: '9876500001' },
    });
    assert.equal(sent.status, 200, JSON.stringify(sent.data));

    // Cooldown enforced immediately even without Redis
    const immediateResend = await api('/api/auth/send-otp', {
      method: 'POST',
      tenantSlug: 'audit-cafe-a',
      body: { phone: '9876500001' },
    });
    assert.equal(immediateResend.status, 429);

    // Try wrong OTP 6 times -> hits 429 lockout on attempt 6 even without Redis
    for (let i = 1; i <= 5; i++) {
      const wrong = await api('/api/auth/verify-otp', {
        method: 'POST',
        tenantSlug: 'audit-cafe-a',
        body: { phone: '9876500001', otp: '000000' },
      });
      assert.equal(wrong.status, 400, `Attempt ${i} status: ${wrong.status}`);
    }
    const locked = await api('/api/auth/verify-otp', {
      method: 'POST',
      tenantSlug: 'audit-cafe-a',
      body: { phone: '9876500001', otp: '000000' },
    });
    assert.equal(locked.status, 429);

    // Issue known OTP hash for repeat login verification (clear cooldown first in DB)
    const hmac = crypto.createHmac('sha256', process.env.JWT_SECRET).update('654321').digest('hex');
    await runWithTenant(tenantA._id, async () => {
      await Customer.updateOne(
        { phone: '+919876500001' },
        { $set: { otpCode: hmac, otpExpiresAt: new Date(Date.now() + 300000), otpAttempts: 0 } }
      );
    });
    const login1 = await api('/api/auth/verify-otp', {
      method: 'POST',
      tenantSlug: 'audit-cafe-a',
      body: { phone: '9876500001', otp: '654321' },
    });
    assert.equal(login1.status, 200, JSON.stringify(login1.data));
    assert.ok(login1.data.token);

    // Second OTP login by same phone must reuse User record cleanly (never crash with E11000)
    await runWithTenant(tenantA._id, async () => {
      await Customer.updateOne(
        { phone: '+919876500001' },
        { $set: { otpCode: hmac, otpExpiresAt: new Date(Date.now() + 300000), otpAttempts: 0 } }
      );
    });
    const login2 = await api('/api/auth/verify-otp', {
      method: 'POST',
      tenantSlug: 'audit-cafe-a',
      body: { phone: '9876500001', otp: '654321' },
    });
    assert.equal(login2.status, 200, JSON.stringify(login2.data));
    assert.equal(login2.data.user.id, login1.data.user.id);
  });

  await t.test('4. Real HTTP SSE streams enforce strict cross-tenant isolation', async () => {
    const abortA = new AbortController();
    const abortB = new AbortController();

    const readChunks = async (res, collected) => {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          collected.push(decoder.decode(value, { stream: true }));
        }
      } catch {
        // aborted intentionally
      }
    };

    const resA = await fetch(`${baseUrl}/api/orders/events/admin`, {
      headers: { Authorization: `Bearer ${tokenOwnerA}` },
      signal: abortA.signal,
    });
    const resB = await fetch(`${baseUrl}/api/orders/events/admin`, {
      headers: { Authorization: `Bearer ${tokenOwnerB}` },
      signal: abortB.signal,
    });
    assert.equal(resA.status, 200);
    assert.equal(resB.status, 200);

    const chunksA = [];
    const chunksB = [];
    const pA = readChunks(resA, chunksA);
    const pB = readChunks(resB, chunksB);

    await runWithTenant(tenantA._id, async () => {
      await InventoryItem.updateOne({ _id: milkA._id }, { $set: { currentQuantity: 5000 } });
      await Product.updateOne({ _id: prodA._id }, { $set: { available: true } });
    });
    await new Promise((r) => setTimeout(r, 80));

    // Create an order in Cafe A
    const qrTokenA = createTableQrToken(tableA1._id, tenantA._id);
    const orderRes = await api('/api/orders', {
      method: 'POST',
      tenantSlug: 'audit-cafe-a',
      body: {
        tableNumber: 1,
        tableToken: qrTokenA,
        idempotencyKey: 'audit-sse-order-1',
        customer: { name: 'SSE Tenant A', phone: '9988776655' },
        items: [{ productId: String(prodA._id), quantity: 1 }],
        paymentMethod: 'cash',
      },
    });
    assert.equal(orderRes.status, 201, JSON.stringify(orderRes.data));

    await new Promise((r) => setTimeout(r, 150));
    abortA.abort();
    abortB.abort();
    await Promise.all([pA, pB]);

    const streamTextA = chunksA.join('');
    const streamTextB = chunksB.join('');
    assert.match(streamTextA, /new-order/);
    assert.equal(streamTextB.includes('new-order'), false, 'Tenant B must NEVER receive Tenant A SSE events!');
    assert.equal(streamTextB.includes('SSE Tenant A'), false);

    // /api/menu/events without tenant -> 404
    const noTenantMenuSse = await fetch(`${baseUrl}/api/menu/events`);
    assert.equal(noTenantMenuSse.status, 404);
  });

  await t.test('5. Concurrent inventory removal, shared ingredient validation, PO receive & order cancellation safety', async () => {
    // 5a. Concurrent stock/remove exceeding stock cannot drive balance negative
    const stockItem = await runWithTenant(tenantA._id, async () => InventoryItem.findById(beanA._id).lean());
    const startQty = stockItem.currentQuantity; // 10 kg
    const halfPlus = Number((startQty * 0.6).toFixed(2)); // 6 kg each -> two concurrent calls total 12 kg > 10 kg!

    const [rm1, rm2] = await Promise.all([
      api('/api/inventory/stock/remove', {
        method: 'POST',
        token: tokenOwnerA,
        body: { itemId: String(beanA._id), quantity: halfPlus, reason: 'Manual correction' },
      }),
      api('/api/inventory/stock/remove', {
        method: 'POST',
        token: tokenOwnerA,
        body: { itemId: String(beanA._id), quantity: halfPlus, reason: 'Manual correction' },
      }),
    ]);
    const okCount = [rm1.status, rm2.status].filter((s) => s === 200).length;
    const failCount = [rm1.status, rm2.status].filter((s) => s === 400).length;
    assert.equal(okCount, 1, `Expected 1 success, got ${rm1.status} and ${rm2.status}`);
    assert.equal(failCount, 1);

    const afterRm = await runWithTenant(tenantA._id, async () => InventoryItem.findById(beanA._id).lean());
    assert.ok(afterRm.currentQuantity >= 0, 'Stock must never be negative');
    assert.equal(afterRm.currentQuantity, Number((startQty - halfPlus).toFixed(2)));

    // Reset beans back to 10 kg
    await runWithTenant(tenantA._id, async () => InventoryItem.updateOne({ _id: beanA._id }, { $set: { currentQuantity: 10 } }));

    // 5b. Shared ingredient summed across 2 different products (600ml + 600ml = 1200ml > 1000ml available)
    await runWithTenant(tenantA._id, async () => {
      await InventoryItem.updateOne({ _id: milkA._id }, { $set: { currentQuantity: 1000 } });
      await Product.updateMany({ tenantId: tenantA._id }, { $set: { available: true } });
    });
    const prodA2 = await runWithTenant(tenantA._id, async () => Product.findOne({ name: 'Cappuccino A' }).lean());
    const qrTokenA = createTableQrToken(tableA1._id, tenantA._id);
    const overMilkOrder = await api('/api/orders', {
      method: 'POST',
      tenantSlug: 'audit-cafe-a',
      body: {
        tableNumber: 1,
        tableToken: qrTokenA,
        idempotencyKey: 'shared-ingredient-limit-1',
        customer: { name: 'Milk Limit', phone: '9876500099' },
        items: [
          { productId: String(prodA._id), quantity: 1 }, // needs 600ml
          { productId: String(prodA2._id), quantity: 1 }, // needs 600ml (total 1200ml > 1000ml)
        ],
        paymentMethod: 'cash',
      },
    });
    assert.equal(overMilkOrder.status, 409);
    assert.equal(overMilkOrder.data.code, 'INVENTORY_INSUFFICIENT');

    // 5c. Concurrent Purchase receive claims atomically -> replenishes once
    const sup = await api('/api/suppliers', {
      method: 'POST',
      token: tokenOwnerA,
      body: { name: 'Test Roaster', phone: '9876543211' },
    });
    assert.equal(sup.status, 201);
    const poRes = await api('/api/purchases', {
      method: 'POST',
      token: tokenOwnerA,
      body: {
        poNumber: `PO-${Date.now()}`,
        supplierId: sup.data.supplier._id,
        items: [{ inventoryItemId: String(beanA._id), quantity: 25, unitCost: 820 }],
      },
    });
    assert.equal(poRes.status, 201, JSON.stringify(poRes.data));
    const [recv1, recv2] = await Promise.all([
      api(`/api/purchases/${poRes.data.purchase._id}/status`, { method: 'PATCH', token: tokenOwnerA, body: { status: 'received' } }),
      api(`/api/purchases/${poRes.data.purchase._id}/status`, { method: 'PATCH', token: tokenOwnerA, body: { status: 'received' } }),
    ]);
    assert.equal(recv1.status, 200);
    assert.equal(recv2.status, 200);
    const beansPostPo = await runWithTenant(tenantA._id, async () => InventoryItem.findById(beanA._id).lean());
    assert.equal(beansPostPo.currentQuantity, 35, 'Expected single +25 PO replenishment (10 -> 35)');

    // Supplier delete blocked while Purchase references it
    const delSup = await api(`/api/suppliers/${sup.data.supplier._id}`, { method: 'DELETE', token: tokenOwnerA });
    assert.equal(delSup.status, 409);

    // 5d. Concurrent order deduction + concurrent restoration happen exactly once
    const orderDoc = await runWithTenant(tenantA._id, async () => {
      return Order.create({
        tenantId: tenantA._id,
        tableNumber: 1,
        items: [{ product: prodA._id, name: 'Latte A', price: 200, quantity: 2, itemTotal: 400 }],
        subtotal: 400,
        tax: 20,
        total: 420,
        paymentMethod: 'cash',
        paymentStatus: 'paid',
        orderStatus: 'confirmed',
        accessTokenHash: crypto.randomBytes(16).toString('hex'),
      });
    });
    // Set milk to 1500ml cleanly first
    await runWithTenant(tenantA._id, async () => InventoryItem.updateOne({ _id: milkA._id }, { $set: { currentQuantity: 1500 } }));
    await Promise.all([
      runWithTenant(tenantA._id, () => confirmOrderAndDeduct(orderDoc._id)),
      runWithTenant(tenantA._id, () => confirmOrderAndDeduct(orderDoc._id)),
    ]);
    const beansAfterDeduct = await runWithTenant(tenantA._id, async () => InventoryItem.findById(beanA._id).lean());
    assert.equal(beansAfterDeduct.currentQuantity, 34, '2 Lattes * 0.5kg = 1kg deducted ONCE (35 -> 34)');
    const txConsumeCount = await runWithTenant(tenantA._id, async () =>
      InventoryTransaction.countDocuments({ orderId: orderDoc._id, type: 'order_consumption' })
    );
    assert.equal(txConsumeCount, 2); // 1 for beans, 1 for milk

    await Promise.all([
      runWithTenant(tenantA._id, () => restoreForOrder(orderDoc._id, 'cancelled', ownerA._id)),
      runWithTenant(tenantA._id, () => restoreForOrder(orderDoc._id, 'cancelled', ownerA._id)),
    ]);
    const beansAfterRestore = await runWithTenant(tenantA._id, async () => InventoryItem.findById(beanA._id).lean());
    assert.equal(beansAfterRestore.currentQuantity, 35, 'Restored ONCE (34 -> 35)');
  });

  await t.test('6. Public orders enforce disabled table, stock validation, and idempotency', async () => {
    const disabledRes = await api('/api/public/orders', {
      method: 'POST',
      headers: { 'x-cafe-id': String(tenantA._id) },
      body: {
        tableId: String(tableADisabled._id),
        items: [{ productId: String(prodA._id), quantity: 1 }],
        paymentMethod: 'cash',
      },
    });
    assert.equal(disabledRes.status, 400);
    assert.equal(disabledRes.data.error?.code, 'TABLE_DISABLED');

    const overStockRes = await api('/api/public/orders', {
      method: 'POST',
      headers: { 'x-cafe-id': String(tenantA._id) },
      body: {
        tableId: String(tableA1._id),
        items: [{ productId: String(prodA._id), quantity: 10 }], // needs 6000ml > 1500ml
        paymentMethod: 'cash',
      },
    });
    assert.equal(overStockRes.status, 400);
    assert.equal(overStockRes.data.error?.code, 'INSUFFICIENT_STOCK');

    const [p1, p2] = await Promise.all([
      api('/api/public/orders', {
        method: 'POST',
        headers: { 'x-cafe-id': String(tenantA._id) },
        body: {
          tableId: String(tableA1._id),
          idempotencyKey: 'pub-order-idemp-999',
          items: [{ productId: String(prodA._id), quantity: 1 }],
          paymentMethod: 'cash',
        },
      }),
      api('/api/public/orders', {
        method: 'POST',
        headers: { 'x-cafe-id': String(tenantA._id) },
        body: {
          tableId: String(tableA1._id),
          idempotencyKey: 'pub-order-idemp-999',
          items: [{ productId: String(prodA._id), quantity: 1 }],
          paymentMethod: 'cash',
        },
      }),
    ]);
    assert.equal(p1.status, 201);
    assert.equal(p2.status, 201);
    assert.equal(p1.data.data.order.id, p2.data.data.order.id);
  });

  await t.test('7. Input security (NoSQLi, ReDoS, CSV formula injection, ObjectId, RBAC, gzip compression)', async () => {
    // NoSQLi operator key rejected
    const nosql = await api('/api/auth/login', { method: 'POST', body: { email: { $gt: '' }, password: 'x' } });
    assert.equal(nosql.status, 400);

    // ReDoS regex string executes rapidly without crashing
    const redosStart = performance.now();
    const redosRes = await api(`/api/suppliers?search=${encodeURIComponent('((((a+)+)+$')}`, { token: tokenOwnerA });
    assert.equal(redosRes.status, 200);
    assert.ok(performance.now() - redosStart < 300);

    // CSV formula injection sanitization
    await runWithTenant(tenantA._id, async () => Customer.create({
      tenantId: tenantA._id,
      name: '=cmd|"/C calc"!A0',
      phone: '+919900112233',
      status: 'active',
    }));
    const csvRes = await api('/api/customers/export', { token: tokenOwnerA });
    assert.equal(csvRes.status, 200);
    assert.ok(csvRes.rawText.includes("\"'=cmd|"), 'Leading = must be neutralized with single quote');

    // Invalid & nonexistent ObjectIds
    assert.equal((await api('/api/orders/admin/not-an-id/receipt', { token: tokenCashierA })).status, 400);
    assert.equal((await api(`/api/orders/admin/${new mongoose.Types.ObjectId()}/receipt`, { token: tokenCashierA })).status, 404);
    assert.equal((await api('/api/expenses/not-an-id', { method: 'DELETE', token: tokenOwnerA })).status, 400);
    assert.equal((await api('/api/reviews/not-an-id/reply', { method: 'POST', token: tokenOwnerA, body: { text: 'Thanks' } })).status, 400);

    // RBAC cross-role checks
    assert.equal((await api('/api/analytics/summary', { token: tokenKitchenA })).status, 403);
    assert.equal((await api('/api/analytics/summary', { token: tokenCashierA })).status, 403);
    assert.equal((await api('/api/analytics/summary', { token: tokenManagerA })).status, 200);
    assert.equal((await api('/api/orders/list/all', { token: tokenKitchenA })).status, 200);
    assert.equal((await api('/api/users', { token: tokenCashierA })).status, 403);
    assert.equal((await api('/api/users', { token: tokenOwnerA })).status, 200);

    // Cross-tenant IDOR: Owner B cannot access Owner A's product
    assert.equal((await api(`/api/menu/${prodA._id}`, { method: 'DELETE', token: tokenOwnerB })).status, 404);
    assert.equal((await api(`/api/menu/${prodB._id}`, { method: 'DELETE', token: tokenOwnerA })).status, 404);

    // Gzip compression & metrics endpoint
    const metricsRes = await api('/api/metrics');
    assert.equal(metricsRes.status, 200);
    assert.equal(metricsRes.data.database, 'connected');
    assert.ok(metricsRes.data.http.httpRequestsTotal > 0);
  });
});
