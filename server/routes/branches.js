import express from 'express';
import mongoose from 'mongoose';
import Branch from '../models/Branch.js';
import Table from '../models/Table.js';
import Order from '../models/Order.js';
import { protect, ownerOrManager } from '../middleware/auth.js';
import { enforceUsageLimit } from '../services/usageLimitService.js';
import { parsePagination, formatPagination } from '../utils/pagination.js';
import { getVersionedCache, setVersionedCache, bumpCacheVersion } from '../utils/cache.js';
import { runWithTenant } from '../utils/tenantContext.js';

const router = express.Router();

// Helper to ensure tenant has at least a Main Branch strictly scoped to tenantId
export const ensureMainBranch = async (tenantId, tenantName = 'Main') => {
  if (!tenantId) return null;
  const cached = await getVersionedCache('branch', tenantId, 'main', 120);
  if (cached) return cached;

  const mainBranch = await runWithTenant(tenantId, async () => {
    let found = await Branch.findOne({ isMain: true }).lean();
    if (!found) {
      found = await Branch.findOne().lean();
    }
    if (!found) {
      const created = await Branch.create({
        tenantId,
        name: `${tenantName} (Main Branch)`,
        code: 'MAIN-01',
        isMain: true,
        active: true,
      });
      found = created.toObject ? created.toObject() : created;
    }
    return found;
  });

  if (mainBranch) {
    await setVersionedCache('branch', tenantId, 'main', mainBranch, 120);
  }
  return mainBranch;
};

// GET /api/branches - List branches
router.get('/', protect, async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req);
    let [branches, total] = await Promise.all([
      Branch.find({ tenantId: req.tenantId })
        .sort({ isMain: -1, createdAt: 1, _id: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Branch.countDocuments({ tenantId: req.tenantId }),
    ]);

    if (total === 0) {
      const defaultBranch = await ensureMainBranch(req.tenantId, req.tenant?.name || 'Main');
      branches = [defaultBranch.toObject ? defaultBranch.toObject() : defaultBranch];
      total = 1;
    }
    return res.json({
      success: true,
      branches,
      pagination: formatPagination(page, limit, total),
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/branches/:id - Get branch details with metrics
router.get('/:id', protect, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid branch ID.' });
    }

    const branch = await Branch.findById(req.params.id).lean();
    if (!branch) {
      return res.status(404).json({ error: 'Branch not found.' });
    }

    const [tableCount, activeOrders] = await Promise.all([
      Table.countDocuments({ branchId: branch._id }),
      Order.countDocuments({ branchId: branch._id, orderStatus: { $in: ['pending', 'confirmed', 'preparing', 'ready', 'served'] } }),
    ]);

    return res.json({ success: true, branch: { ...branch, tableCount, activeOrders } });
  } catch (error) {
    next(error);
  }
});

// POST /api/branches - Create branch (enforces SaaS plan limits)
router.post('/', protect, ownerOrManager, enforceUsageLimit('branches'), async (req, res, next) => {
  try {
    const { name, code, address, city, state, phone, email, gstin, isMain } = req.body || {};
    if (!name?.trim()) {
      return res.status(400).json({ error: 'Branch name is required.' });
    }

    const currentCount = await Branch.countDocuments();
    const cleanCode = String(code || `BR-${currentCount + 1}`).trim().toUpperCase();
    const existingCode = await Branch.findOne({ code: cleanCode });
    if (existingCode) {
      return res.status(400).json({ error: `Branch code '${cleanCode}' is already in use.` });
    }

    if (isMain) {
      await Branch.updateMany({}, { isMain: false });
    }

    const branch = await Branch.create({
      tenantId: req.tenantId,
      name: name.trim(),
      code: cleanCode,
      address: String(address || '').trim(),
      city: String(city || '').trim(),
      state: String(state || '').trim(),
      phone: String(phone || '').trim(),
      email: String(email || '').trim().toLowerCase(),
      gstin: String(gstin || '').trim().toUpperCase(),
      isMain: Boolean(isMain) || currentCount === 0,
      active: true,
    });

    await bumpCacheVersion('branch', req.tenantId);
    return res.status(201).json({ success: true, branch });
  } catch (error) {
    next(error);
  }
});

// PUT /api/branches/:id - Update branch details
router.put('/:id', protect, ownerOrManager, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid branch ID.' });
    }

    const branch = await Branch.findById(req.params.id);
    if (!branch) {
      return res.status(404).json({ error: 'Branch not found.' });
    }

    const { name, code, address, city, state, phone, email, gstin, isMain, active } = req.body || {};

    if (name?.trim()) branch.name = name.trim();
    if (code?.trim()) {
      const cleanCode = code.trim().toUpperCase();
      if (cleanCode !== branch.code) {
        const existing = await Branch.findOne({ code: cleanCode, _id: { $ne: branch._id } });
        if (existing) return res.status(400).json({ error: `Branch code '${cleanCode}' already exists.` });
        branch.code = cleanCode;
      }
    }
    if (address !== undefined) branch.address = String(address).trim();
    if (city !== undefined) branch.city = String(city).trim();
    if (state !== undefined) branch.state = String(state).trim();
    if (phone !== undefined) branch.phone = String(phone).trim();
    if (email !== undefined) branch.email = String(email).trim().toLowerCase();
    if (gstin !== undefined) branch.gstin = String(gstin).trim().toUpperCase();
    if (active !== undefined) branch.active = Boolean(active);

    if (isMain && !branch.isMain) {
      await Branch.updateMany({ _id: { $ne: branch._id } }, { isMain: false });
      branch.isMain = true;
    }

    await branch.save();
    await bumpCacheVersion('branch', req.tenantId);
    return res.json({ success: true, branch });
  } catch (error) {
    next(error);
  }
});

