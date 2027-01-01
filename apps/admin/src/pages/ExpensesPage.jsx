import { useState, useEffect, useMemo } from 'react';
import {
  DollarSign, Plus, Filter, Calendar, Trash2, Edit, Loader2,
  TrendingDown, Receipt, Search, X, CheckCircle2, AlertCircle,
  ExternalLink, PieChart as PieChartIcon, ArrowUpRight
} from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import toast from 'react-hot-toast';
import api from '../services/api';
import { formatMoney } from '../utils/money';
import { useTenant } from '../context/TenantContext';
import PageHeader from '../components/common/PageHeader';
import Drawer from '../components/common/Drawer';
import ConfirmDialog from '../components/common/ConfirmDialog';
import EmptyState from '../components/common/EmptyState';
import KpiCard from '../components/common/KpiCard';
import SearchInput from '../components/common/SearchInput';

const CATEGORY_META = {
  raw_material: { label: 'Raw Ingredients / Groceries', color: 'var(--theme-chart-1)' },
  rent: { label: 'Rent & Lease', color: 'var(--theme-chart-4)' },
  electricity: { label: 'Electricity & Power', color: 'var(--theme-warning)' },
  water: { label: 'Water & Utility', color: 'var(--theme-chart-3)' },
  salary: { label: 'Staff Salaries', color: 'var(--theme-chart-5)' },
  marketing: { label: 'Marketing & Ads', color: 'var(--theme-danger)' },
  maintenance: { label: 'Equipment Maintenance', color: 'var(--theme-info)' },
  internet: { label: 'Internet & Software', color: 'var(--theme-chart-2)' },
  transport: { label: 'Transport & Logistics', color: 'var(--theme-success)' },
  other: { label: 'Miscellaneous', color: 'var(--theme-text-muted)' },
};

const PAYMENT_METHOD_LABELS = {
  cash: { label: 'Cash', color: 'bg-theme-success-bg text-theme-success-text border-theme-success-border' },
  upi: { label: 'UPI / QR', color: 'bg-theme-info-bg text-theme-info-text border-theme-info-border' },
  bank_transfer: { label: 'Bank Transfer', color: 'bg-theme-primary-subtle text-theme-primary-text border-theme-primary-border' },
  card: { label: 'Card', color: 'bg-theme-warning-bg text-theme-warning-text border-theme-warning-border' },
  other: { label: 'Other', color: 'bg-theme-surface-muted text-theme-text-secondary border-theme-border' },
};

