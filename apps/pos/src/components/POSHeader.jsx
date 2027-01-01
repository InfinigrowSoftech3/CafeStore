import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Clock,
  ExternalLink,
  LogOut,
  Maximize2,
  Menu,
  Minimize2,
  PauseCircle,
  QrCode,
  RefreshCw,
  Settings,
  Store,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { CafeLogo, getAccessToken } from '@cafe/shared';
import { env } from '../config/env';
import ServiceModeSelector from './pos/ServiceModeSelector';

export default function POSHeader({
  tenant,
  user,
  orderType = 'counter',
  tableNumber = '',
  onSelectOrderMode,
  onOpenTables,
  isOnline = true,
  pendingSyncCount = 0,
  syncingOffline = false,
  onSyncOffline,
  heldOrdersCount = 0,
  isFullscreen = false,
  onToggleFullscreen,
  onOpenNotifications,
  onOpenHeldOrders,
  onOpenScanQr,
  onOpenSettings,
  onToggleMobileSidebar,
  onLogout,
}) {
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const menuRef = useRef(null);

  const isManagerOrOwner = ['owner', 'manager'].includes(user?.role);
  const token = getAccessToken();
  const kdsUrl = env.kdsUrl
    ? `${env.kdsUrl}${token ? `?sso=${encodeURIComponent(token)}` : ''}`
    : null;
  const adminUrl = env.adminUrl
    ? `${env.adminUrl}${token ? `?sso=${encodeURIComponent(token)}` : ''}`
    : null;

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const cafeName = (tenant?.name && tenant.name !== 'Café')
    ? tenant.name
    : user?.tenantName || 'Café';
  const branchName = (tenant?.id ? sessionStorage.getItem(`pos:branchName:${tenant.id}`) : null) || 'Main Branch';
  const alertCount = heldOrdersCount + pendingSyncCount;

  return (
    <header className="relative z-30 shrink-0 bg-[var(--header-bg,#FFFFFF)] border-b border-[var(--color-border,#E5E7EB)] px-3 py-2 sm:px-5 select-none shadow-[0_1px_2px_rgba(17,24,39,0.03)]">
      <div className="flex min-h-[48px] items-center justify-between gap-3">
        {/* Left: Logo, Dynamic Café Name, Branch */}
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onToggleMobileSidebar}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] text-[var(--sidebar-icon,#334155)] transition hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary)] hover:border-[var(--color-primary-border)] lg:hidden touch-press cursor-pointer"
            aria-label="Toggle navigation menu"
          >
            <Menu size={19} />
          </button>

          <CafeLogo tenant={tenant} logoUrl={tenant?.logoUrl} name={cafeName} size={40} />

          <div className="min-w-0 leading-tight">
            <div className="flex items-center gap-2">
              <span className="font-display text-base font-bold tracking-tight text-[var(--color-text-primary,#111827)] sm:text-lg truncate">
                {cafeName} POS
              </span>
              <span className="hidden xl:inline-flex items-center rounded-full border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-primary)] truncate max-w-[140px]">
                {branchName}
              </span>
            </div>
            <p className="truncate text-[11px] font-medium text-[var(--color-text-secondary,#64748B)]">
              {tenant?.tagline || `${branchName} · Point of Sale`}
            </p>
          </div>
        </div>

        {/* Center: 4 Service Mode Buttons (Desktop) */}
        <div className="hidden lg:flex items-center justify-center">
          <ServiceModeSelector
            orderType={orderType}
            onSelectMode={onSelectOrderMode}
            tableNumber={tableNumber}
            onOpenTables={onOpenTables}
          />
        </div>

        {/* Right: Connection Status, Notifications, Fullscreen, Store Profile */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Live Connection Indicator / Offline Sync */}
          {pendingSyncCount > 0 ? (
            <button
              type="button"
              onClick={onSyncOffline}
              disabled={syncingOffline || !isOnline}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-2.5 text-xs font-bold text-amber-800 transition hover:bg-amber-100 cursor-pointer"
              title="Sync queued offline orders"
            >
              <RefreshCw size={13} className={syncingOffline ? 'animate-spin' : ''} />
              <span>{pendingSyncCount} Sync</span>
            </button>
          ) : !isOnline ? (
            <div
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-2.5 text-[11px] font-bold text-[#EF4444]"
              title="Offline mode active"
            >
              <WifiOff size={13} />
              <span className="hidden sm:inline">Offline</span>
            </div>
          ) : (
            <div
              className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--success-border,#86EFAC)] bg-[var(--success-bg,#DCFCE7)] px-3 text-[11px] font-semibold text-[var(--success-text,#166534)]"
              title="Live connection active"
            >
              <span className="h-2 w-2 rounded-full bg-[#16A34A]" />
              <Wifi size={13} className="text-[#16A34A]" />
              <span>Live</span>
            </div>
          )}

          {/* Scan QR Quick Button */}
          <button
            type="button"
            onClick={onOpenScanQr}
            aria-label="Scan table QR"
            title="Scan Table or Customer QR"
            className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] px-2.5 text-xs font-semibold text-[var(--color-text-primary,#111827)] transition hover:border-[var(--color-primary-border)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary)] cursor-pointer"
          >
            <QrCode size={15} className="text-[var(--color-primary)]" />
            <span className="hidden xl:inline">Scan QR</span>
          </button>

          {/* Notification Icon */}
          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label="Notifications and recent orders"
            title="Recent Orders & Station Alerts"
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] text-[var(--sidebar-icon,#334155)] transition hover:border-[var(--color-primary-border)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary)] cursor-pointer"
          >
            <Bell size={16} />
            {alertCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--color-primary)] px-1 text-[9px] font-bold text-[var(--color-primary-foreground,#FFFFFF)]">
                {alertCount}
              </span>
            )}
          </button>

          {/* Fullscreen Button */}
          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            title={isFullscreen ? 'Exit Fullscreen' : 'POS Fullscreen Mode'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] text-[var(--sidebar-icon,#334155)] transition hover:border-[var(--color-primary-border)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary)] cursor-pointer"
          >
            {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>

          {/* Cafe / Store Profile Button & Menu */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setProfileMenuOpen((prev) => !prev)}
              aria-expanded={profileMenuOpen}
              aria-label="Cafe store profile menu"
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] px-2.5 text-xs font-semibold text-[var(--color-primary)] transition hover:brightness-95 cursor-pointer"
            >
              <Store size={15} className="text-[var(--color-primary)] shrink-0" />
              <span className="hidden md:inline max-w-[100px] truncate">
                {user?.name?.split(' ')[0] || 'Staff'}
              </span>
            </button>

            {profileMenuOpen && (
              <div className="absolute right-0 top-full mt-2 w-56 rounded-2xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] p-2 shadow-lg z-50 text-xs">
                <div className="border-b border-[var(--color-border,#E5E7EB)] px-3 py-2 mb-1">
                  <div className="font-bold text-[var(--color-text-primary,#111827)] truncate">
                    {user?.name || user?.email || 'POS Staff'}
                  </div>
                  <div className="text-[11px] font-medium text-[var(--color-text-secondary,#64748B)] capitalize">
                    {user?.role || 'cashier'} · {cafeName}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    onOpenScanQr?.();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 font-semibold text-[var(--color-text-primary,#111827)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary)] cursor-pointer"
                >
                  <QrCode size={14} className="text-[var(--color-primary)]" />
                  <span>Scan Table QR</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    onOpenHeldOrders?.();
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 font-semibold text-[#111827] hover:bg-[#ECFDF5] hover:text-[#047857] cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <PauseCircle size={14} className="text-[#047857]" />
                    <span>Held Orders</span>
                  </span>
                  {heldOrdersCount > 0 && (
                    <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-bold text-[#047857]">
                      {heldOrdersCount}
                    </span>
                  )}
                </button>

                {kdsUrl && (
                  <a
                    href={kdsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 font-semibold text-[#111827] hover:bg-[#ECFDF5] hover:text-[#047857]"
                  >
                    <span className="flex items-center gap-2.5">
                      <Clock size={14} className="text-[#047857]" />
                      <span>Kitchen Display (KDS)</span>
                    </span>
                    <ExternalLink size={12} className="text-[#64748B]" />
                  </a>
                )}

                {isManagerOrOwner && adminUrl && (
                  <a
                    href={adminUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 font-semibold text-[#111827] hover:bg-[#ECFDF5] hover:text-[#047857]"
                  >
                    <span className="flex items-center gap-2.5">
                      <Store size={14} className="text-[#047857]" />
                      <span>Admin Back-Office</span>
                    </span>
                    <ExternalLink size={12} className="text-[#64748B]" />
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    onOpenSettings?.();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 font-semibold text-[#111827] hover:bg-[#ECFDF5] hover:text-[#047857] cursor-pointer"
                >
                  <Settings size={14} className="text-[#047857]" />
                  <span>Station Settings</span>
                </button>

                <div className="my-1 border-t border-[#E5E7EB]" />

                <button
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    onLogout?.();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 font-semibold text-[#EF4444] hover:bg-red-50 cursor-pointer"
                >
                  <LogOut size={14} />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
