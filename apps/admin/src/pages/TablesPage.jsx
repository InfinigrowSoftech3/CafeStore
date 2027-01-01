import { useEffect, useState, useMemo } from 'react';
import {
  Download, Eye, Loader2, Plus, QrCode, RefreshCw, Trash2,
  Users, Layers, ArrowRightLeft, Sparkles, AlertCircle, Clock,
  CheckCircle2, DollarSign, Edit, Printer, X, Monitor, Grid,
  Maximize2, Move
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../services/api';
import { env } from '../config/env';
import { getAccessToken, subscribeOrderSocket } from '@cafe/shared';
import { useTenant } from '../context/TenantContext';
import { formatMoney } from '../utils/money';
import PageHeader from '../components/common/PageHeader';
import StatusPill from '../components/common/StatusPill';
import EmptyState from '../components/common/EmptyState';
import ConfirmDialog from '../components/common/ConfirmDialog';
import TableDetailsView from '../components/tables/TableDetailsView';
import { subscribeToLiveStream } from '../utils/liveStream';

const STATUS_CONFIG = {
  AVAILABLE: {
    label: 'Available',
    bg: 'bg-theme-success-bg text-theme-success-text border-theme-success-border',
    dot: 'bg-theme-success',
    color: 'var(--theme-success)',
  },
  OCCUPIED: {
    label: 'Occupied',
    bg: 'bg-theme-info-bg text-theme-info-text border-theme-info-border',
    dot: 'bg-theme-info',
    color: 'var(--theme-info)',
  },
  WAITING_PAYMENT: {
    label: 'Bill Waiting',
    bg: 'bg-theme-warning-bg text-theme-warning-text border-theme-warning-border',
    dot: 'bg-theme-warning',
    color: 'var(--theme-warning)',
  },
  RESERVED: {
    label: 'Reserved',
    bg: 'bg-theme-primary-subtle text-theme-primary-text border-theme-primary-border',
    dot: 'bg-theme-primary',
    color: 'var(--theme-primary)',
  },
  CLEANING: {
    label: 'Cleaning',
    bg: 'bg-theme-danger-bg text-theme-danger-text border-theme-danger-border',
    dot: 'bg-theme-danger',
    color: 'var(--theme-danger)',
  },
  DISABLED: {
    label: 'Disabled',
    bg: 'bg-theme-surface-muted text-theme-text-secondary border-theme-border',
    dot: 'bg-theme-text-muted',
    color: 'var(--theme-text-muted)',
  },
};

export default function TablesPage() {
  const navigate = useNavigate();
  const { tableId } = useParams();
  const tenant = useTenant();
  const currency = tenant.currency || tenant.settings?.currency || '₹';

  const [tables, setTables] = useState([]);
  const [floors, setFloors] = useState(['Ground Floor']);
  const [selectedFloor, setSelectedFloor] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [viewMode, setViewMode] = useState('canvas'); // 'canvas' | 'cards' | 'qr'
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Selected table for Table Details view
  const [activeDrawerTable, setActiveDrawerTable] = useState(null);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingTable, setEditingTable] = useState(null);
  const [transferModalData, setTransferModalData] = useState(null);
  const [activeQrModal, setActiveQrModal] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState({ isOpen: false, table: null });

  // Form Fields
  const [tableNumber, setTableNumber] = useState('');
  const [seats, setSeats] = useState(4);
  const [label, setLabel] = useState('');
  const [floor, setFloor] = useState('Ground Floor');
  const [shape, setShape] = useState('square');
  const [saving, setSaving] = useState(false);

  // Transfer Fields
  const [targetTableNumber, setTargetTableNumber] = useState('');
  const [transferring, setTransferring] = useState(false);

  // Canvas visual layout coordinates state
  const [tablePositions, setTablePositions] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('brewhaus_table_positions') || '{}');
    } catch {
      return {};
    }
  });

  const fetchFloorPlan = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const { data } = await api.get('/tables/floor-plan?limit=100');
      const nextTables = data.tables || [];
      setTables(nextTables);
      if (data.floors && data.floors.length > 0) {
        setFloors(data.floors);
      }
      // Keep active Table Details view synced with fresh backend values
      setActiveDrawerTable((prev) => {
        if (!prev) return prev;
        const fresh = nextTables.find((t) => t._id === prev._id);
        return fresh || prev;
      });
    } catch (error) {
      const msg = error.message || 'Failed to load floor plan';
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!tableId || tables.length === 0) return;
    const matched = tables.find(
      (t) => t._id === tableId || String(t.tableNumber) === String(tableId)
    );
    if (matched) {
      setActiveDrawerTable(matched);
    }
  }, [tableId, tables]);

  useEffect(() => {
    fetchFloorPlan();
    const unsubscribe = subscribeToLiveStream('/tables/events', {
      onEvent: () => {
        fetchFloorPlan();
      },
    });
    const socketCtrl = subscribeOrderSocket({
      baseUrl: env.apiUrl,
      getAccessToken,
      terminal: 'admin',
      onReady: () => fetchFloorPlan(),
      onTableUpdated: () => fetchFloorPlan(),
      onOrderNew: () => fetchFloorPlan(),
      onOrderUpdated: () => fetchFloorPlan(),
    });
    const interval = setInterval(fetchFloorPlan, 15000);
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
      socketCtrl?.close?.();
      clearInterval(interval);
    };
  }, []);

  const filteredTables = useMemo(() => {
    return tables.filter(t => {
      const floorMatch = selectedFloor === 'ALL' || (t.floor || 'Ground Floor') === selectedFloor;
      const statusMatch = selectedStatus === 'ALL' || t.effectiveStatus === selectedStatus;
      return floorMatch && statusMatch;
    });
  }, [tables, selectedFloor, selectedStatus]);

  const metrics = useMemo(() => {
    const total = tables.length;
    const occupied = tables.filter(t => t.effectiveStatus === 'OCCUPIED').length;
    const available = tables.filter(t => t.effectiveStatus === 'AVAILABLE').length;
    const waiting = tables.filter(t => t.effectiveStatus === 'WAITING_PAYMENT').length;
    const liveRevenue = tables.reduce((sum, t) => sum + (t.currentBillAmount || 0), 0);
    return { total, occupied, available, waiting, liveRevenue };
  }, [tables]);

  const handleSaveTable = async (e) => {
    e.preventDefault();
    if (!tableNumber) {
      toast.error('Table number is required');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        tableNumber: Number(tableNumber),
        seats: Number(seats),
        label: label.trim(),
        floor: floor.trim() || 'Ground Floor',
        shape,
      };

      if (editingTable) {
        const { data } = await api.put(`/tables/${editingTable._id}`, payload);
        toast.success(`Table ${tableNumber} updated`);
        if (data?.table) {
          setActiveDrawerTable((prev) =>
            prev && prev._id === editingTable._id ? { ...prev, ...data.table } : prev
          );
        }
      } else {
        await api.post('/tables', payload);
        toast.success(`Table ${tableNumber} created`);
      }

      setShowAddModal(false);
      setEditingTable(null);
      resetForm();
      fetchFloorPlan();
    } catch (error) {
      toast.error(error.message || 'Failed to save table');
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setTableNumber('');
    setSeats(4);
    setLabel('');
    setFloor('Ground Floor');
    setShape('square');
  };

  const handleEditClick = (table) => {
    setEditingTable(table);
    setTableNumber(String(table.tableNumber));
    setSeats(table.seats || 4);
    setLabel(table.label || '');
    setFloor(table.floor || 'Ground Floor');
    setShape(table.shape || 'square');
    setShowAddModal(true);
  };

  const handleClearTab = async (tableId, action) => {
    try {
      const { data } = await api.post(`/tables/${tableId}/clear-tab`, { action });
      toast.success(data.message || `Table tab ${action === 'cancel' ? 'cancelled' : 'settled'}`);
      await fetchFloorPlan();
      if (activeDrawerTable && activeDrawerTable._id === tableId) {
        setActiveDrawerTable((prev) => prev ? { ...prev, effectiveStatus: 'AVAILABLE', status: 'AVAILABLE', currentBillAmount: 0, activeOrdersCount: 0 } : null);
      }
    } catch (error) {
      toast.error(error.response?.data?.error || error.message || `Failed to ${action} table tab`);
    }
  };

  const handleReconcileTables = async () => {
    try {
      const { data } = await api.post('/tables/reconcile');
      toast.success(data.message || 'Tables synchronized');
      fetchFloorPlan();
    } catch (error) {
      toast.error(error.response?.data?.error || error.message || 'Failed to reconcile tables');
    }
  };

  const handleStatusChange = async (tableId, newStatus) => {
    try {
      await api.patch(`/tables/${tableId}/status`, { status: newStatus });
      toast.success(`Table marked as ${STATUS_CONFIG[newStatus]?.label || newStatus}`);
      fetchFloorPlan();
      if (activeDrawerTable && activeDrawerTable._id === tableId) {
        setActiveDrawerTable((prev) => prev ? { ...prev, effectiveStatus: newStatus, status: newStatus } : null);
      }
    } catch (error) {
      const errCode = error.response?.data?.code || error.code;
      if (errCode === 'UNPAID_ORDERS_EXIST') {
        toast.error('Table has open orders. Please use "Settle & Free" or "Cancel & Free" in tab summary.');
      } else {
        toast.error(error.response?.data?.error || error.message || 'Failed to change status');
      }
    }
  };

  const handleMarkAvailable = async (tableId, e) => {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    try {
      const { data } = await api.post(`/tables/${tableId}/mark-available`);
      toast.success(data.message || 'Table is clean and available');
      fetchFloorPlan();
      if (activeDrawerTable && activeDrawerTable._id === tableId) {
        setActiveDrawerTable((prev) => prev ? { ...prev, effectiveStatus: 'AVAILABLE', status: 'AVAILABLE', currentBillAmount: 0, activeOrdersCount: 0 } : null);
      }
    } catch (error) {
      toast.error(error.response?.data?.error || error.message || 'Failed to mark table available');
    }
  };

  const handleTransfer = async () => {
    if (!transferModalData?.tableNumber || !targetTableNumber) {
      toast.error('Select a target table');
      return;
    }

    setTransferring(true);
    try {
      const { data } = await api.post('/tables/transfer', {
        fromTableNumber: transferModalData.tableNumber,
        toTableNumber: Number(targetTableNumber),
      });
      toast.success(data.message || 'Table transferred successfully');
      setTransferModalData(null);
      setTargetTableNumber('');
      fetchFloorPlan();
    } catch (error) {
      toast.error(error.message || 'Transfer failed');
    } finally {
      setTransferring(false);
    }
  };

  const executeDelete = async () => {
    if (!deleteConfirm.table) return;
    try {
      await api.delete(`/tables/${deleteConfirm.table._id}`);
      toast.success(`Table ${deleteConfirm.table.tableNumber} removed`);
      setDeleteConfirm({ isOpen: false, table: null });
      if (activeDrawerTable?._id === deleteConfirm.table._id) {
        setActiveDrawerTable(null);
      }
      fetchFloorPlan();
    } catch (error) {
      toast.error(error.message || 'Delete failed');
    }
  };

  const handleRegenerateQr = async (table) => {
    try {
      const res = await api.post(`/tables/${table._id}/regenerate-qr`);
      toast.success(`QR regenerated for Table ${table.tableNumber}`);
      if (res.data?.table) {
        setActiveDrawerTable((prev) =>
          prev && prev._id === table._id ? { ...prev, ...res.data.table } : prev
        );
      }
      await fetchFloorPlan();
    } catch (error) {
      toast.error(error.message || 'QR generation failed');
    }
  };

  const handleOpenPosForTable = (table) => {
    const token = getAccessToken();
    const ssoQuery = token ? `&sso=${encodeURIComponent(token)}` : '';
    window.open(`${env.posUrl}?table=${table.tableNumber}${ssoQuery}`, '_blank');
  };

  const handleCloseTableDetails = () => {
    setActiveDrawerTable(null);
    if (tableId) {
      navigate('/tables');
    }
  };

  const downloadQr = (table) => {
    const link = document.createElement('a');
    link.href = table.qrCode;
    link.download = `table-${String(table.tableNumber).padStart(2, '0')}-qr.png`;
    link.click();
  };

  const printAllQrCodes = () => {
    window.print();
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Page Header */}
      <PageHeader
        title="Tables & Floor Management"
        subtitle="Live floor layout, occupancy tracking, and QR table ordering standees."
        breadcrumbs={[
          { label: 'Operations', to: '/dashboard' },
          { label: 'Tables & Floor' }
        ]}
        actions={
          <>
            <button
              type="button"
              onClick={printAllQrCodes}
              className="inline-flex items-center gap-1.5 rounded-xl border border-theme-border bg-theme-surface px-3.5 py-2 text-xs font-semibold text-theme-text-primary hover:bg-theme-surface-elevated shadow-xs transition"
            >
              <Printer size={14} className="text-theme-text-secondary" />
              <span>Print All Standees</span>
            </button>

            <button
              type="button"
              onClick={() => {
                resetForm();
                setEditingTable(null);
                setShowAddModal(true);
              }}
              className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold shadow-xs"
            >
              <Plus size={15} />
              <span>Add Table</span>
            </button>

            <button
              type="button"
              onClick={handleReconcileTables}
              className="inline-flex items-center gap-1.5 rounded-xl border border-theme-border bg-theme-surface px-3.5 py-2 text-xs font-semibold text-theme-text-primary hover:bg-theme-surface-elevated shadow-xs transition"
              title="Auto-heal and sync stuck tables"
            >
              <Sparkles size={14} className="text-theme-warning" />
              <span>Sync & Reconcile</span>
            </button>

            <button
              type="button"
              onClick={fetchFloorPlan}
              className="inline-flex items-center justify-center rounded-xl border border-theme-border bg-theme-surface p-2 text-theme-text-secondary hover:bg-theme-surface-elevated shadow-xs transition"
              title="Refresh floor status"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            </button>
          </>
        }
      />

      {/* Floor Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <div className="rounded-2xl border border-theme-border bg-theme-surface p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-theme-text-muted">
            <span>Total Tables</span>
            <Layers size={15} className="text-theme-text-muted" />
          </div>
          <div className="mt-2 text-2xl font-bold font-display text-theme-text-primary">
            {metrics.total}
          </div>
          <p className="mt-0.5 text-[11px] text-theme-text-muted">
            {floors.length} floor section{floors.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="rounded-2xl border border-theme-success-border bg-theme-success-bg p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-theme-success-text">
            <span>Available</span>
            <span className="h-2 w-2 rounded-full bg-theme-success" />
          </div>
          <div className="mt-2 text-2xl font-bold font-display text-theme-success-text">
            {metrics.available}
          </div>
          <p className="mt-0.5 text-[11px] text-theme-success-text opacity-85">
            Ready for guests
          </p>
        </div>

        <div className="rounded-2xl border border-theme-info-border bg-theme-info-bg p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-theme-info-text">
            <span>Occupied</span>
            <span className="h-2 w-2 rounded-full bg-theme-info animate-pulse" />
          </div>
          <div className="mt-2 text-2xl font-bold font-display text-theme-info-text">
            {metrics.occupied}
          </div>
          <p className="mt-0.5 text-[11px] text-theme-info-text opacity-85">
            Dining in session
          </p>
        </div>

        <div className="rounded-2xl border border-theme-warning-border bg-theme-warning-bg p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-theme-warning-text">
            <span>Bill Waiting</span>
            <span className="h-2 w-2 rounded-full bg-theme-warning" />
          </div>
          <div className="mt-2 text-2xl font-bold font-display text-theme-warning-text">
            {metrics.waiting}
          </div>
          <p className="mt-0.5 text-[11px] text-theme-warning-text opacity-85">
            Checkout requested
          </p>
        </div>

        <div className="rounded-2xl border border-theme-border bg-theme-surface-elevated p-4 shadow-xs col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-theme-text-secondary">
            <span>Active Bill Value</span>
            <DollarSign size={15} className="text-theme-primary" />
          </div>
          <div className="mt-2 text-2xl font-bold font-display text-theme-text-primary tabular-nums">
            {formatMoney(metrics.liveRevenue, currency)}
          </div>
          <p className="mt-0.5 text-[11px] text-theme-text-secondary">
            Open table tabs
          </p>
        </div>
      </div>

      {/* Control Bar: Floor Filters, View Toggle, Status Chips */}
      <div className="rounded-2xl border border-theme-border bg-theme-surface p-3.5 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Floor Selection */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar touch-scroll pb-1 sm:pb-0">
            <span className="text-[11px] font-bold text-theme-text-muted uppercase tracking-wider mr-1">Floor:</span>
            <button
              type="button"
              onClick={() => setSelectedFloor('ALL')}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                selectedFloor === 'ALL'
                  ? 'bg-theme-primary text-theme-primary-foreground shadow-xs'
                  : 'bg-theme-surface-muted text-theme-text-secondary hover:bg-theme-surface-elevated hover:text-theme-text-primary'
              }`}
            >
              All Floors ({tables.length})
            </button>
            {floors.map(fl => {
              const count = tables.filter(t => (t.floor || 'Ground Floor') === fl).length;
              return (
                <button
                  key={fl}
                  type="button"
                  onClick={() => setSelectedFloor(fl)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                    selectedFloor === fl
                      ? 'bg-theme-primary text-theme-primary-foreground shadow-xs'
                      : 'bg-theme-surface-muted text-theme-text-secondary hover:bg-theme-surface-elevated hover:text-theme-text-primary'
                  }`}
                >
                  {fl} ({count})
                </button>
              );
            })}
          </div>

          {/* View Mode Switcher */}
          <div className="flex items-center w-full sm:w-auto overflow-x-auto no-scrollbar touch-scroll rounded-xl border border-theme-border bg-theme-surface-elevated p-1">
            <button
              type="button"
              onClick={() => setViewMode('canvas')}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition flex-1 sm:flex-initial justify-center flex items-center gap-1.5 ${
                viewMode === 'canvas'
                  ? 'bg-theme-surface text-theme-primary-text font-bold shadow-xs'
                  : 'text-theme-text-secondary hover:text-theme-text-primary'
              }`}
            >
              <Move size={13} /> Floor Canvas
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition flex-1 sm:flex-initial justify-center flex items-center gap-1.5 ${
                viewMode === 'cards'
                  ? 'bg-theme-surface text-theme-primary-text font-bold shadow-xs'
                  : 'text-theme-text-secondary hover:text-theme-text-primary'
              }`}
            >
              <Grid size={13} /> Cards
            </button>
            <button
              type="button"
              onClick={() => setViewMode('qr')}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition flex-1 sm:flex-initial justify-center flex items-center gap-1.5 ${
                viewMode === 'qr'
                  ? 'bg-theme-surface text-theme-primary-text font-bold shadow-xs'
                  : 'text-theme-text-secondary hover:text-theme-text-primary'
              }`}
            >
              <QrCode size={13} /> QR Standees
            </button>
          </div>
        </div>

        {/* Status Filters */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar touch-scroll pt-2 border-t border-theme-divider">
          <span className="text-[11px] font-bold text-theme-text-muted uppercase tracking-wider mr-1">Status:</span>
          {['ALL', 'AVAILABLE', 'OCCUPIED', 'WAITING_PAYMENT', 'RESERVED', 'CLEANING', 'DISABLED'].map(st => {
            const isAll = st === 'ALL';
            const count = isAll ? tables.length : tables.filter(t => t.effectiveStatus === st).length;
            const config = STATUS_CONFIG[st] || {};
            return (
              <button
                key={st}
                type="button"
                onClick={() => setSelectedStatus(st)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition flex items-center gap-1.5 whitespace-nowrap ${
                  selectedStatus === st
                    ? 'bg-theme-primary text-theme-primary-foreground shadow-xs'
                    : 'bg-theme-surface-muted text-theme-text-secondary hover:bg-theme-surface-elevated hover:text-theme-text-primary'
                }`}
              >
                {!isAll && <span className={`h-1.5 w-1.5 rounded-full ${config.dot || 'bg-theme-text-muted'}`} />}
                <span>{isAll ? 'All Status' : config.label || st}</span>
                <span className="text-[10px] opacity-75">({count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main View Area */}
      {loading && tables.length === 0 ? (
        <div className="flex min-h-[300px] items-center justify-center text-theme-text-muted">
          <Loader2 className="animate-spin text-theme-primary" size={32} />
        </div>
      ) : filteredTables.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="No tables found"
          description="No tables match your selected floor or status filter."
          actionLabel="Add a new table"
          onAction={() => { resetForm(); setShowAddModal(true); }}
        />
      ) : viewMode === 'canvas' ? (
        /* INTERACTIVE 2D FLOOR CANVAS VIEW */
        <div className="rounded-3xl border border-theme-border bg-theme-surface-muted p-6 shadow-inner relative min-h-[500px]">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-theme-success animate-ping" />
              <span className="text-xs font-bold text-theme-text-primary uppercase tracking-wider">
                Live Floor Plan: {selectedFloor === 'ALL' ? 'Main Dining Room' : selectedFloor}
              </span>
            </div>
            <p className="text-[11px] text-theme-text-secondary">
              Click any table to open current order, billing, or QR actions.
            </p>
          </div>

          {/* Spatial Grid representation of the café floor */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5 p-4 rounded-2xl bg-theme-surface/70 border border-theme-border backdrop-blur-xs">
            {filteredTables.map((table) => {
              const statusCfg = STATUS_CONFIG[table.effectiveStatus] || STATUS_CONFIG.AVAILABLE;
              const isOccupied = table.effectiveStatus === 'OCCUPIED' || table.effectiveStatus === 'WAITING_PAYMENT';
              const isRound = table.shape === 'round';
              const isRect = table.shape === 'rectangle';

              return (
                <div
                  key={table._id}
                  onClick={() => setActiveDrawerTable(table)}
                  className={`group relative flex flex-col items-center justify-center p-4 cursor-pointer transition-all duration-200 hover:scale-105 select-none ${
                    isRound
                      ? 'rounded-full aspect-square'
                      : isRect
                      ? 'rounded-2xl aspect-[4/3]'
                      : 'rounded-2xl aspect-square'
                  } bg-theme-surface border-2 shadow-sm hover:shadow-lg ${
                    table.effectiveStatus === 'OCCUPIED'
                      ? 'border-theme-info-border ring-4 ring-[var(--theme-info-bg)]'
                      : table.effectiveStatus === 'WAITING_PAYMENT'
                      ? 'border-theme-warning-border ring-4 ring-[var(--theme-warning-bg)]'
                      : table.effectiveStatus === 'CLEANING'
                      ? 'border-theme-danger-border bg-theme-danger-bg'
                      : table.effectiveStatus === 'RESERVED'
                      ? 'border-theme-primary-border ring-2 ring-theme-primary/15'
                      : 'border-theme-success-border hover:border-theme-primary'
                  }`}
                >
                  {/* Chairs Indicator Around Table */}
                  <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 flex gap-1">
                    {Array.from({ length: Math.min(table.seats, 4) }).map((_, i) => (
                      <span key={i} className="h-1 w-3 rounded-full bg-theme-border-strong" />
                    ))}
                  </div>

                  {/* Status dot */}
                  <span className={`absolute top-2.5 right-2.5 h-2 w-2 rounded-full ${statusCfg.dot}`} />

                  {/* Table Number */}
                  <span className="font-display text-xl font-bold text-theme-text-primary">
                    T{table.tableNumber}
                  </span>

                  {/* Seat count & Status */}
                  <span className="text-[10px] font-semibold text-theme-text-secondary mt-0.5">
                    {table.seats} seats
                  </span>

                  {/* Live order amount badge */}
                  {isOccupied && table.currentBillAmount > 0 && (
                    <span className="mt-1 rounded-md bg-theme-info-bg px-1.5 py-0.5 text-[10px] font-bold text-theme-info-text border border-theme-info-border">
                      {formatMoney(table.currentBillAmount, currency)}
                    </span>
                  )}

                  {table.effectiveStatus === 'CLEANING' && (
                    <button
                      type="button"
                      onClick={(e) => handleMarkAvailable(table._id, e)}
                      title="Click to mark clean and available"
                      className="mt-1 inline-flex items-center gap-1 rounded-md bg-theme-success hover:opacity-90 text-white px-2 py-0.5 text-[9px] font-bold shadow-xs transition z-10"
                    >
                      <CheckCircle2 size={10} /> Mark Clean
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : viewMode === 'cards' ? (
        /* TABLE CARDS GRID VIEW */
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4">
          {filteredTables.map((table) => {
            const statusCfg = STATUS_CONFIG[table.effectiveStatus] || STATUS_CONFIG.AVAILABLE;
            const isOccupied = table.effectiveStatus === 'OCCUPIED' || table.effectiveStatus === 'WAITING_PAYMENT';
            const shapeClass = table.shape === 'round' ? 'rounded-full' : 'rounded-2xl';

            return (
              <div
                key={table._id}
                className={`flex flex-col justify-between rounded-3xl border bg-theme-surface p-5 shadow-xs hover:shadow-md transition duration-200 ${
                  isOccupied
                    ? 'border-theme-info-border ring-2 ring-[var(--theme-info-bg)]'
                    : table.effectiveStatus === 'CLEANING'
                    ? 'border-theme-danger-border bg-theme-danger-bg'
                    : 'border-theme-border'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className={`flex h-11 w-11 items-center justify-center font-display text-lg font-bold shadow-xs ${shapeClass} ${
                        table.effectiveStatus === 'OCCUPIED'
                          ? 'bg-theme-info text-white'
                          : table.effectiveStatus === 'WAITING_PAYMENT'
                          ? 'bg-theme-warning text-white'
                          : table.effectiveStatus === 'CLEANING'
                          ? 'bg-theme-danger text-white'
                          : table.effectiveStatus === 'RESERVED'
                          ? 'bg-theme-primary text-theme-primary-foreground'
                          : table.effectiveStatus === 'DISABLED'
                          ? 'bg-theme-surface-muted text-theme-text-muted border border-theme-border'
                          : 'bg-theme-success text-white'
                      }`}>
                        {table.tableNumber}
                      </div>
                      <div>
                        <div className="font-display font-bold text-theme-text-primary text-sm">
                          Table {String(table.tableNumber).padStart(2, '0')}
                        </div>
                        <div className="text-[11px] text-theme-text-muted flex items-center gap-1">
                          <Users size={11} /> {table.seats} seats · {table.floor || 'Ground'}
                        </div>
                      </div>
                    </div>

                    <div className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border flex items-center gap-1 ${statusCfg.bg}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${statusCfg.dot}`} />
                      <span>{statusCfg.label}</span>
                    </div>
                  </div>

                  {isOccupied && (
                    <div className="mt-3.5 bg-theme-info-bg border border-theme-info-border rounded-2xl p-2.5 space-y-1">
                      <div className="flex items-center justify-between text-xs font-bold text-theme-info-text">
                        <span>Current Bill:</span>
                        <span className="text-sm font-display text-theme-info-text">{formatMoney(table.currentBillAmount, currency)}</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-theme-info-text opacity-90">
                        <span>{table.activeOrdersCount || 0} order(s)</span>
                        {table.occupiedSince && (
                          <span className="flex items-center gap-0.5 text-theme-text-secondary">
                            <Clock size={11} />
                            {Math.max(1, Math.round((Date.now() - new Date(table.occupiedSince).getTime()) / 60000))}m ago
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {table.label && (
                    <p className="mt-2 text-xs text-theme-text-secondary italic truncate">
                      "{table.label}"
                    </p>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-theme-divider space-y-2">
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const token = getAccessToken();
                        const ssoQuery = token ? `&sso=${encodeURIComponent(token)}` : '';
                        window.open(`${env.posUrl}?table=${table.tableNumber}${ssoQuery}`, '_blank');
                      }}
                      className="px-2.5 py-1.5 bg-theme-primary hover:bg-theme-primary-hover text-theme-primary-foreground rounded-xl text-xs font-semibold flex items-center justify-center gap-1 transition"
                    >
                      <Monitor size={12} /> Fast POS
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveDrawerTable(table)}
                      className="px-2.5 py-1.5 bg-theme-surface-muted hover:bg-theme-surface-elevated text-theme-text-primary rounded-xl text-xs font-semibold flex items-center justify-center gap-1 transition border border-theme-border"
                    >
                      <Eye size={12} /> Details
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-1 text-[11px] pt-1">
                    {table.effectiveStatus === 'AVAILABLE' && (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(table._id, 'RESERVED')}
                        className="text-theme-primary-text hover:text-theme-primary font-semibold"
                      >
                        Reserve
                      </button>
                    )}
                    {table.effectiveStatus === 'RESERVED' && (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(table._id, 'AVAILABLE')}
                        className="text-theme-success-text hover:opacity-80 font-semibold"
                      >
                        Release
                      </button>
                    )}
                    {table.effectiveStatus === 'CLEANING' && (
                      <button
                        type="button"
                        onClick={(e) => handleMarkAvailable(table._id, e)}
                        className="text-theme-success-text hover:opacity-90 font-bold flex items-center gap-0.5 bg-theme-success-bg border border-theme-success-border px-2 py-0.5 rounded-md"
                      >
                        <CheckCircle2 size={11} /> Mark Clean
                      </button>
                    )}
                    {table.effectiveStatus === 'OCCUPIED' && (
                      <button
                        type="button"
                        onClick={() => setTransferModalData(table)}
                        className="text-theme-info-text hover:opacity-80 font-medium flex items-center gap-0.5"
                      >
                        <ArrowRightLeft size={11} /> Transfer
                      </button>
                    )}

                    <div className="flex items-center gap-1 ml-auto">
                      <button
                        type="button"
                        onClick={() => handleEditClick(table)}
                        className="text-theme-text-muted hover:text-theme-text-primary p-1"
                        title="Edit Table"
                      >
                        <Edit size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteConfirm({ isOpen: true, table })}
                        className="text-theme-text-muted hover:text-theme-danger p-1"
                        title="Delete Table"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* QR DIRECTORY VIEW */
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {filteredTables.map((table) => (
            <div key={table._id} className="overflow-hidden rounded-3xl border border-theme-border bg-theme-surface shadow-xs p-4 flex flex-col items-center text-center">
              <div className="rounded-2xl border border-theme-border bg-white p-3 mb-3">
                {table.qrCode ? (
                  <img
                    src={table.qrCode}
                    alt={`Table ${table.tableNumber} QR`}
                    className="h-36 w-36 object-contain"
                  />
                ) : (
                  <QrCode size={64} className="text-theme-text-muted" />
                )}
              </div>

              <h3 className="font-display text-lg font-bold text-theme-text-primary">
                Table {String(table.tableNumber).padStart(2, '0')}
              </h3>
              <p className="text-xs text-theme-text-secondary mt-0.5">
                {table.seats} seats · {table.floor || 'Ground'} {table.label ? `· ${table.label}` : ''}
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2 w-full">
                <button
                  type="button"
                  onClick={() => downloadQr(table)}
                  className="rounded-xl border border-theme-border px-3 py-2 text-xs font-semibold text-theme-text-primary hover:bg-theme-surface-elevated transition flex items-center justify-center gap-1"
                >
                  <Download size={13} /> PNG
                </button>
                <button
                  type="button"
                  onClick={() => handleRegenerateQr(table)}
                  className="rounded-xl border border-theme-border px-3 py-2 text-xs font-semibold text-theme-text-primary hover:bg-theme-surface-elevated transition flex items-center justify-center gap-1"
                >
                  <RefreshCw size={13} /> New QR
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TABLE DETAILS DASHBOARD */}
      <TableDetailsView
        isOpen={Boolean(activeDrawerTable || tableId)}
        table={activeDrawerTable}
        currency={currency}
        tenantName={tenant.name}
        loading={loading}
        error={loadError}
        onClose={handleCloseTableDetails}
        onNavigateNotifications={() => {
          handleCloseTableDetails();
          navigate('/orders');
        }}
        onNavigateProfile={() => {
          handleCloseTableDetails();
          navigate('/profile');
        }}
        onStatusChange={handleStatusChange}
        onMarkAvailable={handleMarkAvailable}
        onClearTab={handleClearTab}
        onDownloadQr={downloadQr}
        onRegenerateQr={handleRegenerateQr}
        onOpenPos={handleOpenPosForTable}
        onEditTable={handleEditClick}
        onRetry={fetchFloorPlan}
      />

      {/* ADD / EDIT TABLE MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <section role="dialog" aria-modal="true" data-table-modal="true" className="w-full max-w-md rounded-3xl border border-theme-border bg-theme-surface p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-theme-text-primary">
                {editingTable ? `Edit Table ${editingTable.tableNumber}` : 'Add New Table'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 rounded-xl text-theme-text-muted hover:bg-theme-surface-muted"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveTable} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-theme-text-primary mb-1">
                    Table Number *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={tableNumber}
                    onChange={(e) => setTableNumber(e.target.value)}
                    placeholder="1, 2, 14..."
                    className="w-full rounded-xl border border-theme-input-border bg-theme-input-bg px-3 py-2 text-sm text-theme-text-primary focus:border-theme-primary focus:ring-1 focus:ring-theme-primary focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-theme-text-primary mb-1">
                    Seats
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="30"
                    value={seats}
                    onChange={(e) => setSeats(Number(e.target.value))}
                    className="w-full rounded-xl border border-theme-input-border bg-theme-input-bg px-3 py-2 text-sm text-theme-text-primary focus:border-theme-primary focus:ring-1 focus:ring-theme-primary focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-theme-text-primary mb-1">
                  Floor / Zone
                </label>
                <input
                  type="text"
                  value={floor}
                  onChange={(e) => setFloor(e.target.value)}
                  placeholder="Ground Floor, Rooftop, Patio..."
                  className="w-full rounded-xl border border-theme-input-border bg-theme-input-bg px-3 py-2 text-sm text-theme-text-primary focus:border-theme-primary focus:ring-1 focus:ring-theme-primary focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-theme-text-primary mb-1">
                  Table Shape
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {['square', 'round', 'rectangle'].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setShape(s)}
                      className={`rounded-xl border py-2 text-xs font-semibold capitalize transition ${
                        shape === s
                          ? 'border-theme-primary bg-theme-primary-subtle text-theme-primary-text'
                          : 'border-theme-border bg-theme-surface text-theme-text-secondary hover:bg-theme-surface-elevated'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-theme-text-primary mb-1">
                  Label / Note (Optional)
                </label>
                <input
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Window corner, Booth A..."
                  className="w-full rounded-xl border border-theme-input-border bg-theme-input-bg px-3 py-2 text-sm text-theme-text-primary focus:border-theme-primary focus:ring-1 focus:ring-theme-primary focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-theme-divider">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-xl border border-theme-border px-4 py-2 text-xs font-semibold text-theme-text-secondary hover:bg-theme-surface-elevated transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="btn-primary rounded-xl px-4 py-2 text-xs font-semibold shadow-xs"
                >
                  {saving ? 'Saving...' : editingTable ? 'Save Table' : 'Create Table'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* TRANSFER TABLE MODAL */}
      {transferModalData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <section role="dialog" aria-modal="true" className="w-full max-w-sm rounded-3xl border border-theme-border bg-theme-surface p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-theme-text-primary">
                Transfer Table {transferModalData.tableNumber}
              </h3>
              <button
                type="button"
                onClick={() => setTransferModalData(null)}
                className="p-1 rounded-xl text-theme-text-muted hover:bg-theme-surface-muted"
              >
                <X size={18} />
              </button>
            </div>
            <p className="text-xs text-theme-text-secondary">
              Move all active orders and guest tab from Table {transferModalData.tableNumber} to another available table.
            </p>

            <div>
              <label className="block text-xs font-semibold text-theme-text-primary mb-1">
                Destination Table
              </label>
              <select
                value={targetTableNumber}
                onChange={(e) => setTargetTableNumber(e.target.value)}
                className="w-full rounded-xl border border-theme-input-border bg-theme-input-bg px-3 py-2 text-sm text-theme-text-primary focus:border-theme-primary focus:ring-1 focus:ring-theme-primary focus:outline-none"
              >
                <option value="">Select available table...</option>
                {tables
                  .filter((t) => t.tableNumber !== transferModalData.tableNumber && t.effectiveStatus === 'AVAILABLE')
                  .map((t) => (
                    <option key={t._id} value={t.tableNumber}>
                      Table {t.tableNumber} ({t.seats} seats · {t.floor || 'Ground'})
                    </option>
                  ))}
              </select>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-theme-divider">
              <button
                type="button"
                onClick={() => setTransferModalData(null)}
                className="rounded-xl border border-theme-border px-4 py-2 text-xs font-semibold text-theme-text-secondary hover:bg-theme-surface-elevated transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleTransfer}
                disabled={transferring || !targetTableNumber}
                className="btn-primary rounded-xl px-4 py-2 text-xs font-semibold shadow-xs disabled:opacity-50"
              >
                {transferring ? 'Transferring...' : 'Confirm Transfer'}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Universal Confirm Dialog for Delete */}
      <ConfirmDialog
        isOpen={deleteConfirm.isOpen}
        title={`Delete Table ${deleteConfirm.table?.tableNumber}?`}
        message="This will permanently remove the table and its QR code. Any past historical orders will remain intact."
        confirmText="Delete Table"
        confirmVariant="danger"
        onConfirm={executeDelete}
        onClose={() => setDeleteConfirm({ isOpen: false, table: null })}
      />
    </div>
  );
}
