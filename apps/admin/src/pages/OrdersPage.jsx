import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BellRing,
  ChevronDown,
  Clock,
  ExternalLink,
  Kanban,
  List,
  Loader2,
  Printer,
  RefreshCw,
  Search,
  Volume2,
  VolumeX,
  X,
  CreditCard,
  Banknote,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../services/api';
import { env } from '../config/env';
import { getAccessToken, subscribeOrderSocket } from '@cafe/shared';
import { useTenant } from '../context/TenantContext';
import { formatMoney } from '../utils/money';
import { subscribeToLiveStream } from '../utils/liveStream';
import { useAuth } from '../context/AuthContext';
import { effectiveRole } from '../utils/roles';
import PageHeader from '../components/common/PageHeader';
import StatusPill from '../components/common/StatusPill';
import EmptyState from '../components/common/EmptyState';
import ConfirmDialog from '../components/common/ConfirmDialog';
import SearchInput from '../components/common/SearchInput';

const STATUSES = ['pending', 'confirmed', 'preparing', 'ready', 'completed', 'cancelled'];
const DATE_FILTERS = [
  { value: 'today', label: 'Today' },
  { value: 'previous', label: 'Previous' },
  { value: 'all', label: 'All Orders' },
];
const NEXT_STATUS = {
  pending: 'preparing',
  confirmed: 'preparing',
  preparing: 'ready',
  ready: 'completed'
};
const STATUS_LABELS = {
  pending: 'Received',
  confirmed: 'Confirmed',
  preparing: 'Preparing',
  ready: 'Ready to Serve',
  completed: 'Served',
  cancelled: 'Cancelled'
};

