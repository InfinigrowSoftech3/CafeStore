import { NavLink } from 'react-router-dom';
import {
  Bell,
  ChevronRight,
  ExternalLink,
  Menu,
  Monitor,
  RefreshCw,
  Search,
  Store,
} from 'lucide-react';
import CustomSelect from '../common/CustomSelect';

export default function AdminHeader({
  title,
  resolvedCafeName,
  tenantSlug,
  customerUrl,
  posHref,
  canAccessPos,
  onOpenCommandPalette,
  authorizedCafes = [],
  currentTenantId,
  onCafeSwitch,
  branches = [],
  selectedBranchId,
  onBranchChange,
  isOnline,
  pendingOrdersCount = 0,
  onRefresh,
  refreshing = false,
  onOpenMobileMenu,
}) {
  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-2 bg-[var(--header-bg,#FFFFFF)] border-b border-[var(--color-border,#E5E7EB)] px-4 sm:px-5 md:px-6 shadow-[0_1px_2px_rgba(17,24,39,0.03)]">
      {/* Left: Mobile Menu Button + Breadcrumb & Page Title */}
      <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="inline-flex md:hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] text-[var(--sidebar-icon,#334155)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary)] hover:border-[var(--color-primary-border)] transition-colors duration-150 cursor-pointer"
        >
          <Menu size={18} />
        </button>

        <div className="min-w-0">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1 truncate text-[10px] sm:text-[11px] font-semibold text-[var(--color-text-secondary,#64748B)] uppercase tracking-wider"
          >
            <NavLink
              to="/dashboard"
              className="truncate hover:text-[var(--color-primary)] transition-colors duration-150"
            >
              {resolvedCafeName}
            </NavLink>
            <ChevronRight size={11} className="hidden sm:inline shrink-0 text-[var(--color-text-muted,#94A3B8)]" />
            <span className="hidden sm:inline truncate text-[var(--color-primary)]">{title}</span>
          </nav>
          <h1 className="min-w-0 truncate text-base sm:text-lg font-bold text-[var(--color-text-primary,#111827)] leading-tight tracking-tight">
            {title}
          </h1>
        </div>
      </div>

      {/* Right Action Cluster (uniform h-9 controls) */}
      <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
        {/* Storefront Button */}
        <a
          href={`${customerUrl}/menu?cafe=${tenantSlug || ''}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] px-2.5 sm:px-3 text-xs font-semibold text-[var(--color-primary)] hover:brightness-95 transition-all duration-150"
          title="Open Live Customer Ordering Storefront in new tab"
        >
          <ExternalLink size={13} className="text-[var(--color-primary)] shrink-0" />
          <span className="hidden sm:inline">Storefront</span>
          <span className="sm:hidden text-[10px] font-semibold">Store</span>
        </a>

        {/* Search Field / ⌘K Trigger */}
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="hidden sm:inline-flex items-center justify-between gap-2 h-9 px-2.5 lg:px-3 rounded-xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] text-[var(--color-text-secondary,#64748B)] hover:text-[var(--color-text-primary,#111827)] hover:border-[var(--color-primary)] hover:bg-[var(--color-background)] text-xs font-medium transition-colors duration-150 cursor-pointer"
          title="Search pages & quick actions (⌘K)"
        >
          <span className="flex items-center gap-2">
            <Search size={14} className="shrink-0 text-[var(--color-text-secondary,#64748B)]" />
            <span className="hidden lg:inline">Search...</span>
          </span>
          <kbd className="hidden lg:inline ml-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-[var(--color-text-secondary,#64748B)] font-mono bg-[var(--color-background)] border border-[var(--color-border,#E5E7EB)]">
            ⌘K
          </kbd>
        </button>

        {/* Authorized Multi-Café Switcher */}
        {authorizedCafes.length > 1 && (
          <div className="hidden md:block">
            <CustomSelect
              value={String(currentTenantId || '')}
              onChange={(val) => onCafeSwitch(typeof val === 'object' ? val.target.value : val)}
              options={authorizedCafes.map((c) => ({
                value: String(c.id),
                label: c.name,
                dot: 'bg-[var(--color-primary)]',
              }))}
              icon={Store}
              className="h-9 min-h-[36px] bg-[var(--color-surface,#FFFFFF)] border-[var(--color-border,#E5E7EB)] text-[var(--color-text-primary,#111827)] max-w-[180px]"
              title="Switch Authorized Café"
            />
          </div>
        )}

        {/* Branch Switcher */}
        {branches.length > 0 && (
          <div className="hidden md:block">
            <CustomSelect
              value={selectedBranchId}
              onChange={(val) => onBranchChange(typeof val === 'object' ? val.target.value : val)}
              options={branches.map((b) => ({
                value: b._id,
                label: `${b.name} (${b.code})${b.isMain ? ' · Main' : ''}`,
                dot: b.isMain ? 'bg-[var(--color-primary)]' : 'bg-[var(--color-secondary)]',
              }))}
              icon={Store}
              className="h-9 min-h-[36px] bg-[var(--color-surface,#FFFFFF)] border-[var(--color-border,#E5E7EB)] text-[var(--color-text-primary,#111827)] max-w-[205px]"
              title="Switch Branch Outlet"
            />
          </div>
        )}

        {/* Semantic Online Indicator */}
        <div
          className={`hidden sm:inline-flex h-9 items-center gap-1.5 px-3 rounded-xl text-xs font-semibold border ${
            isOnline
              ? 'bg-[var(--success-bg,#DCFCE7)] text-[var(--success-text,#166534)] border-[var(--success-border,#86EFAC)]'
              : 'bg-red-50 text-red-700 border-red-200 animate-pulse'
          }`}
          title={isOnline ? 'Online: System synced in real-time' : 'Offline mode'}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              isOnline ? 'bg-[#16A34A]' : 'bg-red-500 animate-ping'
            }`}
          />
          <span className="text-[11px] tracking-wide">{isOnline ? 'Online' : 'Offline'}</span>
        </div>

        {/* Notification Bell */}
        <NavLink
          to="/orders"
          className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] text-[var(--sidebar-icon,#334155)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary)] hover:border-[var(--color-primary-border)] transition-colors duration-150"
          title={`${pendingOrdersCount} pending orders`}
          aria-label="Pending order notifications"
        >
          <Bell size={16} />
          {pendingOrdersCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[9px] font-semibold text-white tabular-nums">
              {pendingOrdersCount > 99 ? '99+' : pendingOrdersCount}
            </span>
          )}
        </NavLink>

        {/* Open POS CTA */}
        {canAccessPos && (
          <a
            href={posHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] px-3.5 text-xs font-semibold text-[var(--color-primary-foreground,#FFFFFF)] shadow-xs transition-colors duration-150"
            title="Launch Fast POS Terminal"
          >
            <Monitor size={14} className="shrink-0" />
            <span className="hidden sm:inline">Open POS</span>
            <span className="sm:hidden">POS</span>
          </a>
        )}

        {/* Refresh Button */}
        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          title="Refresh admin data"
          aria-label="Refresh admin data"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] text-[var(--sidebar-icon,#334155)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary)] hover:border-[var(--color-primary-border)] disabled:cursor-wait transition-colors duration-150 cursor-pointer"
        >
          <RefreshCw size={14} className={refreshing ? 'animate-spin text-[var(--color-primary)]' : ''} />
        </button>
      </div>
    </header>
  );
}
