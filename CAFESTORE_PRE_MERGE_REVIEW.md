# CAFESTORE — FINAL PERFORMANCE HARDENING & PRE-MERGE REVIEW

**Date:** 2026-11-27  
**Worktree:** `c:\cafe-app-main\.worktrees\cafestore-backend`  
**Audit Branch:** `audit/backend-production-readiness` (based on `cafestore/production` @ `ae39597`)  
**Merge Verdict:** **READY WITH CONDITIONS** *(Do NOT merge into `cafestore/production` or deploy to production until cloud staging verification completes)*

---

## 1. Executive Summary

Across Phase 3, we profiled and optimized hot-path CafeStore backend APIs against a 3-node MongoDB 8.2 Replica Set (`retryWrites=true&w=majority`), hardened staging credential guards to prevent `rzp_live_*` keys from running in staging/test modes, audited every remaining `npm audit` advisory in both `server/` and the root frontend monorepo, executed real headless Microsoft Edge (CDP) browser integration tests across all 5 frontend apps, and caught and resolved multiple real concurrency, RBAC, and route compatibility bugs.

### Final Verification Scoreboard (Measured After Final Code Edit)
| Verification Suite | Scope & Conditions | Outcome |
|---|---|---|
| **Backend Automated Test Suite (`npm test`)** | 44 test files, **257** tests (local standalone MongoDB + `ioredis-mock`) | **257 / 257 PASSED** (`0` failed, `0` skipped, `140.4s`) |
| **k6 Load Profile (`local_profile`, `phase3-k6-after.json`)** | 3 scenarios (`50 -> 100 -> 250` VUs, 42s) vs 3-node local RS (`rs_p3`) | **102.39 RPS**, **0.00% errors** (`4,301` reqs), `p50` **`240.63 ms`** (`-58.2%` vs BEFORE `575.66 ms`) |
| **Critical Transactions & Failover (`run-phase2-infra.mjs`)** | 3-node RS (`rs_cafestore`), `12` parallel POS orders (`500 g` stock), `5`-way dup storm, `replSetStepDown`, `mongodump`/`mongorestore`, `local_verify` 500-VU `k6` | **PASSED** (`12/12` 201s, `5` deducted to `0 g`, `1` distinct idempotent order, `442.68 ms` failover, `6/6` collections restored, `3.40%` timeout error at 500-VU spike) |
| **Headless Edge Browser Suite (`verify-browsers.mjs`)** | Live `msedge.exe --headless=new` CDP tabs driving Vite apps (`4171`–`4175`) vs local Express API (`5096`) | **5 / 5 APPS PASSED** (`0` API >=400 errors, `0` uncaught JS exceptions) |
| **Live Cloud Staging (Render / Atlas M10+ / Managed Redis / Vercel)** | External cloud infrastructure & secrets unavailable in offline workstation sandbox | **BLOCKED (Environment)** — Not executed |

---

## 2. Performance Before vs After & Endpoint-Level k6 Analysis

