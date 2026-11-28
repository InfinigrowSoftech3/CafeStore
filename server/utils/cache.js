import crypto from 'node:crypto';
import zlib from 'node:zlib';
import mongoose from 'mongoose';
import { getRedisClient, registerRedisCloseHook } from '../config/redis.js';

const INSTANCE_ID = crypto.randomUUID();
const CACHE_INVALIDATE_CHANNEL = 'brewhaus:cache_invalidate';
const SECURITY_CRITICAL_NAMESPACES = new Set(['authUser', 'cafe', 'paymentConfig']);
const DEGRADED_AUTH_TTL_CAP_SEC = 2;

const MAX_L1_ENTRIES = 1000;
const l1Store = new Map();
const l1Prepared = new Map();
const l1Versions = new Map();
const inFlightRequests = new Map();

let pubSubSubscriber = null;
let pubSubPublisher = null;
let pubSubActive = false;

export const applyLocalCacheInvalidation = (namespace, tenantId, explicitVersion = null) => {
  const scope = String(tenantId || 'global');
  const vKey = `ver:${namespace}:${scope}`;
  const nextVer = explicitVersion !== null && explicitVersion !== undefined
    ? Number(explicitVersion)
    : (l1Versions.get(vKey) || 1) + 1;
  l1Versions.set(vKey, Number.isFinite(nextVer) ? nextVer : (l1Versions.get(vKey) || 1) + 1);
  const prefix = `${namespace}:${scope}:`;
  for (const k of l1Store.keys()) {
    if (k.startsWith(prefix)) l1Store.delete(k);
  }
  for (const k of l1Prepared.keys()) {
    if (k.startsWith(prefix)) l1Prepared.delete(k);
  }
};

export const bindCacheInvalidationPubSub = async (subClient, pubClient = null) => {
  await closeCacheInvalidationPubSub();
  if (!subClient) return false;
  pubSubSubscriber = subClient;
  pubSubPublisher = pubClient || getRedisClient();

  const onMessage = (channel, rawMsg) => {
    if (channel !== CACHE_INVALIDATE_CHANNEL) return;
    try {
      const msg = JSON.parse(rawMsg);
      if (msg?.originId === INSTANCE_ID) return;
      if (msg?.namespace) {
        applyLocalCacheInvalidation(msg.namespace, msg.scope || 'global', msg.version);
      }
    } catch {
      // Ignore malformed cache invalidation packet
    }
  };

  if (typeof subClient.on === 'function') {
    subClient.on('message', onMessage);
  }
  if (typeof subClient.subscribe === 'function') {
    await subClient.subscribe(CACHE_INVALIDATE_CHANNEL);
  }
  pubSubActive = true;
  return true;
};

export const closeCacheInvalidationPubSub = async () => {
  pubSubActive = false;
  if (pubSubSubscriber) {
    try {
      if (typeof pubSubSubscriber.unsubscribe === 'function') {
        await pubSubSubscriber.unsubscribe(CACHE_INVALIDATE_CHANNEL).catch(() => {});
      }
      if (typeof pubSubSubscriber.quit === 'function') {
        await pubSubSubscriber.quit().catch(() => {});
      } else if (typeof pubSubSubscriber.disconnect === 'function') {
        pubSubSubscriber.disconnect();
      }
    } catch {
      // ignore
    }
    pubSubSubscriber = null;
  }
  pubSubPublisher = null;
};

export const isRedisHealthy = (client = getRedisClient()) => {
  if (!client) return false;
  if (typeof client.status === 'string') {
    return ['ready', 'connect'].includes(client.status);
  }
  return true;
};

export const clearAllL1Cache = () => {
  l1Store.clear();
  l1Prepared.clear();
  l1Versions.clear();
  inFlightRequests.clear();
};

mongoose.connection.on('disconnected', clearAllL1Cache);
registerRedisCloseHook(closeCacheInvalidationPubSub);

const evictIfNeeded = (map = l1Store) => {
  while (map.size >= MAX_L1_ENTRIES) {
    const oldestKey = map.keys().next().value;
    if (oldestKey === undefined) break;
    map.delete(oldestKey);
  }
};

