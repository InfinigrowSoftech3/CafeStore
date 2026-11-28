/**
 * inventoryService.js
 *
 * Core inventory logic:
 *  - deductForOrder(orderId)       — atomic deduction after order confirmed
 *  - restoreForOrder(orderId)      — restore stock on order cancellation
 *  - checkAvailability(productIds) — returns max orderable qty per product
 *  - getInventoryStats()           — admin dashboard summary
 */

import mongoose from 'mongoose';
import Order from '../models/Order.js';
import InventoryItem from '../models/InventoryItem.js';
import MenuInventoryMapping from '../models/MenuInventoryMapping.js';
import InventoryTransaction from '../models/InventoryTransaction.js';
import Product from '../models/Product.js';
import {
  bumpCacheVersion,
  coalesceInFlight,
  getVersionedCache,
  invalidateMenuCaches,
  setVersionedCache,
} from '../utils/cache.js';
import { getTenantContext } from '../utils/tenantContext.js';

const invalidateMenuCacheForTenant = async (tenantId, { productsChanged = false } = {}) => {
  if (!tenantId) return;
  try {
    await Promise.all([
      invalidateMenuCaches(tenantId),
      productsChanged ? bumpCacheVersion('products', tenantId) : Promise.resolve(),
    ]);
  } catch {
    // Non-fatal
  }
};

/**
 * Load cached active product->inventory mappings for a tenant (invalidated immediately via MenuInventoryMapping/InventoryItem hooks).
 * Never caches live stock quantities (`currentQuantity`).
 */
const loadActiveMappingsForProducts = async (validProductIds, tenantId = null) => {
  if (!validProductIds || validProductIds.length === 0) return [];
  const effTenantId = tenantId || getTenantContext()?.tenantId;
  const wantedSet = new Set(validProductIds.map(String));

  if (effTenantId) {
    let allMappings = await getVersionedCache('menuMappings', effTenantId, 'activeList', 60);
    if (!allMappings) {
      allMappings = await coalesceInFlight(`menuMappings:${String(effTenantId)}:activeList`, async () => {
        const docs = await MenuInventoryMapping.find({ active: true })
          .select('product inventoryItem quantityRequired')
          .lean();
        await setVersionedCache('menuMappings', effTenantId, 'activeList', docs, 60);
        return docs;
      });
    }
    return allMappings.filter((m) => wantedSet.has(String(m.product)));
  }

  return MenuInventoryMapping.find({
    product: { $in: validProductIds },
    active: true,
  }).select('product inventoryItem quantityRequired').lean();
};

/**
 * Compute aggregated ingredient needs from cached menuMappings WITHOUT touching live InventoryItem stock.
 * Used by single-ingredient POS fast path so conditional atomic $inc acts as both stock check & deduction.
 */
export const computeOrderMappingNeedsOnly = async (items, tenantId = null) => {
  const mappingMap = new Map();
  const validProductIds = (items || []).map((i) => i.product).filter(Boolean);
  if (validProductIds.length === 0) return mappingMap;

  const rawMappings = await loadActiveMappingsForProducts(validProductIds, tenantId);
  if (rawMappings.length === 0) return mappingMap;

  const mappingsByProduct = new Map();
  for (const m of rawMappings) {
    const pid = String(m.product);
    if (!mappingsByProduct.has(pid)) mappingsByProduct.set(pid, []);
    mappingsByProduct.get(pid).push(m);
  }

  for (const item of items) {
    if (!item.product) continue;
    const itemMappings = mappingsByProduct.get(String(item.product)) || [];
    for (const mapping of itemMappings) {
      if (!mapping.inventoryItem) continue;
      const needed = Number((mapping.quantityRequired * item.quantity).toFixed(6));
      if (needed <= 0) continue;
      const key = String(mapping.inventoryItem);
      const prev = mappingMap.get(key);
      if (prev) {
        prev.qtyNeeded = Number((prev.qtyNeeded + needed).toFixed(6));
        prev.orderItemIds.push(item._id);
      } else {
        mappingMap.set(key, {
          invId: mapping.inventoryItem,
          qtyNeeded: needed,
          productId: item.product,
          orderItemIds: [item._id],
        });
      }
    }
  }
  return mappingMap;
};

