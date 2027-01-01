import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = process.env.MONGO_TEST_URI || `mongodb://127.0.0.1:27017/cafe_multi_isolation_${process.pid}`;
process.env.JWT_SECRET = 'multi-cafe-isolation-test-jwt-secret-min-32-chars';
process.env.TABLE_QR_SECRET = 'multi-cafe-isolation-test-qr-secret-min-32-chars';
process.env.TENANT_CREDENTIALS_ENCRYPTION_KEY = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';

const { createApp } = await import('../index.js');
const { initSocketServer, closeSocketServer } = await import('../services/socketServer.js');
const { default: Tenant } = await import('../models/Tenant.js');
const { default: User } = await import('../models/User.js');
const { default: CafeMember, syncCafeMemberForUser } = await import('../models/CafeMember.js');
const { default: Category } = await import('../models/Category.js');
const { default: Product } = await import('../models/Product.js');
const { default: Table } = await import('../models/Table.js');
const { default: Order } = await import('../models/Order.js');
const { default: Customer } = await import('../models/Customer.js');
const { runWithTenant, runWithSystemTenantAccess } = await import('../utils/tenantContext.js');

const extractCookie = (res, name) => {
  const raw = res.headers.get('set-cookie') || '';
  const match = raw.match(new RegExp(`${name}=([^;]+)`));
  return match ? `${name}=${match[1]}` : '';
};

const apiCall = async (baseUrl, path, { method = 'GET', token = '', cookie = '', headers = {}, body } = {}) => {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...headers,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, headers: res.headers, data };
};

