import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverDir = path.resolve(__dirname, '..');
dotenv.config({ path: path.join(serverDir, '.env') });

const modelsDir = path.join(serverDir, 'models');
const applySafe = process.argv.includes('--apply-safe');
const jsonOut = process.argv.includes('--json');

const canonicalSpec = (spec, isTextLive = false) => {
  const entries = Object.entries(spec || {}).map(([k, v]) => [k, v === 'text' ? 'text' : v]);
  if (isTextLive || entries.some(([k]) => k === '_fts')) {
    return 'TEXT_INDEX';
  }
  if (entries.some(([, v]) => v === 'text')) {
    return 'TEXT_INDEX';
  }
  return JSON.stringify(entries);
};

async function loadAllModels() {
  const files = fs.readdirSync(modelsDir).filter((f) => f.endsWith('.js')).sort();
  for (const file of files) {
    await import(pathToFileURL(path.join(modelsDir, file)).href);
  }
}

async function checkUniqueDuplicates(collection, keys) {
  const groupId = {};
  const notNullMatch = {};
  for (const k of keys) {
    groupId[k.replace(/\./g, '__')] = `$${k}`;
    notNullMatch[k] = { $ne: null };
  }
  const dups = await collection.aggregate([
    { $match: notNullMatch },
    { $group: { _id: groupId, count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
    { $limit: 5 },
  ]).toArray();
  return dups.length;
}

async function main() {
  const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGO_URI is required to run index audit.');
  }

  mongoose.set('autoIndex', false);
  await loadAllModels();
  await mongoose.connect(uri, { autoIndex: false, maxPoolSize: 5 });

  try {
    const report = {
      timestamp: new Date().toISOString(),
      mode: applySafe ? 'apply-safe' : 'read-only-audit',
      collections: [],
      summary: {
        modelsInspected: 0,
        missingIndexesTotal: 0,
        extraIndexesTotal: 0,
        duplicateConflictsTotal: 0,
        createdSafeIndexesTotal: 0,
      },
    };

    for (const modelName of Object.keys(mongoose.models).sort()) {
      const model = mongoose.models[modelName];
      const collName = model.collection.collectionName;
      const schemaIndexes = model.schema.indexes().map(([spec, opts]) => ({ spec, opts: opts || {} }));
      const liveIndexes = await model.collection.indexes().catch(() => []);

      const liveByKey = new Map();
      for (const idx of liveIndexes) {
        liveByKey.set(canonicalSpec(idx.key), idx);
      }
      const schemaByKey = new Map();
      for (const idx of schemaIndexes) {
        schemaByKey.set(canonicalSpec(idx.spec), idx);
      }

      const missing = [];
      const extra = [];
      const duplicateConflicts = [];
      const createdSafe = [];

      for (const idx of schemaIndexes) {
        const canon = canonicalSpec(idx.spec);
        if (!liveByKey.has(canon)) {
          let dupSampleCount = 0;
          if (idx.opts.unique) {
            dupSampleCount = await checkUniqueDuplicates(model.collection, Object.keys(idx.spec)).catch(() => 0);
            if (dupSampleCount > 0) {
              duplicateConflicts.push({ key: idx.spec, unique: true, duplicateGroupsSampled: dupSampleCount });
            }
          }
          missing.push({ key: idx.spec, unique: Boolean(idx.opts.unique), name: idx.opts.name || null, partialFilterExpression: idx.opts.partialFilterExpression || null });

          if (applySafe && dupSampleCount === 0) {
            await model.collection.createIndex(idx.spec, { ...idx.opts, background: true });
            createdSafe.push({ key: idx.spec, name: idx.opts.name || canon });
          }
        }
      }

      for (const idx of liveIndexes) {
        if (idx.name === '_id_') continue;
        const canon = canonicalSpec(idx.key);
        if (!schemaByKey.has(canon)) {
          extra.push({ name: idx.name, key: idx.key, unique: Boolean(idx.unique) });
        }
      }

      report.summary.modelsInspected++;
      report.summary.missingIndexesTotal += missing.length;
      report.summary.extraIndexesTotal += extra.length;
      report.summary.duplicateConflictsTotal += duplicateConflicts.length;
      report.summary.createdSafeIndexesTotal += createdSafe.length;

      report.collections.push({
        model: modelName,
        collection: collName,
        schemaIndexCount: schemaIndexes.length,
        liveIndexCount: liveIndexes.length,
        missing,
        extra,
        duplicateConflicts,
        createdSafe,
      });
    }

    if (jsonOut) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log(`Index Audit Summary (${report.mode}):`);
      console.log(JSON.stringify(report.summary, null, 2));
      for (const c of report.collections) {
        if (c.missing.length || c.extra.length || c.duplicateConflicts.length) {
          console.log(`- ${c.model} (${c.collection}): missing=${c.missing.length}, extra=${c.extra.length}, dups=${c.duplicateConflicts.length}`);
        }
      }
    }
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error('[Index Audit Failed]:', err);
  process.exit(1);
});
