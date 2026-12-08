import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = process.env.MONGO_TEST_URI || `mongodb://127.0.0.1:27017/cafe_reviews_admin_${process.pid}`;
process.env.JWT_SECRET = 'reviews-admin-test-jwt-secret-must-be-long';
process.env.TABLE_QR_SECRET = 'reviews-admin-test-qr-secret-must-be-long';
process.env.TENANT_DEFAULT_SLUG = 'velvetrosie';
process.env.TENANT_BASE_DOMAIN = 'saas.test';

const { default: Tenant } = await import('../models/Tenant.js');
const { default: Branch } = await import('../models/Branch.js');
const { default: User } = await import('../models/User.js');
const { default: Order } = await import('../models/Order.js');
const { default: Review } = await import('../models/Review.js');
const { createAccessToken } = await import('../utils/authTokens.js');
const { runWithTenant, runWithSystemTenantAccess } = await import('../utils/tenantContext.js');
const { createApp } = await import('../index.js');

test('Reviews API: Admin Café & Branch Resolution, Isolation, and Customer Submission', async (t) => {
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 3000 });
  await mongoose.connection.dropDatabase();

  const cafeA = await runWithSystemTenantAccess(() =>
    Tenant.create({
      name: 'VelvetRosie',
      slug: 'velvetrosie',
      status: 'active',
      plan: 'pro',
      settings: { cafeName: 'VelvetRosie' },
    })
  );

  const cafeB = await runWithSystemTenantAccess(() =>
    Tenant.create({
      name: 'Other Cafe',
      slug: 'othercafe',
      status: 'active',
      plan: 'pro',
      settings: { cafeName: 'Other Cafe' },
    })
  );

  let mainBranchA;
  let secondBranchA;
  let ownerA;
  let kitchenA;
  let ownerB;
  let orderMainA;
  let orderSecondA;
  let orderB;

  await runWithTenant(cafeA._id, async () => {
    mainBranchA = await Branch.create({
      tenantId: cafeA._id,
      name: 'VelvetRosie (Main Branch)',
      code: 'MAIN-01',
      isMain: true,
      active: true,
    });
    secondBranchA = await Branch.create({
      tenantId: cafeA._id,
      name: 'VelvetRosie Downtown',
      code: 'DT-02',
      isMain: false,
      active: true,
    });
    ownerA = await User.create({
      name: 'Velvet Owner',
      email: 'owner@velvetrosie.test',
      password: 'Password123!',
      role: 'owner',
    });
    kitchenA = await User.create({
      name: 'Velvet Kitchen',
      email: 'kitchen@velvetrosie.test',
      password: 'Password123!',
      role: 'kitchen',
    });
    orderMainA = await Order.create({
      tenantId: cafeA._id,
      branchId: mainBranchA._id,
      orderType: 'dine_in',
      tableNumber: 4,
      items: [{ name: 'Cortado', price: 180, quantity: 1, itemTotal: 180 }],
      subtotal: 180,
      tax: 9,
      total: 189,
      paymentMethod: 'cash',
      orderStatus: 'completed',
    });
    orderSecondA = await Order.create({
      tenantId: cafeA._id,
      branchId: secondBranchA._id,
      orderType: 'dine_in',
      tableNumber: 9,
      items: [{ name: 'Cold Brew', price: 220, quantity: 1, itemTotal: 220 }],
      subtotal: 220,
      tax: 11,
      total: 231,
      paymentMethod: 'cash',
      orderStatus: 'completed',
    });
  });

  await runWithTenant(cafeB._id, async () => {
    ownerB = await User.create({
      name: 'Other Owner',
      email: 'owner@othercafe.test',
      password: 'Password123!',
      role: 'owner',
    });
    orderB = await Order.create({
      tenantId: cafeB._id,
      orderType: 'dine_in',
      tableNumber: 2,
      items: [{ name: 'Chai', price: 90, quantity: 1, itemTotal: 90 }],
      subtotal: 90,
      tax: 4.5,
      total: 94.5,
      paymentMethod: 'cash',
      orderStatus: 'completed',
    });
  });

  const tokenOwnerA = createAccessToken(ownerA._id, cafeA._id);
  const tokenKitchenA = createAccessToken(kitchenA._id, cafeA._id);
  const tokenOwnerB = createAccessToken(ownerB._id, cafeB._id);

  const server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  await t.test('Authenticated admin gets HTTP 200 and empty array (no 404, no fake 5.0) without table QR', async () => {
    const res = await fetch(`${baseUrl}/api/reviews`, {
      headers: { Authorization: `Bearer ${tokenOwnerA}` },
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.success, true);
    assert.deepEqual(body.reviews, []);
    assert.equal(body.stats.totalReviews, 0);
    assert.equal(body.stats.overall, 0);
    assert.equal(body.data.statistics.averageRating, 0);
    assert.deepEqual(body.data.statistics.ratingDistribution, { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 });
  });

  await t.test('Customer submits reviews -> Admin fetches café & branch-scoped reviews, stats, and rating filter', async () => {
    const submit1 = await fetch(`${baseUrl}/api/reviews?cafe=velvetrosie`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId: String(orderMainA._id),
        foodRating: 5,
        serviceRating: 5,
        ambienceRating: 5,
        customerName: 'Aarav Mehta',
        comment: 'Best cortado in town!',
      }),
    });
    assert.equal(submit1.status, 201);

    const submit2 = await fetch(`${baseUrl}/api/reviews?cafe=velvetrosie`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId: String(orderSecondA._id),
        foodRating: 3,
        serviceRating: 3,
        ambienceRating: 3,
        customerName: 'Riya Patel',
        comment: 'Good cold brew, slightly busy.',
      }),
    });
    assert.equal(submit2.status, 201);

    const submitB = await fetch(`${baseUrl}/api/reviews?cafe=othercafe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId: String(orderB._id),
        foodRating: 4,
        serviceRating: 4,
        ambienceRating: 4,
        customerName: 'Cafe B Guest',
        comment: 'Nice chai.',
      }),
    });
    assert.equal(submitB.status, 201);

    // Fetch all VelvetRosie reviews
    const allRes = await fetch(`${baseUrl}/api/reviews?cafeId=${cafeA._id}`, {
      headers: { Authorization: `Bearer ${tokenOwnerA}` },
    });
    assert.equal(allRes.status, 200);
    const allData = await allRes.json();
    assert.equal(allData.reviews.length, 2);
    assert.equal(allData.stats.totalReviews, 2);
    assert.equal(allData.stats.overall, 4);
    assert.deepEqual(allData.stats.ratingDistribution, { 1: 0, 2: 0, 3: 1, 4: 0, 5: 1 });
    assert.ok(allData.reviews.every((r) => r.customerName !== 'Cafe B Guest'));

    // Branch filtering: Main Branch only
    const mainRes = await fetch(`${baseUrl}/api/reviews?cafeId=${cafeA._id}&branchId=${mainBranchA._id}`, {
      headers: {
        Authorization: `Bearer ${tokenOwnerA}`,
        'X-Branch-Id': String(mainBranchA._id),
      },
    });
    assert.equal(mainRes.status, 200);
    const mainData = await mainRes.json();
    assert.equal(mainData.reviews.length, 1);
    assert.equal(mainData.reviews[0].customerName, 'Aarav Mehta');
    assert.equal(mainData.reviews[0].tableNumber, 4);
    assert.equal(mainData.reviews[0].rating, 5);

    // Star filter: 3 stars
    const starRes = await fetch(`${baseUrl}/api/reviews?cafeId=${cafeA._id}&rating=3`, {
      headers: { Authorization: `Bearer ${tokenOwnerA}` },
    });
    assert.equal(starRes.status, 200);
    const starData = await starRes.json();
    assert.equal(starData.reviews.length, 1);
    assert.equal(starData.reviews[0].customerName, 'Riya Patel');
  });

  await t.test('Security & error handling: cross-tenant, unauthorized role, invalid token, and invalid cafeId', async () => {
    // Owner B trying to access Cafe A via ?cafeId=cafeA._id -> blocked (404)
    const crossTenant = await fetch(`${baseUrl}/api/reviews?cafeId=${cafeA._id}`, {
      headers: { Authorization: `Bearer ${tokenOwnerB}` },
    });
    assert.equal(crossTenant.status, 404);

    // Non-manager/owner role (kitchen) -> 403 Forbidden
    const forbidden = await fetch(`${baseUrl}/api/reviews`, {
      headers: { Authorization: `Bearer ${tokenKitchenA}` },
    });
    assert.equal(forbidden.status, 403);

    // Invalid Bearer token -> 401 Unauthorized (NOT 404 Café not found)
    const invalidToken = await fetch(`${baseUrl}/api/reviews`, {
      headers: { Authorization: 'Bearer invalid.jwt.token' },
    });
    assert.equal(invalidToken.status, 401);

    // Invalid cafeId -> 404 TENANT_NOT_FOUND
    const badCafe = await fetch(`${baseUrl}/api/reviews?cafeId=${new mongoose.Types.ObjectId()}`, {
      headers: { Authorization: `Bearer ${tokenOwnerA}` },
    });
    assert.equal(badCafe.status, 404);

    // Unauthenticated customer without cafe slug/QR -> 404 TENANT_NOT_FOUND
    const noSlugCustomer = await fetch(`${baseUrl}/api/reviews`);
    assert.equal(noSlugCustomer.status, 404);
  });

  await t.test('Management reply returns ownerReply and persists cleanly', async () => {
    const listRes = await fetch(`${baseUrl}/api/reviews?cafeId=${cafeA._id}&branchId=${mainBranchA._id}`, {
      headers: { Authorization: `Bearer ${tokenOwnerA}` },
    });
    const listBody = await listRes.json();
    const targetReviewId = listBody.reviews[0]._id;

    const replyRes = await fetch(`${baseUrl}/api/reviews/${targetReviewId}/reply`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenOwnerA}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text: 'Thank you Aarav!' }),
    });
    assert.equal(replyRes.status, 200);
    const replyBody = await replyRes.json();
    assert.equal(replyBody.review.ownerReply.text, 'Thank you Aarav!');
  });
});
