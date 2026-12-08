import { useState, useEffect, useRef } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  LayoutDashboard, Monitor, ShoppingBag, UtensilsCrossed, Tag,
  Users, Star, BadgePercent, Bell, Package, PackageCheck, Truck,
  TrendingDown, BarChart2, Settings, CreditCard, LogOut, ChevronLeft,
  ChevronRight, Menu, RefreshCw, Store, Smartphone, Wifi,
  WifiOff, Search, Clock, Shield, AlertTriangle, CheckCircle2, ChevronDown,
  Layers, ExternalLink, Palette
} from 'lucide-react';
import toast from 'react-hot-toast';

import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';
import { canAccessPos, canManageMenu, canManageTeam, canViewOrders } from '../utils/roles';
import api from '../services/api';
import { env } from '../config/env';
import { CafeLogo, getAccessToken } from '@cafe/shared';
import CommandPaletteModal from '../components/common/CommandPaletteModal';
import CustomSelect from '../components/common/CustomSelect';

const getAppHref = (href) => {
  if (!href) return '';
  const token = getAccessToken();
  if (token && (href.startsWith(env.posUrl) || href.startsWith(env.kdsUrl))) {
    const sep = href.includes('?') ? '&' : '?';
    return `${href}${sep}sso=${encodeURIComponent(token)}`;
  }
  return href;
};

