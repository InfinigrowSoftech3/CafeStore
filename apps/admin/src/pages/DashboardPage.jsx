import { useEffect, useState, useMemo, useCallback } from 'react';
import { NavLink } from 'react-router-dom';
import {
  ShoppingBag,
  Banknote,
  Clock,
  CheckCircle2,
  TrendingUp,
  AlertTriangle,
  ArrowUpRight,
  ArrowRight,
  RefreshCw,
  Layers,
  ChevronRight,
  Flame,
  Sparkles,
  TrendingDown,
  Minus,
  Coffee,
  BarChart3,
  UtensilsCrossed,
  QrCode,
  Users,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import api from '../services/api';
import { useTenant } from '../context/TenantContext';
import { useAuth } from '../context/AuthContext';
import { formatMoney } from '../utils/money';
import { subscribeToLiveStream } from '../utils/liveStream';
import KpiCard from '../components/common/KpiCard';
import DashboardStatCard from '../components/common/DashboardStatCard';

const formatYmd = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const getRangeBounds = (range) => {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);

  if (range === 'yesterday') {
    const from = new Date(startOfToday);
    from.setDate(from.getDate() - 1);
    const to = new Date(startOfToday.getTime() - 1);
    return { from, to };
  }

  if (range === '7d') {
    const from = new Date(startOfToday);
    from.setDate(from.getDate() - 6);
    return { from, to: now };
  }

  return { from: startOfToday, to: now };
};

const calcPercentChange = (current, previous) => {
  const cur = Number(current) || 0;
  const prev = Number(previous) || 0;
  if (prev === 0) return cur === 0 ? 0 : null;
  return Math.round(((cur - prev) / prev) * 1000) / 10;
};

const DashboardKpiCard = DashboardStatCard;

