import mongoose from 'mongoose';
import Table from '../models/Table.js';
import Order from '../models/Order.js';
import Tenant from '../models/Tenant.js';
import DiningSession from '../models/DiningSession.js';
import { publishTableStatus } from './liveUpdates.js';
import { isDiningSessionLive } from '../utils/diningSession.js';
import { runWithSystemTenantAccess, runWithTenant } from '../utils/tenantContext.js';

/**
 * Unpaid online (razorpay) orders must never accrue table balance, keep a table
 * artificially occupied, or block table release.
 */
export const ELIGIBLE_ORDER_CONDITION = {
  $nor: [{ paymentMethod: 'razorpay', paymentStatus: { $ne: 'paid' } }],
};

export const isEligibleOrderForTable = (order) => {
  if (!order || order.orderStatus === 'cancelled') return false;
  if (order.paymentMethod === 'razorpay' && order.paymentStatus !== 'paid') return false;
  return true;
};

/**
 * Synchronizes a table's occupancy status and active bill based on current orders
 * and active dining session.
 *
 * Lifecycle:
 * AVAILABLE -> (RESERVED) -> OCCUPIED -> WAITING_PAYMENT -> CLEANING (or AVAILABLE) -> AVAILABLE
 */
export const markTableOccupiedFast = async (tableNumber, tenantId, { currentCustomer = null, currentSessionId = null } = {}) => {
  if (!tableNumber || !tenantId) return null;
  const setFields = { status: 'OCCUPIED', paidAt: null };
  if (currentSessionId) setFields.currentSessionId = currentSessionId;
  if (currentCustomer?.name || currentCustomer?.phone) setFields.currentCustomer = currentCustomer;

  const updated = await Table.findOneAndUpdate(
    { tableNumber, tenantId, active: { $ne: false }, status: { $in: ['AVAILABLE', 'RESERVED', 'CLEANING'] } },
    { $set: setFields, $unset: { reservation: '' } },
    { new: true }
  ).lean();
  if (updated) {
    publishTableStatus(updated);
  }
  return updated;
};

export const syncTableStatusForOrder = async (tableNumber, tenantId, { session = null, trigger = 'order_change' } = {}) => {
  if (!tableNumber || !tenantId) return null;

  const table = await Table.findOne({ tableNumber, tenantId }).session(session);
  if (!table) return null;

  // Don't override manual maintenance or confirmed reservation states unless explicitly checked in
  if (['DISABLED', 'RESERVED'].includes(table.status)) {
    return table;
  }

  // Only inspect eligible open orders within operational window (exclude unpaid/failed online orders)
  const openOrders = await Order.find({
    tenantId,
    tableNumber,
    orderStatus: { $ne: 'cancelled' },
    ...ELIGIBLE_ORDER_CONDITION,
  }).select('total paymentStatus orderStatus paymentMethod diningSessionId').session(session).lean();

  const unpaidOrders = openOrders.filter(
    (o) => o.orderStatus !== 'completed' && o.paymentStatus !== 'paid'
  );
  const inKitchenOrders = openOrders.filter(
    (o) => ['pending', 'confirmed', 'preparing', 'ready'].includes(o.orderStatus)
  );

  // Inspect active dining session if present
  let activeSession = null;
  let hasLiveSession = false;
  if (table.currentSessionId) {
    activeSession = await DiningSession.findById(table.currentSessionId).session(session);
    if (activeSession && isDiningSessionLive(activeSession)) {
      hasLiveSession = true;
    } else if (activeSession && ['ACTIVE', 'IDLE', 'PAYMENT_PENDING'].includes(activeSession.status) && unpaidOrders.length === 0 && inKitchenOrders.length === 0) {
      activeSession.status = 'EXPIRED';
      await activeSession.save({ session });
    }
  }

  const currentBillAmount = unpaidOrders.reduce((sum, o) => sum + (o.total || 0), 0);

  const prevStatus = table.status;
  const prevPaidAt = table.paidAt ? new Date(table.paidAt).getTime() : null;
  const prevSessionId = table.currentSessionId ? String(table.currentSessionId) : null;

  if (unpaidOrders.length > 0) {
    const requestedBill =
      table.status === 'WAITING_PAYMENT' ||
      activeSession?.status === 'PAYMENT_PENDING' ||
      unpaidOrders.some((o) => o.paymentStatus === 'payment_pending');
    table.status = requestedBill ? 'WAITING_PAYMENT' : 'OCCUPIED';
    table.paidAt = null;
  } else if (inKitchenOrders.length > 0 || hasLiveSession) {
    // Customer still has dishes in kitchen or an active browsing/dining session
    const requestedBill = table.status === 'WAITING_PAYMENT' || activeSession?.status === 'PAYMENT_PENDING';
    table.status = requestedBill ? 'WAITING_PAYMENT' : 'OCCUPIED';
    table.paidAt = null;
  } else if (['OCCUPIED', 'WAITING_PAYMENT'].includes(table.status)) {
    const tenant = await Tenant.findById(tenantId).select('settings.tableSettings').session(session).lean();
    const cleaningStepEnabled = tenant?.settings?.tableSettings?.cleaningStepEnabled !== false;
    await DiningSession.updateMany(
      { tableNumber, tenantId, status: { $in: ['ACTIVE', 'IDLE', 'PAYMENT_PENDING', 'READY_TO_CLOSE'] } },
      { $set: { status: 'CLOSED', closedAt: new Date() } },
      { session }
    );
    if (cleaningStepEnabled) {
      table.status = 'CLEANING';
      table.currentSessionId = null;
      if (!table.paidAt) table.paidAt = new Date();
    } else {
      table.status = 'AVAILABLE';
      table.currentSessionId = null;
      table.currentCustomer = null;
      table.reservation = null;
      table.paidAt = null;
    }
  }

  const nextPaidAt = table.paidAt ? new Date(table.paidAt).getTime() : null;
  const nextSessionId = table.currentSessionId ? String(table.currentSessionId) : null;
  if (table.status !== prevStatus || nextPaidAt !== prevPaidAt || nextSessionId !== prevSessionId) {
    await table.save({ session });
    publishTableStatus(table);
  }
  return { table, currentBillAmount, unpaidOrdersCount: unpaidOrders.length };
};