/**
 * Compute aggregated inventory requirements and stock shortfall errors in a single lean InventoryItem query.
 */
export const computeOrderInventoryRequirements = async (items, tenantId = null) => {
  const requiredMap = new Map();
  const errors = [];
  const validProductIds = (items || []).map((i) => i.product).filter(Boolean);
  if (validProductIds.length === 0) return { requiredMap, errors, itemsById: new Map() };

  const rawMappings = await loadActiveMappingsForProducts(validProductIds, tenantId);
  if (rawMappings.length === 0) return { requiredMap, errors, itemsById: new Map() };

  const uniqueInvIds = [...new Set(rawMappings.map((m) => String(m.inventoryItem)).filter(Boolean))];
  const invDocs = uniqueInvIds.length > 0
    ? await InventoryItem.find({ _id: { $in: uniqueInvIds } })
        .select('name unit active currentQuantity minimumStock')
        .lean()
    : [];
  const itemsById = new Map(invDocs.map((doc) => [String(doc._id), doc]));

  const mappingsByProduct = new Map();
  for (const m of rawMappings) {
    const pid = String(m.product);
    if (!mappingsByProduct.has(pid)) mappingsByProduct.set(pid, []);
    mappingsByProduct.get(pid).push(m);
  }

  for (const item of items) {
    if (!item.product) continue;
    const itemMappings = mappingsByProduct.get(String(item.product)) || [];
    for (const mapping of itemMappings) {
      const inv = itemsById.get(String(mapping.inventoryItem));
      if (!inv || !inv.active) continue;
      const needed = Number((mapping.quantityRequired * item.quantity).toFixed(6));
      if (needed <= 0) continue;

      const key = String(inv._id);
      if (requiredMap.has(key)) {
        const existing = requiredMap.get(key);
        existing.qtyNeeded = Number((existing.qtyNeeded + needed).toFixed(6));
        existing.productId = existing.productId || item.product;
        existing.orderItemIds.push(item._id);
      } else {
        requiredMap.set(key, {
          invId: inv._id,
          name: inv.name,
          unit: inv.unit || 'units',
          qtyNeeded: needed,
          available: inv.currentQuantity,
          minimumStock: Number(inv.minimumStock || 0),
          productId: item.product,
          orderItemIds: [item._id],
        });
      }
    }
  }

  for (const entry of requiredMap.values()) {
    if (entry.available < entry.qtyNeeded) {
      errors.push({
        productId: entry.productId,
        inventoryItem: entry.name,
        needed: entry.qtyNeeded,
        available: entry.available,
        unit: entry.unit,
      });
    }
  }

  return { requiredMap, errors, itemsById };
};

// Deadlock-free FIFO per-key async lock queue to prevent O(N^2) MongoDB snapshot WriteConflicts
// on hot shared InventoryItem documents while keeping multi-doc ACID transactions intact.
const inventoryLockTails = new Map();
export const withInventoryKeyedLocks = async (keys, fn) => {
  const sortedKeys = [...new Set((keys || []).map(String).filter(Boolean))].sort();
  if (sortedKeys.length === 0) return fn();

  const releases = [];
  for (const key of sortedKeys) {
    const prev = inventoryLockTails.get(key) || Promise.resolve();
    let releaseCurrent;
    const current = new Promise((resolve) => { releaseCurrent = resolve; });
    inventoryLockTails.set(key, current);
    await prev;
    releases.push(() => {
      if (inventoryLockTails.get(key) === current) {
        inventoryLockTails.delete(key);
      }
      releaseCurrent();
    });
  }

  try {
    return await fn();
  } finally {
    for (let i = releases.length - 1; i >= 0; i--) {
      releases[i]();
    }
  }
};

/**
 * Atomically confirm an order and deduct its single-use consumable inventory.
 * This is the SINGLE SOURCE OF TRUTH for order confirmation and inventory deduction.
 */