export default function DashboardPage() {
  const tenant = useTenant();
  const { user } = useAuth();

  const [dateRange, setDateRange] = useState('today');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');

  // Data states
  const [stats, setStats] = useState({
    orderCount: 0,
    revenue: 0,
    pending: 0,
    completed: 0,
    avgOrderValue: 0,
    prevCount: 0,
    prevRevenue: 0,
    prevAov: 0,
  });
  const [recentOrders, setRecentOrders] = useState([]);
  const [tables, setTables] = useState([]);
  const [topProducts, setTopProducts] = useState([]);
  const [hourlyData, setHourlyData] = useState([]);
  const [lowStockItems, setLowStockItems] = useState([]);
  const [checklist, setChecklist] = useState({
    menuAdded: false,
    tablesAdded: false,
    qrPrinted: false,
    staffInvited: false,
  });

  const currency = tenant.currency || '₹';
  const cafeName =
    (tenant.name && tenant.name !== 'Café')
      ? tenant.name
      : user?.tenantName || tenant.name || 'Café';

  const loadDashboardData = useCallback(async () => {
    try {
      setLoadError('');
      const { from, to } = getRangeBounds(dateRange);
      const ordersQueryDate =
        dateRange === 'today' ? 'today' : dateRange === 'yesterday' ? 'previous' : 'all';

      const canReadReport = ['owner', 'manager'].includes(String(user?.role || '').toLowerCase());
      const reportPromise =
        dateRange !== 'today' && canReadReport
          ? api
              .get(`/analytics/business-report?from=${formatYmd(from)}&to=${formatYmd(to)}`)
              .catch(() => ({ data: null }))
          : Promise.resolve({ data: null });

      const [
        ordersRes,
        analyticsRes,
        tablesRes,
        inventoryRes,
        menuRes,
        teamRes,
        reportRes,
      ] = await Promise.all([
        api.get(`/orders?date=${ordersQueryDate}&limit=100`),
        api.get('/analytics/summary').catch(() => ({ data: null })),
        api.get('/tables/floor-plan?limit=100').catch(() => ({ data: { tables: [] } })),
        api.get('/inventory/dashboard').catch(() => ({ data: null })),
        api.get('/menu?limit=100').catch(() => ({ data: { products: [] } })),
        api.get('/users?limit=100').catch(() => ({ data: { users: [] } })),
        reportPromise,
      ]);

      const rawOrders = ordersRes.data?.orders || [];
      const ordStats = ordersRes.data?.stats || {};
      const analytics = analyticsRes.data || {};
      const report = reportRes.data || null;
      const tableList = tablesRes.data?.tables || [];
      const prodList = menuRes.data?.products || [];
      const userList = teamRes.data?.users || [];

      const fromMs = from.getTime();
      const toMs = to.getTime();

      const scopedOrders =
        dateRange === 'today'
          ? rawOrders
          : rawOrders.filter((o) => {
              const t = new Date(o.createdAt).getTime();
              return t >= fromMs && t <= toMs;
            });

      const completedInScope = scopedOrders.filter((o) => o.orderStatus === 'completed').length;
      const pendingInScope = scopedOrders.filter((o) =>
        ['pending', 'confirmed', 'preparing'].includes(o.orderStatus)
      ).length;
      const revenueInScope = scopedOrders
        .filter((o) => o.orderStatus !== 'cancelled' && (o.paymentStatus === 'paid' || o.orderStatus === 'completed'))
        .reduce((sum, o) => sum + (Number(o.total) || 0), 0);

      let orderCount = 0;
      let revenue = 0;
      let pending = 0;
      let completed = 0;

      if (dateRange === 'today') {
        orderCount = ordStats.todayCount ?? analytics.kpi?.todayOrders ?? scopedOrders.length;
        revenue = ordStats.todayRevenue ?? analytics.kpi?.todayRevenue ?? revenueInScope;
        pending = ordStats.pending ?? pendingInScope;
        completed = ordStats.completed ?? completedInScope;
      } else {
        orderCount = report?.kpis?.totalOrders ?? scopedOrders.length;
        revenue = report?.kpis?.grossRevenue ?? Math.round(revenueInScope * 100) / 100;
        pending = pendingInScope;
        completed = completedInScope;
      }

      const avgOrderValue = orderCount > 0 ? Math.round(revenue / orderCount) : 0;
      const prevCount = ordStats.previousCount ?? 0;
      const prevRevenue = ordStats.previousRevenue ?? 0;
      const prevAov = prevCount > 0 ? Math.round(prevRevenue / prevCount) : 0;

      setStats({
        orderCount,
        revenue,
        pending,
        completed,
        avgOrderValue,
        prevCount,
        prevRevenue,
        prevAov,
      });

      setRecentOrders(scopedOrders);
      setTables(tableList);

      // Build hourly revenue + order buckets (8 AM to 11 PM) from scoped orders
      const hourlyRevenueMap = {};
      const hourlyOrdersMap = {};
      for (const ord of scopedOrders) {
        if (ord.orderStatus === 'cancelled') continue;
        const h = new Date(ord.createdAt).getHours();
        hourlyOrdersMap[h] = (hourlyOrdersMap[h] || 0) + 1;
        hourlyRevenueMap[h] = (hourlyRevenueMap[h] || 0) + (Number(ord.total) || 0);
      }

      // Merge historical order counts from analytics summary when viewing today and order buckets are empty
      if (dateRange === 'today' && Array.isArray(analytics.hourlyTraffic)) {
        for (const hRow of analytics.hourlyTraffic) {
          if (hourlyOrdersMap[hRow.hour] == null && hRow.orders > 0) {
            hourlyOrdersMap[hRow.hour] = hRow.orders;
          }
        }
      }

      const hoursSeries = [];
      for (let h = 8; h <= 23; h++) {
        const label = `${h % 12 || 12} ${h >= 12 ? 'PM' : 'AM'}`;
        hoursSeries.push({
          hourNum: h,
          hour: label,
          revenue: Math.round(hourlyRevenueMap[h] || 0),
          orders: hourlyOrdersMap[h] || 0,
        });
      }
      setHourlyData(hoursSeries);

      // Top products
      const productSource =
        dateRange !== 'today' && report?.topProducts?.length
          ? report.topProducts
          : analytics.topProducts;
      if (productSource && productSource.length > 0) {
        setTopProducts(productSource.slice(0, 5));
      } else {
        setTopProducts([]);
      }

      // Low stock items (backend returns `alerts` with `currentQuantity` and `minimumStock`)
      const rawAlerts = inventoryRes.data?.alerts || inventoryRes.data?.lowStockItems || [];
      setLowStockItems(Array.isArray(rawAlerts) ? rawAlerts.slice(0, 5) : []);

      // Checklist status
      setChecklist({
        menuAdded: prodList.length > 0,
        tablesAdded: tableList.length > 0,
        qrPrinted: tableList.length > 0,
        staffInvited: userList.length > 1,
      });
    } catch (err) {
      console.error('Error loading dashboard:', err);
      setLoadError(err?.response?.data?.error || err?.message || 'Unable to load dashboard metrics.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [dateRange, user?.role]);

  useEffect(() => {
    setLoading(true);
    loadDashboardData();
  }, [loadDashboardData]);

  // Real-time order & table updates via SSE stream + Socket.IO fallback
  useEffect(() => {
    const unsubOrders = subscribeToLiveStream('/orders/events/admin', {
      onEvent: (type, payload) => {
        if ((type === 'new-order' || type === 'order-update' || type === 'bill-updated' || type === 'table-status') && payload) {
          loadDashboardData();
        }
      },
    });
    const unsubTables = subscribeToLiveStream('/tables/events', {
      onEvent: () => loadDashboardData(),
    });
    return () => {
      if (typeof unsubOrders === 'function') unsubOrders();
      if (typeof unsubTables === 'function') unsubTables();
    };
  }, [loadDashboardData]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadDashboardData();
  };

  // Group live orders by stage
  const pendingQueue = useMemo(
    () => recentOrders.filter((o) => o.orderStatus === 'pending'),
    [recentOrders]
  );

  const preparingQueue = useMemo(
    () => recentOrders.filter((o) => ['confirmed', 'preparing'].includes(o.orderStatus)),
    [recentOrders]
  );

  const readyQueue = useMemo(
    () => recentOrders.filter((o) => o.orderStatus === 'ready'),
    [recentOrders]
  );

  const completedQueue = useMemo(
    () => recentOrders.filter((o) => o.orderStatus === 'completed'),
    [recentOrders]
  );

  const getElapsedMinutes = (dateStr) => {
    if (!dateStr) return '0m ago';
    const mins = Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000);
    return `${Math.max(0, mins)}m ago`;
  };

  // Table occupancy
  const occupiedTables = tables.filter((t) =>
    ['OCCUPIED', 'WAITING_PAYMENT'].includes(String(t.effectiveStatus || t.status || '').toUpperCase())
  ).length;
  const tableOccupancyPercent =
    tables.length > 0 ? Math.round((occupiedTables / tables.length) * 100) : 0;

  // Onboarding completion
  const checklistItems = [
    {
      key: 'menuAdded',
      title: 'Add Menu Items & Categories',
      desc: 'Setup dishes, prices, and dietary tags',
      to: '/products',
      icon: UtensilsCrossed,
    },
    {
      key: 'tablesAdded',
      title: 'Setup Dining Tables & Floor',
      desc: 'Configure seating zones and table numbers',
      to: '/tables',
      icon: Layers,
    },
    {
      key: 'staffInvited',
      title: 'Invite Staff & Kitchen Team',
      desc: 'Assign roles for Cashier, Manager & Chef',
      to: '/team',
      icon: Users,
    },
    {
      key: 'qrPrinted',
      title: 'Tables & QR Codes',
      desc: 'Download table QR codes for instant ordering',
      to: '/tables',
      icon: QrCode,
    },
  ];
  const completedChecklistCount = Object.values(checklist).filter(Boolean).length;
  const checklistProgressPercent = Math.round((completedChecklistCount / 4) * 100);
  const isAllChecklistDone = completedChecklistCount === 4;

  // Greeting & today formatted label
  const now = new Date();
  const currentHour = now.getHours();
  const greeting =
    currentHour < 12 ? 'Good morning' : currentHour < 17 ? 'Good afternoon' : 'Good evening';
  const todayLabel = now.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  // Real KPI growth comparisons
  const ordersChange =
    dateRange === 'today' ? calcPercentChange(stats.orderCount, stats.prevCount) : null;
  const revenueChange =
    dateRange === 'today' ? calcPercentChange(stats.revenue, stats.prevRevenue) : null;
  const aovChange =
    dateRange === 'today' ? calcPercentChange(stats.avgOrderValue, stats.prevAov) : null;
  const completionRate =
    stats.orderCount > 0 ? Math.round((stats.completed / stats.orderCount) * 100) : 0;

  // Peak hourly rush from real data
  const peakHourSlot = useMemo(() => {
    if (!hourlyData.length) return null;
    const best = hourlyData.reduce(
      (max, item) =>
        item.revenue > max.revenue || (item.revenue === max.revenue && item.orders > max.orders)
          ? item
          : max,
      hourlyData[0]
    );
    return best && (best.revenue > 0 || best.orders > 0) ? best : null;
  }, [hourlyData]);

  const hasHourlyRevenue = hourlyData.some((h) => h.revenue > 0);

  const rangeLabelText =
    dateRange === 'today' ? 'today' : dateRange === 'yesterday' ? 'yesterday' : 'over the last 7 days';

  const orderKpiLabel =
    dateRange === 'today'
      ? "Today's Orders"
      : dateRange === 'yesterday'
      ? "Yesterday's Orders"
      : '7-Day Orders';

  const flowStages = [
    {
      title: 'New Orders',
      count: pendingQueue.length,
      dot: 'bg-theme-warning',
      badge: 'bg-theme-warning-bg text-theme-warning-text border-theme-warning-border',
      ring: 'border-theme-warning-border bg-theme-warning-bg',
    },
    {
      title: 'In Kitchen',
      count: preparingQueue.length,
      dot: 'bg-orange-500',
      badge: 'bg-theme-warning-bg text-theme-warning-text border-theme-warning-border',
      ring: 'border-theme-warning-border bg-theme-warning-bg',
    },
    {
      title: 'Ready',
      count: readyQueue.length,
      dot: 'bg-theme-success',
      badge: 'bg-theme-success-bg text-theme-success-text border-theme-success-border',
      ring: 'border-theme-success-border bg-theme-success-bg',
    },
    {
      title: 'Completed',
      count: dateRange === 'today' ? Math.max(stats.completed, completedQueue.length) : completedQueue.length,
      dot: 'bg-theme-primary',
      badge: 'bg-theme-primary/[0.08] text-theme-primary-text border-theme-primary/20',
      ring: 'border-theme-primary/15 bg-theme-primary/[0.03]',
    },
  ];

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      {/* ── 1. Compact Operations Header ─────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-theme-border">
        <div className="min-w-0">
          <p className="text-xs font-medium text-theme-text-secondary">
            {todayLabel}
          </p>
          <h1 className="mt-0.5 font-display text-xl sm:text-2xl font-bold tracking-tight text-theme-text-primary">
            {greeting}, {cafeName}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-theme-text-secondary">
            {stats.orderCount} orders {rangeLabelText} · {stats.pending} active in kitchen
            {tables.length > 0 && ` · ${occupiedTables}/${tables.length} tables occupied`}
          </p>
        </div>

        {/* Date Filter Controls & Refresh */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="Dashboard date range"
            className="inline-flex rounded-xl border border-theme-border bg-theme-surface p-1 text-xs font-medium text-theme-text-secondary"
          >
            {[
              { key: 'today', label: 'Today' },
              { key: 'yesterday', label: 'Yesterday' },
              { key: '7d', label: '7 Days' },
            ].map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setDateRange(opt.key)}
                className={`rounded-lg px-3 py-1.5 transition-colors duration-150 cursor-pointer ${
                  dateRange === opt.key
                    ? 'bg-theme-primary text-theme-primary-foreground font-semibold'
                    : 'hover:text-theme-primary-text hover:bg-theme-hover'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-theme-border bg-theme-surface px-3 text-xs font-medium text-theme-text-primary hover:bg-theme-hover hover:border-theme-primary-border hover:text-theme-primary-text transition-colors duration-150 cursor-pointer disabled:opacity-60"
            title="Refresh dashboard metrics"
          >
            <RefreshCw size={14} className={refreshing ? 'animate-spin text-theme-primary-text' : 'text-theme-text-secondary'} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {/* Error State Banner */}
      {loadError && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-theme-danger-border bg-theme-danger-bg px-4 py-3.5 text-xs text-theme-danger-text"
        >
          <div className="flex items-center gap-2.5">
            <AlertTriangle size={16} className="shrink-0 text-theme-danger" />
            <span className="font-medium">{loadError}</span>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            className="self-start sm:self-auto rounded-lg bg-theme-primary px-3 py-1.5 text-xs font-semibold text-theme-primary-foreground hover:bg-theme-primary-hover transition-colors cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* ── 2. Getting Started Onboarding Card ──────────────────── */}
      {!isAllChecklistDone && (
        <section className="rounded-2xl border border-theme-card-border bg-theme-card p-5 sm:p-6 shadow-[0_1px_3px_var(--theme-shadow)]">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-theme-divider">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-theme-primary text-theme-primary-foreground shadow-xs">
                  <Sparkles size={14} />
                </span>
                <h3 className="font-display text-base sm:text-lg font-bold text-theme-text-primary">
                  Getting Started ({completedChecklistCount}/4 Completed)
                </h3>
                <span className="rounded-full border border-theme-primary-border bg-theme-primary-subtle px-2.5 py-0.5 text-[11px] font-semibold text-theme-primary-text">
                  {checklistProgressPercent}% Ready
                </span>
              </div>
              <p className="mt-1 text-xs text-theme-text-secondary">
                Complete these setup steps to launch seamless QR table ordering and kitchen display routing.
              </p>
            </div>

            <div className="w-full md:w-56">
              <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-theme-text-secondary">
                <span>Setup Progress</span>
                <span className="font-bold text-theme-primary-text">{checklistProgressPercent}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-theme-surface-muted border border-theme-border">
                <div
                  className="h-full rounded-full bg-theme-primary transition-all duration-500"
                  style={{ width: `${checklistProgressPercent}%` }}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-4">
            {checklistItems.map((item) => {
              const done = checklist[item.key];
              const ItemIcon = item.icon;
              return (
                <NavLink
                  key={item.key}
                  to={item.to}
                  className={`group flex flex-col justify-between rounded-xl border p-4 transition-[color,background-color,border-color,box-shadow] duration-150 ${
                    done
                      ? 'border-theme-primary-border bg-theme-primary-subtle text-theme-text-primary hover:border-theme-primary/50'
                      : 'border-theme-card-border bg-theme-card text-theme-text-primary hover:border-theme-primary-border hover:bg-theme-hover'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <span
                        className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                          done
                            ? 'border-theme-primary-border bg-theme-surface text-theme-primary-text'
                            : 'border-theme-border bg-theme-surface-muted text-theme-text-secondary group-hover:border-theme-primary-border group-hover:text-theme-primary-text'
                        }`}
                      >
                        <ItemIcon size={15} />
                      </span>
                      {done ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-theme-primary-border bg-theme-primary/15 px-2 py-0.5 text-[10px] font-semibold text-theme-primary-text">
                          <CheckCircle2 size={12} className="text-theme-primary-text" />
                          Done
                        </span>
                      ) : (
                        <span className="h-4 w-4 rounded-full border-2 border-theme-border-strong group-hover:border-theme-primary transition-colors" />
                      )}
                    </div>
                    <div className="text-xs font-bold text-theme-text-primary leading-snug">{item.title}</div>
                    <p className="mt-1 text-[11px] text-theme-text-secondary leading-relaxed">{item.desc}</p>
                  </div>

                  <div className="mt-3 flex items-center gap-1 text-[11px] font-semibold text-theme-primary-text">
                    <span>{done ? 'Review' : 'Set up now'}</span>
                    <ArrowUpRight size={12} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                </NavLink>
              );
            })}
          </div>
        </section>
      )}

      {/* ── 3. Five KPI Statistics Cards ────────────────────────── */}
      {loading ? (
        <div className="grid gap-3.5 sm:gap-4 grid-cols-2 lg:grid-cols-5">
          {[0, 1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className={`h-32 rounded-2xl border border-theme-card-border bg-theme-card p-5 animate-pulse ${
                idx === 4 ? 'col-span-2 lg:col-span-1' : ''
              }`}
            >
              <div className="h-3 w-24 rounded bg-theme-surface-elevated" />
              <div className="mt-4 h-7 w-20 rounded bg-theme-surface-elevated" />
              <div className="mt-5 h-3 w-28 rounded bg-theme-surface-muted" />
            </div>
          ))}
        </div>
      ) : (
        <section className="grid gap-4 grid-cols-2 lg:grid-cols-5">
          <DashboardKpiCard
            icon={ShoppingBag}
            label={orderKpiLabel}
            value={stats.orderCount}
            sublabel={dateRange === 'today' ? `Yesterday: ${stats.prevCount} orders` : `Filtered ${rangeLabelText}`}
            change={ordersChange}
            changeLabel={dateRange === 'today' ? 'vs yesterday' : 'Selected window'}
          />
          <DashboardKpiCard
            icon={Banknote}
            label="Gross Revenue"
            value={formatMoney(stats.revenue, currency)}
            sublabel={
              dateRange === 'today'
                ? `Yesterday: ${formatMoney(stats.prevRevenue, currency)}`
                : `Total ${rangeLabelText}`
            }
            change={revenueChange}
            changeLabel={dateRange === 'today' ? 'vs yesterday' : 'Gross sales'}
          />
          <DashboardKpiCard
            icon={Clock}
            label="Pending / Kitchen"
            value={stats.pending}
            sublabel={`${pendingQueue.length} new · ${preparingQueue.length} preparing`}
            badge={stats.pending > 0 ? 'Active' : null}
          />
          <DashboardKpiCard
            icon={CheckCircle2}
            label="Completed"
            value={stats.completed}
            sublabel={`${completionRate}% completion rate`}
          />
          <div className="col-span-2 lg:col-span-1">
            <DashboardKpiCard
              icon={TrendingUp}
              label="Avg Order Value"
              value={formatMoney(stats.avgOrderValue, currency)}
              sublabel={
                dateRange === 'today' && stats.prevAov > 0
                  ? `Yesterday: ${formatMoney(stats.prevAov, currency)}`
                  : 'Per order'
              }
              change={aovChange}
              changeLabel={dateRange === 'today' ? 'vs yesterday' : 'Basket avg'}
            />
          </div>
        </section>
      )}

      {/* ── 4. Live Orders Flow + Revenue by Hour ───────────────── */}
      <section className="grid gap-6 lg:grid-cols-12">
        {/* Left Column (7 cols): Live Orders Flow */}
        <div className="lg:col-span-7 rounded-2xl border border-theme-card-border bg-theme-card p-5 sm:p-6 shadow-[0_1px_3px_var(--theme-shadow)] space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-theme-divider">
            <div>
              <h2 className="text-base font-bold text-theme-text-primary">Live Orders</h2>
              <p className="mt-0.5 text-xs text-theme-text-secondary">
                Active queue from placement through pickup.
              </p>
            </div>
            <NavLink
              to="/orders"
              className="inline-flex items-center gap-1 rounded-xl border border-theme-border bg-theme-surface px-3 py-1.5 text-xs font-semibold text-theme-text-primary hover:bg-theme-hover hover:border-theme-primary-border hover:text-theme-primary-text transition-colors duration-150"
            >
              <span>All Orders</span>
              <ChevronRight size={14} />
            </NavLink>
          </div>

          {/* 4-Stage Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-theme-divider border-b border-theme-divider pb-4">
            {flowStages.map((stage) => (
              <div key={stage.title} className="py-2 sm:py-0 sm:px-4 first:sm:pl-0 last:sm:pr-0">
                <div className="flex items-center gap-1.5 text-xs text-theme-text-secondary font-medium">
                  <span className={`h-2 w-2 rounded-full shrink-0 ${stage.dot}`} />
                  <span className="truncate">{stage.title}</span>
                </div>
                <div className="mt-1 text-2xl font-bold text-theme-text-primary tabular-nums">
                  {stage.count}
                </div>
              </div>
            ))}
          </div>

          {/* Active Ticket Lists */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 divide-y sm:divide-y-0 sm:divide-x divide-theme-divider">
            {/* Column 1: New Orders */}
            <div className="pt-3 sm:pt-0 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-theme-text-primary pb-2 border-b border-theme-divider">
                <span>New</span>
                <span className="tabular-nums text-theme-text-secondary">{pendingQueue.length}</span>
              </div>

              <div className="divide-y divide-theme-divider max-h-[260px] overflow-y-auto custom-scrollbar pr-1">
                {pendingQueue.length === 0 ? (
                  <div className="py-6 text-center text-xs text-theme-text-secondary">No new orders.</div>
                ) : (
                  pendingQueue.slice(0, 5).map((order) => (
                    <div key={order._id} className="py-2.5 space-y-1">
                      <div className="flex items-center justify-between text-xs font-semibold text-theme-text-primary">
                        <span className="tabular-nums">#{order.orderNumber || order._id.slice(-4)}</span>
                        <span className="text-[11px] text-theme-warning-text tabular-nums">
                          {getElapsedMinutes(order.createdAt)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-theme-text-secondary">
                        <span className="truncate">{order.tableNumber ? `T${order.tableNumber}` : 'Takeaway'} · {order.items?.length || 1} items</span>
                        <span className="font-semibold text-theme-text-primary tabular-nums">{formatMoney(order.total, currency)}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Column 2: In Kitchen */}
            <div className="pt-3 sm:pt-0 sm:pl-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-theme-text-primary pb-2 border-b border-theme-divider">
                <span>Preparing</span>
                <span className="tabular-nums text-theme-text-secondary">{preparingQueue.length}</span>
              </div>

              <div className="divide-y divide-theme-divider max-h-[260px] overflow-y-auto custom-scrollbar pr-1">
                {preparingQueue.length === 0 ? (
                  <div className="py-6 text-center text-xs text-theme-text-secondary">Kitchen is clear.</div>
                ) : (
                  preparingQueue.slice(0, 5).map((order) => (
                    <div key={order._id} className="py-2.5 space-y-1">
                      <div className="flex items-center justify-between text-xs font-semibold text-theme-text-primary">
                        <span className="tabular-nums">#{order.orderNumber || order._id.slice(-4)}</span>
                        <span className="text-[11px] text-theme-text-secondary tabular-nums">
                          {getElapsedMinutes(order.createdAt)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-theme-text-secondary">
                        <span className="truncate">{order.tableNumber ? `T${order.tableNumber}` : 'Takeaway'} · {order.items?.length || 1} items</span>
                        <span className="font-semibold text-theme-text-primary tabular-nums">{formatMoney(order.total, currency)}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Column 3: Ready */}
            <div className="pt-3 sm:pt-0 sm:pl-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-theme-text-primary pb-2 border-b border-theme-divider">
                <span>Ready</span>
                <span className="tabular-nums text-theme-text-secondary">{readyQueue.length}</span>
              </div>

              <div className="divide-y divide-theme-divider max-h-[260px] overflow-y-auto custom-scrollbar pr-1">
                {readyQueue.length === 0 ? (
                  <div className="py-6 text-center text-xs text-theme-text-secondary">None waiting for pickup.</div>
                ) : (
                  readyQueue.slice(0, 5).map((order) => (
                    <div key={order._id} className="py-2.5 space-y-1">
                      <div className="flex items-center justify-between text-xs font-semibold text-theme-text-primary">
                        <span className="tabular-nums">#{order.orderNumber || order._id.slice(-4)}</span>
                        <span className="text-[11px] text-theme-success-text tabular-nums">
                          {getElapsedMinutes(order.createdAt)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-theme-text-secondary">
                        <span className="truncate">{order.tableNumber ? `T${order.tableNumber}` : 'Counter'} · {order.items?.length || 1} items</span>
                        <span className="font-semibold text-theme-text-primary tabular-nums">{formatMoney(order.total, currency)}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column (5 cols): Revenue by Hour Bar Chart */}
        <div className="lg:col-span-5 rounded-2xl border border-theme-card-border bg-theme-card p-5 sm:p-6 shadow-[0_1px_3px_var(--theme-shadow)] flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-2 mb-1">
              <div>
                <h2 className="text-base font-bold text-theme-text-primary">Revenue by Hour</h2>
                <p className="text-xs text-theme-text-secondary mt-0.5">
                  Sales distribution ({rangeLabelText}).
                </p>
              </div>
            </div>

            <div className="mt-4 h-64 w-full">
              {!hasHourlyRevenue && !hourlyData.some((h) => h.orders > 0) ? (
                <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-theme-border bg-theme-surface-muted p-6 text-center">
                  <BarChart3 size={22} className="text-theme-text-secondary mb-2" />
                  <p className="text-xs font-semibold text-theme-text-primary">No hourly revenue yet</p>
                  <p className="text-xs text-theme-text-secondary mt-0.5">
                    Bars appear as orders come in {rangeLabelText}.
                  </p>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={hourlyData} margin={{ top: 10, right: 6, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--theme-chart-grid)" vertical={false} />
                    <XAxis
                      dataKey="hour"
                      tick={{ fontSize: 10, fill: 'var(--theme-chart-axis)' }}
                      tickLine={false}
                      axisLine={false}
                      interval={2}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: 'var(--theme-chart-axis)' }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => `${currency}${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`}
                    />
                    <Tooltip
                      cursor={{ fill: 'var(--theme-primary-subtle)' }}
                      formatter={(val, name) =>
                        name === 'revenue'
                          ? [formatMoney(val, currency), 'Revenue']
                          : [val, 'Orders']
                      }
                      contentStyle={{
                        borderRadius: '10px',
                        border: '1px solid var(--theme-card-border)',
                        backgroundColor: 'var(--theme-surface-elevated)',
                        color: 'var(--theme-text-primary)',
                        fontSize: '12px',
                        boxShadow: '0 8px 24px var(--theme-shadow)',
                      }}
                      labelStyle={{
                        color: 'var(--theme-text-secondary)',
                        fontWeight: 600,
                      }}
                      itemStyle={{
                        color: 'var(--theme-text-primary)',
                      }}
                    />
                    <Bar
                      dataKey="revenue"
                      fill="var(--theme-chart-1, var(--theme-primary))"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={26}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-theme-divider flex flex-wrap items-center justify-between gap-2 text-xs text-theme-text-secondary">
            <span>
              {peakHourSlot ? (
                <>
                  Peak at <strong className="text-theme-text-primary">{peakHourSlot.hour}</strong> (
                  {formatMoney(peakHourSlot.revenue, currency)} · {peakHourSlot.orders} orders)
                </>
              ) : (
                'Peak hour highlights once orders arrive'
              )}
            </span>
            <NavLink
              to="/analytics"
              className="inline-flex items-center gap-1 font-semibold text-theme-primary-text hover:text-theme-primary-hover hover:underline"
            >
              <span>Reports</span>
              <ArrowRight size={12} />
            </NavLink>
          </div>
        </div>
      </section>

      {/* ── 5. Bottom Row: Top Selling Items + Floor Occupancy + Low Stock ─ */}
      <section className="grid gap-6 md:grid-cols-3">
        {/* Widget 1: Top Selling Items */}
        <div className="rounded-2xl border border-theme-card-border bg-theme-card p-5 shadow-[0_1px_3px_var(--theme-shadow)] flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-theme-divider">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-theme-primary-subtle text-theme-primary-text border border-theme-primary-border">
                  <Flame size={15} />
                </span>
                <h3 className="font-display text-base font-bold text-theme-text-primary">Top Selling Items</h3>
              </div>
              <span className="text-[11px] font-semibold text-theme-text-secondary uppercase tracking-wider">Volume</span>
            </div>

            <div className="mt-3.5 space-y-3">
              {topProducts.length === 0 ? (
                <div className="py-8 text-center text-xs text-theme-text-secondary">No sales recorded yet.</div>
              ) : (
                topProducts.map((p, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                          idx === 0
                            ? 'bg-theme-primary-subtle text-theme-primary-text border border-theme-primary-border'
                            : 'bg-theme-surface-muted text-theme-text-primary border border-theme-border'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span className="font-semibold text-theme-text-primary truncate">{p.name}</span>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-bold text-theme-text-primary">{p.quantity} sold</span>
                      <span className="text-[10px] text-theme-text-secondary block font-mono">
                        {formatMoney(p.revenue, currency)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <NavLink
            to="/products"
            className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-theme-border bg-theme-surface-muted text-xs font-semibold text-theme-text-primary hover:bg-theme-hover hover:text-theme-primary-text hover:border-theme-primary-border transition-colors duration-150"
          >
            <span>Manage Menu Catalog</span>
            <ArrowUpRight size={13} />
          </NavLink>
        </div>

        {/* Widget 2: Table Occupancy Mini-Map */}
        <div className="rounded-2xl border border-theme-card-border bg-theme-card p-5 shadow-[0_1px_3px_var(--theme-shadow)] flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-theme-divider">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-theme-primary-subtle text-theme-primary-text border border-theme-primary-border">
                  <Layers size={15} />
                </span>
                <h3 className="font-display text-base font-bold text-theme-text-primary">Floor Occupancy</h3>
              </div>
              <span className="text-[11px] font-semibold text-theme-primary-text bg-theme-primary-subtle border border-theme-primary-border px-2.5 py-0.5 rounded-full">
                {tableOccupancyPercent}% Full
              </span>
            </div>

            <div className="mt-3.5 space-y-3">
              <div className="flex items-center justify-between text-xs text-theme-text-secondary font-medium">
                <span>
                  <strong className="text-theme-text-primary">{occupiedTables}</strong> occupied of{' '}
                  <strong className="text-theme-text-primary">{tables.length}</strong> tables
                </span>
                <span className="font-mono text-[11px]">{tables.length - occupiedTables} vacant</span>
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 max-h-40 overflow-y-auto p-0.5 custom-scrollbar">
                {tables.length === 0 ? (
                  <div className="col-span-full py-8 text-center text-xs text-theme-text-secondary">
                    No tables configured.{' '}
                    <NavLink to="/tables" className="text-theme-primary-text underline font-semibold">
                      Add tables
                    </NavLink>
                  </div>
                ) : (
                  tables.map((tbl) => {
                    const num = tbl.tableNumber ?? tbl.number ?? '?';
                    const st = String(tbl.effectiveStatus || tbl.status || '').toUpperCase();
                    const isOcc = ['OCCUPIED', 'WAITING_PAYMENT'].includes(st);
                    const isReserved = st === 'RESERVED';
                    return (
                      <div
                        key={tbl._id || num}
                        className={`flex flex-col items-center justify-center h-12 rounded-lg border text-[11px] font-semibold transition-colors ${
                          isOcc
                            ? 'bg-theme-warning-bg border-theme-warning-border text-theme-warning-text'
                            : isReserved
                            ? 'bg-theme-info-bg border-theme-info-border text-theme-info-text'
                            : 'bg-theme-surface-muted border-theme-border text-theme-text-secondary'
                        }`}
                        title={`Table ${num} (${isOcc ? 'Occupied' : isReserved ? 'Reserved' : 'Available'})`}
                      >
                        <span className="tabular-nums">T{num}</span>
                        <span className="text-[9px] font-medium">
                          {isOcc ? 'Busy' : isReserved ? 'Held' : 'Free'}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          <NavLink
            to="/tables"
            className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-theme-border bg-theme-surface-muted text-xs font-semibold text-theme-text-primary hover:bg-theme-hover hover:text-theme-primary-text hover:border-theme-primary-border transition-colors duration-150"
          >
            <span>Open Floor Plan Canvas</span>
            <ArrowUpRight size={13} />
          </NavLink>
        </div>

        {/* Widget 3: Low Stock Buffer */}
        <div className="rounded-2xl border border-theme-card-border bg-theme-card p-5 shadow-[0_1px_3px_var(--theme-shadow)] flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-theme-divider">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-theme-danger-bg text-theme-danger border border-theme-danger-border">
                  <AlertTriangle size={15} />
                </span>
                <h3 className="font-display text-base font-bold text-theme-text-primary">Low Stock Buffer</h3>
              </div>
              <span className="text-[10px] font-semibold text-theme-danger-text bg-theme-danger-bg border border-theme-danger-border px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                Alerts
              </span>
            </div>

            <div className="mt-3.5 space-y-2.5">
              {lowStockItems.length === 0 ? (
                <div className="py-8 text-center text-xs text-theme-success-text flex flex-col items-center gap-1.5 font-semibold">
                  <CheckCircle2 size={22} className="text-theme-success" />
                  <span>All ingredients above reorder levels!</span>
                </div>
              ) : (
                lowStockItems.map((item, idx) => {
                  const qty = item.currentQuantity ?? item.currentStock ?? 0;
                  const min = item.minimumStock ?? item.reorderLevel ?? 0;
                  return (
                    <div
                      key={item._id || idx}
                      className="flex items-center justify-between p-2.5 rounded-lg bg-theme-danger-bg border border-theme-danger-border text-xs"
                    >
                      <div className="min-w-0 pr-2">
                        <span className="font-semibold text-theme-danger-text block truncate">{item.name}</span>
                        <span className="text-[11px] text-theme-danger-text opacity-85">
                          Min: {min} {item.unit}
                        </span>
                      </div>
                      <span className="font-semibold text-theme-danger-text tabular-nums shrink-0">
                        {qty} {item.unit}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <NavLink
            to="/inventory"
            className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-theme-border bg-theme-surface-muted text-xs font-semibold text-theme-text-primary hover:bg-theme-hover hover:text-theme-primary-text hover:border-theme-primary-border transition-colors duration-150"
          >
            <span>Manage Inventory &amp; POs</span>
            <ArrowUpRight size={13} />
          </NavLink>
        </div>
      </section>
    </div>
  );
}
