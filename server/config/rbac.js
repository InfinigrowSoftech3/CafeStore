export const PERMISSION_CATALOG = [
  {
    key: 'staff.view',
    label: 'View Staff & Activity',
    module: 'Staff & Security',
    description: 'View employee profiles, branch assignments, and team directory.',
    sensitive: false,
  },
  {
    key: 'staff.create',
    label: 'Invite & Create Staff',
    module: 'Staff & Security',
    description: 'Create staff accounts and send onboarding invitations.',
    sensitive: true,
  },
  {
    key: 'staff.update',
    label: 'Edit Staff & Status',
    module: 'Staff & Security',
    description: 'Update staff details, branch assignments, and account status.',
    sensitive: true,
  },
  {
    key: 'staff.delete',
    label: 'Delete Staff Accounts',
    module: 'Staff & Security',
    description: 'Remove staff members and revoke all terminal sessions.',
    sensitive: true,
  },
  {
    key: 'staff.manage_roles',
    label: 'Manage Roles & Permissions',
    module: 'Staff & Security',
    description: 'Modify staff roles, custom permissions, and security matrix.',
    sensitive: true,
  },
  {
    key: 'pos.access',
    label: 'POS Terminal Access',
    module: 'POS & Billing',
    description: 'Sign in and operate the counter POS terminal.',
    sensitive: false,
  },
  {
    key: 'pos.create_order',
    label: 'Create & Update Orders',
    module: 'POS & Billing',
    description: 'Create counter/table orders and serve guests.',
    sensitive: false,
  },
  {
    key: 'pos.process_payment',
    label: 'Process Payments & Receipts',
    module: 'POS & Billing',
    description: 'Collect cash/card/UPI payments and print customer receipts.',
    sensitive: true,
  },
  {
    key: 'kds.access',
    label: 'KDS Terminal Access',
    module: 'Kitchen Display',
    description: 'Access the Kitchen Display System queue.',
    sensitive: false,
  },
  {
    key: 'kds.accept_order',
    label: 'Accept Kitchen Orders',
    module: 'Kitchen Display',
    description: 'Acknowledge incoming preparation tickets on KDS.',
    sensitive: false,
  },
  {
    key: 'kds.update_status',
    label: 'Update Preparation Status',
    module: 'Kitchen Display',
    description: 'Advance kitchen ticket stages and mark orders ready.',
    sensitive: false,
  },
  {
    key: 'inventory.view',
    label: 'View Inventory & Stock',
    module: 'Inventory & Suppliers',
    description: 'View stock levels, suppliers, and purchase orders.',
    sensitive: false,
  },
  {
    key: 'inventory.manage',
    label: 'Manage Stock & Purchases',
    module: 'Inventory & Suppliers',
    description: 'Adjust stock, manage suppliers, and record purchases.',
    sensitive: true,
  },
  {
    key: 'reports.view',
    label: 'Access Business Reports',
    module: 'Reports & Finance',
    description: 'View sales analytics, GST summaries, and financial records.',
    sensitive: false,
  },
  {
    key: 'settings.manage',
    label: 'Manage Café Settings',
    module: 'Administration',
    description: 'Configure café branding, billing, branches, and admin settings.',
    sensitive: true,
  },
];

export const ALL_PERMISSION_KEYS = PERMISSION_CATALOG.map((p) => p.key);
export const SENSITIVE_PERMISSION_KEYS = PERMISSION_CATALOG.filter((p) => p.sensitive).map((p) => p.key);

export const VALID_TERMINALS = ['pos', 'kds', 'staff', 'admin'];

export const TERMINAL_LABELS = {
  pos: 'POS Terminal',
  kds: 'KDS Terminal',
  staff: 'Staff Panel',
  admin: 'Admin Panel',
};

