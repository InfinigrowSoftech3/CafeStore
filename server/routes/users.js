import express from 'express';
import crypto from 'crypto';
import mongoose from 'mongoose';
import User from '../models/User.js';
import { syncCafeMemberForUser } from '../models/CafeMember.js';
import Branch from '../models/Branch.js';
import Order from '../models/Order.js';
import Role from '../models/Role.js';
import Tenant from '../models/Tenant.js';
import AuditEvent from '../models/AuditEvent.js';
import {
  authorizeRoles,
  authorizeRolesOrPermissions,
  effectiveRole,
  getEffectivePermissions,
  protect,
} from '../middleware/auth.js';
import { checkStaffUserLimit } from '../middleware/planLimits.js';
import { writeAuditLog } from '../services/auditLog.js';
import { parsePagination, formatPagination } from '../utils/pagination.js';
import { escapeRegex } from '../utils/orderSecurity.js';
import {
  ALL_PERMISSION_KEYS,
  VALID_STAFF_ROLES,
  getRolePreset,
  sanitizePermissions,
  sanitizeTerminals,
} from '../config/rbac.js';
import { ensureTenantRoles } from './roles.js';
import {
  isEmailConfigured,
  sendStaffInvitationEmail,
  sendStaffPasswordResetEmail,
} from '../services/emailService.js';

const router = express.Router();

const ownerOnly = [protect, authorizeRoles('owner')];
const staffReader = [protect, authorizeRolesOrPermissions(['owner'], ['staff.view'])];
const staffCreator = [protect, authorizeRolesOrPermissions(['owner'], ['staff.create'])];
const staffUpdater = [protect, authorizeRolesOrPermissions(['owner'], ['staff.update'])];
const staffRoleManager = [protect, authorizeRolesOrPermissions(['owner'], ['staff.manage_roles'])];

const STAFF_ROLES_QUERY = [
  'owner',
  'admin',
  'manager',
  'cashier',
  'kitchen',
  'waiter',
  'inventory_manager',
  'accountant',
  'receptionist',
  'staff',
];

const STAFF_SELECT_FIELDS =
  'name email employeeId phone avatarUrl role customRoleKey branchId accessibleBranches terminals permissions customPermissions status active mustChangePassword joiningDate lastLoginAt lastActiveAt loginCount invitedAt invitedBy createdBy updatedBy createdAt updatedAt';

const generateTempPasswordString = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$';
  const bytes = crypto.randomBytes(12);
  let out = '';
  for (let i = 0; i < 12; i += 1) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
};

const formatStaffUser = (user) => {
  if (!user) return null;
  const obj = typeof user.toObject === 'function' ? user.toObject() : user;
  const preset = getRolePreset(obj.customRoleKey || obj.role);
  return {
    _id: obj._id,
    id: obj._id,
    name: obj.name,
    email: obj.email,
    employeeId: obj.employeeId || '',
    phone: obj.phone || '',
    avatarUrl: obj.avatarUrl || '',
    role: obj.role,
    customRoleKey: obj.customRoleKey || '',
    branchId: obj.branchId || null,
    accessibleBranches: Array.isArray(obj.accessibleBranches) ? obj.accessibleBranches : [],
    terminals:
      Array.isArray(obj.terminals) && obj.terminals.length > 0
        ? obj.terminals
        : preset.terminals,
    permissions: getEffectivePermissions(obj),
    customPermissions: Boolean(obj.customPermissions),
    status: obj.status || (obj.active === false ? 'inactive' : 'active'),
    active: obj.active !== false,
    mustChangePassword: Boolean(obj.mustChangePassword),
    joiningDate: obj.joiningDate || obj.createdAt,
    lastLoginAt: obj.lastLoginAt || null,
    lastActiveAt: obj.lastActiveAt || null,
    loginCount: obj.loginCount || 0,
    invitedAt: obj.invitedAt || null,
    invitedBy: obj.invitedBy || null,
    createdBy: obj.createdBy || null,
    updatedBy: obj.updatedBy || null,
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt,
  };
};

const assertTenantScopeMatches = (req, res) => {
  const suppliedCafeId = req.body?.cafeId || req.query?.cafeId;
  if (suppliedCafeId && String(suppliedCafeId) !== String(req.tenantId)) {
    res.status(403).json({ error: 'Cross-café staff access is forbidden.', code: 'FORBIDDEN' });
    return false;
  }
  return true;
};

const resolveRoleDefinition = async (tenantId, requestedRole, requestedCustomRoleKey = '') => {
  const rawKey = String(requestedCustomRoleKey || requestedRole || '').trim().toLowerCase();
  if (!rawKey) return null;

  await ensureTenantRoles(tenantId);
  const roleDoc = await Role.findOne({ key: rawKey }).lean();
  if (roleDoc) {
    const isBuiltIn = VALID_STAFF_ROLES.includes(roleDoc.key);
    return {
      role: isBuiltIn ? roleDoc.key : 'staff',
      customRoleKey: isBuiltIn ? '' : roleDoc.key,
      name: roleDoc.name,
      permissions: sanitizePermissions(roleDoc.permissions),
      terminals: sanitizeTerminals(roleDoc.terminals),
    };
  }

  if (VALID_STAFF_ROLES.includes(rawKey)) {
    const preset = getRolePreset(rawKey);
    return {
      role: rawKey,
      customRoleKey: '',
      name: preset.name,
      permissions: preset.permissions,
      terminals: preset.terminals,
    };
  }
  return null;
};

