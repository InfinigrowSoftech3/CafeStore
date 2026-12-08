import { useState } from 'react';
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
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { CafeLogo, getRoleLabel } from '@cafe/shared';
import { getStationLabel } from '../../utils/kdsConstants';

const NAV_ITEMS = [
  { id: 'kitchen-display', label: 'Kitchen Display', icon: Monitor },
  { id: 'order-history', label: 'Order History', icon: History },
  { id: 'kitchen-stations', label: 'Kitchen Stations', icon: Layers },
  { id: 'menu-availability', label: 'Menu Availability', icon: ToggleRight },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'kds-settings', label: 'KDS Settings', icon: SlidersHorizontal },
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
    <div style={{ borderColor: 'var(--sidebar-border)' }} className="border-b px-4 pt-4 pb-3.5 shrink-0">
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <CafeLogo tenant={tenant} logoUrl={tenantLogoUrl} name={resolvedName} size={44} />
          <div className="min-w-0">
            <div className="font-display text-sm font-extrabold tracking-tight text-white truncate">
              {resolvedName}
            </div>
            <div style={{ color: 'var(--accent)' }} className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.2em]">
              KITCHEN STATION
            </div>
          </div>
        </div>

        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close kitchen navigation"
            className="rounded-lg p-1.5 text-white/75 hover:bg-white/10 hover:text-white cursor-pointer lg:hidden"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Assigned Branch & Station Context Pills */}
      <div
        style={{ backgroundColor: 'var(--sidebar-secondary-bg)', borderColor: 'var(--sidebar-border)' }}
        className="mt-3 space-y-1.5 rounded-xl border px-3 py-2"
      >
        <div className="flex items-center gap-2 text-[11px] text-white/90">
          <MapPin size={12} style={{ color: 'var(--secondary)' }} className="shrink-0" />
          <span className="truncate font-semibold">{branchName || 'Main Branch'}</span>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-white/85">
          <ChefHat size={12} style={{ color: 'var(--accent)' }} className="shrink-0" />
          <span className="truncate font-medium">{stationLabel}</span>
        </div>
      </div>
    </div>
  );
}

function SidebarContent({
  activeView,
  onSelectView,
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
    <div
      style={{ background: 'linear-gradient(180deg, var(--sidebar-bg) 0%, var(--sidebar-secondary-bg) 100%)' }}
      className="flex h-full flex-col text-white select-none"
    >
      <SidebarBrandHeader
        tenant={tenant}
        tenantName={tenantName}
        tenantLogoUrl={tenantLogoUrl}
        branchName={branchName}
        stationLabel={stationLabel}
        onCloseMobile={onCloseMobile}
      />

      {/* Dedicated KDS Navigation */}
      <nav aria-label="Kitchen Display System navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1 kds-scrollbar">
        <div className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#DCFCE7]/50">
          Kitchen Operations
        </div>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          const badgeValue =
            item.id === 'kitchen-display'
              ? activeOrderCount
              : item.id === 'notifications'
              ? unreadAlertsCount
              : 0;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectView(item.id);
                onCloseMobile?.();
              }}
              aria-current={isActive ? 'page' : undefined}
              style={
                isActive
                  ? { backgroundColor: 'var(--sidebar-active-bg)', color: 'var(--sidebar-active-text)' }
                  : { color: 'var(--sidebar-text-muted)' }
              }
              className={`relative w-full flex items-center justify-between gap-2.5 rounded-xl px-3.5 py-2.5 text-sm transition-all duration-200 cursor-pointer ${
                isActive
                  ? 'font-semibold shadow-xs'
                  : 'font-medium hover:bg-white/10 hover:text-white'
              }`}
            >
              {isActive && (
                <span style={{ backgroundColor: 'var(--sidebar-active-border)' }} className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 rounded-r-full" />
              )}
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  size={18}
                  style={isActive ? { color: 'var(--sidebar-active-text)' } : undefined}
                  className={isActive ? 'shrink-0' : 'opacity-80 shrink-0'}
                />
                <span className="truncate">{item.label}</span>
              </span>

              {badgeValue > 0 && (
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold tabular-nums ${
                    item.id === 'notifications'
                      ? 'bg-amber-400 text-[#102A20]'
                      : isActive
                      ? 'bg-[#22C55E] text-[#043B27]'
                      : 'bg-white/15 text-white'
                  }`}
                >
                  {badgeValue > 99 ? '99+' : badgeValue}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Staff Profile, Status & Logout */}
      <div className="border-t border-white/10 p-3.5 shrink-0 space-y-3 bg-[#032F1F]/70">
        {/* Online / Offline & Stream Status */}
        <div className="flex items-center justify-between gap-2 rounded-xl bg-white/5 px-3 py-2 border border-white/10">
          <div className="flex items-center gap-2 min-w-0">
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              {isOnline && (
                <span
                  className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                    sseConnected ? 'bg-[#22C55E]' : 'bg-amber-400'
                  }`}
                />
              )}
              <span
                className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                  !isOnline
                    ? 'bg-[#EF4444]'
                    : sseConnected
                    ? 'bg-[#22C55E]'
                    : 'bg-amber-400'
                }`}
              />
            </span>
            <span className="text-[11px] font-semibold text-white truncate">
              {!isOnline ? 'Offline' : sseConnected ? 'Online · Live' : 'Online · Syncing'}
            </span>
          </div>
          <span className="text-[11px] font-mono text-[#DCFCE7]/85 tabular-nums shrink-0">
            {formattedTime}
          </span>
        </div>

        {/* Employee Info Card */}
        <div className="flex items-center gap-2.5 px-1">
          <div
            style={{ backgroundColor: 'var(--secondary)', color: 'var(--secondary-foreground)' }}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/25 text-xs font-extrabold"
          >
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-white truncate">
              {user?.name || 'Kitchen Staff'}
            </div>
            <div className="text-[11px] text-[#DCFCE7]/75 truncate">
              {roleLabel} · {stationLabel}
            </div>
          </div>
        </div>

        {/* Logout Action */}
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs font-bold text-red-100 transition hover:bg-red-500/20 hover:text-white cursor-pointer"
        >
          <LogOut size={14} />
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
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:flex lg:w-[272px] lg:shrink-0 lg:flex-col h-full border-r border-white/10 shadow-xl z-20">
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
              onClick={onCloseMobile}
              className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs lg:hidden"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="fixed inset-y-0 left-0 z-50 w-72 shadow-2xl lg:hidden"
            >
              <SidebarContent {...props} onCloseMobile={onCloseMobile} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