export const confirmOrderAndDeduct = async (orderOrId, { additionalUpdates = {}, performedBy = null, isNewOrder = false, precomputedRequiredMap = null } = {}) => {
  let order;
  if (orderOrId && typeof orderOrId === 'object' && Array.isArray(orderOrId.items)) {
    order = orderOrId;
  } else {
    const id = orderOrId?._id || orderOrId;
    order = await Order.findById(id);
  }
  if (!order) {
    const error = new Error(`Order ${orderOrId?._id || orderOrId} not found.`);
    error.statusCode = 404;
    throw error;
  }
  if (!Array.isArray(order.items)) {
    order.items = [];
  }

  // Fast-path idempotency check (skipped when caller just inserted brand-new Order doc)
  const existingTx = isNewOrder
    ? null
    : await InventoryTransaction.findOne({
        orderId: order._id,
        type: 'order_consumption',
      }).lean();

  if (order.inventoryProcessed || existingTx) {
    const updatesToApply = {
      orderStatus: 'confirmed',
      ...(additionalUpdates || {}),
    };
    if (!order.inventoryProcessed) {
      updatesToApply.inventoryProcessed = true;
      updatesToApply.inventoryProcessingStatus = 'processed';
      updatesToApply.inventoryProcessedAt = existingTx?.createdAt || new Date();
    }
    const updatedOrder = await Order.findByIdAndUpdate(
      order._id,
      { $set: updatesToApply },
      { new: true }
    );
    return { order: updatedOrder || order, deducted: false, alreadyProcessed: true };
  }

  if (order.orderStatus === 'cancelled') {
    const err = new Error('Cannot confirm an order that has already been cancelled.');
    err.statusCode = 400;
    throw err;
  }

  // 1. Gather all required consumable items across all order items (cached mappings + single lean InventoryItem query)
  let requiredMap = precomputedRequiredMap;
  if (!requiredMap) {
    const computed = await computeOrderInventoryRequirements(order.items, order.tenantId);
    requiredMap = computed.requiredMap;
  }

  // 2. Pre-check uses populated inventory docs from step 1 only when > 0 items mapped

  const now = new Date();
  const confirmFields = {
    orderStatus: 'confirmed',
    inventoryProcessed: true,
    inventoryProcessingStatus: 'processed',
    inventoryProcessedAt: now,
    inventoryError: null,
    ...(additionalUpdates || {}),
  };

  // If order has no mapped consumables, atomically claim and confirm idempotently
  if (requiredMap.size === 0) {
    const claimed = await Order.findOneAndUpdate(
      { _id: order._id, orderStatus: { $ne: 'cancelled' }, inventoryProcessed: false },
      { $set: confirmFields },
      { new: true }
    );
    if (!claimed) {
      const current = await Order.findById(order._id);
      if (current?.orderStatus === 'cancelled') {
        const err = new Error('Cannot confirm an order that has already been cancelled.');
        err.statusCode = 400;
        throw err;
      }
      if (additionalUpdates && Object.keys(additionalUpdates).length > 0 && current) {
        const updated = await Order.findByIdAndUpdate(order._id, { $set: additionalUpdates }, { new: true });
        return { order: updated || current, deducted: false, alreadyProcessed: true };
      }
      return { order: current || order, deducted: false, alreadyProcessed: true };
    }
    return { order: claimed, deducted: false, alreadyProcessed: false };
  }

  // 3a. Single-ingredient fast path: WiredTiger single-doc conditional $inc is natively atomic & lock-free
  // (avoids multi-doc snapshot TX WriteConflicts & FIFO queue stalls at 500+ VUs while keeping strict idempotency & rollback).
  if (requiredMap.size === 1) {
    const res = await executeNonReplicaFallback({ order, requiredMap, confirmFields, additionalUpdates, performedBy });
    if (res.alreadyProcessed) {
      return { order: res.order || order, deducted: false, alreadyProcessed: true };
    }
    return { order: res.order || order, deducted: true, alreadyProcessed: false };
  }

  // 3b. Multi-ingredient orders: serialize hot shared keys in-process + ACID multi-doc TX
  //
  // IMPORTANT: Business errors (INSUFFICIENT_STOCK, already-cancelled) must NOT be thrown
  // from inside the session.withTransaction() callback. The MongoDB driver catches errors from
  // the callback and calls abortTransaction() automatically, then re-throws. If the outer catch
  // also re-throws without awareness of the already-aborted state, the driver's cleanup path
  // calls abortTransaction() a second time → MongoRuntimeError "Attempted illegal state
  // transition from [TRANSACTION_ABORTED] to [TRANSACTION_ABORTED]".
  //
  // Fix: use an out-of-band `txBusinessError` sentinel. When a business error occurs inside
  // the callback we store it and return early (signaling abort to the driver normally).
  // After withTransaction resolves we re-throw the stored error without touching session state.
  let finalOrder = null;
  let alreadyProcessedInRace = false;
  let updatedInvDocs = [];
  let txBusinessError = null;

  await withInventoryKeyedLocks([...requiredMap.keys()], async () => {
    updatedInvDocs = [];
    txBusinessError = null;
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const claimedOrder = await Order.findOneAndUpdate(
          { _id: order._id, orderStatus: { $ne: 'cancelled' }, inventoryProcessed: false },
          { $set: confirmFields },
          { new: true, session }
        );
        if (!claimedOrder) {
          const latest = await Order.findById(order._id).session(session);
          if (latest?.orderStatus === 'cancelled') {
            // Store business error; return to let driver abort cleanly
            const err = new Error('Cannot confirm an order that has already been cancelled.');
            err.statusCode = 400;
            txBusinessError = err;
            return;
          }
          alreadyProcessedInRace = true;
          if (additionalUpdates && Object.keys(additionalUpdates).length > 0) {
            finalOrder = await Order.findByIdAndUpdate(order._id, { $set: additionalUpdates }, { new: true, session });
          } else {
            finalOrder = latest;
          }
          return;
        }

        const txPayloads = [];
        for (const [invId, req] of requiredMap.entries()) {
          const updated = await InventoryItem.findOneAndUpdate(
            {
              _id: invId,
              active: true,
              currentQuantity: { $gte: req.qtyNeeded },
            },
            {
              $inc: { currentQuantity: -req.qtyNeeded },
            },
            { new: true, session }
          );

          if (!updated) {
            const current = await InventoryItem.findById(invId).session(session);
            const avail = current ? current.currentQuantity : 0;
            const err = new Error(
              `Insufficient inventory for ${req.name}. Only ${avail} units are currently available.`
            );
            err.statusCode = 400;
            err.code = 'INSUFFICIENT_STOCK';
            err.details = {
              inventoryItem: req.name,
              available: avail,
              needed: req.qtyNeeded,
              unit: req.unit,
            };
            // Store business error; return to let driver abort cleanly (avoids double-abort)
            txBusinessError = err;
            return;
          }

          updatedInvDocs.push({ updated, req });
          const balanceBefore = Number((updated.currentQuantity + req.qtyNeeded).toFixed(6));
          const balanceAfter = Number(updated.currentQuantity.toFixed(6));

          txPayloads.push({
            inventoryItem: invId,
            type: 'order_consumption',
            quantity: -req.qtyNeeded,
            balanceBefore,
            balanceAfter,
            orderId: order._id,
            orderItemId: req.orderItemIds[0] || null,
            reference: order.orderNumber,
            reason: `Auto-deducted for confirmed order ${order.orderNumber}`,
            performedBy,
          });
        }

        if (txPayloads.length > 0) {
          await InventoryTransaction.create(txPayloads, { session });
        }

        finalOrder = claimedOrder;
      });

    } catch (txError) {
      // txBusinessError was stored and returned early from the callback (no throw inside).
      // Any error reaching this catch is a transient driver error or the replica-set fallback case.
      if (process.env.NODE_ENV !== 'production' && txError.message && txError.message.includes('Transaction numbers are only allowed on a replica set')) {
        const res = await executeNonReplicaFallback({ order, requiredMap, confirmFields, additionalUpdates, performedBy });
        finalOrder = res.order;
        alreadyProcessedInRace = res.alreadyProcessed;
      } else {
        throw txError;
      }
    } finally {
      await session.endSession().catch(() => {}); // Guard against already-ended sessions
    }

    // Re-raise any stored business error after withTransaction and endSession have both
    // completed their cleanup — prevents the double-abort MongoRuntimeError.
    if (txBusinessError) {
      throw txBusinessError;
    }
  });

  if (alreadyProcessedInRace) {
    return { order: finalOrder || order, deducted: false, alreadyProcessed: true };
  }

  // Only sync Product availability & invalidate menu cache when stock approaches low threshold or availability flips
  const crossedLowStock = updatedInvDocs.some(
    ({ updated, req }) =>
      updated.currentQuantity <= Math.max(20, req.qtyNeeded * 5) ||
      updated.currentQuantity <= Number(updated.minimumStock || 0)
  );
  if (crossedLowStock) {
    await syncProductAvailability(order.items.map(i => i.product).filter(Boolean), order.tenantId);
  }

  return { order: finalOrder || order, deducted: true, alreadyProcessed: false };
};

