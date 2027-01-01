import { useState, useEffect } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Monitor, ShoppingBag, Tag, UtensilsCrossed,
  Users, Star, BadgePercent, Bell, Package, PackageCheck, Truck,
  TrendingDown, BarChart2, Settings, CreditCard, Clock, Shield,
  AlertTriangle, Layers, Palette, Menu, WifiOff,
} from 'lucide-react';
import toast from 'react-hot-toast';

import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';
import { canAccessPos, canManageMenu, canManageTeam, canViewOrders, effectiveRole } from '../utils/roles';
import api, { getScopedBranchId, setScopedBranchId } from '../services/api';
import { env } from '../config/env';
import { getAccessToken } from '@cafe/shared';
import CommandPaletteModal from '../components/common/CommandPaletteModal';
import AdminSidebar from '../components/layout/AdminSidebar';
import AdminHeader from '../components/layout/AdminHeader';

const getAppHref = (href) => {
  if (!href) return '';
  const token = getAccessToken();
  if (token && (href.startsWith(env.posUrl) || href.startsWith(env.kdsUrl))) {
    const sep = href.includes('?') ? '&' : '?';
    return `${href}${sep}sso=${encodeURIComponent(token)}`;
  }
  return href;
};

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
  const { user, logout, switchCafe } = useAuth();
  const tenant = useTenant();
  const navigate = useNavigate();
  const location = useLocation();
  const authorizedCafes = Array.isArray(user?.cafes) ? user.cafes : [];
  const resolvedCafeName = (tenant.name && tenant.name !== 'Café') ? tenant.name : user?.tenantName || 'Café';

  // Keep browser tab title synchronized with authenticated café name and current section
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (resolvedCafeName && resolvedCafeName !== 'Café') {
      document.title = title ? `${resolvedCafeName} Admin · ${title}` : `${resolvedCafeName} Admin`;
    } else {
      document.title = title ? `Café Admin · ${title}` : 'Café Admin';
    }
  }, [resolvedCafeName, title]);

  // Layout states
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(
    () =>
      localStorage.getItem('admin:sidebar_collapsed') === 'true' ||
      localStorage.getItem('cafe_admin_sidebar_collapsed') === 'true'
  );
  const [refreshing, setRefreshing] = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false);

  // Connectivity & Sync status
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);

  // Branches (strictly scoped to current authenticated tenant)
  const [branches, setBranches] = useState([]);
  const [selectedBranchId, setSelectedBranchId] = useState(() => getScopedBranchId(user?.tenantId));

  // Live alerts & billing summary for contextual banners
  const [pendingOrdersCount, setPendingOrdersCount] = useState(0);
  const [billingSummary, setBillingSummary] = useState(null);

  const toggleCollapse = () => {
    setIsCollapsed((prev) => {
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
        setShowCommandPalette((prev) => !prev);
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

  // Load branches strictly for the authenticated user's café
  useEffect(() => {
    const tid = user?.tenantId || tenant?.id;
    if (!tid) return;
    const scopedBranch = getScopedBranchId(tid);
    let active = true;
    api
      .get('/branches')
      .then((res) => {
        if (!active) return;
        const list = res.data?.branches || [];
        setBranches(list);
        const validExisting = scopedBranch && list.some((b) => String(b._id) === String(scopedBranch));
        if (validExisting) {
          setSelectedBranchId(scopedBranch);
          api.defaults.headers.common['X-Branch-Id'] = scopedBranch;
        } else if (list.length > 0) {
          const main = list.find((b) => b.isMain) || list[0];
          setSelectedBranchId(main._id);
          setScopedBranchId(main._id, tid);
          api.defaults.headers.common['X-Branch-Id'] = main._id;
        } else {
          setSelectedBranchId('');
          setScopedBranchId('', tid);
          delete api.defaults.headers.common['X-Branch-Id'];
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.tenantId, tenant?.id]);

  // Poll pending orders count and check billing usage
  useEffect(() => {
    const checkLiveCounters = () => {
      api
        .get('/orders?status=pending&limit=1')
        .then((res) => {
          setPendingOrdersCount(
            res.data?.pagination?.total ?? res.data?.total ?? res.data?.orders?.length ?? 0
          );
        })
        .catch(() => {});

      if (effectiveRole(user?.role) === 'owner') {
        api
          .get('/tenant/billing/summary')
          .then((res) => {
            setBillingSummary(res.data);
          })
          .catch(() => {});
      }
    };

    checkLiveCounters();
    const interval = setInterval(checkLiveCounters, 30000);
    return () => clearInterval(interval);
  }, [user?.role, user?.tenantId]);

  const handleBranchChange = (newBranchId) => {
    setSelectedBranchId(newBranchId);
    setScopedBranchId(newBranchId, user?.tenantId || tenant?.id);
    api.defaults.headers.common['X-Branch-Id'] = newBranchId;
    window.location.reload();
  };

  const handleCafeSwitch = async (nextCafeId) => {
    if (!nextCafeId || String(nextCafeId) === String(user?.tenantId)) return;
    try {
      await switchCafe(nextCafeId);
      toast.success('Switched café workspace');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      toast.error(err.message || 'Unable to switch café');
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleRefresh = () => {
    setRefreshing(true);
    window.location.reload();
  };

  const canAccessItem = (access) => {
    if (access === 'any') return true;
    if (access === 'pos') return canAccessPos(user);
    if (access === 'orders') return canViewOrders(user);
    if (access === 'menu') return canManageMenu(user);
    if (access === 'owner') return canManageTeam(user);
    return true;
  };

  const isOverMenuLimit = billingSummary?.usage?.menuItems > billingSummary?.limits?.menuItems;

  return (
    <div
      className="cafe-admin-theme flex h-screen bg-[var(--color-background,#F8FAF9)] text-[var(--color-text-primary,#111827)] overflow-hidden font-body"
      style={{ height: '100dvh' }}
    >
      {/* Left Sidebar & Mobile Drawer */}
      <AdminSidebar
        navGroups={NAV_GROUPS}
        canAccessItem={canAccessItem}
        getAppHref={getAppHref}
        tenant={tenant}
        resolvedCafeName={resolvedCafeName}
        user={user}
        isCollapsed={isCollapsed}
        toggleCollapse={toggleCollapse}
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        branches={branches}
        selectedBranchId={selectedBranchId}
        onBranchChange={handleBranchChange}
        pendingOrdersCount={pendingOrdersCount}
        onLogout={handleLogout}
      />

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col h-full overflow-hidden bg-[var(--color-background,#F8FAF9)]">
        {/* Impersonation Banner if active */}
        {user?.impersonatedBy && (
          <div className="bg-amber-700 px-4 py-2 text-white text-xs font-medium flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <Shield size={14} className="shrink-0" />
              <span className="truncate">
                Impersonation mode: viewing as Super Admin ({user.impersonatedBy})
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                window.location.href = '/super-admin';
              }}
              className="shrink-0 bg-black/25 hover:bg-black/40 text-white rounded-lg px-2.5 py-1 text-[11px] font-medium transition cursor-pointer"
            >
              Exit
            </button>
          </div>
        )}

        {/* Offline Warning Banner */}
        {!isOnline && (
          <div className="bg-amber-600 px-4 py-1.5 text-white text-xs font-semibold flex items-center justify-between shrink-0 shadow-sm">
            <div className="flex items-center gap-2">
              <WifiOff size={14} />
              <span>
                Offline Mode Active: New POS orders are saved locally and will auto-sync when connected.
              </span>
            </div>
          </div>
        )}

        {/* Plan Limit Warning Banner */}
        {isOverMenuLimit && (
          <div className="bg-red-600 px-4 py-1.5 text-white text-xs font-semibold flex items-center justify-between shrink-0 shadow-sm">
            <div className="flex items-center gap-2">
              <AlertTriangle size={14} />
              <span>
                Plan Quota Exceeded: Menu Items ({billingSummary.usage.menuItems} /{' '}
                {billingSummary.limits.menuItems}). Upgrade plan to lift restrictions.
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

        {/* White Top Header */}
        <AdminHeader
          title={title}
          resolvedCafeName={resolvedCafeName}
          tenantSlug={tenant.slug}
          customerUrl={env.customerUrl}
          posHref={getAppHref(env.posUrl)}
          canAccessPos={canAccessPos(user)}
          onOpenCommandPalette={() => setShowCommandPalette(true)}
          authorizedCafes={authorizedCafes}
          currentTenantId={user?.tenantId}
          onCafeSwitch={handleCafeSwitch}
          branches={branches}
          selectedBranchId={selectedBranchId}
          onBranchChange={handleBranchChange}
          isOnline={isOnline}
          pendingOrdersCount={pendingOrdersCount}
          onRefresh={handleRefresh}
          refreshing={refreshing}
          onOpenMobileMenu={() => setSidebarOpen(true)}
        />

        {/* Scrollable Workspace Body */}
        <main className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto bg-[var(--color-background,#F8FAF9)] p-4 pb-24 sm:p-6 sm:pb-[max(1.5rem,env(safe-area-inset-bottom))] lg:p-8 touch-scroll">
          {children}
        </main>

        {/* Mobile Bottom Navigation Bar (< 768px) */}
        <nav
          className="fixed bottom-0 left-0 right-0 z-40 flex min-h-[64px] items-center justify-around border-t border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)]/95 backdrop-blur-md px-1 pt-1 pb-[max(0.375rem,env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgba(17,24,39,0.06)] md:hidden select-none"
          aria-label="Mobile Bottom Navigation"
        >
          <NavLink
            to="/dashboard"
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center justify-center py-1 text-[10px] transition ${
                isActive ? 'text-[var(--color-primary,#047857)] font-semibold' : 'text-[var(--color-text-secondary,#64748B)] font-medium hover:text-[var(--color-primary,#047857)]'
              }`
            }
          >
            <LayoutDashboard size={18} className="mb-0.5" />
            <span>Home</span>
          </NavLink>

          <NavLink
            to="/orders"
            className={({ isActive }) =>
              `relative flex flex-1 flex-col items-center justify-center py-1 text-[10px] transition ${
                isActive ? 'text-[var(--color-primary,#047857)] font-semibold' : 'text-[var(--color-text-secondary,#64748B)] font-medium hover:text-[var(--color-primary,#047857)]'
              }`
            }
          >
            <div className="relative">
              <ShoppingBag size={18} className="mb-0.5" />
              {pendingOrdersCount > 0 && (
                <span className="absolute -top-1 -right-2 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-red-600 px-1 text-[8px] font-semibold text-white tabular-nums">
                  {pendingOrdersCount > 99 ? '99+' : pendingOrdersCount}
                </span>
              )}
            </div>
            <span>Orders</span>
          </NavLink>

          <NavLink
            to="/products"
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center justify-center py-1 text-[10px] transition ${
                isActive ? 'text-[var(--color-primary,#047857)] font-semibold' : 'text-[var(--color-text-secondary,#64748B)] font-medium hover:text-[var(--color-primary,#047857)]'
              }`
            }
          >
            <UtensilsCrossed size={18} className="mb-0.5" />
            <span>Menu</span>
          </NavLink>

          <NavLink
            to="/tables"
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center justify-center py-1 text-[10px] transition ${
                isActive ? 'text-[var(--color-primary,#047857)] font-semibold' : 'text-[var(--color-text-secondary,#64748B)] font-medium hover:text-[var(--color-primary,#047857)]'
              }`
            }
          >
            <Layers size={18} className="mb-0.5" />
            <span>Tables</span>
          </NavLink>

          <button
            type="button"
            onClick={() => setSidebarOpen((prev) => !prev)}
            aria-expanded={sidebarOpen}
            className={`flex flex-1 flex-col items-center justify-center py-1 text-[10px] transition cursor-pointer ${
              sidebarOpen ||
              !['/dashboard', '/', '/orders', '/products', '/tables'].some(
                (p) => location.pathname === p || (p !== '/' && location.pathname.startsWith(`${p}/`))
              )
                ? 'text-[var(--color-primary,#047857)] font-semibold'
                : 'text-[var(--color-text-secondary,#64748B)] font-medium hover:text-[var(--color-primary,#047857)]'
            }`}
            aria-label="Open navigation menu"
          >
            <Menu size={18} className="mb-0.5" />
            <span>More</span>
          </button>
        </nav>

        {/* Global Command Palette */}
        <CommandPaletteModal isOpen={showCommandPalette} onClose={() => setShowCommandPalette(false)} />
      </div>
    </div>
  );
}