export default function ExpensesPage() {
  const tenant = useTenant();
  const currency = tenant?.currency || tenant?.settings?.currency || '₹';

  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [totalSpend, setTotalSpend] = useState(0);

  // Filters
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilterPreset, setDateFilterPreset] = useState('ALL'); // 'ALL' | 'TODAY' | 'WEEK' | 'MONTH' | 'CUSTOM'
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Modals & Form
  const [showDrawer, setShowDrawer] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [saving, setSaving] = useState(false);

  // Delete Confirm Dialog
  const [expenseToDelete, setExpenseToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Form Fields
  const [category, setCategory] = useState('raw_material');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [receiptUrl, setReceiptUrl] = useState('');

  const fetchExpenses = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedCategory !== 'ALL') params.set('category', selectedCategory);
      if (searchQuery.trim()) params.set('search', searchQuery.trim());
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);

      const { data } = await api.get(`/expenses?${params.toString()}`);
      setExpenses(data.expenses || []);
      setTotalSpend(data.totalSpend || 0);
      if (data.categories && data.categories.length > 0) {
        setCategories(data.categories);
      } else {
        setCategories(Object.keys(CATEGORY_META));
      }
    } catch (error) {
      toast.error(error.message || 'Failed to load expenses');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExpenses();
  }, [selectedCategory, startDate, endDate]);

  // Handle Preset Changes
  const applyPreset = (preset) => {
    setDateFilterPreset(preset);
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];

    if (preset === 'ALL') {
      setStartDate('');
      setEndDate('');
    } else if (preset === 'TODAY') {
      setStartDate(todayStr);
      setEndDate(todayStr);
    } else if (preset === 'WEEK') {
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(now.getDate() - 7);
      setStartDate(sevenDaysAgo.toISOString().split('T')[0]);
      setEndDate(todayStr);
    } else if (preset === 'MONTH') {
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      setStartDate(firstDay.toISOString().split('T')[0]);
      setEndDate(todayStr);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchExpenses();
  };

  const handleSaveExpense = async (e) => {
    e.preventDefault();
    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) {
      toast.error('Amount must be greater than zero');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        category,
        amount: numAmount,
        description: description.trim(),
        paymentMethod,
        date,
        receiptUrl: receiptUrl.trim(),
      };

      if (editingExpense) {
        await api.put(`/expenses/${editingExpense._id}`, payload);
        toast.success('Expense updated');
      } else {
        await api.post('/expenses', payload);
        toast.success('Expense recorded successfully');
      }

      setShowDrawer(false);
      setEditingExpense(null);
      resetForm();
      fetchExpenses();
    } catch (error) {
      toast.error(error.message || 'Failed to save expense');
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setCategory('raw_material');
    setAmount('');
    setDescription('');
    setPaymentMethod('cash');
    setDate(new Date().toISOString().split('T')[0]);
    setReceiptUrl('');
  };

  const handleEditClick = (exp) => {
    setEditingExpense(exp);
    setCategory(exp.category);
    setAmount(String(exp.amount));
    setDescription(exp.description || '');
    setPaymentMethod(exp.paymentMethod || 'cash');
    setDate(exp.date ? new Date(exp.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]);
    setReceiptUrl(exp.receiptUrl || '');
    setShowDrawer(true);
  };

  const handleConfirmDelete = async () => {
    if (!expenseToDelete) return;
    setDeleting(true);
    try {
      await api.delete(`/expenses/${expenseToDelete._id}`);
      toast.success('Expense removed');
      setExpenseToDelete(null);
      fetchExpenses();
    } catch (error) {
      toast.error(error.message || 'Failed to delete expense');
    } finally {
      setDeleting(false);
    }
  };

  // Compute category breakdown for Recharts donut
  const categoryChartData = useMemo(() => {
    const map = {};
    expenses.forEach((e) => {
      const cat = e.category || 'other';
      map[cat] = (map[cat] || 0) + Number(e.amount || 0);
    });

    const entries = Object.entries(map).map(([key, value]) => ({
      key,
      name: CATEGORY_META[key]?.label || key,
      value: Math.round(value),
      color: CATEGORY_META[key]?.color || 'var(--theme-text-muted)',
    }));

    return entries.sort((a, b) => b.value - a.value);
  }, [expenses]);

  // Compute top category
  const topCategory = categoryChartData[0] || null;

  // Average daily burn (rough estimate based on records date range)
  const avgExpense = useMemo(() => {
    if (expenses.length === 0) return 0;
    return Math.round(totalSpend / expenses.length);
  }, [expenses, totalSpend]);

  return (
    <div className="space-y-6 pb-12">
      {/* Page Header with primary action */}
      <PageHeader
        title="Operating Expenses"
        subtitle="Track overheads, ingredients, utilities, and vendor payouts."
        breadcrumbs={[
          { label: 'Finance', to: '/expenses' },
          { label: 'Operating Expenses' },
        ]}
        actions={
          <button
            type="button"
            onClick={() => {
              resetForm();
              setEditingExpense(null);
              setShowDrawer(true);
            }}
            className="btn-primary text-xs px-4 py-2"
          >
            <Plus size={15} />
            <span>Record Expense</span>
          </button>
        }
      />

      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard
          label="Total Operating Expenses"
          value={formatMoney(totalSpend, currency)}
          sublabel={`${expenses.length} record${expenses.length === 1 ? '' : 's'} matching filter`}
          icon={TrendingDown}
        />

        <KpiCard
          label="Average Expense"
          value={formatMoney(avgExpense, currency)}
          sublabel="Per recorded entry"
          icon={Receipt}
        />

        <KpiCard
          label="Top Category"
          value={topCategory ? topCategory.name.split('/')[0].trim() : 'None'}
          sublabel={
            topCategory && totalSpend > 0
              ? `${formatMoney(topCategory.value, currency)} (${Math.round((topCategory.value / totalSpend) * 100)}% of total)`
              : 'No entries'
          }
          icon={PieChartIcon}
        />
      </div>

      {/* Donut Chart & Breakdown Card */}
      {categoryChartData.length > 0 && (
        <div className="bg-theme-surface rounded-2xl border border-theme-border p-5 shadow-soft">
          <div className="flex flex-col md:flex-row items-center gap-6">
            {/* Donut */}
            <div className="relative w-full md:w-64 h-56 flex items-center justify-center shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryChartData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={55}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {categoryChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val) => [formatMoney(val, currency), 'Spend']}
                    contentStyle={{
                      backgroundColor: 'var(--theme-surface)',
                      borderColor: 'var(--theme-border)',
                      borderRadius: '10px',
                      color: 'var(--theme-text-primary)',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-[11px] font-medium text-theme-text-muted">Total</span>
                <span className="text-sm font-semibold tabular-nums text-theme-text-primary">{formatMoney(totalSpend, currency)}</span>
              </div>
            </div>

            {/* Category Bars / Chips */}
            <div className="flex-1 w-full space-y-2.5">
              <div className="flex items-center justify-between text-xs font-semibold text-theme-text-secondary uppercase tracking-wider mb-2">
                <span>Category Distribution</span>
                <span>Share of Spend</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {categoryChartData.slice(0, 8).map((cat) => {
                  const pct = totalSpend > 0 ? Math.round((cat.value / totalSpend) * 100) : 0;
                  return (
                    <div
                      key={cat.key}
                      className="flex items-center justify-between p-2 rounded-xl border border-theme-divider bg-theme-surface-elevated text-xs"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                        <span className="font-medium text-theme-text-primary truncate">{cat.name}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono font-semibold text-theme-text-primary">{formatMoney(cat.value)}</span>
                        <span className="text-[10px] text-theme-text-muted w-8 text-right font-medium">{pct}%</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-theme-surface p-4 rounded-2xl border border-theme-border shadow-soft flex flex-wrap items-center justify-between gap-3">
        {/* Date presets & category */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Preset Buttons */}
          <div className="inline-flex rounded-xl bg-theme-surface-muted p-0.5 text-xs font-medium text-theme-text-secondary">
            <button
              onClick={() => applyPreset('ALL')}
              className={`px-3 py-1 rounded-lg transition ${
                dateFilterPreset === 'ALL' ? 'bg-theme-surface text-theme-primary-text font-bold shadow-xs' : 'hover:text-theme-text-primary'
              }`}
            >
              All Time
            </button>
            <button
              onClick={() => applyPreset('TODAY')}
              className={`px-3 py-1 rounded-lg transition ${
                dateFilterPreset === 'TODAY' ? 'bg-theme-surface text-theme-primary-text font-bold shadow-xs' : 'hover:text-theme-text-primary'
              }`}
            >
              Today
            </button>
            <button
              onClick={() => applyPreset('WEEK')}
              className={`px-3 py-1 rounded-lg transition ${
                dateFilterPreset === 'WEEK' ? 'bg-theme-surface text-theme-primary-text font-bold shadow-xs' : 'hover:text-theme-text-primary'
              }`}
            >
              Last 7 Days
            </button>
            <button
              onClick={() => applyPreset('MONTH')}
              className={`px-3 py-1 rounded-lg transition ${
                dateFilterPreset === 'MONTH' ? 'bg-theme-surface text-theme-primary-text font-bold shadow-xs' : 'hover:text-theme-text-primary'
              }`}
            >
              This Month
            </button>
          </div>

          {/* Category Dropdown */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="rounded-xl border border-theme-input-border px-3 py-1.5 text-xs font-medium text-theme-text-primary bg-theme-input-bg focus:outline-none focus:border-theme-primary focus:ring-1 focus:ring-theme-primary"
          >
            <option value="ALL">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {CATEGORY_META[cat]?.label || cat}
              </option>
            ))}
          </select>

          {/* Custom Date Inputs */}
          <div className="flex items-center gap-1.5 bg-theme-surface-elevated border border-theme-border rounded-xl px-2.5 py-1 text-xs">
            <Calendar size={13} className="text-theme-text-muted" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setDateFilterPreset('CUSTOM');
                setStartDate(e.target.value);
              }}
              className="bg-transparent text-xs text-theme-text-primary focus:outline-none"
              title="Start Date"
            />
            <span className="text-theme-text-muted text-[10px]">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setDateFilterPreset('CUSTOM');
                setEndDate(e.target.value);
              }}
              className="bg-transparent text-xs text-theme-text-primary focus:outline-none"
              title="End Date"
            />
            {(startDate || endDate) && (
              <button
                onClick={() => applyPreset('ALL')}
                className="text-[11px] text-theme-danger-text hover:opacity-80 font-medium ml-1"
                title="Clear date range"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        {/* Search Input */}
        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 w-full sm:w-auto">
          <div className="w-full sm:w-64">
            <SearchInput
              size="sm"
              placeholder="Search vendor / description..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onClear={() => setSearchQuery('')}
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-theme-primary hover:bg-theme-primary-hover text-theme-primary-foreground px-3.5 py-1.5 text-xs font-semibold shadow-xs transition"
          >
            Search
          </button>
        </form>
      </div>

      {/* Expenses List Table */}
      <div className="bg-theme-surface rounded-2xl border border-theme-border shadow-soft overflow-hidden">
        {loading ? (
          <div className="flex min-h-[260px] flex-col items-center justify-center text-theme-text-muted gap-2">
            <Loader2 className="animate-spin text-theme-primary" size={28} />
            <span className="text-xs">Loading operating expense records...</span>
          </div>
        ) : expenses.length === 0 ? (
          <EmptyState
            icon={TrendingDown}
            title="No expense records found"
            description="Record day-to-day café overheads like ingredients, rent, salaries, and repair bills to monitor your net profit margin."
            actionText="Record First Expense"
            onAction={() => {
              resetForm();
              setEditingExpense(null);
              setShowDrawer(true);
            }}
          />
        ) : (
          <div className="overflow-x-auto touch-scroll">
            <table className="w-full text-left border-collapse text-xs min-w-[650px]">
              <thead>
                <tr className="bg-theme-surface-elevated border-b border-theme-border text-theme-text-secondary uppercase tracking-wider font-semibold">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Description / Vendor</th>
                  <th className="py-3 px-4">Payment Method</th>
                  <th className="py-3 px-4 text-center">Receipt</th>
                  <th className="py-3 px-4 text-right">Amount ({currency})</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-theme-divider font-sans">
                {expenses.map((exp) => {
                  const catMeta = CATEGORY_META[exp.category] || { label: exp.category, color: 'var(--theme-text-muted)' };
                  const methodMeta = PAYMENT_METHOD_LABELS[exp.paymentMethod] || {
                    label: exp.paymentMethod || 'Cash',
                    color: 'bg-theme-surface-muted text-theme-text-secondary border-theme-border',
                  };

                  return (
                    <tr key={exp._id} className="hover:bg-theme-surface-elevated transition">
                      <td className="py-3 px-4 text-theme-text-secondary whitespace-nowrap font-medium">
                        {new Date(exp.date).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-semibold bg-theme-surface-muted text-theme-text-primary border border-theme-border">
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: catMeta.color }} />
                          {catMeta.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-theme-text-primary font-medium max-w-xs truncate">
                        {exp.description || '—'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider border ${methodMeta.color}`}
                        >
                          {methodMeta.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        {exp.receiptUrl ? (
                          <a
                            href={exp.receiptUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-theme-primary-text hover:opacity-80 hover:underline"
                          >
                            <span>View</span>
                            <ExternalLink size={11} />
                          </a>
                        ) : (
                          <span className="text-theme-text-muted text-xs">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-theme-danger-text text-sm whitespace-nowrap tabular-nums">
                        - {formatMoney(exp.amount)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => handleEditClick(exp)}
                            className="p-1.5 rounded-lg text-theme-text-muted hover:text-theme-text-primary hover:bg-theme-surface-muted transition"
                            title="Edit Expense"
                          >
                            <Edit size={13} />
                          </button>
                          <button
                            onClick={() => setExpenseToDelete(exp)}
                            className="p-1.5 rounded-lg text-theme-text-muted hover:text-theme-danger-text hover:bg-theme-danger-bg transition"
                            title="Delete Expense"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Quick-add Drawer (Fixes Bug #16: replaces modal with slide-over drawer) */}
      <Drawer
        isOpen={showDrawer}
        onClose={() => setShowDrawer(false)}
        title={editingExpense ? 'Edit Operating Expense' : 'Record Operating Expense'}
        subtitle="Log café expenditures with category, receipt reference, and tax tracking"
        width="max-w-md"
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setShowDrawer(false)}
              className="btn-secondary rounded-xl px-4 py-2 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="expense-form"
              disabled={saving}
              className="btn-primary rounded-xl px-5 py-2 text-xs font-semibold flex items-center gap-1.5 shadow-sm"
            >
              {saving && <Loader2 size={13} className="animate-spin" />}
              <span>{editingExpense ? 'Save Changes' : 'Record Expense'}</span>
            </button>
          </div>
        }
      >
        <form id="expense-form" onSubmit={handleSaveExpense} className="space-y-4 text-xs">
          <div>
            <label className="mb-1 block font-semibold text-theme-text-secondary uppercase tracking-wider">
              Category *
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-theme-input-border px-3 py-2 text-xs text-theme-text-primary focus:border-theme-primary focus:ring-1 focus:ring-theme-primary focus:outline-none bg-theme-input-bg"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_META[cat]?.label || cat}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-theme-text-secondary uppercase tracking-wider">
                Amount ({currency}) *
              </label>
              <input
                type="number"
                step="0.01"
                required
                min="0.01"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3 py-2 text-xs focus:border-theme-primary focus:ring-1 focus:ring-theme-primary focus:outline-none font-mono"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-theme-text-secondary uppercase tracking-wider">
                Payment Method
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full rounded-xl border border-theme-input-border px-3 py-2 text-xs text-theme-text-primary focus:border-theme-primary focus:ring-1 focus:ring-theme-primary focus:outline-none bg-theme-input-bg"
              >
                <option value="cash">Cash</option>
                <option value="upi">UPI / QR</option>
                <option value="bank_transfer">Bank Transfer / NEFT</option>
                <option value="card">Debit / Credit Card</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block font-semibold text-theme-text-secondary uppercase tracking-wider">
              Date *
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3 py-2 text-xs focus:border-theme-primary focus:ring-1 focus:ring-theme-primary focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block font-semibold text-theme-text-secondary uppercase tracking-wider">
              Description / Vendor Details
            </label>
            <textarea
              rows={3}
              placeholder="e.g. Milk & dairy weekly bill (Amul 20L), Electricity meter recharge"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3 py-2 text-xs focus:border-theme-primary focus:ring-1 focus:ring-theme-primary focus:outline-none resize-none"
            />
          </div>

          <div>
            <label className="mb-1 block font-semibold text-theme-text-secondary uppercase tracking-wider">
              Receipt / Invoice URL (Optional)
            </label>
            <input
              type="url"
              placeholder="https://drive.google.com/... or image link"
              value={receiptUrl}
              onChange={(e) => setReceiptUrl(e.target.value)}
              className="w-full rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3 py-2 text-xs focus:border-theme-primary focus:ring-1 focus:ring-theme-primary focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-theme-text-muted">
              Attach bill image or GST invoice link for accountant reconciliation.
            </p>
          </div>
        </form>
      </Drawer>

      {/* Confirm Delete Dialog (replaces window.confirm) */}
      <ConfirmDialog
        isOpen={Boolean(expenseToDelete)}
        title="Delete Expense Entry?"
        message={`Are you sure you want to delete this expense of ${formatMoney(expenseToDelete?.amount || 0)} for "${expenseToDelete?.description || expenseToDelete?.category}"? This will update operating P&L.`}
        confirmText="Delete Expense"
        confirmVariant="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setExpenseToDelete(null)}
      />
    </div>
  );
}
