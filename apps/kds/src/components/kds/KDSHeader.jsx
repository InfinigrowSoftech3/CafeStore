import { useState, useRef, useEffect } from 'react';
import {
  Bell,
  ChefHat,
  ChevronDown,
  LogOut,
  MapPin,
  Maximize2,
  Menu,
  Minimize2,
  RefreshCw,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { getRoleLabel } from '@cafe/shared';
import { getStationLabel } from '../../utils/kdsConstants';

const VIEW_TITLES = {
  'kitchen-display': 'Kitchen Display',
  'order-history': 'Order History',
  'kitchen-stations': 'Kitchen Stations',
  'menu-availability': 'Menu Availability',
  notifications: 'Kitchen Notifications',
  'kds-settings': 'KDS Settings',
};

export default function KDSHeader({
  activeView,
  onSelectView,
  tenantName = '',
  branchName,
  assignedStation,
  audioEnabled,
  onToggleAudio,
  isFullscreen,
  onToggleFullscreen,
  loading,
  onRefresh,
  onOpenMobileMenu,
  user,
  onLogout,
  isOnline,
  sseConnected,
  unreadAlertsCount = 0,
}) {
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const roleLabel = getRoleLabel(user);
  const stationLabel = getStationLabel(assignedStation);
  const initials = (user?.name || 'KDS')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[var(--theme-header-border)] bg-[var(--theme-header-background)] text-[var(--theme-header-foreground)] px-4 shadow-[0_1px_2px_rgba(17,24,39,0.03)] sm:px-6">
      {/* Left: Mobile Trigger + View Title + LIVE Badge + Context */}
      <div className="flex items-center gap-3 min-w-0">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open kitchen sidebar menu"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-theme-border bg-theme-surface text-theme-text-secondary transition hover:bg-theme-primary-subtle hover:text-theme-primary-text hover:border-theme-primary-border cursor-pointer lg:hidden"
          >
            <Menu size={18} />
          </button>
        )}

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="font-display text-sm font-bold tracking-tight text-theme-text-primary truncate sm:text-base">
              {tenantName
                ? `${tenantName} · ${VIEW_TITLES[activeView] || 'Kitchen Display'}`
                : VIEW_TITLES[activeView] || 'Kitchen Display'}
            </h1>
            <span
              className={`hidden sm:inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                !isOnline
                  ? 'border-theme-danger-border bg-theme-danger-bg text-theme-danger-text'
                  : sseConnected
                  ? 'border-theme-success-border bg-theme-success-bg text-theme-success-text'
                  : 'border-theme-warning-border bg-theme-warning-bg text-theme-warning-text'
              }`}
            >
              {isOnline ? (
                <Wifi size={10} className={sseConnected ? 'text-theme-success' : 'text-theme-warning-text'} />
              ) : (
                <WifiOff size={10} />
              )}
              {!isOnline ? 'Offline' : sseConnected ? 'LIVE' : 'Syncing'}
            </span>
          </div>

          <div className="hidden md:flex items-center gap-3 text-[11px] font-medium text-theme-text-secondary">
            <span className="inline-flex items-center gap-1 truncate">
              <MapPin size={11} className="text-theme-primary-text" />
              {branchName || 'Main Branch'}
            </span>
            <span className="text-theme-border-strong">•</span>
            <span className="inline-flex items-center gap-1 truncate text-theme-primary-text font-semibold">
              <ChefHat size={11} className="text-theme-primary-text" />
              {stationLabel}
            </span>
          </div>
        </div>
      </div>

      {/* Right: Kitchen Controls */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Notifications Shortcut */}
        <button
          type="button"
          onClick={() => onSelectView('notifications')}
          aria-label="Open kitchen notifications"
          className={`relative flex h-9 w-9 items-center justify-center rounded-xl border transition-colors duration-150 cursor-pointer ${
            activeView === 'notifications'
              ? 'border-theme-primary bg-theme-primary text-theme-primary-foreground'
              : 'border-theme-border bg-theme-surface text-theme-text-secondary hover:border-theme-primary-border hover:bg-theme-primary-subtle hover:text-theme-primary-text'
          }`}
        >
          <Bell size={16} />
          {unreadAlertsCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-theme-warning px-1 text-[9px] font-extrabold text-stone-950">
              {unreadAlertsCount > 9 ? '9+' : unreadAlertsCount}
            </span>
          )}
        </button>

        {/* Sound Toggle */}
        <button
          type="button"
          onClick={onToggleAudio}
          aria-label={audioEnabled ? 'Mute sound alerts' : 'Enable sound alerts'}
          className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors duration-150 cursor-pointer ${
            audioEnabled
              ? 'border-theme-primary-border bg-theme-primary-subtle text-theme-primary-text hover:brightness-95'
              : 'border-theme-border bg-theme-surface text-theme-text-secondary hover:border-theme-primary-border hover:bg-theme-primary-subtle hover:text-theme-primary-text'
          }`}
        >
          {audioEnabled ? (
            <Volume2 size={15} className="text-theme-primary-text" />
          ) : (
            <VolumeX size={15} className="text-theme-text-secondary" />
          )}
          <span className="hidden sm:inline">{audioEnabled ? 'Sound On' : 'Sound Off'}</span>
        </button>

        {/* Fullscreen Toggle */}
        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-theme-border bg-theme-surface px-2.5 text-xs font-semibold text-theme-text-primary transition-colors duration-150 hover:border-theme-primary-border hover:bg-theme-primary-subtle hover:text-theme-primary-text cursor-pointer"
        >
          {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          <span className="hidden xl:inline">{isFullscreen ? 'Exit Full' : 'Fullscreen'}</span>
        </button>

        {/* Refresh Button */}
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          aria-label="Refresh kitchen orders"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-theme-border bg-theme-surface text-theme-text-secondary transition-colors duration-150 hover:border-theme-primary-border hover:bg-theme-primary-subtle hover:text-theme-primary-text disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin text-theme-primary-text' : ''} />
        </button>

        {/* User Profile Pill */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setUserMenuOpen((prev) => !prev)}
            aria-label="Open kitchen user menu"
            className="flex h-9 items-center gap-2 rounded-xl border border-theme-border bg-theme-surface pl-1.5 pr-2.5 text-xs font-semibold text-theme-text-primary transition-colors duration-150 hover:border-theme-primary-border hover:bg-theme-primary-subtle cursor-pointer"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-theme-primary text-[10px] font-bold text-theme-primary-foreground">
              {initials}
            </span>
            <span className="hidden md:inline max-w-[110px] truncate">
              {user?.name || 'Kitchen Staff'}
            </span>
            <ChevronDown size={13} className="text-theme-text-secondary" />
          </button>

          {userMenuOpen && (
            <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-theme-border bg-theme-surface p-2 shadow-xl z-40">
              <div className="border-b border-theme-divider px-3 py-2.5 mb-1">
                <p className="text-xs font-bold text-theme-text-primary truncate">
                  {user?.name || 'Kitchen Staff'}
                </p>
                <p className="text-[11px] font-medium text-theme-text-secondary truncate">
                  {roleLabel} · {stationLabel}
                </p>
                <p className="mt-0.5 text-[10px] font-semibold text-theme-primary-text truncate">
                  {branchName || 'Main Branch'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen(false);
                  onSelectView('kds-settings');
                }}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-theme-text-primary transition hover:bg-theme-primary-subtle hover:text-theme-primary-text cursor-pointer"
              >
                KDS Preferences &amp; Terminal Info
              </button>

              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen(false);
                  onLogout();
                }}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-theme-danger-text transition hover:bg-theme-danger-bg cursor-pointer"
              >
                <LogOut size={14} />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