const resolveValidBranches = async (req, branchId, accessibleBranches) => {
  const ids = [];
  if (branchId) ids.push(String(branchId));
  if (Array.isArray(accessibleBranches)) {
    for (const id of accessibleBranches) {
      if (id) ids.push(String(id));
    }
  }
  const uniqueIds = Array.from(new Set(ids));
  if (uniqueIds.length === 0) {
    return { primaryBranchId: null, branchIds: [] };
  }
  for (const id of uniqueIds) {
    if (!mongoose.isValidObjectId(id)) {
      const err = new Error('Invalid branch ID.');
      err.status = 400;
      throw err;
    }
  }

  const foundBranches = await Branch.find({ _id: { $in: uniqueIds }, active: true }).select('_id').lean();
  if (foundBranches.length !== uniqueIds.length) {
    const err = new Error('One or more selected branches were not found in this café.');
    err.status = 404;
    throw err;
  }

  // Managers can only assign branches they themselves are authorized for
  if (effectiveRole(req.user) !== 'owner' && req.user.branchId) {
    const allowedSet = new Set([
      String(req.user.branchId),
      ...((req.user.accessibleBranches || []).map((b) => String(b))),
    ]);
    const disallowed = uniqueIds.filter((id) => !allowedSet.has(id));
    if (disallowed.length > 0) {
      const err = new Error('You cannot assign employees to branches outside your authorized scope.');
      err.status = 403;
      throw err;
    }
  }

  const primary = branchId ? new mongoose.Types.ObjectId(branchId) : new mongoose.Types.ObjectId(uniqueIds[0]);
  return {
    primaryBranchId: primary,
    branchIds: uniqueIds.map((id) => new mongoose.Types.ObjectId(id)),
  };
};

const assertCanManageTarget = (actor, targetUser, nextRole = null) => {
  const actorRole = effectiveRole(actor);
  const targetRole = effectiveRole(targetUser);
  if (actorRole === 'owner') return { ok: true };

  if (targetRole === 'owner' || nextRole === 'owner' || nextRole === 'admin') {
    return { ok: false, status: 403, error: 'Only café owners can manage owner or admin accounts.' };
  }
  return { ok: true };
};

const assertNoPrivilegeEscalation = (actor, requestedPermissions = []) => {
  if (effectiveRole(actor) === 'owner') return { ok: true };
  const actorPerms = new Set(getEffectivePermissions(actor));
  const disallowed = requestedPermissions.filter((p) => !actorPerms.has(p));
  if (disallowed.length > 0) {
    return { ok: false, status: 403, error: 'You cannot grant permissions you do not possess.' };
  }
  return { ok: true };
};

const countActiveOwners = () =>
  User.countDocuments({
    role: { $in: ['owner', 'admin'] },
    active: { $ne: false },
    status: { $nin: ['suspended', 'inactive'] },
    deletedAt: null,
  });

// GET /api/staff & /api/users — List staff with search, filters, sorting, and pagination
router.get('/', ...staffReader, async (req, res, next) => {
  try {
    if (!assertTenantScopeMatches(req, res)) return;
    const { page, limit, skip } = parsePagination(req, 20, 100);
    const {
      search = '',
      status = '',
      role = '',
      branchId = '',
      terminal = '',
      sortBy = 'createdAt',
      sortOrder = 'asc',
    } = req.query;

    const filter = {
      deletedAt: null,
      role: { $in: STAFF_ROLES_QUERY },
    };

    if (status && status !== 'all') {
      if (status === 'active') {
        filter.$and = [
          ...(filter.$and || []),
          { $or: [{ status: 'active' }, { status: { $exists: false }, active: { $ne: false } }] },
        ];
      } else {
        filter.status = String(status).trim().toLowerCase();
      }
    }

    if (role && role !== 'all') {
      const cleanRole = String(role).trim().toLowerCase();
      if (cleanRole === 'owner') {
        filter.role = { $in: ['owner', 'admin'] };
      } else {
        filter.$and = [
          ...(filter.$and || []),
          { $or: [{ role: cleanRole }, { customRoleKey: cleanRole }] },
        ];
      }
    }

    if (branchId && branchId !== 'all' && mongoose.isValidObjectId(branchId)) {
      const branchObjId = new mongoose.Types.ObjectId(branchId);
      filter.$and = [
        ...(filter.$and || []),
        { $or: [{ branchId: branchObjId }, { accessibleBranches: branchObjId }] },
      ];
    }

    if (terminal && terminal !== 'all') {
      filter.terminals = String(terminal).trim().toLowerCase();
    }

    if (String(search).trim()) {
      const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
      filter.$and = [
        ...(filter.$and || []),
        {
          $or: [
            { name: regex },
            { email: regex },
            { employeeId: regex },
            { phone: regex },
          ],
        },
      ];
    }

    const allowedSortFields = {
      name: 'name',
      joiningDate: 'joiningDate',
      role: 'role',
      lastLoginAt: 'lastLoginAt',
      createdAt: 'createdAt',
    };
    const sortField = allowedSortFields[sortBy] || 'createdAt';
    const sortDir = String(sortOrder).toLowerCase() === 'desc' ? -1 : 1;

    const [docs, total] = await Promise.all([
      User.find(filter)
        .sort({ [sortField]: sortDir, _id: 1 })
        .skip(skip)
        .limit(limit)
        .select(STAFF_SELECT_FIELDS)
        .populate('branchId', 'name code isMain')
        .populate('accessibleBranches', 'name code isMain')
        .populate('createdBy', 'name email')
        .populate('updatedBy', 'name email')
        .lean(),
      User.countDocuments(filter),
    ]);

    const users = docs.map(formatStaffUser);
    const pagination = formatPagination(page, limit, total);
    return res.json({
      success: true,
      users,
      staff: users,
      pagination,
    });
  } catch (error) {
    return next(error);
  }
});

