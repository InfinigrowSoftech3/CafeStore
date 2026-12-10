import crypto from 'crypto';
import Redis from 'ioredis';

const INSTANCE_ID = crypto.randomUUID();
const REDIS_CHANNEL = 'brewhaus:live_events';

const subscribers = new Map();

let redisPublisher = null;
let redisSubscriber = null;
let socketOrderEmitter = null;
let socketTableEmitter = null;

export const registerSocketOrderEmitter = (emitterFn) => {
  socketOrderEmitter = typeof emitterFn === 'function' ? emitterFn : null;
};

export const registerSocketTableEmitter = (emitterFn) => {
  socketTableEmitter = typeof emitterFn === 'function' ? emitterFn : null;
};

export const tenantChannel = (tenantId, channel) => (
  tenantId ? `tenant:${String(tenantId)}:${channel}` : channel
);

export const closeLiveUpdatesRedis = async () => {
  if (redisPublisher) {
    try { redisPublisher.disconnect(); } catch { /* ignore */ }
    redisPublisher = null;
  }
  if (redisSubscriber) {
    try { redisSubscriber.disconnect(); } catch { /* ignore */ }
    redisSubscriber = null;
  }
};

const commonRedisOptions = {
  lazyConnect: true,
  maxRetriesPerRequest: 1,
  enableOfflineQueue: false,
  retryStrategy: () => null,
};

// Initialize Redis Pub/Sub if REDIS_URL or REDIS_HOST is provided
if (process.env.NODE_ENV !== 'test' && !process.env.DISABLE_REDIS_PUBSUB && (process.env.REDIS_URL || process.env.REDIS_HOST)) {
  try {
    if (typeof process.env.REDIS_URL === 'string' && process.env.REDIS_URL) {
      redisPublisher = new Redis(process.env.REDIS_URL, commonRedisOptions);
      redisSubscriber = new Redis(process.env.REDIS_URL, commonRedisOptions);
    } else {
      const config = {
        host: process.env.REDIS_HOST || '127.0.0.1',
        port: Number(process.env.REDIS_PORT) || 6379,
        password: process.env.REDIS_PASSWORD || undefined,
        ...commonRedisOptions,
      };
      redisPublisher = new Redis(config);
      redisSubscriber = new Redis(config);
    }

    redisPublisher.on('error', (err) => {
      console.warn('[Redis Pub/Sub] Publisher connection notice:', err.message);
    });

    redisSubscriber.on('error', (err) => {
      console.warn('[Redis Pub/Sub] Subscriber connection notice:', err.message);
    });

    redisSubscriber.subscribe(REDIS_CHANNEL, (err) => {
      if (err) {
        console.warn('[Redis Pub/Sub] Subscription error:', err.message);
      } else {
        console.log(`[Redis Pub/Sub] Instance ${INSTANCE_ID} subscribed to ${REDIS_CHANNEL}`);
      }
    });

    redisSubscriber.on('message', (channel, message) => {
      if (channel !== REDIS_CHANNEL) return;
      try {
        const payload = JSON.parse(message);
        if (payload.originId === INSTANCE_ID) return; // Ignore own published messages
        dispatchToLocalSubscribers(payload.channel, payload.type, payload.data);
        if (payload.channel?.endsWith(':admin')) {
          if (socketOrderEmitter) {
            if (payload.type === 'new-order' && payload.data?.order) {
              socketOrderEmitter('order:new', payload.data.order);
            } else if (payload.type === 'order-update' && payload.data?.order) {
              socketOrderEmitter('order:updated', payload.data.order);
            }
          }
          if (socketTableEmitter && payload.type === 'table-status' && payload.data?.table) {
            socketTableEmitter('table:updated', payload.data.table);
          }
        }
      } catch (err) {
        console.error('[Redis Pub/Sub] Failed to parse cross-instance message:', err.message);
      }
    });
  } catch (err) {
    console.warn('[Redis Pub/Sub] Initialization skipped, running in-memory:', err.message);
  }
}