test('MULTI-TENANT CAFE ISOLATION, AUTHENTICATION & DYNAMIC BRANDING SUITE', async (t) => {
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 5000 });
  await mongoose.connection.dropDatabase();

  const app = createApp();
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  initSocketServer(server, { isAllowedOrigin: app.locals.isAllowedOrigin });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  t.after(async () => {
    await closeSocketServer();
    await new Promise((resolve) => server.close(resolve));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  // Helper to provision a café with owner, category, product, table, customer, order
  const createCafeFixture = async ({ name, slug, ownerEmail, password, theme, itemName, itemPrice, customerPhone }) => {
    const createRes = await apiCall(baseUrl, '/api/cafes', {
      method: 'POST',
      body: { name, ownerEmail },
    });
    assert.equal(createRes.status, 201, `Failed creating ${name}: ${JSON.stringify(createRes.data)}`);
    const cafeId = createRes.data.data.cafe.id;

    const fixtures = await runWithSystemTenantAccess(async () => {
      const tenant = await Tenant.findByIdAndUpdate(
        cafeId,
        {
          $set: {
            slug,
            'branding.theme': theme,
            'settings.cafeName': name,
            'branding.cafeDisplayName': name,
          },
        },
        { new: true }
      );
      const owner = await User.create({
        tenantId: tenant._id,
        name: `${name} Owner`,
        email: ownerEmail,
        password,
        role: 'owner',
        status: 'active',
        active: true,
      });
      await syncCafeMemberForUser(owner, { isDefault: true });

      return runWithTenant(tenant._id, async () => {
        const category = await Category.create({ name: `${name} Specials`, icon: '☕', active: true });
        const product = await Product.create({
          name: itemName,
          price: itemPrice,
          category: category._id,
          available: true,
        });
        const table = await Table.create({ tableNumber: 1, label: 'Table 1', seats: 4, active: true });
        const customer = await Customer.create({ name: `${name} Guest`, phone: customerPhone });
        const order = await Order.create({
          tableNumber: 1,
          customer: { customerId: customer._id, name: customer.name, phone: customer.phone },
          items: [{ product: product._id, name: product.name, price: itemPrice, quantity: 1, itemTotal: itemPrice }],
          subtotal: itemPrice,
          tax: Math.round(itemPrice * 0.05 * 100) / 100,
          total: Math.round(itemPrice * 1.05 * 100) / 100,
          paymentMethod: 'cash',
          paymentStatus: 'paid',
          orderStatus: 'pending',
          idempotencyKey: `seed-${slug}-${Date.now()}`,
          accessTokenHash: `hash-${slug}`,
        });
        return { tenant, owner, category, product, table, customer, order };
      });
    });

    return fixtures;
  };

  const cafeA = await createCafeFixture({
    name: 'Royal Cafe',
    slug: 'royal-cafe',
    ownerEmail: 'ownerA@example.com',
    password: 'Password123!',
    theme: 'ocean',
    itemName: 'Royal Gold Latte',
    itemPrice: 250,
    customerPhone: '9800000001',
  });

  const cafeB = await createCafeFixture({
    name: 'Velvet Cafe',
    slug: 'velvet-cafe',
    ownerEmail: 'ownerB@example.com',
    password: 'Password123!',
    theme: 'rose',
    itemName: 'Velvet Berry Mocha',
    itemPrice: 310,
    customerPhone: '9800000002',
  });

  const cafeC = await createCafeFixture({
    name: 'Urban Coffee',
    slug: 'urban-coffee',
    ownerEmail: 'ownerC@example.com',
    password: 'Password123!',
    theme: 'sunset',
    itemName: 'Urban Cold Brew',
    itemPrice: 190,
    customerPhone: '9800000003',
  });

  await t.test('Scenario 1: Register & login sequentially (Cafe A -> logout -> Cafe B) with isolated branding and data', async () => {
    // Unauthenticated requests must return 401
    const unauthProfile = await apiCall(baseUrl, '/api/cafe/profile');
    assert.equal(unauthProfile.status, 401);

    // Login as Cafe A
    const loginA = await apiCall(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'ownerA@example.com', password: 'Password123!' },
    });
    assert.equal(loginA.status, 200);
    assert.equal(loginA.data.user.tenantName, 'Royal Cafe');
    assert.equal(loginA.data.user.tenant.branding.theme, 'ocean');
    assert.ok(loginA.data.refreshToken);

    const profileA = await apiCall(baseUrl, '/api/cafe/profile', { token: loginA.data.token });
    assert.equal(profileA.status, 200);
    assert.equal(profileA.data.cafe.name, 'Royal Cafe');
    assert.match(profileA.headers.get('cache-control') || '', /no-store/i);

    const dashA = await apiCall(baseUrl, '/api/cafe/dashboard', { token: loginA.data.token });
    assert.equal(dashA.status, 200);
    assert.equal(dashA.data.dashboardTitle, 'Royal Cafe Admin');

    const productsA = await apiCall(baseUrl, '/api/menu', { token: loginA.data.token });
    assert.equal(productsA.status, 200);
    assert.ok(productsA.data.products.some((p) => p.name === 'Royal Gold Latte'));
    assert.ok(!productsA.data.products.some((p) => p.name === 'Velvet Berry Mocha'));

    // Logout Cafe A
    const logoutA = await apiCall(baseUrl, '/api/auth/logout', {
      method: 'POST',
      body: { refreshToken: loginA.data.refreshToken },
    });
    assert.equal(logoutA.status, 200);

    // Login as Cafe B
    const loginB = await apiCall(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'ownerB@example.com', password: 'Password123!' },
    });
    assert.equal(loginB.status, 200);
    assert.equal(loginB.data.user.tenantName, 'Velvet Cafe');
    assert.equal(loginB.data.user.tenant.branding.theme, 'rose');

    const dashB = await apiCall(baseUrl, '/api/cafe/dashboard', { token: loginB.data.token });
    assert.equal(dashB.status, 200);
    assert.equal(dashB.data.dashboardTitle, 'Velvet Cafe Admin');

    const productsB = await apiCall(baseUrl, '/api/menu', { token: loginB.data.token });
    assert.equal(productsB.status, 200);
    assert.ok(productsB.data.products.some((p) => p.name === 'Velvet Berry Mocha'));
    assert.ok(!productsB.data.products.some((p) => p.name === 'Royal Gold Latte'));
  });

  await t.test('Scenario 2 & 5: Simultaneous multi-owner sessions, independent refresh tokens, and logout isolation', async () => {
    const loginA = await apiCall(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'ownerA@example.com', password: 'Password123!' },
    });
    const loginB = await apiCall(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'ownerB@example.com', password: 'Password123!' },
    });
    const loginC = await apiCall(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'ownerC@example.com', password: 'Password123!' },
    });
    assert.equal(loginA.status, 200);
    assert.equal(loginB.status, 200);
    assert.equal(loginC.status, 200);

    // Concurrent dashboard & profile reads across all 3 owners
    const [pA, pB, pC] = await Promise.all([
      apiCall(baseUrl, '/api/cafe/dashboard', { token: loginA.data.token }),
      apiCall(baseUrl, '/api/cafe/dashboard', { token: loginB.data.token }),
      apiCall(baseUrl, '/api/cafe/dashboard', { token: loginC.data.token }),
    ]);
    assert.equal(pA.data.dashboardTitle, 'Royal Cafe Admin');
    assert.equal(pB.data.dashboardTitle, 'Velvet Cafe Admin');
    assert.equal(pC.data.dashboardTitle, 'Urban Coffee Admin');

    // Cookie mismatch protection: Tab A (expectedUserId = ownerA) sending Tab B's cookie MUST fail with 401 SESSION_MISMATCH
    const cookieB = extractCookie(
      await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'ownerB@example.com', password: 'Password123!' }),
      }),
      'brewhaus_refresh_token'
    );
    const hijackedRefresh = await apiCall(baseUrl, '/api/auth/refresh', {
      method: 'POST',
      cookie: cookieB,
      body: { expectedUserId: String(cafeA.owner._id) },
    });
    assert.equal(hijackedRefresh.status, 401);
    assert.equal(hijackedRefresh.data.code, 'SESSION_MISMATCH');

    // Per-tab refresh token for Owner A rotates cleanly even while Owner B is active
    const refreshA = await apiCall(baseUrl, '/api/auth/refresh', {
      method: 'POST',
      body: { refreshToken: loginA.data.refreshToken, expectedUserId: String(cafeA.owner._id) },
    });
    assert.equal(refreshA.status, 200);
    assert.equal(refreshA.data.user.tenantName, 'Royal Cafe');
    assert.ok(refreshA.data.refreshToken);

    // Logging out Owner A does NOT log out Owner B or revoke Owner B's refresh token
    await apiCall(baseUrl, '/api/auth/logout', {
      method: 'POST',
      body: { refreshToken: refreshA.data.refreshToken },
    });

    const refreshB = await apiCall(baseUrl, '/api/auth/refresh', {
      method: 'POST',
      body: { refreshToken: loginB.data.refreshToken, expectedUserId: String(cafeB.owner._id) },
    });
    assert.equal(refreshB.status, 200);
    assert.equal(refreshB.data.user.tenantName, 'Velvet Cafe');
  });

  await t.test('Scenario 3: Cross-cafe access audit (orders, products, customers, settings, analytics, headers, logos)', async () => {
    const loginA = await apiCall(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'ownerA@example.com', password: 'Password123!' },
    });
    const tokenA = loginA.data.token;

    // 1. Cross-cafe order access via ID -> rejected
    const crossOrderUpdate = await apiCall(baseUrl, `/api/orders/${cafeB.order._id}/status`, {
      method: 'PUT',
      token: tokenA,
      body: { orderStatus: 'preparing' },
    });
    assert.ok([403, 404].includes(crossOrderUpdate.status));

    // 2. Spoofed X-Cafe-ID / X-Tenant-Id headers -> 403 CAFE_ACCESS_DENIED on cafe/admin endpoints
    const spoofProfile = await apiCall(baseUrl, '/api/cafe/profile', {
      token: tokenA,
      headers: { 'X-Cafe-ID': String(cafeB.tenant._id) },
    });
    assert.equal(spoofProfile.status, 403);
    assert.equal(spoofProfile.data.error.code, 'CAFE_ACCESS_DENIED');

    const spoofAdminOrders = await apiCall(baseUrl, '/api/admin/orders', {
      token: tokenA,
      headers: { 'X-Cafe-ID': String(cafeB.tenant._id) },
    });
    assert.equal(spoofAdminOrders.status, 403);

    // 3. Cross-cafe product modification / deletion -> 404
    const crossProdEdit = await apiCall(baseUrl, `/api/menu/${cafeB.product._id}`, {
      method: 'PUT',
      token: tokenA,
      body: { price: 1 },
    });
    assert.equal(crossProdEdit.status, 404);

    const crossProdDelete = await apiCall(baseUrl, `/api/menu/${cafeB.product._id}`, {
      method: 'DELETE',
      token: tokenA,
    });
    assert.equal(crossProdDelete.status, 404);

    // 4. Cross-cafe customer read/update -> 404
    const crossCustomer = await apiCall(baseUrl, `/api/customers/${cafeB.customer._id}`, {
      token: tokenA,
    });
    assert.equal(crossCustomer.status, 404);

    // 5. Cross-cafe settings / analytics spoofing -> rejected
    const crossSettings = await apiCall(baseUrl, '/api/tenant/settings', {
      token: tokenA,
      headers: { 'X-Tenant-Id': String(cafeB.tenant._id) },
    });
    assert.ok([403, 404].includes(crossSettings.status));

    const crossAnalytics = await apiCall(baseUrl, '/api/analytics/summary', {
      token: tokenA,
      headers: { 'X-Tenant-Id': String(cafeB.tenant._id) },
    });
    assert.ok([403, 404].includes(crossAnalytics.status));

    // 6. Cross-cafe logo asset attachment -> 403 CROSS_TENANT_ASSET_FORBIDDEN
    const hijackLogo = await apiCall(baseUrl, '/api/cafes/current/logo', {
      method: 'PUT',
      token: tokenA,
      body: {
        logoConfig: {
          type: 'custom',
          imageUrl: `/uploads/logos/${cafeB.tenant._id}/secret-logo.png`,
        },
      },
    });
    assert.equal(hijackLogo.status, 403);
    assert.equal(hijackLogo.data.error.code, 'CROSS_TENANT_ASSET_FORBIDDEN');

    // Verify Cafe B's product was untouched
    const verifyProdB = await runWithTenant(cafeB.tenant._id, async () => await Product.findById(cafeB.product._id).lean());
    assert.equal(verifyProdB.price, 310);
  });

  await t.test('Scenario 4: Updating Cafe A branding & logo leaves Cafe B completely unchanged', async () => {
    const loginA = await apiCall(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'ownerA@example.com', password: 'Password123!' },
    });
    const loginB = await apiCall(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'ownerB@example.com', password: 'Password123!' },
    });

    const updateA = await apiCall(baseUrl, '/api/cafes/current/branding', {
      method: 'PUT',
      token: loginA.data.token,
      body: {
        cafeDisplayName: 'Royal Cafe Roasters',
        theme: 'purple',
        tagline: 'Handcrafted Single Origin',
      },
    });
    assert.equal(updateA.status, 200);
    assert.equal(updateA.data.branding.cafeDisplayName, 'Royal Cafe Roasters');
    assert.equal(updateA.data.branding.theme, 'purple');

    // Cafe B branding remains untouched
    const brandingB = await apiCall(baseUrl, '/api/cafes/current/branding', {
      token: loginB.data.token,
    });
    assert.equal(brandingB.status, 200);
    assert.equal(brandingB.data.branding.cafeDisplayName, 'Velvet Cafe');
    assert.equal(brandingB.data.branding.theme, 'rose');
  });

  await t.test('Scenario 5: Multi-cafe owner login shows authorized cafe selector & enforces membership on switch', async () => {
    // Give multiOwner@example.com membership in both Cafe A and Cafe B (NOT Cafe C)
    await runWithSystemTenantAccess(async () => {
      const userInA = await User.create({
        tenantId: cafeA.tenant._id,
        name: 'Multi Owner',
        email: 'multi@example.com',
        password: 'Password123!',
        role: 'owner',
        status: 'active',
        active: true,
      });
      const userInB = await User.create({
        tenantId: cafeB.tenant._id,
        name: 'Multi Owner',
        email: 'multi@example.com',
        password: 'Password123!',
        role: 'manager',
        status: 'active',
        active: true,
      });
      await syncCafeMemberForUser(userInA);
      await syncCafeMemberForUser(userInB);
    });

    // Login without cafeId -> returns requiresCafeSelection with ONLY Cafe A and Cafe B
    const multiLogin = await apiCall(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'multi@example.com', password: 'Password123!' },
    });
    assert.equal(multiLogin.status, 200);
    assert.equal(multiLogin.data.requiresCafeSelection, true);
    assert.ok(multiLogin.data.selectionToken);
    const cafeIds = multiLogin.data.cafes.map((c) => c.id);
    assert.ok(cafeIds.includes(String(cafeA.tenant._id)));
    assert.ok(cafeIds.includes(String(cafeB.tenant._id)));
    assert.ok(!cafeIds.includes(String(cafeC.tenant._id)));

    // Attempting to select unauthorized Cafe C -> 403 CAFE_ACCESS_DENIED
    const deniedSelect = await apiCall(baseUrl, '/api/auth/select-cafe', {
      method: 'POST',
      body: { selectionToken: multiLogin.data.selectionToken, cafeId: String(cafeC.tenant._id) },
    });
    assert.equal(deniedSelect.status, 403);

    // Selecting authorized Cafe A -> scoped to Royal Cafe Roasters
    const selectedA = await apiCall(baseUrl, '/api/auth/select-cafe', {
      method: 'POST',
      body: { selectionToken: multiLogin.data.selectionToken, cafeId: String(cafeA.tenant._id) },
    });
    assert.equal(selectedA.status, 200);
    assert.equal(String(selectedA.data.user.tenantId), String(cafeA.tenant._id));
    assert.equal(selectedA.data.user.tenantName, 'Royal Cafe Roasters');

    // Switching to authorized Cafe B -> scoped to Velvet Cafe
    const switchedB = await apiCall(baseUrl, '/api/auth/switch-cafe', {
      method: 'POST',
      token: selectedA.data.token,
      body: { cafeId: String(cafeB.tenant._id) },
    });
    assert.equal(switchedB.status, 200);
    assert.equal(String(switchedB.data.user.tenantId), String(cafeB.tenant._id));
    assert.equal(switchedB.data.user.tenantName, 'Velvet Cafe');

    // Switching to unauthorized Cafe C -> 403 CAFE_ACCESS_DENIED
    const deniedSwitch = await apiCall(baseUrl, '/api/auth/switch-cafe', {
      method: 'POST',
      token: switchedB.data.token,
      body: { cafeId: String(cafeC.tenant._id) },
    });
    assert.equal(deniedSwitch.status, 403);
  });

  await t.test('Scenario 6: Simultaneous order creation and status updates stay strictly isolated per cafe', async () => {
    const [loginA, loginB] = await Promise.all([
      apiCall(baseUrl, '/api/auth/login', { method: 'POST', body: { email: 'ownerA@example.com', password: 'Password123!' } }),
      apiCall(baseUrl, '/api/auth/login', { method: 'POST', body: { email: 'ownerB@example.com', password: 'Password123!' } }),
    ]);

    const [posA, posB] = await Promise.all([
      apiCall(baseUrl, '/api/pos/orders', {
        method: 'POST',
        token: loginA.data.token,
        body: {
          orderType: 'counter',
          paymentMethod: 'cash',
          sendToKitchen: true,
          items: [{ productId: String(cafeA.product._id), quantity: 2 }],
        },
      }),
      apiCall(baseUrl, '/api/pos/orders', {
        method: 'POST',
        token: loginB.data.token,
        body: {
          orderType: 'counter',
          paymentMethod: 'cash',
          sendToKitchen: true,
          items: [{ productId: String(cafeB.product._id), quantity: 1 }],
        },
      }),
    ]);

    assert.equal(posA.status, 201, JSON.stringify(posA.data));
    assert.equal(posB.status, 201, JSON.stringify(posB.data));

    const orderAId = posA.data.order._id;
    const orderBId = posB.data.order._id;

    // Update both orders simultaneously
    const [updA, updB] = await Promise.all([
      apiCall(baseUrl, `/api/orders/${orderAId}/status`, {
        method: 'PUT',
        token: loginA.data.token,
        body: { orderStatus: 'preparing' },
      }),
      apiCall(baseUrl, `/api/orders/${orderBId}/status`, {
        method: 'PUT',
        token: loginB.data.token,
        body: { orderStatus: 'preparing' },
      }),
    ]);
    assert.equal(updA.status, 200);
    assert.equal(updB.status, 200);

    // Fetch order lists for both cafes and verify zero cross-contamination
    const [listA, listB] = await Promise.all([
      apiCall(baseUrl, '/api/orders', { token: loginA.data.token }),
      apiCall(baseUrl, '/api/orders', { token: loginB.data.token }),
    ]);

    const idsA = listA.data.orders.map((o) => String(o._id));
    const idsB = listB.data.orders.map((o) => String(o._id));

    assert.ok(idsA.includes(String(orderAId)));
    assert.ok(!idsA.includes(String(orderBId)));
    assert.ok(idsB.includes(String(orderBId)));
    assert.ok(!idsB.includes(String(orderAId)));
  });
});