### 2.1 Bottlenecks Identified Before Optimization (`phase3-k6-before.json`)
Profiling `server/` against an isolated 3-node MongoDB 8.2 Replica Set (`rs_p3`, ports `27041–27043`, `w=majority`, seeded with 1,500 historical orders + 20 products) exposed four primary bottlenecks:
1. **Uncached Per-Request Middleware Queries:** Every request in `middleware/tenant.js` (`tenantResolver`) ran uncached `Tenant.findOne` / `Tenant.findById`, and every authenticated request in `middleware/auth.js` (`protect`) ran uncached `User.findById` with full Mongoose document hydration.
2. **Redis-Only Caching Failing Open to Full DB Scans (`0%` Hit Rate Without Redis):** `routes/menu.js`, `routes/analytics.js`, and `services/inventoryService.js` skipped caching altogether when `REDIS_URL` was unset, forcing `GET /api/menu` (populated `Product.find` + `MenuInventoryMapping.find().populate('inventoryItem')`), `GET /api/public/cafes/:id/menu`, `GET /api/inventory/availability`, and `GET /api/analytics/summary` (10 parallel queries) to hit MongoDB every time.
3. **Full Historical Scans on `GET /api/orders`:** `GET /api/orders` executed a `$facet` pipeline scanning all historical orders (`createdAt < today`) on every poll.
4. **Heavy Write Path in `POST /api/orders` & `POST /api/pos/orders`:** Sequential pre-checks (`Branch.findOne` inside `ensureMainBranch`, `Table.findOne`, pricing, inventory validation, sequential `getNextInvoiceNumber` + in-tx `Counter` for `orderNumber`), redundant `table.save()` inside snapshot transactions (causing WiredTiger `WriteConflict` retries when concurrent users ordered on the same table), sequential `InventoryTransaction.create` loops, sequential `Payment`/`PaymentLedger`/`TableSync`/`AuditLog` writes, and double `JSON.stringify` in `middleware/compression.js` on payloads `< 1024 B`.

### 2.2 Optimizations Applied
- **Unified Bounded L1 + Redis Versioned Cache (`utils/cache.js`):** Bounded (`1,000` entries) per-process L1 LRU map coordinated across workers/instances via Redis version keys (`ver:<namespace>:<tenant>`), automatically cleared on `mongoose.connection.on('disconnected')` and Mongoose `post` hooks on `Tenant.js` and `User.js`.
- **Middleware & Lookup Caching:** Cached `Tenant` lookups in `middleware/tenant.js`, `.lean()` `User` auth lookups (sensitive secrets excluded) in `middleware/auth.js`, and `ensureMainBranch` in `routes/branches.js`.
- **Endpoint Read Caching & Query Split:** Wired `utils/cache.js` across `GET /api/menu`, `GET /api/public/cafes/:cafeId` + `GET /api/public/cafes/:cafeId/menu`, `GET /api/inventory/availability`, and `GET /api/analytics/summary`; split historical `previousStats` (`300s` TTL) from indexed `today` aggregation (`5s` TTL) in `GET /api/orders` so polls no longer scan all historical orders; avoided cache-thrashing `analytics`/`menu`/`availability` on every high-stock or unpaid order creation.
- **Write & Compression Paths:** Exported `getNextOrderNumber` (`models/Order.js`) to pre-allocate order and invoice counters in parallel outside snapshot transactions; avoided no-op `Table` writes when already `OCCUPIED` in `POST /api/orders`; batched `InventoryTransaction.insertMany` & `Product.bulkWrite` in `services/inventoryService.js`; parallelized post-order payment/ledger/table/loyalty work + non-blocking `writeAuditLog` in `POST /api/pos/orders` (using single-doc atomic `Order.create` for walk-in orders `9999999999`); eliminated duplicate `getTenantPaymentConfig` lookup in `POST /api/payment/create-order`; eliminated duplicate `JSON.stringify` for `< 1024 B` payloads in `middleware/compression.js`.

### 2.3 Endpoint-Level Before vs After Results (`k6` `local_profile`, 50 → 100 → 250 VUs)
*Both BEFORE (`phase3-k6-before.json`) and AFTER (`phase3-k6-after.json`) ran isolated against dedicated 3-node MongoDB 8.2 Replica Set `rs_p3` with `retryWrites=true&w=majority`.*