// GET /api/users/audit & /api/audit-logs — Security audit logs
export const handleGetAuditLogs = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req, 50, 100);
    const { action, actorEmail, targetType, targetUser, branchId, startDate, endDate } = req.query;

    const query = {};
    if (action) query.action = { $regex: escapeRegex(action), $options: 'i' };
    if (actorEmail) query.actorEmail = { $regex: escapeRegex(actorEmail), $options: 'i' };
    if (targetType) query.targetType = targetType;
    if (targetUser) query.targetId = String(targetUser);
    if (branchId && mongoose.isValidObjectId(branchId)) {
      query.branchId = new mongoose.Types.ObjectId(branchId);
    }
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    const [events, total] = await Promise.all([
      AuditEvent.find(query).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
      AuditEvent.countDocuments(query),
    ]);

    const formattedEvents = events.map((ev) => ({
      ...ev,
      cafeId: ev.tenantId,
      performedBy: ev.actorId,
      targetUser: ev.targetId,
      timestamp: ev.createdAt,
    }));

    return res.json({
      success: true,
      events: formattedEvents,
      auditLogs: formattedEvents,
      pagination: formatPagination(page, limit, total),
    });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch audit events.' });
  }
};

router.get('/audit', ...staffReader, handleGetAuditLogs);

// GET /api/staff/:id — Employee profile + work + activity details
router.get('/:id', ...staffReader, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid staff ID.' });
    }
    const user = await User.findOne({ _id: req.params.id, deletedAt: null, role: { $ne: 'customer' } })
      .select(STAFF_SELECT_FIELDS)
      .populate('branchId', 'name code isMain')
      .populate('accessibleBranches', 'name code isMain')
      .populate('createdBy', 'name email')
      .populate('updatedBy', 'name email')
      .populate('invitedBy', 'name email')
      .lean();

    if (!user) return res.status(404).json({ error: 'Staff account not found.' });

    const activity = await AuditEvent.find({
      $or: [{ targetId: String(user._id) }, { actorId: user._id }],
    })
      .sort({ createdAt: -1, _id: -1 })
      .limit(25)
      .lean();

    const formatted = formatStaffUser(user);
    return res.json({
      success: true,
      user: formatted,
      staff: formatted,
      activity,
    });
  } catch (error) {
    return next(error);
  }
});

// GET /api/staff/:id/activity — Staff activity history
router.get('/:id/activity', ...staffReader, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid staff ID.' });
    }
    const target = await User.findOne({ _id: req.params.id, deletedAt: null }).select('_id').lean();
    if (!target) return res.status(404).json({ error: 'Staff account not found.' });

    const { page, limit, skip } = parsePagination(req, 25, 100);
    const query = { $or: [{ targetId: String(target._id) }, { actorId: target._id }] };
    const [events, total] = await Promise.all([
      AuditEvent.find(query).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
      AuditEvent.countDocuments(query),
    ]);

    return res.json({
      success: true,
      activity: events,
      pagination: formatPagination(page, limit, total),
    });
  } catch (error) {
    return next(error);
  }
});