export const coalesceInFlight = async (key, fn) => {
  const existing = inFlightRequests.get(key);
  if (existing) return existing;
  const promise = Promise.resolve().then(fn).finally(() => {
    if (inFlightRequests.get(key) === promise) {
      inFlightRequests.delete(key);
    }
  });
  inFlightRequests.set(key, promise);
  return promise;
};

export const buildPrecompressedPayload = (payload) => {
  const jsonBuf = Buffer.from(JSON.stringify(payload), 'utf8');
  let gzipBuf = null;
  if (jsonBuf.length >= 1024) {
    try {
      const gz = zlib.gzipSync(jsonBuf, { level: zlib.constants.Z_BEST_SPEED });
      if (gz.length < jsonBuf.length) gzipBuf = gz;
    } catch {
      gzipBuf = null;
    }
  }
  return { payload, jsonBuf, gzipBuf };
};

export const sendPreparedJson = (req, res, entry, statusCode = 200) => {
  if (!entry || typeof entry !== 'object') {
    return res.status(statusCode).json(entry);
  }
  const wantsGzip = /\bgzip\b/i.test(String(req.headers?.['accept-encoding'] || ''));
  if (!res.getHeader('Content-Type')) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
  }
  if (wantsGzip && entry.gzipBuf) {
    res.setHeader('Content-Encoding', 'gzip');
    const existingVary = res.getHeader('Vary');
    if (existingVary) {
      if (!String(existingVary).includes('Accept-Encoding')) {
        res.setHeader('Vary', `${existingVary}, Accept-Encoding`);
      }
    } else {
      res.setHeader('Vary', 'Accept-Encoding');
    }
    res.removeHeader('Content-Length');
    return res.status(statusCode).end(entry.gzipBuf);
  }
  if (entry.jsonBuf) {
    return res.status(statusCode).end(entry.jsonBuf);
  }
  return res.status(statusCode).json(entry.payload ?? entry);
};

export const getCacheVersion = async (namespace, tenantId) => {
  const scope = String(tenantId || 'global');
  const vKey = `ver:${namespace}:${scope}`;
  if (pubSubActive && l1Versions.has(vKey)) {
    return String(l1Versions.get(vKey));
  }
  const redis = getRedisClient();
  if (redis && isRedisHealthy(redis)) {
    try {
      let ver = await redis.get(vKey);
      if (!ver) {
        ver = '1';
        await redis.set(vKey, '1');
      }
      const numVer = Number(ver);
      if (Number.isFinite(numVer)) l1Versions.set(vKey, numVer);
      return String(ver);
    } catch {
      // Fail open to L1 version
    }
  }
  let ver = l1Versions.get(vKey);
  if (!ver) {
    ver = 1;
    l1Versions.set(vKey, ver);
  }
  return String(ver);
};

export const bumpCacheVersion = async (namespace, tenantId) => {
  const scope = String(tenantId || 'global');
  const vKey = `ver:${namespace}:${scope}`;
  applyLocalCacheInvalidation(namespace, scope);

  const redis = pubSubPublisher || getRedisClient();
  if (redis && isRedisHealthy(redis)) {
    try {
      const nextVer = await redis.incr(vKey);
      if (Number.isFinite(Number(nextVer))) l1Versions.set(vKey, Number(nextVer));
      if (typeof redis.publish === 'function') {
        await redis.publish(
          CACHE_INVALIDATE_CHANNEL,
          JSON.stringify({ originId: INSTANCE_ID, namespace, scope, version: nextVer, ts: Date.now() })
        ).catch(() => {});
      }
    } catch {
      // Non-fatal fail-open
    }
  }
};

export const getVersionedCache = async (namespace, tenantId, subKey, l1TtlFallbackSec = 10) => {
  const scope = String(tenantId || 'global');
  const ver = await getCacheVersion(namespace, scope);
  const fullKey = `${namespace}:${scope}:v${ver}:${subKey}`;

  const entry = l1Store.get(fullKey);
  if (entry) {
    if (entry.expiresAt > Date.now()) {
      return entry.value;
    }
    l1Store.delete(fullKey);
  }

  const redis = getRedisClient();
  if (redis && isRedisHealthy(redis)) {
    try {
      const raw = await redis.get(fullKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        const effTtl = (SECURITY_CRITICAL_NAMESPACES.has(namespace) && !pubSubActive)
          ? Math.min(l1TtlFallbackSec, DEGRADED_AUTH_TTL_CAP_SEC)
          : l1TtlFallbackSec;
        evictIfNeeded(l1Store);
        l1Store.set(fullKey, {
          value: parsed,
          expiresAt: Date.now() + effTtl * 1000,
        });
        return parsed;
      }
    } catch {
      // Fail open to L1 miss
    }
  }

  return null;
};

