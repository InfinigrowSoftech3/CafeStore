import React, { useState, useEffect } from 'react';
import { formatMoney } from '@cafe/shared';
import { Receipt, Printer, CheckCircle2, AlertCircle, RefreshCw, Banknote } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../services/api';
import Modal from './ui/Modal';
import Button from './ui/Button';
import EmptyState from './ui/EmptyState';

export default function RecentOrdersModal({
  isOpen,
  onClose,
  onViewReceipt,
  liveOrders = null,
  onOrdersSynced,
  currency = '₹',
}) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [settlingId, setSettlingId] = useState(null);
  const [error, setError] = useState(null);

  const displayedOrders = Array.isArray(liveOrders) && liveOrders.length > 0 ? liveOrders : orders;

  const fetchRecentOrders = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/pos/recent?limit=25');
      const list = res.data?.orders || [];
      setOrders(list);
      onOrdersSynced?.(list);
    } catch (err) {
      setError(err.message || 'Unable to load recent orders');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchRecentOrders();
    }
  }, [isOpen]);

  const handleSettleCash = async (ord) => {
    setSettlingId(ord._id);
    try {
      const { data } = await api.post(`/pos/orders/${ord._id}/pay`, {
        paymentMethod: 'cash',
        preserveOrderStatus: true,
      });
      toast.success(`Payment settled for #${ord.orderNumber}`);
      if (data?.order) {
        setOrders((prev) => prev.map((o) => (String(o._id) === String(data.order._id) ? data.order : o)));
        onOrdersSynced?.([data.order], { merge: true });
      }
    } catch (err) {
      toast.error(err?.response?.data?.error || err.message || 'Failed to settle payment.');
    } finally {
      setSettlingId(null);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'served':
      case 'completed':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-theme-surface-muted text-theme-text-secondary border border-theme-border">Served</span>;
      case 'ready':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-theme-success-bg text-theme-success-text border border-theme-success-border">Ready</span>;
      case 'cooking':
      case 'preparing':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-theme-warning-bg text-theme-warning-text border border-theme-warning-border">Preparing</span>;
      case 'confirmed':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-theme-info-bg text-theme-info-text border border-theme-info-border">In Kitchen</span>;
      case 'cancelled':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-theme-danger-bg text-theme-danger-text border border-theme-danger-border">Cancelled</span>;
      default:
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-theme-warning-bg text-theme-warning-text border border-theme-warning-border">{status || 'Pending'}</span>;
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Live Kitchen & Recent Orders"
      subtitle="Synchronized in real time with Kitchen Display"
      maxWidth="max-w-2xl"
      footer={
        <div className="flex justify-between items-center w-full">
          <Button
            variant="ghost"
            size="sm"
            onClick={fetchRecentOrders}
            disabled={loading}
            icon={RefreshCw}
          >
            Refresh
          </Button>
          <Button variant="secondary" size="md" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        {loading && displayedOrders.length === 0 ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3">
            <RefreshCw size={24} className="animate-spin text-pos-accent" />
            <span className="text-xs font-semibold text-pos-muted">Loading station orders...</span>
          </div>
        ) : error ? (
          <div className="p-4 rounded-xl bg-theme-danger-bg border border-theme-danger-border text-theme-danger-text text-xs flex items-center gap-2">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        ) : displayedOrders.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title="No orders yet today"
            description="Completed sales and active tickets will show up here."
          />
        ) : (
          <div className="divide-y divide-pos-border">
            {displayedOrders.map((ord) => {
              const prepStatus = ord.orderStatus || ord.status || 'confirmed';
              const readyCount = (ord.items || []).filter((it) => ['ready', 'completed'].includes(it.status)).length;
              const totalCount = ord.items?.length || 0;
              const isPaid = ord.paymentStatus === 'paid';

              return (
                <div
                  key={ord._id}
                  className="py-3 flex items-center justify-between gap-3 hover:bg-pos-raised/40 px-2 rounded-xl transition"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display font-extrabold text-sm text-pos-text">
                        #{ord.orderNumber}
                      </span>
                      {getStatusBadge(prepStatus)}
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                          isPaid
                            ? 'bg-theme-success-bg text-theme-success-text border-theme-success-border'
                            : 'bg-theme-warning-bg text-theme-warning-text border-theme-warning-border'
                        }`}
                      >
                        {isPaid && <CheckCircle2 size={10} />}
                        {isPaid ? 'Paid' : 'Pay Pending'}
                      </span>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-pos-raised text-pos-muted border border-pos-border/60">
                        {(ord.orderType || 'counter').replace('_', ' ')}
                      </span>
                    </div>
                    <div className="text-xs text-pos-muted mt-1 truncate">
                      {totalCount} item(s) ({readyCount}/{totalCount} ready)
                      {ord.tableNumber ? ` • Table ${ord.tableNumber}` : ''}
                      {ord.customer?.name ? ` • ${ord.customer.name}` : ''}
                    </div>
                  </div>

                  <div className="text-right shrink-0 flex flex-col items-end gap-1">
                    <div className="font-extrabold text-sm text-pos-accent font-mono tabular-nums">
                      {formatMoney(ord.totalAmount || ord.total || 0, currency)}
                    </div>
                    <div className="flex items-center gap-2">
                      {!isPaid && ord.orderStatus !== 'cancelled' && (
                        <button
                          type="button"
                          disabled={settlingId === ord._id}
                          onClick={() => handleSettleCash(ord)}
                          className="inline-flex items-center gap-1 rounded-lg bg-theme-primary px-2 py-1 text-[10px] font-bold text-theme-primary-foreground hover:bg-theme-primary-hover disabled:opacity-50 cursor-pointer"
                        >
                          <Banknote size={11} />
                          <span>{settlingId === ord._id ? 'Settling...' : 'Collect Cash'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (onViewReceipt) onViewReceipt(ord);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-pos-muted hover:text-pos-text hover:underline cursor-pointer"
                      >
                        <Printer size={12} />
                        <span>Receipt</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}