// Grouped Navigation Modules (Premium Dark Green SaaS)
const NAV_GROUPS = [
  {
    title: 'OPERATIONS',
    items: [
      { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard', access: 'any' },
      { href: env.posUrl, icon: Monitor, label: 'POS Terminal', access: 'pos', isExternal: true },
      { to: '/orders', icon: ShoppingBag, label: 'Orders', access: 'orders' },
      { href: env.kdsUrl, icon: Clock, label: 'Kitchen Display', access: 'orders', isExternal: true },
      { to: '/tables', icon: Layers, label: 'Tables & Floor', access: 'menu' },
    ],
  },
  {
    title: 'CATALOG',
    items: [
      { to: '/products', icon: UtensilsCrossed, label: 'Products', access: 'menu' },
      { to: '/categories', icon: Tag, label: 'Categories', access: 'menu' },
      { to: '/inventory', icon: Package, label: 'Inventory', access: 'menu' },
    ],
  },
  {
    title: 'GROWTH',
    items: [
      { to: '/customers', icon: Users, label: 'Customers CRM', access: 'menu' },
      { to: '/reviews', icon: Star, label: 'Reviews', access: 'menu' },
      { to: '/coupons', icon: BadgePercent, label: 'Coupons & Offers', access: 'menu' },
      { to: '/notifications', icon: Bell, label: 'Notifications', access: 'menu' },
    ],
  },
  {
    title: 'FINANCE',
    items: [
      { to: '/analytics', icon: BarChart2, label: 'Sales & Reports', access: 'menu' },
      { to: '/billing', icon: CreditCard, label: 'Payouts', access: 'owner' },
      { to: '/expenses', icon: TrendingDown, label: 'Expenses', access: 'menu' },
      { to: '/purchases', icon: PackageCheck, label: 'Purchases / PO', access: 'menu' },
      { to: '/suppliers', icon: Truck, label: 'Suppliers', access: 'menu' },
    ],
  },
  {
    title: 'ADMINISTRATION',
    items: [
      { to: '/team', icon: Shield, label: 'Team & Security', access: 'owner' },
      { to: '/settings/appearance', icon: Palette, label: 'Appearance & Branding', access: 'owner' },
      { to: '/settings', icon: Settings, label: 'Café Settings', access: 'owner' },
    ],
  },
];

export default function AdminLayout({ children, title }) {
  const { user, logout } = useAuth();
  const tenant = useTenant();
  const navigate = useNavigate();
  const location = useLocation();

  // Layout states
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(() => localStorage.getItem('admin:sidebar_collapsed') === 'true' || localStorage.getItem('cafe_admin_sidebar_collapsed') === 'true');
  const [refreshing, setRefreshing] = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false);

  // Connectivity & Sync status
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);

  // Branches
  const [branches, setBranches] = useState([]);
  const [selectedBranchId, setSelectedBranchId] = useState(() => localStorage.getItem('admin:activeBranchId') || localStorage.getItem('activeBranchId') || '');

  // Live alerts & billing summary for contextual banners
  const [pendingOrdersCount, setPendingOrdersCount] = useState(0);
  const [billingSummary, setBillingSummary] = useState(null);

  // Toggle collapse
  const toggleCollapse = () => {
    setIsCollapsed(prev => {
      const next = !prev;
      localStorage.setItem('admin:sidebar_collapsed', String(next));
      return next;
    });
  };

  // ⌘K / Ctrl+K keyboard shortcut
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCommandPalette(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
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

  // Close mobile drawer on route navigation
  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  // Load branches
  useEffect(() => {
    api.get('/branches').then(res => {
      const list = res.data?.branches || [];
      setBranches(list);
      if (!selectedBranchId && list.length > 0) {
        const main = list.find(b => b.isMain) || list[0];
        setSelectedBranchId(main._id);
        localStorage.setItem('admin:activeBranchId', main._id);
        api.defaults.headers.common['X-Branch-Id'] = main._id;
      } else if (selectedBranchId) {
        api.defaults.headers.common['X-Branch-Id'] = selectedBranchId;
      }
    }).catch(() => {});
  }, []);

  // Poll pending orders count and check billing usage
  useEffect(() => {
    const checkLiveCounters = () => {
      api.get('/orders?status=pending&limit=1').then(res => {
        setPendingOrdersCount(res.data?.total || res.data?.orders?.length || 0);
      }).catch(() => {});

      if (user?.role === 'owner') {
        api.get('/tenant/billing/summary').then(res => {
          setBillingSummary(res.data);
        }).catch(() => {});
      }
    };

    checkLiveCounters();
    const interval = setInterval(checkLiveCounters, 30000);
    return () => clearInterval(interval);
  }, [user?.role]);

  const handleBranchChange = (newBranchId) => {
    setSelectedBranchId(newBranchId);
    localStorage.setItem('admin:activeBranchId', newBranchId);
    api.defaults.headers.common['X-Branch-Id'] = newBranchId;
    window.location.reload();
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleRefresh = () => {
    setRefreshing(true);
    window.location.reload();
  };

  // Active route detection
  const isItemActive = (to) => {
    if (!to) return false;
    if (to === '/dashboard') return location.pathname === '/dashboard' || location.pathname === '/';
    if (to === '/inventory') return location.pathname === '/inventory' || location.pathname.startsWith('/inventory/');
    return location.pathname === to || location.pathname.startsWith(`${to}/`);
  };

  // Role & permission check helper
  const canAccessItem = (access) => {
    if (access === 'any') return true;
    if (access === 'pos') return canAccessPos(user);
    if (access === 'orders') return canViewOrders(user);
    if (access === 'menu') return canManageMenu(user);
    if (access === 'owner') return canManageTeam(user);
    return true;
  };

  // Check if over plan limits
  const isOverMenuLimit = billingSummary?.usage?.menuItems > billingSummary?.limits?.menuItems;
  const isTrialActive = billingSummary?.subscription?.status === 'trial';
  const trialDaysRemaining = billingSummary?.subscription?.trialDaysRemaining;

  return (
    <div className="flex h-screen bg-[var(--background)] text-[var(--text-primary)] overflow-hidden font-body select-none" style={{ height: '100dvh' }}>
      {/* ── Left Sidebar (Dynamic Theme Driven) ── */}
      <aside
        style={{ backgroundColor: 'var(--sidebar-bg)', borderColor: 'var(--sidebar-border)' }}
        className={`hidden md:flex flex-col h-full shrink-0 border-r transition-all duration-300 z-30 custom-scrollbar sidebar-scrollbar ${
          isCollapsed ? 'w-20' : 'w-[280px]'
        }`}
      >
        {/* 1. Tenant Brand Header */}
        <div
          style={{ backgroundColor: 'var(--sidebar-bg)', borderColor: 'var(--sidebar-border)' }}
          className="h-16 shrink-0 flex items-center justify-between px-4 border-b"
        >
          <div className="flex items-center gap-3 min-w-0 overflow-hidden">
            <CafeLogo
              tenant={tenant}
              logoUrl={tenant.logoUrl}
              name={(tenant.name && tenant.name !== 'Café') ? tenant.name : user?.tenantName || tenant.name || 'Café'}
              size={40}
            />

            {!isCollapsed && (
              <div className="min-w-0 truncate">
                <div
                  style={{ color: 'var(--sidebar-text)' }}
                  className="truncate font-display text-[15px] font-bold tracking-tight leading-tight"
                >
                  {(tenant.name && tenant.name !== 'Café') ? tenant.name : user?.tenantName || tenant.name || 'Café'}
                </div>
                <div
                  style={{ color: 'var(--sidebar-text-muted)' }}
                  className="flex items-center gap-1.5 text-[11px] font-medium mt-0.5"
                >
                  <span className="relative flex h-2 w-2 shrink-0">
                    <span
                      style={{ backgroundColor: 'var(--secondary)' }}
                      className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75"
                    />
                    <span
                      style={{ backgroundColor: 'var(--secondary)' }}
                      className="relative inline-flex rounded-full h-2 w-2"
                    />
                  </span>
                  <span className="truncate">Admin Console</span>
                </div>
              </div>
            )}
          </div>

          <button
            onClick={toggleCollapse}
            style={{ color: 'var(--sidebar-text-muted)' }}
            className="p-1.5 rounded-lg hover:text-white hover:bg-white/10 transition-colors duration-200 cursor-pointer"
            title={isCollapsed ? 'Expand sidebar' : 'Collapse to icon rail'}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
        </div>

        {/* 2. Grouped Navigation Modules */}
        <nav
          style={{ backgroundColor: 'var(--sidebar-bg)' }}
          className="flex-1 overflow-y-auto px-3 py-3.5 space-y-4 custom-scrollbar sidebar-scrollbar min-h-0"
        >
          {NAV_GROUPS.map((group) => {
            const visibleItems = group.items.filter(item => canAccessItem(item.access));
            if (visibleItems.length === 0) return null;

            return (
              <div key={group.title} className="space-y-1">
                {!isCollapsed && (
                  <div
                    style={{ color: 'var(--sidebar-text-muted)' }}
                    className="px-3 pt-2 pb-1 text-[11px] font-bold uppercase tracking-wider opacity-80"
                  >
                    {group.title}
                  </div>
                )}

                {visibleItems.map(({ to, href, icon: Icon, label, isExternal }) => {
                  if (isExternal && href) {
                    return (
                      <a
                        key={label}
                        href={getAppHref(href)}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={isCollapsed ? label : undefined}
                        style={{ color: 'var(--sidebar-text-muted)' }}
                        className={`relative w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[14px] font-medium transition-all duration-200 group hover:bg-white/10 hover:text-white ${
                          isCollapsed ? 'justify-center px-2.5' : ''
                        }`}
                      >
                        <Icon size={20} className="shrink-0 text-white transition-colors duration-200" />
                        {!isCollapsed && (
                          <div className="flex items-center justify-between flex-1 truncate">
                            <span className="truncate">{label}</span>
                            <ExternalLink size={13} className="ml-1.5 opacity-80 group-hover:text-white transition-colors duration-200 shrink-0" />
                          </div>
                        )}
                      </a>
                    );
                  }
                  const active = isItemActive(to);
                  return (
                    <NavLink
                      key={to}
                      to={to}
                      end={to === '/settings'}
                      title={isCollapsed ? label : undefined}
                      style={({ isActive: directActive }) => {
                        const isRouteActive = directActive || (to !== '/settings' && active);
                        return isRouteActive
                          ? { backgroundColor: 'var(--sidebar-active-bg)', color: 'var(--sidebar-active-text)' }
                          : { color: 'var(--sidebar-text-muted)' };
                      }}
                      className={({ isActive: directActive }) => {
                        const isRouteActive = directActive || (to !== '/settings' && active);
                        return `relative w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[14px] transition-all duration-200 group ${
                          isRouteActive
                            ? 'font-bold shadow-sm'
                            : 'bg-transparent font-medium hover:bg-white/10 hover:text-white'
                        } ${isCollapsed ? 'justify-center px-2.5' : ''}`;
                      }}
                    >
                      {({ isActive: directActive }) => {
                        const isRouteActive = directActive || (to !== '/settings' && active);
                        return (
                          <>
                            {isRouteActive && (
                              <span
                                style={{ backgroundColor: 'var(--sidebar-active-border)' }}
                                className="absolute left-0 top-1/2 -translate-y-1/2 w-1.5 h-6 rounded-r-full shadow-xs"
                              />
                            )}
                            <Icon
                              size={20}
                              style={isRouteActive ? { color: 'var(--sidebar-active-text)' } : undefined}
                              className={`shrink-0 transition-colors duration-200 ${
                                isRouteActive ? '' : 'text-white'
                              }`}
                            />
                            {!isCollapsed && <span className="truncate flex-1 text-left">{label}</span>}
                          </>
                        );
                      }}
                    </NavLink>
                  );
                })}
              </div>
            );
          })}
        </nav>

        {/* 3. Sticky User Profile & Sign Out Footer */}
        <div
          style={{ backgroundColor: 'var(--sidebar-bg)', borderColor: 'var(--sidebar-border)' }}
          className="border-t p-3.5 shrink-0 space-y-3"
        >
          <NavLink
            to="/profile"
            title={isCollapsed ? `${user?.name || 'Admin'} (${user?.role?.toUpperCase() || 'OWNER'})` : undefined}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl p-2 transition-all duration-200 group ${
                isActive
                  ? 'bg-white/15 text-white border border-white/25'
                  : 'hover:bg-white/10 text-white/80 border border-transparent'
              } ${isCollapsed ? 'justify-center p-1' : ''}`
            }
          >
            <div
              style={{ backgroundColor: 'var(--secondary)', color: 'var(--secondary-foreground)' }}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/30 font-extrabold text-sm shadow-sm"
            >
              {user?.name?.charAt(0)?.toUpperCase() || 'A'}
            </div>
            {!isCollapsed && (
              <div className="min-w-0 flex-1 truncate">
                <div className="flex items-center justify-between gap-1 truncate">
                  <span className="truncate text-[13.5px] font-bold text-white">{user?.name || 'Staff'}</span>
                  <span
                    style={{ backgroundColor: 'var(--sidebar-secondary-bg)', color: 'var(--accent)', borderColor: 'var(--accent)' }}
                    className="text-[9px] uppercase tracking-wider font-extrabold px-1.5 py-0.5 rounded-[5px] border font-mono leading-none shrink-0"
                  >
                    {user?.role?.toUpperCase() || 'OWNER'}
                  </span>
                </div>
                <div
                  style={{ color: 'var(--sidebar-text-muted)' }}
                  className="truncate text-[11px] font-mono mt-0.5"
                >
                  {user?.email || ''}
                </div>
              </div>
            )}
            {!isCollapsed && (
              <ChevronRight size={16} className="text-white/70 group-hover:text-white transition-transform duration-200 group-hover:translate-x-0.5 shrink-0" />
            )}
          </NavLink>

          <button
            onClick={handleLogout}
            title={isCollapsed ? 'Sign out' : undefined}
            style={{ borderColor: 'var(--accent)' }}
            className={`w-full flex items-center justify-center gap-2.5 rounded-xl py-2.5 px-3 border bg-transparent hover:bg-white/15 text-white text-xs font-bold transition-all duration-200 group cursor-pointer shadow-xs ${
              isCollapsed ? 'justify-center px-0' : ''
            }`}
          >
            <LogOut size={16} className="shrink-0 text-white transition-colors duration-200" />
            {!isCollapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* ── Mobile Drawer (Dynamic Theme Driven) ── */}
      <AnimatePresence>
        {sidebarOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSidebarOpen(false)}
              className="fixed inset-0 z-50 md:hidden bg-black/60 backdrop-blur-xs"
            />
            <motion.div
              initial={{ x: -300 }}
              animate={{ x: 0 }}
              exit={{ x: -300 }}
              transition={{ type: 'spring', stiffness: 260, damping: 28 }}
              style={{ backgroundColor: 'var(--sidebar-bg)', borderColor: 'var(--sidebar-border)', color: 'var(--sidebar-text-muted)' }}
              className="fixed inset-y-0 left-0 z-[60] w-[min(285px,calc(100vw-2.5rem))] md:hidden flex flex-col border-r overflow-x-hidden custom-scrollbar sidebar-scrollbar touch-scroll pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] shadow-2xl"
            >
              {/* Mobile Header */}
              <div
                style={{ backgroundColor: 'var(--sidebar-bg)', borderColor: 'var(--sidebar-border)' }}
                className="h-16 shrink-0 flex items-center justify-between gap-2 px-4 border-b"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1 overflow-hidden">
                  <CafeLogo
                    tenant={tenant}
                    logoUrl={tenant.logoUrl}
                    name={(tenant.name && tenant.name !== 'Café') ? tenant.name : user?.tenantName || tenant.name || 'Café'}
                    size={40}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-bold text-[15px] text-white leading-tight">
                      {(tenant.name && tenant.name !== 'Café') ? tenant.name : user?.tenantName || tenant.name || 'Café'}
                    </div>
                    <div
                      style={{ color: 'var(--sidebar-text-muted)' }}
                      className="flex items-center gap-1.5 text-[11px] font-medium mt-0.5"
                    >
                      <span className="relative flex h-2 w-2 shrink-0">
                        <span style={{ backgroundColor: 'var(--secondary)' }} className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75" />
                        <span style={{ backgroundColor: 'var(--secondary)' }} className="relative inline-flex rounded-full h-2 w-2" />
                      </span>
                      <span className="truncate">Admin Console</span>
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => setSidebarOpen(false)}
                  className="shrink-0 p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10 transition-colors duration-200 cursor-pointer"
                  aria-label="Close sidebar"
                >
                  <ChevronLeft size={20} />
                </button>
              </div>

              {branches.length > 0 && (
                <div
                  style={{ backgroundColor: 'var(--sidebar-bg)', borderColor: 'var(--sidebar-border)' }}
                  className="shrink-0 border-b px-4 py-3"
                >
                  <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-white/75">
                    Current branch
                  </label>
                  <CustomSelect
                    variant="dark"
                    value={selectedBranchId}
                    onChange={(val) => {
                      handleBranchChange(typeof val === 'object' ? val.target.value : val);
                      setSidebarOpen(false);
                    }}
                    options={branches.map((b) => ({
                      value: b._id,
                      label: `${b.name} (${b.code})${b.isMain ? ' ★' : ''}`,
                      dot: b.isMain ? 'bg-amber-400' : 'bg-emerald-400',
                    }))}
                    icon={Store}
                    className="w-full"
                  />
                </div>
              )}

              {/* Mobile Nav (Scrollable independently) */}
              <nav
                style={{ backgroundColor: 'var(--sidebar-bg)' }}
                className="flex-1 min-h-0 overflow-y-auto px-3.5 py-4 space-y-4 custom-scrollbar sidebar-scrollbar"
              >
                {NAV_GROUPS.map((group) => {
                  const visibleItems = group.items.filter(item => canAccessItem(item.access));
                  if (visibleItems.length === 0) return null;

                  return (
                    <div key={group.title} className="space-y-1">
                      <div className="px-3 pt-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-white/60">
                        {group.title}
                      </div>
                      {visibleItems.map(({ to, href, icon: Icon, label, isExternal }) => {
                        if (isExternal && href) {
                          return (
                            <a
                              key={label}
                              href={getAppHref(href)}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => setSidebarOpen(false)}
                              className="relative flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-[14px] font-medium transition-all duration-200 group text-white/80 hover:bg-white/10 hover:text-white"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <Icon size={20} className="text-white transition-colors duration-200 shrink-0" />
                                <span className="truncate">{label}</span>
                              </div>
                              <ExternalLink size={13} className="text-white/70 group-hover:text-white transition-colors duration-200 shrink-0" />
                            </a>
                          );
                        }
                        const active = isItemActive(to);
                        return (
                          <NavLink
                            key={to}
                            to={to}
                            end={to === '/settings'}
                            onClick={() => setSidebarOpen(false)}
                            style={({ isActive: directActive }) => {
                              const isRouteActive = directActive || (to !== '/settings' && active);
                              return isRouteActive
                                ? { backgroundColor: 'var(--sidebar-active-bg)', color: 'var(--sidebar-active-text)' }
                                : { color: 'var(--sidebar-text-muted)' };
                            }}
                            className={({ isActive: directActive }) => {
                              const isRouteActive = directActive || (to !== '/settings' && active);
                              return `relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[14px] transition-all duration-200 group ${
                                isRouteActive
                                  ? 'font-bold shadow-sm'
                                  : 'bg-transparent font-medium hover:bg-white/10 hover:text-white'
                              }`;
                            }}
                          >
                            {({ isActive: directActive }) => {
                              const isRouteActive = directActive || (to !== '/settings' && active);
                              return (
                                <>
                                  {isRouteActive && (
                                    <span
                                      style={{ backgroundColor: 'var(--sidebar-active-border)' }}
                                      className="absolute left-0 top-1/2 -translate-y-1/2 w-1.5 h-6 rounded-r-full"
                                    />
                                  )}
                                  <Icon
                                    size={20}
                                    style={isRouteActive ? { color: 'var(--sidebar-active-text)' } : undefined}
                                    className={`shrink-0 transition-colors duration-200 ${
                                      isRouteActive ? '' : 'text-white'
                                    }`}
                                  />
                                  <span className="truncate flex-1 text-left">{label}</span>
                                </>
                              );
                            }}
                          </NavLink>
                        );
                      })}
                    </div>
                  );
                })}
              </nav>

              {/* Mobile Footer */}
              <div
                style={{ backgroundColor: 'var(--sidebar-bg)', borderColor: 'var(--sidebar-border)' }}
                className="border-t p-3.5 shrink-0 space-y-3"
              >
                <NavLink
                  to="/profile"
                  onClick={() => setSidebarOpen(false)}
                  className="flex items-center gap-3 rounded-xl p-2 transition-all duration-200 group hover:bg-white/10 text-white"
                >
                  <div
                    style={{ backgroundColor: 'var(--secondary)', color: 'var(--secondary-foreground)' }}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/30 font-extrabold text-sm shadow-sm"
                  >
                    {user?.name?.charAt(0)?.toUpperCase() || 'A'}
                  </div>
                  <div className="min-w-0 flex-1 truncate">
                    <div className="flex items-center justify-between gap-1 truncate">
                      <span className="truncate text-[13.5px] font-bold text-white">{user?.name || 'Staff'}</span>
                      <span
                        style={{ backgroundColor: 'var(--sidebar-secondary-bg)', color: 'var(--accent)', borderColor: 'var(--accent)' }}
                        className="text-[9px] uppercase tracking-wider font-extrabold px-1.5 py-0.5 rounded-[5px] border font-mono leading-none shrink-0"
                      >
                        {user?.role?.toUpperCase() || 'OWNER'}
                      </span>
                    </div>
                    <div className="truncate text-[11px] text-white/70 font-mono mt-0.5">
                      {user?.email || ''}
                    </div>
                  </div>
                  <ChevronRight size={16} className="text-white/70 group-hover:text-white transition-transform duration-200 shrink-0" />
                </NavLink>

                <button
                  onClick={handleLogout}
                  style={{ borderColor: 'var(--accent)' }}
                  className="w-full flex items-center justify-center gap-2.5 rounded-xl py-2.5 px-3 border bg-transparent hover:bg-white/15 text-white text-xs font-bold transition-all duration-200 group cursor-pointer shadow-xs"
                >
                  <LogOut size={16} className="shrink-0 text-white transition-colors duration-200" />
                  <span>Sign Out</span>
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ── Main Content Area ───────────────────────────────────── */}
      <div className="flex min-w-0 flex-1 flex-col h-full overflow-hidden">
        {/* Impersonation Banner if active */}
        {user?.impersonatedBy && (
          <div className="bg-gradient-to-r from-amber-600 to-orange-600 px-4 py-2 text-white text-xs font-semibold flex items-center justify-between shadow-sm shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-base">🕵️</span>
              <span>Platform Impersonation Mode: viewing café as Super Admin ({user.impersonatedBy})</span>
            </div>
            <button
              onClick={() => { window.location.href = '/super-admin'; }}
              className="bg-black/30 hover:bg-black/50 text-white rounded-lg px-2.5 py-1 text-[11px] font-bold transition"
            >
              Exit to Super Admin
            </button>
          </div>
        )}

        {/* Offline Warning Banner */}
        {!isOnline && (
          <div className="bg-amber-600 px-4 py-1.5 text-white text-xs font-semibold flex items-center justify-between shrink-0 shadow-sm animate-pulse">
            <div className="flex items-center gap-2">
              <WifiOff size={14} />
              <span>Offline Mode Active: New POS orders are saved locally and will auto-sync when connected.</span>
            </div>
          </div>
        )}

        {/* Plan Limit Warning Banner (e.g. Menu Items 35/15) */}
        {isOverMenuLimit && (
          <div className="bg-red-500 px-4 py-1.5 text-white text-xs font-semibold flex items-center justify-between shrink-0 shadow-sm">
            <div className="flex items-center gap-2">
              <AlertTriangle size={14} />
              <span>
                Plan Quota Exceeded: Menu Items ({billingSummary.usage.menuItems} / {billingSummary.limits.menuItems}). Upgrade plan to lift restrictions.
              </span>
            </div>
            <NavLink
              to="/billing"
              className="bg-white text-red-700 hover:bg-red-50 rounded-lg px-2.5 py-0.5 text-[11px] font-bold transition shadow-xs"
            >
              Upgrade to Pro
            </NavLink>
          </div>
        )}

        {/* Top Header */}
        <header
          style={{ backgroundColor: 'var(--header-bg)', borderColor: 'var(--header-border)' }}
          className="flex h-16 shrink-0 items-center justify-between gap-2 border-b px-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] backdrop-blur-md sm:px-5 md:px-6"
        >
          {/* Left: Page Title */}
          <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 truncate text-[10px] sm:text-[11px] font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
                <span className="truncate">{(tenant.name && tenant.name !== 'Café') ? tenant.name : user?.tenantName || tenant.name || 'Café'}</span>
                <span style={{ color: 'var(--accent)' }} className="hidden sm:inline">/</span>
                <span style={{ color: 'var(--primary)' }} className="hidden sm:inline">{title}</span>
              </div>
              <h1 className="min-w-0 truncate font-display text-base sm:text-lg md:text-xl font-bold text-[var(--text-primary)] leading-tight">
                {title}
              </h1>
            </div>
          </div>

          {/* Right Action Cluster */}
          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Live Storefront External Link Button */}
            <a
              href={`${env.customerUrl}/menu?cafe=${tenant.slug || ''}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{ backgroundColor: 'var(--soft-bg)', color: 'var(--soft-text)', borderColor: 'var(--border)' }}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border px-2.5 sm:px-3 text-xs font-semibold hover:opacity-90 transition shadow-2xs"
              title="Open Live Customer Ordering Storefront in new tab"
            >
              <ExternalLink size={13} />
              <span className="hidden sm:inline">Live Storefront</span>
              <span className="sm:hidden text-[10px] font-bold">Store ↗</span>
            </a>

            {/* Global ⌘K Trigger Button */}
            <button
              type="button"
              onClick={() => setShowCommandPalette(true)}
              className="hidden sm:inline-flex items-center gap-2 h-9 px-2.5 lg:px-3 rounded-xl border border-[var(--border)] bg-[var(--background)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs font-medium transition shadow-2xs cursor-pointer"
              title="Global quick navigation (⌘K)"
            >
              <Search size={14} className="shrink-0" />
              <span className="hidden lg:inline">Search...</span>
              <kbd className="hidden lg:inline ml-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold text-[var(--text-secondary)] font-mono bg-[var(--surface)] border border-[var(--border)]">
                ⌘K
              </kbd>
            </button>

            {/* Branch Switcher */}
            {branches.length > 0 && (
              <div className="hidden md:block">
                <CustomSelect
                  value={selectedBranchId}
                  onChange={(val) => handleBranchChange(typeof val === 'object' ? val.target.value : val)}
                  options={branches.map((b) => ({
                    value: b._id,
                    label: `${b.name} (${b.code})${b.isMain ? ' ★' : ''}`,
                    dot: b.isMain ? 'bg-amber-500' : 'bg-emerald-500',
                  }))}
                  icon={Store}
                  className="bg-[var(--background)] border-[var(--border)] text-[var(--text-primary)] max-w-[215px]"
                  title="Switch Branch Outlet"
                />
              </div>
            )}

            {/* Online / Sync Badge */}
            <div
              style={isOnline ? { backgroundColor: 'var(--soft-bg)', color: 'var(--soft-text)', borderColor: 'var(--border)' } : undefined}
              className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-bold border ${
                isOnline
                  ? ''
                  : 'bg-red-50 text-red-800 border-red-200 animate-pulse'
              }`}
              title={isOnline ? 'Online: System synced in real-time' : 'Offline mode'}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${isOnline ? 'bg-emerald-500' : 'bg-red-500 animate-ping'}`} />
              <span className="text-[10px] tracking-wider">{isOnline ? 'ONLINE' : 'OFFLINE'}</span>
            </div>

            {/* Live Orders Notification Bell */}
            <NavLink
              to="/orders"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:bg-[var(--background)] hover:text-[var(--text-primary)] transition shadow-2xs"
              title={`${pendingOrdersCount} pending orders`}
            >
              <Bell size={16} />
              {pendingOrdersCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[9px] font-extrabold text-white shadow-xs animate-bounce">
                  {pendingOrdersCount}
                </span>
              )}
            </NavLink>

            {/* Quick "Open POS" CTA Button */}
            {canAccessPos(user?.role) && (
              <a
                href={getAppHref(env.posUrl)}
                target="_blank"
                rel="noopener noreferrer"
                style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-foreground)' }}
                className="hidden sm:inline-flex h-9 items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold shadow-xs hover:opacity-95 active:scale-98 transition"
                title="Launch Fast POS Terminal"
              >
                <Monitor size={14} />
                <span>Open POS</span>
              </a>
            )}

            {/* Refresh Button */}
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              title="Refresh all admin data"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E7E5DF] bg-white text-[#718096] hover:bg-[#FAFAF7] hover:text-[#172B27] disabled:cursor-wait transition shadow-2xs cursor-pointer"
            >
              <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
            </button>
          </div>
        </header>

        {/* Main Body */}
        <main className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto p-3.5 pb-24 sm:p-6 sm:pb-[max(1.5rem,env(safe-area-inset-bottom))] lg:p-8 touch-scroll" style={{ backgroundColor: '#FAFAF7' }}>
          {children}
        </main>

        {/* Mobile Bottom Navigation Bar (Shown on phones < 768px) */}
        <nav
          className="fixed bottom-0 left-0 right-0 z-40 flex min-h-[64px] items-center justify-around border-t border-slate-200 bg-white/95 backdrop-blur-md px-1 pt-1 pb-[max(0.375rem,env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgba(15,23,42,0.06)] md:hidden select-none"
          aria-label="Mobile Bottom Navigation"
        >
          {/* 1. Dashboard */}
          <NavLink
            to="/dashboard"
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center justify-center py-1 text-[10px] font-semibold transition ${
                isActive ? 'text-[#0F3D2E] font-bold' : 'text-slate-500 hover:text-slate-900'
              }`
            }
          >
            <LayoutDashboard size={18} className="mb-0.5" />
            <span>Home</span>
          </NavLink>

          {/* 2. Orders with pending count */}
          <NavLink
            to="/orders"
            className={({ isActive }) =>
              `relative flex flex-1 flex-col items-center justify-center py-1 text-[10px] font-semibold transition ${
                isActive ? 'text-[#0F3D2E] font-bold' : 'text-slate-500 hover:text-slate-900'
              }`
            }
          >
            <div className="relative">
              <ShoppingBag size={18} className="mb-0.5" />
              {pendingOrdersCount > 0 && (
                <span className="absolute -top-1 -right-2 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-red-600 px-1 text-[8px] font-extrabold text-white animate-bounce">
                  {pendingOrdersCount}
                </span>
              )}
            </div>
            <span>Orders</span>
          </NavLink>

          {/* 3. Products / Menu */}
          <NavLink
            to="/products"
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center justify-center py-1 text-[10px] font-semibold transition ${
                isActive ? 'text-[#0F3D2E] font-bold' : 'text-slate-500 hover:text-slate-900'
              }`
            }
          >
            <UtensilsCrossed size={18} className="mb-0.5" />
            <span>Menu</span>
          </NavLink>

          {/* 4. Tables & Floor */}
          <NavLink
            to="/tables"
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center justify-center py-1 text-[10px] font-semibold transition ${
                isActive ? 'text-[#0F3D2E] font-bold' : 'text-slate-500 hover:text-slate-900'
              }`
            }
          >
            <Layers size={18} className="mb-0.5" />
            <span>Tables</span>
          </NavLink>

          {/* 5. More Menu Drawer Toggle */}
          <button
            type="button"
            onClick={() => setSidebarOpen((prev) => !prev)}
            aria-expanded={sidebarOpen}
            className={`flex flex-1 flex-col items-center justify-center py-1 text-[10px] font-semibold transition cursor-pointer ${
              sidebarOpen || !['/dashboard', '/', '/orders', '/products', '/tables'].some((p) => location.pathname === p || (p !== '/' && location.pathname.startsWith(`${p}/`)))
                ? 'text-[#0F3D2E] font-bold'
                : 'text-slate-500 hover:text-slate-900'
            }`}
            aria-label="Open navigation menu"
          >
            <Menu size={18} className="mb-0.5" />
            <span>More</span>
          </button>
        </nav>

        {/* Global Modals */}
        <CommandPaletteModal isOpen={showCommandPalette} onClose={() => setShowCommandPalette(false)} />
      </div>
    </div>
  );
}
