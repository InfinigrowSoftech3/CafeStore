import { useEffect, useState, useMemo, useCallback } from 'react';
import { 
  Package, AlertTriangle, XCircle, CheckCircle2, Plus, 
  Search, RefreshCw, ArrowUpRight, ArrowDownLeft, Trash2, 
  Edit2, PackagePlus, MinusCircle, UtensilsCrossed, History, 
  Download, Loader2, Info, Layers, ChevronRight, SlidersHorizontal
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { useTenant } from '../../context/TenantContext';
import { formatMoney } from '../../utils/money';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import CustomSelect from '../../components/common/CustomSelect';

const COMMON_UNITS = [
  'Can', 'Bottle', 'Piece', 'Cup', 'Glass', 
  'Packet', 'Box', 'Bag', 'Container', 'Lid', 'Straw'
];

const COMMON_CATEGORIES = [
  'Beverage', 'Disposable', 'Packaging', 'Cutlery', 'Takeaway', 'Condiments'
];

const REMOVAL_REASONS = [
  'Damaged',
  'Lost',
  'Expired',
  'Manual correction',
  'Other'
];

const TYPE_CONFIG = {
  order_consumption: { label: 'Order Consumption', bg: 'bg-theme-primary-subtle text-theme-primary-text border-theme-primary-border' },
  stock_added: { label: 'Stock Added', bg: 'bg-theme-success-bg text-theme-success-text border-theme-success-border' },
  purchase: { label: 'Stock Added', bg: 'bg-theme-success-bg text-theme-success-text border-theme-success-border' },
  manual_addition: { label: 'Stock Added', bg: 'bg-theme-success-bg text-theme-success-text border-theme-success-border' },
  manual_removal: { label: 'Manual Removal', bg: 'bg-theme-surface-muted text-theme-text-secondary border-theme-border' },
  damaged: { label: 'Damaged', bg: 'bg-theme-danger-bg text-theme-danger-text border-theme-danger-border' },
  lost: { label: 'Lost', bg: 'bg-theme-warning-bg text-theme-warning-text border-theme-warning-border' },
  expired: { label: 'Expired', bg: 'bg-theme-warning-bg text-theme-warning-text border-theme-warning-border' },
  waste: { label: 'Waste / Damaged', bg: 'bg-theme-danger-bg text-theme-danger-text border-theme-danger-border' },
  adjustment: { label: 'Adjustment', bg: 'bg-theme-info-bg text-theme-info-text border-theme-info-border' },
};

function StatusBadge({ item }) {
  if (item.currentQuantity <= 0) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-theme-danger-bg px-2.5 py-0.5 text-xs font-semibold text-theme-danger-text border border-theme-danger-border">
        <span className="h-1.5 w-1.5 rounded-full bg-[var(--theme-danger)] animate-pulse" /> Out of Stock
      </span>
    );
  }
  if (item.minimumStock > 0 && item.currentQuantity <= item.minimumStock) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-theme-warning-bg px-2.5 py-0.5 text-xs font-semibold text-theme-warning-text border border-theme-warning-border">
        <span className="h-1.5 w-1.5 rounded-full bg-[var(--theme-warning)]" /> Low Stock
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-theme-success-bg px-2.5 py-0.5 text-xs font-semibold text-theme-success-text border border-theme-success-border">
      <span className="h-1.5 w-1.5 rounded-full bg-[var(--theme-success)]" /> In Stock
    </span>
  );
}

const EMPTY_ITEM_FORM = {
  name: '',
  category: 'Beverage',
  customCategory: '',
  unit: 'Can',
  customUnit: '',
  quantity: '',
  minimumStock: '5',
  description: '',
};

