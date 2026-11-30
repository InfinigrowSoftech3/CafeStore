import { AlertTriangle, Clock, User } from 'lucide-react';
import OrderItemRow from './OrderItemRow';
import TicketActions from './TicketActions';

export default function OrderTicketCard({
  order,
  now,
  checkedItems,
  onToggleItem,
  onUpdateStatus,
  isUpdating,
}) {
  const createdTime = new Date(order.createdAt).getTime();
  const elapsedMins = Math.max(0, Math.floor((now - createdTime) / 60000));
  const isCompletedOrReady = ['ready', 'completed'].includes(order.orderStatus);
  const isDelayed = !isCompletedOrReady && elapsedMins > 20;
  const isWarning = !isCompletedOrReady && elapsedMins > 10 && elapsedMins <= 20;

  const rawOrderNum = order.orderNumber || String(order._id).slice(-4);
  const orderIdLabel = String(rawOrderNum).toUpperCase().startsWith('CAF')
    ? `#${rawOrderNum}`
    : `#CAF${rawOrderNum}`;
  const isDineIn = order.orderType === 'dine_in' || Boolean(order.tableNumber);
  const tableLabel = isDineIn
    ? `TABLE ${order.tableNumber || 1}`
    : (order.orderType || 'TAKEAWAY').toUpperCase();

  const placedTime = new Date(order.createdAt).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  const timerPillClass = isDelayed
    ? 'bg-[#EF4444] text-white border-red-400/50'
    : isWarning
    ? 'bg-[#F59E0B] text-white border-amber-400/50'
    : 'bg-white/15 text-white border-white/20';

  return (
    <article
      aria-label={`Order ${orderIdLabel}`}
      className="flex flex-col justify-between overflow-hidden rounded-[20px] border border-[#DCE8DF] bg-white shadow-[0_2px_12px_rgba(16,42,32,0.05)] transition-all duration-200 hover:border-[#087443]/35 hover:shadow-[0_6px_20px_rgba(6,78,53,0.09)]"
    >
      <div>
        {/* A. Ticket Header */}
        <div className="bg-gradient-to-r from-[#043D29] via-[#064E35] to-[#087443] px-4 py-3.5 text-white">
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="font-display text-base font-extrabold tracking-wide text-white">
                {orderIdLabel}
              </span>
              <span className="inline-flex items-center rounded-full border border-[#22C55E]/40 bg-[#22C55E]/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#DCFCE7]">
                {tableLabel}
              </span>
            </div>

            <div
              className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold tabular-nums ${timerPillClass}`}
            >
              <Clock size={12} />
              <span>{elapsedMins}m</span>
              {isDelayed && (
                <span className="ml-0.5 text-[10px] font-extrabold uppercase tracking-wider">
                  DELAYED
                </span>
              )}
            </div>
          </div>
        </div>

        {/* B. Customer Information */}
        <div className="border-b border-[#DCE8DF] bg-[#F4F8F5]/75 px-4 py-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 min-w-0 font-semibold text-[#102A20]">
              <User size={13} className="shrink-0 text-[#087443]" />
              <span className="truncate">
                Customer: {order.customer?.name || 'Walk-in Guest'}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0 font-mono text-[11px] font-medium text-[#64748B]">
              <Clock size={12} className="text-[#64748B]" />
              <span>{placedTime}</span>
            </div>
          </div>

          {order.notes && (
            <div className="flex items-start gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-900">
              <AlertTriangle size={13} className="mt-0.5 shrink-0 text-[#F59E0B]" />
              <span>Note: {order.notes}</span>
            </div>
          )}
        </div>

        {/* C. Order Items */}
        <div className="max-h-[320px] space-y-2.5 overflow-y-auto p-3.5 kds-scrollbar">
          {order.items?.map((item, idx) => {
            const key = `${order._id}_${idx}`;
            return (
              <OrderItemRow
                key={key}
                item={item}
                isChecked={Boolean(checkedItems[key])}
                onToggle={() => onToggleItem(order._id, idx)}
              />
            );
          })}
        </div>
      </div>

      {/* D. Ticket Action Button */}
      <div className="border-t border-[#DCE8DF] bg-[#F4F8F5]/50 p-3.5">
        <TicketActions
          orderStatus={order.orderStatus}
          isUpdating={isUpdating}
          onUpdateStatus={(nextStatus) => onUpdateStatus(order._id, nextStatus)}
        />
      </div>
    </article>
  );
}
