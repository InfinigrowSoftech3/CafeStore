import { liveSubscriberCount, getSubscribers } from '../services/liveUpdates.js';

const MAX_SAMPLES = 1000;
const latencySamples = [];
let sampleCursor = 0;

const counters = {
  httpRequestsTotal: 0,
  httpErrors4xx: 0,
  httpErrors5xx: 0,
  slowQueriesTotal: 0,
  orderCreationFailures: 0,
  paymentFailures: 0,
};

export const recordHttpMetric = (status, durationMs) => {
  counters.httpRequestsTotal += 1;
  if (status >= 500) counters.httpErrors5xx += 1;
  else if (status >= 400) counters.httpErrors4xx += 1;

  if (latencySamples.length < MAX_SAMPLES) {
    latencySamples.push(durationMs);
  } else {
    latencySamples[sampleCursor] = durationMs;
    sampleCursor = (sampleCursor + 1) % MAX_SAMPLES;
  }
};

export const incrementMetric = (name, by = 1) => {
  if (Object.prototype.hasOwnProperty.call(counters, name)) {
    counters[name] += by;
  }
};

const percentile = (sorted, p) => {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Number(sorted[idx].toFixed(2));
};

export const getMetricsSnapshot = () => {
  const sorted = [...latencySamples].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const mem = process.memoryUsage();
  const subs = getSubscribers();
  let sseConnections = 0;
  for (const set of subs.values()) sseConnections += set.size;

  return {
    timestamp: new Date().toISOString(),
    uptimeSec: Number(process.uptime().toFixed(2)),
    memory: {
      rssMB: Number((mem.rss / 1048576).toFixed(2)),
      heapUsedMB: Number((mem.heapUsed / 1048576).toFixed(2)),
      heapTotalMB: Number((mem.heapTotal / 1048576).toFixed(2)),
    },
    http: {
      ...counters,
      recentWindowSize: sorted.length,
      avgLatencyMs: sorted.length ? Number((sum / sorted.length).toFixed(2)) : 0,
      p50LatencyMs: percentile(sorted, 50),
      p95LatencyMs: percentile(sorted, 95),
      p99LatencyMs: percentile(sorted, 99),
    },
    realtime: {
      activeChannels: subs.size,
      activeSseConnections: sseConnections,
    },
  };
};