export default function OrdersPage() {
  const tenant = useTenant();
  const currency = tenant.currency || tenant.settings?.currency || '₹';
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [dateFilter, setDateFilter] = useState('today');
  const [page, setPage] = useState(1);
  const [totalOrders, setTotalOrders] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [expanded, setExpanded] = useState(null);
  const [updating, setUpdating] = useState({});
  const [layoutMode, setLayoutMode] = useState('list'); // 'list' | 'board'
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [serviceRequests, setServiceRequests] = useState([]);
  const [editingOrder, setEditingOrder] = useState(null);
  const [editItems, setEditItems] = useState([]);

  // Confirm dialog state for refunds & cancellations
  const [confirmDialog, setConfirmDialog] = useState({
    isOpen: false,
    title: '',
    message: '',
    confirmText: 'Confirm',
    confirmVariant: 'danger',
    action: null
  });

  const { user } = useAuth();
  const canEditOrRefund = ['owner', 'manager'].includes(effectiveRole(user?.role));
  const audioContext = useRef(null);
  // Guards against duplicate /session/requests fetches (e.g. mount + immediate
  // live-stream reconnect both triggering loadServiceRequests).
  const lastServiceRequestsFetchAt = useRef(0);
  const SERVICE_REQUESTS_REFETCH_MS = 3000;

  const playNewOrderAlert = () => {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      audioContext.current ||= new AudioContextClass();
      if (audioContext.current.state === 'suspended') audioContext.current.resume();
      const oscillator = audioContext.current.createOscillator();
      const gain = audioContext.current.createGain();
      oscillator.frequency.value = 880;
      gain.gain.setValueAtTime(0.18, audioContext.current.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioContext.current.currentTime + 0.5);
      oscillator.connect(gain);
      gain.connect(audioContext.current.destination);
      oscillator.start();
      oscillator.stop(audioContext.current.currentTime + 0.5);
    } catch {
      // Audio policy restricted
    }
  };

  const mergeOrder = (incoming) => setOrders((current) => {
    const exists = current.some((order) => String(order._id) === String(incoming._id));
    return exists
      ? current.map((order) => String(order._id) === String(incoming._id) ? { ...order, ...incoming } : order)
      : [incoming, ...current];
  });

  const loadServiceRequests = async () => {
    const now = Date.now();
    if (now - lastServiceRequestsFetchAt.current < SERVICE_REQUESTS_REFETCH_MS) return;
    lastServiceRequestsFetchAt.current = now;
    try {
      const { data } = await api.get('/session/requests');
      setServiceRequests(data.requests || []);
    } catch (error) {
      toast.error(error.message || 'Unable to load table requests');
    }
  };

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (status) params.set('status', status);
      params.set('date', dateFilter);
      params.set('page', String(page));
      params.set('limit', '100');
      const { data } = await api.get(`/orders?${params.toString()}`);
      setOrders(data.orders || []);
      setTotalOrders(data.pagination?.total || 0);
      setTotalPages(data.pagination?.pages || 1);
    } catch (error) {
      toast.error(error.message || 'Failed to load orders');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [status, dateFilter, page]);

  useEffect(() => {
    setPage(1);
  }, [status, dateFilter]);

  useEffect(() => {
    loadServiceRequests();
    const unsubSse = subscribeToLiveStream('/orders/events/admin', {
      onEvent: (type, payload) => {
        if (type === 'connected') {
          fetchOrders();
          loadServiceRequests();
        } else if ((type === 'new-order' || type === 'order-update') && payload.order) {
          if (payload.order.paymentMethod === 'razorpay' && !['paid', 'refunded'].includes(payload.order.paymentStatus)) {
            return;
          }
          mergeOrder(payload.order);
          if (type === 'new-order') {
            toast.success(`New order ${payload.order.orderNumber} · Table ${payload.order.tableNumber}`);
            if (audioEnabled) playNewOrderAlert();
          }
        } else if (type === 'service-request' && payload.request) {
          setServiceRequests((current) => current.some((req) => req._id === payload.request._id)
            ? current
            : [payload.request, ...current]);
          toast(`Table ${payload.request.tableNumber} ${payload.request.type === 'bill' ? 'requested the bill' : 'called a waiter'}`, { icon: '🔔' });
          if (audioEnabled) playNewOrderAlert();
        } else if (type === 'service-request-served' && payload.request) {
          setServiceRequests((current) => current.filter((req) => req._id !== payload.request._id));
        } else if (type === 'bill-updated') {
          fetchOrders();
        }
      },
    });
    const socketCtrl = subscribeOrderSocket({
      baseUrl: env.apiUrl,
      getAccessToken,
      terminal: 'admin',
      onReady: () => fetchOrders(),
      onOrderNew: (incoming) => {
        if (!incoming?._id) return;
        if (incoming.paymentMethod === 'razorpay' && !['paid', 'refunded'].includes(incoming.paymentStatus)) return;
        mergeOrder(incoming);
      },
      onOrderUpdated: (incoming) => {
        if (!incoming?._id) return;
        if (incoming.paymentMethod === 'razorpay' && !['paid', 'refunded'].includes(incoming.paymentStatus)) return;
        mergeOrder(incoming);
      },
    });
    return () => {
      if (typeof unsubSse === 'function') unsubSse();
      socketCtrl?.close?.();
    };
  }, [status, dateFilter, audioEnabled]);

  const filteredOrders = useMemo(() => orders.filter((order) => {
    if (!query) return true;
    const q = query.toLowerCase();
    return (
      order.orderNumber?.toLowerCase().includes(q) ||
      order.customer?.name?.toLowerCase().includes(q) ||
      order.customer?.phone?.includes(q) ||
      String(order.tableNumber).includes(q)
    );
  }), [orders, query]);

  const updateStatus = async (orderId, newStatus) => {
    setUpdating((current) => ({ ...current, [orderId]: true }));
    try {
      const { data } = await api.put(`/orders/${orderId}/status`, { orderStatus: newStatus });
      setOrders((current) => current.map((order) => order._id === orderId ? data.order : order));
      toast.success(`Order marked as ${STATUS_LABELS[newStatus] || newStatus}`);
    } catch (error) {
      toast.error(error.message || 'Failed to update status');
    } finally {
      setUpdating((current) => ({ ...current, [orderId]: false }));
    }
  };

  const verifyCashOrder = async (orderId, decision) => {
    setUpdating((current) => ({ ...current, [orderId]: true }));
    try {
      const { data } = await api.put(`/orders/${orderId}/cash-confirmation`, { decision });
      setOrders((current) => current.map((order) => order._id === orderId ? data.order : order));
      toast.success(decision === 'confirm' ? 'Cash order confirmed for kitchen' : 'Cash order rejected');
    } catch (error) {
      toast.error(error.message || 'Failed to verify cash order');
    } finally {
      setUpdating((current) => ({ ...current, [orderId]: false }));
    }
  };

  const settleCashPayment = async (orderId) => {
    setUpdating((current) => ({ ...current, [orderId]: true }));
    try {
      const { data } = await api.put(`/orders/${orderId}/cash-payment`, { paymentStatus: 'paid' });
      setOrders((current) => current.map((order) => order._id === orderId ? data.order : order));
      toast.success('Cash payment marked as paid');
    } catch (error) {
      toast.error(error.message || 'Failed to update cash payment');
    } finally {
      setUpdating((current) => ({ ...current, [orderId]: false }));
    }
  };

  const printReceipt = async (orderId) => {
    try {
      const response = await api.get(`/orders/admin/${orderId}/receipt`, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
      window.open(url, '_blank', 'noopener,noreferrer');
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (error) {
      toast.error(error.message || 'Unable to generate receipt');
    }
  };

  const openEdit = (order) => {
    setEditingOrder(order);
    setEditItems(order.items.map((item) => ({
      quantity: item.quantity,
      specialInstructions: item.specialInstructions || ''
    })));
  };

  const saveEdit = async () => {
    if (!editingOrder) return;
    try {
      const { data } = await api.put(`/orders/${editingOrder._id}/edit`, {
        items: editItems.map((item, itemIndex) => ({ ...item, itemIndex })),
      });
      mergeOrder(data.order);
      setEditingOrder(null);
      toast.success('Order items updated');
    } catch (error) {
      toast.error(error.message || 'Unable to edit order');
    }
  };

  const promptRefund = (order) => {
    setConfirmDialog({
      isOpen: true,
      title: 'Refund Order ' + order.orderNumber,
      message: order.paymentMethod === 'cash'
        ? `Confirm that ${formatMoney(order.total, currency)} was physically handed back to the customer?`
        : `Submit a full online refund of ${formatMoney(order.total, currency)} via Razorpay?`,
      confirmText: 'Issue Refund',
      confirmVariant: 'danger',
      action: async () => {
        try {
          const { data } = await api.post(`/orders/${order._id}/refund`,
            order.paymentMethod === 'cash' ? { confirmCashRefund: true } : {}
          );
          mergeOrder(data.order);
          toast.success(data.pending ? 'Refund submitted; awaiting gateway confirmation.' : 'Refund completed.');
        } catch (error) {
          toast.error(error.message || 'Unable to refund order');
        } finally {
          setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
        }
      }
    });
  };

  const promptCancel = (order) => {
    setConfirmDialog({
      isOpen: true,
      title: 'Cancel Order ' + order.orderNumber,
      message: 'Are you sure you want to cancel this order? This cannot be undone.',
      confirmText: 'Cancel Order',
      confirmVariant: 'danger',
      action: async () => {
        await updateStatus(order._id, 'cancelled');
        setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
      }
    });
  };

  const serveRequest = async (requestId) => {
    try {
      await api.put(`/session/requests/${requestId}/served`);
      setServiceRequests((current) => current.filter((req) => req._id !== requestId));
      toast.success('Service request completed');
    } catch (error) {
      toast.error(error.message || 'Unable to close table request');
    }
  };

  // Group orders for board view
  const boardColumns = useMemo(() => [
    { id: 'pending', title: 'Received', color: 'border-theme-warning-border bg-theme-warning-bg', items: filteredOrders.filter(o => o.orderStatus === 'pending') },
    { id: 'preparing', title: 'Preparing', color: 'border-theme-warning-border bg-theme-warning-bg', items: filteredOrders.filter(o => ['confirmed', 'preparing'].includes(o.orderStatus)) },
    { id: 'ready', title: 'Ready to Serve', color: 'border-theme-success-border bg-theme-success-bg', items: filteredOrders.filter(o => o.orderStatus === 'ready') },
    { id: 'completed', title: 'Completed Today', color: 'border-theme-border-strong bg-theme-surface-muted', items: filteredOrders.filter(o => o.orderStatus === 'completed') }
  ], [filteredOrders]);

  return (
    <div className="space-y-6 pb-12">
      {/* Page Header */}
      <PageHeader
        title="Orders & Kitchen"
        subtitle="Manage live orders, monitor table calls, and advance ticket statuses in real time."
        breadcrumbs={[
          { label: 'Operations', to: '/dashboard' },
          { label: 'Orders' }
        ]}
        actions={
          <>
            {/* Audio Toggle */}
            <button
              type="button"
              onClick={() => {
                if (!audioContext.current) {
                  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
                  if (AudioContextClass) audioContext.current = new AudioContextClass();
                }
                audioContext.current?.resume();
                setAudioEnabled((prev) => !prev);
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold shadow-xs transition ${
                audioEnabled
                  ? 'border-theme-primary-border bg-theme-primary-subtle text-theme-primary-text'
                  : 'border-theme-border bg-theme-surface text-theme-text-secondary hover:bg-theme-surface-elevated'
              }`}
              title={audioEnabled ? 'Audio alerts active' : 'Audio alerts muted'}
            >
              {audioEnabled ? <Volume2 size={15} className="text-theme-primary animate-pulse" /> : <VolumeX size={15} />}
              <span>{audioEnabled ? 'Sound On' : 'Sound Off'}</span>
            </button>

            {/* Kitchen Display link */}
            <a
              href={getAccessToken() ? `${env.kdsUrl}?sso=${encodeURIComponent(getAccessToken())}` : env.kdsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-theme-border bg-theme-surface px-3 py-2 text-xs font-semibold text-theme-text-primary hover:bg-theme-surface-elevated shadow-xs transition"
            >
              <ExternalLink size={14} className="text-theme-text-muted" />
              <span>Full KDS Screen</span>
            </a>

            {/* Refresh */}
            <button
              type="button"
              onClick={() => { fetchOrders(); loadServiceRequests(); }}
              className="inline-flex items-center justify-center rounded-xl border border-theme-border bg-theme-surface p-2 text-theme-text-secondary hover:bg-theme-surface-elevated shadow-xs transition"
              title="Refresh orders"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            </button>
          </>
        }
      />

      {/* Table Service Requests Alert Banner */}
      {serviceRequests.length > 0 && (
        <section className="rounded-2xl border border-theme-primary-border bg-theme-primary-subtle p-4 shadow-sm animate-in slide-in-from-top-2">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-theme-primary-light text-theme-primary-text">
                <BellRing size={16} className="animate-bounce" />
              </span>
              <h2 className="text-sm font-bold text-theme-primary-text">
                {serviceRequests.length} Live Table Service {serviceRequests.length === 1 ? 'Request' : 'Requests'}
              </h2>
            </div>
            <span className="text-[11px] font-semibold text-theme-primary-text uppercase tracking-wider">
              Immediate Attention
            </span>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {serviceRequests.map((request) => (
              <div
                key={request._id}
                className="flex items-center justify-between gap-3 rounded-xl border border-theme-primary-border bg-theme-surface p-3 shadow-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-md bg-theme-primary text-[11px] font-bold text-theme-primary-foreground">
                      T{request.tableNumber}
                    </span>
                    <span className="text-xs font-bold text-theme-text-primary">
                      {request.type === 'bill' ? 'Bill Requested' : 'Waiter Summoned'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-theme-text-muted flex items-center gap-1">
                    <Clock size={11} /> {new Date(request.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => serveRequest(request._id)}
                  className="rounded-lg bg-theme-primary hover:bg-theme-primary-hover px-3 py-1.5 text-xs font-semibold text-theme-primary-foreground shadow-xs transition"
                >
                  Mark Served
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Search & Filter Bar */}
      <div className="rounded-2xl border border-theme-border bg-theme-surface p-3.5 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Search */}
          <div className="flex-1 max-w-md">
            <SearchInput
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onClear={() => setQuery('')}
              placeholder="Search by order #, guest name, phone, table..."
            />
          </div>

          {/* View mode toggle (List vs Board) */}
          <div className="flex items-center gap-1.5 self-end md:self-auto">
            <div className="inline-flex rounded-xl border border-theme-border bg-theme-surface-elevated p-1">
              <button
                type="button"
                onClick={() => setLayoutMode('list')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  layoutMode === 'list'
                    ? 'bg-theme-surface text-theme-primary-text font-bold shadow-xs'
                    : 'text-theme-text-secondary hover:text-theme-text-primary'
                }`}
              >
                <List size={14} /> List
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode('board')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  layoutMode === 'board'
                    ? 'bg-theme-surface text-theme-primary-text font-bold shadow-xs'
                    : 'text-theme-text-secondary hover:text-theme-text-primary'
                }`}
              >
                <Kanban size={14} /> Board
              </button>
            </div>
          </div>
        </div>

        {/* Date Filter & Status Filter Chips */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-theme-divider">
          {/* Date Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
            <span className="text-[11px] font-semibold text-theme-text-muted uppercase tracking-wider mr-1">Period:</span>
            {DATE_FILTERS.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                onClick={() => setDateFilter(value)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  dateFilter === value
                    ? 'bg-theme-primary text-theme-primary-foreground shadow-xs'
                    : 'bg-theme-surface-muted text-theme-text-secondary hover:bg-theme-surface-elevated hover:text-theme-text-primary'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Status Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
            <span className="text-[11px] font-semibold text-theme-text-muted uppercase tracking-wider mr-1">Status:</span>
            <button
              type="button"
              onClick={() => setStatus('')}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                status === ''
                  ? 'bg-theme-primary text-theme-primary-foreground shadow-xs'
                  : 'bg-theme-surface-muted text-theme-text-secondary hover:bg-theme-surface-elevated hover:text-theme-text-primary'
              }`}
            >
              All ({totalOrders})
            </button>
            {STATUSES.map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setStatus(val)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  status === val
                    ? 'bg-theme-primary text-theme-primary-foreground shadow-xs'
                    : 'bg-theme-surface-muted text-theme-text-secondary hover:bg-theme-surface-elevated hover:text-theme-text-primary'
                }`}
              >
                {STATUS_LABELS[val] || val}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-20 w-full animate-pulse rounded-2xl bg-theme-surface-muted border border-theme-border" />
          ))}
        </div>
      ) : filteredOrders.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No orders found"
          description={query ? `No orders matched your search query "${query}".` : "There are no orders matching this filter."}
          actionLabel="Clear filters"
          onAction={() => { setQuery(''); setStatus(''); setDateFilter('today'); }}
        />
      ) : layoutMode === 'board' ? (
        /* KANBAN BOARD VIEW */
        <div className="grid gap-4 lg:grid-cols-4 items-start">
          {boardColumns.map((col) => (
            <div key={col.id} className={`rounded-2xl border p-3 space-y-3 ${col.color}`}>
              <div className="flex items-center justify-between pb-2 border-b border-theme-border">
                <div className="flex items-center gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-theme-text-primary">
                    {col.title}
                  </h3>
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-theme-surface text-[10px] font-bold text-theme-text-primary border border-theme-border">
                    {col.items.length}
                  </span>
                </div>
              </div>

              <div className="space-y-2.5 min-h-[300px]">
                {col.items.length === 0 ? (
                  <div className="flex h-32 items-center justify-center rounded-xl border border-dashed border-theme-border-strong text-[11px] text-theme-text-muted">
                    No tickets
                  </div>
                ) : (
                  col.items.map((order) => (
                    <div
                      key={order._id}
                      className="rounded-xl border border-theme-border bg-theme-surface p-3 shadow-xs hover:shadow-md transition space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="rounded bg-theme-primary px-1.5 py-0.5 text-[10px] font-bold text-theme-primary-foreground">
                              T{order.tableNumber}
                            </span>
                            <span className="text-xs font-bold text-theme-text-primary">
                              {order.orderNumber}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[10px] text-theme-text-muted flex items-center gap-1">
                            <Clock size={10} /> {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                        <StatusPill status={order.orderStatus} size="xs" />
                      </div>

                      {/* Items */}
                      <div className="space-y-1 border-t border-theme-divider pt-2 text-xs text-theme-text-secondary">
                        {order.items?.map((item, idx) => (
                          <div key={idx} className="flex justify-between items-center text-[11px]">
                            <span className="truncate max-w-[150px] font-medium text-theme-text-primary">
                              {item.quantity}× {item.name}
                            </span>
                            <span className="tabular-nums text-theme-text-secondary font-mono">
                              {formatMoney(item.itemTotal, currency)}
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* Footer & Next action */}
                      <div className="flex items-center justify-between border-t border-theme-divider pt-2">
                        <span className="text-xs font-bold text-theme-text-primary tabular-nums">
                          {formatMoney(order.total, currency)}
                        </span>
                        {NEXT_STATUS[order.orderStatus] && (
                          <button
                            type="button"
                            onClick={() => updateStatus(order._id, NEXT_STATUS[order.orderStatus])}
                            disabled={updating[order._id]}
                            className="btn-primary rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                          >
                            {updating[order._id] ? 'Saving…' : `Advance →`}
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* LIST VIEW */
        <div className="space-y-3">
          {filteredOrders.map((order) => {
            const isExpanded = expanded === order._id;
            return (
              <div
                key={order._id}
                className="overflow-hidden rounded-2xl border border-theme-border bg-theme-surface shadow-xs transition-all hover:border-theme-border-strong"
              >
                {/* Order Row Bar */}
                <div
                  onClick={() => setExpanded(isExpanded ? null : order._id)}
                  className="flex cursor-pointer items-center justify-between gap-3 p-3.5 sm:p-4 select-none"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {/* Table Badge */}
                    <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-theme-primary text-theme-primary-foreground shadow-xs">
                      <span className="text-[9px] font-semibold uppercase tracking-wider opacity-80 leading-none">Table</span>
                      <span className="font-display text-sm font-bold leading-none mt-0.5">{order.tableNumber}</span>
                    </div>

                    {/* Order Details */}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-theme-text-primary tracking-tight">
                          {order.orderNumber}
                        </span>
                        <StatusPill status={order.orderStatus} size="sm" pulse={order.orderStatus === 'preparing'} />

                        {/* Payment badge */}
                        {order.paymentStatus === 'paid' ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-theme-success-bg px-2 py-0.5 text-[10px] font-semibold text-theme-success-text border border-theme-success-border">
                            <CheckCircle2 size={10} /> PAID · {order.paymentMethod === 'razorpay' ? 'ONLINE' : String(order.paymentMethod || 'CASH').toUpperCase()}
                          </span>
                        ) : order.paymentMethod === 'cash' && order.cashVerificationStatus === 'pending' && order.orderStatus === 'pending' ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-theme-warning-bg px-2 py-0.5 text-[10px] font-semibold text-theme-warning-text border border-theme-warning-border">
                            <AlertCircle size={10} /> CASH · PENDING (Verify)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-md bg-theme-warning-bg px-2 py-0.5 text-[10px] font-semibold text-theme-warning-text border border-theme-warning-border">
                            {order.paymentMethod === 'cash' ? 'CASH' : String(order.paymentMethod || 'Counter').toUpperCase()} · {String(order.paymentStatus || 'PENDING').toUpperCase()}
                          </span>
                        )}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-theme-text-secondary">
                        <span className="font-medium text-theme-text-primary">
                          {order.customer?.name || 'Walk-in Guest'}
                          {order.customer?.phone && ` (${order.customer.phone})`}
                        </span>
                        <span>•</span>
                        <span>{order.items?.length || 0} {order.items?.length === 1 ? 'item' : 'items'}</span>
                        <span>•</span>
                        <span className="font-semibold text-theme-text-primary tabular-nums font-mono">
                          {formatMoney(order.total, currency)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right side info & Expand icon */}
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right hidden sm:block">
                      <p className="text-xs font-semibold text-theme-text-primary">
                        {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                      <p className="text-[10px] text-theme-text-muted">
                        {new Date(order.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                      </p>
                    </div>

                    <div className={`flex h-8 w-8 items-center justify-center rounded-lg text-theme-text-muted transition-transform ${isExpanded ? 'rotate-180 bg-theme-surface-muted text-theme-text-primary' : ''}`}>
                      <ChevronDown size={16} />
                    </div>
                  </div>
                </div>

                {/* Expanded Details Drawer/Accordion */}
                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      className="border-t border-theme-border bg-theme-surface-elevated p-4 space-y-4"
                    >
                      {/* Items table */}
                      <div className="rounded-xl border border-theme-border bg-theme-surface p-3.5 shadow-2xs">
                        <h4 className="text-[11px] font-bold uppercase tracking-wider text-theme-text-muted mb-2.5">
                          Order Breakdown
                        </h4>
                        <div className="divide-y divide-theme-divider">
                          {order.items?.map((item, idx) => (
                            <div key={idx} className="py-2 flex items-start justify-between gap-3 text-xs">
                              <div>
                                <p className="font-semibold text-theme-text-primary">
                                  {item.quantity}× {item.name}
                                  {item.variant?.name && <span className="ml-1 text-theme-text-secondary font-normal">({item.variant.name})</span>}
                                  <span className="ml-2 text-[11px] font-normal text-theme-text-secondary tabular-nums">
                                    @ {formatMoney(item.price, currency)}
                                  </span>
                                </p>
                                {item.addons?.length > 0 && (
                                  <p className="text-[11px] text-theme-text-muted mt-0.5">
                                    Add-ons: {item.addons.map((a) => a.name).join(', ')}
                                  </p>
                                )}
                                {item.specialInstructions && (
                                  <p className="text-[11px] font-medium text-theme-warning-text mt-0.5">
                                    Note: {item.specialInstructions}
                                  </p>
                                )}
                              </div>
                              <span className="font-bold text-theme-text-primary tabular-nums">
                                {formatMoney(item.itemTotal, currency)}
                              </span>
                            </div>
                          ))}
                        </div>

                        {/* Totals */}
                        <div className="border-t border-theme-border mt-2.5 pt-2.5 flex items-center justify-between text-sm font-bold text-theme-text-primary">
                          <span>Total Amount</span>
                          <span className="tabular-nums font-mono text-base text-theme-text-primary">
                            {formatMoney(order.total, currency)}
                          </span>
                        </div>
                      </div>

                      {/* Actions row */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); printReceipt(order._id); }}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-theme-border bg-theme-surface px-3 py-2 text-xs font-semibold text-theme-text-primary hover:bg-theme-surface-elevated shadow-xs transition"
                          >
                            <Printer size={13} className="text-theme-text-secondary" /> Print Bill
                          </button>

                          {canEditOrRefund && order.orderStatus === 'pending' && order.paymentStatus === 'pending' && !order.razorpayOrderId && (
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); openEdit(order); }}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-theme-border bg-theme-surface px-3 py-2 text-xs font-semibold text-theme-text-primary hover:bg-theme-surface-elevated shadow-xs transition"
                            >
                              Edit Items
                            </button>
                          )}

                          {canEditOrRefund && order.paymentStatus === 'paid' && order.orderStatus !== 'cancelled' && (
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); promptRefund(order); }}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-theme-danger-border bg-theme-danger-bg px-3 py-2 text-xs font-semibold text-theme-danger-text hover:opacity-90 shadow-xs transition"
                            >
                              Refund
                            </button>
                          )}

                          {order.orderStatus !== 'cancelled' && order.orderStatus !== 'completed' && (
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); promptCancel(order); }}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-theme-border bg-theme-surface px-3 py-2 text-xs font-semibold text-theme-text-secondary hover:bg-theme-danger-bg hover:text-theme-danger-text hover:border-theme-danger-border shadow-xs transition"
                            >
                              Cancel Order
                            </button>
                          )}
                        </div>

                        {/* Status advancement actions */}
                        <div className="flex items-center gap-2">
                          {order.paymentMethod === 'cash' && order.cashVerificationStatus === 'pending' && (
                            <>
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); verifyCashOrder(order._id, 'confirm'); }}
                                disabled={updating[order._id]}
                                className="btn-primary rounded-xl px-3.5 py-2 text-xs font-semibold shadow-xs"
                              >
                                {updating[order._id] ? 'Saving...' : 'Accept Cash Order'}
                              </button>
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); verifyCashOrder(order._id, 'reject'); }}
                                disabled={updating[order._id]}
                                className="rounded-xl border border-theme-danger-border bg-theme-surface px-3 py-2 text-xs font-semibold text-theme-danger-text hover:bg-theme-danger-bg transition"
                              >
                                Reject
                              </button>
                            </>
                          )}

                          {order.paymentMethod === 'cash' && order.paymentStatus !== 'paid' && order.orderStatus !== 'cancelled' && (
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); settleCashPayment(order._id); }}
                              disabled={updating[order._id]}
                              className="btn-primary rounded-xl px-3.5 py-2 text-xs font-semibold shadow-xs"
                            >
                              {updating[order._id] ? <Loader2 size={13} className="animate-spin" /> : 'Confirm Cash Received'}
                            </button>
                          )}

                          {NEXT_STATUS[order.orderStatus] && (
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); updateStatus(order._id, NEXT_STATUS[order.orderStatus]); }}
                              disabled={updating[order._id]}
                              className="btn-primary rounded-xl px-4 py-2 text-xs font-semibold shadow-xs flex items-center gap-1.5"
                            >
                              {updating[order._id] ? (
                                <Loader2 size={13} className="animate-spin" />
                              ) : (
                                `Mark ${STATUS_LABELS[NEXT_STATUS[order.orderStatus]]}`
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination Bar */}
      {!loading && totalPages > 1 && (
        <nav aria-label="Order pagination" className="flex items-center justify-between rounded-2xl border border-theme-border bg-theme-surface p-3.5 shadow-xs">
          <p className="text-xs text-theme-text-secondary font-medium">
            Showing {filteredOrders.length} of {totalOrders} orders · Page {page} of {totalPages}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page <= 1}
              className="rounded-xl border border-theme-border bg-theme-surface px-3.5 py-1.5 text-xs font-semibold text-theme-text-primary hover:bg-theme-surface-elevated disabled:opacity-40 transition"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
              disabled={page >= totalPages}
              className="rounded-xl border border-theme-border bg-theme-surface px-3.5 py-1.5 text-xs font-semibold text-theme-text-primary hover:bg-theme-surface-elevated disabled:opacity-40 transition"
            >
              Next
            </button>
          </div>
        </nav>
      )}

      {/* Edit Order Modal */}
      {editingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <section role="dialog" aria-modal="true" className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-3xl border border-theme-border bg-theme-surface p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-display text-xl font-bold text-theme-text-primary">
                  Edit Order {editingOrder.orderNumber}
                </h2>
                <p className="mt-0.5 text-xs text-theme-text-secondary">
                  Update quantities or cooking instructions before the kitchen begins preparation.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                className="rounded-xl p-1 text-theme-text-muted hover:bg-theme-surface-muted hover:text-theme-text-primary"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-2.5 max-h-[50vh] overflow-y-auto pr-1">
              {editItems.map((item, index) => (
                <div key={index} className="rounded-xl border border-theme-border p-3 bg-theme-surface-elevated space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-theme-text-primary">
                        {editingOrder.items[index]?.name}
                      </p>
                      <p className="text-[11px] text-theme-text-secondary">
                        {formatMoney(editingOrder.items[index]?.price, currency)} each
                      </p>
                    </div>
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-theme-text-primary">
                      Qty:
                      <input
                        type="number"
                        min="0"
                        max="99"
                        value={item.quantity}
                        onChange={(e) => setEditItems((cur) => cur.map((v, i) => i === index ? { ...v, quantity: Number(e.target.value) } : v))}
                        className="w-16 rounded-lg border border-theme-input-border bg-theme-input-bg px-2 py-1 text-center font-bold text-theme-text-primary focus:border-theme-primary focus:outline-none focus:ring-1 focus:ring-theme-primary"
                      />
                    </label>
                  </div>
                  <div>
                    <input
                      type="text"
                      placeholder="Special instructions (e.g. less spicy, oat milk)..."
                      maxLength={120}
                      value={item.specialInstructions}
                      onChange={(e) => setEditItems((cur) => cur.map((v, i) => i === index ? { ...v, specialInstructions: e.target.value } : v))}
                      className="w-full rounded-lg border border-theme-input-border bg-theme-input-bg px-2.5 py-1.5 text-xs text-theme-text-primary focus:border-theme-primary focus:outline-none focus:ring-1 focus:ring-theme-primary"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-theme-divider">
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                className="rounded-xl border border-theme-border px-4 py-2 text-xs font-semibold text-theme-text-secondary hover:bg-theme-surface-elevated transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveEdit}
                className="btn-primary rounded-xl px-4 py-2 text-xs font-semibold shadow-xs"
              >
                Save Changes
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Universal Confirm Dialog for Refunds & Cancels */}
      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        title={confirmDialog.title}
        message={confirmDialog.message}
        confirmText={confirmDialog.confirmText}
        confirmVariant={confirmDialog.confirmVariant}
        onConfirm={confirmDialog.action}
        onClose={() => setConfirmDialog((prev) => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
}
