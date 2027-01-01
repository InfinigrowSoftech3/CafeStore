import { NavLink, useLocation } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';

/**
 * Computes whether a route path should be treated as active for nested URLs
 * without colliding on sibling prefixes (e.g. /settings vs /settings/appearance).
 */
export function isRouteItemActive(pathname, to, exact = false) {
  if (!to) return false;
  if (to === '/dashboard') {
    return pathname === '/dashboard' || pathname === '/';
  }
  if (exact) {
    return pathname === to;
  }
  return pathname === to || pathname.startsWith(`${to}/`);
}

export default function SidebarNavItem({
  to,
  href,
  icon: Icon,
  label,
  isExternal = false,
  isCollapsed = false,
  exact = false,
  badgeCount = 0,
  onNavigate,
}) {
  const location = useLocation();

  if (isExternal && href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onNavigate}
        title={isCollapsed ? label : undefined}
        className={`relative w-full flex items-center gap-3 rounded-[12px] px-3.5 py-2.5 text-[13.5px] font-normal text-[var(--sidebar-icon,#334155)] bg-transparent hover:bg-[var(--sidebar-hover-background)] hover:text-[var(--sidebar-hover-text)] transition-all duration-150 group ${
          isCollapsed ? 'justify-center px-2.5' : ''
        }`}
      >
        <Icon
          size={19}
          strokeWidth={1.9}
          className="shrink-0 text-[var(--sidebar-icon,#334155)] group-hover:text-[var(--sidebar-hover-text)] transition-colors duration-150"
        />
        {!isCollapsed && (
          <span className="flex items-center justify-between flex-1 min-w-0">
            <span className="truncate">{label}</span>
            <ExternalLink
              size={13}
              className="ml-1.5 text-[var(--color-text-secondary,#64748B)] group-hover:text-[var(--sidebar-hover-text)] transition-colors duration-150 shrink-0"
            />
          </span>
        )}
      </a>
    );
  }

  const routeActive = isRouteItemActive(location.pathname, to, exact);

  return (
    <NavLink
      to={to}
      end={exact}
      onClick={onNavigate}
      title={isCollapsed ? label : undefined}
      style={({ isActive }) => {
        const active = exact ? isActive : isActive || routeActive;
        return active
          ? {
              background: 'var(--sidebar-active-background)',
              color: 'var(--sidebar-active-text, #FFFFFF)',
              boxShadow: '0 6px 16px -4px var(--color-focus-ring)',
            }
          : undefined;
      }}
      className={({ isActive }) => {
        const active = exact ? isActive : isActive || routeActive;
        return `relative w-full flex items-center gap-3 rounded-[12px] px-3.5 py-2.5 text-[13.5px] transition-all duration-200 group ${
          active
            ? 'text-[var(--sidebar-active-text,#FFFFFF)] font-semibold'
            : 'bg-transparent text-[var(--sidebar-icon,#334155)] font-normal hover:bg-[var(--sidebar-hover-background)] hover:text-[var(--sidebar-hover-text)]'
        } ${isCollapsed ? 'justify-center px-2.5' : ''}`;
      }}
    >
      {({ isActive }) => {
        const active = exact ? isActive : isActive || routeActive;
        return (
          <>
            {active && (
              <span
                aria-hidden="true"
                className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 rounded-r-full bg-[var(--sidebar-active-border,var(--color-secondary))]"
              />
            )}
            <Icon
              size={19}
              strokeWidth={active ? 2.1 : 1.9}
              style={active ? { color: 'var(--sidebar-active-text, #FFFFFF)' } : undefined}
              className={`shrink-0 transition-colors duration-150 ${
                active ? 'text-[var(--sidebar-active-text,#FFFFFF)]' : 'text-[var(--sidebar-icon,#334155)] group-hover:text-[var(--sidebar-hover-text)]'
              }`}
            />
            {!isCollapsed && (
              <span
                className="truncate flex-1 text-left flex items-center justify-between gap-2"
                style={active ? { color: 'var(--sidebar-active-text, #FFFFFF)' } : undefined}
              >
                <span className="truncate">{label}</span>
                {badgeCount > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums leading-none ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                    }`}
                  >
                    {badgeCount > 99 ? '99+' : badgeCount}
                  </span>
                )}
              </span>
            )}
          </>
        );
      }}
    </NavLink>
  );
}