export const setVersionedCache = async (namespace, tenantId, subKey, value, ttlSeconds = 15) => {
  const scope = String(tenantId || 'global');
  const ver = await getCacheVersion(namespace, scope);
  const fullKey = `${namespace}:${scope}:v${ver}:${subKey}`;
  const redis = getRedisClient();
  const healthyRedis = isRedisHealthy(redis);

  // Security guard: When Redis is unavailable, tightly bound auth/tenant L1 fallback to <= 2s
  const effectiveL1Ttl = (SECURITY_CRITICAL_NAMESPACES.has(namespace) && !healthyRedis)
    ? Math.min(ttlSeconds, DEGRADED_AUTH_TTL_CAP_SEC)
    : ttlSeconds;

  evictIfNeeded(l1Store);
  l1Store.set(fullKey, {
    value,
    expiresAt: Date.now() + effectiveL1Ttl * 1000,
  });

  if (redis && healthyRedis) {
    try {
      await redis.set(fullKey, JSON.stringify(value), 'EX', ttlSeconds);
    } catch {
      // Non-fatal fail-open (including Redis OOM / read-only / reconnect errors)
    }
  }
};

/**
 * Coalesced versioned cache + pre-serialized/pre-compressed L1 response helper for hot JSON GET endpoints.
 */
export const serveVersionedJson = async (req, res, { namespace, scope, subKey, ttlSeconds = 20, loader, wrapEnvelope = null }) => {
  const normScope = String(scope || 'global');
  const ver = await getCacheVersion(namespace, normScope);
  const prepKey = `${namespace}:${normScope}:v${ver}:${subKey}`;

  const prepHit = l1Prepared.get(prepKey);
  if (prepHit && prepHit.expiresAt > Date.now()) {
    return sendPreparedJson(req, res, prepHit.entry);
  }
  l1Prepared.delete(prepKey);

  const cachedPayload = await getVersionedCache(namespace, normScope, subKey, ttlSeconds);
  if (cachedPayload !== null) {
    const wireBody = wrapEnvelope ? wrapEnvelope(cachedPayload) : cachedPayload;
    const entry = buildPrecompressedPayload(wireBody);
    evictIfNeeded(l1Prepared);
    l1Prepared.set(prepKey, { entry, expiresAt: Date.now() + ttlSeconds * 1000 });
    return sendPreparedJson(req, res, entry);
  }

  const computed = await coalesceInFlight(`cf:${prepKey}`, async () => {
    const data = await loader();
    await setVersionedCache(namespace, normScope, subKey, data, ttlSeconds);
    return data;
  });

  const wireBody = wrapEnvelope ? wrapEnvelope(computed) : computed;
  const entry = buildPrecompressedPayload(wireBody);
  evictIfNeeded(l1Prepared);
  l1Prepared.set(prepKey, { entry, expiresAt: Date.now() + ttlSeconds * 1000 });
  return sendPreparedJson(req, res, entry);
};

export const invalidateMenuCaches = async (tenantId) => {
  await Promise.all([
    bumpCacheVersion('menu', tenantId),
    bumpCacheVersion('availability', tenantId),
  ]);
};

export const invalidateOrderCaches = async (tenantId, { todayOnly = false } = {}) => {
  const tasks = [
    bumpCacheVersion('orderStats', tenantId),
    bumpCacheVersion('orderList', tenantId),
    bumpCacheVersion('analytics', tenantId),
  ];
  if (!todayOnly) {
    tasks.push(
      bumpCacheVersion('orderPrevStats', tenantId),
      bumpCacheVersion('analyticsHist', tenantId),
    );
  }
  await Promise.all(tasks);
};