/**
 * Fallback atomic execution for local non-replica environments with atomic claim + rollback.
 */
async function executeNonReplicaFallback({ order, requiredMap, confirmFields, additionalUpdates, performedBy }) {
  const previousStatus = order.orderStatus;
  const previousProcessingStatus = order.inventoryProcessingStatus || 'pending';

  // Atomic claim BEFORE deducting so concurrent callers cannot both proceed
  const claimedOrder = await Order.findOneAndUpdate(
    { _id: order._id, orderStatus: { $ne: 'cancelled' }, inventoryProcessed: false },
    { $set: confirmFields },
    { new: true }
  );

  if (!claimedOrder) {
    const latest = await Order.findById(order._id);
    if (latest?.orderStatus === 'cancelled') {
      const err = new Error('Cannot confirm an order that has already been cancelled.');
      err.statusCode = 400;
      throw err;
    }
    const updated = additionalUpdates && Object.keys(additionalUpdates).length > 0
      ? await Order.findByIdAndUpdate(order._id, { $set: additionalUpdates }, { new: true })
      : latest;
    return { order: updated || latest || order, alreadyProcessed: true };
  }

  const decremented = [];
  const createdTxIds = [];
  try {
    for (const [invId, req] of requiredMap.entries()) {
      const updated = await InventoryItem.findOneAndUpdate(
        {
          _id: invId,
          active: true,
          currentQuantity: { $gte: req.qtyNeeded },
        },
        {
          $inc: { currentQuantity: -req.qtyNeeded },
        },
        { new: true }
      );

      if (!updated) {
        const current = await InventoryItem.findById(invId);
        const avail = current ? current.currentQuantity : 0;
        const err = new Error(
          `Insufficient inventory for ${req.name}. Only ${avail} units are currently available.`
        );
        err.statusCode = 400;
        err.code = 'INSUFFICIENT_STOCK';
        err.details = {
          inventoryItem: req.name,
          available: avail,
          needed: req.qtyNeeded,
          unit: req.unit,
        };
        throw err;
      }

      decremented.push({ invId, qty: req.qtyNeeded, updated, req });
    }

    if (decremented.length > 0) {
      const txPayloads = decremented.map((item) => {
        const balanceBefore = Number((item.updated.currentQuantity + item.qty).toFixed(6));
        const balanceAfter = Number(item.updated.currentQuantity.toFixed(6));
        return {
          inventoryItem: item.invId,
          type: 'order_consumption',
          quantity: -item.qty,
          balanceBefore,
          balanceAfter,
          orderId: order._id,
          orderItemId: item.req.orderItemIds[0] || null,
          reference: order.orderNumber,
          reason: `Auto-deducted for confirmed order ${order.orderNumber}`,
          performedBy,
        };
      });
      const inserted = await InventoryTransaction.insertMany(txPayloads);
      for (const tx of inserted) createdTxIds.push(tx._id);
      const crossedLowStock = decremented.some(
        (d) =>
          d.updated.currentQuantity <= Math.max(20, d.req.qtyNeeded * 5) ||
          d.updated.currentQuantity <= Number(d.updated.minimumStock || 0)
      );
      if (crossedLowStock) {
        await invalidateMenuCacheForTenant(claimedOrder.tenantId || order.tenantId);
      }
    }

    return { order: claimedOrder, alreadyProcessed: false };
  } catch (error) {
    // Rollback order claim, inventory decrements, and any partial transactions
    await Order.updateOne(
      { _id: order._id },
      {
        $set: {
          orderStatus: previousStatus,
          inventoryProcessed: false,
          inventoryProcessingStatus: previousProcessingStatus,
          inventoryProcessedAt: null,
        },
      }
    ).catch(() => {});
    if (createdTxIds.length > 0) {
      await InventoryTransaction.deleteMany({ _id: { $in: createdTxIds } }).catch(() => {});
    }
    for (const item of decremented) {
      await InventoryItem.findByIdAndUpdate(item.invId, {
        $inc: { currentQuantity: item.qty },
      }).catch(() => {});
    }
    throw error;
  }
}