// POST /api/staff & /api/users — Create / invite new staff member
router.post('/', ...staffCreator, checkStaffUserLimit, async (req, res) => {
  try {
    if (!assertTenantScopeMatches(req, res)) return;
    const {
      name,
      email,
      phone = '',
      employeeId = '',
      avatarUrl = '',
      password,
      generateTempPassword = false,
      sendInvitation = false,
      mustChangePassword = false,
      status,
      role = 'cashier',
      customRoleKey = '',
      branchId = null,
      accessibleBranches = [],
      terminals,
      permissions,
    } = req.body || {};

    const cleanName = String(name || '').trim().slice(0, 100);
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanName || !cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'A valid full name and email address are required.' });
    }

    const existingEmail = await User.findOne({ email: cleanEmail, deletedAt: null }).select('_id').lean();
    if (existingEmail) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const roleDef = await resolveRoleDefinition(req.tenantId, role, customRoleKey);
    if (!roleDef) {
      return res.status(400).json({ error: 'A valid staff role is required.' });
    }

    const manageCheck = assertCanManageTarget(req.user, { role: roleDef.role }, roleDef.role);
    if (!manageCheck.ok) {
      return res.status(manageCheck.status).json({ error: manageCheck.error });
    }

    const plainPassword =
      typeof password === 'string' && password.trim().length > 0
        ? password
        : generateTempPassword || sendInvitation
        ? generateTempPasswordString()
        : '';

    if (typeof plainPassword !== 'string' || plainPassword.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters, or enable temporary password / invitation generation.' });
    }

    const resolvedPerms = Array.isArray(permissions) ? sanitizePermissions(permissions) : roleDef.permissions;
    const escCheck = assertNoPrivilegeEscalation(req.user, resolvedPerms);
    if (!escCheck.ok) {
      return res.status(escCheck.status).json({ error: escCheck.error });
    }

    const resolvedTerminals = Array.isArray(terminals) ? sanitizeTerminals(terminals) : roleDef.terminals;
    const { primaryBranchId, branchIds } = await resolveValidBranches(req, branchId, accessibleBranches);

    const requestedStatus = ['active', 'invited', 'pending_verification', 'suspended', 'inactive'].includes(status)
      ? status
      : sendInvitation
      ? 'invited'
      : 'active';

    const rawInviteToken = sendInvitation ? crypto.randomBytes(24).toString('base64url') : '';
    const inviteTokenHash = rawInviteToken
      ? crypto.createHash('sha256').update(rawInviteToken).digest('hex')
      : '';

    const cleanEmployeeId = String(employeeId || '').trim().slice(0, 40);
    if (cleanEmployeeId) {
      const dupEmp = await User.findOne({ employeeId: cleanEmployeeId, deletedAt: null }).lean();
      if (dupEmp) {
        return res.status(409).json({ error: `Employee ID '${cleanEmployeeId}' is already assigned.` });
      }
    }

    const user = await User.create({
      name: cleanName,
      email: cleanEmail,
      phone: String(phone || '').trim().slice(0, 30),
      employeeId: cleanEmployeeId,
      avatarUrl: String(avatarUrl || '').trim().slice(0, 500),
      password: plainPassword,
      role: roleDef.role,
      customRoleKey: roleDef.customRoleKey,
      branchId: primaryBranchId,
      accessibleBranches: branchIds,
      terminals: resolvedTerminals,
      permissions: resolvedPerms,
      customPermissions: Array.isArray(permissions),
      status: requestedStatus,
      active: !['suspended', 'inactive'].includes(requestedStatus),
      mustChangePassword: Boolean(mustChangePassword || generateTempPassword || sendInvitation),
      joiningDate: new Date(),
      invitationTokenHash: inviteTokenHash,
      invitationExpiresAt: rawInviteToken ? new Date(Date.now() + 72 * 60 * 60 * 1000) : null,
      invitedAt: sendInvitation ? new Date() : null,
      invitedBy: sendInvitation ? req.user._id : null,
      createdBy: req.user._id,
      updatedBy: req.user._id,
    });
    await syncCafeMemberForUser(user).catch(() => {});

    const populated = await User.findById(user._id)
      .select(STAFF_SELECT_FIELDS)
      .populate('branchId', 'name code isMain')
      .populate('accessibleBranches', 'name code isMain')
      .populate('createdBy', 'name email')
      .populate('updatedBy', 'name email')
      .lean();

    let emailDelivery = { sent: false, configured: isEmailConfigured() };
    if (sendInvitation && isEmailConfigured()) {
      const tenantDoc = await Tenant.findById(req.tenantId).select('name settings.cafeName').lean();
      const cafeName = tenantDoc?.settings?.cafeName || tenantDoc?.name || 'Café';
      const adminBase = process.env.ADMIN_APP_URL || process.env.ADMIN_CLIENT_URL || 'http://localhost:5176';
      const inviteUrl = `${adminBase.replace(/\/+$/, '')}/login?inviteToken=${encodeURIComponent(rawInviteToken)}`;
      const resMail = await sendStaffInvitationEmail({
        to: cleanEmail,
        name: cleanName,
        cafeName,
        roleLabel: roleDef.name,
        inviteUrl,
        temporaryPassword: generateTempPassword ? plainPassword : '',
      }).catch((err) => ({ success: false, reason: err.message }));
      emailDelivery = { sent: Boolean(resMail?.success), configured: true, reason: resMail?.reason };
    }

    await writeAuditLog({
      actor: req.user,
      action: 'user.created',
      targetType: 'User',
      targetId: user._id,
      branchId: primaryBranchId,
      details: {
        email: cleanEmail,
        name: cleanName,
        role: roleDef.customRoleKey || roleDef.role,
        sendInvitation: Boolean(sendInvitation),
      },
      newValue: {
        role: roleDef.customRoleKey || roleDef.role,
        status: requestedStatus,
        branchId: primaryBranchId,
        terminals: resolvedTerminals,
        permissions: resolvedPerms,
      },
      req,
    });

    const formatted = formatStaffUser(populated);
    return res.status(201).json({
      success: true,
      user: formatted,
      staff: formatted,
      emailDelivery,
      ...(generateTempPassword && !sendInvitation ? { temporaryPassword: plainPassword } : {}),
    });
  } catch (error) {
    if (error?.status) return res.status(error.status).json({ error: error.message });
    return res.status(error.code === 11000 ? 409 : 400).json({
      error: error.code === 11000 ? 'An account with this email already exists.' : error.message,
    });
  }
});