export default function InventoryDashboardPage() {
  const tenant = useTenant();
  const [activeTab, setActiveTab] = useState('items'); // 'items' | 'mappings' | 'history'
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Data
  const [stats, setStats] = useState({ totalItems: 0, totalUnits: 0, lowStockCount: 0, outOfStockCount: 0 });
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [mappings, setMappings] = useState([]);
  const [products, setProducts] = useState([]);
  const [transactions, setTransactions] = useState([]);

  // Filters for items table
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');

  // Modals state
  const [showItemModal, setShowItemModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [itemForm, setItemForm] = useState(EMPTY_ITEM_FORM);
  const [itemToDelete, setItemToDelete] = useState(null);
  const [deletingItem, setDeletingItem] = useState(false);

  const [showAddStockModal, setShowAddStockModal] = useState(null); // item
  const [addStockQty, setAddStockQty] = useState('');
  const [addStockNotes, setAddStockNotes] = useState('');

  const [showRemoveStockModal, setShowRemoveStockModal] = useState(null); // item
  const [removeStockQty, setRemoveStockQty] = useState('');
  const [removeStockReason, setRemoveStockReason] = useState('Damaged');
  const [removeStockNotes, setRemoveStockNotes] = useState('');

  const [showMappingModal, setShowMappingModal] = useState(false);
  const [editingMapping, setEditingMapping] = useState(null);
  const [mappingForm, setMappingForm] = useState({ productId: '', inventoryItemId: '', quantityRequired: '1' });

  // Fetch all inventory data
  const loadAllData = useCallback(async () => {
    setLoading(true);
    try {
      const [dashRes, itemsRes, catRes, mapRes, prodRes, txnRes] = await Promise.all([
        api.get('/inventory/dashboard').catch(() => ({ data: {} })),
        api.get('/inventory/items?limit=200'),
        api.get('/inventory/categories?limit=100'),
        api.get('/inventory/mappings?limit=100'),
        api.get('/menu?limit=100'),
        api.get('/inventory/transactions?limit=100'),
      ]);

      const itemList = itemsRes.data?.items || [];
      setItems(itemList);
      setCategories(catRes.data?.categories || []);
      setMappings(mapRes.data?.mappings || []);
      setProducts(prodRes.data?.products || []);
      setTransactions(txnRes.data?.transactions || []);

      // Calculate stats
      const totalUnits = itemList.reduce((acc, i) => acc + (i.currentQuantity || 0), 0);
      const lowStockCount = itemList.filter(i => i.currentQuantity > 0 && i.minimumStock > 0 && i.currentQuantity <= i.minimumStock).length;
      const outOfStockCount = itemList.filter(i => i.currentQuantity <= 0).length;

      setStats({
        totalItems: itemList.length,
        totalUnits,
        lowStockCount,
        outOfStockCount,
      });
    } catch (err) {
      toast.error(err.message || 'Failed to load consumable inventory data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // Filtered items list
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch = !q || item.name.toLowerCase().includes(q) || (item.category?.name && item.category.name.toLowerCase().includes(q));
      const catId = item.category?._id || item.category;
      const matchesCat = !selectedCategory || catId === selectedCategory || item.category?.name === selectedCategory;
      
      let matchesStatus = true;
      if (selectedStatus === 'in_stock') matchesStatus = item.currentQuantity > (item.minimumStock || 0);
      else if (selectedStatus === 'low_stock') matchesStatus = item.currentQuantity > 0 && item.minimumStock > 0 && item.currentQuantity <= item.minimumStock;
      else if (selectedStatus === 'out_of_stock') matchesStatus = item.currentQuantity <= 0;

      return matchesSearch && matchesCat && matchesStatus;
    });
  }, [items, searchQuery, selectedCategory, selectedStatus]);

  // Low stock & Out of stock items for alerts
  const outOfStockAlerts = useMemo(() => items.filter(i => i.currentQuantity <= 0), [items]);
  const lowStockAlerts = useMemo(() => items.filter(i => i.currentQuantity > 0 && i.minimumStock > 0 && i.currentQuantity <= i.minimumStock), [items]);

  // Open Add Item modal
  const handleOpenCreateModal = () => {
    setEditingItem(null);
    setItemForm(EMPTY_ITEM_FORM);
    setShowItemModal(true);
  };

  // Open Edit Item modal
  const handleOpenEditModal = (item) => {
    setEditingItem(item);
    const catName = item.category?.name || 'Disposable';
    const isStandardCat = COMMON_CATEGORIES.includes(catName);
    const isStandardUnit = COMMON_UNITS.includes(item.unit);

    setItemForm({
      name: item.name,
      category: isStandardCat ? catName : 'Custom',
      customCategory: isStandardCat ? '' : catName,
      unit: isStandardUnit ? item.unit : 'Custom',
      customUnit: isStandardUnit ? '' : item.unit,
      quantity: String(item.currentQuantity),
      minimumStock: String(item.minimumStock ?? 0),
      description: item.description || '',
    });
    setShowItemModal(true);
  };

  // Save Item (Create or Update)
  const handleSaveItem = async (e) => {
    e.preventDefault();
    if (!itemForm.name.trim()) return toast.error('Item name is required');

    const resolvedCategory = itemForm.category === 'Custom' ? itemForm.customCategory.trim() : itemForm.category;
    if (!resolvedCategory) return toast.error('Category is required');

    const resolvedUnit = itemForm.unit === 'Custom' ? itemForm.customUnit.trim() : itemForm.unit;
    if (!resolvedUnit) return toast.error('Unit is required');

    setSaving(true);
    try {
      if (editingItem) {
        // Update existing item
        await api.put(`/inventory/items/${editingItem._id}`, {
          name: itemForm.name.trim(),
          category: resolvedCategory,
          unit: resolvedUnit,
          minimumStock: Number(itemForm.minimumStock) || 0,
          description: itemForm.description.trim(),
        });
        toast.success(`Updated ${itemForm.name}`);
      } else {
        // Create new item
        await api.post('/inventory/items', {
          name: itemForm.name.trim(),
          category: resolvedCategory,
          unit: resolvedUnit,
          currentQuantity: Number(itemForm.quantity) || 0,
          minimumStock: Number(itemForm.minimumStock) || 0,
          description: itemForm.description.trim(),
        });
        toast.success(`Created consumable: ${itemForm.name}`);
      }

      setShowItemModal(false);
      loadAllData();
    } catch (err) {
      toast.error(err.message || 'Failed to save inventory item');
    } finally {
      setSaving(false);
    }
  };

  // Delete/Deactivate Item
  const handleDeleteItem = (item) => {
    setItemToDelete(item);
  };

  const handleConfirmDeleteItem = async () => {
    if (!itemToDelete) return;
    setDeletingItem(true);
    try {
      await api.delete(`/inventory/items/${itemToDelete._id}`);
      toast.success(`${itemToDelete.name} removed from inventory`);
      setItemToDelete(null);
      loadAllData();
    } catch (err) {
      toast.error(err.message || 'Failed to delete item');
    } finally {
      setDeletingItem(false);
    }
  };

  // Submit Add Stock
  const handleAddStockSubmit = async (e) => {
    e.preventDefault();
    const qty = Number(addStockQty);
    if (!qty || qty <= 0) return toast.error('Please enter a valid positive quantity to add');

    setSaving(true);
    try {
      await api.post('/inventory/stock/add', {
        itemId: showAddStockModal._id,
        quantity: qty,
        reason: 'Manual stock addition',
        notes: addStockNotes.trim() || undefined,
      });
      toast.success(`Added +${qty} ${showAddStockModal.unit} to ${showAddStockModal.name}`);
      setShowAddStockModal(null);
      setAddStockQty('');
      setAddStockNotes('');
      loadAllData();
    } catch (err) {
      toast.error(err.message || 'Failed to add stock');
    } finally {
      setSaving(false);
    }
  };

  // Submit Remove Stock
  const handleRemoveStockSubmit = async (e) => {
    e.preventDefault();
    const qty = Number(removeStockQty);
    if (!qty || qty <= 0) return toast.error('Please enter a valid quantity to remove');
    if (qty > showRemoveStockModal.currentQuantity) {
      return toast.error(`Cannot remove ${qty}. Current stock is only ${showRemoveStockModal.currentQuantity}.`);
    }

    setSaving(true);
    try {
      await api.post('/inventory/stock/remove', {
        itemId: showRemoveStockModal._id,
        quantity: qty,
        reason: removeStockReason,
        notes: removeStockNotes.trim() || undefined,
      });
      toast.success(`Deducted -${qty} ${showRemoveStockModal.unit} (${removeStockReason})`);
      setShowRemoveStockModal(null);
      setRemoveStockQty('');
      setRemoveStockNotes('');
      loadAllData();
    } catch (err) {
      toast.error(err.message || 'Failed to remove stock');
    } finally {
      setSaving(false);
    }
  };

  // Save Mapping (Add or Edit Menu Consumable Mapping)
  const handleSaveMapping = async (e) => {
    e.preventDefault();
    if (!mappingForm.productId) return toast.error('Select a menu item');
    if (!mappingForm.inventoryItemId) return toast.error('Select a consumable inventory item');
    const qty = Number(mappingForm.quantityRequired);
    if (!qty || qty <= 0) return toast.error('Quantity used must be greater than 0');

    setSaving(true);
    try {
      if (editingMapping) {
        await api.put(`/inventory/mappings/${editingMapping._id}`, {
          quantityRequired: qty,
        });
        toast.success('Mapping updated');
      } else {
        await api.post('/inventory/mappings', {
          productId: mappingForm.productId,
          inventoryItemId: mappingForm.inventoryItemId,
          quantityRequired: qty,
        });
        toast.success('Menu consumable mapped');
      }
      setShowMappingModal(false);
      setEditingMapping(null);
      setMappingForm({ productId: '', inventoryItemId: '', quantityRequired: '1' });
      loadAllData();
    } catch (err) {
      toast.error(err.message || 'Failed to save mapping');
    } finally {
      setSaving(false);
    }
  };

  // Delete Mapping
  const handleDeleteMapping = async (mappingId) => {
    if (!window.confirm('Delete this consumable mapping?')) return;
    try {
      await api.delete(`/inventory/mappings/${mappingId}`);
      toast.success('Mapping removed');
      loadAllData();
    } catch (err) {
      toast.error(err.message || 'Failed to remove mapping');
    }
  };

  // Export Transactions CSV
  const handleExportCSV = () => {
    if (!transactions.length) return toast.error('No transactions available');
    const headers = ['Date', 'Time', 'Item', 'Type', 'Quantity Change', 'Reference', 'Reason', 'Balance After', 'User'];
    const rows = transactions.map((t) => {
      const d = new Date(t.createdAt);
      return [
        `"${d.toLocaleDateString()}"`,
        `"${d.toLocaleTimeString()}"`,
        `"${t.inventoryItem?.name || 'Item'}"`,
        `"${t.type}"`,
        t.quantity,
        `"${t.reference || ''}"`,
        `"${(t.reason || t.notes || '').replace(/"/g, '""')}"`,
        t.balanceAfter,
        `"${t.performedBy?.name || 'System'}"`,
      ];
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `consumables_audit_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-theme-border pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-theme-primary text-theme-primary-foreground font-bold text-sm shadow-sm">
              📦
            </span>
            <h2 className="font-display text-2xl font-bold text-theme-text-primary">
              Non-Reusable Consumables Inventory
            </h2>
          </div>
          <p className="mt-1 text-xs text-theme-text-secondary max-w-2xl">
            Physical one-time-use items given to customers (beverage cans, bottles, cups, spoons, containers, bags). Automatically deducted upon order confirmation and never restored once consumed.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={loadAllData}
            disabled={loading}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-theme-border bg-theme-surface text-theme-text-secondary transition hover:bg-theme-surface-elevated"
            title="Refresh inventory"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          </button>
          <button
            onClick={handleOpenCreateModal}
            className="flex items-center gap-1.5 rounded-xl bg-theme-primary px-4 py-2 text-xs font-semibold text-theme-primary-foreground shadow-sm hover:bg-theme-primary-hover transition"
          >
            <Plus size={15} /> Add Item
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <div className="rounded-2xl border border-theme-border bg-theme-surface p-4 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-theme-text-secondary">Total Items</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-theme-info-bg text-theme-info-text">
              <Package size={14} />
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold text-theme-text-primary sm:text-3xl">
            {loading ? '—' : stats.totalItems}
          </div>
          <p className="text-[11px] text-theme-text-muted mt-0.5">Consumable products</p>
        </div>

        <div className="rounded-2xl border border-theme-border bg-theme-surface p-4 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-theme-text-secondary">Total Units</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-theme-success-bg text-theme-success-text">
              <Layers size={14} />
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold text-theme-text-primary sm:text-3xl">
            {loading ? '—' : stats.totalUnits.toLocaleString()}
          </div>
          <p className="text-[11px] text-theme-text-muted mt-0.5">Physical items in stock</p>
        </div>

        <div className="rounded-2xl border border-theme-border bg-theme-surface p-4 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-theme-warning-text">Low Stock</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-theme-warning-bg text-theme-warning-text">
              <AlertTriangle size={14} />
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold text-theme-warning-text sm:text-3xl">
            {loading ? '—' : stats.lowStockCount}
          </div>
          <p className="text-[11px] text-theme-text-muted mt-0.5">At or below minimum</p>
        </div>

        <div className="rounded-2xl border border-theme-border bg-theme-surface p-4 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-theme-danger-text">Out of Stock</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-theme-danger-bg text-theme-danger-text">
              <XCircle size={14} />
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold text-theme-danger-text sm:text-3xl">
            {loading ? '—' : stats.outOfStockCount}
          </div>
          <p className="text-[11px] text-theme-text-muted mt-0.5">Disables menu items</p>
        </div>
      </div>

      {/* Stock Alerts Banners */}
      {(outOfStockAlerts.length > 0 || lowStockAlerts.length > 0) && (
        <div className="grid gap-3 md:grid-cols-2">
          {outOfStockAlerts.length > 0 && (
            <div className="rounded-2xl border border-theme-danger-border bg-theme-danger-bg p-4 shadow-sm">
              <div className="flex items-center gap-2 text-theme-danger-text font-semibold text-xs uppercase tracking-wider">
                <XCircle size={16} className="text-theme-danger-text" />
                <span>🔴 Out of Stock ({outOfStockAlerts.length}) — Customer Menu Unavailable</span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {outOfStockAlerts.map(item => (
                  <span
                    key={item._id}
                    onClick={() => {
                      setShowAddStockModal(item);
                      setAddStockQty('');
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-theme-danger-border bg-theme-surface px-2.5 py-1 text-xs font-semibold text-theme-danger-text shadow-2xs hover:bg-theme-danger-bg transition"
                    title="Click to add stock"
                  >
                    {item.name}: 0 {item.unit}s <span className="text-[10px] underline ml-1">+ Restock</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {lowStockAlerts.length > 0 && (
            <div className="rounded-2xl border border-theme-warning-border bg-theme-warning-bg p-4 shadow-sm">
              <div className="flex items-center gap-2 text-theme-warning-text font-semibold text-xs uppercase tracking-wider">
                <AlertTriangle size={16} className="text-theme-warning-text" />
                <span>⚠️ Low Stock Alerts ({lowStockAlerts.length})</span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {lowStockAlerts.map(item => (
                  <span
                    key={item._id}
                    onClick={() => {
                      setShowAddStockModal(item);
                      setAddStockQty('');
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-theme-warning-border bg-theme-surface px-2.5 py-1 text-xs font-medium text-theme-warning-text shadow-2xs hover:bg-theme-warning-bg transition"
                    title="Click to add stock"
                  >
                    {item.name}: <strong>{item.currentQuantity}</strong> {item.unit}s (min {item.minimumStock}) <span className="text-[10px] underline ml-1">+ Add</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="border-b border-theme-border">
        <div className="flex gap-4">
          <button
            onClick={() => setActiveTab('items')}
            className={`flex items-center gap-2 border-b-2 px-1 py-3 text-sm font-semibold transition ${
              activeTab === 'items'
                ? 'border-theme-primary text-theme-primary-text'
                : 'border-transparent text-theme-text-secondary hover:text-theme-text-primary'
            }`}
          >
            <Package size={16} />
            Consumable Items ({items.length})
          </button>

          <button
            onClick={() => setActiveTab('mappings')}
            className={`flex items-center gap-2 border-b-2 px-1 py-3 text-sm font-semibold transition ${
              activeTab === 'mappings'
                ? 'border-theme-primary text-theme-primary-text'
                : 'border-transparent text-theme-text-secondary hover:text-theme-text-primary'
            }`}
          >
            <UtensilsCrossed size={16} />
            Menu Consumables ({mappings.length})
          </button>

          <button
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-2 border-b-2 px-1 py-3 text-sm font-semibold transition ${
              activeTab === 'history'
                ? 'border-theme-primary text-theme-primary-text'
                : 'border-transparent text-theme-text-secondary hover:text-theme-text-primary'
            }`}
          >
            <History size={16} />
            Stock History ({transactions.length})
          </button>
        </div>
      </div>

      {/* ─── TAB 1: CONSUMABLE ITEMS TABLE ─── */}
      {activeTab === 'items' && (
        <div className="space-y-4">
          {/* Filters Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-theme-border bg-theme-surface p-3 shadow-soft">
            <div className="relative flex-1 min-w-[220px] group">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-theme-text-muted group-focus-within:text-theme-primary-text pointer-events-none transition-colors" size={15} />
              <input
                type="text"
                placeholder="Search consumables (e.g. Coca-Cola, Cup, Spoon, Bottle)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-theme-input-border bg-theme-input-bg py-2 pl-10 pr-3 text-xs sm:text-sm text-theme-text-primary placeholder:text-theme-text-muted focus:border-theme-primary focus:outline-none focus:ring-2 focus:ring-theme-primary/20 transition"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <CustomSelect
                value={selectedCategory}
                onChange={(val) => setSelectedCategory(typeof val === 'object' ? val.target.value : val)}
                placeholder="All Categories"
                options={[
                  { value: '', label: 'All Categories' },
                  ...categories.map((c) => ({ value: c._id, label: c.name })),
                ]}
                className="min-w-[150px]"
              />

              <CustomSelect
                value={selectedStatus}
                onChange={(val) => setSelectedStatus(typeof val === 'object' ? val.target.value : val)}
                placeholder="All Statuses"
                options={[
                  { value: '', label: 'All Statuses' },
                  { value: 'in_stock', label: 'In Stock', dot: 'bg-[var(--theme-success)]' },
                  { value: 'low_stock', label: 'Low Stock', dot: 'bg-[var(--theme-warning)]' },
                  { value: 'out_of_stock', label: 'Out of Stock', dot: 'bg-[var(--theme-danger)]' },
                ]}
                className="min-w-[140px]"
              />
            </div>
          </div>

          {/* Main Inventory Table */}
          <div className="rounded-2xl border border-theme-border bg-theme-surface shadow-soft overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-theme-surface-elevated text-[11px] font-semibold uppercase tracking-wider text-theme-text-secondary border-b border-theme-border">
                  <tr>
                    <th className="px-5 py-3.5">Item</th>
                    <th className="px-4 py-3.5">Category</th>
                    <th className="px-4 py-3.5 text-right">Physical Stock</th>
                    <th className="px-4 py-3.5">Unit</th>
                    <th className="px-4 py-3.5 text-right">Minimum</th>
                    <th className="px-4 py-3.5 text-center">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-theme-divider font-sans">
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-theme-text-muted">
                        <Loader2 size={24} className="mx-auto animate-spin text-theme-primary mb-2" />
                        Loading physical inventory...
                      </td>
                    </tr>
                  ) : filteredItems.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-14 text-center">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-theme-primary-subtle text-theme-primary-text mb-3">
                          <Package size={24} />
                        </div>
                        <h4 className="font-display text-sm font-bold text-theme-text-primary">No consumable items recorded</h4>
                        <p className="mt-1 text-xs text-theme-text-secondary max-w-sm mx-auto">
                          Consumables are physical one-time items used per order (cups, lids, takeaway bags, beverage cans) automatically deducted when orders are placed.
                        </p>
                        <button
                          onClick={handleOpenCreateModal}
                          className="mt-3.5 inline-flex items-center gap-1.5 rounded-xl bg-theme-primary px-4 py-2 text-xs font-semibold text-theme-primary-foreground shadow-sm hover:bg-theme-primary-hover transition"
                        >
                          <Plus size={13} /> Add First Consumable
                        </button>
                      </td>
                    </tr>
                  ) : (
                    filteredItems.map((item) => (
                      <tr key={item._id} className="hover:bg-theme-surface-elevated transition-colors">
                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-theme-text-primary">{item.name}</div>
                          {item.description && (
                            <div className="text-[11px] text-theme-text-muted truncate max-w-xs">{item.description}</div>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-xs text-theme-text-secondary">
                          <span className="inline-flex items-center gap-1 rounded-md bg-theme-surface-muted px-2 py-0.5 font-medium text-theme-text-secondary">
                            {item.category?.name || 'Disposable'}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-right">
                          <span className="font-mono text-base font-bold text-theme-text-primary">{item.currentQuantity}</span>
                          {/* Low stock progress bar */}
                          <div className="mt-1 w-20 ml-auto">
                            <div className="h-1.5 w-full bg-theme-surface-muted rounded-full overflow-hidden border border-theme-border">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${
                                  item.currentQuantity <= 0
                                    ? 'bg-[var(--theme-danger)]'
                                    : item.currentQuantity <= (item.minimumStock || 5)
                                    ? 'bg-[var(--theme-warning)]'
                                    : 'bg-[var(--theme-success)]'
                                }`}
                                style={{
                                  width: `${Math.min(100, Math.max(8, Math.round((item.currentQuantity / (Math.max((item.minimumStock || 5) * 2, item.currentQuantity, 1))) * 100)))}%`
                                }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-xs text-theme-text-secondary font-medium">
                          {item.unit}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono text-xs text-theme-text-secondary">
                          {item.minimumStock ?? 0}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-center">
                          <StatusBadge item={item} />
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* Add Stock Button */}
                            <button
                              onClick={() => {
                                setShowAddStockModal(item);
                                setAddStockQty('');
                                setAddStockNotes('');
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-theme-success-bg px-2 py-1 text-[11px] font-semibold text-theme-success-text border border-theme-success-border hover:opacity-90 transition"
                              title="Add stock"
                            >
                              <PackagePlus size={13} /> +Add
                            </button>

                            {/* Remove Stock Button */}
                            <button
                              onClick={() => {
                                setShowRemoveStockModal(item);
                                setRemoveStockQty('');
                                setRemoveStockReason('Damaged');
                                setRemoveStockNotes('');
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-theme-danger-bg px-2 py-1 text-[11px] font-semibold text-theme-danger-text border border-theme-danger-border hover:opacity-90 transition"
                              title="Remove stock (damaged/lost/expired)"
                            >
                              <MinusCircle size={13} /> -Remove
                            </button>

                            {/* Edit Button */}
                            <button
                              onClick={() => handleOpenEditModal(item)}
                              className="rounded-lg p-1.5 text-theme-text-muted hover:bg-theme-surface-muted hover:text-theme-text-primary transition"
                              title="Edit item"
                            >
                              <Edit2 size={14} />
                            </button>

                            {/* Delete Button */}
                            <button
                              onClick={() => handleDeleteItem(item)}
                              className="rounded-lg p-1.5 text-theme-text-muted hover:bg-theme-danger-bg hover:text-theme-danger-text transition"
                              title="Delete item"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ─── TAB 2: MENU CONSUMABLES (MAPPINGS) ─── */}
      {activeTab === 'mappings' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-theme-border bg-theme-surface p-4 shadow-soft">
            <div>
              <h3 className="font-display text-sm font-bold text-theme-text-primary">Menu Consumables Mapping</h3>
              <p className="text-xs text-theme-text-secondary mt-0.5">
                Connect each menu item to the physical consumable items it uses. When an order is confirmed, stock is deducted automatically.
              </p>
            </div>
            <button
              onClick={() => {
                setEditingMapping(null);
                setMappingForm({
                  productId: products[0]?._id || '',
                  inventoryItemId: items[0]?._id || '',
                  quantityRequired: '1',
                });
                setShowMappingModal(true);
              }}
              disabled={products.length === 0 || items.length === 0}
              className="flex items-center gap-1.5 rounded-xl bg-theme-primary px-3.5 py-2 text-xs font-semibold text-theme-primary-foreground shadow-sm hover:bg-theme-primary-hover disabled:opacity-50 transition"
            >
              <Plus size={14} /> Add Mapping
            </button>
          </div>

          <div className="rounded-2xl border border-theme-border bg-theme-surface shadow-soft overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-theme-surface-elevated text-[11px] font-semibold uppercase tracking-wider text-theme-text-secondary border-b border-theme-border">
                  <tr>
                    <th className="px-5 py-3.5">Menu Item</th>
                    <th className="px-5 py-3.5">Consumable Inventory Item</th>
                    <th className="px-4 py-3.5 text-right">Qty Used</th>
                    <th className="px-4 py-3.5 text-center">Available Servings</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-theme-divider font-sans">
                  {mappings.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-xs text-theme-text-muted">
                        No menu consumable mappings configured yet.<br />
                        Click <strong>"+ Add Mapping"</strong> to link a menu item to a can, cup, bottle, or packaging item.
                      </td>
                    </tr>
                  ) : (
                    mappings.map((m) => {
                      const prod = typeof m.product === 'object' ? m.product : products.find(p => p._id === m.product);
                      const inv = typeof m.inventoryItem === 'object' ? m.inventoryItem : items.find(i => i._id === m.inventoryItem);
                      const inStock = inv?.currentQuantity ?? 0;
                      const servings = Math.floor(inStock / (m.quantityRequired || 1));
                      const isOutOfStock = servings <= 0;

                      return (
                        <tr key={m._id} className="hover:bg-theme-surface-elevated transition-colors">
                          <td className="px-5 py-3.5 font-semibold text-theme-text-primary">
                            <div className="flex items-center gap-2.5">
                              {prod?.image && (
                                <img src={prod.image} alt={prod.name} className="h-8 w-8 rounded-lg object-cover border border-theme-border" />
                              )}
                              <div>
                                <div>{prod?.name || 'Menu Item'}</div>
                                <div className="text-[11px] text-theme-text-muted font-normal">{formatMoney(prod?.price, tenant.currency)}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-3.5 font-medium text-theme-text-primary">
                            <div>{inv?.name || 'Inventory Item'}</div>
                            <div className="text-[11px] text-theme-text-muted font-normal">
                              In Stock: <strong className={inStock <= 0 ? 'text-theme-danger-text' : 'text-theme-text-secondary'}>{inStock} {inv?.unit || ''}</strong>
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono font-bold text-theme-text-primary">
                            {m.quantityRequired} <span className="text-xs font-normal text-theme-text-muted">{inv?.unit || 'unit'}</span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-center">
                            {isOutOfStock ? (
                              <span className="inline-flex rounded-full bg-theme-danger-bg px-2.5 py-0.5 text-xs font-bold text-theme-danger-text border border-theme-danger-border">
                                🔴 Out of Stock
                              </span>
                            ) : (
                              <span className="inline-flex rounded-full bg-theme-success-bg px-2.5 py-0.5 text-xs font-semibold text-theme-success-text border border-theme-success-border">
                                {servings} portion{servings === 1 ? '' : 's'}
                              </span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-5 py-3.5 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => {
                                  setEditingMapping(m);
                                  setMappingForm({
                                    productId: prod?._id || '',
                                    inventoryItemId: inv?._id || '',
                                    quantityRequired: String(m.quantityRequired || 1),
                                  });
                                  setShowMappingModal(true);
                                }}
                                className="rounded-lg p-1.5 text-theme-text-muted hover:bg-theme-surface-muted hover:text-theme-text-primary"
                                title="Edit mapping"
                              >
                                <Edit2 size={14} />
                              </button>
                              <button
                                onClick={() => handleDeleteMapping(m._id)}
                                className="rounded-lg p-1.5 text-theme-text-muted hover:bg-theme-danger-bg hover:text-theme-danger-text"
                                title="Delete mapping"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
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
      )}

      {/* ─── TAB 3: TRANSACTION AUDIT LOG ─── */}
      {activeTab === 'history' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-theme-border bg-theme-surface p-4 shadow-soft">
            <div>
              <h3 className="font-display text-sm font-bold text-theme-text-primary">Consumable Stock Movement Audit Log</h3>
              <p className="text-xs text-theme-text-secondary mt-0.5">
                Every automatic deduction, manual purchase addition, damage, and adjustment is recorded with remaining balance.
              </p>
            </div>
            <button
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 rounded-xl border border-theme-border bg-theme-surface px-3.5 py-2 text-xs font-semibold text-theme-text-secondary shadow-sm hover:bg-theme-surface-elevated transition"
            >
              <Download size={14} /> Export CSV
            </button>
          </div>

          <div className="rounded-2xl border border-theme-border bg-theme-surface shadow-soft overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-theme-surface-elevated text-[11px] font-semibold uppercase tracking-wider text-theme-text-secondary border-b border-theme-border">
                  <tr>
                    <th className="px-5 py-3.5">Date & Time</th>
                    <th className="px-4 py-3.5">Consumable Item</th>
                    <th className="px-4 py-3.5">Type</th>
                    <th className="px-4 py-3.5 text-right">Qty Change</th>
                    <th className="px-4 py-3.5 text-right">Remaining Stock</th>
                    <th className="px-5 py-3.5">Reference / Reason</th>
                    <th className="px-4 py-3.5">User</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-theme-divider font-sans">
                  {transactions.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-xs text-theme-text-muted">
                        No transactions recorded yet.
                      </td>
                    </tr>
                  ) : (
                    transactions.map((tx) => {
                      const isPositive = tx.quantity > 0;
                      const cfg = TYPE_CONFIG[tx.type] || { label: tx.type, bg: 'bg-theme-surface-muted text-theme-text-secondary border-theme-border' };
                      const txDate = new Date(tx.createdAt);
                      const unit = tx.inventoryItem?.unit || 'unit';

                      return (
                        <tr key={tx._id} className="hover:bg-theme-surface-elevated transition-colors">
                          <td className="whitespace-nowrap px-5 py-3.5 text-xs text-theme-text-secondary">
                            <div className="font-medium text-theme-text-primary">{txDate.toLocaleDateString()}</div>
                            <div className="text-[10px] text-theme-text-muted">{txDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-theme-text-primary">
                            {tx.inventoryItem?.name || 'Deleted item'}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5">
                            <span className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-semibold ${cfg.bg}`}>
                              {cfg.label}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono font-bold">
                            <span className={`inline-flex items-center gap-0.5 ${isPositive ? 'text-theme-success-text' : 'text-theme-danger-text'}`}>
                              {isPositive ? <ArrowUpRight size={14} /> : <ArrowDownLeft size={14} />}
                              {isPositive ? `+${tx.quantity}` : tx.quantity} {unit}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono text-xs font-bold text-theme-text-primary">
                            {tx.balanceAfter} <span className="font-normal text-theme-text-muted">{unit}</span>
                          </td>
                          <td className="px-5 py-3.5 text-xs text-theme-text-secondary">
                            {tx.reference && (
                              <span className="font-mono font-semibold text-theme-info-text mr-2 bg-theme-info-bg px-1.5 py-0.5 rounded border border-theme-info-border">
                                {tx.reference}
                              </span>
                            )}
                            <span>{tx.reason || tx.notes || '—'}</span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-xs text-theme-text-secondary">
                            {tx.performedBy?.name || 'System (Order)'}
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
      )}

      {/* ─── MODAL: ADD / EDIT CONSUMABLE ITEM ─── */}
      {showItemModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-theme-border bg-theme-surface p-6 shadow-xl animate-in fade-in zoom-in-95">
            <h3 className="font-display text-lg font-bold text-theme-text-primary">
              {editingItem ? 'Edit Consumable Item' : 'Add Consumable Inventory Item'}
            </h3>
            <p className="mt-1 text-xs text-theme-text-secondary">
              Track physical single-use items (cans, bottles, cups, spoons, takeaway boxes, bags).
            </p>

            <form onSubmit={handleSaveItem} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-theme-text-secondary">Item Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Coca-Cola Can, Water Bottle, Ice Cream Cup"
                  value={itemForm.name}
                  onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3.5 py-2 text-sm focus:border-theme-primary focus:ring-1 focus:ring-theme-primary focus:outline-none"
                />
              </div>

              {/* Category */}
              <div>
                <label className="block text-xs font-semibold text-theme-text-secondary">Category *</label>
                <div className="mt-1 flex gap-2">
                  <select
                    value={itemForm.category}
                    onChange={(e) => setItemForm({ ...itemForm, category: e.target.value })}
                    className="w-full rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3 py-2 text-sm focus:border-theme-primary focus:ring-1 focus:ring-theme-primary focus:outline-none"
                  >
                    {COMMON_CATEGORIES.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                    <option value="Custom">+ Other Custom Category</option>
                  </select>
                </div>
                {itemForm.category === 'Custom' && (
                  <input
                    type="text"
                    required
                    placeholder="Enter custom category name..."
                    value={itemForm.customCategory}
                    onChange={(e) => setItemForm({ ...itemForm, customCategory: e.target.value })}
                    className="mt-2 w-full rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3.5 py-2 text-sm focus:border-theme-primary focus:ring-1 focus:ring-theme-primary focus:outline-none"
                  />
                )}
              </div>

              {/* Unit */}
              <div>
                <label className="block text-xs font-semibold text-theme-text-secondary">Unit of Measure *</label>
                <div className="mt-1 flex gap-2">
                  <select
                    value={itemForm.unit}
                    onChange={(e) => setItemForm({ ...itemForm, unit: e.target.value })}
                    className="w-full rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3 py-2 text-sm focus:border-theme-primary focus:ring-1 focus:ring-theme-primary focus:outline-none"
                  >
                    {COMMON_UNITS.map(u => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                    <option value="Custom">+ Custom Unit</option>
                  </select>
                </div>
                {itemForm.unit === 'Custom' && (
                  <input
                    type="text"
                    required
                    placeholder="e.g. Sachet, Tub, Wrapper..."
                    value={itemForm.customUnit}
                    onChange={(e) => setItemForm({ ...itemForm, customUnit: e.target.value })}
                    className="mt-2 w-full rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3.5 py-2 text-sm focus:border-theme-primary focus:ring-1 focus:ring-theme-primary focus:outline-none"
                  />
                )}
              </div>

              {/* Quantity & Minimum Stock */}
              <div className="grid grid-cols-2 gap-3">
                {!editingItem ? (
                  <div>
                    <label className="block text-xs font-semibold text-theme-text-secondary">Initial Quantity *</label>
                    <input
                      type="number"
                      min="0"
                      required
                      placeholder="e.g. 20"
                      value={itemForm.quantity}
                      onChange={(e) => setItemForm({ ...itemForm, quantity: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3.5 py-2 text-sm focus:border-theme-primary focus:ring-1 focus:ring-theme-primary focus:outline-none"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-theme-text-secondary">Current Stock</label>
                    <div className="mt-1 rounded-xl bg-theme-surface-muted px-3.5 py-2 text-sm font-bold text-theme-text-primary">
                      {editingItem.currentQuantity} {editingItem.unit}
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-theme-text-secondary">Minimum Stock *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    placeholder="e.g. 5"
                    value={itemForm.minimumStock}
                    onChange={(e) => setItemForm({ ...itemForm, minimumStock: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3.5 py-2 text-sm focus:border-theme-primary focus:ring-1 focus:ring-theme-primary focus:outline-none"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-semibold text-theme-text-secondary">Description (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. 300ml red aluminum can"
                  value={itemForm.description}
                  onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3.5 py-2 text-sm focus:border-theme-primary focus:ring-1 focus:ring-theme-primary focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-theme-divider">
                <button
                  type="button"
                  onClick={() => setShowItemModal(false)}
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
                  {editingItem ? 'Save Changes' : 'Create Consumable'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── MODAL: ADD STOCK (+30) ─── */}
      {showAddStockModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-theme-border bg-theme-surface p-6 shadow-xl animate-in fade-in zoom-in-95">
            <h3 className="font-display text-lg font-bold text-theme-success-text flex items-center gap-2">
              <PackagePlus size={20} className="text-theme-success-text" />
              Add Stock
            </h3>
            <p className="mt-1 text-xs text-theme-text-secondary">
              Restock <strong>{showAddStockModal.name}</strong>.<br />
              Current: <strong>{showAddStockModal.currentQuantity} {showAddStockModal.unit}s</strong>
            </p>

            <form onSubmit={handleAddStockSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-theme-text-secondary">
                  Quantity to Add ({showAddStockModal.unit}s) *
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  autoFocus
                  placeholder="e.g. 30"
                  value={addStockQty}
                  onChange={(e) => setAddStockQty(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3.5 py-2 text-base font-mono font-bold focus:border-theme-primary focus:outline-none"
                />
                {addStockQty && Number(addStockQty) > 0 && (
                  <p className="mt-1 text-[11px] text-theme-success-text font-medium">
                    New total: {showAddStockModal.currentQuantity} + {Number(addStockQty)} = <strong>{showAddStockModal.currentQuantity + Number(addStockQty)} {showAddStockModal.unit}s</strong>
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-theme-text-secondary">Notes / Reference (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Purchased 24-can carton"
                  value={addStockNotes}
                  onChange={(e) => setAddStockNotes(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3.5 py-2 text-xs focus:border-theme-primary focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-theme-divider">
                <button
                  type="button"
                  onClick={() => setShowAddStockModal(null)}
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

      {/* ─── MODAL: REMOVE STOCK (-5) ─── */}
      {showRemoveStockModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-theme-border bg-theme-surface p-6 shadow-xl animate-in fade-in zoom-in-95">
            <h3 className="font-display text-lg font-bold text-theme-danger-text flex items-center gap-2">
              <MinusCircle size={20} className="text-theme-danger-text" />
              Remove Stock
            </h3>
            <p className="mt-1 text-xs text-theme-text-secondary">
              Manual removal for <strong>{showRemoveStockModal.name}</strong>.<br />
              Current: <strong>{showRemoveStockModal.currentQuantity} {showRemoveStockModal.unit}s</strong>
            </p>

            <form onSubmit={handleRemoveStockSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-theme-text-secondary">
                  Quantity to Remove ({showRemoveStockModal.unit}s) *
                </label>
                <input
                  type="number"
                  min="1"
                  max={showRemoveStockModal.currentQuantity}
                  step="1"
                  required
                  autoFocus
                  placeholder="e.g. 5"
                  value={removeStockQty}
                  onChange={(e) => setRemoveStockQty(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3.5 py-2 text-base font-mono font-bold focus:border-theme-danger-border focus:outline-none"
                />
                {removeStockQty && Number(removeStockQty) > 0 && (
                  <p className="mt-1 text-[11px] text-theme-text-secondary font-medium">
                    Remaining: {showRemoveStockModal.currentQuantity} - {Number(removeStockQty)} = <strong>{Math.max(0, showRemoveStockModal.currentQuantity - Number(removeStockQty))} {showRemoveStockModal.unit}s</strong>
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-theme-text-secondary">Reason for Removal *</label>
                <select
                  value={removeStockReason}
                  onChange={(e) => setRemoveStockReason(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3 py-2 text-xs focus:border-theme-danger-border focus:outline-none"
                >
                  {REMOVAL_REASONS.map(r => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-theme-text-secondary">Notes (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Crushed during delivery"
                  value={removeStockNotes}
                  onChange={(e) => setRemoveStockNotes(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3.5 py-2 text-xs focus:border-theme-danger-border focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-theme-divider">
                <button
                  type="button"
                  onClick={() => setShowRemoveStockModal(null)}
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
                  Confirm Removal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── MODAL: ADD / EDIT MAPPING ─── */}
      {showMappingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-theme-border bg-theme-surface p-6 shadow-xl animate-in fade-in zoom-in-95">
            <h3 className="font-display text-lg font-bold text-theme-text-primary">
              {editingMapping ? 'Edit Menu Consumable Mapping' : 'Connect Menu Item to Consumable'}
            </h3>
            <p className="mt-1 text-xs text-theme-text-secondary">
              Specify which physical item is used when a customer orders this menu item.
            </p>

            <form onSubmit={handleSaveMapping} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-theme-text-secondary">Menu Item *</label>
                <select
                  required
                  disabled={Boolean(editingMapping)}
                  value={mappingForm.productId}
                  onChange={(e) => setMappingForm({ ...mappingForm, productId: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3 py-2 text-sm focus:border-theme-primary focus:ring-1 focus:ring-theme-primary focus:outline-none disabled:bg-theme-surface-muted"
                >
                  <option value="">-- Choose Menu Item --</option>
                  {products.map(p => (
                    <option key={p._id} value={p._id}>{p.name} ({formatMoney(p.price, tenant.currency)})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-theme-text-secondary">Consumable Inventory Item *</label>
                <select
                  required
                  disabled={Boolean(editingMapping)}
                  value={mappingForm.inventoryItemId}
                  onChange={(e) => setMappingForm({ ...mappingForm, inventoryItemId: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3 py-2 text-sm focus:border-theme-primary focus:ring-1 focus:ring-theme-primary focus:outline-none disabled:bg-theme-surface-muted"
                >
                  <option value="">-- Choose Consumable Item --</option>
                  {items.map(i => (
                    <option key={i._id} value={i._id}>
                      {i.name} ({i.currentQuantity} {i.unit}s in stock)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-theme-text-secondary">Quantity Used Per Order *</label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  placeholder="e.g. 1"
                  value={mappingForm.quantityRequired}
                  onChange={(e) => setMappingForm({ ...mappingForm, quantityRequired: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-theme-input-border bg-theme-input-bg text-theme-text-primary px-3.5 py-2 text-sm focus:border-theme-primary focus:ring-1 focus:ring-theme-primary focus:outline-none font-mono"
                />
                <p className="mt-1 text-[11px] text-theme-text-muted">
                  Example: 1 Coca-Cola Can per Coca-Cola order.
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-theme-divider">
                <button
                  type="button"
                  onClick={() => {
                    setShowMappingModal(false);
                    setEditingMapping(null);
                  }}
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
                  {editingMapping ? 'Update Mapping' : 'Save Mapping'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        isOpen={Boolean(itemToDelete)}
        title="Remove Consumable Item?"
        message={`Are you sure you want to remove "${itemToDelete?.name}" from physical inventory? Dishes linked to this item will no longer auto-deduct stock.`}
        confirmText="Remove Item"
        confirmVariant="danger"
        loading={deletingItem}
        onConfirm={handleConfirmDeleteItem}
        onClose={() => setItemToDelete(null)}
      />
    </div>
  );
}