/**
 * Staff manual action: One-click "Cleaned / Mark Available"
 */
export const markTableCleanedAndAvailable = async (tableId, tenantId, userId = null, { force = false } = {}) => {
  const table = await Table.findOne({ _id: tableId, tenantId });
  if (!table) {
    const error = new Error('Table not found.');
    error.status = 404;
    throw error;
  }

  // Guard: Never free a table that still has open unpaid eligible orders unless force is requested
  const activeUnpaidOrders = await Order.find({
    tenantId,
    tableNumber: table.tableNumber,
    orderStatus: { $in: ['pending', 'confirmed', 'preparing', 'ready', 'served'] },
    paymentStatus: { $ne: 'paid' },
    ...ELIGIBLE_ORDER_CONDITION,
  });

  if (activeUnpaidOrders.length > 0) {
    if (!force) {
      const error = new Error('Cannot mark table as Available while an active unpaid order exists.');
      error.code = 'UNPAID_ORDERS_EXIST';
      error.status = 400;
      throw error;
    }
    // Force: automatically settle active unpaid orders on table
    for (const ord of activeUnpaidOrders) {
      ord.orderStatus = 'completed';
      ord.paymentStatus = 'paid';
      ord.paymentVerifiedAt = ord.paymentVerifiedAt || new Date();
      await ord.save();
    }
  }

  // Reset table to Available and clear session + customer info
  table.status = 'AVAILABLE';
  table.currentSessionId = null;
  table.currentCustomer = null;
  table.reservation = null;
  table.paidAt = null;
  await table.save();

  // Close any remaining active or open dining sessions on this table
  await DiningSession.updateMany(
    { tableNumber: table.tableNumber, tenantId, status: { $nin: ['CLOSED', 'EXPIRED', 'CANCELLED'] } },
    { $set: { status: 'CLOSED', closedAt: new Date(), closedBy: userId } }
  );

  publishTableStatus(table);
  return table;
};

/**
 * Staff manual action: Clear, settle, or cancel an active table tab and free table
 */
export const clearTableTab = async (tableId, tenantId, action = 'settle', userId = null) => {
  const table = await Table.findOne({ _id: tableId, tenantId });
  if (!table) {
    const error = new Error('Table not found.');
    error.status = 404;
    throw error;
  }

  const activeOrders = await Order.find({
    tenantId,
    tableNumber: table.tableNumber,
    orderStatus: { $ne: 'cancelled' },
    paymentStatus: { $ne: 'paid' },
    ...ELIGIBLE_ORDER_CONDITION,
  });

  for (const ord of activeOrders) {
    if (action === 'cancel') {
      ord.orderStatus = 'cancelled';
    } else {
      ord.orderStatus = 'completed';
      ord.paymentStatus = 'paid';
      ord.paymentVerifiedAt = ord.paymentVerifiedAt || new Date();
    }
    await ord.save();
  }

  table.status = 'AVAILABLE';
  table.currentSessionId = null;
  table.currentCustomer = null;
  table.reservation = null;
  table.paidAt = null;
  await table.save();

  await DiningSession.updateMany(
    { tableNumber: table.tableNumber, tenantId, status: { $nin: ['CLOSED', 'EXPIRED', 'CANCELLED'] } },
    { $set: { status: action === 'cancel' ? 'CANCELLED' : 'CLOSED', closedAt: new Date(), closedBy: userId } }
  );

  publishTableStatus(table);
  return { table, clearedCount: activeOrders.length, action };
};

/**
 * Checks if a table in CLEANING should be auto-released back to AVAILABLE
 */
