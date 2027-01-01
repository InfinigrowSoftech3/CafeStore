import {
  Bell,
  ChefHat,
  History,
  Layers,
  LogOut,
  MapPin,
  Monitor,
  SlidersHorizontal,
  ToggleRight,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { CafeLogo, getRoleLabel } from '@cafe/shared';
import { getStationLabel } from '../../utils/kdsConstants';
import KDSNavItem, { KDS_VIEW_ROUTES } from './KDSNavItem';

const NAV_ITEMS = [
  { id: 'kitchen-display', to: KDS_VIEW_ROUTES['kitchen-display'], label: 'Kitchen Display', icon: Monitor },
  { id: 'order-history', to: KDS_VIEW_ROUTES['order-history'], label: 'Order History', icon: History },
  { id: 'kitchen-stations', to: KDS_VIEW_ROUTES['kitchen-stations'], label: 'Kitchen Stations', icon: Layers },
  { id: 'menu-availability', to: KDS_VIEW_ROUTES['menu-availability'], label: 'Menu Availability', icon: ToggleRight },
  { id: 'notifications', to: KDS_VIEW_ROUTES.notifications, label: 'Notifications', icon: Bell },
  { id: 'kds-settings', to: KDS_VIEW_ROUTES['kds-settings'], label: 'KDS Settings', icon: SlidersHorizontal },
];

function SidebarBrandHeader({
  tenant,
  tenantName,
  tenantLogoUrl,
  branchName,
  stationLabel,
  onCloseMobile,
}) {
  const resolvedName = tenantName && tenantName !== 'Café' ? tenantName : 'Café';

  return (
    <div className="border-b border-[var(--theme-sidebar-border)] bg-[var(--theme-sidebar-background)] px-4 pt-4 pb-3.5 shrink-0">
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <CafeLogo tenant={tenant} logoUrl={tenantLogoUrl} name={resolvedName} size={42} />
          <div className="min-w-0">
            <div className="font-display text-sm font-bold tracking-tight text-[var(--theme-sidebar-foreground)] truncate">
              {resolvedName}
            </div>
            <div className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.18em] text-theme-primary-text">
              KITCHEN STATION
            </div>
          </div>
        </div>

        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close kitchen navigation"
            className="rounded-lg p-1.5 text-[var(--theme-sidebar-muted)] hover:bg-[var(--theme-sidebar-hover)] hover:text-[var(--theme-sidebar-hover-foreground)] cursor-pointer lg:hidden"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Assigned Branch & Station Context Pills */}
      <div className="mt-3 space-y-1.5 rounded-xl border border-theme-border bg-theme-background px-3 py-2">
        <div className="flex items-center gap-2 text-[11px] text-theme-text-primary">
          <MapPin size={12} className="shrink-0 text-theme-primary-text" />
          <span className="truncate font-semibold">{branchName || 'Main Branch'}</span>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-theme-text-secondary">
          <ChefHat size={12} className="shrink-0 text-theme-primary-text" />
          <span className="truncate font-medium">{stationLabel}</span>
        </div>
      </div>
    </div>
  );
}

