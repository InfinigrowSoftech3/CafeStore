import mongoose from 'mongoose';
import Order from '../models/Order.js';
import Payment from '../models/Payment.js';
import FulfilmentAlert from '../models/FulfilmentAlert.js';
import { confirmOrderAndDeduct } from './inventoryService.js';
import { writeAuditLog } from './auditLog.js';
import { publishLiveUpdate, publishOrderUpdate, tenantChannel } from './liveUpdates.js';
import { awardLoyaltyPoints } from './loyaltyService.js';
import { syncTableStatusForOrder } from './tableLifecycle.js';
import { invalidateOrderCaches } from '../utils/cache.js';
import { runWithTenant, runWithSystemTenantAccess } from '../utils/tenantContext.js';

/**
 * Resolve any open fulfilment alerts for an order cleanly.
 */
export const resolveFulfilmentAlerts = async (
  orderId,
  tenantId,
  { resolvedBy = null, resolvedAction = 'retried_fulfilled', resolutionNotes = '' } = {}
) => {
  if (!orderId || !tenantId) return 0;
  const result = await runWithTenant(tenantId, () =>
    FulfilmentAlert.updateMany(
      { orderId, status: 'open' },
    {
      $set: {
        status: 'resolved',
        resolvedBy,
        resolvedAt: new Date(),
        resolvedAction,
        resolutionNotes: String(resolutionNotes || '').slice(0, 500),
      },
    })
  );
  return result.modifiedCount || 0;
};

/**
 * Shared paid-order fulfilment executor.
 * Guarantees:
 * - Tracks fulfilmentStatus separately from paymentStatus
 * - Never marks an unfulfilled order as 'completed'
 * - Raises idempotent FulfilmentAlert + admin SSE + AuditEvent when captured payment cannot be fulfilled
 */
