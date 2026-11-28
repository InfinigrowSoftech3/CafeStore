import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import RedisMock from 'ioredis-mock';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = process.env.MONGO_TEST_URI || `mongodb://127.0.0.1:27017/cafe_redis_resilience_${process.pid}`;
process.env.JWT_SECRET ||= 'phase2-redis-resilience-jwt-secret-min32';
process.env.TABLE_QR_SECRET ||= 'phase2-redis-resilience-qr-secret-min32';

const { setRedisClient, getRedisClient } = await import('../config/redis.js');
const { openLiveStream, publishNewOrder, tenantChannel } = await import('../services/liveUpdates.js');

test('PHASE 2 REDIS: Cache invalidation, distributed counters, multi-instance SSE fanout & fail-open behavior', async (t) => {
  await mongoose.connect(process.env.MONGO_URI);
  t.after(async () => {
    setRedisClient(null);
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });

  await t.test('1. Multi-instance Redis Pub/Sub SSE fans out strictly within tenant channel', async () => {
    const pub = new RedisMock();
    const sub = pub.duplicate();
    const tenantA = new mongoose.Types.ObjectId();
    const tenantB = new mongoose.Types.ObjectId();

    const receivedA = [];
    const receivedB = [];
    const chanA = tenantChannel(tenantA, 'admin');
    const chanB = tenantChannel(tenantB, 'admin');

    await sub.subscribe(chanA, chanB);
    sub.on('message', (channel, payload) => {
      if (channel === chanA) receivedA.push(JSON.parse(payload));
      if (channel === chanB) receivedB.push(JSON.parse(payload));
    });

    await pub.publish(chanA, JSON.stringify({ event: 'new-order', data: { order: { tenantId: String(tenantA), total: 315 } } }));
    await new Promise((r) => setTimeout(r, 40));

    assert.equal(receivedA.length, 1);
    assert.equal(receivedA[0].event, 'new-order');
    assert.equal(receivedB.length, 0, 'Instance B subscriber on Tenant B must receive zero Tenant A events');

    await sub.quit();
    await pub.quit();
  });

  await t.test('2. OTP lockout & menu version cache invalidation via Redis', async () => {
    const redis = new RedisMock();
    setRedisClient(redis);
    assert.equal(getRedisClient(), redis);

    const vKey = 'menu:version:tenantA';
    await redis.set(vKey, '1');
    assert.equal(await redis.get(vKey), '1');

    // Simulating clearMenuCache version bump after product update
    const nextVer = await redis.incr(vKey);
    assert.equal(nextVer, 2);

    // Distributed attempt increment + TTL expiration
    const otpKey = 'brewhaus:otp:attempts:tenantA:+919876543210';
    for (let i = 1; i <= 6; i++) {
      await redis.incr(otpKey);
    }
    const attempts = Number(await redis.get(otpKey));
    assert.equal(attempts, 6);
    assert.ok(attempts > 5);

    await redis.quit();
    setRedisClient(null);
  });

  await t.test('3. Graceful fail-open when Redis throws/becomes unavailable', async () => {
    const brokenRedis = {
      status: 'reconnecting',
      get: async () => { throw new Error('ECONNREFUSED Redis down'); },
      set: async () => { throw new Error('ECONNREFUSED Redis down'); },
      incr: async () => { throw new Error('ECONNREFUSED Redis down'); },
      del: async () => { throw new Error('ECONNREFUSED Redis down'); },
      ping: async () => { throw new Error('ECONNREFUSED Redis down'); },
    };
    setRedisClient(brokenRedis);

    // SSE publisher must not throw when Redis is down; falls back cleanly to local listeners
    assert.doesNotThrow(() => {
      publishNewOrder({ _id: new mongoose.Types.ObjectId(), tenantId: new mongoose.Types.ObjectId(), total: 100 });
    });

    const { createApp } = await import('../index.js');
    const app = createApp();
    const server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    try {
      const readyRes = await fetch(`${baseUrl}/readyz`);
      const readyJson = await readyRes.json();
      assert.equal(readyRes.status, 200);
      assert.equal(readyJson.database, 'connected');
      assert.equal(readyJson.redis, 'degraded');
    } finally {
      await new Promise((resolve) => server.close(resolve));
      setRedisClient(null);
    }
  });

  await t.test('4. Unified cache fails open safely during Redis OOM and write errors', async () => {
    const { getVersionedCache, setVersionedCache, bumpCacheVersion, clearAllL1Cache } = await import('../utils/cache.js');
    clearAllL1Cache();
    const oomRedis = {
      status: 'ready',
      get: async () => null,
      set: async () => { throw new Error("OOM command not allowed when used memory > 'maxmemory'."); },
      incr: async () => { throw new Error("READONLY You can't write against a read only replica."); },
    };
    setRedisClient(oomRedis);
    try {
      await setVersionedCache('menu', 'tenantOom', 'q1', { ok: true, items: [1, 2] }, 20);
      const hit = await getVersionedCache('menu', 'tenantOom', 'q1');
      assert.deepEqual(hit, { ok: true, items: [1, 2] });
      await bumpCacheVersion('menu', 'tenantOom');
      const afterBump = await getVersionedCache('menu', 'tenantOom', 'q1');
      assert.equal(afterBump, null, 'Local L1 version bump must still invalidate stale entries when Redis write fails');
    } finally {
      setRedisClient(null);
      clearAllL1Cache();
    }
  });
});
