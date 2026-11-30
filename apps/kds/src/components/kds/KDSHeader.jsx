import {
  ChefHat,
  ExternalLink,
  LogOut,
  Maximize2,
  Menu,
  Minimize2,
  Monitor,
  Plus,
  RefreshCw,
  Volume2,
  VolumeX,
} from 'lucide-react';

const getAppHref = (href, token) => {
  if (!href) return '';
  if (token) {
    const sep = href.includes('?') ? '&' : '?';
    return `${href}${sep}sso=${encodeURIComponent(token)}`;
  }
  return href;
};

export default function KDSHeader({
  tenantName,
  tenantLogoUrl,
  audioEnabled,
  onToggleAudio,
  isFullscreen,
  onToggleFullscreen,
  loading,
  onRefresh,
  onNewTicket,
  onOpenMobileMenu,
  user,
  onLogout,
  posUrl,
  adminUrl,
  isManagerOrOwner,
  accessToken,
}) {
  const showCafeTag = tenantName && tenantName !== 'Café';

  return (
    <header className="sticky top-0 z-30 shrink-0 border-b border-[#DCE8DF] bg-white/95 backdrop-blur-sm">
      <div className="flex min-h-[64px] flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 sm:px-6">
        {/* Left: Brand Identity */}
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          {onOpenMobileMenu && (
            <button
              type="button"
              onClick={onOpenMobileMenu}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#DCE8DF] bg-white text-[#102A20] transition duration-200 hover:border-[#087443]/40 hover:bg-[#F4F8F5] lg:hidden"
              aria-label="Open kitchen navigation"
            >
              <Menu size={20} />
            </button>
          )}

          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-[#064E35] to-[#087443] text-white shadow-xs">
            <img
              src={tenantLogoUrl || '/logo.png'}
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
                <span className="hidden rounded-full border border-[#22C55E]/30 bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-bold text-[#064E35] sm:inline-flex items-center gap-1 truncate max-w-[140px]">
                  <ChefHat size={11} />
                  {tenantName}
                </span>
              )}
            </div>
            <p className="truncate text-[11px] font-medium text-[#64748B]">
              Kitchen Display System (KDS)
            </p>
          </div>
        </div>

        {/* Right: Primary Controls & Station Utilities */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Sound ON/OFF Toggle */}
          <button
            type="button"
            onClick={onToggleAudio}
            aria-pressed={audioEnabled}
            title={audioEnabled ? 'Kitchen sound notifications ON' : 'Kitchen sound muted'}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all duration-200 cursor-pointer ${
              audioEnabled
                ? 'border-[#22C55E]/40 bg-[#DCFCE7] text-[#064E35] hover:bg-[#DCFCE7]/80'
                : 'border-[#DCE8DF] bg-white text-[#64748B] hover:border-[#087443]/40 hover:text-[#102A20]'
            }`}
          >
            {audioEnabled ? (
              <Volume2 size={16} className="text-[#087443]" />
            ) : (
              <VolumeX size={16} className="text-[#64748B]" />
            )}
            <span className="hidden sm:inline">
              {audioEnabled ? 'Sound ON' : 'Sound OFF'}
            </span>
          </button>

          {/* Fullscreen Button */}
          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            title={isFullscreen ? 'Exit Fullscreen' : 'Kitchen Fullscreen Mode'}
            className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-[#DCE8DF] bg-white text-[#102A20] transition-all duration-200 hover:border-[#087443]/40 hover:bg-[#F4F8F5] hover:text-[#064E35] cursor-pointer"
          >
            {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>

          {/* Refresh Button */}
          <button
            type="button"
            onClick={onRefresh}
            aria-label="Refresh kitchen orders"
            title="Refresh live kitchen orders"
            className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-[#DCE8DF] bg-white text-[#102A20] transition-all duration-200 hover:border-[#087443]/40 hover:bg-[#F4F8F5] hover:text-[#064E35] cursor-pointer"
          >
            <RefreshCw
              size={16}
              className={loading ? 'animate-spin text-[#087443]' : ''}
            />
          </button>

          {/* New Ticket Button (Opens POS Terminal) */}
          {onNewTicket && (
            <button
              type="button"
              onClick={onNewTicket}
              title="Create new order ticket in POS Terminal"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#064E35] px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition-all duration-200 hover:bg-[#087443] active:scale-[0.98] cursor-pointer"
            >
              <Plus size={15} />
              <span>New Ticket</span>
            </button>
          )}

          {/* Station Navigation & Exit */}
          <div className="hidden h-6 w-px bg-[#DCE8DF] md:block" aria-hidden="true" />

          {posUrl && (
            <a
              href={getAppHref(posUrl, accessToken)}
              target="_blank"
              rel="noopener noreferrer"
              title="Open POS Terminal"
              className="hidden sm:inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#DCE8DF] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#102A20] transition-all duration-200 hover:border-[#087443]/40 hover:bg-[#F4F8F5] hover:text-[#064E35]"
            >
              <Monitor size={14} className="text-[#087443]" />
              <span className="hidden xl:inline">POS</span>
            </a>
          )}

          {isManagerOrOwner && adminUrl && (
            <a
              href={getAppHref(adminUrl, accessToken)}
              target="_blank"
              rel="noopener noreferrer"
              title="Open Back-Office Admin"
              className="hidden md:inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#DCE8DF] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#64748B] transition-all duration-200 hover:border-[#087443]/40 hover:bg-[#F4F8F5] hover:text-[#102A20]"
            >
              <ExternalLink size={14} />
              <span className="hidden xl:inline">Admin</span>
            </a>
          )}

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              title={`Sign out (${user?.name || 'Kitchen Staff'})`}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#DCE8DF] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#64748B] transition-all duration-200 hover:border-red-200 hover:bg-red-50 hover:text-red-600 cursor-pointer"
            >
              <LogOut size={14} />
              <span className="hidden xl:inline">Exit</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
