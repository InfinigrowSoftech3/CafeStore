import { useEffect, useState } from 'react';
import { 
  BarChart3, Calendar, Download, RefreshCw, Loader2, 
  TrendingDown, DollarSign, Package
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { useTenant } from '../../context/TenantContext';
import { formatMoney } from '../../utils/money';

const UNIT_LABELS = {
  piece: 'pcs', cup: 'cups', glass: 'glasses', bottle: 'bottles',
  gram: 'g', kilogram: 'kg', millilitre: 'ml', litre: 'L',
  pack: 'packs', box: 'boxes', unit: 'units',
};

export default function InventoryReportsPage() {
  const tenant = useTenant();
  const [period, setPeriod] = useState('today');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchReport = async () => {
    setLoading(true);
    try {
      const params = {};
      if (fromDate && toDate) {
        params.from = fromDate;
        params.to = toDate;
      } else {
        params.period = period;
      }
      const res = await api.get('/inventory/reports/consumption', { params });
      setData(res.data?.consumption || []);
    } catch (err) {
      toast.error(err.message || 'Failed to load consumption report');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, [period]);

  const totalCost = data.reduce((acc, row) => acc + (row.estimatedCost || 0), 0);
  const totalItemsConsumed = data.reduce((acc, row) => acc + (row.totalConsumed || 0), 0);

  const handleExportCSV = () => {
    if (!data.length) return toast.error('No data to export');
    const headers = ['Item Name', 'Category', 'Quantity Consumed', 'Unit', 'Unit Cost', 'Estimated Cost', 'Order Count'];
    const rows = data.map((r) => [
      `"${r.name}"`,
      `"${r.category || 'General'}"`,
      r.totalConsumed,
      r.unit,
      r.costPerUnit || 0,
      (r.estimatedCost || 0).toFixed(2),
      r.txnCount || 0,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `consumption_report_${period}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-theme-text-primary">Inventory Consumption Reports</h2>
          <p className="mt-1 text-xs text-theme-text-secondary">
            Track ingredients and packaging consumed through customer sales and calculate raw material COGS.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 rounded-xl border border-theme-border bg-theme-surface px-3.5 py-2 text-xs font-semibold text-theme-text-secondary shadow-sm hover:bg-theme-surface-elevated"
          >
            <Download size={14} /> Export CSV
          </button>
          <button
            onClick={fetchReport}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-theme-border bg-theme-surface text-theme-text-secondary hover:bg-theme-surface-elevated"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Period Filter Selector */}
      <div className="rounded-2xl border border-theme-border bg-theme-surface p-4 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {[
              { key: 'today', label: 'Today' },
              { key: 'yesterday', label: 'Yesterday' },
              { key: 'week', label: 'Last 7 Days' },
              { key: 'month', label: 'This Month' },
            ].map((p) => (
              <button
                key={p.key}
                onClick={() => {
                  setPeriod(p.key);
                  setFromDate('');
                  setToDate('');
                }}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                  period === p.key && !fromDate
                    ? 'bg-theme-primary text-theme-primary-foreground shadow-sm'
                    : 'bg-theme-surface-muted text-theme-text-secondary hover:bg-theme-surface-elevated hover:text-theme-text-primary'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3 py-1.5 text-xs focus:border-theme-primary focus:outline-none"
            />
            <span className="text-xs text-theme-text-muted">to</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3 py-1.5 text-xs focus:border-theme-primary focus:outline-none"
            />
            <button
              onClick={() => {
                if (fromDate && toDate) fetchReport();
                else toast.error('Please choose both from and to dates');
              }}
              className="rounded-xl bg-theme-primary px-3 py-1.5 text-xs font-semibold text-theme-primary-foreground hover:bg-theme-primary-hover"
            >
              Apply
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-theme-border bg-theme-surface p-5 shadow-soft">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-theme-text-secondary">Total Items Consumed</div>
          <div className="mt-2 text-3xl font-bold text-theme-text-primary">{data.length} distinct items</div>
          <div className="mt-1 text-xs text-theme-text-muted">Tracked in completed orders</div>
        </div>

        <div className="rounded-2xl border border-theme-border bg-theme-surface p-5 shadow-soft">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-theme-text-secondary">Estimated Raw Material Cost</div>
          <div className="mt-2 text-3xl font-bold text-theme-success-text">{formatMoney(totalCost, tenant.currency)}</div>
          <div className="mt-1 text-xs text-theme-text-muted">Calculated from purchase cost per unit</div>
        </div>

        <div className="rounded-2xl border border-theme-border bg-theme-surface p-5 shadow-soft">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-theme-text-secondary">Active Period</div>
          <div className="mt-2 text-2xl font-bold text-theme-text-primary capitalize">{fromDate ? `${fromDate} to ${toDate}` : period}</div>
          <div className="mt-1 text-xs text-theme-text-muted">Consumption timeframe</div>
        </div>
      </div>

      {/* Report Table */}
      <div className="rounded-2xl border border-theme-border bg-theme-surface shadow-soft overflow-hidden">
        <div className="border-b border-theme-border px-6 py-4 flex items-center justify-between">
          <h3 className="font-display text-base font-bold text-theme-text-primary">Consumption Breakdown</h3>
          <span className="text-xs text-theme-text-muted">{data.length} items consumed</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-theme-surface-elevated text-[11px] font-semibold uppercase tracking-wider text-theme-text-secondary">
              <tr>
                <th className="px-6 py-3.5">Inventory Item</th>
                <th className="px-4 py-3.5">Category</th>
                <th className="px-4 py-3.5 text-right">Total Consumed</th>
                <th className="px-4 py-3.5 text-right">Unit Cost</th>
                <th className="px-4 py-3.5 text-right">Estimated Cost</th>
                <th className="px-6 py-3.5 text-right">Order Txns</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-theme-divider font-sans">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-theme-text-muted">
                    <Loader2 size={24} className="mx-auto animate-spin text-theme-primary mb-2" />
                    Calculating consumption data...
                  </td>
                </tr>
              ) : data.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-xs text-theme-text-muted">
                    No consumption recorded for this time period.
                  </td>
                </tr>
              ) : (
                data.map((row) => {
                  const unitLabel = UNIT_LABELS[row.unit] || row.unit;
                  return (
                    <tr key={row._id} className="hover:bg-theme-surface-elevated transition-colors">
                      <td className="px-6 py-3.5 font-medium text-theme-text-primary">{row.name}</td>
                      <td className="px-4 py-3.5 text-xs text-theme-text-secondary">{row.category || 'General'}</td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono font-semibold text-theme-danger-text">
                        -{row.totalConsumed.toFixed(2)} <span className="text-xs font-normal text-theme-text-muted">{unitLabel}</span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono text-xs text-theme-text-secondary">
                        {formatMoney(row.costPerUnit, tenant.currency)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono font-semibold text-theme-text-primary">
                        {formatMoney(row.estimatedCost, tenant.currency)}
                      </td>
                      <td className="whitespace-nowrap px-6 py-3.5 text-right font-mono text-xs text-theme-text-secondary">
                        {row.txnCount}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
