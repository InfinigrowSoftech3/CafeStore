import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverDir = path.resolve(__dirname, '../..');

const MONGO_URI = process.env.MONGO_BENCH_URI || 'mongodb://127.0.0.1:27017/cafestore_benchmark_local';
const JWT_SECRET = 'benchmark-staging-jwt-secret-min-32-characters-long';
const TABLE_QR_SECRET = 'benchmark-staging-qr-secret-min-32-characters-long';
const TENANT_ENC_KEY = Buffer.alloc(32, 7).toString('base64');
const PORT = Number(process.env.BENCH_PORT || 5099);
const BASE_URL = `http://127.0.0.1:${PORT}`;
const OUTPUT_FILE = process.env.BENCH_OUT || path.join(__dirname, 'last-benchmark.json');
const MODE = process.env.BENCH_MODE || 'full'; // 'quick' | 'full'

// Load models for seeding & DB telemetry
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = MONGO_URI;
process.env.JWT_SECRET = JWT_SECRET;
process.env.TABLE_QR_SECRET = TABLE_QR_SECRET;
process.env.TENANT_CREDENTIALS_ENCRYPTION_KEY = TENANT_ENC_KEY;

const { default: Tenant } = await import('../../models/Tenant.js');
const { default: User } = await import('../../models/User.js');
const { default: Branch } = await import('../../models/Branch.js');
const { default: Category } = await import('../../models/Category.js');
const { default: Product } = await import('../../models/Product.js');
const { default: Table } = await import('../../models/Table.js');
const { default: Customer } = await import('../../models/Customer.js');
const { default: Order } = await import('../../models/Order.js');
const { default: Counter } = await import('../../models/Counter.js');
const { default: InventoryCategory } = await import('../../models/InventoryCategory.js');
const { default: InventoryItem } = await import('../../models/InventoryItem.js');
const { default: MenuInventoryMapping } = await import('../../models/MenuInventoryMapping.js');
const { runWithTenant, runWithSystemTenantAccess } = await import('../../utils/tenantContext.js');
const { createTableQrToken } = await import('../../utils/tableQr.js');

const percentile = (sorted, p) => {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Number(sorted[idx].toFixed(2));
};

const summarizeLatencies = (samples) => {
  if (!samples.length) {
    return { count: 0, avg: 0, p50: 0, p90: 0, p95: 0, p99: 0, max: 0 };
  }
  const sorted = [...samples].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  return {
    count: sorted.length,
    avg: Number((sum / sorted.length).toFixed(2)),
    p50: percentile(sorted, 50),
    p90: percentile(sorted, 90),
    p95: percentile(sorted, 95),
    p99: percentile(sorted, 99),
    max: Number(sorted[sorted.length - 1].toFixed(2)),
  };
};

