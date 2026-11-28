import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const BASE_URL = __ENV.BASE_URL || 'http://127.0.0.1:5098';
const TENANT_SLUG = __ENV.TENANT_SLUG || 'bench-cafe-1';
const AUTH_TOKEN = __ENV.AUTH_TOKEN || '';
const PRODUCT_ID = __ENV.PRODUCT_ID || '';
const TABLE_TOKEN = __ENV.TABLE_TOKEN || '';
const PROFILE = __ENV.K6_PROFILE || 'local_profile'; // 'staging_full' | 'local_verify' | 'local_profile'

const errorRate = new Rate('app_errors');

// Per-endpoint latency trends for exact bottleneck profiling
const epMenu = new Trend('ep_get_menu', true);
const epPublicMenu = new Trend('ep_get_public_menu', true);
const epInventoryAvail = new Trend('ep_get_inventory_availability', true);
const epOrdersList = new Trend('ep_get_orders', true);
const epAnalyticsSummary = new Trend('ep_get_analytics_summary', true);
const epOrderCreate = new Trend('ep_post_orders', true);
const epPosOrder = new Trend('ep_post_pos_orders', true);
const epPaymentCreate = new Trend('ep_post_payment_create', true);

const scenariosFull = {
  normal_50: { executor: 'constant-vus', vus: 50, duration: '10m', startTime: '0s' },
  medium_100: { executor: 'constant-vus', vus: 100, duration: '10m', startTime: '10m' },
  heavy_250: { executor: 'constant-vus', vus: 250, duration: '10m', startTime: '20m' },
  stress_ramp_500: {
    executor: 'ramping-vus',
    startVUs: 0,
    startTime: '30m',
    stages: [
      { duration: '2m', target: 150 },
      { duration: '2m', target: 350 },
      { duration: '3m', target: 500 },
      { duration: '2m', target: 0 },
    ],
  },
  endurance_100_30m: { executor: 'constant-vus', vus: 100, duration: '30m', startTime: '39m' },
  spike_and_recovery: {
    executor: 'ramping-vus',
    startVUs: 20,
    startTime: '69m',
    stages: [
      { duration: '30s', target: 350 },
      { duration: '2m', target: 350 },
      { duration: '30s', target: 50 },
      { duration: '3m', target: 50 },
    ],
  },
};

const scenariosLocalVerify = {
  normal_50: { executor: 'constant-vus', vus: 50, duration: '12s', startTime: '0s', gracefulStop: '2s' },
  medium_100: { executor: 'constant-vus', vus: 100, duration: '12s', startTime: '15s', gracefulStop: '2s' },
  heavy_250: { executor: 'constant-vus', vus: 250, duration: '12s', startTime: '30s', gracefulStop: '2s' },
  stress_ramp_500: {
    executor: 'ramping-vus',
    startVUs: 50,
    startTime: '45s',
    gracefulRampDown: '2s',
    gracefulStop: '2s',
    stages: [
      { duration: '5s', target: 250 },
      { duration: '7s', target: 500 },
      { duration: '3s', target: 50 },
    ],
  },
  endurance_100: { executor: 'constant-vus', vus: 100, duration: '20s', startTime: '63s', gracefulStop: '2s' },
  spike_recovery: {
    executor: 'ramping-vus',
    startVUs: 25,
    startTime: '86s',
    gracefulRampDown: '2s',
    gracefulStop: '2s',
    stages: [
      { duration: '3s', target: 300 },
      { duration: '6s', target: 300 },
      { duration: '3s', target: 30 },
      { duration: '6s', target: 30 },
    ],
  },
};

const scenariosProfile = {
  steady_50: { executor: 'constant-vus', vus: 50, duration: '12s', startTime: '0s', gracefulStop: '2s' },
  steady_100: { executor: 'constant-vus', vus: 100, duration: '12s', startTime: '14s', gracefulStop: '2s' },
  burst_250: { executor: 'constant-vus', vus: 250, duration: '12s', startTime: '28s', gracefulStop: '2s' },
};

export const options = {
  scenarios:
    PROFILE === 'staging_full'
      ? scenariosFull
      : PROFILE === 'local_verify'
        ? scenariosLocalVerify
        : scenariosProfile,
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max', 'count'],
  thresholds: {
    http_req_failed: ['rate<0.05'],
  },
};

