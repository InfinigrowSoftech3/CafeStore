import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { Server } from 'socket.io';
import Tenant from '../models/Tenant.js';
import User from '../models/User.js';
import Branch from '../models/Branch.js';
import { runWithSystemTenantAccess, runWithTenant } from '../utils/tenantContext.js';
import { effectiveRole, hasPermission } from '../middleware/auth.js';
import { registerSocketOrderEmitter, registerSocketTableEmitter } from './liveUpdates.js';
import { resolveThemeId, VALID_APPEARANCES } from '../config/themes.js';

let ioInstance = null;

const VALID_STATIONS = new Set(['ALL', 'BAR', 'KITCHEN', 'BAKERY', 'DESSERT']);

const parseCookieToken = (cookieHeader = '') => {
  if (!cookieHeader || typeof cookieHeader !== 'string') return '';
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === 'token' || key === 'accessToken' || key === 'auth_token') {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return '';
};

const extractSocketToken = (socket) => {
  const authToken = socket.handshake.auth?.token;
  if (typeof authToken === 'string' && authToken.trim()) {
    return authToken.trim().replace(/^Bearer\s+/i, '');
  }
  const authHeader = socket.handshake.headers?.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const queryToken = socket.handshake.query?.token;
  if (typeof queryToken === 'string' && queryToken.trim()) {
    return queryToken.trim().replace(/^Bearer\s+/i, '');
  }
  return parseCookieToken(socket.handshake.headers?.cookie);
};

const getBranchRoom = (tenantId, branchId) =>
  `cafe:${String(tenantId)}:branch:${String(branchId)}`;

const getAllBranchesRoom = (tenantId) =>
  `cafe:${String(tenantId)}:all-branches`;

const getCafeRoom = (tenantId) =>
  `cafe:${String(tenantId)}`;

const getPublicBrandingRoom = (tenantId) =>
  `cafe:${String(tenantId)}:public-branding`;

const getStationRoom = (tenantId, branchId, station) =>
  branchId
    ? `cafe:${String(tenantId)}:branch:${String(branchId)}:station:${station}`
    : `cafe:${String(tenantId)}:station:${station}`;

const resolveAuthorizedBranch = async ({ tenantId, user, requestedBranchId }) => {
  const role = effectiveRole(user);
  const candidateId = requestedBranchId || user?.branchId || null;

  if (!candidateId || candidateId === 'all' || candidateId === 'ALL') {
    if (['owner', 'admin'].includes(role) || !user?.branchId) {
      return null;
    }
    return String(user.branchId);
  }

  if (!mongoose.isValidObjectId(candidateId)) {
    return user?.branchId ? String(user.branchId) : null;
  }

  const branchDoc = await runWithTenant(tenantId, async () =>
    await Branch.findOne({ _id: candidateId, active: true }).select('_id').lean()
  );

  if (!branchDoc) {
    return null;
  }

  // Enforce accessibleBranches when explicitly scoped on non-owner/admin staff
  if (
    !['owner', 'admin'].includes(role) &&
    Array.isArray(user?.accessibleBranches) &&
    user.accessibleBranches.length > 0
  ) {
    const allowedSet = new Set(user.accessibleBranches.map((id) => String(id)));
    if (user.branchId) allowedSet.add(String(user.branchId));
    if (!allowedSet.has(String(branchDoc._id))) {
      return user.branchId ? String(user.branchId) : null;
    }
  }

  return String(branchDoc._id);
};

export const emitOrderSocketEvent = (eventName, orderPayload) => {
  if (!ioInstance || !orderPayload?.tenantId) return;

  const tenantId = String(orderPayload.tenantId);
  const branchId = orderPayload.branchId ? String(orderPayload.branchId) : null;
  const targetRooms = branchId
    ? [getBranchRoom(tenantId, branchId), getAllBranchesRoom(tenantId)]
    : [getCafeRoom(tenantId)];

  const envelope = {
    eventId: crypto.randomUUID(),
    eventType: eventName,
    emittedAt: new Date().toISOString(),
    cafeId: tenantId,
    branchId,
    order: orderPayload,
  };

  ioInstance.to(targetRooms).emit(eventName, envelope);
};

export const emitTableSocketEvent = (eventName, tablePayload) => {
  if (!ioInstance || !tablePayload?.tenantId) return;

  const tenantId = String(tablePayload.tenantId);
  const branchId = tablePayload.branchId ? String(tablePayload.branchId) : null;
  const targetRooms = branchId
    ? [getBranchRoom(tenantId, branchId), getAllBranchesRoom(tenantId)]
    : [getCafeRoom(tenantId)];

  const envelope = {
    eventId: crypto.randomUUID(),
    eventType: eventName,
    emittedAt: new Date().toISOString(),
    cafeId: tenantId,
    branchId,
    table: tablePayload,
  };

  ioInstance.to(targetRooms).emit(eventName, envelope);
};