async function seedDataset() {
  await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 5000 });
  const existingTenants = await runWithSystemTenantAccess(async () => await Tenant.countDocuments());
  const existingOrders = await runWithSystemTenantAccess(async () => await Order.countDocuments());
  if (existingTenants >= 10 && existingOrders >= 15000) {
    console.log(`[Seed] Reusing existing benchmark dataset (${existingTenants} cafes, ${existingOrders} orders).`);
    const primaryTenant = await runWithSystemTenantAccess(async () => await Tenant.findOne({ slug: 'bench-cafe-1' }).lean());
    await runWithTenant(primaryTenant._id, async () => {
      await Counter.findOneAndUpdate(
        { _id: 'orderNumber' },
        { $max: { seq: 50000 } },
        { upsert: true, setDefaultsOnInsert: true }
      );
    });
    const fixtures = await runWithTenant(primaryTenant._id, async () => {
      const products = await Product.find({ available: true }).limit(10).lean();
      const table = await Table.findOne({ tableNumber: 1 }).lean();
      return {
        tenant: primaryTenant,
        products,
        table,
        tableToken: createTableQrToken(table._id, primaryTenant._id),
      };
    });
    await mongoose.disconnect();
    return fixtures;
  }

  console.log('[Seed] Dropping and seeding benchmark database (10 cafes, 300 products, 20,000 orders)...');
  await mongoose.connection.dropDatabase();
  await Promise.all([
    Tenant.syncIndexes(),
    User.syncIndexes(),
    Branch.syncIndexes(),
    Category.syncIndexes(),
    Product.syncIndexes(),
    Table.syncIndexes(),
    Customer.syncIndexes(),
    Order.syncIndexes(),
    InventoryItem.syncIndexes(),
    MenuInventoryMapping.syncIndexes(),
  ]);

  let primaryFixtures = null;
  const now = Date.now();

  for (let c = 1; c <= 10; c++) {
    const tenant = await runWithSystemTenantAccess(async () =>
      Tenant.create({
        name: `Benchmark Cafe ${c}`,
        slug: `bench-cafe-${c}`,
        status: 'active',
        plan: 'pro',
        settings: { cafeName: `Benchmark Cafe ${c}`, taxRate: 5, currency: 'INR' },
      })
    );

    await runWithTenant(tenant._id, async () => {
      const branch = await Branch.create({
        name: 'Main Branch',
        code: `MAIN-${c}`,
        isMain: true,
        active: true,
      });

      await User.create({
        name: `Owner ${c}`,
        email: `owner${c}@bench.local`,
        password: 'BenchPassword123!',
        role: 'owner',
        branchId: branch._id,
      });

      const cats = await Category.insertMany([
        { tenantId: tenant._id, name: 'Coffee', icon: '☕', sortOrder: 1 },
        { tenantId: tenant._id, name: 'Cold Brews', icon: '🧊', sortOrder: 2 },
        { tenantId: tenant._id, name: 'Bakery', icon: '🥐', sortOrder: 3 },
      ]);

      const prodDocs = [];
      for (let p = 1; p <= 30; p++) {
        prodDocs.push({
          tenantId: tenant._id,
          name: `Menu Item ${c}-${p} ${p % 3 === 0 ? 'Latte' : p % 3 === 1 ? 'Espresso' : 'Croissant'}`,
          description: `Handcrafted specialty beverage or pastry #${p}`,
          price: 100 + (p % 10) * 25,
          category: cats[p % 3]._id,
          available: true,
          popular: p <= 6,
          isVeg: true,
        });
      }
      const products = await Product.insertMany(prodDocs);

      const invCat = await InventoryCategory.create({ tenantId: tenant._id, name: 'Ingredients' });
      const invItem = await InventoryItem.create({
        tenantId: tenant._id,
        name: `Arabica Beans ${c}`,
        category: invCat._id,
        unit: 'gram',
        currentQuantity: 10000000,
        minimumStock: 100,
        costPerUnit: 0.5,
        branchId: branch._id,
        active: true,
      });
      await MenuInventoryMapping.create({
        tenantId: tenant._id,
        product: products[0]._id,
        inventoryItem: invItem._id,
        quantityRequired: 1,
        active: true,
      });

      const tableDocs = [];
      for (let t = 1; t <= 10; t++) {
        tableDocs.push({
          tenantId: tenant._id,
          tableNumber: t,
          label: `Table ${t}`,
          branchId: branch._id,
          active: true,
          status: 'AVAILABLE',
        });
      }
      const tables = await Table.insertMany(tableDocs);

      const custDocs = [];
      for (let u = 1; u <= 200; u++) {
        custDocs.push({
          tenantId: tenant._id,
          name: `Customer ${c}-${u}`,
          phone: `+9198${String(c).padStart(2, '0')}${String(u).padStart(6, '0')}`,
          email: `cust${c}_${u}@bench.local`,
          marketingConsent: u % 2 === 0,
          status: 'active',
          totalOrders: 10,
          totalSpent: 2500,
          lastOrderAt: new Date(now - (u % 30) * 86400000),
        });
      }
      const customers = await Customer.insertMany(custDocs);

      // 2,000 orders per cafe (spread over last 60 days, with ~50 today)
      const orderDocs = [];
      for (let o = 1; o <= 2000; o++) {
        const prod = products[o % products.length];
        const cust = customers[o % customers.length];
        const ageMs = o <= 50 ? (o * 60000) : ((o % 60) + 1) * 86400000;
        const createdAt = new Date(now - ageMs);
        const subtotal = prod.price * 2;
        const tax = Number((subtotal * 0.05).toFixed(2));
        const total = Number((subtotal + tax).toFixed(2));
        orderDocs.push({
          tenantId: tenant._id,
          branchId: branch._id,
          orderNumber: `CAF${String(1000 + o).padStart(4, '0')}`,
          orderType: o % 4 === 0 ? 'counter' : 'dine_in',
          tableNumber: o % 4 === 0 ? 0 : (o % 10) + 1,
          customerId: cust._id,
          customer: { name: cust.name, phone: cust.phone, email: cust.email },
          items: [{ product: prod._id, name: prod.name, price: prod.price, quantity: 2, itemTotal: subtotal }],
          subtotal,
          discount: 0,
          tax,
          total,
          taxRate: 5,
          paymentMethod: o % 3 === 0 ? 'razorpay' : 'cash',
          paymentStatus: o % 10 === 0 ? 'pending' : 'paid',
          orderStatus: o <= 20 ? 'pending' : 'completed',
          accessTokenHash: crypto.createHash('sha256').update(`bench-tok-${c}-${o}`).digest('hex'),
          createdAt,
          updatedAt: createdAt,
        });
      }
      await Order.collection.insertMany(orderDocs, { ordered: false });
      await Counter.findOneAndUpdate(
        { _id: 'orderNumber' },
        { $max: { seq: 50000 } },
        { upsert: true, setDefaultsOnInsert: true }
      );

      if (c === 1) {
        primaryFixtures = {
          tenant,
          products: products.slice(0, 10),
          table: tables[0],
          tableToken: createTableQrToken(tables[0]._id, tenant._id),
        };
      }
    });
  }

  console.log('[Seed] Done seeding 10 cafes and 20,000 orders.');
  await mongoose.disconnect();
  return primaryFixtures;
}