// PUT /api/staff/:id & /api/users/:id — Full staff profile, role, branch, terminal, and permissions update
router.put('/:id', ...staffUpdater, async (req, res) => {
  try {
    if (!assertTenantScopeMatches(req, res)) return;
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid staff ID.' });
    }

    const target = await User.findOne({ _id: req.params.id, deletedAt: null });
    if (!target || target.role === 'customer') {
      return res.status(404).json({ error: 'Staff account not found.' });
    }

    const {
      name,
      email,
      phone,
      employeeId,
      avatarUrl,
      role,
      customRoleKey,
      branchId,
      accessibleBranches,
      terminals,
      permissions,
      status,
      mustChangePassword,
      preserveCustomPermissions = false,
    } = req.body || {};

    const previousSnapshot = {
      name: target.name,
      email: target.email,
      role: target.customRoleKey || target.role,
      branchId: target.branchId,
      terminals: [...(target.terminals || [])],
      permissions: [...(target.permissions || [])],
      status: target.status,
    };

    const isSelf = target._id.equals(req.user._id);
    let sessionSensitiveChange = false;

    if (typeof name === 'string' && name.trim()) {
      target.name = name.trim().slice(0, 100);
    }
    if (typeof email === 'string' && email.trim()) {
      const nextEmail = email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
        return res.status(400).json({ error: 'Please provide a valid email address.' });
      }
      if (nextEmail !== target.email) {
        const dupEmail = await User.findOne({ email: nextEmail, _id: { $ne: target._id }, deletedAt: null }).select('_id').lean();
        if (dupEmail) return res.status(409).json({ error: 'Another staff account already uses this email.' });
      }
      target.email = nextEmail;
    }
    if (typeof phone === 'string') target.phone = phone.trim().slice(0, 30);
    if (typeof employeeId === 'string') {
      const cleanEmpId = employeeId.trim().slice(0, 40);
      if (cleanEmpId && cleanEmpId !== target.employeeId) {
        const dup = await User.findOne({ employeeId: cleanEmpId, _id: { $ne: target._id }, deletedAt: null }).lean();
        if (dup) return res.status(409).json({ error: `Employee ID '${cleanEmpId}' is already assigned.` });
      }
      target.employeeId = cleanEmpId;
    }
    if (typeof avatarUrl === 'string') target.avatarUrl = avatarUrl.trim().slice(0, 500);
    if (typeof mustChangePassword === 'boolean') target.mustChangePassword = mustChangePassword;

    if (branchId !== undefined || accessibleBranches !== undefined) {
      const { primaryBranchId, branchIds } = await resolveValidBranches(req, branchId, accessibleBranches);
      target.branchId = primaryBranchId;
      target.accessibleBranches = branchIds;
      sessionSensitiveChange = true;
    }

    if (role !== undefined || customRoleKey !== undefined) {
      const roleDef = await resolveRoleDefinition(req.tenantId, role || target.role, customRoleKey);
      if (!roleDef) return res.status(400).json({ error: 'Invalid role selected.' });

      const prevEffective = effectiveRole(target);
      const nextEffective = effectiveRole({ role: roleDef.role });
      const manageCheck = assertCanManageTarget(req.user, target, roleDef.role);
      if (!manageCheck.ok) return res.status(manageCheck.status).json({ error: manageCheck.error });

      if (isSelf && (roleDef.role !== target.role || roleDef.customRoleKey !== (target.customRoleKey || ''))) {
        return res.status(409).json({ error: 'You cannot change your own role.' });
      }

      if (prevEffective === 'owner' && nextEffective !== 'owner') {
        const ownerCount = await countActiveOwners();
        if (ownerCount <= 1) return res.status(409).json({ error: 'The last active owner cannot be demoted.' });
      }

      const roleChanged = roleDef.role !== target.role || roleDef.customRoleKey !== (target.customRoleKey || '');
      target.role = roleDef.role;
      target.customRoleKey = roleDef.customRoleKey;
      if (roleChanged) {
        sessionSensitiveChange = true;
        if (!Array.isArray(permissions) && !(preserveCustomPermissions && target.customPermissions)) {
          target.permissions = roleDef.permissions;
          target.customPermissions = false;
        }
        if (!Array.isArray(terminals)) {
          target.terminals = roleDef.terminals;
        }
      }
    }

    if (Array.isArray(permissions)) {
      if (isSelf && effectiveRole(req.user) !== 'owner') {
        return res.status(403).json({ error: 'You cannot modify your own permissions.' });
      }
      const nextPerms = sanitizePermissions(permissions);
      const escCheck = assertNoPrivilegeEscalation(req.user, nextPerms);
      if (!escCheck.ok) return res.status(escCheck.status).json({ error: escCheck.error });
      target.permissions = nextPerms;
      target.customPermissions = true;
      sessionSensitiveChange = true;
    }

    if (Array.isArray(terminals)) {
      target.terminals = sanitizeTerminals(terminals);
      sessionSensitiveChange = true;
    }

    if (status !== undefined) {
      if (!['active', 'invited', 'pending_verification', 'suspended', 'inactive'].includes(status)) {
        return res.status(400).json({ error: 'Invalid account status.' });
      }
      if (isSelf && ['suspended', 'inactive'].includes(status)) {
        return res.status(409).json({ error: 'You cannot suspend or deactivate your own account.' });
      }
      if (effectiveRole(target) === 'owner' && ['suspended', 'inactive'].includes(status)) {
        const ownerCount = await countActiveOwners();
        if (ownerCount <= 1) return res.status(409).json({ error: 'The last active owner cannot be suspended.' });
      }
      target.status = status;
      target.active = !['suspended', 'inactive'].includes(status);
      sessionSensitiveChange = true;
    }

    if (sessionSensitiveChange) {
      target.tokenVersion = (target.tokenVersion || 0) + 1;
      if (!target.active) {
        target.refreshTokenHash = '';
        target.refreshTokenExpiresAt = null;
      }
    }

    target.updatedBy = req.user._id;
    await target.save();

    const populated = await User.findById(target._id)
      .select(STAFF_SELECT_FIELDS)
      .populate('branchId', 'name code isMain')
      .populate('accessibleBranches', 'name code isMain')
      .populate('createdBy', 'name email')
      .populate('updatedBy', 'name email')
      .lean();

    await writeAuditLog({
      actor: req.user,
      action:
        previousSnapshot.role !== (target.customRoleKey || target.role)
          ? 'user.role_changed'
          : previousSnapshot.status !== target.status && ['suspended', 'inactive'].includes(target.status)
          ? 'staff.suspended'
          : 'staff.updated',
      targetType: 'User',
      targetId: target._id,
      branchId: target.branchId,
      details: { email: target.email, name: target.name },
      previousValue: previousSnapshot,
      newValue: {
        name: target.name,
        email: target.email,
        role: target.customRoleKey || target.role,
        branchId: target.branchId,
        terminals: target.terminals,
        permissions: target.permissions,
        status: target.status,
      },
      req,
    });

    const formatted = formatStaffUser(populated);
    return res.json({ success: true, user: formatted, staff: formatted });
  } catch (error) {
    if (error?.status) return res.status(error.status).json({ error: error.message });
    return res.status(error.code === 11000 ? 409 : 400).json({
      error: error.code === 11000 ? 'Another staff account already uses this email.' : error.message,
    });
  }
});

