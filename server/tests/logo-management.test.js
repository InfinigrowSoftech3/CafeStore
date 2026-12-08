import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { io as ioClient } from 'socket.io-client';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = process.env.MONGO_TEST_URI || `mongodb://127.0.0.1:27017/cafe_logo_mgmt_${process.pid}`;
process.env.JWT_SECRET ||= 'integration-test-jwt-secret-with-more-than-32-bytes-logos';
process.env.TABLE_QR_SECRET ||= 'integration-test-table-qr-secret-with-32-bytes';

const { createApp } = await import('../index.js');
const { initSocketServer, closeSocketServer } = await import('../services/socketServer.js');
const { LOGOS_ROOT } = await import('../utils/logoStorage.js');
import { runWithTenant } from '../utils/tenantContext.js';
import Tenant from '../models/Tenant.js';
import User from '../models/User.js';

// Build a genuine valid RGBA PNG buffer in memory (including transparent alpha channel)
const buildValidPngBuffer = (width = 2, height = 2) => {
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    crcTable[n] = c >>> 0;
  }
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const typeBuf = Buffer.from(type, 'ascii');
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeUInt32BE(data.length, 0);
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
  };

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA (supports transparency)
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const rawScanlines = Buffer.alloc(height * (1 + width * 4), 0);
  const idatData = zlib.deflateSync(rawScanlines);

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idatData),
    chunk('IEND', Buffer.alloc(0)),
  ]);
};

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

