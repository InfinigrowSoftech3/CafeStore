export const ROLE_STYLE_MAP = {
  owner: {
    label: 'Owner',
    badge: 'bg-theme-primary-subtle text-theme-primary-text border-theme-primary-border',
  },
  admin: {
    label: 'Admin',
    badge: 'bg-theme-info-bg text-theme-info-text border-theme-info-border',
  },
  manager: {
    label: 'Manager',
    badge: 'bg-theme-primary-subtle text-theme-primary-text border-theme-primary-border',
  },
  cashier: {
    label: 'Cashier',
    badge: 'bg-theme-info-bg text-theme-info-text border-theme-info-border',
  },
  kitchen: {
    label: 'Kitchen / Barista',
    badge: 'bg-theme-success-bg text-theme-success-text border-theme-success-border',
  },
  waiter: {
    label: 'Waiter',
    badge: 'bg-theme-warning-bg text-theme-warning-text border-theme-warning-border',
  },
  inventory_manager: {
    label: 'Inventory Manager',
    badge: 'bg-theme-info-bg text-theme-info-text border-theme-info-border',
  },
  accountant: {
    label: 'Accountant',
    badge: 'bg-theme-surface-elevated text-theme-text-primary border-theme-border-strong',
  },
  receptionist: {
    label: 'Receptionist',
    badge: 'bg-theme-danger-bg text-theme-danger-text border-theme-danger-border',
  },
  staff: {
    label: 'Custom Role',
    badge: 'bg-theme-surface-elevated text-theme-text-secondary border-theme-border',
  },
};

export const STATUS_STYLE_MAP = {
  active: {
    label: 'Active',
    pill: 'bg-theme-success-bg text-theme-success-text border-theme-success-border',
    dot: 'bg-theme-success',
  },
  invited: {
    label: 'Invited',
    pill: 'bg-theme-warning-bg text-theme-warning-text border-theme-warning-border',
    dot: 'bg-theme-warning',
  },
  pending_verification: {
    label: 'Pending Verification',
    pill: 'bg-theme-info-bg text-theme-info-text border-theme-info-border',
    dot: 'bg-theme-info',
  },
  suspended: {
    label: 'Suspended',
    pill: 'bg-theme-danger-bg text-theme-danger-text border-theme-danger-border',
    dot: 'bg-theme-danger',
  },
  inactive: {
    label: 'Inactive',
    pill: 'bg-theme-surface-elevated text-theme-text-muted border-theme-border',
    dot: 'bg-theme-text-muted',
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