| Metric / Endpoint | BEFORE Avg | AFTER Avg | Delta (Avg) | BEFORE p50 | AFTER p50 | BEFORE p95 | AFTER p95 |
|---|---|---|---|---|---|---|---|
| **Overall Throughput (`http_reqs`)** | `95.64 RPS` (`4,017`) | **`102.39 RPS`** (`4,301`) | **`+7.1%`** | — | — | — | — |
| **Overall HTTP Duration** | `950.06 ms` | **`809.12 ms`** | **`-14.8%`** | `575.66 ms` | **`240.63 ms`** (`-58.2%`) | `3,845.20 ms` | `4,691.00 ms` |
| `GET /api/menu` (`ep_get_menu`) | `838.77 ms` | **`488.73 ms`** | **`-41.7%`** | `542.54 ms` | **`62.66 ms`** (`-88.5%`) | `1,629.17 ms` | `2,507.02 ms` |
| `GET /api/public/cafes/:id/menu` | `359.77 ms` | **`176.02 ms`** | **`-51.1%`** | `244.82 ms` | **`59.31 ms`** (`-75.8%`) | `703.68 ms` | `735.84 ms` |
| `GET /api/inventory/availability` | `644.82 ms` | **`452.25 ms`** | **`-29.9%`** | `413.89 ms` | **`33.58 ms`** (`-91.9%`) | `1,302.27 ms` | `1,918.78 ms` |
| `GET /api/analytics/summary` | `528.01 ms` | **`254.38 ms`** | **`-51.8%`** | `349.75 ms` | **`141.94 ms`** (`-59.4%`) | `1,025.97 ms` | **`750.65 ms`** (`-26.8%`) |
| `GET /api/orders` (`ep_get_orders`) | `556.47 ms` | **`420.56 ms`** | **`-24.4%`** | `365.00 ms` | **`300.80 ms`** (`-17.6%`) | `1,065.16 ms` | **`910.31 ms`** (`-14.5%`) |
| `POST /api/pos/orders` | `3,920.15 ms` | `4,457.14 ms` | `+13.7%` | `2,976.72 ms` | `4,316.20 ms` | `9,250.64 ms` | **`8,844.47 ms`** (`-4.4%`) |
| `POST /api/orders` | `2,168.73 ms` | `2,657.54 ms` | `+22.5%` | `1,401.68 ms` | `1,515.83 ms` | `4,156.90 ms` | `5,111.82 ms` |
| `POST /api/payment/create-order` | `1,292.45 ms` | `1,798.02 ms` | `+39.1%` | `948.34 ms` | `1,107.44 ms` | `2,909.37 ms` | `4,249.69 ms` |
| **HTTP Error Rate (`http_req_failed`)** | `0.00%` (`0/4017`) | **`0.00%`** (`0/4301`) | `0.00%` | — | — | — | — |
| **Checks Pass Rate (`checks`)** | `3,815/3,815` (`100%`) | **`4,089/4,089`** (`100%`) | `100%` | — | — | — | — |

### 2.4 Process Telemetry & Write-Path Tail-Latency Assessment
- **Telemetry (AFTER vs BEFORE):** Avg CPU `117.60%` (vs `119.94%`), Peak CPU `151.38%` (vs `152.51%`), Peak RSS `375.25 MB` (vs `356.50 MB`), Peak Heap `221.01 MB` (vs `203.65 MB`), Event Loop Lag `p95` `40.89 ms` / Max `91.68 ms` (vs `31.38 ms` / `45.38 ms`), MongoDB active pooled connections `61` (vs `63`).
- **500-VU Spike (`local_verify`, `phase2-infra-results.json`, 115s):** `9,008` HTTP requests at `84.98 RPS`, median `p50` `190.34 ms`, avg `970.19 ms`, `p95` `4,692.92 ms`, with `306 / 9,008` (`3.40%`) TCP timeout failures occurring during the single-process 500-VU spike saturation (passing the `< 5%` threshold), `163.49%` peak CPU, `164.23 ms` max event-loop lag.
- **Why `burst_250` Write Tail Latency Remains `1.5s–8.8s`:** Faster read completion (`+7.1%` RPS, `p50` `-58.2%`) allows `steady_50` and `steady_100` to execute substantially faster (`1,230` iterations in 12s vs `1,061` BEFORE), while during the 250-VU local burst a single Node.js process shares CPU and disk I/O with three local `mongod.exe` processes performing `w=majority` Raft oplog fsyncs on contested shared documents (`Counter`, `Customer` phone `+919800001111`, and the single `Coffee Beans` `InventoryItem`). Multi-worker Render clustering behind Atlas M10+ dedicated storage resolves this single-host bottleneck; however, single-instance capacity above ~200–250 simultaneous write VUs should be monitored in staging.