// PATCH /api/branches/:id/toggle-status - Activate/Deactivate
router.patch('/:id/toggle-status', protect, ownerOrManager, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid branch ID.' });
    const branch = await Branch.findById(req.params.id);
    if (!branch) return res.status(404).json({ error: 'Branch not found.' });

    if (branch.isMain && branch.active) {
      return res.status(400).json({ error: 'Cannot deactivate the main branch of a café.' });
    }

    branch.active = !branch.active;
    await branch.save();
    return res.json({ success: true, branch, message: `Branch is now ${branch.active ? 'active' : 'inactive'}.` });
  } catch (error) {
    next(error);
  }
});

// PATCH /api/branches/:id/set-main - Set as Main Branch
router.patch('/:id/set-main', protect, ownerOrManager, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid branch ID.' });
    const branch = await Branch.findById(req.params.id);
    if (!branch) return res.status(404).json({ error: 'Branch not found.' });

    await Branch.updateMany({ _id: { $ne: branch._id } }, { isMain: false });
    branch.isMain = true;
    branch.active = true;
    await branch.save();

    await bumpCacheVersion('branch', req.tenantId);
    return res.json({ success: true, branch, message: `${branch.name} is now the primary branch.` });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/branches/:id - Delete branch (Safe deletion verification)
router.delete('/:id', protect, ownerOrManager, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid branch ID.' });
    }

    const branch = await Branch.findById(req.params.id);
    if (!branch) {
      return res.status(404).json({ error: 'Branch not found.' });
    }

    const totalBranches = await Branch.countDocuments();
    if (totalBranches <= 1) {
      return res.status(400).json({ error: 'Cannot delete the only branch of a café.' });
    }

    if (branch.isMain) {
      return res.status(400).json({ error: 'Cannot delete the main branch. Reassign main branch status first.' });
    }

    // Safe deletion: verify no assigned tables
    const tableCount = await Table.countDocuments({ branchId: branch._id });
    if (tableCount > 0) {
      return res.status(400).json({
        error: `Cannot delete branch because it has ${tableCount} assigned table(s). Reassign or delete tables first.`,
      });
    }

    // Safe deletion: verify no active orders
    const activeOrders = await Order.countDocuments({
      branchId: branch._id,
      orderStatus: { $in: ['pending', 'confirmed', 'preparing', 'ready', 'served'] },
    });
    if (activeOrders > 0) {
      return res.status(400).json({
        error: `Cannot delete branch with ${activeOrders} in-flight order(s). Settle or cancel active orders first.`,
      });
    }

    await Branch.deleteOne({ _id: branch._id });
    return res.json({ success: true, message: 'Branch removed successfully.' });
  } catch (error) {
    next(error);
  }
});

export default router;

