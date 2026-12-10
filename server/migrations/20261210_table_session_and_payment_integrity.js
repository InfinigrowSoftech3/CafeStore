/**
 * Migration: 20261210_table_session_and_payment_integrity.js
 *
 * Non-destructive, idempotent production migration:
 * 1. Ensures compound indexes on dining sessions, orders (paymentMethod/paymentStatus), and payments (processedWebhookEventIds).
 * 2. Backfills DiningSession.tableId from Table records where missing.
 * 3. Backfills historical existing paid/cash orders with customerStatsRecorded=true and couponClaimed=true
 *    when those tracking flags were absent before deployment so customer stats/coupons are not double-counted.
 * 4. Runs safe table lifecycle reconciliation (resetStuckTables) while preserving active live sessions & open orders.
 */

import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Table from '../models/Table.js';
import DiningSession from '../models/DiningSession.js';
import Order from '../models/Order.js';
import { resetStuckTables } from '../services/tableLifecycle.js';
import { runWithSystemTenantAccess } from '../utils/tenantContext.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);

export async function runMigration() {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/cafe-app';
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(uri);
  }

  // 1. Ensure non-destructive performance & integrity indexes
  try {
    await Promise.all([
      mongoose.connection.collection('tables').createIndex({ tenantId: 1, status: 1 }, { background: true }),
      mongoose.connection.collection('diningsessions').createIndex({ tenantId: 1, tableNumber: 1, status: 1 }, { background: true }),
      mongoose.connection.collection('orders').createIndex({ tenantId: 1, paymentMethod: 1, paymentStatus: 1, createdAt: -1 }, { background: true }),
      mongoose.connection.collection('payments').createIndex({ processedWebhookEventIds: 1 }, { background: true, sparse: true }),
    ]);
  } catch (err) {
    console.warn('[Migration] Index assurance notice:', err.message);
  }

  let linkedSessions = 0;
  let backfilledOrders = 0;
  let healed = [];

  await runWithSystemTenantAccess(async () => {
    // 2. Backfill DiningSession.tableId from Table by tenantId + tableNumber
    const orphanedSessions = await DiningSession.find({
      tableId: { $in: [null, undefined] },
    }).select('_id tenantId tableNumber').lean();

    if (orphanedSessions.length > 0) {
      const tables = await Table.find({}).select('_id tenantId tableNumber').lean();
      const tableMap = new Map(tables.map((t) => [`${String(t.tenantId)}:${t.tableNumber}`, t._id]));
      for (const s of orphanedSessions) {
        const matchedTableId = tableMap.get(`${String(s.tenantId)}:${s.tableNumber}`);
        if (matchedTableId) {
          await DiningSession.updateOne({ _id: s._id }, { $set: { tableId: matchedTableId } });
          linkedSessions += 1;
        }
      }
    }

    // 3. Backfill historical confirmed/paid orders so deferred stat/coupon logic won't double-apply
    const backfillRes = await Order.updateMany(
      {
        $or: [
          { customerStatsRecorded: { $exists: false } },
          { couponClaimed: { $exists: false } },
        ],
        $nor: [{ paymentMethod: 'razorpay', paymentStatus: { $ne: 'paid' } }],
      },
      {
        $set: {
          customerStatsRecorded: true,
          couponClaimed: true,
        },
      }
    );
    backfilledOrders = backfillRes?.modifiedCount || 0;

    // 4. Safe table lifecycle reconciliation (preserves live sessions and active kitchen orders)
    healed = await resetStuckTables();
  });

  return {
    success: true,
    linkedSessions,
    backfilledOrders,
    healedCount: healed.length,
    healedTables: healed,
  };
}

const isMainModule = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isMainModule) {
  runMigration()
    .then((result) => {
      console.log('[Migration 20261210] Complete:', result);
      process.exit(0);
    })
    .catch((err) => {
      console.error('[Migration 20261210] Failed:', err);
      process.exit(1);
    });
}
