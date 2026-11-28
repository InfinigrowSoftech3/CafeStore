import zlib from 'node:zlib';

const COMPRESSIBLE_TYPES = /^(application\/json|text\/(?!event-stream)|application\/javascript|image\/svg\+xml)/i;
const MIN_COMPRESS_BYTES = 1024;

export const compressionMiddleware = (req, res, next) => {
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (!/\bgzip\b/i.test(acceptEncoding) || req.method === 'HEAD') {
    return next();
  }

  const origJson = res.json.bind(res);
  const origSend = res.send.bind(res);

  const sendCompressed = (body, isJson) => {
    if (res.headersSent) return;
    const cacheControl = String(res.getHeader('Cache-Control') || '');
    if (/no-transform/i.test(cacheControl) || res.getHeader('Content-Encoding')) {
      return isJson ? origJson(body) : origSend(body);
    }

    const contentType = String(res.getHeader('Content-Type') || (isJson ? 'application/json' : ''));
    if (contentType && !COMPRESSIBLE_TYPES.test(contentType)) {
      return isJson ? origJson(body) : origSend(body);
    }

    const rawBuffer = isJson
      ? Buffer.from(JSON.stringify(body), 'utf8')
      : Buffer.isBuffer(body)
        ? body
        : typeof body === 'string'
          ? Buffer.from(body, 'utf8')
          : null;

    if (!rawBuffer || rawBuffer.length < MIN_COMPRESS_BYTES) {
      if (rawBuffer && isJson) {
        if (!res.getHeader('Content-Type')) {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
        }
        return origSend(rawBuffer);
      }
      return isJson ? origJson(body) : origSend(body);
    }

    if (isJson && !res.getHeader('Content-Type')) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
    }

    zlib.gzip(rawBuffer, { level: zlib.constants.Z_BEST_SPEED }, (err, compressed) => {
      if (err || !compressed || compressed.length >= rawBuffer.length) {
        if (!res.headersSent) {
          return origSend(rawBuffer);
        }
        return;
      }
      if (res.headersSent) return;
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Vary', [res.getHeader('Vary'), 'Accept-Encoding'].filter(Boolean).join(', '));
      res.removeHeader('Content-Length');
      res.end(compressed);
    });
  };

  res.json = (body) => sendCompressed(body, true);
  res.send = (body) => {
    if (typeof body === 'object' && body !== null && !Buffer.isBuffer(body)) {
      return sendCompressed(body, true);
    }
    return sendCompressed(body, false);
  };

  next();
};