export const handlePaidOrderFulfilment = async (
  order,
  {
    performedBy = null,
    targetCompletedStatus = false,
    req = null,
    context = 'payment_capture',
  } = {}
) => {
  if (!order) {
    const err = new Error('Order is required for fulfilment.');
    err.statusCode = 404;
    throw err;
  }

  try {
    const extraUpdates = {
      fulfilmentStatus: 'fulfilled',
      fulfilmentUpdatedAt: new Date(),
      fulfilmentError: null,
      ...(targetCompletedStatus ? { orderStatus: 'completed' } : {}),
    };
    const res = await confirmOrderAndDeduct(order, {
      additionalUpdates: extraUpdates,
      performedBy,
    });
    const finalOrder = res.order || order;
    await resolveFulfilmentAlerts(finalOrder._id, finalOrder.tenantId, {
      resolvedBy: performedBy,
      resolvedAction: 'retried_fulfilled',
      resolutionNotes: `Fulfilled during ${context}`,
    }).catch(() => {});

    return {
      fulfilled: true,
      alreadyProcessed: Boolean(res.alreadyProcessed),
      deducted: Boolean(res.deducted),
      order: finalOrder,
      alert: null,
    };
  } catch (stockErr) {
    const now = new Date();
    const safeErrorCode = stockErr.code || 'INSUFFICIENT_STOCK';
    const nextOrderStatus = ['completed', 'confirmed'].includes(order.orderStatus) ? 'pending' : (order.orderStatus || 'pending');

    const updatedOrder = await Order.findOneAndUpdate(
      { _id: order._id, tenantId: order.tenantId },
      {
        $set: {
          orderStatus: nextOrderStatus,
          fulfilmentStatus: 'failed',
          fulfilmentUpdatedAt: now,
          fulfilmentError: {
            code: safeErrorCode,
            message: stockErr.message,
            failedAt: now,
            details: stockErr.details || null,
          },
          inventoryProcessed: false,
          inventoryProcessingStatus: 'failed',
          inventoryError: {
            code: safeErrorCode,
            message: stockErr.message,
            failedAt: now,
          },
        },
      },
      { new: true }
    ) || order;

    const alert = await runWithTenant(order.tenantId, () =>
      FulfilmentAlert.findOneAndUpdate(
        { orderId: order._id, status: 'open' },
        {
          $setOnInsert: {
            orderId: order._id,
            orderNumber: order.orderNumber || '',
            type: safeErrorCode === 'INSUFFICIENT_STOCK' ? 'INSUFFICIENT_STOCK_PAID' : 'INVENTORY_DEDUCTION_FAILED',
            severity: 'critical',
            status: 'open',
          },
          $set: {
            paymentStatus: updatedOrder.paymentStatus || 'paid',
            fulfilmentStatus: 'failed',
            paymentAmount: Number(updatedOrder.total || 0),
            currency: updatedOrder.currency || 'INR',
            reason: stockErr.message,
            details: { ...(stockErr.details || {}), context },
          },
        },
        { upsert: true, new: true }
      )
    );

    await writeAuditLog({
      actor: req?.user || { _id: performedBy, email: 'system@cafestore.local', role: 'system' },
      action: 'order.fulfilment_failed',
      targetType: 'Order',
      targetId: order._id,
      details: {
        orderNumber: order.orderNumber,
        context,
        paymentStatus: updatedOrder.paymentStatus,
        fulfilmentStatus: 'failed',
        orderStatus: updatedOrder.orderStatus,
        code: safeErrorCode,
        message: stockErr.message,
        details: stockErr.details || null,
        alertId: String(alert._id),
      },
      req,
    }).catch(() => {});

    try {
      publishLiveUpdate(tenantChannel(order.tenantId, 'admin'), 'fulfilment-alert', {
        alertId: String(alert._id),
        orderId: String(order._id),
        orderNumber: order.orderNumber,
        type: alert.type,
        severity: alert.severity,
        paymentStatus: updatedOrder.paymentStatus,
        fulfilmentStatus: 'failed',
        reason: stockErr.message,
        details: stockErr.details || null,
      });
      publishOrderUpdate(updatedOrder);
    } catch {
      // Non-fatal SSE broadcast failure
    }

    return {
      fulfilled: false,
      alreadyProcessed: false,
      deducted: false,
      order: updatedOrder,
      alert,
      error: stockErr,
    };
  }
};

/**
 * Idempotent manual/admin retry workflow for failed fulfilment orders.
 * Never allows negative inventory or double deduction.
 */
