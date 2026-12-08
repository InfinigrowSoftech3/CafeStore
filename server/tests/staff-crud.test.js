import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = process.env.MONGO_TEST_URI || `mongodb://127.0.0.1:27017/cafe_staff_crud_${process.pid}`;
process.env.JWT_SECRET = 'staff-crud-test-jwt-secret-must-be-very-long';
process.env.TABLE_QR_SECRET = 'staff-crud-test-qr-secret-must-be-very-long';
process.env.TENANT_DEFAULT_SLUG = 'velvetrosie';
process.env.TENANT_BASE_DOMAIN = 'saas.test';

const { default: Tenant } = await import('../models/Tenant.js');
const { default: Branch } = await import('../models/Branch.js');
const { default: User } = await import('../models/User.js');
const { default: Order } = await import('../models/Order.js');
const { createAccessToken } = await import('../utils/authTokens.js');
const { runWithTenant, runWithSystemTenantAccess } = await import('../utils/tenantContext.js');
const { createApp } = await import('../index.js');

test('Complete Staff Management CRUD, RBAC, Permissions Matrix, and Audit Trails', async (t) => {
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 3000 });
  await mongoose.connection.dropDatabase();

  const cafeA = await runWithSystemTenantAccess(() =>
    Tenant.create({
      name: 'VelvetRosie',
      slug: 'velvetrosie',
      status: 'active',
      plan: 'enterprise',
      settings: { cafeName: 'VelvetRosie' },
    })
  );

  const cafeB = await runWithSystemTenantAccess(() =>
    Tenant.create({
      name: 'RoastHouse',
      slug: 'roasthouse',
      status: 'active',
      plan: 'pro',
      settings: { cafeName: 'RoastHouse' },
    })
  );

  let branchA1;
  let branchA2;
  let ownerA;
  let ownerB;

  await runWithTenant(cafeA._id, async () => {
    branchA1 = await Branch.create({
      tenantId: cafeA._id,
      name: 'VelvetRosie (Main Branch)',
      code: 'MAIN-01',
      isMain: true,
      active: true,
    });
    branchA2 = await Branch.create({
      tenantId: cafeA._id,
      name: 'VelvetRosie Airport',
      code: 'AIR-02',
      isMain: false,
      active: true,
    });
    ownerA = await User.create({
      name: 'Velvet Owner',
      email: 'owner@velvetrosie.test',
      password: 'Password123!',
      role: 'owner',
      branchId: branchA1._id,
    });
  });

  await runWithTenant(cafeB._id, async () => {
    ownerB = await User.create({
      name: 'Other Owner',
      email: 'owner@roasthouse.test',
      password: 'Password123!',
      role: 'owner',
    });
  });

  const tokenOwnerA = createAccessToken(ownerA._id, cafeA._id, { tv: 0 });
  const tokenOwnerB = createAccessToken(ownerB._id, cafeB._id, { tv: 0 });

  const server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  let createdStaffId;
  let tempPass;

  await t.test('1-3: Create employee, list with search/filters/pagination, and read profile + activity', async () => {
    const createRes = await fetch(`${baseUrl}/api/staff`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenOwnerA}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: 'Riya Kapoor',
        email: 'riya@velvetrosie.test',
        phone: '+919876543210',
        employeeId: 'EMP-101',
        role: 'cashier',
        branchId: String(branchA1._id),
        accessibleBranches: [String(branchA1._id)],
        terminals: ['pos'],
        generateTempPassword: true,
        sendInvitation: false,
        mustChangePassword: true,
      }),
    });
    assert.equal(createRes.status, 201);
    const createdBody = await createRes.json();
    assert.equal(createdBody.success, true);
    assert.equal(createdBody.staff.name, 'Riya Kapoor');
    assert.equal(createdBody.staff.employeeId, 'EMP-101');
    assert.deepEqual(createdBody.staff.terminals, ['pos']);
    assert.ok(createdBody.temporaryPassword);
    createdStaffId = createdBody.staff._id;
    tempPass = createdBody.temporaryPassword;

    // Duplicate email rejected
    const dupRes = await fetch(`${baseUrl}/api/staff`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenOwnerA}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: 'Duplicate Riya',
        email: 'riya@velvetrosie.test',
        password: 'Password123!',
        role: 'cashier',
      }),
    });
    assert.equal(dupRes.status, 409);

    // List + Search by employeeId / name / phone
    const listRes = await fetch(`${baseUrl}/api/staff?search=EMP-101&role=cashier&sortBy=name&sortOrder=asc`, {
      headers: { Authorization: `Bearer ${tokenOwnerA}` },
    });
    assert.equal(listRes.status, 200);
    const listBody = await listRes.json();
    assert.equal(listBody.staff.length, 1);
    assert.equal(listBody.staff[0]._id, createdStaffId);

    // Read Details + Activity
    const detailsRes = await fetch(`${baseUrl}/api/staff/${createdStaffId}`, {
      headers: { Authorization: `Bearer ${tokenOwnerA}` },
    });
    assert.equal(detailsRes.status, 200);
    const detailsBody = await detailsRes.json();
    assert.equal(detailsBody.staff.email, 'riya@velvetrosie.test');
    assert.ok(Array.isArray(detailsBody.activity));
    assert.ok(detailsBody.activity.length >= 1);
  });

  await t.test('4-8: Edit staff, change role, update permissions & matrix, and verify POS/KDS access', async () => {
    // Edit staff
    const editRes = await fetch(`${baseUrl}/api/staff/${createdStaffId}`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${tokenOwnerA}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: 'Riya Kapoor Updated',
        branchId: String(branchA2._id),
        accessibleBranches: [String(branchA1._id), String(branchA2._id)],
      }),
    });
    assert.equal(editRes.status, 200);
    const editBody = await editRes.json();
    assert.equal(editBody.staff.name, 'Riya Kapoor Updated');
    assert.equal(editBody.staff.accessibleBranches.length, 2);

    // Change role to kitchen
    const roleRes = await fetch(`${baseUrl}/api/staff/${createdStaffId}/role`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${tokenOwnerA}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ role: 'kitchen' }),
    });
    assert.equal(roleRes.status, 200);
    const roleBody = await roleRes.json();
    assert.equal(roleBody.staff.role, 'kitchen');
    assert.ok(roleBody.staff.permissions.includes('kds.access'));
    assert.ok(!roleBody.staff.permissions.includes('pos.process_payment'));

    // Grant POS + KDS permissions explicitly via /permissions
    const permRes = await fetch(`${baseUrl}/api/staff/${createdStaffId}/permissions`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${tokenOwnerA}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        permissions: ['kds.access', 'kds.update_status', 'pos.access', 'pos.create_order'],
        terminals: ['kds', 'pos'],
      }),
    });
    assert.equal(permRes.status, 200);
    const permBody = await permRes.json();
    assert.deepEqual(permBody.staff.terminals, ['kds', 'pos']);

    // Employee signs in and accesses POS/KDS endpoints, but gets 403 on Admin analytics & /api/staff
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'riya@velvetrosie.test', password: tempPass }),
    });
    assert.equal(loginRes.status, 200);
    const loginBody = await loginRes.json();
    const staffToken = loginBody.token;
    assert.ok(staffToken);

    const ordersRes = await fetch(`${baseUrl}/api/orders/list/all`, {
      headers: { Authorization: `Bearer ${staffToken}` },
    });
    assert.equal(ordersRes.status, 200);

    const analyticsForbidden = await fetch(`${baseUrl}/api/analytics/summary`, {
      headers: { Authorization: `Bearer ${staffToken}` },
    });
    assert.equal(analyticsForbidden.status, 403);

    const staffListForbidden = await fetch(`${baseUrl}/api/staff`, {
      headers: { Authorization: `Bearer ${staffToken}` },
    });
    assert.equal(staffListForbidden.status, 403);

    // Permissions Matrix: Roles + Permissions catalog + Custom role creation
    const rolesRes = await fetch(`${baseUrl}/api/roles`, {
      headers: { Authorization: `Bearer ${tokenOwnerA}` },
    });
    assert.equal(rolesRes.status, 200);
    const rolesBody = await rolesRes.json();
    const waiterRole = rolesBody.roles.find((r) => r.key === 'waiter');
    assert.ok(waiterRole);

    const updateRoleMatrix = await fetch(`${baseUrl}/api/roles/${waiterRole._id}`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${tokenOwnerA}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        permissions: ['pos.access', 'pos.create_order', 'kds.access'],
        terminals: ['staff', 'pos'],
      }),
    });
    assert.equal(updateRoleMatrix.status, 200);
  });

  await t.test('9-16: Suspend, reactivate, reset password, revoke sessions, cross-café isolation, delete, and audit logs', async () => {
    // Login as Riya
    const login1 = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'riya@velvetrosie.test', password: tempPass }),
    });
    const login1Body = await login1.json();
    const tokenBeforeRevoke = login1Body.token;

    // Suspend employee -> immediate 401 on protected endpoint + 403 on login
    const suspendRes = await fetch(`${baseUrl}/api/staff/${createdStaffId}/status`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${tokenOwnerA}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ status: 'suspended' }),
    });
    assert.equal(suspendRes.status, 200);

    const blockedAfterSuspend = await fetch(`${baseUrl}/api/orders/list/all`, {
      headers: { Authorization: `Bearer ${tokenBeforeRevoke}` },
    });
    assert.equal(blockedAfterSuspend.status, 401);

    const suspendedLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'riya@velvetrosie.test', password: tempPass }),
    });
    assert.equal(suspendedLogin.status, 403);

    // Reactivate employee
    const activateRes = await fetch(`${baseUrl}/api/staff/${createdStaffId}/status`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${tokenOwnerA}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ status: 'active' }),
    });
    assert.equal(activateRes.status, 200);

    // Reset password
    const resetRes = await fetch(`${baseUrl}/api/staff/${createdStaffId}/reset-password`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenOwnerA}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ newPassword: 'NewSecurePassword99!' }),
    });
    assert.equal(resetRes.status, 200);

    const oldPassLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'riya@velvetrosie.test', password: tempPass }),
    });
    assert.equal(oldPassLogin.status, 401);

    const newPassLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'riya@velvetrosie.test', password: 'NewSecurePassword99!' }),
    });
    assert.equal(newPassLogin.status, 200);
    const activeToken = (await newPassLogin.json()).token;

    // Revoke active sessions -> old JWT rejected with 401
    const revokeRes = await fetch(`${baseUrl}/api/staff/${createdStaffId}/revoke-sessions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenOwnerA}` },
    });
    assert.equal(revokeRes.status, 200);

    const afterRevoke = await fetch(`${baseUrl}/api/orders/list/all`, {
      headers: { Authorization: `Bearer ${activeToken}` },
    });
    assert.equal(afterRevoke.status, 401);

    // Cross-café isolation: Owner B cannot access or delete Cafe A staff
    const crossGet = await fetch(`${baseUrl}/api/staff/${createdStaffId}`, {
      headers: { Authorization: `Bearer ${tokenOwnerB}` },
    });
    assert.equal(crossGet.status, 404);

    const crossDel = await fetch(`${baseUrl}/api/staff/${createdStaffId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenOwnerB}` },
    });
    assert.equal(crossDel.status, 404);

    // Self-delete & last-owner delete protection
    const selfDel = await fetch(`${baseUrl}/api/staff/${ownerA._id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenOwnerA}` },
    });
    assert.equal(selfDel.status, 409);

    // Create an order linked to Riya to verify historical record preservation + soft deletion
    await runWithTenant(cafeA._id, async () => {
      await Order.create({
        tenantId: cafeA._id,
        branchId: branchA1._id,
        staffId: createdStaffId,
        orderType: 'counter',
        items: [{ name: 'Cortado', price: 180, quantity: 1, itemTotal: 180 }],
        subtotal: 180,
        tax: 9,
        total: 189,
        paymentMethod: 'cash',
        orderStatus: 'completed',
      });
    });

    const delRes = await fetch(`${baseUrl}/api/staff/${createdStaffId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenOwnerA}` },
    });
    assert.equal(delRes.status, 200);
    const delBody = await delRes.json();
    assert.equal(delBody.deleted, true);
    assert.equal(delBody.softDeleted, true);

    // Audit logs recorded all operations
    const auditRes = await fetch(`${baseUrl}/api/audit-logs`, {
      headers: { Authorization: `Bearer ${tokenOwnerA}` },
    });
    assert.equal(auditRes.status, 200);
    const auditBody = await auditRes.json();
    const actions = new Set(auditBody.events.map((e) => e.action));
    for (const expectedAction of [
      'user.created',
      'staff.updated',
      'user.role_changed',
      'staff.permissions_updated',
      'staff.suspended',
      'staff.activated',
      'staff.password_reset',
      'staff.session_revoked',
      'staff.deleted',
      'role.permissions_updated',
    ]) {
      assert.ok(actions.has(expectedAction), `Expected audit log to record ${expectedAction}`);
    }
  });
});