export const checkAutoRelease = async (table, autoReleaseMinutes = 5) => {
  if (table.status !== 'CLEANING' || autoReleaseMinutes <= 0) return false;

  const refTime = table.paidAt ? new Date(table.paidAt).getTime() : new Date(table.updatedAt).getTime();
  const elapsedMs = Date.now() - refTime;
  const timeoutMs = autoReleaseMinutes * 60 * 1000;

  if (elapsedMs >= timeoutMs) {
    table.status = 'AVAILABLE';
    table.currentSessionId = null;
    table.currentCustomer = null;
    table.reservation = null;
    table.paidAt = null;
    await table.save();

    await DiningSession.updateMany(
      { tableNumber: table.tableNumber, tenantId: table.tenantId, status: { $nin: ['CLOSED', 'EXPIRED', 'CANCELLED'] } },
      { $set: { status: 'CLOSED', closedAt: new Date() } }
    );

    publishTableStatus(table);
    return true;
  }
  return false;
};

/**
 * Reconciles and repairs existing stuck tables (e.g. T1, T2 stuck in OCCUPIED with no live session and no unpaid/in-kitchen orders)
 */
export const resetStuckTables = async (tenantId = null) => {
  const filter = {
    status: { $in: ['OCCUPIED', 'WAITING_PAYMENT', 'CLEANING'] },
    active: true,
  };
  if (tenantId) filter.tenantId = tenantId;

  const tables = await Table.find(filter);
  const healed = [];
  const tenantSettingsCache = new Map();

  for (const table of tables) {
    const tidStr = String(table.tenantId);
    if (!tenantSettingsCache.has(tidStr)) {
      const tDoc = await Tenant.findById(table.tenantId).select('settings.tableSettings').lean();
      tenantSettingsCache.set(tidStr, tDoc?.settings?.tableSettings || {});
    }
    const tableSettings = tenantSettingsCache.get(tidStr);

    if (table.status === 'CLEANING') {
      const autoReleaseMinutes = Number(tableSettings.autoReleaseMinutes ?? 5);
      const released = await checkAutoRelease(table, autoReleaseMinutes);
      if (released) healed.push(table.tableNumber);
      continue;
    }

    // Check active dining session first
    let hasLiveSession = false;
    if (table.currentSessionId) {
      const sess = await DiningSession.findById(table.currentSessionId);
      if (sess && isDiningSessionLive(sess)) {
        hasLiveSession = true;
      } else if (sess && ['ACTIVE', 'IDLE', 'PAYMENT_PENDING'].includes(sess.status)) {
        sess.status = 'EXPIRED';
        await sess.save();
      }
    }

    // Check open eligible orders within last 18 hours
    const activeOrders = await Order.find({
      tenantId: table.tenantId,
      tableNumber: table.tableNumber,
      orderStatus: { $nin: ['completed', 'cancelled'] },
      createdAt: { $gt: new Date(Date.now() - 18 * 60 * 60 * 1000) },
      ...ELIGIBLE_ORDER_CONDITION,
    }).select('orderStatus paymentStatus').lean();

    const activeUnpaidOrKitchenOrders = activeOrders.filter(
      (o) => o.paymentStatus !== 'paid' || ['pending', 'confirmed', 'preparing', 'ready'].includes(o.orderStatus)
    );

    if (activeUnpaidOrKitchenOrders.length === 0 && !hasLiveSession) {
      // Also settle any ancient eligible orders (> 18h)
      await Order.updateMany(
        {
          tenantId: table.tenantId,
          tableNumber: table.tableNumber,
          orderStatus: { $nin: ['completed', 'cancelled'] },
          paymentStatus: { $ne: 'paid' },
          createdAt: { $lte: new Date(Date.now() - 18 * 60 * 60 * 1000) },
          ...ELIGIBLE_ORDER_CONDITION,
        },
        { $set: { orderStatus: 'completed', paymentStatus: 'paid', paymentVerifiedAt: new Date() } }
      );

      table.status = 'AVAILABLE';
      table.currentSessionId = null;
      table.currentCustomer = null;
      table.reservation = null;
      table.paidAt = null;
      await table.save();

      await DiningSession.updateMany(
        { tableNumber: table.tableNumber, tenantId: table.tenantId, status: { $nin: ['CLOSED', 'EXPIRED', 'CANCELLED'] } },
        { $set: { status: 'EXPIRED', closedAt: new Date() } }
      );

      publishTableStatus(table);
      healed.push(table.tableNumber);
    }
  }

  return healed;
};

let tableLifecycleTimer = null;
let tableLifecycleRunning = false;

export const runTableLifecycleSweep = async () => {
  if (tableLifecycleRunning || mongoose.connection.readyState !== 1) return [];
  tableLifecycleRunning = true;
  try {
    return await runWithSystemTenantAccess(() => resetStuckTables());
  } finally {
    tableLifecycleRunning = false;
  }
};

export const startTableLifecycleWorker = (intervalMs = 60000) => {
  if (tableLifecycleTimer) return;
  const effMs = Math.max(15000, Number(intervalMs) || 60000);
  tableLifecycleTimer = setInterval(() => {
    runTableLifecycleSweep().catch((err) => {
      console.warn('[TableLifecycle] Sweeper tick warning:', err.message);
    });
  }, effMs);
  tableLifecycleTimer.unref?.();
};

export const stopTableLifecycleWorker = () => {
  if (tableLifecycleTimer) {
    clearInterval(tableLifecycleTimer);
    tableLifecycleTimer = null;
  }
};
