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
import { getAccessToken } from '@cafe/shared';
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

  const showCafeTag = tenant?.name && tenant.name !== 'Café';
  const alertCount = heldOrdersCount + pendingSyncCount;

  return (
    <header className="relative z-30 shrink-0 border-b border-[#DCE8DF] bg-white px-3 py-2 sm:px-5 select-none">
      <div className="flex min-h-[48px] items-center justify-between gap-3">
        {/* Left: Logo, Brand Name, Subtitle */}
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onToggleMobileSidebar}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DCE8DF] bg-white text-[#102A20] transition hover:border-[#087443]/40 hover:bg-[#F4F8F5] lg:hidden touch-press cursor-pointer"
            aria-label="Toggle navigation menu"
          >
            <Menu size={19} />
          </button>

          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-[#064E35] to-[#087443] text-white shadow-xs">
            <img
              src={tenant?.logoUrl || '/logo.png'}
              alt="CafeStore logo"
              className="h-7 w-7 object-contain"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          </div>

          <div className="min-w-0 leading-tight">
            <div className="flex items-center gap-2">
              <span className="font-display text-base font-extrabold tracking-tight text-[#102A20] sm:text-lg">
                CafeStore
              </span>
              {showCafeTag && (
                <span className="hidden xl:inline-flex items-center rounded-full border border-[#22C55E]/30 bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-bold text-[#064E35] truncate max-w-[130px]">
                  {tenant.name}
                </span>
              )}
            </div>
            <p className="truncate text-[11px] font-medium text-[#64748B]">
              POS &amp; Cafe Management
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
              className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-full border border-[#22C55E]/30 bg-[#DCFCE7] px-3 text-[11px] font-bold text-[#064E35]"
              title="Live connection active"
            >
              <span className="h-2 w-2 rounded-full bg-[#22C55E]" />
              <Wifi size={13} className="text-[#087443]" />
              <span>Live</span>
            </div>
          )}

          {/* Scan QR Quick Button */}
          <button
            type="button"
            onClick={onOpenScanQr}
            aria-label="Scan table QR"
            title="Scan Table or Customer QR"
            className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#DCE8DF] bg-white px-2.5 text-xs font-semibold text-[#102A20] transition hover:border-[#087443]/40 hover:bg-[#F4F8F5] hover:text-[#064E35] cursor-pointer"
          >
            <QrCode size={15} className="text-[#087443]" />
            <span className="hidden xl:inline">Scan QR</span>
          </button>

          {/* Notification Icon */}
          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label="Notifications and recent orders"
            title="Recent Orders & Station Alerts"
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#DCE8DF] bg-white text-[#102A20] transition hover:border-[#087443]/40 hover:bg-[#F4F8F5] hover:text-[#064E35] cursor-pointer"
          >
            <Bell size={16} />
            {alertCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#064E35] px-1 text-[9px] font-extrabold text-white">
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
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#DCE8DF] bg-white text-[#102A20] transition hover:border-[#087443]/40 hover:bg-[#F4F8F5] hover:text-[#064E35] cursor-pointer"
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
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-[#DCE8DF] bg-[#DCFCE7]/60 px-2.5 text-xs font-bold text-[#064E35] transition hover:border-[#087443]/50 hover:bg-[#DCFCE7] cursor-pointer"
            >
              <Store size={15} className="text-[#064E35] shrink-0" />
              <span className="hidden md:inline max-w-[100px] truncate">
                {user?.name?.split(' ')[0] || 'Staff'}
              </span>
            </button>

            {profileMenuOpen && (
              <div className="absolute right-0 top-full mt-2 w-56 rounded-2xl border border-[#DCE8DF] bg-white p-2 shadow-lg z-50 text-xs">
                <div className="border-b border-[#DCE8DF] px-3 py-2 mb-1">
                  <div className="font-bold text-[#102A20] truncate">
                    {user?.name || user?.email || 'POS Staff'}
                  </div>
                  <div className="text-[11px] font-medium text-[#64748B] capitalize">
                    {user?.role || 'cashier'} · {tenant?.name || 'CafeStore'}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    onOpenScanQr?.();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 font-semibold text-[#102A20] hover:bg-[#F4F8F5] hover:text-[#064E35] cursor-pointer"
                >
                  <QrCode size={14} className="text-[#087443]" />
                  <span>Scan Table QR</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    onOpenHeldOrders?.();
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 font-semibold text-[#102A20] hover:bg-[#F4F8F5] hover:text-[#064E35] cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <PauseCircle size={14} className="text-[#087443]" />
                    <span>Held Orders</span>
                  </span>
                  {heldOrdersCount > 0 && (
                    <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-bold text-[#064E35]">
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
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 font-semibold text-[#102A20] hover:bg-[#F4F8F5] hover:text-[#064E35]"
                  >
                    <span className="flex items-center gap-2.5">
                      <Clock size={14} className="text-[#087443]" />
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
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 font-semibold text-[#102A20] hover:bg-[#F4F8F5] hover:text-[#064E35]"
                  >
                    <span className="flex items-center gap-2.5">
                      <Store size={14} className="text-[#087443]" />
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
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 font-semibold text-[#102A20] hover:bg-[#F4F8F5] hover:text-[#064E35] cursor-pointer"
                >
                  <Settings size={14} className="text-[#087443]" />
                  <span>Station Settings</span>
                </button>

                <div className="my-1 border-t border-[#DCE8DF]" />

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
