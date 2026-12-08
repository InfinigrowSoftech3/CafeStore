export const ROLES = [
  'owner',
  'admin',
  'manager',
  'cashier',
  'kitchen',
  'waiter',
  'inventory_manager',
  'accountant',
  'receptionist',
];

export const ROLE_LABELS = {
  owner: 'Owner',
  admin: 'Admin',
  manager: 'Manager',
  cashier: 'Cashier',
  kitchen: 'Kitchen / Barista',
  waiter: 'Waiter',
  inventory_manager: 'Inventory Manager',
  accountant: 'Accountant',
  receptionist: 'Receptionist',
};

export const effectiveRole = (roleOrUser) => {
  const rawRole = typeof roleOrUser === 'object' && roleOrUser !== null ? roleOrUser.role : roleOrUser;
  return ({ staff: 'manager', super_admin: 'owner' }[rawRole] || rawRole);
};

export const getRoleLabel = (roleOrUser) => {
  if (typeof roleOrUser === 'object' && roleOrUser !== null && roleOrUser.customRoleName) {
    return roleOrUser.customRoleName;
  }
  const role = effectiveRole(roleOrUser);
  return ROLE_LABELS[role] || role || 'User';
};

const extractUserPerms = (roleOrUser) => {
  if (typeof roleOrUser !== 'object' || roleOrUser === null) return { perms: null, terminals: null, role: effectiveRole(roleOrUser) };
  return {
    role: effectiveRole(roleOrUser.role),
    perms: Array.isArray(roleOrUser.permissions) && roleOrUser.permissions.length > 0 ? roleOrUser.permissions : null,
    terminals: Array.isArray(roleOrUser.terminals) && roleOrUser.terminals.length > 0 ? roleOrUser.terminals : null,
  };
};

export const hasUserPermission = (roleOrUser, permissionKey) => {
  const { role, perms } = extractUserPerms(roleOrUser);
  if (role === 'owner' || role === 'admin') return true;
  if (perms) return perms.includes(permissionKey);
  return false;
};

export const canManageTeam = (roleOrUser) => {
  const { role, perms } = extractUserPerms(roleOrUser);
  if (role === 'owner' || role === 'admin') return true;
  if (perms) return perms.includes('staff.view') || perms.includes('staff.manage_roles');
  return false;
};

export const canManageMenu = (roleOrUser) => {
  const { role, perms } = extractUserPerms(roleOrUser);
  if (['owner', 'admin', 'manager', 'inventory_manager'].includes(role)) return true;
  if (perms) return perms.includes('inventory.manage') || perms.includes('settings.manage');
  return false;
};

export const canViewOrders = (roleOrUser) => {
  const { role, perms, terminals } = extractUserPerms(roleOrUser);
  if (['owner', 'admin', 'manager', 'cashier', 'kitchen', 'waiter'].includes(role)) return true;
  if (perms && (perms.includes('pos.access') || perms.includes('pos.create_order') || perms.includes('kds.access'))) return true;
  if (terminals && (terminals.includes('pos') || terminals.includes('kds') || terminals.includes('staff'))) return true;
  return false;
};

export const canAccessPos = (roleOrUser) => {
  const { role, perms, terminals } = extractUserPerms(roleOrUser);
  if (['owner', 'admin'].includes(role)) return true;
  if (terminals) return terminals.includes('pos');
  if (perms) return perms.includes('pos.access');
  return ['manager', 'cashier', 'waiter'].includes(role);
};

export const canAccessKds = (roleOrUser) => {
  const { role, perms, terminals } = extractUserPerms(roleOrUser);
  if (['owner', 'admin'].includes(role)) return true;
  if (terminals) return terminals.includes('kds');
  if (perms) return perms.includes('kds.access');
  return ['manager', 'kitchen'].includes(role);
};

export const canAccessAdmin = (roleOrUser) => {
  const { role, perms, terminals } = extractUserPerms(roleOrUser);
  if (['owner', 'admin', 'manager', 'inventory_manager', 'accountant'].includes(role)) return true;
  if (terminals) return terminals.includes('admin');
  if (perms) return perms.includes('reports.view') || perms.includes('inventory.view') || perms.includes('staff.view') || perms.includes('settings.manage');
  return false;
};

export const canAccessApp = (app, roleOrUser) => {
  const normApp = String(app || '').toLowerCase();
  if (normApp === 'customer') return true;
  if (normApp === 'pos') return canAccessPos(roleOrUser);
  if (normApp === 'kds') return canAccessKds(roleOrUser);
  if (normApp === 'admin') return canAccessAdmin(roleOrUser);
  return false;
};