export const PREDEFINED_ROLES = [
  {
    key: 'owner',
    name: 'Owner',
    description: 'Full café access across branches, staff, roles, billing, POS, KDS, inventory, and reports.',
    terminals: ['admin', 'pos', 'kds', 'staff'],
    permissions: [...ALL_PERMISSION_KEYS],
    isSystem: true,
    isEditable: false,
  },
  {
    key: 'admin',
    name: 'Admin',
    description: 'Administrative control over daily operations, staff management, POS, KDS, inventory, and reports.',
    terminals: ['admin', 'pos', 'kds', 'staff'],
    permissions: [...ALL_PERMISSION_KEYS],
    isSystem: true,
    isEditable: true,
  },
  {
    key: 'manager',
    name: 'Manager',
    description: 'Manage daily café operations, assigned staff, POS, orders, inventory, and business reports.',
    terminals: ['admin', 'pos', 'kds', 'staff'],
    permissions: [
      'staff.view',
      'staff.update',
      'pos.access',
      'pos.create_order',
      'pos.process_payment',
      'kds.access',
      'kds.accept_order',
      'kds.update_status',
      'inventory.view',
      'inventory.manage',
      'reports.view',
    ],
    isSystem: true,
    isEditable: true,
  },
  {
    key: 'cashier',
    name: 'Cashier',
    description: 'Counter POS terminal, order creation, payment settlement, and receipt printing.',
    terminals: ['pos'],
    permissions: ['pos.access', 'pos.create_order', 'pos.process_payment'],
    isSystem: true,
    isEditable: true,
  },
  {
    key: 'kitchen',
    name: 'Kitchen / Barista',
    description: 'Kitchen Display System (KDS) access to accept orders and update preparation status.',
    terminals: ['kds'],
    permissions: ['kds.access', 'kds.accept_order', 'kds.update_status'],
    isSystem: true,
    isEditable: true,
  },
  {
    key: 'waiter',
    name: 'Waiter',
    description: 'Staff Panel access for assigned tables, order updates, and marking orders served.',
    terminals: ['staff', 'pos'],
    permissions: ['pos.access', 'pos.create_order'],
    isSystem: true,
    isEditable: true,
  },
  {
    key: 'inventory_manager',
    name: 'Inventory Manager',
    description: 'Manage stock levels, suppliers, purchase orders, and inventory movements.',
    terminals: ['admin', 'staff'],
    permissions: ['inventory.view', 'inventory.manage'],
    isSystem: true,
    isEditable: true,
  },
  {
    key: 'accountant',
    name: 'Accountant',
    description: 'Access financial reports, transaction histories, and permitted financial records.',
    terminals: ['admin'],
    permissions: ['reports.view'],
    isSystem: true,
    isEditable: true,
  },
  {
    key: 'receptionist',
    name: 'Receptionist',
    description: 'Manage table reservations, table assignments, and guest bookings.',
    terminals: ['staff'],
    permissions: ['pos.create_order'],
    isSystem: true,
    isEditable: true,
  },
];

export const VALID_STAFF_ROLES = PREDEFINED_ROLES.map((r) => r.key).concat(['staff']);

export const getRolePreset = (roleKey) => {
  const normalized = roleKey === 'staff' ? 'manager' : String(roleKey || 'cashier').trim().toLowerCase();
  return (
    PREDEFINED_ROLES.find((r) => r.key === normalized) || {
      key: normalized,
      name: normalized,
      description: '',
      terminals: ['staff'],
      permissions: [],
      isSystem: false,
      isEditable: true,
    }
  );
};

export const sanitizePermissions = (permissions) => {
  if (!Array.isArray(permissions)) return [];
  const validSet = new Set(ALL_PERMISSION_KEYS);
  return Array.from(new Set(permissions.map((p) => String(p || '').trim()).filter((p) => validSet.has(p))));
};

export const sanitizeTerminals = (terminals) => {
  if (!Array.isArray(terminals)) return [];
  const validSet = new Set(VALID_TERMINALS);
  return Array.from(new Set(terminals.map((t) => String(t || '').trim().toLowerCase()).filter((t) => validSet.has(t))));
};
