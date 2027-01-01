import { NavLink } from 'react-router-dom';
import { ChevronDown, LogOut } from 'lucide-react';

export default function ProfileSection({
  user,
  isCollapsed = false,
  onNavigate,
  onLogout,
}) {
  const roleLabel = (user?.role || 'OWNER').toUpperCase();
  const initial = user?.name?.charAt(0)?.toUpperCase() || 'A';

  return (
    <div className="bg-[var(--theme-sidebar-background)] border-t border-[var(--theme-sidebar-border)] p-3.5 shrink-0 space-y-2.5">
      <NavLink
        to="/profile"
        onClick={onNavigate}
        title={isCollapsed ? `${user?.name || 'Admin'} (${roleLabel})` : undefined}
        className={({ isActive }) =>
          `flex items-center gap-3 rounded-xl p-2 transition-colors duration-150 group border ${
            isActive
              ? 'bg-theme-primary-subtle border-theme-primary-border text-theme-text-primary'
              : 'bg-[var(--theme-sidebar-background)] border-transparent hover:bg-[var(--theme-sidebar-hover)] hover:border-theme-primary-border'
          } ${isCollapsed ? 'justify-center p-1.5' : ''}`
        }
      >
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-theme-primary text-theme-primary-foreground font-bold text-sm shadow-xs">
          {initial}
        </div>

        {!isCollapsed && (
          <div className="min-w-0 flex-1 truncate">
            <div className="flex items-center justify-between gap-1.5 truncate">
              <span className="truncate text-[13.5px] font-semibold text-theme-text-primary">
                {user?.name || 'Staff'}
              </span>
              <span className="shrink-0 rounded-md bg-theme-primary-subtle border border-theme-primary-border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-theme-primary-text leading-none">
                {roleLabel}
              </span>
            </div>
            <div className="truncate text-[11px] text-theme-text-secondary mt-0.5">
              {user?.email || ''}
            </div>
          </div>
        )}

        {!isCollapsed && (
          <ChevronDown
            size={15}
            className="text-theme-text-secondary group-hover:text-theme-primary-text transition-colors duration-150 shrink-0"
          />
        )}
      </NavLink>

      <button
        type="button"
        onClick={onLogout}
        title={isCollapsed ? 'Sign Out' : undefined}
        className={`w-full flex items-center justify-center gap-2 rounded-xl py-2.5 px-3 border border-theme-primary bg-[var(--theme-sidebar-background)] hover:bg-[var(--theme-sidebar-hover)] text-theme-primary-text text-xs font-semibold transition-colors duration-150 cursor-pointer ${
          isCollapsed ? 'px-0' : ''
        }`}
      >
        <LogOut size={15} className="shrink-0 text-theme-primary-text" />
        {!isCollapsed && <span>Sign Out</span>}
      </button>
    </div>
  );
}
