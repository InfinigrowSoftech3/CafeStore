import { useEffect, useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import {
  TrendingUp, TrendingDown, ShoppingBag, DollarSign,
  Package, Tag, Clock, BarChart2, RefreshCw, Download,
  FileSpreadsheet, ChevronDown, Check, Percent, FileText
} from 'lucide-react';
import api from '../services/api';
import { useTenant } from '../context/TenantContext';
import { formatMoney } from '../utils/money';
import PageHeader from '../components/common/PageHeader';
import KpiCard from '../components/common/KpiCard';

const COLORS = {
  primary: 'var(--theme-chart-1)',
  secondary: 'var(--theme-chart-2)',
  chart3: 'var(--theme-chart-3)',
  chart4: 'var(--theme-chart-4)',
  chart5: 'var(--theme-chart-5)',
  success: 'var(--theme-success)',
  info: 'var(--theme-info)',
  warning: 'var(--theme-warning)',
  danger: 'var(--theme-danger)',
  muted: 'var(--theme-text-muted)'
};

const STATUS_COLOR = {
  pending: 'var(--theme-warning)',
  confirmed: 'var(--theme-info)',
  preparing: 'var(--theme-chart-4)',
  ready: 'var(--theme-success)',
  completed: 'var(--theme-chart-2)',
  cancelled: 'var(--theme-danger)',
};

export default function AnalyticsPage() {
  const tenant = useTenant();
  const currency = tenant?.currency || tenant?.settings?.currency || '₹';

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState('sales'); // 'sales' | 'items' | 'hours' | 'payments' | 'gst'
  const [showExportMenu, setShowExportMenu] = useState(false);

  const loadData = async () => {
    try {
      setError('');
      const { data: res } = await api.get('/analytics/summary');
      setData(res);
    } catch (err) {
      setError(err.message || 'Failed to load analytics.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const refresh = () => {
    setRefreshing(true);
    loadData();
  };

  const downloadReport = async (path, filename) => {
    setShowExportMenu(false);
    try {
      const { data } = await api.get(path, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([data], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message || 'Unable to download report.');
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
        <div className="h-9 w-9 animate-spin rounded-full border-3 border-theme-border border-t-theme-primary" />
        <p className="text-xs font-semibold text-theme-text-secondary">Compiling financial & sales metrics...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
        <BarChart2 size={42} className="text-theme-text-muted opacity-50" />
        <p className="text-sm font-semibold text-theme-text-secondary">{error}</p>
        <button
          type="button"
          onClick={loadData}
          className="btn-primary rounded-xl px-4 py-2 text-xs font-semibold flex items-center gap-2"
        >
          <RefreshCw size={14} /> Retry
        </button>
      </div>
    );
  }

  const { kpi, monthly, statusBreakdown, paymentSplit, topProducts, hourlyTraffic, dailyOrders } = data;

  const statusPie = (statusBreakdown || []).map(({ status, count }) => ({
    name: status ? status.charAt(0).toUpperCase() + status.slice(1) : 'Unknown',
    value: count,
    color: STATUS_COLOR[status] || COLORS.muted,
  }));

  const payPie = (paymentSplit || []).map(({ method, count }) => ({
    name: method === 'razorpay' ? 'Razorpay (Online/UPI)' : 'Cash / Counter',
    value: count,
    color: method === 'razorpay' ? COLORS.chart5 : COLORS.chart2,
  }));

  const hourlySlice = (hourlyTraffic || []).filter(h => h.hour >= 6 && h.hour <= 23);

  // Compute GST figures (5% GST split: 2.5% CGST + 2.5% SGST)
  const gstRate = 0.05;
  const thisMonthGross = kpi.thisMonthRevenue || 0;
  const thisMonthNet = Math.round(thisMonthGross / (1 + gstRate));
  const thisMonthGstTotal = thisMonthGross - thisMonthNet;
  const cgstAmount = Math.round(thisMonthGstTotal / 2);
  const sgstAmount = Math.round(thisMonthGstTotal / 2);

  return (
    <div className="space-y-6 pb-12">
      {/* Page Header */}
      <PageHeader
        title="Business Analytics & GST"
        subtitle="Revenue insights, peak operating hours, GST liability, and audit-ready spreadsheets."
        breadcrumbs={[
          { label: 'Finance', to: '/dashboard' },
          { label: 'Analytics' }
        ]}
        actions={
          <div className="flex items-center gap-2">
            {/* Export Dropdown Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowExportMenu(!showExportMenu)}
                className="inline-flex items-center gap-2 rounded-xl border border-theme-border bg-theme-surface px-3.5 py-2 text-xs font-semibold text-theme-text-secondary hover:bg-theme-surface-elevated shadow-xs transition"
              >
                <Download size={14} className="text-theme-text-secondary" />
                <span>Export Data</span>
                <ChevronDown size={14} className="text-theme-text-muted" />
              </button>

              {showExportMenu && (
                <div className="absolute right-0 mt-1.5 w-56 rounded-2xl border border-theme-border bg-theme-surface p-1.5 shadow-xl z-20 space-y-1">
                  <div className="px-3 py-1 text-[10px] font-bold text-theme-text-muted uppercase tracking-wider">
                    Sales Reports
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadReport('/analytics/exports/sales.csv', `${tenant?.slug || 'cafe'}-sales-${new Date().toISOString().slice(0, 10)}.csv`)}
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-theme-text-secondary hover:bg-theme-surface-elevated text-left transition"
                  >
                    <Download size={14} className="text-theme-primary-text" /> Sales Report (.CSV)
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadReport('/analytics/reports/sales.xlsx', `${tenant?.slug || 'cafe'}-sales-${new Date().toISOString().slice(0, 10)}.xlsx`)}
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-theme-text-secondary hover:bg-theme-surface-elevated text-left transition"
                  >
                    <FileSpreadsheet size={14} className="text-theme-success-text" /> Sales Workbook (.XLSX)
                  </button>

                  <div className="border-t border-theme-divider my-1 px-3 pt-1 text-[10px] font-bold text-theme-text-muted uppercase tracking-wider">
                    Tax & Compliance
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadReport('/analytics/reports/gst.csv', `gst-summary-${new Date().toISOString().slice(0, 10)}.csv`)}
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-theme-text-secondary hover:bg-theme-surface-elevated text-left transition"
                  >
                    <FileText size={14} className="text-theme-primary-text" /> GST Summary (.CSV)
                  </button>
                </div>
              )}
            </div>

            {/* Refresh */}
            <button
              type="button"
              onClick={refresh}
              className="inline-flex items-center justify-center rounded-xl border border-theme-border bg-theme-surface p-2 text-theme-text-secondary hover:bg-theme-surface-elevated shadow-xs transition"
              title="Refresh Analytics"
            >
              <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
            </button>
          </div>
        }
      />

      {/* KPI Cards Row */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Today's Revenue"
          value={formatMoney(kpi.todayRevenue, currency)}
          sublabel="Collected today"
          variant="highlight"
        />

        <KpiCard
          label="Today's Orders"
          value={kpi.todayOrders}
          sublabel="Table & counter orders"
        />

        <KpiCard
          label="This Month Revenue"
          value={formatMoney(kpi.thisMonthRevenue, currency)}
          change={typeof kpi.revenueGrowth === 'number' ? kpi.revenueGrowth : undefined}
          changeLabel="vs last month"
          sublabel={`Last month: ${formatMoney(kpi.lastMonthRevenue, currency)}`}
        />

        <KpiCard
          label="Average Order Value"
          value={formatMoney(kpi.avgOrderValue, currency)}
          sublabel={`${kpi.thisMonthOrders || 0} orders this month`}
        />

        <KpiCard
          label="Total Orders"
          value={Number(kpi.totalOrders || 0).toLocaleString('en-IN')}
          sublabel="All-time recorded"
        />

        <KpiCard
          label="Active Menu Items"
          value={kpi.totalProducts}
          sublabel="In catalog"
        />

        <KpiCard
          label="Categories"
          value={kpi.totalCategories}
          sublabel="Menu sections"
        />

        <KpiCard
          label="Estimated GST (5%)"
          value={formatMoney(thisMonthGstTotal, currency)}
          sublabel={`Net taxable: ${formatMoney(thisMonthNet, currency)}`}
        />
      </div>

      {/* Tabs navigation */}
      <div className="border-b border-theme-border">
        <nav className="flex space-x-6 overflow-x-auto no-scrollbar touch-scroll pb-1 text-xs font-semibold">
          {[
            { id: 'sales', label: 'Sales & Trends' },
            { id: 'items', label: 'Top Menu Items' },
            { id: 'hours', label: 'Peak Rush Hours' },
            { id: 'payments', label: 'Payment Methods' },
            { id: 'gst', label: 'GST Tax Compliance' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`pb-3 border-b-2 font-bold transition whitespace-nowrap ${
                activeTab === tab.id
                  ? 'border-theme-primary text-theme-primary-text'
                  : 'border-transparent text-theme-text-secondary hover:text-theme-text-primary'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* TAB CONTENT: SALES & TRENDS */}
      {activeTab === 'sales' && (
        <div className="space-y-6">
          {/* Monthly Revenue & Orders chart */}
          <div className="rounded-3xl border border-theme-border bg-theme-surface p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-theme-text-primary">
                  Monthly Revenue & Order Volume
                </h3>
                <p className="text-xs text-theme-text-secondary">
                  Past 12 months trajectory with single, labeled currency axes.
                </p>
              </div>
            </div>

            <div className="h-72 w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthly || []} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={COLORS.primary} stopOpacity={0.25} />
                      <stop offset="95%" stopColor={COLORS.primary} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--theme-chart-grid)" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: 'var(--theme-chart-axis)' }}
                    tickLine={false}
                    axisLine={{ stroke: 'var(--theme-chart-grid)' }}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: 'var(--theme-chart-axis)' }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => `${currency} ${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                  />
                  <Tooltip
                    formatter={(val) => [formatMoney(val, currency), `Revenue (${currency})`]}
                    contentStyle={{
                      backgroundColor: 'var(--theme-surface)',
                      borderRadius: '16px',
                      border: '1px solid var(--theme-border)',
                      color: 'var(--theme-text-primary)',
                      boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                      fontSize: '12px'
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    name={`Revenue (${currency})`}
                    stroke={COLORS.primary}
                    strokeWidth={2.5}
                    fill="url(#salesGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Daily Orders Breakdown */}
          <div className="rounded-3xl border border-theme-border bg-theme-surface p-6 shadow-xs space-y-4">
            <h3 className="font-display text-lg font-bold text-theme-text-primary">
              Daily Orders (This Month)
            </h3>
            <div className="h-60 w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyOrders || []} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--theme-chart-grid)" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 10, fill: 'var(--theme-chart-axis)' }}
                    tickLine={false}
                    axisLine={{ stroke: 'var(--theme-chart-grid)' }}
                    interval={3}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: 'var(--theme-chart-axis)' }}
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip
                    formatter={(val) => [val, 'Orders']}
                    contentStyle={{
                      backgroundColor: 'var(--theme-surface)',
                      borderRadius: '12px',
                      border: '1px solid var(--theme-border)',
                      color: 'var(--theme-text-primary)',
                      fontSize: '12px'
                    }}
                  />
                  <Bar dataKey="orders" name="Orders" fill={COLORS.secondary} radius={[6, 6, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT: TOP ITEMS */}
      {activeTab === 'items' && (
        <div className="overflow-hidden rounded-3xl border border-theme-border bg-theme-surface shadow-xs">
          <div className="p-5 border-b border-theme-divider flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-theme-text-primary">
              Top Selling Dishes & Beverages
            </h3>
            <span className="text-xs text-theme-text-secondary font-medium">Ranked by units ordered</span>
          </div>
          <div className="overflow-x-auto touch-scroll">
            <table className="w-full text-left text-xs min-w-[500px]">
              <thead className="border-b border-theme-border bg-theme-surface-elevated font-bold uppercase tracking-wider text-theme-text-muted">
                <tr>
                  <th className="py-3 px-4">Rank</th>
                  <th className="py-3 px-4">Menu Item</th>
                  <th className="py-3 px-4 text-center">Units Sold</th>
                  <th className="py-3 px-4 text-right">Total Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-theme-divider">
                {(topProducts || []).map((product, idx) => (
                  <tr key={idx} className="hover:bg-theme-surface-elevated transition">
                    <td className="py-3.5 px-4 font-bold text-theme-text-secondary font-mono">
                      #{idx + 1}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-bold text-theme-text-primary">{product.name}</span>
                    </td>
                    <td className="py-3.5 px-4 text-center font-medium text-theme-text-primary tabular-nums">
                      {product.quantity ?? product.soldCount ?? 0}
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-theme-text-primary tabular-nums font-mono">
                      {formatMoney(product.revenue, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB CONTENT: PEAK HOURS */}
      {activeTab === 'hours' && (
        <div className="rounded-3xl border border-theme-border bg-theme-surface p-6 shadow-xs space-y-4">
          <div>
            <h3 className="font-display text-lg font-bold text-theme-text-primary">
              Hourly Customer Traffic & Rush Periods
            </h3>
            <p className="text-xs text-theme-text-secondary">
              Helps schedule barista and kitchen prep staff efficiently.
            </p>
          </div>
          <div className="h-72 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={hourlySlice || []} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--theme-chart-grid)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10, fill: 'var(--theme-chart-axis)' }}
                  tickLine={false}
                  axisLine={{ stroke: 'var(--theme-chart-grid)' }}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: 'var(--theme-chart-axis)' }}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  formatter={(val) => [val, 'Orders']}
                  contentStyle={{
                    backgroundColor: 'var(--theme-surface)',
                    borderRadius: '12px',
                    border: '1px solid var(--theme-border)',
                    color: 'var(--theme-text-primary)',
                    fontSize: '12px'
                  }}
                />
                <Bar
                  dataKey="orders"
                  name="Orders"
                  fill={COLORS.primary}
                  radius={[6, 6, 0, 0]}
                  maxBarSize={32}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* TAB CONTENT: PAYMENTS */}
      {activeTab === 'payments' && (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-3xl border border-theme-border bg-theme-surface p-6 shadow-xs space-y-4">
            <h3 className="font-display text-lg font-bold text-theme-text-primary">
              Payment Method Split
            </h3>
            <div className="h-64 w-full flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={payPie}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={90}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {payPie.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--theme-surface)',
                      borderRadius: '12px',
                      border: '1px solid var(--theme-border)',
                      color: 'var(--theme-text-primary)',
                      fontSize: '12px'
                    }}
                  />
                  <Legend verticalAlign="bottom" height={36} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-3xl border border-theme-border bg-theme-surface p-6 shadow-xs space-y-4">
            <h3 className="font-display text-lg font-bold text-theme-text-primary">
              Order Completion Status
            </h3>
            <div className="h-64 w-full flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusPie}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={90}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {statusPie.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--theme-surface)',
                      borderRadius: '12px',
                      border: '1px solid var(--theme-border)',
                      color: 'var(--theme-text-primary)',
                      fontSize: '12px'
                    }}
                  />
                  <Legend verticalAlign="bottom" height={36} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT: GST COMPLIANCE */}
      {activeTab === 'gst' && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-theme-border bg-theme-surface p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-theme-text-primary">
                  Goods & Services Tax (GST) Summary
                </h3>
                <p className="text-xs text-theme-text-secondary">
                  Calculated based on standard Indian restaurant food & beverage GST slab (5%).
                </p>
              </div>
              <span className="rounded-full bg-theme-success-bg px-3 py-1 text-xs font-bold text-theme-success-text border border-theme-success-border">
                GSTIN Ready
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-3 pt-2">
              <div className="rounded-2xl border border-theme-border bg-theme-surface-elevated p-4">
                <span className="text-[11px] font-bold uppercase tracking-wider text-theme-text-muted">
                  Taxable Turnover (Net)
                </span>
                <div className="mt-1 text-xl font-bold font-display text-theme-text-primary tabular-nums">
                  {formatMoney(thisMonthNet, currency)}
                </div>
              </div>

              <div className="rounded-2xl border border-theme-info-border bg-theme-info-bg p-4">
                <span className="text-[11px] font-bold uppercase tracking-wider text-theme-info-text">
                  CGST (2.5%)
                </span>
                <div className="mt-1 text-xl font-bold font-display text-theme-info-text tabular-nums">
                  {formatMoney(cgstAmount, currency)}
                </div>
              </div>

              <div className="rounded-2xl border border-theme-info-border bg-theme-info-bg p-4">
                <span className="text-[11px] font-bold uppercase tracking-wider text-theme-info-text">
                  SGST (2.5%)
                </span>
                <div className="mt-1 text-xl font-bold font-display text-theme-info-text tabular-nums">
                  {formatMoney(sgstAmount, currency)}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-theme-border bg-theme-surface-elevated p-4 flex items-center justify-between">
              <span className="text-xs font-semibold text-theme-text-secondary">
                Total Tax Payable to Government this Month:
              </span>
              <span className="font-display text-lg font-bold text-theme-text-primary tabular-nums">
                {formatMoney(thisMonthGstTotal, currency)}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
