import express from 'express';
import http from 'http';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import { fileURLToPath } from 'url';
import path from 'path';
import { connectDB } from './config/db.js';
import { createRateLimitStore, getRedisClient, closeRedis } from './config/redis.js';

// Routes
import authRoutes from './routes/auth.js';
import menuRoutes from './routes/menu.js';
import categoryRoutes from './routes/categories.js';
import orderRoutes from './routes/orders.js';
import paymentRoutes from './routes/payment.js';
import tableRoutes from './routes/tables.js';
import branchRoutes from './routes/branches.js';
import posRoutes from './routes/pos.js';
import expenseRoutes from './routes/expenses.js';
import supplierRoutes from './routes/suppliers.js';
import purchaseRoutes from './routes/purchases.js';
import reviewRoutes from './routes/reviews.js';
import aiRoutes from './routes/aiAssistant.js';
import uploadRoutes from './routes/upload.js';
import galleryRoutes from './routes/gallery.js';
import sessionRoutes from './routes/session.js';
import contactRoutes from './routes/contact.js';
import analyticsRoutes from './routes/analytics.js';
import inventoryRoutes from './routes/inventory.js';
import customerRoutes from './routes/customers.js';
import marketingRoutes from './routes/marketing.js';
import notificationRoutes from './routes/notifications.js';
import pushRoutes from './routes/push.js';
import userRoutes, { handleGetAuditLogs } from './routes/users.js';
import roleRoutes from './routes/roles.js';
import couponRoutes from './routes/coupons.js';
import tenantRoutes from './routes/tenant.js';
import platformAuthRoutes from './routes/platformAuth.js';
import platformAdminRoutes from './routes/platformAdmin.js';
import billingRoutes from './routes/billing.js';
import publicCafesRoutes from './routes/publicCafes.js';
import cafesRoutes from './routes/cafes.js';
import cafeProfileRoutes from './routes/cafeProfile.js';
import adminCafesRoutes from './routes/adminCafes.js';
import { startCampaignScheduler, stopCampaignScheduler } from './services/campaignRunner.js';
import {
  recoverPendingPaidOrders,
  startFulfilmentRecoveryWorker,
  stopFulfilmentRecoveryWorker,
} from './services/fulfilmentService.js';
import { closeAllLiveStreams, closeLiveUpdatesRedis } from './services/liveUpdates.js';
import { startTableLifecycleWorker, stopTableLifecycleWorker } from './services/tableLifecycle.js';
import { initSocketServer, closeSocketServer } from './services/socketServer.js';
import { isEmailConfigured } from './services/emailService.js';
import { requestContext } from './middleware/requestContext.js';
import { compressionMiddleware } from './middleware/compression.js';
import { validateRequestEnvelope } from './middleware/requestValidation.js';
import { tenantResolver } from './middleware/tenant.js';
import { protect, authorizeRolesOrPermissions } from './middleware/auth.js';
import { validateEnv, isPaymentsEnabled } from './config/env.js';
import { logRouteNotFound } from './utils/logger.js';
import { getMetricsSnapshot } from './utils/metrics.js';

dotenv.config();

// Enforce environment security check on startup in production
validateEnv();

const normalizeOrigin = (value) => String(value || '').trim().replace(/\/+$/, '');

