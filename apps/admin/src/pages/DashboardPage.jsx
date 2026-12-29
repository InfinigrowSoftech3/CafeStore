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

function DashboardKpiCard({
  icon: Icon,
  label,
  value,
  sublabel,
  change,
  changeLabel,
  badge,
  accent = 'emerald',
}) {
  const accentMap = {
    emerald: {
      bar: 'bg-[#064E3B]',
      iconWrap: 'bg-emerald-50 text-[#064E3B] border-emerald-200/70',
    },
    gold: {
      bar: 'bg-[#D4AF63]',
      iconWrap: 'bg-[#FBF7EB] text-[#9A7220] border-[#D4AF63]/40',
    },
    amber: {
      bar: 'bg-amber-500',
      iconWrap: 'bg-amber-50 text-amber-700 border-amber-200/80',
    },
    teal: {
      bar: 'bg-emerald-600',
      iconWrap: 'bg-teal-50 text-emerald-700 border-teal-200/80',
    },
    forest: {
      bar: 'bg-[#0B3D2E]',
      iconWrap: 'bg-[#064E3B]/[0.07] text-[#0B3D2E] border-[#064E3B]/15',
    },
  };

  const palette = accentMap[accent] || accentMap.emerald;
  const isPositive = typeof change === 'number' && change > 0;
  const isNegative = typeof change === 'number' && change < 0;
  const isNeutral = typeof change === 'number' && change === 0;

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#E7E5DF] bg-white p-4 sm:p-5 shadow-[0_2px_12px_-4px_rgba(6,78,59,0.06),0_1px_3px_rgba(15,23,42,0.03)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#064E3B]/20 hover:shadow-[0_10px_24px_-8px_rgba(6,78,59,0.12)] flex flex-col justify-between">
      <div className={`absolute inset-x-0 top-0 h-[3px] ${palette.bar}`} />

      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#718096] truncate">
              {label}
            </span>
            {badge && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 border border-amber-200/80 shrink-0">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
                {badge}
              </span>
            )}
          </div>

          <div className="mt-2 font-display text-2xl sm:text-[26px] font-extrabold tracking-tight text-[#172B27] tabular-nums truncate">
            {value}
          </div>

          {sublabel && (
            <div className="mt-1 text-[11px] font-medium text-[#718096] truncate">
              {sublabel}
            </div>
          )}
        </div>

        {Icon && (
          <div
            className={`flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl border shadow-2xs ${palette.iconWrap}`}
          >
            <Icon size={19} strokeWidth={2} />
          </div>
        )}
      </div>

      {(typeof change === 'number' || changeLabel) && (
        <div className="mt-3.5 pt-3 border-t border-stone-100 flex items-center justify-between gap-2 text-xs">
          {typeof change === 'number' ? (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0 border ${
                isPositive
                  ? 'bg-emerald-50 text-[#064E3B] border-emerald-200'
                  : isNegative
                  ? 'bg-rose-50 text-rose-800 border-rose-200'
                  : 'bg-stone-50 text-[#718096] border-stone-200'
              }`}
            >
              {isPositive && <TrendingUp size={11} />}
              {isNegative && <TrendingDown size={11} />}
              {isNeutral && <Minus size={11} />}
              <span>{isPositive ? `+${change}` : change}%</span>
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full bg-[#064E3B]/[0.06] px-2 py-0.5 text-[10px] font-semibold text-[#064E3B] shrink-0">
              Live
            </span>
          )}
          <span className="text-[11px] font-medium text-[#718096] truncate text-right">
            {changeLabel}
          </span>
        </div>
      )}
    </div>
  );
}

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
      dot: 'bg-amber-500',
      badge: 'bg-amber-50 text-amber-800 border-amber-200',
      ring: 'border-amber-200/80 bg-amber-50/40',
    },
    {
      title: 'In Kitchen',
      count: preparingQueue.length,
      dot: 'bg-orange-500',
      badge: 'bg-orange-50 text-orange-800 border-orange-200',
      ring: 'border-orange-200/80 bg-orange-50/40',
    },
    {
      title: 'Ready',
      count: readyQueue.length,
      dot: 'bg-emerald-500',
      badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      ring: 'border-emerald-200/80 bg-emerald-50/40',
    },
    {
      title: 'Completed',
      count: dateRange === 'today' ? Math.max(stats.completed, completedQueue.length) : completedQueue.length,
      dot: 'bg-[#064E3B]',
      badge: 'bg-[#064E3B]/[0.08] text-[#064E3B] border-[#064E3B]/20',
      ring: 'border-[#064E3B]/15 bg-[#064E3B]/[0.03]',
    },
  ];

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      {/* ── 1. Compact Operations Header ─────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[var(--border-primary)]">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            {todayLabel}
          </p>
          <h1 className="mt-0.5 text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            {greeting}, {cafeName}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[var(--text-secondary)]">
            {stats.orderCount} orders {rangeLabelText} · {stats.pending} active in kitchen
            {tables.length > 0 && ` · ${occupiedTables}/${tables.length} tables occupied`}
          </p>
        </div>

        {/* Date Filter Controls & Refresh */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="Dashboard date range"
            className="inline-flex rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] p-1 text-xs font-medium text-[var(--text-secondary)]"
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
                className={`rounded-lg px-3 py-1.5 transition cursor-pointer ${
                  dateRange === opt.key
                    ? 'bg-[var(--brand-primary)] text-white font-semibold'
                    : 'hover:text-[var(--text-primary)] hover:bg-[var(--hover-bg)]'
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
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--hover-bg)] transition cursor-pointer disabled:opacity-60"
            title="Refresh dashboard metrics"
          >
            <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {/* Error State Banner */}
      {loadError && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50/90 px-4 py-3.5 text-xs text-rose-900"
        >
          <div className="flex items-center gap-2.5">
            <AlertTriangle size={16} className="shrink-0 text-rose-600" />
            <span className="font-medium">{loadError}</span>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            className="self-start sm:self-auto rounded-lg bg-[#064E3B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0B3D2E] transition cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* ── 2. Getting Started Onboarding Card ──────────────────── */}
      {!isAllChecklistDone && (
        <section className="rounded-2xl border border-[#E7E5DF] bg-white p-5 sm:p-6 shadow-[0_2px_12px_-4px_rgba(6,78,59,0.06)]">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-stone-100">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#064E3B] text-white shadow-2xs">
                  <Sparkles size={14} />
                </span>
                <h3 className="font-display text-base sm:text-lg font-bold text-[#172B27]">
                  Getting Started ({completedChecklistCount}/4 Completed)
                </h3>
                <span className="rounded-full border border-[#D4AF63]/40 bg-[#FBF7EB] px-2.5 py-0.5 text-[11px] font-bold text-[#8A6518]">
                  {checklistProgressPercent}% Ready
                </span>
              </div>
              <p className="mt-1 text-xs text-[#718096]">
                Complete these setup steps to launch seamless QR table ordering and kitchen display routing.
              </p>
            </div>

            <div className="w-full md:w-56">
              <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-[#718096]">
                <span>Setup Progress</span>
                <span className="font-bold text-[#064E3B]">{checklistProgressPercent}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F3F0E8] border border-[#E7E5DF]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#064E3B] to-[#10B981] transition-all duration-500"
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
                  className={`group flex flex-col justify-between rounded-xl border p-4 transition-all duration-200 ${
                    done
                      ? 'border-emerald-200/90 bg-emerald-50/55 text-[#172B27] hover:border-emerald-300'
                      : 'border-[#E7E5DF] bg-white text-[#172B27] hover:border-[#064E3B]/35 hover:bg-[#FAFAF7]'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <span
                        className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
                          done
                            ? 'border-emerald-200 bg-emerald-100/80 text-[#064E3B]'
                            : 'border-stone-200 bg-stone-50 text-[#718096]'
                        }`}
                      >
                        <ItemIcon size={15} />
                      </span>
                      {done ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100/90 px-2 py-0.5 text-[10px] font-bold text-[#064E3B]">
                          <CheckCircle2 size={12} className="text-emerald-600" />
                          Done
                        </span>
                      ) : (
                        <span className="h-4 w-4 rounded-full border-2 border-stone-300 group-hover:border-[#064E3B]/50 transition-colors" />
                      )}
                    </div>
                    <div className="text-xs font-bold text-[#172B27] leading-snug">{item.title}</div>
                    <p className="mt-1 text-[11px] text-[#718096] leading-relaxed">{item.desc}</p>
                  </div>

                  <div className="mt-3 flex items-center gap-1 text-[11px] font-bold text-[#064E3B]">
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
              className={`h-32 rounded-2xl border border-[#E7E5DF] bg-white p-5 animate-pulse ${
                idx === 4 ? 'col-span-2 lg:col-span-1' : ''
              }`}
            >
              <div className="h-3 w-24 rounded bg-stone-200" />
              <div className="mt-4 h-7 w-20 rounded bg-stone-200" />
              <div className="mt-5 h-3 w-28 rounded bg-stone-100" />
            </div>
          ))}
        </div>
      ) : (
        <section className="grid gap-4 grid-cols-2 lg:grid-cols-5">
          <KpiCard
            icon={ShoppingBag}
            label={orderKpiLabel}
            value={stats.orderCount}
            sublabel={dateRange === 'today' ? `Yesterday: ${stats.prevCount} orders` : `Filtered ${rangeLabelText}`}
            change={ordersChange}
            changeLabel={dateRange === 'today' ? 'vs yesterday' : 'Selected window'}
          />
          <KpiCard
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
          <KpiCard
            icon={Clock}
            label="Pending / Kitchen"
            value={stats.pending}
            sublabel={`${pendingQueue.length} new · ${preparingQueue.length} preparing`}
            badge={stats.pending > 0 ? 'Active' : null}
          />
          <KpiCard
            icon={CheckCircle2}
            label="Completed"
            value={stats.completed}
            sublabel={`${completionRate}% completion rate`}
          />
          <div className="col-span-2 lg:col-span-1">
            <KpiCard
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
        <div className="lg:col-span-7 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">Live Orders</h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Active queue from placement through pickup.
              </p>
            </div>
            <NavLink
              to="/orders"
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-primary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--hover-bg)] transition"
            >
              <span>All Orders</span>
              <ChevronRight size={14} />
            </NavLink>
          </div>

          {/* 4-Stage Summary Strip (clean divider layout instead of nested cards) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-subtle)] border-b border-[var(--border-subtle)] pb-4">
            {flowStages.map((stage) => (
              <div key={stage.title} className="py-2 sm:py-0 sm:px-4 first:sm:pl-0 last:sm:pr-0">
                <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                  <span className={`h-2 w-2 rounded-full shrink-0 ${stage.dot}`} />
                  <span className="truncate">{stage.title}</span>
                </div>
                <div className="mt-1 text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
                  {stage.count}
                </div>
              </div>
            ))}
          </div>

          {/* Active Ticket Lists */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-subtle)]">
            {/* Column 1: New Orders */}
            <div className="pt-3 sm:pt-0 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-secondary)] pb-2 border-b border-[var(--border-subtle)]">
                <span>New</span>
                <span className="tabular-nums text-[var(--text-muted)]">{pendingQueue.length}</span>
              </div>

              <div className="divide-y divide-[var(--border-subtle)] max-h-[260px] overflow-y-auto custom-scrollbar pr-1">
                {pendingQueue.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[var(--text-muted)]">No new orders.</div>
                ) : (
                  pendingQueue.slice(0, 5).map((order) => (
                    <div key={order._id} className="py-2.5 space-y-1">
                      <div className="flex items-center justify-between text-xs font-medium text-[var(--text-primary)]">
                        <span className="tabular-nums">#{order.orderNumber || order._id.slice(-4)}</span>
                        <span className="text-[11px] text-[var(--warning-text)] tabular-nums">
                          {getElapsedMinutes(order.createdAt)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                        <span className="truncate">{order.tableNumber ? `T${order.tableNumber}` : 'Takeaway'} · {order.items?.length || 1} items</span>
                        <span className="font-medium text-[var(--text-primary)] tabular-nums">{formatMoney(order.total, currency)}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Column 2: In Kitchen */}
            <div className="pt-3 sm:pt-0 sm:pl-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-secondary)] pb-2 border-b border-[var(--border-subtle)]">
                <span>Preparing</span>
                <span className="tabular-nums text-[var(--text-muted)]">{preparingQueue.length}</span>
              </div>

              <div className="divide-y divide-[var(--border-subtle)] max-h-[260px] overflow-y-auto custom-scrollbar pr-1">
                {preparingQueue.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[var(--text-muted)]">Kitchen is clear.</div>
                ) : (
                  preparingQueue.slice(0, 5).map((order) => (
                    <div key={order._id} className="py-2.5 space-y-1">
                      <div className="flex items-center justify-between text-xs font-medium text-[var(--text-primary)]">
                        <span className="tabular-nums">#{order.orderNumber || order._id.slice(-4)}</span>
                        <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                          {getElapsedMinutes(order.createdAt)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                        <span className="truncate">{order.tableNumber ? `T${order.tableNumber}` : 'Takeaway'} · {order.items?.length || 1} items</span>
                        <span className="font-medium text-[var(--text-primary)] tabular-nums">{formatMoney(order.total, currency)}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Column 3: Ready */}
            <div className="pt-3 sm:pt-0 sm:pl-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-secondary)] pb-2 border-b border-[var(--border-subtle)]">
                <span>Ready</span>
                <span className="tabular-nums text-[var(--text-muted)]">{readyQueue.length}</span>
              </div>

              <div className="divide-y divide-[var(--border-subtle)] max-h-[260px] overflow-y-auto custom-scrollbar pr-1">
                {readyQueue.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[var(--text-muted)]">None waiting for pickup.</div>
                ) : (
                  readyQueue.slice(0, 5).map((order) => (
                    <div key={order._id} className="py-2.5 space-y-1">
                      <div className="flex items-center justify-between text-xs font-medium text-[var(--text-primary)]">
                        <span className="tabular-nums">#{order.orderNumber || order._id.slice(-4)}</span>
                        <span className="text-[11px] text-[var(--success-text)] tabular-nums">
                          {getElapsedMinutes(order.createdAt)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                        <span className="truncate">{order.tableNumber ? `T${order.tableNumber}` : 'Counter'} · {order.items?.length || 1} items</span>
                        <span className="font-medium text-[var(--text-primary)] tabular-nums">{formatMoney(order.total, currency)}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column (5 cols): Revenue by Hour Bar Chart */}
        <div className="lg:col-span-5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-2 mb-1">
              <div>
                <h2 className="text-base font-semibold text-[var(--text-primary)]">Revenue by Hour</h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Sales distribution ({rangeLabelText}).
                </p>
              </div>
            </div>

            <div className="mt-4 h-64 w-full">
              {!hasHourlyRevenue && !hourlyData.some((h) => h.orders > 0) ? (
                <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-primary)] bg-[var(--bg-elevated)]/40 p-6 text-center">
                  <BarChart3 size={22} className="text-[var(--text-muted)] mb-2" />
                  <p className="text-xs font-medium text-[var(--text-primary)]">No hourly revenue yet</p>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Bars appear as orders come in {rangeLabelText}.
                  </p>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={hourlyData} margin={{ top: 10, right: 6, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                    <XAxis
                      dataKey="hour"
                      tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                      tickLine={false}
                      axisLine={false}
                      interval={2}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => `${currency}${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`}
                    />
                    <Tooltip
                      cursor={{ fill: 'var(--hover-bg)' }}
                      formatter={(val, name) =>
                        name === 'revenue'
                          ? [formatMoney(val, currency), 'Revenue']
                          : [val, 'Orders']
                      }
                      contentStyle={{
                        borderRadius: '10px',
                        border: '1px solid var(--border-primary)',
                        backgroundColor: 'var(--popover-bg)',
                        color: 'var(--text-primary)',
                        fontSize: '12px',
                      }}
                    />
                    <Bar
                      dataKey="revenue"
                      fill="var(--brand-primary)"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={26}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
            <span>
              {peakHourSlot ? (
                <>
                  Peak at <strong className="text-[var(--text-primary)]">{peakHourSlot.hour}</strong> (
                  {formatMoney(peakHourSlot.revenue, currency)} · {peakHourSlot.orders} orders)
                </>
              ) : (
                'Peak hour highlights once orders arrive'
              )}
            </span>
            <NavLink
              to="/analytics"
              className="inline-flex items-center gap-1 font-medium text-[var(--brand-primary)] hover:underline"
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
        <div className="rounded-2xl border border-[#E7E5DF] bg-white p-5 shadow-[0_2px_12px_-4px_rgba(6,78,59,0.06)] flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-600 border border-amber-200/70">
                  <Flame size={15} />
                </span>
                <h3 className="font-display text-base font-bold text-[#172B27]">Top Selling Items</h3>
              </div>
              <span className="text-[11px] font-bold text-[#718096] uppercase tracking-wider">Volume</span>
            </div>

            <div className="mt-3.5 space-y-3">
              {topProducts.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#718096]">No sales recorded yet.</div>
              ) : (
                topProducts.map((p, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                          idx === 0
                            ? 'bg-[#FBF7EB] text-[#8A6518] border border-[#D4AF63]/50'
                            : 'bg-[#FAFAF7] text-[#172B27] border border-[#E7E5DF]'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span className="font-semibold text-[#172B27] truncate">{p.name}</span>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-bold text-[#172B27]">{p.quantity} sold</span>
                      <span className="text-[10px] text-[#718096] block font-mono">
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
            className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-[#E7E5DF] bg-[#FAFAF7] text-xs font-bold text-[#172B27] hover:bg-emerald-50/60 hover:text-[#064E3B] hover:border-[#064E3B]/25 transition"
          >
            <span>Manage Menu Catalog</span>
            <ArrowUpRight size={13} />
          </NavLink>
        </div>

        {/* Widget 2: Table Occupancy Mini-Map */}
        <div className="rounded-2xl border border-[#E7E5DF] bg-white p-5 shadow-[0_2px_12px_-4px_rgba(6,78,59,0.06)] flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-[#064E3B] border border-emerald-200/70">
                  <Layers size={15} />
                </span>
                <h3 className="font-display text-base font-bold text-[#172B27]">Floor Occupancy</h3>
              </div>
              <span className="text-[11px] font-bold text-[#064E3B] bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                {tableOccupancyPercent}% Full
              </span>
            </div>

            <div className="mt-3.5 space-y-3">
              <div className="flex items-center justify-between text-xs text-[#718096] font-medium">
                <span>
                  <strong className="text-[#172B27]">{occupiedTables}</strong> occupied of{' '}
                  <strong className="text-[#172B27]">{tables.length}</strong> tables
                </span>
                <span className="font-mono text-[11px]">{tables.length - occupiedTables} vacant</span>
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 max-h-40 overflow-y-auto p-0.5 custom-scrollbar">
                {tables.length === 0 ? (
                  <div className="col-span-full py-8 text-center text-xs text-[#718096]">
                    No tables configured.{' '}
                    <NavLink to="/tables" className="text-[#064E3B] underline font-bold">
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
                        className={`flex flex-col items-center justify-center h-12 rounded-lg border text-[11px] font-semibold transition ${
                          isOcc
                            ? 'bg-[var(--warning-bg)] border-[var(--warning-border)] text-[var(--warning-text)]'
                            : isReserved
                            ? 'bg-[var(--info-bg)] border-[var(--info-border)] text-[var(--info-text)]'
                            : 'bg-[var(--bg-elevated)] border-[var(--border-primary)] text-[var(--text-secondary)]'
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
            className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-[#E7E5DF] bg-[#FAFAF7] text-xs font-bold text-[#172B27] hover:bg-emerald-50/60 hover:text-[#064E3B] hover:border-[#064E3B]/25 transition"
          >
            <span>Open Floor Plan Canvas</span>
            <ArrowUpRight size={13} />
          </NavLink>
        </div>

        {/* Widget 3: Low Stock Buffer */}
        <div className="rounded-2xl border border-[#E7E5DF] bg-white p-5 shadow-[0_2px_12px_-4px_rgba(6,78,59,0.06)] flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 text-rose-600 border border-rose-200/70">
                  <AlertTriangle size={15} />
                </span>
                <h3 className="font-display text-base font-bold text-[#172B27]">Low Stock Buffer</h3>
              </div>
              <span className="text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                Alerts
              </span>
            </div>

            <div className="mt-3.5 space-y-2.5">
              {lowStockItems.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#064E3B] flex flex-col items-center gap-1.5 font-semibold">
                  <CheckCircle2 size={22} className="text-emerald-600" />
                  <span>All ingredients above reorder levels!</span>
                </div>
              ) : (
                lowStockItems.map((item, idx) => {
                  const qty = item.currentQuantity ?? item.currentStock ?? 0;
                  const min = item.minimumStock ?? item.reorderLevel ?? 0;
                  return (
                    <div
                      key={item._id || idx}
                      className="flex items-center justify-between p-2.5 rounded-lg bg-[var(--danger-bg)] border border-[var(--danger-border)] text-xs"
                    >
                      <div className="min-w-0 pr-2">
                        <span className="font-semibold text-[var(--danger-text)] block truncate">{item.name}</span>
                        <span className="text-[11px] text-[var(--danger-text)] opacity-80">
                          Min: {min} {item.unit}
                        </span>
                      </div>
                      <span className="font-semibold text-[var(--danger-text)] tabular-nums shrink-0">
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
            className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-[#E7E5DF] bg-[#FAFAF7] text-xs font-bold text-[#172B27] hover:bg-emerald-50/60 hover:text-[#064E3B] hover:border-[#064E3B]/25 transition"
          >
            <span>Manage Inventory & POs</span>
            <ArrowUpRight size={13} />
          </NavLink>
        </div>
      </section>
    </div>
  );
}