// PUT /api/staff/:id/role & /api/users/:id/role — Dedicated role assignment endpoint
router.put('/:id/role', ...staffRoleManager, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid user ID.' });
    const { role, customRoleKey, preserveCustomPermissions = false } = req.body || {};

    const roleDef = await resolveRoleDefinition(req.tenantId, role, customRoleKey);
    if (!roleDef) {
      return res.status(400).json({ error: 'Invalid staff role.' });
    }

    const user = await User.findOne({ _id: req.params.id, deletedAt: null });
    if (!user || user.role === 'customer') return res.status(404).json({ error: 'Staff account not found.' });

    const previousRole = effectiveRole(user);
    const nextEffective = effectiveRole({ role: roleDef.role });
    const manageCheck = assertCanManageTarget(req.user, user, roleDef.role);
    if (!manageCheck.ok) return res.status(manageCheck.status).json({ error: manageCheck.error });

    if (user._id.equals(req.user._id) && (roleDef.role !== user.role || roleDef.customRoleKey !== (user.customRoleKey || ''))) {
      return res.status(409).json({ error: 'You cannot change your own role.' });
    }
    if (previousRole === 'owner' && nextEffective !== 'owner') {
      const ownerCount = await countActiveOwners();
      if (ownerCount <= 1) return res.status(409).json({ error: 'The last owner cannot be removed.' });
    }

    const previousPerms = [...(user.permissions || [])];
    user.role = roleDef.role;
    user.customRoleKey = roleDef.customRoleKey;
    if (!(preserveCustomPermissions && user.customPermissions)) {
      user.permissions = roleDef.permissions;
      user.customPermissions = false;
    }
    user.terminals = roleDef.terminals;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.updatedBy = req.user._id;
    await user.save();

    const populated = await User.findById(user._id)
      .select(STAFF_SELECT_FIELDS)
      .populate('branchId', 'name code isMain')
      .populate('accessibleBranches', 'name code isMain')
      .lean();

    await writeAuditLog({
      actor: req.user,
      action: 'user.role_changed',
      targetType: 'User',
      targetId: user._id,
      details: { from: previousRole, to: roleDef.customRoleKey || roleDef.role, targetEmail: user.email },
      previousValue: { role: previousRole, permissions: previousPerms },
      newValue: { role: roleDef.customRoleKey || roleDef.role, permissions: user.permissions },
      req,
    });

    const formatted = formatStaffUser(populated);
    return res.json({ success: true, user: formatted, staff: formatted });
  } catch (error) {
    return res.status(400).json({ error: error.message || 'Unable to update role.' });
  }
});

// GET /api/staff/:id/permissions & PUT /api/staff/:id/permissions
router.get('/:id/permissions', ...staffReader, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid staff ID.' });
  const user = await User.findOne({ _id: req.params.id, deletedAt: null }).select(STAFF_SELECT_FIELDS).lean();
  if (!user) return res.status(404).json({ error: 'Staff account not found.' });
  return res.json({
    success: true,
    permissions: getEffectivePermissions(user),
    terminals: user.terminals?.length ? user.terminals : getRolePreset(user.role).terminals,
    customPermissions: Boolean(user.customPermissions),
    availablePermissions: ALL_PERMISSION_KEYS,
  });
});

router.put('/:id/permissions', ...staffRoleManager, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid staff ID.' });
    const { permissions, terminals } = req.body || {};
    if (!Array.isArray(permissions)) {
      return res.status(400).json({ error: 'Permissions array is required.' });
    }

    const user = await User.findOne({ _id: req.params.id, deletedAt: null });
    if (!user || user.role === 'customer') return res.status(404).json({ error: 'Staff account not found.' });

    if (user._id.equals(req.user._id) && effectiveRole(req.user) !== 'owner') {
      return res.status(403).json({ error: 'You cannot change your own privileged permissions.' });
    }

    const manageCheck = assertCanManageTarget(req.user, user);
    if (!manageCheck.ok) return res.status(manageCheck.status).json({ error: manageCheck.error });

    const nextPerms = sanitizePermissions(permissions);
    const escCheck = assertNoPrivilegeEscalation(req.user, nextPerms);
    if (!escCheck.ok) return res.status(escCheck.status).json({ error: escCheck.error });

    const previousValue = {
      permissions: [...(user.permissions || [])],
      terminals: [...(user.terminals || [])],
    };

    user.permissions = nextPerms;
    user.customPermissions = true;
    if (Array.isArray(terminals)) {
      user.terminals = sanitizeTerminals(terminals);
    }
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.refreshTokenHash = '';
    user.refreshTokenExpiresAt = null;
    user.updatedBy = req.user._id;
    await user.save();

    await writeAuditLog({
      actor: req.user,
      action: 'staff.permissions_updated',
      targetType: 'User',
      targetId: user._id,
      details: { email: user.email, name: user.name },
      previousValue,
      newValue: { permissions: user.permissions, terminals: user.terminals },
      req,
    });

    const formatted = formatStaffUser(user);
    return res.json({ success: true, user: formatted, staff: formatted });
  } catch (error) {
    return res.status(400).json({ error: error.message || 'Failed to update permissions.' });
  }
});

