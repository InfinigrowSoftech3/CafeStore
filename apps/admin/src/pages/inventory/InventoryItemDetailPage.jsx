import { useEffect, useState, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, PackagePlus, SlidersHorizontal, Trash2, 
  RefreshCw, TrendingDown, AlertTriangle, CheckCircle2, 
  XCircle, Clock, Calendar, User, FileText, Loader2, DollarSign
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

const TYPE_CONFIG = {
  purchase: { label: 'Purchase', bg: 'bg-theme-success-bg text-theme-success-text border-theme-success-border' },
  manual_addition: { label: 'Manual Add', bg: 'bg-theme-info-bg text-theme-info-text border-theme-info-border' },
  order_consumption: { label: 'Order Sale', bg: 'bg-theme-primary-subtle text-theme-primary-text border-theme-primary-border' },
  order_restoration: { label: 'Order Cancel', bg: 'bg-theme-warning-bg text-theme-warning-text border-theme-warning-border' },
  waste: { label: 'Waste', bg: 'bg-theme-danger-bg text-theme-danger-text border-theme-danger-border' },
  damaged: { label: 'Damaged', bg: 'bg-theme-danger-bg text-theme-danger-text border-theme-danger-border' },
  adjustment: { label: 'Adjustment', bg: 'bg-theme-warning-bg text-theme-warning-text border-theme-warning-border' },
  return: { label: 'Return', bg: 'bg-theme-surface-muted text-theme-text-secondary border-theme-border' },
  correction: { label: 'Correction', bg: 'bg-theme-info-bg text-theme-info-text border-theme-info-border' },
};

function StatusBadge({ item }) {
  if (item.currentQuantity <= 0) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-theme-danger-bg px-3 py-1 text-xs font-semibold text-theme-danger-text border border-theme-danger-border">
        <XCircle size={14} /> Out of Stock
      </span>
    );
  }
  if (item.minimumStock > 0 && item.currentQuantity <= item.minimumStock) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-theme-warning-bg px-3 py-1 text-xs font-semibold text-theme-warning-text border border-theme-warning-border">
        <AlertTriangle size={14} /> Low Stock
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-theme-success-bg px-3 py-1 text-xs font-semibold text-theme-success-text border border-theme-success-border">
      <CheckCircle2 size={14} /> In Stock
    </span>
  );
}

const EMPTY_STOCK_FORM = { quantity: '', costPerUnit: '', supplier: '', reason: '', notes: '' };
const EMPTY_ADJUST_FORM = { adjustment: '', reason: '', notes: '' };
const EMPTY_WASTE_FORM = { quantity: '', type: 'waste', reason: 'Damaged', notes: '' };
const WASTE_REASONS = ['Damaged', 'Expired', 'Spilled', 'Broken', 'Incorrect preparation', 'Other'];