export default function () {
  const pubHeaders = { 'X-Tenant-Slug': TENANT_SLUG, 'Accept-Encoding': 'gzip' };
  const authHeaders = { Authorization: `Bearer ${AUTH_TOKEN}`, 'Content-Type': 'application/json', 'Accept-Encoding': 'gzip' };

  const roll = Math.random();
  let res;

  if (roll < 0.24) {
    res = http.get(`${BASE_URL}/api/menu`, { headers: pubHeaders, tags: { name: 'GET /api/menu' } });
    epMenu.add(res.timings.duration);
  } else if (roll < 0.40) {
    res = http.get(`${BASE_URL}/api/public/cafes/${TENANT_SLUG}/menu`, { headers: { 'Accept-Encoding': 'gzip' }, tags: { name: 'GET /api/public/menu' } });
    epPublicMenu.add(res.timings.duration);
  } else if (roll < 0.54) {
    res = http.get(`${BASE_URL}/api/inventory/availability`, { headers: pubHeaders, tags: { name: 'GET /api/inventory/availability' } });
    epInventoryAvail.add(res.timings.duration);
  } else if (roll < 0.70) {
    res = http.get(`${BASE_URL}/api/orders?page=1&limit=20`, { headers: authHeaders, tags: { name: 'GET /api/orders' } });
    epOrdersList.add(res.timings.duration);
  } else if (roll < 0.80) {
    res = http.get(`${BASE_URL}/api/analytics/summary`, { headers: authHeaders, tags: { name: 'GET /api/analytics/summary' } });
    epAnalyticsSummary.add(res.timings.duration);
  } else if (roll < 0.89 && PRODUCT_ID && TABLE_TOKEN) {
    const idemp = `k6-${__VU}-${__ITER}-${Date.now()}`;
    res = http.post(
      `${BASE_URL}/api/orders`,
      JSON.stringify({
        tableNumber: 1,
        tableToken: TABLE_TOKEN,
        idempotencyKey: idemp,
        customer: { name: `K6 Guest ${__VU}`, phone: `98${String(10000000 + ((__VU * 97 + __ITER) % 89999999))}` },
        items: [{ productId: PRODUCT_ID, quantity: 1 }],
        paymentMethod: 'cash',
      }),
      { headers: { ...pubHeaders, 'Content-Type': 'application/json' }, tags: { name: 'POST /api/orders' } }
    );
    epOrderCreate.add(res.timings.duration);
  } else if (roll < 0.94 && PRODUCT_ID && TABLE_TOKEN) {
    const idemp = `k6pay-${__VU}-${__ITER}-${Date.now()}`;
    const ordRes = http.post(
      `${BASE_URL}/api/orders`,
      JSON.stringify({
        tableNumber: 1,
        tableToken: TABLE_TOKEN,
        idempotencyKey: idemp,
        customer: { name: `K6 Pay ${__VU}`, phone: `97${String(10000000 + ((__VU * 83 + __ITER) % 89999999))}` },
        items: [{ productId: PRODUCT_ID, quantity: 1 }],
        paymentMethod: 'razorpay',
      }),
      { headers: { ...pubHeaders, 'Content-Type': 'application/json' }, tags: { name: 'POST /api/orders' } }
    );
    epOrderCreate.add(ordRes.timings.duration);
    if (ordRes.status === 201) {
      const parsed = ordRes.json();
      res = http.post(
        `${BASE_URL}/api/payment/create-order`,
        JSON.stringify({ orderId: parsed.order._id, accessToken: parsed.accessToken }),
        { headers: { ...pubHeaders, 'Content-Type': 'application/json' }, tags: { name: 'POST /api/payment/create-order' } }
      );
      epPaymentCreate.add(res.timings.duration);
    } else {
      res = ordRes;
    }
  } else if (PRODUCT_ID) {
    res = http.post(
      `${BASE_URL}/api/pos/orders`,
      JSON.stringify({
        orderType: 'counter',
        paymentMethod: 'cash',
        items: [{ productId: PRODUCT_ID, quantity: 1 }],
      }),
      { headers: authHeaders, tags: { name: 'POST /api/pos/orders' } }
    );
    epPosOrder.add(res.timings.duration);
  } else {
    res = http.get(`${BASE_URL}/api/cafes`, { headers: { 'Accept-Encoding': 'gzip' }, tags: { name: 'GET /api/cafes' } });
  }

  const ok = check(res, { 'status 200 or 201': (r) => r.status === 200 || r.status === 201 });
  errorRate.add(!ok);
  sleep(0.05);
}