export const retryOrderFulfilment = async (
  orderOrId,
  { tenantId = null, performedBy = null, promoteCompletedForPos = false, req = null } = {}
) => {
  let order = (orderOrId && typeof orderOrId === 'object' && Array.isArray(orderOrId.items))
    ? orderOrId
    : null;

  if (!order) {
    const query = tenantId ? { _id: orderOrId, tenantId } : { _id: orderOrId };
    order = await Order.findOne(query);
  }
  if (!order) {
    const err = new Error('Order not found.');
    err.statusCode = 404;
    err.code = 'ORDER_NOT_FOUND';
    throw err;
  }
  if (order.orderStatus === 'cancelled') {
    const err = new Error('Cannot retry fulfilment for a cancelled order.');
    err.statusCode = 400;
    err.code = 'ORDER_CANCELLED';
    throw err;
  }

  if (order.inventoryProcessed && order.fulfilmentStatus === 'fulfilled') {
    await resolveFulfilmentAlerts(order._id, order.tenantId, {
      resolvedBy: performedBy,
      resolvedAction: 'retried_fulfilled',
      resolutionNotes: 'Already fulfilled',
    }).catch(() => {});
    return {
      success: true,
      alreadyProcessed: true,
      order,
      message: 'Fulfilment has already been processed for this order.',
    };
  }

  const nextStatus = (promoteCompletedForPos || (order.orderType === 'counter' && order.paymentStatus === 'paid'))
    ? 'completed'
    : (order.orderStatus === 'pending' ? 'confirmed' : order.orderStatus);

  try {
    const res = await confirmOrderAndDeduct(order, {
      performedBy,
      additionalUpdates: {
        orderStatus: nextStatus,
        fulfilmentStatus: 'fulfilled',
        fulfilmentUpdatedAt: new Date(),
        fulfilmentError: null,
        inventoryError: null,
      },
    });

    const updatedOrder = res.order || order;
    await resolveFulfilmentAlerts(updatedOrder._id, updatedOrder.tenantId, {
      resolvedBy: performedBy,
      resolvedAction: 'retried_fulfilled',
      resolutionNotes: 'Fulfilment succeeded after retry',
    }).catch(() => {});

    await writeAuditLog({
      actor: req?.user || { _id: performedBy, email: 'system@cafestore.local', role: 'system' },
      action: 'order.fulfilment_retry_succeeded',
      targetType: 'Order',
      targetId: updatedOrder._id,
      details: {
        orderNumber: updatedOrder.orderNumber,
        alreadyProcessed: Boolean(res.alreadyProcessed),
        orderStatus: updatedOrder.orderStatus,
        fulfilmentStatus: updatedOrder.fulfilmentStatus,
      },
      req,
    }).catch(() => {});

    try {
      publishLiveUpdate(tenantChannel(updatedOrder.tenantId, 'admin'), 'fulfilment-alert-resolved', {
        orderId: String(updatedOrder._id),
        orderNumber: updatedOrder.orderNumber,
        resolvedAction: 'retried_fulfilled',
      });
      publishOrderUpdate(updatedOrder);
    } catch {
      // Non-fatal
    }

    return {
      success: true,
      alreadyProcessed: Boolean(res.alreadyProcessed),
      order: updatedOrder,
      message: res.alreadyProcessed
        ? 'Inventory was already deducted for this order.'
        : 'Inventory deducted and order fulfilment completed successfully.',
    };
  } catch (err) {
    const retryErr = new Error(err.message || 'Retry fulfilment failed due to insufficient inventory.');
    retryErr.statusCode = err.code === 'INSUFFICIENT_STOCK' || err.code === 'INVENTORY_UNAVAILABLE' ? 409 : (err.statusCode || 400);
    retryErr.code = err.code === 'INSUFFICIENT_STOCK' ? 'INVENTORY_INSUFFICIENT' : (err.code || 'FULFILMENT_RETRY_FAILED');
    retryErr.details = err.details || null;
    throw retryErr;
  }
};

/**
 * Durable DB-backed crash/failover/restart recovery sweeper.
 * Ensures:
 * 1. Captured Payments whose Order failed mid-flight before paymentStatus='paid' are reconciled & fulfilled.
 * 2. Paid Orders stuck in fulfilmentStatus='pending' (worker crash, restart, Redis outage, or failover)
 *    are deterministically either fulfilled OR marked 'failed' with a critical FulfilmentAlert.
 */
let recoveryRunning = false;
let recoveryTimer = null;

