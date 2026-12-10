import { io } from 'socket.io-client';

const resolveSocketOrigin = (baseUrl = '') => {
  const cleaned = String(baseUrl || '').trim().replace(/\/+$/, '');
  if (!cleaned) {
    return typeof window !== 'undefined' ? window.location.origin : '';
  }
  return cleaned.replace(/\/api$/i, '');
};

export const subscribeOrderSocket = ({
  baseUrl,
  getAccessToken,
  branchId = null,
  cafeId = null,
  cafeSlug = null,
  terminal = 'kds',
  station = 'ALL',
  onReady,
  onConnect,
  onDisconnect,
  onOrderNew,
  onOrderUpdated,
  onTableUpdated,
  onBrandingUpdated,
  onError,
} = {}) => {
  const socketOrigin = resolveSocketOrigin(baseUrl);
  let currentBranchId = branchId || null;
  let currentStation = station || 'ALL';
  const seenEvents = new Set();

  const markAndCheckDuplicate = (eventId) => {
    if (!eventId) return false;
    if (seenEvents.has(eventId)) return true;
    seenEvents.add(eventId);
    if (seenEvents.size > 300) {
      const oldest = seenEvents.values().next().value;
      if (oldest) seenEvents.delete(oldest);
    }
    return false;
  };

  const socket = io(socketOrigin, {
    transports: ['websocket', 'polling'],
    withCredentials: true,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
    auth: (cb) => {
      const token = typeof getAccessToken === 'function' ? getAccessToken() : '';
      cb({
        token: token || '',
        branchId: currentBranchId,
        ...(cafeId ? { cafeId } : {}),
        ...(cafeSlug ? { cafeSlug } : {}),
        terminal,
        station: currentStation,
      });
    },
  });

  socket.on('connect', () => {
    onConnect?.();
  });

  socket.on('socket:ready', (meta) => {
    onReady?.(meta);
  });

  socket.on('disconnect', (reason) => {
    onDisconnect?.(reason);
  });

  socket.on('connect_error', (err) => {
    onError?.(err);
  });

  socket.on('order:new', (payload) => {
    if (markAndCheckDuplicate(payload?.eventId)) return;
    if (payload?.order) {
      onOrderNew?.(payload.order, payload);
    }
  });

  socket.on('order:updated', (payload) => {
    if (markAndCheckDuplicate(payload?.eventId)) return;
    if (payload?.order) {
      onOrderUpdated?.(payload.order, payload);
    }
  });

  socket.on('table:updated', (payload) => {
    if (markAndCheckDuplicate(payload?.eventId)) return;
    if (payload?.table) {
      onTableUpdated?.(payload.table, payload);
    }
  });

  socket.on('cafe:branding_updated', (payload) => {
    if (payload?.branding) {
      onBrandingUpdated?.(payload.branding, payload);
    }
  });

  return {
    socket,
    setStation: (nextStation) => {
      currentStation = nextStation || 'ALL';
      if (socket.connected) {
        socket.emit('kds:set-station', { station: currentStation });
      }
    },
    setBranch: (nextBranchId) => {
      currentBranchId = nextBranchId || null;
      if (socket.connected) {
        socket.emit('terminal:set-branch', { branchId: currentBranchId });
      }
    },
    close: () => {
      socket.removeAllListeners();
      socket.disconnect();
    },
  };
};
