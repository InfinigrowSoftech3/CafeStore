import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import http from 'node:http';
import { spawn } from 'node:child_process';
import mongoose from 'mongoose';
import Redis from 'ioredis';
import { connectDB } from '../config/db.js';
import { createApp } from '../index.js';
import Tenant from '../models/Tenant.js';
import User from '../models/User.js';
import Branch from '../models/Branch.js';
import Category from '../models/Category.js';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import { runWithSystemTenantAccess, runWithTenant } from '../utils/tenantContext.js';
import { closeAllLiveStreams } from '../services/liveUpdates.js';
import { closeRedis, setRedisClient } from '../config/redis.js';
import {
  clearAllL1Cache,
  getVersionedCache,
  setVersionedCache,
  bumpCacheVersion,
} from '../utils/cache.js';

/**
 * Minimal real TCP RESP2 server so multiple independent Node OS processes
 * talk via real `ioredis` TCP sockets with realistic Pub/Sub, OOM, READONLY & drop simulation.
 */
function createRespTestServer() {
  const kv = new Map();
  const channels = new Map(); // channel -> Set<net.Socket>
  const sockets = new Set();
  const state = {
    rejectWritesWith: null, // e.g. 'OOM' or 'READONLY'
    offline: false,
  };

  function encodeResp(val) {
    if (val === null || val === undefined) return '$-1\r\n';
    if (val instanceof Error) return `-${val.message}\r\n`;
    if (typeof val === 'number') return `:${val}\r\n`;
    if (Array.isArray(val)) {
      return `*${val.length}\r\n` + val.map(encodeResp).join('');
    }
    const str = String(val);
    return `$${Buffer.byteLength(str)}\r\n${str}\r\n`;
  }

  function parseRespCommands(bufState) {
    const cmds = [];
    while (bufState.buf.length > 0) {
      const str = bufState.buf.toString('utf8');
      if (str[0] !== '*') break;
      const lines = str.split('\r\n');
      const count = Number(lines[0].slice(1));
      if (!Number.isInteger(count) || count <= 0) break;
      let li = 1;
      const args = [];
      let complete = true;
      let consumedBytes = Buffer.byteLength(lines[0]) + 2;
      for (let i = 0; i < count; i++) {
        if (li + 1 >= lines.length) { complete = false; break; }
        const hdr = lines[li];
        const len = Number(hdr.slice(1));
        const val = lines[li + 1];
        if (Buffer.byteLength(val) < len) { complete = false; break; }
        args.push(val);
        consumedBytes += Buffer.byteLength(hdr) + 2 + Buffer.byteLength(val) + 2;
        li += 2;
      }
      if (!complete) break;
      cmds.push(args);
      bufState.buf = bufState.buf.subarray(consumedBytes);
    }
    return cmds;
  }

  const server = net.createServer((sock) => {
    if (state.offline) {
      sock.destroy();
      return;
    }
    sockets.add(sock);
    const bufState = { buf: Buffer.alloc(0) };

    sock.on('data', (chunk) => {
      bufState.buf = Buffer.concat([bufState.buf, chunk]);
      const cmds = parseRespCommands(bufState);
      for (const rawArgs of cmds) {
        const cmd = String(rawArgs[0] || '').toUpperCase();
        const args = rawArgs.slice(1);
        const writeErr = () => {
          if (state.rejectWritesWith === 'OOM') return new Error("OOM command not allowed when used memory > 'maxmemory'.");
          if (state.rejectWritesWith === 'READONLY') return new Error("READONLY You can't write against a read only replica.");
          return null;
        };

        if (cmd === 'PING') {
          sock.write('+PONG\r\n');
        } else if (cmd === 'HELLO') {
          sock.write('+OK\r\n');
        } else if (cmd === 'QUIT') {
          sock.write('+OK\r\n');
          sock.end();
        } else if (cmd === 'CLIENT' || cmd === 'INFO') {
          sock.write('+OK\r\n');
        } else if (cmd === 'GET') {
          const entry = kv.get(args[0]);
          if (!entry || (entry.exp && entry.exp <= Date.now())) {
            kv.delete(args[0]);
            sock.write('$-1\r\n');
          } else {
            sock.write(encodeResp(entry.val));
          }
        } else if (cmd === 'SET') {
          const err = writeErr();
          if (err) { sock.write(encodeResp(err)); continue; }
          let exp = null;
          for (let i = 2; i < args.length; i += 2) {
            if (String(args[i]).toUpperCase() === 'EX') exp = Date.now() + Number(args[i + 1]) * 1000;
            if (String(args[i]).toUpperCase() === 'PX') exp = Date.now() + Number(args[i + 1]);
          }
          kv.set(args[0], { val: args[1], exp });
          sock.write('+OK\r\n');
        } else if (cmd === 'INCR') {
          const err = writeErr();
          if (err) { sock.write(encodeResp(err)); continue; }
          const cur = Number(kv.get(args[0])?.val || 0) + 1;
          kv.set(args[0], { val: String(cur), exp: null });
          sock.write(encodeResp(cur));
        } else if (cmd === 'DEL') {
          const err = writeErr();
          if (err) { sock.write(encodeResp(err)); continue; }
          let removed = 0;
          for (const k of args) if (kv.delete(k)) removed++;
          sock.write(encodeResp(removed));
        } else if (cmd === 'EXISTS') {
          sock.write(encodeResp(kv.has(args[0]) ? 1 : 0));
        } else if (cmd === 'SUBSCRIBE') {
          let idx = 1;
          for (const ch of args) {
            if (!channels.has(ch)) channels.set(ch, new Set());
            channels.get(ch).add(sock);
            sock.write(encodeResp(['subscribe', ch, idx++]));
          }
        } else if (cmd === 'UNSUBSCRIBE') {
          for (const ch of args) {
            channels.get(ch)?.delete(sock);
            sock.write(encodeResp(['unsubscribe', ch, 0]));
          }
        } else if (cmd === 'PUBLISH') {
          const [ch, msg] = args;
          const subs = channels.get(ch) || new Set();
          let count = 0;
          for (const subSock of subs) {
            if (!subSock.destroyed) {
              subSock.write(encodeResp(['message', ch, msg]));
              count++;
            }
          }
          sock.write(encodeResp(count));
        } else {
          sock.write('+OK\r\n');
        }
      }
    });

    const cleanup = () => {
      sockets.delete(sock);
      for (const s of channels.values()) s.delete(sock);
    };
    sock.on('close', cleanup);
    sock.on('error', cleanup);
  });

  return {
    server,
    state,
    dropAllSockets: () => {
      for (const s of sockets) s.destroy();
    },
    listen: () => new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server.address().port))),
    close: () => new Promise((resolve) => {
      for (const s of sockets) s.destroy();
      server.close(resolve);
    }),
  };
}