export const createApp = ({ razorpayFactory, errorTracker } = {}) => {
  validateEnv();
  const app = express();
  if (razorpayFactory) app.locals.razorpayFactory = razorpayFactory;
  // Trust proxy configuration
  // Render terminates TLS and acts as 1 reverse proxy hop in front of the Node service.
  // If DNS is proxied via Cloudflare, TRUST_PROXY_HOPS should be configured to 2 (Cloudflare + Render).
  // Default: 1 hop.
  const trustHopsRaw = process.env.TRUST_PROXY_HOPS ?? process.env.TRUST_PROXY;
  if (trustHopsRaw !== undefined) {
    const parsedHop = Number(trustHopsRaw);
    app.set('trust proxy', Number.isInteger(parsedHop) ? parsedHop : trustHopsRaw === 'true' ? true : trustHopsRaw);
  } else {
    // Default to 1 hop on Render
    app.set('trust proxy', 1);
  }
  app.use(requestContext);
  app.use(compressionMiddleware);

  // Security middleware
  app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    crossOriginOpenerPolicy: { policy: 'same-origin' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
        imgSrc: ["'self'", "data:", "https:", "blob:"],
        connectSrc: ["'self'", "https://api.razorpay.com", "wss:", "ws:"],
        frameAncestors: ["'none'"],
        frameSrc: ["'none'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
      },
    },
    frameguard: { action: 'deny' },
    xssFilter: true,
    noSniff: true,
  }));
  app.use(cookieParser());

  const productionOrigins = new Set([
    'https://cafestore-admin.vercel.app',
    'https://cafestore-pos.vercel.app',
    'https://cafestore-kds.vercel.app',
    'https://cafestore-customer.vercel.app',
    'https://cafestore-superadmin.vercel.app',

    'https://cafe.infinigrowsoftech.com',
    'https://admin-cafe.infinigrowsoftech.com',
    'https://superadmin-cafe.infinigrowsoftech.com',
    'https://superadmin.infinigrowsoftech.com',
    'https://super-admin.infinigrowsoftech.com',
    ...[
      process.env.CLIENT_URL,
      process.env.CUSTOMER_APP_URL,
      process.env.POS_APP_URL,
      process.env.KDS_APP_URL,
      process.env.ADMIN_CLIENT_URL,
      process.env.ADMIN_APP_URL,
      process.env.CLIENT_URLS,
      process.env.ADMIN_CLIENT_URLS,
      process.env.SUPER_ADMIN_APP_URL,
      process.env.SUPERADMIN_CLIENT_URL,
      process.env.ALLOWED_ORIGINS,
      process.env.STAGING_ALLOWED_ORIGINS,
    ]
      .flatMap((v) => String(v || '').split(','))
      .map(normalizeOrigin)
      .filter(Boolean),
  ]);
  const isAllowedOrigin = (origin) => {
    if (!origin) return true;
    const normalized = normalizeOrigin(origin);
    try {
      const parsed = new URL(normalized);
      if (process.env.NODE_ENV !== 'production' && (parsed.hostname === 'localhost' || parsed.hostname.endsWith('.localhost') || parsed.hostname === '127.0.0.1')) return true;

    } catch { /* ignore parsing errors */ }
    const tenantBaseDomain = String(process.env.TENANT_BASE_DOMAIN || '').trim().toLowerCase().replace(/^\.+|\.+$/g, '');
    let tenantCustomerOrigin = false;
    if (tenantBaseDomain) {
      try {
        const parsed = new URL(normalized);
        const prefix = parsed.hostname.endsWith(`.${tenantBaseDomain}`)
          ? parsed.hostname.slice(0, -(tenantBaseDomain.length + 1)) : '';
        tenantCustomerOrigin = parsed.protocol === 'https:' && Boolean(prefix) && !prefix.includes('.') && prefix !== 'admin';
      } catch { tenantCustomerOrigin = false; }
    }
    let isCafestoreVercel = false;
    try {
      const parsed = new URL(normalized);
      if (parsed.protocol === 'https:' && /^cafestore-(customer|admin|pos|kds|superadmin)(-[a-z0-9-]+)?\.vercel\.app$/.test(parsed.hostname)) {
        isCafestoreVercel = true;
      }
    } catch { /* ignore parsing errors */ }
    if (process.env.NODE_ENV === 'production') {
      return productionOrigins.has(normalized) || tenantCustomerOrigin || isCafestoreVercel;
    }
    // Development/staging: allow configured origins + localhost
    const devOrigins = new Set([
      ...[
        process.env.CLIENT_URL,
        process.env.CUSTOMER_APP_URL,
        process.env.ADMIN_CLIENT_URL,
        process.env.ADMIN_APP_URL,
        process.env.SUPER_ADMIN_APP_URL,
        process.env.SUPERADMIN_CLIENT_URL,
      ]
        .flatMap((v) => String(v || '').split(','))
        .map(normalizeOrigin)
        .filter(Boolean),
      'http://localhost:5173', 'http://localhost:4173',
      'http://localhost:5174', 'http://localhost:4174',
      'http://localhost:5175', 'http://localhost:4175',
      'http://localhost:5176', 'http://localhost:4176',
      'http://localhost:5177', 'http://localhost:4177',
      'http://localhost:3000',
    ]);
    return devOrigins.has(normalized) || productionOrigins.has(normalized) || tenantCustomerOrigin || isCafestoreVercel;
  };
  app.locals.isAllowedOrigin = isAllowedOrigin;

  // Production allows the existing customer/admin origins plus one-label tenant customer subdomains.
  app.use(cors({
    origin: (origin, callback) => {
      if (isAllowedOrigin(origin)) return callback(null, true);
      const error = new Error('Origin is not allowed by CORS');
      error.status = 403;
      return callback(error);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type', 'Authorization', 'Idempotency-Key', 'idempotency-key',
      'X-Requested-With', 'x-requested-with', 'X-Order-Access-Token', 'x-order-access-token',
      'X-Tenant-Slug', 'x-tenant-slug', 'X-Tenant-Id', 'x-tenant-id',
      'X-Branch-Id', 'x-branch-id', 'X-Branch-ID',
      'X-Table-Token', 'x-table-token', 'X-Cafe-ID', 'x-cafe-id',
      'X-QR-TOKEN', 'x-qr-token', 'Accept', 'accept', 'Origin', 'origin',
      'Cache-Control', 'cache-control', 'Pragma', 'pragma'
    ],
    maxAge: 86400,
  }));

  app.use((req, res, next) => {
    const isLocalhost = (req.hostname === 'localhost' || req.hostname === '127.0.0.1' || req.hostname.endsWith('.localhost')) && process.env.NODE_ENV !== 'production';
    if (!isLocalhost && ['production', 'staging'].includes(process.env.NODE_ENV) && !req.secure) {
      return res.status(426).json({ error: 'HTTPS is required.', code: 'HTTPS_REQUIRED' });
    }
    next();
  });

  // ── Unauthenticated, un-rate-limited health & readiness probes ─────────────
  // GET /health - Instant response, no DB check, unauthenticated, excluded from rate limiting
  app.get('/health', (req, res) => {
    res.status(200).json({
      status: 'ok',
      database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
    });
  });

  // GET /ready - MongoDB ping probe (returns 503 if ping fails), excluded from rate limiting
  app.get('/ready', async (req, res) => {
    try {
      if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
        return res.status(503).json({
          status: 'unavailable',
          database: 'disconnected',
        });
      }
      await mongoose.connection.db.admin().ping();
      return res.status(200).json({
        status: 'ok',
      database: 'connected',
      });
    } catch (err) {
      return res.status(503).json({
        status: 'unavailable',
        database: 'disconnected',
        error: err.message,
      });
    }
  });

  // ── Rate limiting ──────────────────────────────────────────────────────────
  const appEnv = process.env.NODE_ENV || 'development';
  if (!['development', 'test'].includes(appEnv) || process.env.ENABLE_RATE_LIMITING === 'true') {
    const WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000;
    const API_MAX = Number(process.env.RATE_LIMIT_MAX) || 1500;
    const PUBLIC_MAX = Number(process.env.PUBLIC_RATE_LIMIT_MAX) || 1500;
    const AUTH_MAX = Number(process.env.AUTH_RATE_LIMIT_MAX) || 20;
    const SENSITIVE_MAX = Number(process.env.SENSITIVE_RATE_LIMIT_MAX) || 60;

    const rateLimitHandler = (req, res) => {
      const resetTime = req.rateLimit?.resetTime;
      const retryAfterSeconds = resetTime
        ? Math.max(1, Math.ceil((resetTime.getTime() - Date.now()) / 1000))
        : Math.ceil(WINDOW_MS / 1000);
      res.set('Retry-After', String(retryAfterSeconds));
      res.status(429).json({
        error: `Too many requests. Try again in ${Math.ceil(retryAfterSeconds / 60)} minute(s).`,
        message: `Too many requests. Please wait ${retryAfterSeconds} second(s) before retrying.`,
        code: 'RATE_LIMITED',
        retryAfterSeconds,
        retryAfter: retryAfterSeconds,
      });
    };

    // Security: Keep rate limit keys strictly IP-based (derived from trusted proxy hops).
    // Never trust client-controlled headers (X-Forwarded-Host, Origin) for security decisions or rate-limit buckets.
    const keyGenerator = (req) => {
      return req.ip || req.socket?.remoteAddress || '127.0.0.1';
    };

    const base = {
      windowMs: WINDOW_MS,
      standardHeaders: true, // draft-6 / draft-7 RateLimit-* headers
      legacyHeaders: false,
      handler: rateLimitHandler,
      keyGenerator,
    };

    // Dedicated Redis stores with distinct key prefixes (falls back to memory store when Redis is unset)
    const apiStore = createRateLimitStore('rl:api:');
    const publicStore = createRateLimitStore('rl:public:');
    const authStore = createRateLimitStore('rl:auth:');
    const sensitiveStore = createRateLimitStore('rl:sensitive:');

    // Paths that have their own dedicated limiter, so the general apiLimiter skips them (no double counting)
    const OWN_LIMITER = /^\/(ready|livez|readyz|auth|payment|contact|ai|platform\/auth|menu|categories|session|tables|gallery|public|tenant)(\/|$)/;

    // General baseline for authenticated panel traffic (polling, dashboards, CRUD)
    // Fail-open when Redis is unavailable so administrative work is never interrupted
    const apiLimiter = rateLimit({
      ...base,
      limit: API_MAX,
      store: apiStore,
      passOnStoreError: true,
      skip: (req) => req.method === 'OPTIONS' || OWN_LIMITER.test(req.path),
    });

    // Relaxed limiter for read-heavy public endpoints (menu, tenant public info, tables, public endpoints)
    // Fail-open when Redis is down
    const publicLimiter = rateLimit({
      ...base,
      limit: PUBLIC_MAX,
      store: publicStore,
      passOnStoreError: true,
      skip: (req) => req.method === 'OPTIONS',
    });

    // Strict limiter ONLY for credential/OTP authentication mutation endpoints.
    // Successful logins and registrations are not counted!
    const authLimiter = rateLimit({
      ...base,
      limit: AUTH_MAX,
      store: authStore,
      passOnStoreError: true,
      skipSuccessfulRequests: true,
      skip: (req) => req.method === 'OPTIONS',
    });

    // Moderate limiter for payments, AI, contact forms
    const sensitiveLimiter = rateLimit({
      ...base,
      limit: SENSITIVE_MAX,
      store: sensitiveStore,
      passOnStoreError: true,
      skip: (req) => req.method === 'OPTIONS',
    });

    app.use('/api/', apiLimiter);

    // Read-heavy public endpoints (including tenant public info)
    app.use([
      '/api/menu',
      '/api/categories',
      '/api/session',
      '/api/tables',
      '/api/gallery',
      '/api/public',
      '/api/tenant',
    ], publicLimiter);

    // Only credential/OTP endpoints are strict. /auth/me, /auth/refresh, /auth/logout are NOT.
    app.use([
      '/api/auth/login',
      '/api/auth/setup',
      '/api/auth/forgot-password',
      '/api/auth/reset-password',
      '/api/auth/send-otp',
      '/api/auth/verify-otp',
      '/api/auth/2fa/verify',
      '/api/auth/2fa/verify-setup',
      '/api/auth/2fa/disable',
      '/api/auth/2fa/enable',
      '/api/auth/2fa/authenticator',
      '/api/auth/2fa/remove',
      '/api/platform/auth',
    ], authLimiter);

    // Session validation, refresh token and logout use the generous public limiter
    app.use(['/api/auth/refresh', '/api/auth/me', '/api/auth/logout', '/api/auth/2fa/status'], publicLimiter);

    // Sensitive mutation endpoints
    app.use(['/api/payment', '/api/contact', '/api/ai'], sensitiveLimiter);
  }

  // API health & ready endpoints (under /api so they respect apiLimiter when enabled)
  app.get('/api/health', (req, res) => {
    const ready = mongoose.connection.readyState === 1;
    res.status(200).json({
      status: 'ok',
      database: ready ? 'connected' : 'disconnected',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/ready', async (req, res) => {
    try {
      if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
        return res.status(503).json({
          status: 'unavailable',
          database: 'disconnected',
        });
      }
      await mongoose.connection.db.admin().ping();
      return res.status(200).json({
        status: 'ok',
        database: 'connected',
      });
    } catch (err) {
      return res.status(503).json({
        status: 'unavailable',
        database: 'disconnected',
        error: err.message,
      });
    }
  });

  // Observability metrics endpoint (protected in production via METRICS_SECRET)
  app.get('/api/metrics', (req, res) => {
    const metricsSecret = process.env.METRICS_SECRET;
    if (process.env.NODE_ENV === 'production') {
      if (!metricsSecret || req.headers['x-metrics-secret'] !== metricsSecret) {
        return res.status(403).json({ error: 'Metrics access forbidden.', code: 'FORBIDDEN' });
      }
    }
    return res.status(200).json({
      ...getMetricsSnapshot(),
      database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    });
  });

  app.use(['/api/payment', '/api/billing/webhook'], (req, res, next) => {
    if (!isPaymentsEnabled()) {
      return res.status(503).json({ error: 'Online payments are currently disabled on this server.', code: 'PAYMENTS_DISABLED' });
    }
    next();
  });

  // Fast-fail DB readiness guard so disconnected database never stalls requests for 10s
  app.use('/api', (req, res, next) => {
    if (['/health', '/livez', '/ready', '/readyz', '/metrics', '/debug/ip'].includes(req.path)) {
      return next();
    }
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        success: false,
        code: 'DATABASE_UNAVAILABLE',
        error: { code: 'DATABASE_UNAVAILABLE', message: 'Database connection is unavailable. Please retry shortly.' },
        message: 'Database connection is unavailable. Please retry shortly.',
      });
    }
    return next();
  });

  app.use(express.json({
    limit: '100kb',
    verify: (req, res, buffer) => {
      const pathOnly = req.originalUrl.split('?')[0];
      if (pathOnly === '/api/payment/webhook' || pathOnly === '/api/billing/webhook' || pathOnly.endsWith('/webhook')) req.rawBody = Buffer.from(buffer);
    },
  }));
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));
  app.use('/uploads', express.static('uploads', {
    maxAge: '1d',
    immutable: true,
    setHeaders: (res, filePath) => {
      res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=604800, immutable');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      if (String(filePath || '').toLowerCase().endsWith('.svg')) {
        res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox");
      }
    },
  }));
  app.use(validateRequestEnvelope);
  app.use(tenantResolver);

  // Set no-store Cache-Control on private, authenticated, and administrative responses
  const noStorePrivateCache = (req, res, next) => {
    res.set({
      'Cache-Control': 'no-store, no-cache, must-revalidate, private',
      'Pragma': 'no-cache',
      'Expires': '0',
    });
    next();
  };
  app.use([
    '/api/auth',
    '/api/cafe',
    '/api/cafes/current',
    '/api/tenant/settings',
    '/api/tenant/billing',
    '/api/admin',
    '/api/platform/auth',
    '/api/platform/admin',
    '/api/users',
    '/api/tenant/users',
    '/api/staff',
    '/api/roles',
    '/api/permissions',
    '/api/audit-logs',
    '/api/analytics',
    '/api/customers',
    '/api/expenses',
    '/api/suppliers',
    '/api/purchases',
    '/api/inventory',
    '/api/pos',
    '/api/branches',
    '/api/marketing',
    '/api/notifications',
  ], noStorePrivateCache);

  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/tenant/users', userRoutes);
  app.use('/api/staff', userRoutes);
  app.get('/api/audit-logs', protect, authorizeRolesOrPermissions(['owner'], ['staff.view']), handleGetAuditLogs);
  app.use('/api', roleRoutes);
  app.use('/api/menu', menuRoutes);
  app.use('/api/categories', categoryRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/payment', paymentRoutes);
  app.use('/api/tables', tableRoutes);
  app.use('/api/branches', branchRoutes);
  app.use('/api/pos', posRoutes);
  app.use('/api/expenses', expenseRoutes);
  app.use('/api/suppliers', supplierRoutes);
  app.use('/api/purchases', purchaseRoutes);
  app.use('/api/reviews', reviewRoutes);
  app.use('/api/ai', aiRoutes);
  app.use('/api/upload', uploadRoutes);
  app.use('/api/gallery', galleryRoutes);
  app.use('/api/session', sessionRoutes);
  app.use('/api/contact', contactRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/inventory', inventoryRoutes);
  app.use('/api/customers', customerRoutes);
  app.use('/api/marketing', marketingRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/push', pushRoutes);
  app.use('/api/coupons', couponRoutes);
  app.use('/api/tenant', tenantRoutes);
  app.use('/api/platform/auth', platformAuthRoutes);
  app.use('/api/platform/admin', platformAdminRoutes);
  app.use('/api/billing', billingRoutes);
  app.use('/api/tenant/billing', billingRoutes);
  app.use('/api/public', publicCafesRoutes);
  app.use('/public', publicCafesRoutes);
  app.use('/api/cafe', cafeProfileRoutes);
  app.use('/api/cafes', cafesRoutes);
  app.use('/api/admin', adminCafesRoutes);
  app.get('/api/tenant/export', (req, res, next) => res.redirect(307, '/api/tenant/billing/export'));

  app.get('/', (req, res) => {
    const ready = mongoose.connection.readyState === 1;
    res.status(200).json({
      name: 'BrewHaus Café API Server',
      status: ready ? 'online' : 'connecting',
      database: ready ? 'connected' : 'disconnected',
      health: '/api/health',
      timestamp: new Date().toISOString(),
    });
  });

  // Liveness probe: process is running
  app.get(['/livez', '/api/livez'], (req, res) => {
    return res.status(200).json({
      status: 'ok',
      database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
    });
  });

  // Readiness probe for orchestrators & Render: fails only when MongoDB is down; when Redis is down returns 200 with redis: "degraded"
  app.get(['/readyz', '/api/readyz'], async (req, res) => {
    const mongoReady = mongoose.connection.readyState === 1;
    let redisStatus = 'disabled';
    const redis = getRedisClient();
    if (redis) {
      try {
        const pingPromise = redis.ping();
        const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 2000));
        const pong = await Promise.race([pingPromise, timeoutPromise]);
        redisStatus = pong === 'PONG' ? 'connected' : 'degraded';
      } catch {
        redisStatus = 'degraded';
      }
    }

    if (!mongoReady) {
      return res.status(503).json({
        status: 'unavailable',
        database: 'disconnected',
        redis: redisStatus,
        version: '1.0.0',
        timestamp: new Date().toISOString(),
      });
    }

    return res.status(200).json({
      status: 'ok',
      database: 'connected',
      redis: redisStatus,
      version: '1.0.0',
      timestamp: new Date().toISOString(),
    });
  });

  // Temporary diagnostic route to prove client-IP path on Render
  // Disabled unless DEBUG_IP_ENDPOINT=true and protected by X-Debug-Secret header
  app.get('/api/debug/ip', (req, res) => {
    if (process.env.DEBUG_IP_ENDPOINT !== 'true') {
      return res.status(404).json({ error: 'Route not found', code: 'NOT_FOUND' });
    }
    const secret = process.env.DEBUG_IP_SECRET;
    const provided = req.headers['x-debug-secret'];
    if (!secret || !provided || provided !== secret) {
      return res.status(403).json({ error: 'Access denied: invalid or missing debug secret', code: 'FORBIDDEN' });
    }
    return res.json({
      ip: req.ip,
      ips: req.ips,
      protocol: req.protocol,
      secure: req.secure,
      hostname: req.hostname,
      headers: {
        'x-forwarded-for': req.headers['x-forwarded-for'] || null,
        'x-forwarded-proto': req.headers['x-forwarded-proto'] || null,
        'x-forwarded-host': req.headers['x-forwarded-host'] || null,
        'true-client-ip': req.headers['true-client-ip'] || null,
        'cf-connecting-ip': req.headers['cf-connecting-ip'] || null,
        'host': req.headers['host'] || null,
      },
      trustProxySetting: app.get('trust proxy'),
    });
  });

  app.use((req, res) => {
    logRouteNotFound(req);
    if (req.accepts('html')) {
      return res.status(404).send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>404 - Page Not Found | Café</title>
  <style>
    body { margin: 0; padding: 2rem; background: #120804; color: #FAF6F0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 80vh; text-align: center; }
    h1 { font-size: 2.25rem; margin-bottom: 0.5rem; color: #d4862a; }
    p { font-size: 1rem; color: #d6c7b2; max-width: 420px; margin-bottom: 1.5rem; line-height: 1.6; }
    a { display: inline-flex; align-items: center; justify-content: center; background: #d4862a; color: #1a0f08; padding: 0.75rem 1.75rem; border-radius: 9999px; text-decoration: none; font-weight: 600; min-height: 44px; transition: opacity 0.2s; }
    a:hover { opacity: 0.9; }
  </style>
</head>
<body>
  <div style="font-size: 3rem; margin-bottom: 1rem;">☕</div>
  <h1>404 · Page Not Found</h1>
  <p>The page or resource you requested could not be found. Return to our café homepage to browse our handcrafted coffee menu.</p>
  <a href="/">Return to Home</a>
</body>
</html>`);
    }
    res.status(404).json({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found',
      },
      code: 'NOT_FOUND',
    });
  });

  app.use((err, req, res, next) => {
    const status = Number(err.status || err.statusCode) || 500;
    const safeError = status >= 500 && process.env.NODE_ENV === 'production'
      ? new Error('Internal server error')
      : err;
    const tracker = app.locals.errorTracker;
    if (status >= 500 && typeof tracker === 'function') {
      try { tracker(safeError, { requestId: req.requestId, method: req.method, path: req.path }); } catch { /* Tracking must never break the response. */ }
    }
    if (status >= 500) {
      console.error(`[HTTP ${status} Error] ${req.method} ${req.originalUrl || req.url}:`, err);
      process.stderr.write(`${JSON.stringify({ timestamp: new Date().toISOString(), level: 'error', event: 'http.error', requestId: req.requestId, status, name: err.name || 'Error', message: err.message })}\n`);
    }
    const errorMessage = status >= 500
      ? (process.env.NODE_ENV === 'development' ? err.message : 'Internal server error')
      : (err.message || 'Request failed.');
    const errorCode = err.code || (status >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR');

    res.status(status).json({
      success: false,
      error: {
        code: errorCode,
        message: errorMessage,
        ...(err.details && { details: err.details }),
      },
      code: errorCode,
      requestId: req.requestId,
      ...(process.env.NODE_ENV === 'development' && status >= 500 && { stack: err.stack }),
    });
  });

  return app;
};

export const app = createApp();

export const setupGracefulShutdown = (server) => {
  let isShuttingDown = false;
  const shutdown = async (signal) => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    console.log(`[Shutdown] Received ${signal}. Draining active connections...`);

    // Force terminate if graceful shutdown hangs longer than 20 seconds
    const forceTimeout = setTimeout(() => {
      console.error('[Shutdown] Forced termination after timeout limit.');
      process.exit(1);
    }, 20000);
    forceTimeout.unref();

    try {
      // 1. Stop background campaign scheduler, durable fulfilment & table lifecycle sweepers
      stopCampaignScheduler();
      stopFulfilmentRecoveryWorker();
      stopTableLifecycleWorker();
      console.log('[Shutdown] Campaign scheduler stopped.');

      // 2. End SSE streams cleanly, close Socket.IO, and close Redis pub/sub
      closeAllLiveStreams();
      await closeSocketServer();
      await closeLiveUpdatesRedis();
      console.log('[Shutdown] SSE streams, Socket.IO, and live updates closed.');

      // 3. Stop accepting new HTTP requests
      await new Promise((resolve) => server.close(resolve));
      console.log('[Shutdown] HTTP server closed to new connections.');

      // 4. Close Mongo and Redis connections
      if (mongoose.connection.readyState !== 0) {
        await mongoose.connection.close(false);
        console.log('[Shutdown] MongoDB connection closed.');
      }

      await closeRedis();
      console.log('[Shutdown] Redis connection closed.');

      clearTimeout(forceTimeout);
      process.exit(0);
    } catch (err) {
      console.error('[Shutdown] Error during graceful shutdown:', err.message);
      process.exit(1);
    }
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
};

export const startServer = async () => {
  validateEnv();
  const port = process.env.PORT || 5000;
  await connectDB();
  try {
    const { resetStuckTables } = await import('./services/tableLifecycle.js');
    const { runWithSystemTenantAccess } = await import('./utils/tenantContext.js');
    // This is a trusted startup maintenance job that must scan every tenant.
    const healed = await runWithSystemTenantAccess(() => resetStuckTables());
    if (healed.length > 0) {
      console.log(`[Startup] Self-healed ${healed.length} stuck tables:`, healed.join(', '));
    }
  } catch (err) {
    console.error('[Startup] Notice: could not run stuck table healing:', err.message);
  }
  if (process.env.RUN_SCHEDULER !== 'false') {
    startCampaignScheduler();
    // Run immediate crash-recovery sweep on startup, then keep background durable sweeper active
    recoverPendingPaidOrders({ minAgeMs: 0 }).catch((err) => {
      console.warn('[Startup] Durable fulfilment recovery warning:', err.message);
    });
    startFulfilmentRecoveryWorker();
    startTableLifecycleWorker();
  }
  const httpServer = http.createServer(app);
  initSocketServer(httpServer, { isAllowedOrigin: app.locals.isAllowedOrigin });

  const server = httpServer.listen(port, () => {
    console.log(`Server running on port ${port}`);
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log('Server ready');
  });
  server.keepAliveTimeout = Number(process.env.HTTP_KEEP_ALIVE_TIMEOUT_MS) || 65000;
  server.headersTimeout = Number(process.env.HTTP_HEADERS_TIMEOUT_MS) || 66000;
  server.requestTimeout = Number(process.env.HTTP_REQUEST_TIMEOUT_MS) || 30000;
  setupGracefulShutdown(server);
  return server;
};

const isMainModule = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMainModule) {
  startServer().catch((error) => {
    console.error('Server startup failed:', error.message);
    process.exit(1);
  });
}


