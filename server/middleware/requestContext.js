import { randomUUID } from 'node:crypto';
import { recordHttpMetric } from '../utils/metrics.js';

export const requestContext = (req, res, next) => {
  const requestId = randomUUID();
  const startedAt = process.hrtime.bigint();
  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
    recordHttpMetric(res.statusCode, durationMs);
    if (process.env.NODE_ENV === 'test') return;
    process.stdout.write(`${JSON.stringify({
      timestamp: new Date().toISOString(),
      level: res.statusCode >= 500 ? 'error' : 'info',
      event: 'http.request',
      requestId,
      method: req.method,
      path: String(req.originalUrl || req.url).split('?')[0],
      status: res.statusCode,
      durationMs: Number(durationMs.toFixed(2)),
      ...(req.tenantId ? { tenantId: String(req.tenantId) } : {}),
    })}\n`);
  });
  next();
};
