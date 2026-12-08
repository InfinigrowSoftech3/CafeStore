import express from 'express';
import mongoose from 'mongoose';
import Role from '../models/Role.js';
import User from '../models/User.js';
import { authorizeRoles, getEffectivePermissions, protect } from '../middleware/auth.js';
import {
  ALL_PERMISSION_KEYS,
  PERMISSION_CATALOG,
  PREDEFINED_ROLES,
  SENSITIVE_PERMISSION_KEYS,
  TERMINAL_LABELS,
  VALID_TERMINALS,
  sanitizePermissions,
  sanitizeTerminals,
} from '../config/rbac.js';
import { writeAuditLog } from '../services/auditLog.js';

const router = express.Router();
const ownerOnly = [protect, authorizeRoles('owner')];

export const ensureTenantRoles = async (tenantId) => {
  const existing = await Role.find({ tenantId }).lean();
  const existingKeys = new Set(existing.map((r) => r.key));
  const missing = PREDEFINED_ROLES.filter((preset) => !existingKeys.has(preset.key));
  if (missing.length > 0) {
    await Role.insertMany(
      missing.map((preset) => ({
        tenantId,
        key: preset.key,
        name: preset.name,
        description: preset.description,
        permissions: preset.permissions,
        terminals: preset.terminals,
        isSystem: true,
        isEditable: preset.isEditable,
      })),
      { ordered: false }
    ).catch(() => {});
  }
  return Role.find({ tenantId }).sort({ isSystem: -1, createdAt: 1 }).lean();
};

// GET /api/permissions — Canonical permission & terminal catalog
router.get('/permissions', protect, async (req, res) => {
  return res.json({
    success: true,
    permissions: PERMISSION_CATALOG,
    sensitiveKeys: SENSITIVE_PERMISSION_KEYS,
    terminals: VALID_TERMINALS.map((key) => ({ key, label: TERMINAL_LABELS[key] || key })),
  });
});

// GET /api/roles — List roles for active café
router.get('/roles', protect, async (req, res, next) => {
  try {
    const roles = await ensureTenantRoles(req.tenantId);
    return res.json({ success: true, roles });
  } catch (error) {
    return next(error);
  }
});

// POST /api/roles — Create custom role (Owner only)
router.post('/roles', ...ownerOnly, async (req, res, next) => {
  try {
    const { name, key, description, permissions, terminals } = req.body || {};
    const cleanName = String(name || '').trim().slice(0, 60);
    if (!cleanName) {
      return res.status(400).json({ error: 'Role name is required.' });
    }
    const rawKey = String(key || cleanName)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    if (!rawKey || rawKey.length < 2) {
      return res.status(400).json({ error: 'A valid role key is required.' });
    }

    await ensureTenantRoles(req.tenantId);
    const duplicate = await Role.findOne({ key: rawKey }).lean();
    if (duplicate) {
      return res.status(409).json({ error: `Role '${rawKey}' already exists.` });
    }

    const cleanPerms = sanitizePermissions(permissions);
    const cleanTerms = sanitizeTerminals(terminals);

    const role = await Role.create({
      tenantId: req.tenantId,
      key: rawKey,
      name: cleanName,
      description: String(description || '').trim().slice(0, 300),
      permissions: cleanPerms,
      terminals: cleanTerms.length > 0 ? cleanTerms : ['staff'],
      isSystem: false,
      isEditable: true,
      createdBy: req.user._id,
      updatedBy: req.user._id,
    });

    await writeAuditLog({
      actor: req.user,
      action: 'role.created',
      targetType: 'Role',
      targetId: role._id,
      details: { key: role.key, name: role.name },
      newValue: { permissions: role.permissions, terminals: role.terminals },
      req,
    });

    return res.status(201).json({ success: true, role });
  } catch (error) {
    return next(error);
  }
});

// PUT /api/roles/:id — Update role permissions & terminals (Owner only)
router.put('/roles/:id', ...ownerOnly, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid role ID.' });
    }

    const role = await Role.findById(req.params.id);
    if (!role) return res.status(404).json({ error: 'Role not found.' });

    if (role.key === 'owner') {
      return res.status(403).json({ error: 'Owner role permissions cannot be restricted.' });
    }

    const previousValue = {
      name: role.name,
      description: role.description,
      permissions: [...(role.permissions || [])],
      terminals: [...(role.terminals || [])],
    };

    const { name, description, permissions, terminals, syncUsers = true } = req.body || {};
    if (name && !role.isSystem) {
      role.name = String(name).trim().slice(0, 60) || role.name;
    }
    if (typeof description === 'string') {
      role.description = description.trim().slice(0, 300);
    }
    if (Array.isArray(permissions)) {
      const callerPerms = new Set(getEffectivePermissions(req.user));
      const requestedPerms = sanitizePermissions(permissions);
      // Guard against privilege escalation beyond caller's permissions
      const disallowed = requestedPerms.filter((p) => !callerPerms.has(p));
      if (disallowed.length > 0) {
        return res.status(403).json({ error: 'Cannot grant permissions you do not hold.' });
      }
      role.permissions = requestedPerms;
    }
    if (Array.isArray(terminals)) {
      role.terminals = sanitizeTerminals(terminals);
    }
    role.updatedBy = req.user._id;
    await role.save();

    if (syncUsers) {
      const userFilter = role.isSystem
        ? { role: role.key, customPermissions: { $ne: true }, deletedAt: null }
        : { customRoleKey: role.key, customPermissions: { $ne: true }, deletedAt: null };
      await User.updateMany(userFilter, {
        $set: {
          permissions: role.permissions,
          terminals: role.terminals,
          updatedBy: req.user._id,
        },
        $inc: { tokenVersion: 1 },
      });
    }

    await writeAuditLog({
      actor: req.user,
      action: 'role.permissions_updated',
      targetType: 'Role',
      targetId: role._id,
      details: { key: role.key, name: role.name },
      previousValue,
      newValue: {
        name: role.name,
        description: role.description,
        permissions: role.permissions,
        terminals: role.terminals,
      },
      req,
    });

    return res.json({ success: true, role });
  } catch (error) {
    return next(error);
  }
});

// DELETE /api/roles/:id — Delete custom role (Owner only)
router.delete('/roles/:id', ...ownerOnly, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid role ID.' });
    }

    const role = await Role.findById(req.params.id);
    if (!role) return res.status(404).json({ error: 'Role not found.' });
    if (role.isSystem) {
      return res.status(400).json({ error: 'System predefined roles cannot be deleted.' });
    }

    const assignedCount = await User.countDocuments({
      customRoleKey: role.key,
      deletedAt: null,
    });
    if (assignedCount > 0) {
      return res.status(409).json({
        error: `Cannot delete role while ${assignedCount} active employee(s) are assigned to it.`,
      });
    }

    await Role.deleteOne({ _id: role._id });

    await writeAuditLog({
      actor: req.user,
      action: 'role.deleted',
      targetType: 'Role',
      targetId: role._id,
      details: { key: role.key, name: role.name },
      previousValue: { permissions: role.permissions, terminals: role.terminals },
      req,
    });

    return res.json({ success: true });
  } catch (error) {
    return next(error);
  }
});

export { ALL_PERMISSION_KEYS };
export default router;
