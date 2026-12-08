export const ROLE_STYLE_MAP = {
  owner: {
    label: 'Owner',
    badge: 'bg-emerald-100 text-[#0F3D2E] border-emerald-200',
  },
  admin: {
    label: 'Admin',
    badge: 'bg-teal-100 text-teal-900 border-teal-200',
  },
  manager: {
    label: 'Manager',
    badge: 'bg-purple-100 text-purple-900 border-purple-200',
  },
  cashier: {
    label: 'Cashier',
    badge: 'bg-blue-100 text-blue-900 border-blue-200',
  },
  kitchen: {
    label: 'Kitchen / Barista',
    badge: 'bg-emerald-50 text-emerald-900 border-emerald-200',
  },
  waiter: {
    label: 'Waiter',
    badge: 'bg-amber-50 text-amber-900 border-amber-200',
  },
  inventory_manager: {
    label: 'Inventory Manager',
    badge: 'bg-cyan-50 text-cyan-900 border-cyan-200',
  },
  accountant: {
    label: 'Accountant',
    badge: 'bg-indigo-50 text-indigo-900 border-indigo-200',
  },
  receptionist: {
    label: 'Receptionist',
    badge: 'bg-rose-50 text-rose-900 border-rose-200',
  },
  staff: {
    label: 'Custom Role',
    badge: 'bg-stone-100 text-stone-800 border-stone-200',
  },
};

export const STATUS_STYLE_MAP = {
  active: {
    label: 'Active',
    pill: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dot: 'bg-emerald-500',
  },
  invited: {
    label: 'Invited',
    pill: 'bg-amber-50 text-amber-800 border-amber-200',
    dot: 'bg-amber-500',
  },
  pending_verification: {
    label: 'Pending Verification',
    pill: 'bg-sky-50 text-sky-800 border-sky-200',
    dot: 'bg-sky-500',
  },
  suspended: {
    label: 'Suspended',
    pill: 'bg-rose-50 text-rose-800 border-rose-200',
    dot: 'bg-rose-500',
  },
  inactive: {
    label: 'Inactive',
    pill: 'bg-stone-100 text-stone-600 border-stone-200',
    dot: 'bg-stone-400',
  },
};

export const TERMINAL_OPTIONS = [
  { key: 'pos', label: 'POS Terminal' },
  { key: 'kds', label: 'KDS Terminal' },
  { key: 'staff', label: 'Staff Panel' },
  { key: 'admin', label: 'Admin Panel' },
];

export const TERMINAL_LABELS = {
  pos: 'POS Terminal',
  kds: 'KDS Terminal',
  staff: 'Staff Panel',
  admin: 'Admin Panel',
};

export const getRoleDisplay = (member, rolesList = []) => {
  const key = member?.customRoleKey || member?.role || 'manager';
  const normalized = key === 'staff' ? 'manager' : key;
  const fromDb = rolesList.find((r) => r.key === key || r.key === normalized);
  const preset = ROLE_STYLE_MAP[normalized] || ROLE_STYLE_MAP.staff;
  return {
    key,
    label: fromDb?.name || preset.label || key,
    badge: preset.badge,
  };
};

export const formatAuditEvent = (event) => {
  const actor = event.actorEmail ? event.actorEmail.split('@')[0] : 'System';
  const action = (event.action || '').toLowerCase().replace(/_/g, '.');
  const details = event.details || {};

  if (action.includes('login.success')) {
    const ip = details.ip || details.ipAddress || '';
    return `${actor} signed in successfully${ip ? ` from IP ${ip}` : ' to console'}.`;
  }
  if (action.includes('login.failed')) {
    return `Failed login attempt for ${actor} (${details.reason || 'invalid credentials'}).`;
  }
  if (action.includes('refund')) {
    return `${actor} processed a refund for Order ${details.orderNumber || details.orderId || ''}.`;
  }
  if (action.includes('role.changed') || action.includes('role.assigned')) {
    return `${actor} updated role for ${details.targetEmail || details.email || 'staff member'} to ${details.to || details.role || 'new role'}.`;
  }
  if (action.includes('permissions.updated')) {
    return `${actor} updated permissions for ${details.email || details.name || 'staff member'}.`;
  }
  if (action.includes('suspended')) {
    return `${actor} suspended account for ${details.email || details.name || 'staff member'}.`;
  }
  if (action.includes('activated')) {
    return `${actor} activated account for ${details.email || details.name || 'staff member'}.`;
  }
  if (action.includes('password.reset')) {
    return `${actor} reset password for ${details.email || 'staff member'}.`;
  }
  if (action.includes('session.revoked')) {
    return `${actor} revoked active sessions for ${details.email || details.name || 'staff member'}.`;
  }
  if (action.includes('deleted')) {
    return `${actor} removed employee ${details.email || details.name || 'staff member'}.`;
  }
  if (action.includes('user.created') || action.includes('staff.created')) {
    return `${actor} created staff account for ${details.email || details.name || 'member'}.`;
  }
  if (action.includes('menu') || action.includes('product')) {
    return `${actor} modified menu product "${details.name || details.productName || 'item'}".`;
  }
  if (action.includes('table')) {
    return `${actor} updated Table ${details.tableNumber || ''} status to ${details.status || 'new status'}.`;
  }
  if (action.includes('cash')) {
    return `${actor} verified cash order settlement for Order ${details.orderNumber || ''}.`;
  }

  const cleanAction = (event.action || 'action').replace(/[._]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  return `${actor} performed ${cleanAction}.`;
};