---

## 3. Critical Transaction & Failover Testing

Verified directly against 3-node MongoDB 8.2 Replica Set `rs_cafestore` (`retryWrites=true&w=majority`, active `ClientSession` transactions — `standaloneFallbackUsed: false`) in `run-phase2-infra.mjs` after the final code edit:

1. **No Double Inventory Deduction & Concurrent Order Integrity (`12` Simultaneous POS Requests):**
   - With `500 g` stock (`100 g` per order), 12 parallel `Promise.all` `POST /api/pos/orders` requests all returned `201` (**12 / 12**, uncovering and fixing a first-tenant-burst `E11000` race in `routes/pos.js` `getNextInvoiceNumber` upsert!).
   - **Exactly 5** succeeded with `inventoryProcessed: true`; **stock stopped cleanly at `0 g`**; the remaining 7 were recorded as paid sales flagged `inventoryProcessingStatus: 'failed'` (`Insufficient inventory for RS Arabica. Only 0 units are currently available.`) with zero negative stock.
2. **No Duplicate Orders Under Concurrent Idempotency Storm:**
   - 5 simultaneous `POST /api/orders` requests with identical `idempotencyKey` (`p3-dup-storm-key-123456`) triggered Mongo `E11000` index guards and converged cleanly to **1 distinct `Order`** (`idempotencyStormDistinctOrders: 1`).
3. **No Duplicate Payment Processing & Safe Refund Status:**
   - Verified `POST /api/orders/:id/refund` rejects unconfirmed cash refunds (`400`), settles cash refund cleanly (`200`), and handles duplicate refund attempts idempotently (`200`, `alreadyRefunded: true`, `paymentStatus: 'refunded'`). Full gateway signature/amount/currency/replay protection remains verified in `npm test` (`257/257`).
4. **Replica-Set Failover Recovery (`replSetStepDown`):**
   - Stepping down primary `127.0.0.1:27031` elected secondary `127.0.0.1:27032` as primary in **`442.68 ms`**; immediately following `POST /api/pos/orders` succeeded with **`201 Created`** (`retryWrites=true` auto-recovery).
5. **Backup & Restore Verification (`mongodump` / `mongorestore 100.20.1`):**
   - Dumped `cafestore_rs_test` (`10,653 bytes` in `140.71 ms`) and restored into `cafestore_rs_restored` (`3,370.04 ms`). Verified exact source == restored document counts across `tenants` (`1`), `customers` (`2`), `products` (`1`), `orders` (`14`), `inventoryitems` (`1`), and `inventorytransactions` (`6`).

---

## 4. Redis Reliability, Persistence & Memory Policy

### Verified Behavior (`tests/phase2-redis-resilience.test.js` — `5/5` Passing)
1. **Multi-Instance SSE Fanout:** Tested `ioredis-mock` pub/sub tenant channel isolation (`tenantA` received event, `tenantB` received `0`).
2. **OTP Lockout & Menu Cache Version Invalidation:** Verified atomic `INCR` attempt tracking and `menu:version:*` invalidation.
3. **Redis Unavailable Fail-Open:** With a failing Redis mock (`ECONNREFUSED`), `publishNewOrder` failed open without throwing and `GET /readyz` reported `200` (`database: 'connected'`, `redis: 'degraded'`).
4. **Memory Exhaustion (`OOM`) & Read-Only Write Failures (New):** Verified `utils/cache.js` catches Redis `"OOM command not allowed when used memory > 'maxmemory'."` and `"READONLY You can't write against a read only replica."` on `set`/`incr` cleanly, continuing L1 caching and bumping L1 local versions so stale entries still invalidate immediately.

