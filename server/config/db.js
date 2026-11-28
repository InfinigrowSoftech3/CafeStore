import mongoose from 'mongoose';
import { incrementMetric } from '../utils/metrics.js';

// Note: Request-boundary $-operator & prototype-key filtering is enforced by
// middleware/requestValidation.js (global mongoose.set('sanitizeFilter', true)
// breaks internal server $in / $gte / $lt queries without mongoose.trusted()).

const dropObsoleteTenantIndexes = async (db) => {
  const legacyUniqueIndexes = [
    { collection: 'categories', indexName: 'name_1' },
    { collection: 'tables', indexName: 'tableNumber_1' },
    { collection: 'orders', indexName: 'orderNumber_1' },
    { collection: 'diningbills', indexName: 'receiptNumber_1' },
    { collection: 'diningbills', indexName: 'diningSessionId_1' },
    { collection: 'customers', indexName: 'phone_1' },
    { collection: 'inventorycategories', indexName: 'name_1' },
    { collection: 'marketingsettings', indexName: 'key_1' },
  ];

  for (const item of legacyUniqueIndexes) {
    try {
      const coll = db.collection(item.collection);
      const indexes = await coll.indexes().catch(() => []);
      const exists = indexes.find((idx) => idx.name === item.indexName && idx.unique);
      if (exists) {
        await coll.dropIndex(item.indexName);
        console.log(`🧹 Dropped obsolete unique index '${item.indexName}' on '${item.collection}'`);
      }
    } catch {
      // Index might not exist or already dropped
    }
  }
};

let cached = global.mongoose;
if (!cached) {
  cached = global.mongoose = { conn: null, promise: null };
}

export const connectDB = async () => {
  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) throw new Error('MONGO_URI is not configured. Add your MongoDB Atlas connection string.');

  if (!cached.promise) {
    const startTime = Date.now();
    const allowAutoIndex = process.env.MONGO_AUTO_INDEX === 'true' || process.env.NODE_ENV === 'development';
    const opts = {
      autoIndex: allowAutoIndex,
      maxPoolSize: Number(process.env.MONGO_MAX_POOL_SIZE) || 150,
      minPoolSize: Number(process.env.MONGO_MIN_POOL_SIZE) || 15,
      maxIdleTimeMS: Number(process.env.MONGO_MAX_IDLE_TIME_MS) || 30000,
      serverSelectionTimeoutMS: Number(process.env.MONGO_CONNECT_TIMEOUT_MS) || 10000,
      socketTimeoutMS: Number(process.env.MONGO_SOCKET_TIMEOUT_MS) || 45000,
      compressors: ['zlib'],
      retryWrites: true,
      w: 'majority',
    };

    if (!allowAutoIndex) {
      mongoose.set('autoIndex', false);
    }

    cached.promise = mongoose.connect(mongoUri, opts).then(async (conn) => {
      const duration = Date.now() - startTime;
      console.log(`DB connected in ${duration}ms`);
      console.log(`✅ MongoDB Connected: ${conn.connection.host} (pool: ${conn.connection.client?.options?.maxPoolSize || opts.maxPoolSize})`);

      // Slow-query observability via MongoDB driver command monitoring (> 150ms)
      const slowThresholdMs = Number(process.env.MONGO_SLOW_QUERY_MS) || 150;
      const client = conn.connection.getClient?.();
      if (client && !client.__slowQueryListenerAttached) {
        client.__slowQueryListenerAttached = true;
        try {
          client.on('commandSucceeded', (ev) => {
            if (ev.duration >= slowThresholdMs && !['hello', 'isMaster', 'ping', 'saslStart', 'saslContinue'].includes(ev.commandName)) {
              incrementMetric('slowQueriesTotal', 1);
              if (process.env.NODE_ENV !== 'test') {
                process.stderr.write(`${JSON.stringify({
                  timestamp: new Date().toISOString(),
                  level: 'warn',
                  event: 'db.slow_query',
                  command: ev.commandName,
                  durationMs: ev.duration,
                })}\n`);
              }
            }
          });
        } catch {
          // Command monitoring optional across driver versions
        }
      }

      if (process.env.ALLOW_DESTRUCTIVE_INDEX_CLEANUP === 'true') {
        await dropObsoleteTenantIndexes(conn.connection.db);
      }
      return conn;
    }).catch((error) => {
      cached.promise = null;
      console.error('❌ MongoDB connection error:', error.message);
      process.exit(1);
    });
  }

  try {
    cached.conn = await cached.promise;
    return cached.conn;
  } catch (error) {
    cached.promise = null;
    throw error;
  }
};