// PATCH /api/staff/:id/status — Activate, suspend, or deactivate staff account
router.patch('/:id/status', ...staffUpdater, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid staff ID.' });
    const { status } = req.body || {};
    if (!['active', 'invited', 'pending_verification', 'suspended', 'inactive'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status value.' });
    }

    const user = await User.findOne({ _id: req.params.id, deletedAt: null });
    if (!user || user.role === 'customer') return res.status(404).json({ error: 'Staff account not found.' });

    const manageCheck = assertCanManageTarget(req.user, user);
    if (!manageCheck.ok) return res.status(manageCheck.status).json({ error: manageCheck.error });

    if (user._id.equals(req.user._id) && ['suspended', 'inactive'].includes(status)) {
      return res.status(409).json({ error: 'You cannot suspend or deactivate your own account.' });
    }

    if (effectiveRole(user) === 'owner' && ['suspended', 'inactive'].includes(status)) {
      const ownerCount = await countActiveOwners();
      if (ownerCount <= 1) return res.status(409).json({ error: 'The last active owner cannot be suspended.' });
    }

    const prevStatus = user.status || (user.active === false ? 'inactive' : 'active');
    user.status = status;
    user.active = !['suspended', 'inactive'].includes(status);
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    if (!user.active) {
      user.refreshTokenHash = '';
      user.refreshTokenExpiresAt = null;
    }
    user.updatedBy = req.user._id;
    await user.save();

    await writeAuditLog({
      actor: req.user,
      action: ['suspended', 'inactive'].includes(status) ? 'staff.suspended' : 'staff.activated',
      targetType: 'User',
      targetId: user._id,
      details: { email: user.email, name: user.name, from: prevStatus, to: status },
      previousValue: { status: prevStatus },
      newValue: { status },
      req,
    });

    const formatted = formatStaffUser(user);
    return res.json({ success: true, user: formatted, staff: formatted });
  } catch (error) {
    return res.status(400).json({ error: error.message || 'Failed to update status.' });
  }
});

// POST /api/staff/:id/resend-invitation
router.post('/:id/resend-invitation', ...staffUpdater, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid staff ID.' });
    const user = await User.findOne({ _id: req.params.id, deletedAt: null });
    if (!user || user.role === 'customer') return res.status(404).json({ error: 'Staff account not found.' });

    const rawInviteToken = crypto.randomBytes(24).toString('base64url');
    user.invitationTokenHash = crypto.createHash('sha256').update(rawInviteToken).digest('hex');
    user.invitationExpiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);
    user.invitedAt = new Date();
    user.invitedBy = req.user._id;
    user.status = 'invited';
    user.active = true;
    user.updatedBy = req.user._id;
    await user.save();

    let emailSent = false;
    if (isEmailConfigured()) {
      const tenantDoc = await Tenant.findById(req.tenantId).select('name settings.cafeName').lean();
      const cafeName = tenantDoc?.settings?.cafeName || tenantDoc?.name || 'Infinidine Café';
      const adminBase = process.env.ADMIN_APP_URL || process.env.ADMIN_CLIENT_URL || 'http://localhost:5176';
      const inviteUrl = `${adminBase.replace(/\/+$/, '')}/login?inviteToken=${encodeURIComponent(rawInviteToken)}`;
      const resMail = await sendStaffInvitationEmail({
        to: user.email,
        name: user.name,
        cafeName,
        roleLabel: getRolePreset(user.customRoleKey || user.role).name,
        inviteUrl,
      }).catch(() => ({ success: false }));
      emailSent = Boolean(resMail?.success);
    }

    await writeAuditLog({
      actor: req.user,
      action: 'staff.invitation_resent',
      targetType: 'User',
      targetId: user._id,
      details: { email: user.email, emailSent },
      req,
    });

    return res.json({
      success: true,
      emailSent,
      user: formatStaffUser(user),
    });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to resend invitation.' });
  }
});

// POST /api/staff/:id/revoke-invitation
router.post('/:id/revoke-invitation', ...staffUpdater, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid staff ID.' });
    const user = await User.findOne({ _id: req.params.id, deletedAt: null });
    if (!user || user.role === 'customer') return res.status(404).json({ error: 'Staff account not found.' });

    user.invitationTokenHash = '';
    user.invitationExpiresAt = null;
    user.status = 'inactive';
    user.active = false;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.refreshTokenHash = '';
    user.refreshTokenExpiresAt = null;
    user.updatedBy = req.user._id;
    await user.save();

    await writeAuditLog({
      actor: req.user,
      action: 'staff.invitation_revoked',
      targetType: 'User',
      targetId: user._id,
      details: { email: user.email },
      req,
    });

    return res.json({ success: true, user: formatStaffUser(user) });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to revoke invitation.' });
  }
});

