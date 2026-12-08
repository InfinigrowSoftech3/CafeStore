import express from 'express';
import crypto from 'crypto';
import mongoose from 'mongoose';
import Product from '../models/Product.js';
import { adminOnly, kitchenStaff, ownerOrManager, protect } from '../middleware/auth.js';
import { checkMenuItemLimit } from '../middleware/planLimits.js';
import { escapeRegex } from '../utils/orderSecurity.js';
import { checkAvailability } from '../services/inventoryService.js';
import { openLiveStream, publishLiveUpdate, tenantChannel } from '../services/liveUpdates.js';
import { isProductScheduledAvailable } from '../utils/productAvailability.js';
import { writeAuditLog } from '../services/auditLog.js';
import { invalidateMenuCaches, serveVersionedJson } from '../utils/cache.js';
import { parsePagination, formatPagination } from '../utils/pagination.js';

const router = express.Router();

router.get('/events', (req, res) => {
  if (!req.tenantId) return res.status(404).json({ error: 'Café not found.', code: 'TENANT_NOT_FOUND' });
  return openLiveStream(req, res, tenantChannel(req.tenantId, 'menu'));
});

export const clearMenuCache = async (tenantId) => {
  try {
    await invalidateMenuCaches(tenantId);
  } catch (err) {
    console.warn('[Menu Cache] Invalidation error:', err.message);
  }
};