export const recoverPendingPaidOrders = async ({ minAgeMs = 3000, limit = 50, req = null } = {}) => {
  if (recoveryRunning || mongoose.connection.readyState !== 1) {
    return { scanned: 0, recovered: 0, alerted: 0, skipped: true };
  }
  recoveryRunning = true;
  const stats = { scanned: 0, recovered: 0, alerted: 0, reconciledPayments: 0, errors: 0 };

  try {
    const cutoff = new Date(Date.now() - Math.max(0, minAgeMs));

    await runWithSystemTenantAccess(async () => {
      // Phase A: Reconcile captured Payment records whose Order never updated to paid or remained unfulfilled
      const capturedPayments = await Payment.find({
        status: 'captured',
        orderId: { $ne: null },
        updatedAt: { $lte: cutoff },
      })
        .select('_id orderId tenantId razorpayPaymentId capturedAt')
        .sort({ updatedAt: 1 })
        .limit(limit)
        .lean();

      for (const pay of capturedPayments) {
        if (!pay.orderId || !pay.tenantId) continue;
        await runWithTenant(pay.tenantId, async () => {
          const order = await Order.findById(pay.orderId);
          if (!order || order.orderStatus === 'cancelled') return;
          if (order.paymentStatus !== 'paid') {
            stats.reconciledPayments += 1;
            const patched = await Order.findOneAndUpdate(
              { _id: order._id, paymentStatus: { $ne: 'paid' } },
              {
                $set: {
                  paymentStatus: 'paid',
                  paymentVerifiedAt: pay.capturedAt || new Date(),
                  ...(pay.razorpayPaymentId ? { razorpayPaymentId: pay.razorpayPaymentId } : {}),
                },
              },
              { new: true }
            ) || order;

            if (!patched.inventoryProcessed && ['pending', null, undefined].includes(patched.fulfilmentStatus)) {
              stats.scanned += 1;
              const res = await handlePaidOrderFulfilment(patched, {
                req,
                targetCompletedStatus: patched.orderType === 'counter',
                context: 'durable_payment_reconciler',
              });
              if (res.fulfilled) stats.recovered += 1;
              else stats.alerted += 1;
              await awardLoyaltyPoints(patched._id).catch(() => {});
              publishOrderUpdate(res.order || patched);
              invalidateOrderCaches(pay.tenantId).catch(() => {});
              if ((res.order || patched).tableNumber > 0) {
                await syncTableStatusForOrder((res.order || patched).tableNumber, pay.tenantId).catch(() => {});
              }
            }
          }
        });
      }

      // Phase B: Sweep any paid orders still stuck in fulfilmentStatus='pending' (or null)
      const stuckOrders = await Order.find({
        paymentStatus: 'paid',
        inventoryProcessed: false,
        orderStatus: { $ne: 'cancelled' },
        $or: [{ fulfilmentStatus: 'pending' }, { fulfilmentStatus: null }, { fulfilmentStatus: { $exists: false } }],
        updatedAt: { $lte: cutoff },
      })
        .sort({ updatedAt: 1 })
        .limit(limit);

      for (const order of stuckOrders) {
        if (!order.tenantId) continue;
        stats.scanned += 1;
        try {
          await runWithTenant(order.tenantId, async () => {
            const res = await handlePaidOrderFulfilment(order, {
              req,
              targetCompletedStatus: order.orderType === 'counter',
              context: 'durable_recovery_sweeper',
            });
            if (res.fulfilled) stats.recovered += 1;
            else stats.alerted += 1;
            await awardLoyaltyPoints(order._id).catch(() => {});
            publishOrderUpdate(res.order || order);
            invalidateOrderCaches(order.tenantId).catch(() => {});
            if ((res.order || order).tableNumber > 0) {
              await syncTableStatusForOrder((res.order || order).tableNumber, order.tenantId).catch(() => {});
            }
          });
        } catch {
          stats.errors += 1;
        }
      }
    });

    return stats;
  } finally {
    recoveryRunning = false;
  }
};

export const startFulfilmentRecoveryWorker = (intervalMs = Number(process.env.FULFILMENT_RECOVERY_INTERVAL_MS) || 15000) => {
  if (recoveryTimer) return;
  const effMs = Math.max(1000, Number(intervalMs) || 15000);
  recoveryTimer = setInterval(() => {
    recoverPendingPaidOrders({ minAgeMs: 3000 }).catch((err) => {
      console.warn('[FulfilmentRecovery] Sweeper tick warning:', err.message);
    });
  }, effMs);
  recoveryTimer.unref?.();
};

export const stopFulfilmentRecoveryWorker = () => {
  if (recoveryTimer) {
    clearInterval(recoveryTimer);
    recoveryTimer = null;
  }
};
