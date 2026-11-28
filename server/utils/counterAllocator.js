import mongoose from 'mongoose';
import Counter from '../models/Counter.js';
import { runWithTenant } from './tenantContext.js';
import { coalesceInFlight } from './cache.js';

// In-process range leases per (tenantId, counterName) so high-throughput checkouts
// allocate strictly unique, monotonically increasing numbers without serializing
// every request on a single WiredTiger Counter document write lock.
const leases = new Map();

export const clearCounterLeases = (tenantId = null, counterId = null) => {
  if (!tenantId && !counterId) {
    leases.clear();
    return;
  }
  const tPrefix = tenantId ? `${String(tenantId)}:` : null;
  for (const key of leases.keys()) {
    const [kTenant, kCtr] = key.split(':');
    if ((!tPrefix || key.startsWith(tPrefix)) && (!counterId || kCtr === String(counterId))) {
      leases.delete(key);
    }
  }
};

mongoose.connection.on('disconnected', () => clearCounterLeases());

/**
 * Atomically allocate the next integer sequence using MongoDB $inc range batching.
 * Preserves global uniqueness across multi-process instances and restarts.
 */
export const allocateNextSequence = async (
  tenantId,
  counterId,
  { defaultBase = 1000, batchSize = null } = {}
) => {
  const scope = tenantId ? String(tenantId) : 'global';
  const leaseKey = `${scope}:${counterId}`;
  const configuredBatch = Number(batchSize ?? process.env.COUNTER_BATCH_SIZE ?? 25);
  const effBatch = Number.isFinite(configuredBatch) && configuredBatch >= 1
    ? Math.min(200, Math.floor(configuredBatch))
    : 25;

  while (true) {
    const existing = leases.get(leaseKey);
    if (existing && existing.next <= existing.end) {
      const seq = existing.next;
      existing.next += 1;
      return seq;
    }

    await coalesceInFlight(`ctr_lease:${leaseKey}`, async () => {
      const current = leases.get(leaseKey);
      if (current && current.next <= current.end) return;

      const execCounter = (fn) => (tenantId ? runWithTenant(tenantId, fn) : fn());
      let counter = await execCounter(() => Counter.findOneAndUpdate(
        { _id: counterId },
        { $inc: { seq: effBatch } },
        { new: true }
      ));

      if (!counter) {
        try {
          await execCounter(() => Counter.findOneAndUpdate(
            { _id: counterId },
            { $setOnInsert: { seq: defaultBase } },
            { upsert: true, setDefaultsOnInsert: true }
          ));
        } catch (initErr) {
          if (initErr?.code !== 11000) throw initErr;
        }
        counter = await execCounter(() => Counter.findOneAndUpdate(
          { _id: counterId },
          { $inc: { seq: effBatch } },
          { new: true }
        ));
      }

      const end = Number(counter.seq);
      const start = end - effBatch + 1;
      leases.set(leaseKey, { next: start, end });
    });
  }
};