function SidebarContent({
  tenant,
  tenantName,
  tenantLogoUrl,
  branchName,
  assignedStation,
  user,
  onLogout,
  isOnline,
  sseConnected,
  activeOrderCount,
  unreadAlertsCount,
  clock,
  onCloseMobile,
}) {
  const stationLabel = getStationLabel(assignedStation);
  const roleLabel = getRoleLabel(user);
  const initials = (user?.name || 'KS')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const formattedTime = clock.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  return (
    <div className="flex h-full flex-col bg-[var(--theme-sidebar-background)] text-[var(--theme-sidebar-foreground)] select-none">
      <SidebarBrandHeader
        tenant={tenant}
        tenantName={tenantName}
        tenantLogoUrl={tenantLogoUrl}
        branchName={branchName}
        stationLabel={stationLabel}
        onCloseMobile={onCloseMobile}
      />

      {/* Dedicated KDS Navigation */}
      <nav aria-label="Kitchen Display System navigation" className="flex-1 overflow-y-auto bg-[var(--theme-sidebar-background)] px-3 py-4 space-y-1 kds-scrollbar">
        <div className="px-3.5 pb-1.5 text-[10.5px] font-bold uppercase tracking-wider text-[var(--theme-sidebar-muted)]">
          Kitchen Operations
        </div>
        {NAV_ITEMS.map((item) => {
          const badgeValue =
            item.id === 'kitchen-display'
              ? activeOrderCount
              : item.id === 'notifications'
              ? unreadAlertsCount
              : 0;

          return (
            <KDSNavItem
              key={item.id}
              id={item.id}
              to={item.to}
              label={item.label}
              icon={item.icon}
              badgeValue={badgeValue}
              onNavigate={onCloseMobile}
            />
          );
        })}
      </nav>

      {/* Bottom Staff Profile, Status & Logout */}
      <div className="border-t border-[var(--theme-sidebar-border)] bg-[var(--theme-sidebar-background)] p-3.5 shrink-0 space-y-3">
        {/* Semantic Online / Offline & Stream Status Card */}
        <div
          className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 border ${
            !isOnline
              ? 'bg-theme-danger-bg border-theme-danger-border'
              : 'bg-theme-success-bg border-theme-success-border'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              {isOnline && (
                <span
                  className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                    sseConnected ? 'bg-theme-success' : 'bg-theme-warning'
                  }`}
                />
              )}
              <span
                className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                  !isOnline
                    ? 'bg-theme-danger'
                    : sseConnected
                    ? 'bg-theme-success'
                    : 'bg-theme-warning'
                }`}
              />
            </span>
            <span
              className={`text-[11px] font-semibold truncate ${
                !isOnline ? 'text-theme-danger-text' : 'text-theme-success-text'
              }`}
            >
              {!isOnline ? 'Offline' : sseConnected ? 'Online · Live' : 'Online · Syncing'}
            </span>
          </div>
          <span
            className={`text-[11px] font-mono font-semibold tabular-nums shrink-0 ${
              !isOnline ? 'text-theme-danger-text' : 'text-theme-success-text'
            }`}
          >
            {formattedTime}
          </span>
        </div>

        {/* Employee Info Card */}
        <div className="flex items-center gap-2.5 px-1">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-theme-primary text-theme-primary-foreground text-xs font-bold shadow-xs">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-[var(--theme-sidebar-foreground)] truncate">
              {user?.name || 'Kitchen Staff'}
            </div>
            <div className="text-[11px] text-[var(--theme-sidebar-muted)] truncate">
              {roleLabel} · {stationLabel}
            </div>
          </div>
        </div>

        {/* Sign Out Action */}
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 rounded-xl border border-theme-primary bg-theme-surface px-3 py-2 text-xs font-semibold text-theme-primary-text transition-colors duration-150 hover:bg-theme-primary-subtle cursor-pointer"
        >
          <LogOut size={14} className="text-theme-primary-text" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );
}

export default function KDSSidebar({
  mobileOpen,
  onCloseMobile,
  ...props
}) {
  return (
    <>
      {/* Desktop Fixed Theme-Aware Sidebar */}
      <aside className="hidden lg:flex lg:w-[272px] lg:shrink-0 lg:flex-col h-full bg-[var(--theme-sidebar-background)] border-r border-[var(--theme-sidebar-border)] z-20">
        <SidebarContent {...props} />
      </aside>

      {/* Mobile Drawer Sidebar */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={onCloseMobile}
              className="fixed inset-0 z-40 bg-[var(--theme-modal-overlay)] backdrop-blur-xs lg:hidden"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="fixed inset-y-0 left-0 z-50 w-72 bg-[var(--theme-sidebar-background)] border-r border-[var(--theme-sidebar-border)] shadow-2xl lg:hidden"
            >
              <SidebarContent {...props} onCloseMobile={onCloseMobile} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
