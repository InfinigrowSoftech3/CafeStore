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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-card,#FFFFFF)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex items-start justify-between gap-4 px-6 py-4 text-[var(--color-primary-foreground,#FFFFFF)]"
          style={{ background: 'var(--sidebar-active-background, #047857)' }}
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
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 rounded-2xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-background,#F8FAF9)] p-4 text-xs">
            <div className="flex items-center gap-2.5">
              <User size={15} className="text-[var(--color-primary,#047857)]" />
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-text-secondary,#64748B)]">Guest</div>
                <div className="font-bold text-[var(--color-text-primary,#111827)]">
                  {order.customer?.name || 'Walk-in Guest'}
                  {order.customer?.phone ? ` (${order.customer.phone})` : ''}
                </div>
              </div>
            </div>

            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-text-secondary,#64748B)]">Order Type</div>
              <div className="font-bold text-[var(--color-text-primary,#111827)]">{orderTypeMeta.label}</div>
            </div>

            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-text-secondary,#64748B)]">Payment</div>
              <div className="font-bold text-[var(--color-text-primary,#111827)]">
                {order.paymentMethod === 'razorpay' ? 'Online' : String(order.paymentMethod || 'Cash').toUpperCase()} ·{' '}
                <span className={order.paymentStatus === 'paid' ? 'text-emerald-700' : 'text-amber-700'}>
                  {String(order.paymentStatus || 'pending').toUpperCase()}
                </span>
              </div>
            </div>
          </div>

          {order.notes && (
            <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs font-semibold text-amber-950">
              <MessageSquareText size={16} className="mt-0.5 shrink-0 text-amber-700" />
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700">
                  Kitchen Note
                </div>
                <p className="mt-0.5">{order.notes}</p>
              </div>
            </div>
          )}

          {/* Items Across All Stations */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#64748B]">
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
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#64748B]">
                Preparation Timeline
              </h3>
              <div className="rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] p-3.5 space-y-2">
                {order.statusHistory.map((entry, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#111827] capitalize">
                      {entry.status} {entry.reason ? `— ${entry.reason}` : ''}
                    </span>
                    <span className="text-[11px] font-mono text-[#64748B] shrink-0">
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
          <div className="border-t border-[var(--color-border,#E5E7EB)] bg-[var(--color-background,#F8FAF9)] px-6 py-4">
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