export const deductForOrder = async (orderId, options = {}) => {
  return confirmOrderAndDeduct(orderId, options);
};

/**
 * Restore inventory for a cancelled order atomically & idempotently.
 */
export const restoreForOrder = async (orderId, { performedBy = null, reason = 'Order cancelled' } = {}) => {
  const order = await Order.findById(orderId);
  if (!order) {
    const error = new Error(`Order ${orderId} not found.`);
    error.statusCode = 404;
    throw error;
  }

  if (!order.inventoryProcessed) {
    return { order, restored: false, reason: 'Inventory was not deducted for this order.' };
  }

  if (order.inventoryRestored) {
    return { order, restored: false, alreadyRestored: true };
  }

  // Atomic claim so concurrent cancellations cannot restore twice
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, inventoryProcessed: true, inventoryRestored: { $ne: true } },
    { $set: { inventoryRestored: true, inventoryProcessingStatus: 'restored', inventoryRestoredAt: new Date() } },
    { new: true }
  );
  if (!claimed) {
    const latest = await Order.findById(order._id);
    return { order: latest || order, restored: false, alreadyRestored: true };
  }

  const existingRestoreTx = await InventoryTransaction.findOne({
    orderId: order._id,
    type: 'order_restoration',
  }).lean();

  if (existingRestoreTx) {
    return { order: claimed, restored: false, alreadyRestored: true };
  }

  const consumptionTxs = await InventoryTransaction.find({
    orderId: order._id,
    type: 'order_consumption',
  }).lean();

  if (!consumptionTxs.length) {
    return { order: claimed, restored: false, reason: 'No consumption records found.' };
  }

  try {
    for (const tx of consumptionTxs) {
      const qtyToRestore = Math.abs(tx.quantity);
      if (qtyToRestore <= 0) continue;

      const updated = await InventoryItem.findByIdAndUpdate(
        tx.inventoryItem,
        { $inc: { currentQuantity: qtyToRestore } },
        { new: true }
      );

      if (updated) {
        const balanceBefore = Number((updated.currentQuantity - qtyToRestore).toFixed(6));
        const balanceAfter = Number(updated.currentQuantity.toFixed(6));

        await InventoryTransaction.create({
          inventoryItem: tx.inventoryItem,
          type: 'order_restoration',
          quantity: qtyToRestore,
          balanceBefore,
          balanceAfter,
          orderId: order._id,
          orderItemId: tx.orderItemId || null,
          reference: order.orderNumber,
          reason: reason || `Restored for cancelled order ${order.orderNumber}`,
          performedBy,
        });
      }
    }
  } catch (err) {
    if (err?.code !== 11000) {
      await Order.updateOne(
        { _id: order._id },
        { $set: { inventoryRestored: false, inventoryProcessingStatus: 'processed', inventoryRestoredAt: null } }
      ).catch(() => {});
      throw err;
    }
  }

  await syncProductAvailability(order.items.map(i => i.product).filter(Boolean), order.tenantId);
  return { order: claimed, restored: true };
};

