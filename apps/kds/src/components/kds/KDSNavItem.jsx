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
              background: 'var(--theme-sidebar-active)',
              color: 'var(--theme-sidebar-active-foreground)',
              boxShadow: '0 6px 16px -4px var(--theme-focus-ring)',
            }
          : undefined;
      }}
      className={({ isActive }) => {
        const active = isActive || routeView === id;
        return `group relative w-full flex items-center justify-between gap-2.5 rounded-[12px] px-3.5 py-2.5 text-sm transition-all duration-200 cursor-pointer ${
          active
            ? 'text-[var(--theme-sidebar-active-foreground)] font-semibold'
            : 'bg-transparent text-[var(--theme-sidebar-muted)] font-normal hover:bg-[var(--theme-sidebar-hover)] hover:text-[var(--theme-sidebar-hover-foreground)]'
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
                className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 rounded-r-full bg-[var(--theme-sidebar-active-foreground)]"
              />
            )}

            <span
              className="flex items-center gap-3 min-w-0"
              style={active ? { color: 'var(--theme-sidebar-active-foreground)' } : undefined}
            >
              <Icon
                size={18}
                strokeWidth={active ? 2.1 : 1.9}
                style={active ? { color: 'var(--theme-sidebar-active-foreground)' } : undefined}
                className={`shrink-0 transition-colors duration-150 ${
                  active ? 'text-[var(--theme-sidebar-active-foreground)]' : 'text-[var(--theme-sidebar-muted)] group-hover:text-[var(--theme-sidebar-hover-foreground)]'
                }`}
              />
              <span className="truncate">{label}</span>
            </span>

            {badgeValue > 0 && (
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums leading-none ${
                  active
                    ? 'bg-white/20 text-[var(--theme-sidebar-active-foreground)]'
                    : id === 'notifications'
                    ? 'bg-theme-warning-bg text-theme-warning-text border border-theme-warning-border'
                    : 'bg-theme-primary-subtle text-theme-primary-text'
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