export const emitCafeBrandingUpdated = (tenantId, branding) => {
  if (!ioInstance || !tenantId || !branding) return;
  const tid = String(tenantId);
  const resolvedTheme = resolveThemeId(branding.theme);
  const appearance = VALID_APPEARANCES.includes(branding.appearance) ? branding.appearance : 'light';
  const normalizedBranding = {
    ...branding,
    theme: resolvedTheme,
    appearance,
    useCustomPrimary:
      branding.useCustomPrimary === true ||
      resolvedTheme === 'custom',
  };
  const safePayload = {
    cafeId: tid,
    branding: normalizedBranding,
    emittedAt: new Date().toISOString(),
  };
  ioInstance.to([getCafeRoom(tid), getPublicBrandingRoom(tid)]).emit('cafe:branding_updated', safePayload);
};

export const getSocketServer = () => ioInstance;

export const initSocketServer = (httpServer, { isAllowedOrigin } = {}) => {
  if (!httpServer) return null;

  const io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (!origin || typeof isAllowedOrigin !== 'function' || isAllowedOrigin(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Origin is not allowed by Socket.IO CORS'));
      },
      credentials: true,
      methods: ['GET', 'POST'],
    },
    transports: ['websocket', 'polling'],
    pingTimeout: 20000,
    pingInterval: 25000,
  });

  // Strict JWT authentication & multi-tenant binding middleware
  // Public customer sockets may join ONLY the non-sensitive public-branding room for their resolved cafeSlug/cafeId.
  io.use(async (socket, next) => {
    try {
      const terminalHint = socket.handshake.auth?.terminal;
      const token = extractSocketToken(socket);

      if (!token && terminalHint === 'customer') {
        const cafeIdentifier = String(
          socket.handshake.auth?.cafeId ||
          socket.handshake.auth?.cafeSlug ||
          socket.handshake.query?.cafeId ||
          socket.handshake.query?.cafeSlug ||
          ''
        ).trim();
        if (!cafeIdentifier) {
          return next(new Error('Cafe identifier is required for customer live branding.'));
        }
        const cafe = mongoose.isValidObjectId(cafeIdentifier)
          ? await Tenant.findOne({ _id: cafeIdentifier, status: 'active' }).select('_id').lean()
          : await Tenant.findOne({ slug: cafeIdentifier.toLowerCase(), status: 'active' }).select('_id').lean();
        if (!cafe) {
          return next(new Error('Cafe not found or suspended.'));
        }
        socket.data = {
          isPublicCustomer: true,
          tenantId: String(cafe._id),
          terminal: 'customer',
        };
        return next();
      }

      if (!token) {
        return next(new Error('Authentication token is required.'));
      }

      const secret = process.env.JWT_SECRET;
      if (!secret || secret.length < 32) {
        return next(new Error('Server authentication is misconfigured.'));
      }

      const decoded = jwt.verify(token, secret);
      const user = await runWithSystemTenantAccess(async () =>
        await User.findById(decoded.id)
          .select('-password -twoFactorSecretEncrypted -twoFactorPendingSecretEncrypted -twoFactorLastCodeStep -recoveryCodes')
          .lean()
      );

      if (!user || user.active === false || user.deletedAt || ['suspended', 'inactive'].includes(user.status)) {
        return next(new Error('User account is inactive or not found.'));
      }

      if (typeof decoded.tv === 'number' && decoded.tv !== (user.tokenVersion || 0)) {
        return next(new Error('Session revoked. Please sign in again.'));
      }

      const tenantId = String(user.tenantId || decoded.tenantId || '');
      if (!tenantId) {
        return next(new Error('Tenant context could not be resolved.'));
      }

      const role = effectiveRole(user);
      const allowedSocketAccess =
        ['owner', 'admin', 'manager', 'cashier', 'kitchen', 'waiter'].includes(role) ||
        hasPermission(user, 'kds.access') ||
        hasPermission(user, 'pos.access') ||
        hasPermission(user, 'pos.create_order');

      if (!allowedSocketAccess) {
        return next(new Error('Insufficient permissions for terminal live sync.'));
      }

      const requestedBranchId =
        socket.handshake.auth?.branchId ||
        socket.handshake.query?.branchId ||
        socket.handshake.headers?.['x-branch-id'] ||
        null;

      const resolvedBranchId = await resolveAuthorizedBranch({
        tenantId,
        user,
        requestedBranchId,
      });

      const rawStation = String(
        socket.handshake.auth?.station || socket.handshake.query?.station || 'ALL'
      ).toUpperCase();
      const station = VALID_STATIONS.has(rawStation) ? rawStation : 'ALL';
      const terminal = ['kds', 'pos', 'admin'].includes(socket.handshake.auth?.terminal)
        ? socket.handshake.auth.terminal
        : 'kds';

      socket.data = {
        userId: String(user._id),
        userName: user.name,
        role,
        tenantId,
        branchId: resolvedBranchId,
        terminal,
        station,
        user,
      };

      return next();
    } catch (err) {
      if (process.env.NODE_ENV !== 'production') {
        console.warn('[Socket.IO Auth Error]', err?.name, err?.message);
      }
      return next(new Error(err?.name === 'TokenExpiredError' ? 'Token expired' : 'Unauthorized socket connection'));
    }
  });

  io.on('connection', (socket) => {
    if (socket.data?.isPublicCustomer) {
      socket.join(getPublicBrandingRoom(socket.data.tenantId));
      socket.emit('socket:ready', {
        cafeId: socket.data.tenantId,
        terminal: 'customer',
        connectedAt: new Date().toISOString(),
      });
      return;
    }

    const { tenantId, branchId, terminal, station } = socket.data;

    // 1. Join café-wide room & terminal room
    socket.join(getCafeRoom(tenantId));
    socket.join(`cafe:${tenantId}:${terminal}`);

    // 2. Join branch-specific room (or all-branches room if unscoped)
    if (branchId) {
      socket.join(getBranchRoom(tenantId, branchId));
      socket.join(`cafe:${tenantId}:branch:${branchId}:${terminal}`);
    } else {
      socket.join(getAllBranchesRoom(tenantId));
    }

    // 3. Join station-specific room
    socket.join(getStationRoom(tenantId, branchId, station));

    socket.emit('socket:ready', {
      cafeId: tenantId,
      branchId,
      terminal,
      station,
      connectedAt: new Date().toISOString(),
    });

    // Dynamic station switch within authenticated café + branch
    socket.on('kds:set-station', (payload = {}) => {
      const nextStation = String(payload?.station || 'ALL').toUpperCase();
      if (!VALID_STATIONS.has(nextStation)) return;
      const oldStation = socket.data.station;
      if (oldStation) {
        socket.leave(getStationRoom(tenantId, socket.data.branchId, oldStation));
      }
      socket.data.station = nextStation;
      socket.join(getStationRoom(tenantId, socket.data.branchId, nextStation));
    });

    // Dynamic branch switch verified strictly against authenticated café
    socket.on('terminal:set-branch', async (payload = {}, ack) => {
      try {
        const nextBranch = await resolveAuthorizedBranch({
          tenantId,
          user: socket.data.user,
          requestedBranchId: payload?.branchId || null,
        });

        if (socket.data.branchId) {
          socket.leave(getBranchRoom(tenantId, socket.data.branchId));
          socket.leave(`cafe:${tenantId}:branch:${socket.data.branchId}:${terminal}`);
          socket.leave(getStationRoom(tenantId, socket.data.branchId, socket.data.station));
        } else {
          socket.leave(getAllBranchesRoom(tenantId));
        }

        socket.data.branchId = nextBranch;
        if (nextBranch) {
          socket.join(getBranchRoom(tenantId, nextBranch));
          socket.join(`cafe:${tenantId}:branch:${nextBranch}:${terminal}`);
        } else {
          socket.join(getAllBranchesRoom(tenantId));
        }
        socket.join(getStationRoom(tenantId, nextBranch, socket.data.station));

        if (typeof ack === 'function') {
          ack({ ok: true, cafeId: tenantId, branchId: nextBranch });
        }
      } catch (err) {
        if (typeof ack === 'function') {
          ack({ ok: false, error: err.message });
        }
      }
    });
  });

  ioInstance = io;
  registerSocketOrderEmitter(emitOrderSocketEvent);
  registerSocketTableEmitter(emitTableSocketEvent);
  return io;
};

export const closeSocketServer = async () => {
  registerSocketOrderEmitter(null);
  registerSocketTableEmitter(null);
  if (!ioInstance) return;
  const current = ioInstance;
  ioInstance = null;
  await new Promise((resolve) => {
    current.close(() => resolve());
  });
};
