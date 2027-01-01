/**
 * IndexedDB Client Storage for InfiniGrow POS
 * Supports zero-downtime offline counter ordering and automatic background sync.
 */

const DB_NAME = 'infinigrow_pos_db';
const DB_VERSION = 1;
const STORE_OFFLINE_ORDERS = 'offline_orders';
const STORE_CATALOG = 'cached_catalog';

const openDb = () => {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      return reject(new Error('IndexedDB is not supported in this environment.'));
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_OFFLINE_ORDERS)) {
        db.createObjectStore(STORE_OFFLINE_ORDERS, { keyPath: 'syncId' });
      }
      if (!db.objectStoreNames.contains(STORE_CATALOG)) {
        db.createObjectStore(STORE_CATALOG, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

export const saveOfflineOrder = async (order, tenantId = '') => {
  const db = await openDb();
  const resolvedTenantId = String(tenantId || order?.tenantId || 'default');
  const syncId = order.syncId || `offline_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  const record = {
    ...order,
    tenantId: resolvedTenantId,
    syncId,
    timestamp: Date.now(),
    status: 'pending_sync',
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_OFFLINE_ORDERS, 'readwrite');
    const store = tx.objectStore(STORE_OFFLINE_ORDERS);
    const req = store.put(record);
    req.onsuccess = () => resolve(record);
    req.onerror = () => reject(req.error);
  });
};

export const getPendingOfflineOrders = async (tenantId = '') => {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_OFFLINE_ORDERS, 'readonly');
    const store = tx.objectStore(STORE_OFFLINE_ORDERS);
    const req = store.getAll();
    req.onsuccess = () => {
      const all = req.result || [];
      if (!tenantId) return resolve([]);
      resolve(all.filter((entry) => String(entry.tenantId || '') === String(tenantId)));
    };
    req.onerror = () => reject(req.error);
  });
};

export const removeOfflineOrder = async (syncId) => {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_OFFLINE_ORDERS, 'readwrite');
    const store = tx.objectStore(STORE_OFFLINE_ORDERS);
    const req = store.delete(syncId);
    req.onsuccess = () => resolve(true);
    req.onerror = () => reject(req.error);
  });
};

export const updateOfflineOrderStatus = async (syncId, updates = {}) => {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_OFFLINE_ORDERS, 'readwrite');
    const store = tx.objectStore(STORE_OFFLINE_ORDERS);
    const getReq = store.get(syncId);
    getReq.onsuccess = () => {
      const record = getReq.result;
      if (!record) return resolve(null);
      const updated = { ...record, ...updates, updatedAt: Date.now() };
      const putReq = store.put(updated);
      putReq.onsuccess = () => resolve(updated);
      putReq.onerror = () => reject(putReq.error);
    };
    getReq.onerror = () => reject(getReq.error);
  });
};

export const cacheCatalog = async (categories = [], products = [], tenantId = '') => {
  if (!tenantId) return false;
  const db = await openDb();
  const prefix = String(tenantId);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CATALOG, 'readwrite');
    const store = tx.objectStore(STORE_CATALOG);
    store.put({ key: `${prefix}:categories`, data: categories, cachedAt: Date.now() });
    store.put({ key: `${prefix}:products`, data: products, cachedAt: Date.now() });
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
};

export const getCachedCatalog = async (tenantId = '') => {
  if (!tenantId) return { products: [], categories: [], cachedAt: null };
  const db = await openDb();
  const prefix = String(tenantId);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CATALOG, 'readonly');
    const store = tx.objectStore(STORE_CATALOG);
    const pReq = store.get(`${prefix}:products`);
    const cReq = store.get(`${prefix}:categories`);

    tx.oncomplete = () => {
      resolve({
        products: pReq.result?.data || [],
        categories: cReq.result?.data || [],
        cachedAt: pReq.result?.cachedAt || null,
      });
    };
    tx.onerror = () => reject(tx.error);
  });
};
