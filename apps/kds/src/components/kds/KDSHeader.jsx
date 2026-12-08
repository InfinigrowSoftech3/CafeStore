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
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[#DCE8DF] bg-white px-4 shadow-xs sm:px-6">
      {/* Left: Mobile Trigger + View Title + Station Context */}
      <div className="flex items-center gap-3 min-w-0">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open kitchen sidebar menu"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#DCE8DF] bg-white text-[#064E35] transition hover:bg-[#DCFCE7]/50 cursor-pointer lg:hidden"
          >
            <Menu size={18} />
          </button>
        )}

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="font-display text-sm font-extrabold tracking-tight text-[#102A20] truncate sm:text-base">
              {VIEW_TITLES[activeView] || 'Kitchen Display'}
            </h1>
            <span
              className={`hidden sm:inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                !isOnline
                  ? 'border-red-200 bg-red-50 text-red-700'
                  : sseConnected
                  ? 'border-[#22C55E]/30 bg-[#DCFCE7] text-[#16A34A]'
                  : 'border-amber-200 bg-amber-50 text-amber-800'
              }`}
            >
              {isOnline ? <Wifi size={10} /> : <WifiOff size={10} />}
              {!isOnline ? 'Offline' : sseConnected ? 'Live' : 'Syncing'}
            </span>
          </div>

          <div className="hidden md:flex items-center gap-3 text-[11px] font-medium text-[#64748B]">
            <span className="inline-flex items-center gap-1 truncate">
              <MapPin size={11} className="text-[#087443]" />
              {branchName || 'Main Branch'}
            </span>
            <span className="text-[#CBD5E1]">•</span>
            <span className="inline-flex items-center gap-1 truncate text-[#064E35] font-semibold">
              <ChefHat size={11} className="text-[#087443]" />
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
          className={`relative flex h-9 w-9 items-center justify-center rounded-xl border transition-all duration-200 cursor-pointer ${
            activeView === 'notifications'
              ? 'border-[#064E35] bg-[#064E35] text-white'
              : 'border-[#DCE8DF] bg-white text-[#064E35] hover:border-[#087443]/40 hover:bg-[#DCFCE7]/40'
          }`}
        >
          <Bell size={16} />
          {unreadAlertsCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-500 px-1 text-[9px] font-extrabold text-white">
              {unreadAlertsCount > 9 ? '9+' : unreadAlertsCount}
            </span>
          )}
        </button>

        {/* Sound Toggle */}
        <button
          type="button"
          onClick={onToggleAudio}
          aria-label={audioEnabled ? 'Mute sound alerts' : 'Enable sound alerts'}
          className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-all duration-200 cursor-pointer ${
            audioEnabled
              ? 'border-[#22C55E]/30 bg-[#DCFCE7] text-[#064E35] hover:bg-[#DCFCE7]/80'
              : 'border-[#DCE8DF] bg-white text-[#64748B] hover:border-[#087443]/30 hover:text-[#102A20]'
          }`}
        >
          {audioEnabled ? (
            <Volume2 size={15} className="text-[#16A34A]" />
          ) : (
            <VolumeX size={15} />
          )}
          <span className="hidden sm:inline">{audioEnabled ? 'Sound On' : 'Muted'}</span>
        </button>

        {/* Fullscreen Toggle */}
        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#DCE8DF] bg-white px-2.5 text-xs font-semibold text-[#064E35] transition-all duration-200 hover:border-[#087443]/40 hover:bg-[#DCFCE7]/40 cursor-pointer"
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
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#DCE8DF] bg-white text-[#064E35] transition-all duration-200 hover:border-[#087443]/40 hover:bg-[#DCFCE7]/40 disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
        </button>

        {/* User Profile Pill */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setUserMenuOpen((prev) => !prev)}
            className="flex h-9 items-center gap-2 rounded-xl border border-[#DCE8DF] bg-[#F4F8F5] pl-1.5 pr-2.5 text-xs font-semibold text-[#102A20] transition hover:border-[#087443]/40 hover:bg-[#DCFCE7]/40 cursor-pointer"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#064E35] text-[10px] font-bold text-white">
              {initials}
            </span>
            <span className="hidden md:inline max-w-[110px] truncate">
              {user?.name || 'Kitchen Staff'}
            </span>
            <ChevronDown size={13} className="text-[#64748B]" />
          </button>

          {userMenuOpen && (
            <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-[#DCE8DF] bg-white p-2 shadow-xl z-40">
              <div className="border-b border-[#DCE8DF] px-3 py-2.5 mb-1">
                <p className="text-xs font-bold text-[#102A20] truncate">
                  {user?.name || 'Kitchen Staff'}
                </p>
                <p className="text-[11px] font-medium text-[#64748B] truncate">
                  {roleLabel} · {stationLabel}
                </p>
                <p className="mt-0.5 text-[10px] font-semibold text-[#087443] truncate">
                  {branchName || 'Main Branch'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen(false);
                  onSelectView('kds-settings');
                }}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#102A20] transition hover:bg-[#F4F8F5] cursor-pointer"
              >
                KDS Preferences & Terminal Info
              </button>

              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen(false);
                  onLogout();
                }}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-red-600 transition hover:bg-red-50 cursor-pointer"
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