export const checkAvailability = async (productIds) => {
  const result = {};
  if (!productIds || productIds.length === 0) return result;

  const mappings = await MenuInventoryMapping.find({
    product: { $in: productIds },
    active: true,
  }).populate('inventoryItem', 'currentQuantity active').lean();

  const mappingsByProduct = new Map();
  for (const m of mappings) {
    const pid = String(m.product);
    if (!mappingsByProduct.has(pid)) mappingsByProduct.set(pid, []);
    mappingsByProduct.get(pid).push(m);
  }

  for (const productId of productIds) {
    const pid = String(productId);
    const pMappings = mappingsByProduct.get(pid);

    if (!pMappings || pMappings.length === 0) {
      result[pid] = Infinity;
      continue;
    }

    let maxQty = Infinity;
    for (const mapping of pMappings) {
      if (!mapping.inventoryItem || !mapping.inventoryItem.active) {
        maxQty = 0;
        break;
      }
      if (mapping.quantityRequired <= 0) continue;
      const canMake = Math.floor(mapping.inventoryItem.currentQuantity / mapping.quantityRequired);
      if (canMake < maxQty) maxQty = canMake;
    }

    result[pid] = maxQty === Infinity ? Infinity : Math.max(0, maxQty);
  }

  return result;
};

/**
 * Validate that sufficient inventory exists for a list of order items (pre-order check).
 * Sums shared inventory ingredients across ALL line items in the order!
 */