// GET /api/menu — public
router.get('/', async (req, res) => {
  try {
    res.set({
      'Cache-Control': 'no-store, no-cache, must-revalidate, private',
      'Pragma': 'no-cache',
      'Expires': '0',
      'Vary': 'X-Tenant-Slug, X-Tenant-Id, X-Table-Token, Origin',
    });
    const { category, search, sort, popular, veg, vegOnly } = req.query;
    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20, maxLimit: 100 });

    if (search && String(search).length > 100) {
      return res.status(400).json({ error: 'Search query is too long.' });
    }

    const menuScope = req.tenantId || req.tenant?._id || 'global';
    const queryHash = (!category && !search && !sort && !popular && !veg && !vegOnly)
      ? `d:${page}:${limit}`
      : crypto.createHash('sha256').update(JSON.stringify({ category, search, sort, popular, veg: veg || vegOnly, page, limit })).digest('hex').slice(0, 16);

    return serveVersionedJson(req, res, {
      namespace: 'menu',
      scope: menuScope,
      subKey: queryHash,
      ttlSeconds: 20,
      loader: async () => {
        const query = {};
        if (category && category !== 'all') query.category = category;
        if (popular === 'true') query.popular = true;
        if (veg === 'true' || vegOnly === 'true') query.isVeg = true;
        if (search) {
          const escapedSearch = escapeRegex(search);
          query.$or = [
            { name: { $regex: escapedSearch, $options: 'i' } },
            { description: { $regex: escapedSearch, $options: 'i' } },
          ];
        }

        let sortObj = { createdAt: -1, _id: -1 };
        if (sort === 'price_asc') sortObj = { price: 1, _id: 1 };
        if (sort === 'price_desc') sortObj = { price: -1, _id: -1 };
        if (sort === 'popular') sortObj = { popular: -1, rating: -1, _id: -1 };

        const [products, total] = await Promise.all([
          Product.find(query)
            .populate('category', 'name icon')
            .sort(sortObj)
            .skip(skip)
            .limit(limit)
            .lean(),
          Product.countDocuments(query),
        ]);

        let availability = {};
        try {
          const productIds = products.map(p => p._id);
          availability = await checkAvailability(productIds);
        } catch (err) {
          console.error('[Inventory] Availability check failed:', err.message);
        }

        const productsWithAvailability = products.map(p => {
          const maxQty = availability[String(p._id)];
          return {
            ...p,
            scheduledAvailable: isProductScheduledAvailable(p),
            maxOrderableQty: maxQty === Infinity ? null : (maxQty ?? null),
            inventoryAvailable: maxQty === undefined || maxQty === Infinity || maxQty > 0,
          };
        });

        return {
          products: productsWithAvailability,
          pagination: formatPagination({ page, limit, total }),
        };
      },
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


// GET /api/menu/:id
router.get('/:id', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid item ID.' });
    }
    const product = await Product.findById(req.params.id).populate('category', 'name icon');
    if (!product) return res.status(404).json({ error: 'Item not found.' });
    res.json({ product });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/menu — admin/staff
// SECURITY: Mass assignment protection - explicit field allowlist
router.post('/', protect, ownerOrManager, checkMenuItemLimit, async (req, res) => {
  try {
    const allowedFields = ['name', 'description', 'price', 'image', 'category', 'available', 'availableFrom', 'availableUntil', 'popular', 'variants', 'addons', 'prepTime'];
    const update = {};
    for (const field of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        update[field] = req.body[field];
      }
    }

    const product = await Product.create(update);
    await product.populate('category', 'name icon');
    await writeAuditLog({ actor: req.user, action: 'menu.product_created', targetType: 'Product', targetId: product._id, details: { name: product.name, price: product.price } });
    await clearMenuCache(req.tenantId || req.tenant?._id);
    publishLiveUpdate(tenantChannel(req.tenantId, 'menu'), 'availability', { productId: String(product._id), available: product.available });
    res.status(201).json({ product });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// PUT /api/menu/:id — admin/staff
// SECURITY: Mass assignment protection - explicit field allowlist
router.put('/:id', protect, ownerOrManager, async (req, res) => {
  try {
    const allowedFields = ['name', 'description', 'price', 'image', 'category', 'available', 'availableFrom', 'availableUntil', 'popular', 'variants', 'addons', 'prepTime'];
    const update = {};
    for (const field of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        update[field] = req.body[field];
      }
    }

    const before = await Product.findById(req.params.id).lean();
    if (!before) return res.status(404).json({ error: 'Item not found.' });
    const startsAt = Object.prototype.hasOwnProperty.call(update, 'availableFrom') ? update.availableFrom : before.availableFrom;
    const endsAt = Object.prototype.hasOwnProperty.call(update, 'availableUntil') ? update.availableUntil : before.availableUntil;
    if (startsAt && Number.isNaN(new Date(startsAt).getTime())) return res.status(400).json({ error: 'Availability start time is invalid.' });
    if (endsAt && Number.isNaN(new Date(endsAt).getTime())) return res.status(400).json({ error: 'Availability end time is invalid.' });
    if (startsAt && endsAt && new Date(startsAt) >= new Date(endsAt)) return res.status(400).json({ error: 'Availability must end after it starts.' });
    const product = await Product.findByIdAndUpdate(req.params.id, update, {
      new: true, runValidators: true
    }).populate('category', 'name icon');
    if (!product) return res.status(404).json({ error: 'Item not found.' });
    if (['price', 'variants', 'addons'].some((field) => Object.prototype.hasOwnProperty.call(update, field))) {
      const beforePrice = { price: before.price, variants: before.variants || [], addons: before.addons || [] };
      const afterPrice = { price: product.price, variants: product.variants || [], addons: product.addons || [] };
      if (JSON.stringify(beforePrice) !== JSON.stringify(afterPrice)) {
        await writeAuditLog({ actor: req.user, action: 'menu.price_changed', targetType: 'Product', targetId: product._id, details: { before: beforePrice, after: afterPrice } });
      }
    }
    await clearMenuCache(req.tenantId || req.tenant?._id);
    if (Object.prototype.hasOwnProperty.call(update, 'available')) {
      publishLiveUpdate(tenantChannel(req.tenantId, 'menu'), 'availability', { productId: String(product._id), available: product.available });
    }
    res.json({ product });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// PATCH /api/menu/:id/availability — kitchen staff, manager, or owner can toggle availability in real time
router.patch('/:id/availability', protect, kitchenStaff, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid menu item ID.' });
    }

    const { available, availableFrom, availableUntil, reason } = req.body || {};
    if (typeof available !== 'boolean') {
      return res.status(400).json({ error: 'available must be a boolean.' });
    }

    if (availableFrom && Number.isNaN(new Date(availableFrom).getTime())) {
      return res.status(400).json({ error: 'Availability start time is invalid.' });
    }
    if (availableUntil && Number.isNaN(new Date(availableUntil).getTime())) {
      return res.status(400).json({ error: 'Availability end time is invalid.' });
    }
    if (availableFrom && availableUntil && new Date(availableFrom) >= new Date(availableUntil)) {
      return res.status(400).json({ error: 'Availability must end after it starts.' });
    }

    const update = {
      available,
      availableFrom: availableFrom === undefined ? null : availableFrom,
      availableUntil: availableUntil === undefined ? null : availableUntil,
    };

    const product = await Product.findByIdAndUpdate(
      req.params.id,
      { $set: update },
      { new: true, runValidators: true }
    ).populate('category', 'name icon');

    if (!product) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    await writeAuditLog({
      actor: req.user,
      action: 'menu.availability_changed',
      targetType: 'Product',
      targetId: product._id,
      details: {
        name: product.name,
        available: product.available,
        availableFrom: product.availableFrom,
        availableUntil: product.availableUntil,
        reason: String(reason || '').slice(0, 120),
      },
    });

    await clearMenuCache(req.tenantId || req.tenant?._id);
    publishLiveUpdate(tenantChannel(req.tenantId, 'menu'), 'availability', {
      productId: String(product._id),
      available: product.available,
      availableFrom: product.availableFrom,
      availableUntil: product.availableUntil,
    });

    return res.json({ product });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

// DELETE /api/menu/:id — admin
router.delete('/:id', protect, ownerOrManager, async (req, res) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) return res.status(404).json({ error: 'Item not found.' });
    await writeAuditLog({ actor: req.user, action: 'menu.product_deleted', targetType: 'Product', targetId: product._id, details: { name: product.name } });
    await clearMenuCache(req.tenantId || req.tenant?._id);
    publishLiveUpdate(tenantChannel(req.tenantId, 'menu'), 'removed', { productId: String(product._id) });
    res.json({ message: 'Item deleted.' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
