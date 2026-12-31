import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { io as ioClient } from 'socket.io-client';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = process.env.MONGO_TEST_URI || `mongodb://127.0.0.1:27017/cafe_branding_themes_${process.pid}`;
process.env.JWT_SECRET ||= 'integration-test-jwt-secret-with-more-than-32-bytes-branding';
process.env.TABLE_QR_SECRET ||= 'integration-test-table-qr-secret-with-32-bytes';

const { createApp } = await import('../index.js');
const { initSocketServer, closeSocketServer } = await import('../services/socketServer.js');
const { backfillCafeBranding } = await import('../migrations/20261208_backfill_cafe_branding.js');
import Tenant from '../models/Tenant.js';
import User from '../models/User.js';
import Branch from '../models/Branch.js';
import { runWithTenant } from '../utils/tenantContext.js';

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

const waitForSocketEvent = (socket, eventName, timeoutMs = 4000) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(eventName, handler);
      reject(new Error(`Timed out waiting for socket event "${eventName}"`));
    }, timeoutMs);
    const handler = (payload) => {
      clearTimeout(timer);
      socket.off(eventName, handler);
      resolve(payload);
    };
    socket.on(eventName, handler);
  });

test('MULTI-CAFÉ DYNAMIC BRANDING & FIVE-COLOR THEME ISOLATION SUITE', async (t) => {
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

  // Create VelvetRosie and BrewHaus via POST /api/cafes
  const resVelvet = await fetch(`${baseUrl}/api/cafes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'VelvetRosie' }),
  });
  assert.equal(resVelvet.status, 201);
  const velvetCreated = await resVelvet.json();
  const velvetId = velvetCreated.data.cafe.id;

  const resBrew = await fetch(`${baseUrl}/api/cafes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'BrewHaus' }),
  });
  assert.equal(resBrew.status, 201);
  const brewCreated = await resBrew.json();
  const brewId = brewCreated.data.cafe.id;

  const velvetOwner = await runWithTenant(velvetId, () =>
    User.create({
      tenantId: velvetId,
      name: 'Velvet Owner',
      email: `owner-velvet-${Date.now()}@test.local`,
      password: 'Password123!',
      role: 'owner',
      active: true,
    })
  );
  const velvetPosUser = await runWithTenant(velvetId, () =>
    User.create({
      tenantId: velvetId,
      name: 'Velvet Cashier',
      email: `pos-velvet-${Date.now()}@test.local`,
      password: 'Password123!',
      role: 'cashier',
      active: true,
    })
  );
  const velvetKdsUser = await runWithTenant(velvetId, () =>
    User.create({
      tenantId: velvetId,
      name: 'Velvet Chef',
      email: `kds-velvet-${Date.now()}@test.local`,
      password: 'Password123!',
      role: 'kitchen',
      active: true,
    })
  );

  const brewOwner = await runWithTenant(brewId, () =>
    User.create({
      tenantId: brewId,
      name: 'Brew Owner',
      email: `owner-brew-${Date.now()}@test.local`,
      password: 'Password123!',
      role: 'owner',
      active: true,
    })
  );
  const brewPosUser = await runWithTenant(brewId, () =>
    User.create({
      tenantId: brewId,
      name: 'Brew Cashier',
      email: `pos-brew-${Date.now()}@test.local`,
      password: 'Password123!',
      role: 'cashier',
      active: true,
    })
  );

  const tokVelvetOwner = makeToken(velvetOwner);
  const tokVelvetPos = makeToken(velvetPosUser);
  const tokVelvetKds = makeToken(velvetKdsUser);
  const tokBrewOwner = makeToken(brewOwner);
  const tokBrewPos = makeToken(brewPosUser);

  await t.test('1 & 2. Newly created cafes receive isolated default Emerald branding & Main Branch', async () => {
    const [bVelvet, bBrew, pubVelvet, pubBrew] = await Promise.all([
      fetch(`${baseUrl}/api/cafes/current/branding`, { headers: { Authorization: `Bearer ${tokVelvetOwner}` } }).then((r) => r.json()),
      fetch(`${baseUrl}/api/cafes/current/branding`, { headers: { Authorization: `Bearer ${tokBrewOwner}` } }).then((r) => r.json()),
      fetch(`${baseUrl}/api/public/cafes/velvetrosie`).then((r) => r.json()),
      fetch(`${baseUrl}/api/public/cafes/brewhaus`).then((r) => r.json()),
    ]);

    assert.equal(bVelvet.branding.theme, 'emerald');
    assert.equal(bVelvet.branding.cafeDisplayName, 'VelvetRosie');
    assert.equal(bVelvet.branches.length, 1);

    assert.equal(bBrew.branding.theme, 'emerald');
    assert.equal(bBrew.branding.cafeDisplayName, 'BrewHaus');
    assert.equal(pubVelvet.data.name, 'VelvetRosie');
    assert.equal(pubBrew.data.name, 'BrewHaus');
    assert.notEqual(bVelvet.cafeId, bBrew.cafeId);
  });

  await t.test('3, 4, 5, 6. Updating VelvetRosie to Ocean Blue syncs VelvetRosie POS/KDS/Customer without affecting BrewHaus', async () => {
    const [velvetPosConn, velvetKdsConn, velvetCustConn, brewPosConn] = await Promise.all([
      connectSocket(baseUrl, { token: tokVelvetPos, terminal: 'pos' }),
      connectSocket(baseUrl, { token: tokVelvetKds, terminal: 'kds' }),
      connectSocket(baseUrl, { cafeId: velvetId, cafeSlug: 'velvetrosie', terminal: 'customer' }),
      connectSocket(baseUrl, { token: tokBrewPos, terminal: 'pos' }),
    ]);

    openSockets.push(velvetPosConn.socket, velvetKdsConn.socket, velvetCustConn.socket, brewPosConn.socket);

    let brewEvents = 0;
    brewPosConn.socket.on('cafe:branding_updated', () => { brewEvents += 1; });

    const waitPos = waitForSocketEvent(velvetPosConn.socket, 'cafe:branding_updated');
    const waitKds = waitForSocketEvent(velvetKdsConn.socket, 'cafe:branding_updated');
    const waitCust = waitForSocketEvent(velvetCustConn.socket, 'cafe:branding_updated');

    const updateRes = await fetch(`${baseUrl}/api/cafes/current/branding`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${tokVelvetOwner}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cafeDisplayName: 'VelvetRosie',
        tagline: 'Handcrafted Botanical Roasts',
        theme: 'ocean',
        appearance: 'light',
      }),
    });
    assert.equal(updateRes.status, 200);
    const updatedJson = await updateRes.json();
    assert.equal(updatedJson.branding.theme, 'ocean');
    assert.equal(updatedJson.branding.primaryColor, '#1D4ED8');

    const [posEv, kdsEv, custEv] = await Promise.all([waitPos, waitKds, waitCust]);
    assert.equal(posEv.branding.theme, 'ocean');
    assert.equal(kdsEv.branding.theme, 'ocean');
    assert.equal(custEv.branding.theme, 'ocean');

    await new Promise((r) => setTimeout(r, 200));
    assert.equal(brewEvents, 0, 'BrewHaus must NEVER receive VelvetRosie branding events');

    // Change BrewHaus to Royal Purple independently
    const waitBrewPurple = waitForSocketEvent(brewPosConn.socket, 'cafe:branding_updated');
    let velvetEvents = 0;
    velvetPosConn.socket.on('cafe:branding_updated', () => { velvetEvents += 1; });

    const brewThemeRes = await fetch(`${baseUrl}/api/cafes/current/branding/theme`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokBrewOwner}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ theme: 'purple', appearance: 'dark' }),
    });
    assert.equal(brewThemeRes.status, 200);
    const brewEv = await waitBrewPurple;
    assert.equal(brewEv.branding.theme, 'purple');
    assert.equal(brewEv.branding.appearance, 'dark');

    await new Promise((r) => setTimeout(r, 150));
    assert.equal(velvetEvents, 0, 'VelvetRosie must NEVER receive BrewHaus events');

    // Switch VelvetRosie to Stone Grey and verify palette & persistence
    const waitVelvetStone = waitForSocketEvent(velvetCustConn.socket, 'cafe:branding_updated');
    const stoneThemeRes = await fetch(`${baseUrl}/api/cafes/current/branding/theme`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokVelvetOwner}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ theme: 'stone', appearance: 'light' }),
    });
    assert.equal(stoneThemeRes.status, 200);
    const stoneJson = await stoneThemeRes.json();
    assert.equal(stoneJson.branding.theme, 'stone');
    assert.equal(stoneJson.branding.primaryColor, '#374151');
    assert.equal(stoneJson.branding.secondaryColor, '#6B7280');
    assert.equal(stoneJson.branding.accentColor, '#9CA3AF');
    const stoneEv = await waitVelvetStone;
    assert.equal(stoneEv.branding.theme, 'stone');

    // Verify persistence on reload / re-fetch
    const [velvetCheck, brewCheck] = await Promise.all([
      fetch(`${baseUrl}/api/cafes/current/branding`, { headers: { Authorization: `Bearer ${tokVelvetPos}` } }).then((r) => r.json()),
      fetch(`${baseUrl}/api/cafes/current/branding`, { headers: { Authorization: `Bearer ${tokBrewPos}` } }).then((r) => r.json()),
    ]);
    assert.equal(velvetCheck.branding.theme, 'stone');
    assert.equal(velvetCheck.branding.primaryColor, '#374151');
    assert.equal(brewCheck.branding.theme, 'purple');
    assert.equal(brewCheck.branding.appearance, 'dark');
  });

  await t.test('7 & 8. Rejects invalid themes, unauthorized updates, and cross-cafe branch mutations + backfill migration works', async () => {
    const unauthRes = await fetch(`${baseUrl}/api/cafes/current/branding`);
    assert.equal(unauthRes.status, 401);

    const cashierWriteRes = await fetch(`${baseUrl}/api/cafes/current/branding/theme`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokVelvetPos}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ theme: 'rose' }),
    });
    assert.equal(cashierWriteRes.status, 403);

    const invalidThemeRes = await fetch(`${baseUrl}/api/cafes/current/branding/theme`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokVelvetOwner}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ theme: 'neon-invalid' }),
    });
    assert.equal(invalidThemeRes.status, 400);

    // Cross-café branch mutation blocked
    const brewBranch = await runWithTenant(brewId, async () => await Branch.findOne({}).lean());
    const crossBranchRes = await fetch(`${baseUrl}/api/cafes/current/branding`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${tokVelvetOwner}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ branchId: String(brewBranch._id), branchName: 'Hijacked Branch' }),
    });
    assert.equal(crossBranchRes.status, 404);

    // Migration backfill test for legacy tenant missing branding object
    const legacy = await Tenant.create({
      name: 'Legacy Roasters',
      slug: `legacy-${Date.now()}`,
      branding: undefined,
    });
    await Tenant.updateOne({ _id: legacy._id }, { $unset: { branding: 1 } });
    await backfillCafeBranding();
    const migrated = await Tenant.findById(legacy._id).lean();
    assert.equal(migrated.branding.theme, 'emerald');
    assert.equal(migrated.branding.appearance, 'light');
    assert.equal(migrated.branding.cafeDisplayName, 'Legacy Roasters');
  });
});
