import { Clock, MessageSquareText, ShoppingBag, User, Utensils, X } from 'lucide-react';
import OrderItemRow from './OrderItemRow';
import TicketActions from './TicketActions';
import {
  formatElapsedTimer,
  formatOrderCode,
  formatOrderTime,
  ORDER_STATUS_META,
  ORDER_TYPE_META,
  resolveItemStation,
} from '../../utils/kdsConstants';

export default function OrderDetailsModal({
  order,
  now,
  menuStationMap = {},
  checkedItems = {},
  updatingItemKey = null,
  onToggleItem,
  onUpdateItemStatus,
  isUpdating = false,
  onUpdateStatus,
  onClose,
  canAcceptOrder = true,
  canUpdateStatus = true,
}) {
  if (!order) return null;

  const { formatted } = formatElapsedTimer(order.createdAt, now);
  const statusMeta = ORDER_STATUS_META[order.orderStatus] || ORDER_STATUS_META.pending;
  const orderTypeMeta =
    ORDER_TYPE_META[order.orderType] ||
    (order.tableNumber > 0 ? ORDER_TYPE_META.dine_in : ORDER_TYPE_META.takeaway);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Order ${formatOrderCode(order)} details`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--theme-modal-overlay)] p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-theme-border bg-[var(--theme-modal-background)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex items-start justify-between gap-4 px-6 py-4 text-[var(--theme-sidebar-active-foreground)]"
          style={{ background: 'var(--theme-sidebar-active)' }}
        >
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-xl font-extrabold tracking-tight">
                Order {formatOrderCode(order)}
              </h2>
              <span className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${statusMeta.badgeClass}`}>
                {statusMeta.label}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-3 text-xs opacity-90">
              <span className="inline-flex items-center gap-1">
                {order.tableNumber > 0 ? <Utensils size={12} /> : <ShoppingBag size={12} />}
                {order.tableNumber > 0 ? `Table ${order.tableNumber}` : orderTypeMeta.label}
              </span>
              <span>·</span>
              <span>Placed at {formatOrderTime(order.createdAt)}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1 font-mono font-bold">
                <Clock size={12} /> {formatted}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close order details"
            className="rounded-xl p-1.5 opacity-80 transition hover:bg-white/10 hover:opacity-100 cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 kds-scrollbar">
          {/* Customer & Order Info */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 rounded-2xl border border-theme-border bg-theme-background p-4 text-xs">
            <div className="flex items-center gap-2.5">
              <User size={15} className="text-theme-primary-text" />
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-theme-text-secondary">Guest</div>
                <div className="font-bold text-theme-text-primary">
                  {order.customer?.name || 'Walk-in Guest'}
                  {order.customer?.phone ? ` (${order.customer.phone})` : ''}
                </div>
              </div>
            </div>

            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-theme-text-secondary">Order Type</div>
              <div className="font-bold text-theme-text-primary">{orderTypeMeta.label}</div>
            </div>

            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-theme-text-secondary">Payment</div>
              <div className="font-bold text-theme-text-primary">
                {order.paymentMethod === 'razorpay' ? 'Online' : String(order.paymentMethod || 'Cash').toUpperCase()} ·{' '}
                <span className={order.paymentStatus === 'paid' ? 'text-theme-success-text' : 'text-theme-warning-text'}>
                  {String(order.paymentStatus || 'pending').toUpperCase()}
                </span>
              </div>
            </div>
          </div>

          {order.notes && (
            <div className="flex items-start gap-2 rounded-2xl border border-theme-warning-border bg-theme-warning-bg p-3.5 text-xs font-semibold text-theme-warning-text">
              <MessageSquareText size={16} className="mt-0.5 shrink-0 text-theme-warning" />
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-theme-warning-text">
                  Kitchen Note
                </div>
                <p className="mt-0.5">{order.notes}</p>
              </div>
            </div>
          )}

          {/* Items Across All Stations */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-theme-text-secondary">
              Ordered Items ({order.items?.length || 0})
            </h3>
            <div className="space-y-2">
              {(order.items || []).map((item, idx) => {
                const itemKey = item?._id ? String(item._id) : String(idx);
                const persReady = ['ready', 'completed'].includes(item?.status);
                return (
                  <OrderItemRow
                    key={`${order._id}_modal_${idx}`}
                    item={item}
                    resolvedStation={resolveItemStation(item, menuStationMap)}
                    isChecked={persReady || Boolean(checkedItems[`${order._id}_${idx}`])}
                    isUpdating={updatingItemKey === `${order._id}:${itemKey}`}
                    canUpdateStatus={canUpdateStatus && !['completed', 'cancelled'].includes(order.orderStatus)}
                    onToggle={() => onToggleItem?.(order._id, idx)}
                    onUpdateItemStatus={
                      onUpdateItemStatus
                        ? (nextStatus) => onUpdateItemStatus(order._id, itemKey, nextStatus)
                        : null
                    }
                  />
                );
              })}
            </div>
          </div>

          {/* Kitchen Timeline / Status History */}
          {Array.isArray(order.statusHistory) && order.statusHistory.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-theme-text-secondary">
                Preparation Timeline
              </h3>
              <div className="rounded-2xl border border-theme-border bg-theme-surface-muted p-3.5 space-y-2">
                {order.statusHistory.map((entry, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-theme-text-primary capitalize">
                      {entry.status} {entry.reason ? `— ${entry.reason}` : ''}
                    </span>
                    <span className="text-[11px] font-mono text-theme-text-secondary shrink-0">
                      {formatOrderTime(entry.changedAt)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        {['pending', 'confirmed', 'preparing', 'ready'].includes(order.orderStatus) && (
          <div className="border-t border-theme-border bg-theme-background px-6 py-4">
            <TicketActions
              orderStatus={order.orderStatus}
              isUpdating={isUpdating}
              onUpdateStatus={(newStatus) => onUpdateStatus?.(order._id, newStatus)}
              canAcceptOrder={canAcceptOrder}
              canUpdateStatus={canUpdateStatus}
            />
          </div>
        )}
      </div>
    </div>
  );
}