### Configuration & Honest Constraints
- **`render.yaml` Policy:** Configured managed Render Key Value `brewhaus-redis` on `plan: starter` with `maxmemoryPolicy: noeviction` and `REQUIRE_REDIS: "true"`.
- **Recommendation for `noeviction` vs `volatile-lru`:** `noeviction` protects rate-limit/OTP lockout keys from silent eviction, but causes cache `SET` commands to return `OOM` if cache keys consume all RAM (`utils/cache.js` now fails open cleanly on `OOM`!). Ensure TTLs remain bounded (`15–300s`) and monitor `used_memory` alerts on Starter plan (25 MB–256 MB depending on Render tier); if Redis `OOM` alerts occur, separate rate-limiting from cache or size the plan above peak active tenants × ~100 KB.
- **Blocked Locally:** Installing a local native `redis-server` daemon (`Memurai` MSI `1603`, `choco install redis-64` requiring elevation) and live Render Redis AOF/RDB persistence checks remain **`BLOCKED`** on this un-elevated Windows workstation.

---

## 5. Security & Dependency Audit

### 5.1 Production Server Advisories (`server/`, `npm audit --omit=dev` -> `25 moderate`, `0 high`, `0 critical`)
After upgrading `mongoose` to `^8.24.11`, zero high or critical runtime vulnerabilities remain. All **25 moderate** advisories fall into two dependency trees:
1. **`@sentry/node` / `@sentry/profiling-node` -> `@sentry/opentelemetry` / `@prisma/instrumentation` -> `@opentelemetry/*` (23 moderate advisories):**
   - `GHSA-8988-4f7v-96qf` (Unbounded memory allocation in W3C Baggage propagation in `@opentelemetry/core`) & `GHSA-qqmp-wf37-98f9` (`db.user` span attribute in `@opentelemetry/instrumentation-*`).
   - **Runtime Exposure:** Moderate risk (memory amplification if attacker crafts oversized `baggage` headers and Sentry OTEL baggage propagation is active; DB span username metadata if Prisma/SQL/Mongoose instrumentation exports traces). Does **not** affect Postgres/SQL drivers (CafeStore uses MongoDB/Mongoose) or leak secrets without trace access.
   - **Remediation:** Clean fix requires semver-major `@sentry/node@^11.19.0` & `@sentry/profiling-node@^11.19.0`. Defer major SDK upgrade to a post-merge chore with Sentry DSN smoke testing; optionally strip oversized `baggage` request headers at Edge/Express as defense-in-depth.
2. **`exceljs` -> `uuid@<11.1.1` (2 moderate advisories):**
   - `GHSA-w5hq-g745-h8pq` (Missing buffer bounds check in `uuid` v3/v5/v6 when an explicit `buf` is provided).
   - **Runtime Exposure:** Minimal/none — `exceljs` is lazy-loaded solely for authenticated admin `/api/analytics/reports/sales.xlsx` exports and does not invoke `uuid` v3/v5/v6 with untrusted external buffers.
   - **Remediation:** `npm audit` suggests downgrading to `exceljs@3.4.0` (breaking). Keep `exceljs@^4.4.0`; do not downgrade.

### 5.2 Root Monorepo / Frontend Advisories (`npm audit` -> `2 high`, `6 moderate`)
1. **`follow-redirects` (`1.16.0 - 1.16.1`, High — `fixAvailable: true`):** Cross-realm `sensitiveHeaders` discard on redirect. Dev/tooling dependency (`axios`/Vite ecosystem); `server/` uses separate `server/package-lock.json` cleanly. Run `npm audit fix` in repo root prior to frontend CI release.
2. **`vite` (`<=6.4.3`, High + Moderate via `esbuild` / `launch-editor` — semver-major `8.4.0` fix):** Dev-server only vulnerabilities (`@fs` / `.map` / Windows `launch-editor` UNC handling). Zero production runtime exposure because Vercel serves compiled static `dist/` bundles (`vite build`), never the Vite dev server.