const dispatchToLocalSubscribers = (channel, type, data = {}) => {
  const listeners = subscribers.get(channel);
  if (!listeners) return;
  const payload = `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const response of listeners) {
    if (!response.writableEnded && !response.destroyed) {
      try {
        response.write(payload);
      } catch {
        // Ignore write error on closing socket
      }
    }
  }
};

export const getSubscribers = () => subscribers;

export const publishLiveUpdate = (channel, type, data = {}) => {
  if (!channel) return;
  // 1. Dispatch locally on this instance
  dispatchToLocalSubscribers(channel, type, data);

  // 2. Broadcast to other backend instances via Redis if connected
  if (redisPublisher && redisPublisher.status === 'ready') {
    try {
      const message = JSON.stringify({
        originId: INSTANCE_ID,
        channel,
        type,
        data,
      });
      redisPublisher.publish(REDIS_CHANNEL, message).catch(() => {
        // Ignore publish error
      });
    } catch (_) {
      // Ignore publish error
    }
  }
};

export const getRedisClients = () => ({ publisher: redisPublisher, subscriber: redisSubscriber });

const orderForLiveUpdate = (order) => {
  const source = typeof order?.toObject === 'function' ? order.toObject() : order;
  if (!source?._id) return null;
  const {
    _id,
    tenantId,
    orderNumber,
    orderType,
    tableNumber,
    branchId,
    customer,
    items,
    subtotal,
    tax,
    total,
    paymentMethod,
    paymentStatus,
    cashVerificationStatus,
    orderStatus,
    fulfilmentStatus,
    notes,
    statusHistory,
    posMetadata,
    createdAt,
    updatedAt,
  } = source;
  return {
    _id,
    tenantId,
    orderNumber,
    orderType,
    tableNumber,
    branchId,
    customer,
    items,
    subtotal,
    tax,
    total,
    paymentMethod,
    paymentStatus,
    cashVerificationStatus,
    orderStatus,
    fulfilmentStatus,
    notes,
    statusHistory,
    posMetadata,
    createdAt,
    updatedAt,
  };
};

// Event Publishers (strictly tenant-scoped when tenantId is present)
export const publishNewOrder = (order) => {
  const safeOrder = orderForLiveUpdate(order);
  if (!safeOrder || !safeOrder.tenantId) return;
  const tid = safeOrder.tenantId;
  publishLiveUpdate(tenantChannel(tid, 'admin'), 'new-order', { order: safeOrder });
  if (safeOrder.branchId) {
    publishLiveUpdate(tenantChannel(tid, `branch:${safeOrder.branchId}`), 'new-order', { order: safeOrder });
  }
  if (socketOrderEmitter) {
    try {
      socketOrderEmitter('order:new', safeOrder);
    } catch {
      // Ignore socket broadcast errors
    }
  }
};

export const publishOrderUpdate = (order) => {
  const safeOrder = orderForLiveUpdate(order);
  if (!safeOrder || !safeOrder.tenantId) return;
  const tid = safeOrder.tenantId;
  publishLiveUpdate(tenantChannel(tid, 'admin'), 'order-update', { order: safeOrder });
  publishLiveUpdate(tenantChannel(tid, `order:${safeOrder._id}`), 'order-update', { order: safeOrder });
  if (safeOrder.branchId) {
    publishLiveUpdate(tenantChannel(tid, `branch:${safeOrder.branchId}`), 'order-update', { order: safeOrder });
  }
  if (socketOrderEmitter) {
    try {
      socketOrderEmitter('order:updated', safeOrder);
    } catch {
      // Ignore socket broadcast errors
    }
  }
};

export const publishPaymentUpdate = (payment) => {
  const data = typeof payment?.toObject === 'function' ? payment.toObject() : payment;
  if (!data?.tenantId) return;
  const tid = data.tenantId;
  publishLiveUpdate(tenantChannel(tid, 'admin'), 'payment-update', { payment: data });
  if (data?.orderId) {
    publishLiveUpdate(tenantChannel(tid, `order:${data.orderId}`), 'payment-update', { payment: data });
  }
};

export const publishKdsUpdate = (kdsData) => {
  if (!kdsData?.tenantId) return;
  const tid = kdsData.tenantId;
  publishLiveUpdate(tenantChannel(tid, 'kitchen'), 'kds-update', kdsData);
  publishLiveUpdate(tenantChannel(tid, 'admin'), 'kds-update', kdsData);
  if (kdsData?.branchId) {
    publishLiveUpdate(tenantChannel(tid, `branch:${kdsData.branchId}`), 'kds-update', kdsData);
  }
};

export const publishTableStatus = (table) => {
  const data = typeof table?.toObject === 'function' ? table.toObject() : table;
  if (!data?.tenantId) return;
  const tid = data.tenantId;
  publishLiveUpdate(tenantChannel(tid, 'admin'), 'table-status', { table: data });
  publishLiveUpdate(tenantChannel(tid, 'floor'), 'table-status', { table: data });
  if (data?.branchId) {
    publishLiveUpdate(tenantChannel(tid, `branch:${data.branchId}`), 'table-status', { table: data });
  }
  if (socketTableEmitter) {
    try {
      socketTableEmitter('table:updated', data);
    } catch {
      // Ignore socket broadcast errors
    }
  }
};

export const publishInventoryUpdate = (inventoryItem) => {
  const data = typeof inventoryItem?.toObject === 'function' ? inventoryItem.toObject() : inventoryItem;
  if (!data?.tenantId) return;
  const tid = data.tenantId;
  publishLiveUpdate(tenantChannel(tid, 'admin'), 'inventory-update', { inventoryItem: data });
  if (data?.branchId) {
    publishLiveUpdate(tenantChannel(tid, `branch:${data.branchId}`), 'inventory-update', { inventoryItem: data });
  }
};

export const publishServiceRequest = (request) => {
  const data = typeof request?.toObject === 'function' ? request.toObject() : request;
  if (!data?.tenantId) return;
  const tid = data.tenantId;
  publishLiveUpdate(tenantChannel(tid, 'admin'), 'service-request', { request: data });
  publishLiveUpdate(tenantChannel(tid, 'waiter'), 'service-request', { request: data });
  if (data?.branchId) {
    publishLiveUpdate(tenantChannel(tid, `branch:${data.branchId}`), 'service-request', { request: data });
  }
};

export const publishNotification = (notification, targetChannel = 'admin', tenantId = null) => {
  if (!tenantId && !String(targetChannel).startsWith('tenant:')) return;
  const resolved = tenantId ? tenantChannel(tenantId, targetChannel) : targetChannel;
  publishLiveUpdate(resolved, 'notification', { notification });
};

export const publishBillUpdate = (bill) => {
  const data = typeof bill?.toObject === 'function' ? bill.toObject() : bill;
  if (!data?.tenantId) return;
  const tid = data.tenantId;
  publishLiveUpdate(tenantChannel(tid, 'admin'), 'bill-updated', { bill: data });
  if (data?.tableNumber) {
    publishLiveUpdate(tenantChannel(tid, `table:${data.tableNumber}`), 'bill-updated', { bill: data });
  }
  if (data?.branchId) {
    publishLiveUpdate(tenantChannel(tid, `branch:${data.branchId}`), 'bill-updated', { bill: data });
  }
};

export const openLiveStream = (req, res, channel) => {
  // Keep SSE stream alive beyond global HTTP requestTimeout
  req.setTimeout?.(0);
  res.setTimeout?.(0);

  res.status(200);
  res.set({
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders?.();
  res.write('retry: 3000\nevent: connected\ndata: {}\n\n');

  const listeners = subscribers.get(channel) || new Set();
  listeners.add(res);
  subscribers.set(channel, listeners);
  const heartbeat = setInterval(() => {
    if (!res.writableEnded && !res.destroyed) {
      try { res.write(': keep-alive\n\n'); } catch { /* ignore */ }
    }
  }, 25000);
  heartbeat.unref?.();
  res._heartbeat = heartbeat;

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    if (res._heartbeat) {
      clearInterval(res._heartbeat);
      res._heartbeat = null;
    }
    listeners.delete(res);
    if (listeners.size === 0) subscribers.delete(channel);
  };
  res.on('close', cleanup);
  req.on?.('close', cleanup);
};

export const closeAllLiveStreams = () => {
  for (const [, listeners] of subscribers.entries()) {
    for (const res of listeners) {
      if (res._heartbeat) {
        clearInterval(res._heartbeat);
        res._heartbeat = null;
      }
      if (!res.writableEnded && !res.destroyed) {
        try {
          res.write('event: shutdown\ndata: {"message":"server shutting down"}\n\n');
          res.end();
        } catch { /* ignore */ }
      }
    }
  }
  subscribers.clear();
};

export const liveSubscriberCount = (channel) => subscribers.get(channel)?.size || 0;
