import { useState, useEffect } from 'react';
import { useAuth } from './context/AuthContext';
import { useTenant } from './context/TenantContext';
import { canAccessKds, UnauthorizedScreen, getAccessToken } from '@cafe/shared';
import { wakeServer } from './services/api';
import LoginPage from './pages/LoginPage';
import KitchenDisplayPage from './pages/KitchenDisplayPage';
import ErrorBoundary from './components/ErrorBoundary';
import {
  ExternalLink,
  LayoutDashboard,
  UtensilsCrossed,
  ShoppingBag,
  BookOpen,
  Package,
  Layers,
  Users,
  BarChart2,
  Settings,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { env } from './config/env';

const getAppHref = (href) => {
  if (!href) return '';
  const token = getAccessToken();
  if (token) {
    const sep = href.includes('?') ? '&' : '?';
    return `${href}${sep}sso=${encodeURIComponent(token)}`;
  }
  return href;
};

export default function App() {
  const { isAuthenticated, loading, user, logout } = useAuth();
  const tenant = useTenant();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [clock, setClock] = useState(() => new Date());
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    wakeServer();
  }, []);

  // Real-time clock for sidebar
  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Monitor online status
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F8F5] text-[#102A20]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#064E35] border-t-transparent" />
          <span className="text-xs font-semibold tracking-wider text-[#64748B] uppercase">
            Connecting Kitchen Display...
          </span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  // Role Gate check for KDS
  if (!canAccessKds(user?.role)) {
    return (
      <UnauthorizedScreen
        appName="Kitchen Display"
        allowedRoles={['Kitchen / Barista', 'Manager', 'Owner']}
        user={user}
        onLogout={logout}
      />
    );
  }

  const adminUrl = env.adminUrl;
  const posUrl = env.posUrl;
  const isManagerOrOwner = ['owner', 'manager'].includes(user?.role);

  const navItems = [
    { label: 'Dashboard', icon: LayoutDashboard, href: `${adminUrl}/dashboard`, external: true },
    { label: 'Kitchen KDS', icon: UtensilsCrossed, href: '#', active: true },
    { label: 'Orders', icon: ShoppingBag, href: `${adminUrl}/orders`, external: true },
    { label: 'Menu', icon: BookOpen, href: `${adminUrl}/products`, external: true },
    { label: 'Inventory', icon: Package, href: `${adminUrl}/inventory`, external: true },
    { label: 'Tables & Floor', icon: Layers, href: `${adminUrl}/tables`, external: true },
    { label: 'Staff', icon: Users, href: `${adminUrl}/team`, external: true },
    { label: 'Reports', icon: BarChart2, href: `${adminUrl}/analytics`, external: true },
    { label: 'Settings', icon: Settings, href: `${adminUrl}/settings`, external: true },
  ];

  const formattedTime = clock.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const formattedDate = clock.toLocaleDateString([], {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const cafeTitle =
    tenant?.name && tenant.name !== 'Café' ? tenant.name : 'CafeStore';

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F4F8F5] text-[#102A20] font-body select-none">
      <Analytics />
      <SpeedInsights dsn="CmYU8C4o7QrHziabP83DyQ2CEd" />

      {/* Desktop Fixed Sidebar (Deep Forest Green) */}
      <aside className="hidden lg:flex w-[220px] shrink-0 flex-col h-full bg-[#064E35] border-r border-[#087443]/40 text-white select-none">
        {/* Sidebar Brand Header */}
        <div className="h-16 px-4 border-b border-white/10 flex items-center gap-2.5 shrink-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 border border-white/15 font-display font-extrabold text-white text-sm overflow-hidden">
            {tenant?.logoUrl ? (
              <img src={tenant.logoUrl} alt="" className="h-6 w-6 object-contain" />
            ) : (
              cafeTitle.charAt(0).toUpperCase()
            )}
          </div>
          <div className="min-w-0">
            <div className="truncate font-display text-sm font-extrabold text-white leading-tight">
              {cafeTitle}
            </div>
            <div className="truncate text-[10px] font-semibold uppercase tracking-wider text-[#DCFCE7]/80">
              Kitchen Station
            </div>
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1 sidebar-scrollbar">
          {navItems.map((item) => {
            const Icon = item.icon;
            if (item.active) {
              return (
                <div
                  key={item.label}
                  className="relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold bg-[#087443] text-white shadow-xs"
                >
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 rounded-r-full bg-[#22C55E]" />
                  <Icon size={18} className="text-white shrink-0" />
                  <span className="truncate">{item.label}</span>
                </div>
              );
            }

            return (
              <a
                key={item.label}
                href={getAppHref(item.href)}
                target={item.external ? '_blank' : undefined}
                rel={item.external ? 'noopener noreferrer' : undefined}
                className="relative flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-200 text-[#DCFCE7]/80 hover:bg-white/10 hover:text-white group"
              >
                <div className="flex items-center gap-3 truncate">
                  <Icon size={18} className="text-[#DCFCE7]/75 group-hover:text-white transition-colors shrink-0" />
                  <span className="truncate">{item.label}</span>
                </div>
                {item.external && (
                  <ExternalLink size={12} className="text-[#DCFCE7]/60 group-hover:text-white transition-colors shrink-0" />
                )}
              </a>
            );
          })}
        </nav>

        {/* Bottom Status & Live Clock */}
        <div className="p-4 border-t border-white/10 shrink-0 space-y-2 bg-[#043B27]/50">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <span className="relative flex h-2 w-2">
              <span
                className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                  isOnline ? 'bg-[#22C55E]' : 'bg-red-400'
                }`}
              />
              <span
                className={`relative inline-flex rounded-full h-2 w-2 ${
                  isOnline ? 'bg-[#22C55E]' : 'bg-[#EF4444]'
                }`}
              />
            </span>
            <span>{isOnline ? 'Kitchen Online' : 'Kitchen Offline'}</span>
          </div>

          <div className="text-xs font-mono font-semibold text-[#DCFCE7] tabular-nums tracking-wide">
            {formattedTime}
          </div>
          <div className="text-[11px] text-[#DCFCE7]/70 font-medium leading-none">
            {formattedDate}
          </div>
        </div>
      </aside>

      {/* Mobile / Tablet Collapsible Sidebar Drawer */}
      <AnimatePresence>
        {mobileSidebarOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileSidebarOpen(false)}
              className="fixed inset-0 z-40 lg:hidden bg-black/50 backdrop-blur-xs"
            />
            <motion.div
              initial={{ x: -250 }}
              animate={{ x: 0 }}
              exit={{ x: -250 }}
              transition={{ type: 'spring', stiffness: 280, damping: 30 }}
              className="fixed inset-y-0 left-0 z-50 w-[250px] lg:hidden flex flex-col bg-[#064E35] border-r border-[#087443]/40 text-white"
            >
              <div className="h-16 px-4 border-b border-white/10 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 border border-white/15 font-display font-extrabold text-white text-sm">
                    {cafeTitle.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex flex-col">
                    <span className="font-display font-extrabold text-sm text-white leading-tight">
                      {cafeTitle}
                    </span>
                    <span className="text-[10px] uppercase font-bold text-[#DCFCE7]/75">
                      Kitchen KDS
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(false)}
                  className="p-1.5 rounded-lg text-[#DCFCE7]/80 hover:text-white hover:bg-white/10"
                  aria-label="Close drawer"
                >
                  <X size={18} />
                </button>
              </div>

              <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1 sidebar-scrollbar">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  if (item.active) {
                    return (
                      <div
                        key={item.label}
                        className="relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold bg-[#087443] text-white shadow-xs"
                      >
                        <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 rounded-r-full bg-[#22C55E]" />
                        <Icon size={18} className="text-white shrink-0" />
                        <span>{item.label}</span>
                      </div>
                    );
                  }

                  return (
                    <a
                      key={item.label}
                      href={getAppHref(item.href)}
                      target={item.external ? '_blank' : undefined}
                      rel={item.external ? 'noopener noreferrer' : undefined}
                      onClick={() => setMobileSidebarOpen(false)}
                      className="relative flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#DCFCE7]/80 hover:bg-white/10 hover:text-white"
                    >
                      <div className="flex items-center gap-3 truncate">
                        <Icon size={18} className="text-[#DCFCE7]/75 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </div>
                      {item.external && (
                        <ExternalLink size={12} className="text-[#DCFCE7]/60 shrink-0" />
                      )}
                    </a>
                  );
                })}
              </nav>

              <div className="p-4 border-t border-white/10 shrink-0 space-y-1.5 bg-[#043B27]/50">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <span
                    className={`inline-flex rounded-full h-2 w-2 ${
                      isOnline ? 'bg-[#22C55E]' : 'bg-[#EF4444]'
                    }`}
                  />
                  <span>{isOnline ? 'Kitchen Online' : 'Kitchen Offline'}</span>
                </div>
                <div className="text-xs font-mono text-[#DCFCE7]">{formattedTime}</div>
                <div className="text-[11px] text-[#DCFCE7]/70">{formattedDate}</div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-[#F4F8F5]">
        <ErrorBoundary>
          <KitchenDisplayPage
            onOpenMobileMenu={() => setMobileSidebarOpen(true)}
            user={user}
            onLogout={logout}
            posUrl={posUrl}
            adminUrl={adminUrl}
            isManagerOrOwner={isManagerOrOwner}
            isOnline={isOnline}
          />
        </ErrorBoundary>
      </div>
    </div>
  );
}