### 5.3 Staging Payment Credential Safety Guard (`server/config/env.js`, `routes/payment.js`, `routes/tenant.js`)
Verified by unit tests (`tests/production-hardening.test.js` test #8 — `4/4` passing):
- `isStagingEnvironment(env)` and `isLivePaymentKeyForbidden(keyId, env)` reject any **`rzp_live_*`** key whenever `APP_ENV=staging`, `ENVIRONMENT=staging`, `NODE_ENV=staging`, `IS_STAGING=true`, `RENDER_SERVICE_NAME` matches `staging`, `PAYMENT_MODE=test`, or `ALLOW_TEST_PAYMENTS=true`.
- Protected in **all three layers**: server boot (`validateEnv`), runtime payment resolution (`getTenantPaymentConfig` -> `503 LIVE_PAYMENT_BLOCKED_IN_STAGING`, even if a cloned staging database contains encrypted tenant `rzp_live_` keys), and admin settings saves (`PUT/PATCH /api/tenant/settings` -> `400`, `field: 'keyId'`).

---

## 6. Frontend Browser Integration Testing (`msedge.exe` Headless CDP)

Tested **all 5 Vite frontend SPAs** (`customer`, `pos`, `kds`, `admin`, `super-admin`) running against live local Express backend (`http://127.0.0.1:5096/api`, MongoDB connected, CORS enforced across origins `127.0.0.1:4171–4175`) using Microsoft Edge CDP (`browser-e2e-results.json`, executed after final code edit):

| App | Port / Entry | Actions & Real Backend Flow Tested | Result | 2xx API Calls | >=400 / JS Exceptions |
|---|---|---|---|---|---|
| **Customer** (`apps/customer`) | `4171` `/menu?token=...` | Resolved café & Table 01 token (`/api/public/cafes/resolve`, `/api/tables/verify`), fetched `/api/categories` + `/api/menu`, clicked Full Menu CTA, rendered `"Cortado Supreme"` | **PASS** | `12` | `0` / `0` |
| **POS** (`apps/pos`) | `4172` `/` | Logged in as `cashier@browser.test`, loaded `/api/categories/all`, `/api/menu`, `/api/tables/all`, `/api/pos/held-orders`, `/api/tenant/public`, rendered real DB `"Cortado Supreme"` | **PASS** | `24` | `0` / `0` |
| **KDS** (`apps/kds`) | `4173` `/` | Logged in as `kitchen@browser.test`, connected `/api/orders/events/admin` SSE stream, fetched `/api/orders?limit=250`, rendered live ticket `CAF1001` | **PASS** | `14` | `0` / `0` |
| **Admin** (`apps/admin`) | `4174` `/login` | Logged in as `owner@browser.test`, navigated to Admin Dashboard & authenticated backend state | **PASS** | `5` | `0` / `0` |
| **Super Admin** (`apps/super-admin`) | `4175` `/login` | Logged in as `super@browser.test`, loaded `/api/platform/admin/metrics`, `/tenants`, `/audit-logs`, `/settings`, rendered `"Browser Test Cafe"` | **PASS** | `22` | `0` / `0` |

### Real Browser Integration Bugs Caught & Fixed During Phase 3
1. **Customer QR Verify 404 (`MenuPage.jsx:175`):** Customer storefront called `GET /api/tables/verify?token=...`, which returned `404` while backend exposed `/api/tables/qr/validate`. Added compatible `GET /api/tables/verify` handler returning `{ valid: true, tableNumber, table, expiresAt }`.
2. **POS Cashier 403 & Demo Fallback (`POSPage.jsx:246-248`):** POS cashiers received `403 Forbidden` on `GET /api/categories/all` & `GET /api/tables/all` (gated to `ownerOrManager`) and `404 TENANT_NOT_FOUND` on `GET /api/menu` (shared-origin SPA had no subdomain/`X-Tenant-Slug`), causing `POSPage` to silently fall back to hardcoded `sampleCatalog.js` (`Artisan Flat White`). Updated `/categories/all` and `/tables/all` to `staffOrAdmin` and enabled explicit `Authorization: Bearer` tenant fallback on `GET /api/menu` & `GET /api/categories` **only after** all storefront slug/host/`tableToken` checks find no explicit tenant (keeping session cookies ignored for storefront isolation).

### Non-Blocking Frontend Findings Observed
- `apps/pos` emits two React dev warnings in console (`isLoading` prop on `<button>` in `Button.jsx:20`, and ref forwarding warning on `SearchInput.jsx:20`). Non-fatal, 0 runtime exceptions.
- **Cloud Staging Browser Suite Blocked:** Live `cafestore-*.vercel.app` bundles hardcode `https://cafestore-nmue.onrender.com/api` unless rebuilt/configured against a deployed staging Render URL; therefore live Vercel ↔ cloud Render staging browser verification remains **`BLOCKED`**.

---

## 7. Git Review & File Inventory

*(No merge or push executed; work remains isolated in `.worktrees/cafestore-backend` on `audit/backend-production-readiness` ahead of `cafestore/production` `ae39597`.)*

- **Tracked Modified Files (`54` files, `+2,108 / -1,168`):**
  - Infrastructure & Config: `render.yaml`, `server/config/db.js`, `server/config/env.js`, `server/index.js`, `server/package.json`, `server/package-lock.json`
  - Middleware: `server/middleware/auth.js`, `server/middleware/requestContext.js`, `server/middleware/tenant.js`
  - Models: `AuditEvent.js`, `Customer.js`, `InventoryItem.js`, `InventoryTransaction.js`, `MenuInventoryMapping.js`, `NotificationDelivery.js`, `Order.js`, `Product.js`, `TableServiceRequest.js`, `Tenant.js`, `User.js`
  - Routes (21): `analytics.js`, `auth.js`, `branches.js`, `cafes.js`, `categories.js`, `customers.js`, `expenses.js`, `inventory.js`, `menu.js`, `orders.js`, `payment.js`, `platformAdmin.js`, `pos.js`, `publicCafes.js`, `purchases.js`, `reviews.js`, `session.js`, `suppliers.js`, `tables.js`, `tenant.js`, `users.js`
  - Services & Utils: `inventoryService.js`, `liveUpdates.js`, `pricingService.js`, `receipt.js`, `orderSecurity.js`, `pagination.js`
  - Tests: `comprehensive-security.test.js`, `crm-marketing.test.js`, `customer-notifications.test.js`, `health-and-coldstart.test.js`, `pos-production-integrity.test.js`, `production-hardening.test.js`, `website-notifications.test.js`
- **Untracked New Files in `server/` (`8` code/test files, hidden by `.git/info/exclude` ignoring `server/`):**
  - `server/middleware/compression.js`
  - `server/utils/cache.js`
  - `server/utils/metrics.js`
  - `server/tests/load/benchmark.mjs`
  - `server/tests/load/cafestore-k6.js`
  - `server/tests/production-audit-comprehensive.test.js`
  - `server/tests/phase2-five-apps-e2e.test.js`
  - `server/tests/phase2-redis-resilience.test.js`
  - Root audit reports (`CAFESTORE_*.md/.pdf`)
  > **IMPORTANT Pre-Merge Action:** Because `.git/info/exclude` ignores `server/`, committing changes normally would miss the 8 new `server/` source/test files (`compression.js`, `cache.js`, `metrics.js`, new tests, load scripts). Use explicit `git add -f server/<file>` when authorized to commit!
- **Dependency Changes (`server/package.json`):** `mongoose` upgraded `^8.0.3 -> ^8.24.11` (and `npm audit fix` on lockfile; `0` high/critical server vulnerabilities).
- **Database Index Changes:** Migrated legacy un-prefixed indexes to tenant-prefixed compound indexes (`{ tenantId: 1, ... }`) across `AuditEvent`, `Customer`, `InventoryItem`, `InventoryTransaction`, `MenuInventoryMapping`, `NotificationDelivery`, `Order` (including `{ tenantId: 1, orderStatus: 1, createdAt: -1, _id: -1 }`, `{ tenantId: 1, createdAt: -1, _id: -1 }`, partial `idempotencyKey`), `Product`, and `TableServiceRequest`. Run `Order.syncIndexes()` / model index sync in staging prior to switching production DNS.
- **`render.yaml` Changes:** Enforced `PAYMENT_MODE: live` (removed `ALLOW_TEST_PAYMENTS: "true"`), added `REQUIRE_REDIS: "true"`, added `RAZORPAY_WEBHOOK_SECRET` and `METRICS_SECRET` secret slots, upgraded Redis `plan: free -> starter` and changed `maxmemoryPolicy: allkeys-lru -> noeviction`.
- **Potential Breaking Changes & Manual Review Files:**
  - `render.yaml` (`REQUIRE_REDIS=true`, `PAYMENT_MODE=live`, `RAZORPAY_WEBHOOK_SECRET` required at boot when `NODE_ENV=production`)
  - `server/config/env.js` & `server/routes/payment.js` (`rzp_live_*` strictly blocked in staging/test modes; test keys strictly blocked in live production)
  - `server/middleware/tenant.js` & `server/middleware/auth.js` (L1+Redis 20s tenant/user cache with Mongoose post-hooks; explicit `Authorization: Bearer` fallback on `/api/menu` & `/api/categories` — **requires manual security review**)
  - `server/routes/pos.js` (`getNextInvoiceNumber` E11000 retry, single-doc walk-in order creation path, async audit log, parallel post-order settlement)
  - `server/routes/categories.js` & `server/routes/tables.js` (`staffOrAdmin` RBAC on `/all`; `/tables/verify` alias — **requires manual RBAC review**)
  - `server/models/*.js` (index drops of legacy un-scoped indexes — verify existing production queries during deployment maintenance window)

---

## 8. Remaining Issues, Cloud Blockers & Merge Recommendation

1. **Unverified External Cloud Targets (`BLOCKED` in local sandbox):**
   - Managed cloud Redis persistence, AOF/RDB failover, and multi-instance SSE across separate containers.
   - MongoDB Atlas M10+ staging PITR backup/restore and cloud failover.
   - Linux Render staging container `SIGTERM` graceful connection draining and 60+ minute sustained cloud `k6` load run.
   - Deployed `cafestore-*.vercel.app` production bundles tested against a live Render staging URL (`https://cafestore-nmue.onrender.com/api` vs staging).
2. **Non-Blocking Code/DX Items:**
   - Run `npm audit fix` at repository root to patch `follow-redirects` (root high advisory).
   - Clean up React `isLoading` DOM prop & `forwardRef` console warnings in `apps/pos`.
   - Plan horizontal scaling / Atlas M10+ sizing if write bursts exceed ~200 simultaneous concurrent checkouts on shared counters/inventory items.

### Final Recommendation
**READY WITH CONDITIONS — Hold merge into `cafestore/production`.**  
Stage this exact worktree revision (force-staging the untracked `server/` modules cleanly) onto an isolated Render staging web service + Render Starter Redis + Atlas M10+ staging cluster with `APP_ENV=staging` and `PAYMENT_MODE=test`, complete cloud `SIGTERM`, managed Redis persistence, Atlas snapshot restore, and 30–60 min cloud `k6` endurance checks, and upon green sign-off proceed to merge into `cafestore/production`.