export default function InventoryItemDetailPage() {
  const tenant = useTenant();
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Modals
  const [showStockModal, setShowStockModal] = useState(false);
  const [stockForm, setStockForm] = useState(EMPTY_STOCK_FORM);
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [adjustForm, setAdjustForm] = useState(EMPTY_ADJUST_FORM);
  const [showWasteModal, setShowWasteModal] = useState(false);
  const [wasteForm, setWasteForm] = useState(EMPTY_WASTE_FORM);

  const fetchDetail = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/inventory/items/${id}`);
      setData(res.data);
    } catch (e) {
      toast.error(e.message || 'Failed to load item detail');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  const handleAddStock = async (e) => {
    e.preventDefault();
    if (!stockForm.quantity || Number(stockForm.quantity) <= 0) {
      return toast.error('Enter a valid positive quantity');
    }
    setSaving(true);
    try {
      await api.post('/inventory/stock/add', {
        itemId: id,
        quantity: Number(stockForm.quantity),
        costPerUnit: stockForm.costPerUnit ? Number(stockForm.costPerUnit) : undefined,
        supplier: stockForm.supplier || undefined,
        notes: stockForm.notes || undefined,
      });
      toast.success('Stock added successfully');
      setShowStockModal(false);
      setStockForm(EMPTY_STOCK_FORM);
      fetchDetail();
    } catch (err) {
      toast.error(err.message || 'Failed to add stock');
    } finally {
      setSaving(false);
    }
  };

  const handleAdjustStock = async (e) => {
    e.preventDefault();
    if (!adjustForm.adjustment || Number(adjustForm.adjustment) === 0) {
      return toast.error('Adjustment amount cannot be zero');
    }
    if (!adjustForm.reason) {
      return toast.error('Please specify a reason for adjustment');
    }
    setSaving(true);
    try {
      await api.post('/inventory/stock/adjust', {
        itemId: id,
        adjustment: Number(adjustForm.adjustment),
        reason: adjustForm.reason,
        notes: adjustForm.notes || undefined,
      });
      toast.success('Stock adjusted');
      setShowAdjustModal(false);
      setAdjustForm(EMPTY_ADJUST_FORM);
      fetchDetail();
    } catch (err) {
      toast.error(err.message || 'Failed to adjust stock');
    } finally {
      setSaving(false);
    }
  };

  const handleRecordWaste = async (e) => {
    e.preventDefault();
    if (!wasteForm.quantity || Number(wasteForm.quantity) <= 0) {
      return toast.error('Enter valid waste quantity');
    }
    setSaving(true);
    try {
      await api.post('/inventory/stock/waste', {
        itemId: id,
        quantity: Number(wasteForm.quantity),
        type: wasteForm.type,
        reason: wasteForm.reason,
        notes: wasteForm.notes || undefined,
      });
      toast.success('Waste recorded');
      setShowWasteModal(false);
      setWasteForm(EMPTY_WASTE_FORM);
      fetchDetail();
    } catch (err) {
      toast.error(err.message || 'Failed to record waste');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-theme-primary" />
      </div>
    );
  }

  if (!data?.item) {
    return (
      <div className="rounded-2xl border border-theme-border bg-theme-surface p-12 text-center">
        <p className="text-theme-text-secondary">Item not found.</p>
        <Link to="/inventory/items" className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-theme-primary-text hover:underline">
          <ArrowLeft size={16} /> Back to inventory
        </Link>
      </div>
    );
  }

  const { item, consumption, transactions } = data;
  const unitLabel = UNIT_LABELS[item.unit] || item.unit;
  const stockValue = (item.currentQuantity * (item.costPerUnit || 0)).toFixed(2);

  return (
    <div className="space-y-6 pb-12">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/inventory/items"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-theme-border bg-theme-surface text-theme-text-secondary transition hover:bg-theme-surface-elevated"
          >
            <ArrowLeft size={18} />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-2xl">{item.category?.icon || '📦'}</span>
              <h2 className="font-display text-2xl font-bold text-theme-text-primary">{item.name}</h2>
              <StatusBadge item={item} />
            </div>
            <div className="flex items-center gap-3 text-xs text-theme-text-secondary mt-1">
              <span>Category: <strong className="text-theme-text-primary">{item.category?.name || 'Uncategorized'}</strong></span>
              {item.sku && <span>• SKU: <span className="font-mono">{item.sku}</span></span>}
              {item.supplier && <span>• Supplier: <span className="text-theme-text-primary">{item.supplier}</span></span>}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              setStockForm({ ...EMPTY_STOCK_FORM, costPerUnit: item.costPerUnit || '' });
              setShowStockModal(true);
            }}
            className="flex items-center gap-1.5 rounded-xl bg-theme-primary px-3.5 py-2 text-xs font-semibold text-theme-primary-foreground shadow-sm hover:bg-theme-primary-hover transition"
          >
            <PackagePlus size={15} /> Add Stock
          </button>
          <button
            onClick={() => setShowAdjustModal(true)}
            className="flex items-center gap-1.5 rounded-xl border border-theme-border bg-theme-surface px-3.5 py-2 text-xs font-semibold text-theme-text-secondary shadow-sm hover:bg-theme-surface-elevated transition"
          >
            <SlidersHorizontal size={15} /> Adjust
          </button>
          <button
            onClick={() => setShowWasteModal(true)}
            className="flex items-center gap-1.5 rounded-xl border border-theme-danger-border bg-theme-danger-bg px-3.5 py-2 text-xs font-semibold text-theme-danger-text shadow-sm hover:opacity-90 transition"
          >
            <Trash2 size={15} /> Record Waste
          </button>
          <button
            onClick={fetchDetail}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-theme-border bg-theme-surface text-theme-text-secondary hover:bg-theme-surface-elevated"
            title="Refresh"
          >
            <RefreshCw size={15} />
          </button>
        </div>
      </div>

      {/* Main Stock & Inventory KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-theme-border bg-theme-surface p-5 shadow-soft">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-theme-text-secondary">Current Stock</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-3xl font-extrabold text-theme-text-primary">
              {item.currentQuantity}
            </span>
            <span className="text-sm font-medium text-theme-text-secondary">{unitLabel}</span>
          </div>
          <div className="mt-2 text-xs text-theme-text-muted">
            Min: {item.minimumStock || 0} {unitLabel} {item.maximumStock ? `• Max: ${item.maximumStock} ${unitLabel}` : ''}
          </div>
        </div>

        <div className="rounded-2xl border border-theme-border bg-theme-surface p-5 shadow-soft">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-theme-text-secondary">Cost & Value</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-3xl font-extrabold text-theme-text-primary">
              {formatMoney(stockValue, tenant.currency)}
            </span>
          </div>
          <div className="mt-2 text-xs text-theme-text-muted">
            Unit Cost: {formatMoney(item.costPerUnit, tenant.currency)} / {unitLabel}
          </div>
        </div>

        <div className="rounded-2xl border border-theme-border bg-theme-surface p-5 shadow-soft">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-theme-text-secondary">Reorder Threshold</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-3xl font-extrabold text-theme-warning-text">
              {item.reorderLevel || item.minimumStock || 0}
            </span>
            <span className="text-sm font-medium text-theme-text-secondary">{unitLabel}</span>
          </div>
          <div className="mt-2 text-xs text-theme-text-muted">
            Triggers low-stock alert when quantity reaches this
          </div>
        </div>

        <div className="rounded-2xl border border-theme-border bg-theme-surface p-5 shadow-soft">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-theme-text-secondary">Consumption (Today)</div>
          <div className="mt-2 flex items-baseline gap-2 text-theme-danger-text">
            <TrendingDown size={24} />
            <span className="font-display text-3xl font-extrabold">
              {consumption?.today?.toFixed(1) || 0}
            </span>
            <span className="text-sm font-medium text-theme-text-secondary">{unitLabel}</span>
          </div>
          <div className="mt-2 text-xs text-theme-text-muted">
            This Week: {consumption?.thisWeek?.toFixed(1) || 0} • This Month: {consumption?.thisMonth?.toFixed(1) || 0} {unitLabel}
          </div>
        </div>
      </div>

      {/* Description & Additional Info */}
      {item.description && (
        <div className="rounded-2xl border border-theme-border bg-theme-surface p-5 shadow-soft">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-theme-text-secondary">Item Notes & Description</h3>
          <p className="mt-2 text-sm text-theme-text-secondary whitespace-pre-wrap">{item.description}</p>
        </div>
      )}

      {/* Transactions History Table */}
      <div className="rounded-2xl border border-theme-border bg-theme-surface shadow-soft overflow-hidden">
        <div className="flex items-center justify-between border-b border-theme-border px-6 py-4">
          <div>
            <h3 className="font-display text-base font-bold text-theme-text-primary">Transaction History</h3>
            <p className="text-xs text-theme-text-secondary">Recent audit log of stock movements for this item</p>
          </div>
          <span className="text-xs font-semibold text-theme-text-muted">{transactions?.length || 0} records</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-theme-surface-elevated text-[11px] font-semibold uppercase tracking-wider text-theme-text-secondary">
              <tr>
                <th className="px-6 py-3">Date & Time</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3 text-right">Quantity</th>
                <th className="px-4 py-3 text-right">Balance</th>
                <th className="px-6 py-3">Reference / Reason</th>
                <th className="px-4 py-3">User</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-theme-divider font-sans">
              {!transactions?.length ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-theme-text-muted">
                    No transactions recorded for this item yet.
                  </td>
                </tr>
              ) : (
                transactions.map((tx) => {
                  const isPositive = tx.quantity > 0;
                  const cfg = TYPE_CONFIG[tx.type] || { label: tx.type, bg: 'bg-theme-surface-muted text-theme-text-secondary border-theme-border' };
                  const txDate = new Date(tx.createdAt);

                  return (
                    <tr key={tx._id} className="hover:bg-theme-surface-elevated transition-colors">
                      <td className="whitespace-nowrap px-6 py-3.5 text-xs text-theme-text-secondary">
                        <div className="font-medium text-theme-text-primary">{txDate.toLocaleDateString()}</div>
                        <div className="text-[10px] text-theme-text-muted">{txDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-medium ${cfg.bg}`}>
                          {cfg.label}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono font-semibold">
                        <span className={isPositive ? 'text-theme-success-text' : 'text-theme-danger-text'}>
                          {isPositive ? `+${tx.quantity}` : tx.quantity} {unitLabel}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono text-xs text-theme-text-secondary">
                        {tx.balanceBefore} → <strong className="text-theme-text-primary">{tx.balanceAfter}</strong>
                      </td>
                      <td className="px-6 py-3.5 text-xs text-theme-text-secondary">
                        {tx.reference && <span className="font-mono font-medium text-theme-info-text mr-2">[{tx.reference}]</span>}
                        <span>{tx.reason || tx.notes || '—'}</span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs text-theme-text-secondary">
                        {tx.performedBy?.name ? (
                          <span className="inline-flex items-center gap-1">
                            <User size={12} /> {tx.performedBy.name}
                          </span>
                        ) : (
                          <span className="text-theme-text-muted italic">System</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL: ADD STOCK */}
      {showStockModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-theme-border bg-theme-surface p-6 shadow-xl animate-in fade-in zoom-in-95">
            <h3 className="font-display text-lg font-bold text-theme-text-primary">Add Stock Purchase</h3>
            <p className="mt-1 text-xs text-theme-text-secondary">Receiving stock for <strong>{item.name}</strong></p>
            <form onSubmit={handleAddStock} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-theme-text-secondary">Quantity Added ({unitLabel}) *</label>
                <input
                  type="number"
                  step="any"
                  min="0.001"
                  required
                  value={stockForm.quantity}
                  onChange={(e) => setStockForm({ ...stockForm, quantity: e.target.value })}
                  placeholder="e.g. 50"
                  className="mt-1 w-full rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3.5 py-2 text-sm focus:border-theme-primary focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-theme-text-secondary">Cost Per Unit ({tenant.currency})</label>
                  <input
                    type="number"
                    step="any"
                    value={stockForm.costPerUnit}
                    onChange={(e) => setStockForm({ ...stockForm, costPerUnit: e.target.value })}
                    placeholder={String(item.costPerUnit || '0')}
                    className="mt-1 w-full rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3.5 py-2 text-sm focus:border-theme-primary focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-theme-text-secondary">Supplier</label>
                  <input
                    type="text"
                    value={stockForm.supplier}
                    onChange={(e) => setStockForm({ ...stockForm, supplier: e.target.value })}
                    placeholder={item.supplier || 'Supplier name'}
                    className="mt-1 w-full rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3.5 py-2 text-sm focus:border-theme-primary focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-theme-text-secondary">Notes / Invoice #</label>
                <input
                  type="text"
                  value={stockForm.notes}
                  onChange={(e) => setStockForm({ ...stockForm, notes: e.target.value })}
                  placeholder="Optional PO/Invoice reference"
                  className="mt-1 w-full rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3.5 py-2 text-sm focus:border-theme-primary focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowStockModal(false)}
                  className="rounded-xl border border-theme-border px-4 py-2 text-xs font-semibold text-theme-text-secondary hover:bg-theme-surface-elevated"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-1.5 rounded-xl bg-theme-primary px-4 py-2 text-xs font-semibold text-theme-primary-foreground hover:bg-theme-primary-hover disabled:opacity-50"
                >
                  {saving && <Loader2 size={13} className="animate-spin" />}
                  Confirm Addition
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADJUST STOCK */}
      {showAdjustModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-theme-border bg-theme-surface p-6 shadow-xl animate-in fade-in zoom-in-95">
            <h3 className="font-display text-lg font-bold text-theme-text-primary">Manual Stock Adjustment</h3>
            <p className="mt-1 text-xs text-theme-text-secondary">
              Current quantity is <strong>{item.currentQuantity} {unitLabel}</strong>
            </p>
            <form onSubmit={handleAdjustStock} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-theme-text-secondary">Adjustment Amount ({unitLabel}) *</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={adjustForm.adjustment}
                  onChange={(e) => setAdjustForm({ ...adjustForm, adjustment: e.target.value })}
                  placeholder="e.g. +5 or -3"
                  className="mt-1 w-full rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3.5 py-2 text-sm focus:border-theme-primary focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-theme-text-muted">Use positive numbers to add, negative numbers to reduce.</p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-theme-text-secondary">Reason for Adjustment *</label>
                <input
                  type="text"
                  required
                  value={adjustForm.reason}
                  onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}
                  placeholder="e.g. Monthly stock audit discrepancy"
                  className="mt-1 w-full rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3.5 py-2 text-sm focus:border-theme-primary focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-theme-text-secondary">Additional Notes</label>
                <input
                  type="text"
                  value={adjustForm.notes}
                  onChange={(e) => setAdjustForm({ ...adjustForm, notes: e.target.value })}
                  placeholder="Optional details"
                  className="mt-1 w-full rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3.5 py-2 text-sm focus:border-theme-primary focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdjustModal(false)}
                  className="rounded-xl border border-theme-border px-4 py-2 text-xs font-semibold text-theme-text-secondary hover:bg-theme-surface-elevated"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-1.5 rounded-xl bg-theme-primary px-4 py-2 text-xs font-semibold text-theme-primary-foreground hover:bg-theme-primary-hover disabled:opacity-50"
                >
                  {saving && <Loader2 size={13} className="animate-spin" />}
                  Apply Adjustment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: RECORD WASTE */}
      {showWasteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-theme-border bg-theme-surface p-6 shadow-xl animate-in fade-in zoom-in-95">
            <h3 className="font-display text-lg font-bold text-theme-danger-text">Record Spoilage / Waste</h3>
            <p className="mt-1 text-xs text-theme-text-secondary">Deducts stock due to damage, expiration, or spoilage</p>
            <form onSubmit={handleRecordWaste} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-theme-text-secondary">Quantity Wasted ({unitLabel}) *</label>
                <input
                  type="number"
                  step="any"
                  min="0.001"
                  required
                  value={wasteForm.quantity}
                  onChange={(e) => setWasteForm({ ...wasteForm, quantity: e.target.value })}
                  placeholder="e.g. 2"
                  className="mt-1 w-full rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3.5 py-2 text-sm focus:border-theme-danger-border focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-theme-text-secondary">Classification</label>
                  <select
                    value={wasteForm.type}
                    onChange={(e) => setWasteForm({ ...wasteForm, type: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3 py-2 text-sm focus:border-theme-danger-border focus:outline-none"
                  >
                    <option value="waste">Waste</option>
                    <option value="damaged">Damaged</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-theme-text-secondary">Reason</label>
                  <select
                    value={wasteForm.reason}
                    onChange={(e) => setWasteForm({ ...wasteForm, reason: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3 py-2 text-sm focus:border-theme-danger-border focus:outline-none"
                  >
                    {WASTE_REASONS.map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-theme-text-secondary">Notes / Details</label>
                <input
                  type="text"
                  value={wasteForm.notes}
                  onChange={(e) => setWasteForm({ ...wasteForm, notes: e.target.value })}
                  placeholder="e.g. Dropped jar / expired on 05/09"
                  className="mt-1 w-full rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3.5 py-2 text-sm focus:border-theme-danger-border focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowWasteModal(false)}
                  className="rounded-xl border border-theme-border px-4 py-2 text-xs font-semibold text-theme-text-secondary hover:bg-theme-surface-elevated"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-1.5 rounded-xl bg-[var(--theme-danger)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                >
                  {saving && <Loader2 size={13} className="animate-spin" />}
                  Confirm Deduction
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