test('CAFÉ LOGO MANAGEMENT & BUILT-IN LIBRARY INTEGRATION SUITE', async (t) => {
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

  const createdTenantIds = [];
  const openSockets = [];

  t.after(async () => {
    for (const s of openSockets) {
      try { s.close(); } catch { /* ignore */ }
    }
    for (const tid of createdTenantIds) {
      await fs.rm(path.join(LOGOS_ROOT, String(tid)), { recursive: true, force: true }).catch(() => {});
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
      { expiresIn: '2h' }
    );

  const tenantA = await Tenant.create({
    name: 'VelvetRosie Roasters',
    slug: `velvetrosie-logo-${Date.now()}`,
    status: 'active',
    branding: { cafeDisplayName: 'VelvetRosie Roasters', theme: 'emerald', appearance: 'light' },
  });
  const tenantB = await Tenant.create({
    name: 'Noir Espresso Lab',
    slug: `noir-logo-${Date.now()}`,
    status: 'active',
    branding: { cafeDisplayName: 'Noir Espresso Lab', theme: 'ocean', appearance: 'light' },
  });
  createdTenantIds.push(tenantA._id, tenantB._id);

  const ownerA = await runWithTenant(tenantA._id, () => User.create({
    tenantId: tenantA._id,
    name: 'Velvet Owner',
    email: `owner-a-${Date.now()}@test.local`,
    password: 'Password123!',
    role: 'owner',
    isActive: true,
  }));
  const ownerB = await runWithTenant(tenantB._id, () => User.create({
    tenantId: tenantB._id,
    name: 'Noir Owner',
    email: `owner-b-${Date.now()}@test.local`,
    password: 'Password123!',
    role: 'owner',
    isActive: true,
  }));
  const cashierA = await runWithTenant(tenantA._id, () => User.create({
    tenantId: tenantA._id,
    name: 'Velvet Cashier',
    email: `cashier-a-${Date.now()}@test.local`,
    password: 'Password123!',
    role: 'cashier',
    isActive: true,
  }));

  const tokenOwnerA = makeToken(ownerA);
  const tokenOwnerB = makeToken(ownerB);
  const tokenCashierA = makeToken(cashierA);

  let uploadedPngUrl = '';
  let uploadedSvgUrl = '';

  await t.test('1. Upload valid transparent PNG logo stages asset without overwriting active DB logo until saved', async () => {
    const pngBuffer = buildValidPngBuffer(4, 4);
    const formData = new FormData();
    formData.append('logo', new Blob([pngBuffer], { type: 'image/png' }), 'transparent-logo.png');

    const res = await fetch(`${baseUrl}/api/cafes/current/logo/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenOwnerA}` },
      body: formData,
    });
    assert.equal(res.status, 201);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(data.format, 'png');
    assert.ok(data.imageUrl.startsWith(`/uploads/logos/${tenantA._id}/`));
    uploadedPngUrl = data.imageUrl;

    // DB active logo must still be default builtin until Save Logo is called
    const brandingRes = await fetch(`${baseUrl}/api/cafes/current/branding`, {
      headers: { Authorization: `Bearer ${tokenOwnerA}` },
    });
    const brandingData = await brandingRes.json();
    assert.equal(brandingData.branding.logoConfig.type, 'builtin');
    assert.equal(brandingData.branding.logo, '');

    // Static serving works with X-Content-Type-Options: nosniff
    const fileRes = await fetch(`${baseUrl}${uploadedPngUrl}`);
    assert.equal(fileRes.status, 200);
    assert.equal(fileRes.headers.get('x-content-type-options'), 'nosniff');
  });

  await t.test('2. Upload sanitized SVG succeeds, while malicious SVG and unauthorized staff are blocked', async () => {
    const maliciousSvg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script><circle cx="10" cy="10" r="5"/></svg>');
    const badForm = new FormData();
    badForm.append('logo', new Blob([maliciousSvg], { type: 'image/svg+xml' }), 'xss.svg');

    const badRes = await fetch(`${baseUrl}/api/cafes/current/logo/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenOwnerA}` },
      body: badForm,
    });
    assert.equal(badRes.status, 400);

    // Non-owner/cashier without settings.manage cannot upload
    const validSvg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="#075B43"/></svg>');
    const unauthForm = new FormData();
    unauthForm.append('logo', new Blob([validSvg], { type: 'image/svg+xml' }), 'clean.svg');
    const unauthRes = await fetch(`${baseUrl}/api/cafes/current/logo/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenCashierA}` },
      body: unauthForm,
    });
    assert.equal(unauthRes.status, 403);

    // Valid SVG uploads and is served with sandbox CSP
    const goodForm = new FormData();
    goodForm.append('logo', new Blob([validSvg], { type: 'image/svg+xml' }), 'clean.svg');
    const goodRes = await fetch(`${baseUrl}/api/cafes/current/logo/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenOwnerA}` },
      body: goodForm,
    });
    assert.equal(goodRes.status, 201);
    const goodData = await goodRes.json();
    assert.equal(goodData.format, 'svg');
    uploadedSvgUrl = goodData.imageUrl;

    const svgStaticRes = await fetch(`${baseUrl}${uploadedSvgUrl}`);
    assert.equal(svgStaticRes.status, 200);
    assert.match(svgStaticRes.headers.get('content-security-policy') || '', /sandbox/);
  });

  await t.test('3. Save custom logo persists in MongoDB and broadcasts cafe:branding_updated via Socket.IO', async () => {
    const posConn = await connectSocket(baseUrl, { token: tokenOwnerA, terminal: 'pos' });
    const custConn = await connectSocket(baseUrl, { terminal: 'customer', cafeId: String(tenantA._id) });
    const cafeBConn = await connectSocket(baseUrl, { token: tokenOwnerB, terminal: 'pos' });
    openSockets.push(posConn.socket, custConn.socket, cafeBConn.socket);

    const posEventPromise = waitForSocketEvent(posConn.socket, 'cafe:branding_updated');
    const custEventPromise = waitForSocketEvent(custConn.socket, 'cafe:branding_updated');
    let cafeBReceived = false;
    cafeBConn.socket.on('cafe:branding_updated', () => {
      cafeBReceived = true;
    });

    const saveRes = await fetch(`${baseUrl}/api/cafes/current/logo`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenOwnerA}`,
      },
      body: JSON.stringify({
        logoConfig: {
          type: 'custom',
          imageUrl: uploadedPngUrl,
          format: 'png',
        },
        logoSettings: {
          shape: 'circular',
          variant: 'dark',
          zoom: 1.25,
          offsetX: 5,
          offsetY: -5,
        },
      }),
    });
    assert.equal(saveRes.status, 200);
    const saveData = await saveRes.json();
    assert.equal(saveData.branding.logo, uploadedPngUrl);
    assert.equal(saveData.branding.logoConfig.type, 'custom');
    assert.equal(saveData.branding.logoSettings.shape, 'circular');
    assert.equal(saveData.branding.logoSettings.zoom, 1.25);

    const [posEvent, custEvent] = await Promise.all([posEventPromise, custEventPromise]);
    assert.equal(posEvent.branding.logo, uploadedPngUrl);
    assert.equal(posEvent.branding.logoConfig.type, 'custom');
    assert.equal(custEvent.branding.logoSettings.shape, 'circular');

    await new Promise((r) => setTimeout(r, 150));
    assert.equal(cafeBReceived, false);
  });

  await t.test('4. Switching café theme preserves uploaded custom logo without overwriting it', async () => {
    const themeRes = await fetch(`${baseUrl}/api/cafes/current/branding/theme`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenOwnerA}`,
      },
      body: JSON.stringify({ theme: 'purple', appearance: 'dark' }),
    });
    assert.equal(themeRes.status, 200);
    const themeData = await themeRes.json();
    assert.equal(themeData.branding.theme, 'purple');
    assert.equal(themeData.branding.appearance, 'dark');
    assert.equal(themeData.branding.logoConfig.type, 'custom');
    assert.equal(themeData.branding.logo, uploadedPngUrl);
  });

  await t.test('5. Select & customize all 5 built-in logo templates and restore previous logo', async () => {
    const templates = [
      'classic-coffee-cup',
      'modern-coffee-bean',
      'luxury-cafe-emblem',
      'modern-monogram',
      'botanical-cafe',
    ];

    for (const templateId of templates) {
      const res = await fetch(`${baseUrl}/api/cafes/current/logo`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenOwnerA}`,
        },
        body: JSON.stringify({
          logoConfig: {
            type: 'builtin',
            templateId,
            customization: {
              cafeName: 'VelvetRosie Roasters',
              initials: 'VR',
              backgroundColor: '#6D28D9',
              symbolColor: '#FFFFFF',
              textColor: '#FDE68A',
              typography: 'serif',
              customColors: true,
            },
          },
          logoSettings: {
            shape: 'square',
            variant: 'light',
          },
        }),
      });
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.branding.logoConfig.type, 'builtin');
      assert.equal(data.branding.logoConfig.templateId, templateId);
      assert.equal(data.branding.logoConfig.customization.initials, 'VR');
      assert.equal(data.branding.logoConfig.customization.typography, 'serif');
      assert.equal(data.branding.logo, '');
    }

    // Restore previous logo brings back botanical->modern-monogram or custom URL via previous snapshot
    const restoreRes = await fetch(`${baseUrl}/api/cafes/current/logo/restore-previous`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenOwnerA}` },
    });
    assert.equal(restoreRes.status, 200);
    const restoreData = await restoreRes.json();
    assert.equal(restoreData.branding.logoConfig.templateId, 'modern-monogram');
  });

  await t.test('6. Security: Café B cannot hijack or attach Café A local logo file and has independent logo', async () => {
    // 1. Attempt spoofing cafeId in body -> rejected cleanly
    const spoofRes = await fetch(`${baseUrl}/api/cafes/current/logo`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenOwnerB}`,
      },
      body: JSON.stringify({
        cafeId: String(tenantA._id),
        logoConfig: {
          type: 'custom',
          imageUrl: uploadedPngUrl,
          format: 'png',
        },
      }),
    });
    assert.ok([400, 403].includes(spoofRes.status));

    // 2. Even without cafeId in payload, referencing Café A's /uploads/logos/<tenantA> asset is forbidden
    const hijackRes = await fetch(`${baseUrl}/api/cafes/current/logo`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenOwnerB}`,
      },
      body: JSON.stringify({
        logoConfig: {
          type: 'custom',
          imageUrl: uploadedPngUrl,
          format: 'png',
        },
      }),
    });
    assert.equal(hijackRes.status, 403);
    const hijackErr = await hijackRes.json();
    assert.equal(hijackErr.error.code, 'CROSS_TENANT_ASSET_FORBIDDEN');

    // Verify Café B remained independent with Ocean theme & default built-in logo
    const bBrandingRes = await fetch(`${baseUrl}/api/cafes/current/branding`, {
      headers: { Authorization: `Bearer ${tokenOwnerB}` },
    });
    const bBranding = await bBrandingRes.json();
    assert.equal(bBranding.cafeId, String(tenantB._id));
    assert.equal(bBranding.branding.theme, 'ocean');
    assert.equal(bBranding.branding.logoConfig.type, 'builtin');
    assert.equal(bBranding.branding.logoConfig.customization.initials, 'NE');
  });

  await t.test('7. Removing custom logo cleanly restores default built-in emblem and orphans superseded files safely', async () => {
    // Save SVG first so PNG moves to previousLogo, then replace with builtin twice so PNG is unreferenced & unlinked
    await fetch(`${baseUrl}/api/cafes/current/logo`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenOwnerA}`,
      },
      body: JSON.stringify({
        logoConfig: { type: 'custom', imageUrl: uploadedSvgUrl, format: 'svg' },
      }),
    });

    const delRes = await fetch(`${baseUrl}/api/cafes/current/logo`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenOwnerA}` },
    });
    assert.equal(delRes.status, 200);
    const delData = await delRes.json();
    assert.equal(delData.branding.logoConfig.type, 'builtin');
    assert.equal(delData.branding.logoConfig.templateId, 'classic-coffee-cup');
    assert.equal(delData.branding.logo, '');

    // Reject oversized (>5MB) logo uploads cleanly
    const oversized = Buffer.alloc(5 * 1024 * 1024 + 64, 0x41);
    const bigForm = new FormData();
    bigForm.append('logo', new Blob([oversized], { type: 'image/png' }), 'too-big.png');
    const bigRes = await fetch(`${baseUrl}/api/cafes/current/logo/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenOwnerA}` },
      body: bigForm,
    });
    assert.equal(bigRes.status, 413);

    // SVG remains referenced as previousLogo on disk until overwritten, while earlier PNG was safely cleaned earlier
    const svgFilename = path.basename(uploadedSvgUrl);
    const filesOnDisk = await fs.readdir(path.join(LOGOS_ROOT, String(tenantA._id)));
    assert.ok(filesOnDisk.includes(svgFilename));

    // Verify public endpoint reflects built-in state cleanly
    const pubRes = await fetch(`${baseUrl}/api/public/cafes/${tenantA.slug}`);
    assert.equal(pubRes.status, 200);
    const pubData = await pubRes.json();
    assert.equal(pubData.data.logoConfig.type, 'builtin');
    assert.equal(pubData.data.logoConfig.templateId, 'classic-coffee-cup');
  });
});