export const validateInventoryForOrder = async (items, tenantId = null) => {
  const { errors } = await computeOrderInventoryRequirements(items, tenantId);
  return errors;
};

/**
 * Sync Product.available based on whether all mapped inventory items have stock.
 */
export const syncProductAvailability = async (productIds, tenantId = null) => {
  const validIds = [...new Set((productIds || []).filter(Boolean).map(String))];
  if (validIds.length === 0) return;

  const [mappings, currentProducts] = await Promise.all([
    MenuInventoryMapping.find({
      product: { $in: validIds },
      active: true,
    }).populate('inventoryItem', 'currentQuantity active').lean(),
    Product.find({ _id: { $in: validIds } }).select('_id available').lean(),
  ]);

  const currentAvailById = new Map(currentProducts.map(p => [String(p._id), Boolean(p.available)]));
  const mappingsByProduct = new Map();
  for (const m of mappings) {
    const pid = String(m.product);
    if (!mappingsByProduct.has(pid)) mappingsByProduct.set(pid, []);
    mappingsByProduct.get(pid).push(m);
  }

  const updates = [];
  for (const pid of validIds) {
    const pMappings = mappingsByProduct.get(pid);
    if (!pMappings || pMappings.length === 0) continue;

    const hasStock = pMappings.every(m =>
      m.inventoryItem && m.inventoryItem.active && m.inventoryItem.currentQuantity >= m.quantityRequired
    );

    if (currentAvailById.get(pid) !== hasStock) {
      updates.push({
        updateOne: {
          filter: { _id: pid },
          update: { $set: { available: hasStock } },
        },
      });
    }
  }

  if (updates.length > 0) {
    await Product.bulkWrite(updates, { ordered: false });
  }
  if (tenantId) {
    await invalidateMenuCacheForTenant(tenantId, { productsChanged: updates.length > 0 });
  }
};

/**
 * Admin dashboard stats via MongoDB aggregation (no full collection load in Node memory).
 */
export const getInventoryStats = async () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [itemStats, todayConsumption] = await Promise.all([
    InventoryItem.aggregate([
      { $match: { active: true } },
      {
        $group: {
          _id: null,
          totalItems: { $sum: 1 },
          totalUnits: { $sum: { $ifNull: ['$currentQuantity', 0] } },
          totalStockValue: { $sum: { $multiply: [{ $ifNull: ['$currentQuantity', 0] }, { $ifNull: ['$costPerUnit', 0] }] } },
          lowStockCount: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $gt: ['$currentQuantity', 0] },
                    { $gt: ['$minimumStock', 0] },
                    { $lte: ['$currentQuantity', '$minimumStock'] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          outOfStockCount: {
            $sum: { $cond: [{ $lte: ['$currentQuantity', 0] }, 1, 0] },
          },
        },
      },
    ]),
    InventoryTransaction.aggregate([
      { $match: { type: 'order_consumption', createdAt: { $gte: today } } },
      { $group: { _id: '$inventoryItem' } },
      { $count: 'count' },
    ]),
  ]);

  const s = itemStats[0] || {};
  return {
    totalItems: s.totalItems || 0,
    totalUnits: s.totalUnits || 0,
    totalStockValue: Number((s.totalStockValue || 0).toFixed(2)),
    lowStockCount: s.lowStockCount || 0,
    outOfStockCount: s.outOfStockCount || 0,
    todayConsumptionCount: todayConsumption[0]?.count || 0,
  };
};