// Launch target backend server with instrumentation endpoint via small wrapper
const wrapperCode = `
import { startServer } from './index.js';
import express from 'express';
const server = await startServer();
// Expose lightweight local-only telemetry for benchmark harness
import { app } from './index.js';
`;

async function startTargetServer() {
  const telemetrySamples = [];
  const child = spawn(process.execPath, [
    '--input-type=module',
    '-e',
    `
      import mongoose from 'mongoose';
      import { startServer } from './index.js';
      let lastCpu = process.cpuUsage();
      let lastTime = process.hrtime.bigint();
      await startServer();
      const timer = setInterval(async () => {
        const nowTime = process.hrtime.bigint();
        const diffCpu = process.cpuUsage(lastCpu);
        const wallUs = Number(nowTime - lastTime) / 1000;
        lastCpu = process.cpuUsage();
        lastTime = nowTime;
        const cpuPct = wallUs > 0 ? ((diffCpu.user + diffCpu.system) / wallUs) * 100 : 0;
        const mem = process.memoryUsage();
        let dbConnections = null;
        try {
          const st = await mongoose.connection.db.admin().serverStatus();
          dbConnections = st.connections?.current || null;
        } catch {}
        if (process.send) {
          process.send({
            ts: Date.now(),
            cpuPercentSingleCore: Number(cpuPct.toFixed(2)),
            rssMB: Number((mem.rss / 1048576).toFixed(2)),
            heapUsedMB: Number((mem.heapUsed / 1048576).toFixed(2)),
            dbConnections,
          });
        }
      }, 1000);
      timer.unref();
    `,
  ], {
    cwd: serverDir,
    env: {
      ...process.env,
      NODE_ENV: 'staging',
      PORT: String(PORT),
      MONGO_URI,
      JWT_SECRET,
      TABLE_QR_SECRET,
      TENANT_CREDENTIALS_ENCRYPTION_KEY: TENANT_ENC_KEY,
      RUN_SCHEDULER: 'false',
      TRUST_PROXY_HOPS: '1',
      RATE_LIMIT_MAX: '100000',
      PUBLIC_RATE_LIMIT_MAX: '100000',
      AUTH_RATE_LIMIT_MAX: '100000',
      SENSITIVE_RATE_LIMIT_MAX: '100000',
      CLIENT_URL: 'https://cafestore-customer.vercel.app',
      ADMIN_APP_URL: 'https://cafestore-admin.vercel.app',
    },
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  });

  child.on('message', (msg) => {
    if (msg && typeof msg === 'object') telemetrySamples.push(msg);
  });

  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Server startup timed out')), 20000);
    const onData = (chunk) => {
      const txt = chunk.toString();
      if (txt.includes('Server ready')) {
        clearTimeout(timer);
        resolve();
      }
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', (d) => {
      const txt = d.toString();
      if (txt.includes('Error') || txt.includes('failed')) console.error('[Server stderr]', txt.trim());
    });
    child.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Server exited prematurely with code ${code}`));
    });
  });

  return { child, telemetrySamples };
}

const agent = new http.Agent({ keepAlive: true, maxSockets: 1024 });

function httpReq(method, reqPath, { headers = {}, body = null } = {}) {
  return new Promise((resolve) => {
    const start = process.hrtime.bigint();
    const payload = body !== null ? JSON.stringify(body) : null;
    const reqHeaders = {
      ...(payload ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {}),
      ...headers,
    };
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: PORT,
        path: reqPath,
        method,
        headers: reqHeaders,
        agent,
        timeout: 15000,
      },
      (res) => {
        let bytes = 0;
        const chunks = [];
        res.on('data', (c) => {
          bytes += c.length;
          chunks.push(c);
        });
        res.on('end', () => {
          const ms = Number(process.hrtime.bigint() - start) / 1e6;
          resolve({ status: res.statusCode, ms, bytes, body: Buffer.concat(chunks).toString('utf8') });
        });
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error('TIMEOUT'));
    });
    req.on('error', () => {
      const ms = Number(process.hrtime.bigint() - start) / 1e6;
      resolve({ status: 0, ms, bytes: 0, body: '' });
    });
    if (payload) req.write(payload);
    req.end();
  });
}

async function measureEndpoint(name, fn, iterations = 15) {
  const times = [];
  let errors = 0;
  let bytes = 0;
  for (let i = 0; i < iterations; i++) {
    const r = await fn(i);
    times.push(r.ms);
    bytes += r.bytes;
    if (r.status < 200 || r.status >= 400) errors++;
  }
  return { name, ...summarizeLatencies(times), errors, avgBytes: Math.round(bytes / iterations) };
}

async function runStage({ name, vus, durationMs, journeyFn, telemetrySamples }) {
  const latencies = [];
  let totalReqs = 0;
  let totalErrors = 0;
  let totalBytes = 0;
  const statusCounts = {};
  const startedAt = Date.now();
  const endAt = startedAt + durationMs;

  const workers = Array.from({ length: vus }, async (_, vuIdx) => {
    const vuIp = `10.${Math.floor(vuIdx / 250)}.${vuIdx % 250}.1`;
    let iter = 0;
    while (Date.now() < endAt) {
      const res = await journeyFn(vuIdx, iter++, vuIp);
      totalReqs++;
      totalBytes += res.bytes;
      latencies.push(res.ms);
      statusCounts[res.status] = (statusCounts[res.status] || 0) + 1;
      if (res.status < 200 || res.status >= 400) totalErrors++;
    }
  });

  await Promise.all(workers);
  const finishedAt = Date.now();
  const actualSec = (finishedAt - startedAt) / 1000;

  const stageSamples = telemetrySamples.filter((s) => s.ts >= startedAt && s.ts <= finishedAt + 500);
  const cpuSamples = stageSamples.map((s) => s.cpuPercentSingleCore);
  const memSamples = stageSamples.map((s) => s.rssMB);
  const heapSamples = stageSamples.map((s) => s.heapUsedMB);
  const dbConns = stageSamples.map((s) => s.dbConnections || 0);

  return {
    name,
    vus,
    durationSec: Number(actualSec.toFixed(2)),
    totalRequests: totalReqs,
    rps: Number((totalReqs / actualSec).toFixed(2)),
    throughputKBps: Number((totalBytes / 1024 / actualSec).toFixed(2)),
    errorRatePct: Number(((totalErrors / Math.max(1, totalReqs)) * 100).toFixed(2)),
    statusCounts,
    latencyMs: summarizeLatencies(latencies),
    peakCpuPct: cpuSamples.length ? Math.max(...cpuSamples) : 0,
    avgCpuPct: cpuSamples.length ? Number((cpuSamples.reduce((a, b) => a + b, 0) / cpuSamples.length).toFixed(2)) : 0,
    peakRssMB: memSamples.length ? Math.max(...memSamples) : 0,
    peakHeapMB: heapSamples.length ? Math.max(...heapSamples) : 0,
    maxDbConns: dbConns.length ? Math.max(...dbConns) : 0,
  };
}

const fixtures = await seedDataset();
const { child: serverProc, telemetrySamples } = await startTargetServer();

try {
  // Login as owner1@bench.local to obtain admin bearer token
  const loginRes = await httpReq('POST', '/api/auth/login', {
    body: { email: 'owner1@bench.local', password: 'BenchPassword123!' },
  });
  if (loginRes.status !== 200) {
    throw new Error(`Benchmark login failed (${loginRes.status}): ${loginRes.body}`);
  }
  const token = JSON.parse(loginRes.body).token;
  const authHeaders = { Authorization: `Bearer ${token}` };
  const tenantHeaders = { 'X-Tenant-Slug': 'bench-cafe-1' };

  // 1. Per-endpoint micro-benchmarks (serial warm measurement)
  console.log('\n[Benchmark] Measuring per-endpoint latencies...');
  const endpoints = [];
  endpoints.push(await measureEndpoint('GET /api/menu', () => httpReq('GET', '/api/menu?cafe=bench-cafe-1')));
  endpoints.push(await measureEndpoint('GET /api/menu?search=Latte', () => httpReq('GET', '/api/menu?cafe=bench-cafe-1&search=Latte')));
  endpoints.push(await measureEndpoint('GET /api/public/cafes/bench-cafe-1/menu', () => httpReq('GET', '/api/public/cafes/bench-cafe-1/menu')));
  endpoints.push(await measureEndpoint('GET /api/tables/qr/validate', () => httpReq('GET', `/api/tables/qr/validate?cafe=bench-cafe-1&token=${encodeURIComponent(fixtures.tableToken)}`)));
  endpoints.push(await measureEndpoint('GET /api/orders (admin list)', () => httpReq('GET', '/api/orders?page=1&limit=20', { headers: authHeaders })));
  endpoints.push(await measureEndpoint('GET /api/analytics/summary', () => httpReq('GET', '/api/analytics/summary', { headers: authHeaders }), 8));
  endpoints.push(await measureEndpoint('GET /api/analytics/business-report', () => httpReq('GET', '/api/analytics/business-report', { headers: authHeaders }), 8));
  endpoints.push(await measureEndpoint('GET /api/customers/stats', () => httpReq('GET', '/api/customers/stats', { headers: authHeaders })));
  endpoints.push(await measureEndpoint('GET /api/cafes', () => httpReq('GET', '/api/cafes')));
  endpoints.push(await measureEndpoint('GET /api/inventory/availability', () => httpReq('GET', '/api/inventory/availability?cafe=bench-cafe-1')));
  endpoints.push(await measureEndpoint('POST /api/orders (customer cash)', (i) =>
    httpReq('POST', '/api/orders', {
      headers: tenantHeaders,
      body: {
        tableNumber: 1,
        tableToken: fixtures.tableToken,
        customer: { name: `Bench Guest ${i}`, phone: `991100${String(i).padStart(4, '0')}` },
        items: [{ productId: String(fixtures.products[1]._id), quantity: 1 }],
        paymentMethod: 'cash',
        idempotencyKey: `bench-ep-${Date.now()}-${i}-${crypto.randomUUID().slice(0, 8)}`,
      },
    }), 10));
  endpoints.push(await measureEndpoint('POST /api/pos/orders', (i) =>
    httpReq('POST', '/api/pos/orders', {
      headers: authHeaders,
      body: {
        orderType: 'counter',
        paymentMethod: 'cash',
        items: [{ productId: String(fixtures.products[1]._id), quantity: 1 }],
        idempotencyKey: `bench-pos-${Date.now()}-${i}-${crypto.randomUUID().slice(0, 8)}`,
      },
    }), 10));

  for (const ep of endpoints) {
    console.log(`  ${ep.name.padEnd(38)} avg=${ep.avg}ms p95=${ep.p95}ms p99=${ep.p99}ms err=${ep.errors}`);
  }

  // Realistic mixed workload journey
  const mixedJourney = async (vuIdx, iter, vuIp) => {
    const mod = (vuIdx + iter) % 20;
    const xff = { 'X-Forwarded-For': vuIp };
    if (mod < 6) {
      return httpReq('GET', '/api/menu?cafe=bench-cafe-1', { headers: xff });
    }
    if (mod < 9) {
      return httpReq('GET', '/api/menu?cafe=bench-cafe-1&search=Latte', { headers: xff });
    }
    if (mod < 11) {
      return httpReq('GET', `/api/tables/qr/validate?cafe=bench-cafe-1&token=${encodeURIComponent(fixtures.tableToken)}`, { headers: xff });
    }
    if (mod < 14) {
      return httpReq('GET', '/api/orders?page=1&limit=20', { headers: { ...authHeaders, ...xff } });
    }
    if (mod < 16) {
      return httpReq('POST', '/api/pos/orders', {
        headers: { ...authHeaders, ...xff },
        body: {
          orderType: 'counter',
          paymentMethod: 'cash',
          items: [{ productId: String(fixtures.products[1]._id), quantity: 1 }],
          idempotencyKey: `load-pos-${vuIdx}-${iter}-${Date.now()}`,
        },
      });
    }
    if (mod === 16) {
      return httpReq('POST', '/api/orders', {
        headers: { ...tenantHeaders, ...xff },
        body: {
          tableNumber: 1,
          tableToken: fixtures.tableToken,
          customer: { name: `Load User ${vuIdx}`, phone: `9800${String(vuIdx).padStart(3, '0')}${String(iter % 1000).padStart(3, '0')}` },
          items: [{ productId: String(fixtures.products[1]._id), quantity: 1 }],
          paymentMethod: 'cash',
          idempotencyKey: `load-ord-${vuIdx}-${iter}-${Date.now()}`,
        },
      });
    }
    if (mod === 17) {
      return httpReq('GET', '/api/analytics/summary', { headers: { ...authHeaders, ...xff } });
    }
    if (mod === 18) {
      return httpReq('GET', '/api/customers/stats', { headers: { ...authHeaders, ...xff } });
    }
    return httpReq('GET', '/api/cafes', { headers: xff });
  };

  const scale = MODE === 'quick' ? 0.25 : 1;
  const scenarios = [];
  console.log(`\n[Benchmark] Running Load Scenarios (mode=${MODE})...`);

  scenarios.push(await runStage({ name: 'Scenario A - Normal (50 VUs)', vus: 50, durationMs: Math.round(8000 * scale), journeyFn: mixedJourney, telemetrySamples }));
  scenarios.push(await runStage({ name: 'Scenario B - Medium (100 VUs)', vus: 100, durationMs: Math.round(8000 * scale), journeyFn: mixedJourney, telemetrySamples }));
  scenarios.push(await runStage({ name: 'Scenario C - Heavy (250 VUs)', vus: 250, durationMs: Math.round(8000 * scale), journeyFn: mixedJourney, telemetrySamples }));
  scenarios.push(await runStage({ name: 'Scenario D - Stress (500 VUs)', vus: 500, durationMs: Math.round(8000 * scale), journeyFn: mixedJourney, telemetrySamples }));
  scenarios.push(await runStage({ name: 'Scenario E - Spike (300 VUs burst)', vus: 300, durationMs: Math.round(6000 * scale), journeyFn: mixedJourney, telemetrySamples }));
  scenarios.push(await runStage({ name: 'Scenario F - Endurance (100 VUs sustained)', vus: 100, durationMs: Math.round(15000 * scale), journeyFn: mixedJourney, telemetrySamples }));

  for (const s of scenarios) {
    console.log(`  ${s.name.padEnd(42)} reqs=${s.totalRequests} rps=${s.rps} avg=${s.latencyMs.avg}ms p95=${s.latencyMs.p95}ms p99=${s.latencyMs.p99}ms err=${s.errorRatePct}% cpu=${s.peakCpuPct}% rss=${s.peakRssMB}MB`);
  }

  const report = {
    timestamp: new Date().toISOString(),
    environment: {
      nodeVersion: process.version,
      mongoUri: MONGO_URI,
      cafesSeeded: 10,
      ordersSeeded: 20000,
    },
    endpoints,
    scenarios,
  };
  fs.mkdirSync(path.dirname(OUTPUT_FILE), { recursive: true });
  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(report, null, 2));
  console.log(`\n[Benchmark] Results saved to ${OUTPUT_FILE}`);
} finally {
  agent.destroy();
  serverProc.kill('SIGTERM');
  await new Promise((r) => setTimeout(r, 800));
  if (!serverProc.killed) serverProc.kill('SIGKILL');
}
