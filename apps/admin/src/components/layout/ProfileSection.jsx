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
    <div className="bg-[var(--sidebar-background,#FFFFFF)] border-t border-[var(--color-border,#E5E7EB)] p-3.5 shrink-0 space-y-2.5">
      <NavLink
        to="/profile"
        onClick={onNavigate}
        title={isCollapsed ? `${user?.name || 'Admin'} (${roleLabel})` : undefined}
        className={({ isActive }) =>
          `flex items-center gap-3 rounded-xl p-2 transition-colors duration-150 group border ${
            isActive
              ? 'bg-[var(--color-primary-soft)] border-[var(--color-primary-border)] text-[var(--color-text-primary,#111827)]'
              : 'bg-[var(--sidebar-background,#FFFFFF)] border-transparent hover:bg-[var(--sidebar-hover-background)] hover:border-[var(--color-primary-border)]'
          } ${isCollapsed ? 'justify-center p-1.5' : ''}`
        }
      >
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary)] text-[var(--color-primary-foreground,#FFFFFF)] font-bold text-sm shadow-xs">
          {initial}
        </div>

        {!isCollapsed && (
          <div className="min-w-0 flex-1 truncate">
            <div className="flex items-center justify-between gap-1.5 truncate">
              <span className="truncate text-[13.5px] font-semibold text-[var(--color-text-primary,#111827)]">
                {user?.name || 'Staff'}
              </span>
              <span className="shrink-0 rounded-md bg-[var(--color-primary-soft)] border border-[var(--color-primary-border)] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[var(--color-primary)] leading-none">
                {roleLabel}
              </span>
            </div>
            <div className="truncate text-[11px] text-[var(--color-text-secondary,#64748B)] mt-0.5">
              {user?.email || ''}
            </div>
          </div>
        )}

        {!isCollapsed && (
          <ChevronDown
            size={15}
            className="text-[var(--color-text-secondary,#64748B)] group-hover:text-[var(--color-primary)] transition-colors duration-150 shrink-0"
          />
        )}
      </NavLink>

      <button
        type="button"
        onClick={onLogout}
        title={isCollapsed ? 'Sign Out' : undefined}
        className={`w-full flex items-center justify-center gap-2 rounded-xl py-2.5 px-3 border border-[var(--color-primary)] bg-[var(--sidebar-background,#FFFFFF)] hover:bg-[var(--sidebar-hover-background)] text-[var(--color-primary)] text-xs font-semibold transition-colors duration-150 cursor-pointer ${
          isCollapsed ? 'px-0' : ''
        }`}
      >
        <LogOut size={15} className="shrink-0 text-[var(--color-primary)]" />
        {!isCollapsed && <span>Sign Out</span>}
      </button>
    </div>
  );
}
