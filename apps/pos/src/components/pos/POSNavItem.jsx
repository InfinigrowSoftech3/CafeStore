import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';

export const POS_NAV_ROUTES = {
  counter: '/counter',
  dine_in: '/dine-in',
  takeaway: '/takeaway',
  delivery: '/delivery',
  orders: '/orders',
  customers: '/customers',
  tables: '/tables',
  reports: '/reports',
  settings: '/settings',
};

export function resolvePosNavFromPath(pathname = '/') {
  const path = String(pathname || '/').toLowerCase();
  if (path === '/dine-in' || path.startsWith('/dine-in/')) return 'dine_in';
  if (path === '/takeaway' || path.startsWith('/takeaway/')) return 'takeaway';
  if (path === '/delivery' || path.startsWith('/delivery/')) return 'delivery';
  if (path === '/orders' || path.startsWith('/orders/')) return 'orders';
  if (path === '/customers' || path.startsWith('/customers/')) return 'customers';
  if (path === '/tables' || path.startsWith('/tables/')) return 'tables';
  if (path === '/reports' || path.startsWith('/reports/')) return 'reports';
  if (path === '/settings' || path.startsWith('/settings/')) return 'settings';
  return 'counter';
}

export default function POSNavItem({
  id,
  to,
  label,
  icon: Icon,
  badge = null,
  isCollapsed = false,
  onSelect,
}) {
  const location = useLocation();
  const routeNavId = resolvePosNavFromPath(location.pathname);

  return (
    <NavLink
      to={to}
      onClick={(e) => {
        if (onSelect) {
          onSelect(id, e);
        }
      }}
      title={isCollapsed ? label : undefined}
      style={({ isActive }) => {
        const active = isActive || routeNavId === id;
        return active
          ? {
              background: 'var(--sidebar-active-background)',
              color: 'var(--sidebar-active-text, #FFFFFF)',
              boxShadow: '0 6px 16px -4px var(--color-focus-ring)',
            }
          : undefined;
      }}
      className={({ isActive }) => {
        const active = isActive || routeNavId === id;
        return `group relative w-full flex items-center rounded-[12px] transition-all duration-200 touch-press text-left cursor-pointer ${
          isCollapsed
            ? 'justify-center p-3'
            : 'gap-3 px-3.5 py-2.5 min-h-[42px]'
        } ${
          active
            ? 'text-[var(--sidebar-active-text,#FFFFFF)] font-semibold'
            : 'bg-transparent text-[var(--sidebar-icon,#334155)] font-normal hover:bg-[var(--sidebar-hover-background)] hover:text-[var(--sidebar-hover-text)]'
        }`;
      }}
    >
      {({ isActive }) => {
        const active = isActive || routeNavId === id;
        return (
          <>
            {active && (
              <span
                aria-hidden="true"
                className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 rounded-r-full bg-[var(--sidebar-active-border,var(--color-secondary))]"
              />
            )}

            <Icon
              size={18}
              strokeWidth={active ? 2.1 : 1.9}
              style={active ? { color: 'var(--sidebar-active-text, #FFFFFF)' } : undefined}
              className={`shrink-0 transition-colors duration-150 ${
                active ? 'text-[var(--sidebar-active-text,#FFFFFF)]' : 'text-[var(--sidebar-icon,#334155)] group-hover:text-[var(--sidebar-hover-text)]'
              }`}
            />

            {!isCollapsed && (
              <span
                className="text-xs sm:text-sm truncate flex-1"
                style={active ? { color: 'var(--sidebar-active-text, #FFFFFF)' } : undefined}
              >
                {label}
              </span>
            )}

            {badge !== null && badge !== undefined && (
              <span
                className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full leading-none ${
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                } ${
                  isCollapsed
                    ? 'absolute top-1.5 right-1.5 text-[9px] px-1 py-0.5'
                    : ''
                }`}
              >
                {badge}
              </span>
            )}
          </>
        );
      }}
    </NavLink>
  );
}