function spawnBackendChild({ port, mongoUri, redisUrl, jwtSecret }) {
  const code = `
    import http from 'node:http';
    import Redis from 'ioredis';
    import { connectDB } from './config/db.js';
    import { createApp } from './index.js';
    import { setRedisClient, closeRedis } from './config/redis.js';
    import { bindCacheInvalidationPubSub } from './utils/cache.js';

    const run = async () => {
      await connectDB();
      const pub = new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: 1, enableOfflineQueue: true });
      const sub = new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: 1, enableOfflineQueue: true });
      pub.on('error', () => {});
      sub.on('error', () => {});
      await Promise.all([
        new Promise((r) => pub.once('ready', r)),
        new Promise((r) => sub.once('ready', r)),
      ]);
      setRedisClient(pub);
      await bindCacheInvalidationPubSub(sub, pub);

      const app = createApp();
      const server = http.createServer(app);
      await new Promise((r) => server.listen(${port}, '127.0.0.1', r));
      console.log('CHILD_READY:' + server.address().port);

      process.on('SIGTERM', async () => {
        server.closeIdleConnections?.();
        server.close();
        await closeRedis();
        process.exit(0);
      });
    };
    run().catch((e) => { console.error(e); process.exit(1); });
  `;

  const child = spawn(process.execPath, ['--input-type=module', '-e', code], {
    cwd: 'c:\\cafe-app-main\\.worktrees\\cafestore-backend\\server',
    env: {
      ...process.env,
      NODE_ENV: 'test',
      MONGO_URI: mongoUri,
      REDIS_URL: redisUrl,
      JWT_SECRET: jwtSecret,
      TABLE_QR_SECRET: jwtSecret,
      TENANT_CREDENTIALS_ENCRYPTION_KEY: Buffer.alloc(32, 3).toString('base64'),
      ALLOW_TEST_PAYMENTS: 'true',
      DISABLE_REDIS_PUBSUB: '',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  return new Promise((resolve, reject) => {
    let settled = false;
    let logs = '';
    const timer = setTimeout(() => {
      if (!settled) reject(new Error(`Child timeout: ${logs}`));
    }, 15000);
    child.stdout.on('data', (d) => {
      logs += d.toString();
      const m = logs.match(/CHILD_READY:(\d+)/);
      if (m && !settled) {
        settled = true;
        clearTimeout(timer);
        resolve({ child, port: Number(m[1]), baseUrl: `http://127.0.0.1:${m[1]}` });
      }
    });
    child.stderr.on('data', (d) => { logs += d.toString(); });
    child.on('exit', (c) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(new Error(`Child exited ${c}: ${logs}`));
      }
    });
  });
}

describe('PHASE 4: Multi-Instance Cache Invalidation, Auth Security, Cross-Tenant Isolation & Redis Reliability', () => {
  const jwtSecret = 'phase4-security-redis-jwt-secret-min-32-chars!!';
  let dbUri;
  let respBroker;
  let redisPort;
  let redisUrl;
  let instanceA;
  let instanceB;
  let parentRedis;
  let cafeA;
  let cafeB;
  let ownerA;
  let ownerB;
  let tokenA;
  let tokenB;
  let productA;
  let orderB;

  before(async () => {
    process.env.JWT_SECRET = jwtSecret;
    process.env.TABLE_QR_SECRET = jwtSecret;
    process.env.TENANT_CREDENTIALS_ENCRYPTION_KEY = Buffer.alloc(32, 3).toString('base64');
    dbUri = process.env.MONGO_URI || `mongodb://127.0.0.1:27017/cafestore_p4_sec_${Date.now()}`;
    process.env.MONGO_URI = dbUri;

    respBroker = createRespTestServer();
    redisPort = await respBroker.listen();
    redisUrl = `redis://127.0.0.1:${redisPort}`;
    parentRedis = new Redis(redisUrl, { maxRetriesPerRequest: 1, enableOfflineQueue: true });
    parentRedis.on('error', () => {});
    await new Promise((r) => parentRedis.once('ready', r));
    setRedisClient(parentRedis);

    await connectDB();
    await runWithSystemTenantAccess(async () => {
      const ts = Date.now();
      cafeA = await Tenant.create({ name: 'Cafe Alpha', slug: `alpha-${ts}`, status: 'active', plan: 'pro' });
      cafeB = await Tenant.create({ name: 'Cafe Beta', slug: `beta-${ts}`, status: 'active', plan: 'pro' });
      await Branch.create({ tenantId: cafeA._id, name: 'Main A', code: 'MAIN', isMain: true, active: true });
      await Branch.create({ tenantId: cafeB._id, name: 'Main B', code: 'MAIN', isMain: true, active: true });

      ownerA = await User.create({
        tenantId: cafeA._id,
        name: 'Owner A',
        email: 'ownera@sec.test',
        password: 'Password!123',
        role: 'owner',
        permissions: ['pos:read', 'orders:write'],
        active: true,
      });
      ownerB = await User.create({
        tenantId: cafeB._id,
        name: 'Owner B',
        email: 'ownerb@sec.test',
        password: 'Password!123',
        role: 'owner',
        active: true,
      });

      const catA = await Category.create({ tenantId: cafeA._id, name: 'Alpha Coffee' });
      const catB = await Category.create({ tenantId: cafeB._id, name: 'Beta Tea' });
      productA = await Product.create({ tenantId: cafeA._id, name: 'Alpha Espresso', price: 120, category: catA._id, available: true });
      const productB = await Product.create({ tenantId: cafeB._id, name: 'Beta Chai', price: 90, category: catB._id, available: true });

      orderB = await runWithTenant(cafeB._id, async () =>
        Order.create({
          tenantId: cafeB._id,
          tableNumber: 1,
          customer: { name: 'Beta Guest', phone: '9111122222' },
          items: [{ product: productB._id, name: productB.name, price: 90, quantity: 1, itemTotal: 90 }],
          subtotal: 90,
          tax: 4.5,
          total: 94.5,
          paymentMethod: 'cash',
          paymentStatus: 'paid',
          orderStatus: 'completed',
        })
      );
    });

    // Boot TWO separate Node OS backend processes sharing MongoDB & TCP Redis
    [instanceA, instanceB] = await Promise.all([
      spawnBackendChild({ port: 0, mongoUri: dbUri, redisUrl, jwtSecret }),
      spawnBackendChild({ port: 0, mongoUri: dbUri, redisUrl, jwtSecret }),
    ]);

    const loginA = await fetch(`${instanceA.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'ownera@sec.test', password: 'Password!123' }),
    });
    tokenA = (await loginA.json()).token;

    const loginB = await fetch(`${instanceB.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'ownerb@sec.test', password: 'Password!123' }),
    });
    tokenB = (await loginB.json()).token;
  });

  after(async () => {
    for (const inst of [instanceA, instanceB]) {
      try { inst?.child?.kill('SIGKILL'); } catch { /* best-effort cleanup */ }
    }
    closeAllLiveStreams();
    try { await parentRedis?.quit(); } catch { /* best-effort cleanup */ }
    await closeRedis();
    await respBroker?.close();
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase().catch(() => {});
      await mongoose.disconnect();
    }
  });

  it('1. Immediate cross-instance L1 invalidation on role change, permission revoke, user suspend/delete, and tenant suspension', async () => {
    // Prime Instance B L1 authUser & cafe caches cleanly
    const warmB = await fetch(`${instanceB.baseUrl}/api/orders/fulfilment-alerts`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(warmB.status, 200);

    // 1a. Create second staff member, warm Instance B cache, then downgrade role via Instance A REST API
    const staffUser = await runWithSystemTenantAccess(() =>
      User.create({
        tenantId: cafeA._id,
        name: 'Manager To Demote',
        email: 'mgr@sec.test',
        password: 'Password!123',
        role: 'manager',
        permissions: ['inventory:write', 'reports:view'],
        active: true,
      })
    );
    const mgrLogin = await fetch(`${instanceB.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'mgr@sec.test', password: 'Password!123' }),
    });
    const mgrToken = (await mgrLogin.json()).token;

    // Warm Instance B L1 cache with manager role
    const bBeforeRole = await fetch(`${instanceB.baseUrl}/api/orders/fulfilment-alerts`, {
      headers: { Authorization: `Bearer ${mgrToken}` },
    });
    assert.equal(bBeforeRole.status, 200);

    // Owner changes manager role -> cashier on Instance A
    const rolePut = await fetch(`${instanceA.baseUrl}/api/users/${staffUser._id}/role`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'cashier' }),
    });
    assert.equal(rolePut.status, 200);
    await new Promise((r) => setTimeout(r, 40)); // allow async TCP Redis pubsub delivery

    // Instance B MUST IMMEDIATELY reject ownerOrManager endpoint (403), NOT serve 20s stale cache!
    const bAfterRole = await fetch(`${instanceB.baseUrl}/api/orders/fulfilment-alerts`, {
      headers: { Authorization: `Bearer ${mgrToken}` },
    });
    assert.equal(bAfterRole.status, 403);

    // 1b. Permission revocation immediately visible on Instance B
    await runWithSystemTenantAccess(async () => {
      await User.findByIdAndUpdate(staffUser._id, { $set: { permissions: [] } });
    });
    await new Promise((r) => setTimeout(r, 40));
    const meAfterPerm = await fetch(`${instanceB.baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${mgrToken}` },
    });
    assert.equal(meAfterPerm.status, 200);
    const meJson = await meAfterPerm.json();
    assert.deepEqual(meJson.user.permissions, []);

    // 1c. User suspension (active: false) immediately rejected by Instance B (401 ACCOUNT_SUSPENDED)
    await runWithSystemTenantAccess(async () => {
      await User.findByIdAndUpdate(staffUser._id, { $set: { active: false } });
    });
    await new Promise((r) => setTimeout(r, 40));
    const bAfterSuspend = await fetch(`${instanceB.baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${mgrToken}` },
    });
    assert.equal(bAfterSuspend.status, 401);
    assert.equal((await bAfterSuspend.json()).error?.code, 'ACCOUNT_SUSPENDED');

    // 1d. User deletion via findByIdAndDelete immediately invalidates Instance B (401 UNAUTHENTICATED)
    await runWithSystemTenantAccess(async () => {
      await User.findByIdAndUpdate(staffUser._id, { $set: { active: true } });
    });
    await new Promise((r) => setTimeout(r, 40));
    const warmDelete = await fetch(`${instanceB.baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${mgrToken}` },
    });
    assert.equal(warmDelete.status, 200);

    await runWithSystemTenantAccess(async () => {
      await User.findByIdAndDelete(staffUser._id);
    });
    await new Promise((r) => setTimeout(r, 40));
    const bAfterDelete = await fetch(`${instanceB.baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${mgrToken}` },
    });
    assert.equal(bAfterDelete.status, 401);

    // 1e. Cafe suspension immediately invalidates Instance B cafe cache (423 TENANT_SUSPENDED)
    await runWithSystemTenantAccess(async () => {
      await Tenant.findByIdAndUpdate(cafeA._id, { $set: { status: 'suspended' } });
    });
    await new Promise((r) => setTimeout(r, 40));
    const bCafeSuspended = await fetch(`${instanceB.baseUrl}/api/orders/fulfilment-alerts`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(bCafeSuspended.status, 423);

    // Reactivate cafeA for subsequent tests
    await runWithSystemTenantAccess(async () => {
      await Tenant.findByIdAndUpdate(cafeA._id, { $set: { status: 'active' } });
    });
    await new Promise((r) => setTimeout(r, 40));
  });

  it('2. Explicit Bearer fallback on /api/menu and /api/categories and cross-tenant isolation', async () => {
    // Active tokenA resolves own cafe menu/categories cleanly via Bearer fallback (no X-Tenant-Slug header)
    const menuRes = await fetch(`${instanceA.baseUrl}/api/menu`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(menuRes.status, 200);
    const menuJson = await menuRes.json();
    assert.ok(menuJson.products.every((p) => String(p.tenantId) === String(cafeA._id)));
    assert.ok(menuJson.products.some((p) => String(p._id) === String(productA._id)));

    const catRes = await fetch(`${instanceA.baseUrl}/api/categories`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(catRes.status, 200);
    const catJson = await catRes.json();
    assert.ok(catJson.categories.every((c) => String(c.tenantId) === String(cafeA._id)));

    // Cross-tenant attempts by Owner A targeting Cafe B protected endpoints must ALL fail
    const crossOrders = await fetch(`${instanceA.baseUrl}/api/orders`, {
      headers: { Authorization: `Bearer ${tokenA}`, 'X-Tenant-Slug': cafeB.slug },
    });
    assert.ok([403, 404].includes(crossOrders.status));

    const crossAlerts = await fetch(`${instanceA.baseUrl}/api/orders/fulfilment-alerts`, {
      headers: { Authorization: `Bearer ${tokenA}`, 'X-Tenant-Id': String(cafeB._id) },
    });
    assert.ok([403, 404].includes(crossAlerts.status));

    const crossRefund = await fetch(`${instanceA.baseUrl}/api/orders/${orderB._id}/refund`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmCashRefund: true }),
    });
    assert.equal(crossRefund.status, 404);

    const crossRefundWithSlug = await fetch(`${instanceA.baseUrl}/api/orders/${orderB._id}/refund`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}`, 'X-Tenant-Slug': cafeB.slug, 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmCashRefund: true }),
    });
    assert.ok([403, 404].includes(crossRefundWithSlug.status));
  });

  it('3. Redis unavailability, OOM, READONLY replica, reconnect & zero cross-tenant L1 leakage', async () => {
    clearAllL1Cache();
    const client = new Redis(redisUrl, { maxRetriesPerRequest: 1, enableOfflineQueue: false });
    client.on('error', () => {});
    await new Promise((r) => client.once('ready', r));
    setRedisClient(client);

    try {
      // Write tenant-isolated entries while healthy
      await setVersionedCache('menu', cafeA._id, 'test', { cafe: 'A' }, 15);
      await setVersionedCache('menu', cafeB._id, 'test', { cafe: 'B' }, 15);
      assert.deepEqual(await getVersionedCache('menu', cafeA._id, 'test'), { cafe: 'A' });
      assert.deepEqual(await getVersionedCache('menu', cafeB._id, 'test'), { cafe: 'B' });

      // 3a. Simulate Redis OOM error on writes -> fail open safely without error/bleed
      respBroker.state.rejectWritesWith = 'OOM';
      await setVersionedCache('menu', cafeA._id, 'oom_key', { ok: 'oom_fallback' }, 15);
      assert.deepEqual(await getVersionedCache('menu', cafeA._id, 'oom_key'), { ok: 'oom_fallback' });
      assert.equal(await getVersionedCache('menu', cafeB._id, 'oom_key'), null);

      // 3b. Simulate READONLY replica on bump/set -> local L1 still invalidates cleanly without throw
      respBroker.state.rejectWritesWith = 'READONLY';
      await bumpCacheVersion('menu', cafeA._id);
      assert.equal(await getVersionedCache('menu', cafeA._id, 'oom_key'), null);
      assert.deepEqual(await getVersionedCache('menu', cafeB._id, 'test'), { cafe: 'B' });

      respBroker.state.rejectWritesWith = null;

      // 3c. Simulate Redis unavailable/disconnect -> security-critical authUser L1 TTL bounded <= 2s, then reconnect works
      respBroker.state.offline = true;
      respBroker.dropAllSockets();
      client.disconnect();
      setRedisClient(null);

      await setVersionedCache('authUser', 'global', 'cap_user', { id: 'cap_user' }, 20);
      assert.deepEqual(await getVersionedCache('authUser', 'global', 'cap_user', 20), { id: 'cap_user' });
      await new Promise((r) => setTimeout(r, 2150));
      assert.equal(await getVersionedCache('authUser', 'global', 'cap_user', 20), null, 'Degraded authUser L1 TTL must expire within <= 2s when Redis is unavailable');

      // Reconnect real TCP Redis
      respBroker.state.offline = false;
      const reconnected = new Redis(redisUrl, { maxRetriesPerRequest: 1, enableOfflineQueue: false });
      await new Promise((r) => reconnected.once('ready', r));
      setRedisClient(reconnected);
      await setVersionedCache('menu', cafeA._id, 'recovered', { ok: true }, 15);
      assert.deepEqual(await getVersionedCache('menu', cafeA._id, 'recovered'), { ok: true });
      await reconnected.quit();
    } finally {
      respBroker.state.rejectWritesWith = null;
      respBroker.state.offline = false;
      setRedisClient(null);
      clearAllL1Cache();
    }
  });
});