// POST /api/staff/:id/reset-password
router.post('/:id/reset-password', ...staffUpdater, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid staff ID.' });
    const { newPassword, generateTempPassword = true, mustChangePassword = true, sendEmail = false } = req.body || {};

    const user = await User.findOne({ _id: req.params.id, deletedAt: null });
    if (!user || user.role === 'customer') return res.status(404).json({ error: 'Staff account not found.' });

    const manageCheck = assertCanManageTarget(req.user, user);
    if (!manageCheck.ok) return res.status(manageCheck.status).json({ error: manageCheck.error });

    const resolvedPassword =
      typeof newPassword === 'string' && newPassword.trim().length > 0
        ? newPassword.trim()
        : generateTempPassword
        ? generateTempPasswordString()
        : '';

    if (resolvedPassword.length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters.' });
    }

    user.password = resolvedPassword;
    user.mustChangePassword = Boolean(mustChangePassword);
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.refreshTokenHash = '';
    user.refreshTokenExpiresAt = null;
    user.updatedBy = req.user._id;
    await user.save();

    let emailSent = false;
    if (sendEmail && isEmailConfigured()) {
      const tenantDoc = await Tenant.findById(req.tenantId).select('name settings.cafeName').lean();
      const cafeName = tenantDoc?.settings?.cafeName || tenantDoc?.name || 'Infinidine Café';
      const mailRes = await sendStaffPasswordResetEmail({
        to: user.email,
        name: user.name,
        cafeName,
        temporaryPassword: resolvedPassword,
      }).catch(() => ({ success: false }));
      emailSent = Boolean(mailRes?.success);
    }

    await writeAuditLog({
      actor: req.user,
      action: 'staff.password_reset',
      targetType: 'User',
      targetId: user._id,
      details: { email: user.email, mustChangePassword: user.mustChangePassword, emailSent },
      req,
    });

    return res.json({
      success: true,
      emailSent,
      ...(generateTempPassword && !newPassword ? { temporaryPassword: resolvedPassword } : {}),
    });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to reset employee password.' });
  }
});

// POST /api/staff/:id/revoke-sessions — Immediately revoke active access & refresh tokens
router.post('/:id/revoke-sessions', ...staffUpdater, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid staff ID.' });
    const user = await User.findOne({ _id: req.params.id, deletedAt: null });
    if (!user || user.role === 'customer') return res.status(404).json({ error: 'Staff account not found.' });

    const manageCheck = assertCanManageTarget(req.user, user);
    if (!manageCheck.ok) return res.status(manageCheck.status).json({ error: manageCheck.error });

    user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.refreshTokenHash = '';
    user.refreshTokenExpiresAt = null;
    user.updatedBy = req.user._id;
    await user.save();

    await writeAuditLog({
      actor: req.user,
      action: 'staff.session_revoked',
      targetType: 'User',
      targetId: user._id,
      details: { email: user.email, name: user.name },
      req,
    });

    return res.json({ success: true, message: 'All active sessions revoked.' });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to revoke active sessions.' });
  }
});

// DELETE /api/staff/:id & /api/users/:id — Safe staff removal (Owner only)
router.delete('/:id', ...ownerOnly, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid staff ID.' });
    const user = await User.findOne({ _id: req.params.id, deletedAt: null });
    if (!user || user.role === 'customer') return res.status(404).json({ error: 'Staff account not found.' });

    if (user._id.equals(req.user._id)) {
      return res.status(409).json({ error: 'You cannot delete your own owner account.' });
    }

    if (effectiveRole(user) === 'owner') {
      const ownerCount = await countActiveOwners();
      if (ownerCount <= 1) {
        return res.status(409).json({ error: 'The last active owner cannot be deleted.' });
      }
    }

    const previousSnapshot = {
      name: user.name,
      email: user.email,
      role: user.customRoleKey || user.role,
      status: user.status,
    };

    const [auditCount, orderCount] = await Promise.all([
      AuditEvent.countDocuments({ $or: [{ actorId: user._id }, { targetId: String(user._id) }] }),
      Order.countDocuments({ $or: [{ staffId: user._id }, { createdBy: user._id }] }),
    ]);

    const hasHistoricalActivity = auditCount > 0 || orderCount > 0;
    if (hasHistoricalActivity) {
      user.deletedAt = new Date();
      user.active = false;
      user.status = 'inactive';
      user.tokenVersion = (user.tokenVersion || 0) + 1;
      user.refreshTokenHash = '';
      user.refreshTokenExpiresAt = null;
      user.invitationTokenHash = '';
      user.email = `${user.email}.deleted.${Date.now()}`;
      user.updatedBy = req.user._id;
      await user.save();
    } else {
      await User.deleteOne({ _id: user._id });
    }

    await writeAuditLog({
      actor: req.user,
      action: 'staff.deleted',
      targetType: 'User',
      targetId: user._id,
      details: {
        email: previousSnapshot.email,
        name: previousSnapshot.name,
        softDeleted: hasHistoricalActivity,
      },
      previousValue: previousSnapshot,
      req,
    });

    return res.json({
      success: true,
      deleted: true,
      softDeleted: hasHistoricalActivity,
    });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to remove employee.' });
  }
});

export default router;
