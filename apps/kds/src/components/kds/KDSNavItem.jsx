import { NavLink, useLocation } from 'react-router-dom';

export const KDS_VIEW_ROUTES = {
  'kitchen-display': '/kitchen-display',
  'order-history': '/order-history',
  'kitchen-stations': '/kitchen-stations',
  'menu-availability': '/menu-availability',
  notifications: '/notifications',
  'kds-settings': '/kds-settings',
};

export function resolveKdsViewFromPath(pathname = '/') {
  const path = String(pathname || '/').toLowerCase();
  if (path === '/order-history' || path.startsWith('/order-history/')) return 'order-history';
  if (path === '/kitchen-stations' || path.startsWith('/kitchen-stations/')) return 'kitchen-stations';
  if (path === '/menu-availability' || path.startsWith('/menu-availability/')) return 'menu-availability';
  if (path === '/notifications' || path.startsWith('/notifications/')) return 'notifications';
  if (
    path === '/kds-settings' ||
    path.startsWith('/kds-settings/') ||
    path === '/settings' ||
    path.startsWith('/settings/')
  ) {
    return 'kds-settings';
  }
  return 'kitchen-display';
}

export default function KDSNavItem({
  id,
  to,
  label,
  icon: Icon,
  badgeValue = 0,
  onNavigate,
}) {
  const location = useLocation();
  const routeView = resolveKdsViewFromPath(location.pathname);

  return (
    <NavLink
      to={to}
      onClick={onNavigate}
      style={({ isActive }) => {
        const active = isActive || routeView === id;
        return active
          ? {
              background: 'var(--sidebar-active-background)',
              color: 'var(--sidebar-active-text, #FFFFFF)',
              boxShadow: '0 6px 16px -4px var(--color-focus-ring)',
            }
          : undefined;
      }}
      className={({ isActive }) => {
        const active = isActive || routeView === id;
        return `group relative w-full flex items-center justify-between gap-2.5 rounded-[12px] px-3.5 py-2.5 text-sm transition-all duration-200 cursor-pointer ${
          active
            ? 'text-[var(--sidebar-active-text,#FFFFFF)] font-semibold'
            : 'bg-transparent text-[var(--sidebar-icon,#334155)] font-normal hover:bg-[var(--sidebar-hover-background)] hover:text-[var(--sidebar-hover-text)]'
        }`;
      }}
    >
      {({ isActive }) => {
        const active = isActive || routeView === id;
        return (
          <>
            {active && (
              <span
                aria-hidden="true"
                className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 rounded-r-full bg-[var(--sidebar-active-border,var(--color-secondary))]"
              />
            )}

            <span
              className="flex items-center gap-3 min-w-0"
              style={active ? { color: 'var(--sidebar-active-text, #FFFFFF)' } : undefined}
            >
              <Icon
                size={18}
                strokeWidth={active ? 2.1 : 1.9}
                style={active ? { color: 'var(--sidebar-active-text, #FFFFFF)' } : undefined}
                className={`shrink-0 transition-colors duration-150 ${
                  active ? 'text-[var(--sidebar-active-text,#FFFFFF)]' : 'text-[var(--sidebar-icon,#334155)] group-hover:text-[var(--sidebar-hover-text)]'
                }`}
              />
              <span className="truncate">{label}</span>
            </span>

            {badgeValue > 0 && (
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums leading-none ${
                  active
                    ? 'bg-white/20 text-white'
                    : id === 'notifications'
                    ? 'bg-amber-100 text-amber-800 border border-amber-200'
                    : 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                }`}
              >
                {badgeValue > 99 ? '99+' : badgeValue}
              </span>
            )}
          </>
        );
      }}
    </NavLink>
  );
}
