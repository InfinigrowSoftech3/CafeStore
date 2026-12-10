import { AlertTriangle, Clock, MessageSquareText, ShoppingBag, Utensils } from 'lucide-react';
import OrderItemRow from './OrderItemRow';
import TicketActions from './TicketActions';
import {
  formatElapsedTimer,
  formatOrderCode,
  formatOrderTime,
  ORDER_STATUS_META,
  ORDER_TYPE_META,
  resolveItemStation,
  STATION_META,
} from '../../utils/kdsConstants';

export default function OrderTicketCard({
  order,
  now,
  selectedStation = 'ALL',
  menuStationMap = {},
  checkedItems,
  updatingItemKey = null,
  onToggleItem,
  onUpdateItemStatus,
  isUpdating,
  onUpdateStatus,
  onViewDetails,
  warningMinutes = 10,
  delayedMinutes = 20,
  compact = false,
  showCompletedItems = true,
  canAcceptOrder = true,
  canUpdateStatus = true,
}) {
  const { mins, formatted } = formatElapsedTimer(order.createdAt, now);
  const isCompletedOrReady = ['ready', 'completed', 'cancelled'].includes(order.orderStatus);
  const isDelayed = !isCompletedOrReady && mins >= delayedMinutes;
  const isWarning = !isCompletedOrReady && !isDelayed && mins >= warningMinutes;
  const hasSpecialNotes =
    Boolean(order.notes?.trim()) ||
    Boolean(order.items?.some((item) => Boolean(item.specialInstructions?.trim())));

  const priority = isDelayed
    ? { label: 'Delayed Priority', badgeClass: 'bg-red-600 text-white' }
    : hasSpecialNotes || isWarning
    ? { label: 'High Priority', badgeClass: 'bg-amber-500 text-white' }
    : { label: 'Normal', badgeClass: 'bg-white/15 text-[#DCFCE7]' };

  const orderTypeMeta =
    ORDER_TYPE_META[order.orderType] ||
    (order.tableNumber > 0 ? ORDER_TYPE_META.dine_in : ORDER_TYPE_META.takeaway);
  const statusMeta = ORDER_STATUS_META[order.orderStatus] || ORDER_STATUS_META.pending;

  const itemsWithIndex = (order.items || []).map((item, idx) => {
    const persReady = ['ready', 'completed'].includes(item?.status);
    return {
      item,
      idx,
      itemKey: item?._id ? String(item._id) : String(idx),
      station: resolveItemStation(item, menuStationMap),
      isChecked: persReady || Boolean(checkedItems[`${order._id}_${idx}`]),
    };
  });

  const uniqueStations = Array.from(new Set(itemsWithIndex.map((entry) => entry.station)));
  const checkedCount = itemsWithIndex.filter((entry) => entry.isChecked).length;
  const totalItems = itemsWithIndex.length;
  const progressPct = totalItems > 0 ? Math.round((checkedCount / totalItems) * 100) : 0;

  // Order station routing: focus selected station items first, keep other-station items clearly labeled
  const visibleItems = itemsWithIndex.filter((entry) => {
    if (!showCompletedItems && entry.isChecked) return false;
    return true;
  });

  const matchingStationItems =
    selectedStation === 'ALL'
      ? visibleItems
      : visibleItems.filter((entry) => entry.station === selectedStation);

  const otherStationCount =
    selectedStation === 'ALL'
      ? 0
      : itemsWithIndex.filter((entry) => entry.station !== selectedStation).length;

  return (
    <article
      className={`flex flex-col justify-between overflow-hidden rounded-[20px] border bg-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
        isDelayed
          ? 'border-[#EF4444]/80 ring-1 ring-[#EF4444]/20'
          : isWarning
          ? 'border-[#F59E0B]/70'
          : 'border-[#DCE8DF]'
      }`}
    >
      {/* Top Emerald Card Header */}
      <div>
        <div
          className={`px-4 py-3 text-white transition-colors duration-200 ${
            isDelayed ? 'bg-[#991B1B]' : 'bg-[#064E35]'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display text-lg font-extrabold tracking-tight text-white">
                  {formatOrderCode(order)}
                </span>
                <span className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${priority.badgeClass}`}>
                  {priority.label}
                </span>
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[#DCFCE7]/90">
                <span className="inline-flex items-center gap-1 font-semibold">
                  {order.tableNumber > 0 ? (
                    <>
                      <Utensils size={11} className="text-[#22C55E]" />
                      Table {order.tableNumber}
                    </>
                  ) : (
                    <>
                      <ShoppingBag size={11} className="text-[#D6AE63]" />
                      {orderTypeMeta.label}
                    </>
                  )}
                </span>
                <span>·</span>
                <span>Placed {formatOrderTime(order.createdAt)}</span>
              </div>
            </div>

            {/* Live Elapsed Timer */}
            <div
              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-extrabold tabular-nums ${
                isDelayed
                  ? 'bg-red-50 text-[#DC2626]'
                  : isWarning
                  ? 'bg-amber-50 text-[#D97706]'
                  : 'bg-[#087443] text-white'
              }`}
            >
              {isDelayed ? <AlertTriangle size={12} /> : <Clock size={12} />}
              <span>{formatted}</span>
            </div>
          </div>

          {/* Station Badges + Status Pill */}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1">
              {uniqueStations.map((st) => (
                <span
                  key={st}
                  className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#DCFCE7]"
                >
                  {STATION_META[st]?.shortLabel || st}
                </span>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <span
                className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${
                  order.paymentStatus === 'paid'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-amber-200 bg-amber-50 text-amber-800'
                }`}
              >
                {order.paymentMethod === 'razorpay' ? 'ONLINE' : String(order.paymentMethod || 'CASH').toUpperCase()} · {String(order.paymentStatus || 'pending').toUpperCase()}
              </span>
              <span className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${statusMeta.badgeClass}`}>
                {statusMeta.label}
              </span>
            </div>
          </div>
        </div>

        {/* Order-Level Progress & Metadata */}
        <div className="border-b border-[#DCE8DF] bg-[#F4F8F5] px-4 py-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#102A20] truncate">
              {order.customer?.name || 'Walk-in Guest'}
            </span>
            <span className="text-[11px] font-bold text-[#064E35] tabular-nums shrink-0">
              {checkedCount}/{totalItems} ready
            </span>
          </div>

          {/* Order-level item completion bar */}
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#DCE8DF]">
            <div
              className="h-full rounded-full bg-[#16A34A] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {order.notes && (
            <div className="flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900">
              <MessageSquareText size={13} className="mt-0.5 shrink-0 text-amber-700" />
              <span className="leading-snug">{order.notes}</span>
            </div>
          )}
        </div>

        {/* Item Rows */}
        <div className={`${compact ? 'p-3' : 'p-4'} space-y-2`}>
          {matchingStationItems.map(({ item, idx, itemKey, station, isChecked }) => (
            <OrderItemRow
              key={`${order._id}_${idx}`}
              item={item}
              resolvedStation={station}
              isChecked={isChecked}
              isUpdating={updatingItemKey === `${order._id}:${itemKey}`}
              canUpdateStatus={canUpdateStatus && !['completed', 'cancelled'].includes(order.orderStatus)}
              compact={compact}
              onToggle={() => onToggleItem(order._id, idx)}
              onUpdateItemStatus={
                onUpdateItemStatus
                  ? (nextStatus) => onUpdateItemStatus(order._id, itemKey, nextStatus)
                  : null
              }
            />
          ))}

          {otherStationCount > 0 && (
            <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-[11px] font-medium text-[#64748B]">
              + {otherStationCount} item{otherStationCount > 1 ? 's' : ''} assigned to other stations (multi-station order tracking active)
            </div>
          )}
        </div>
      </div>

      {/* Bottom Action Footer */}
      <div className="border-t border-[#DCE8DF] bg-[#F4F8F5]/60 p-3.5">
        <TicketActions
          orderStatus={order.orderStatus}
          isUpdating={isUpdating}
          onUpdateStatus={(newStatus) => onUpdateStatus(order._id, newStatus)}
          onViewDetails={() => onViewDetails?.(order)}
          canAcceptOrder={canAcceptOrder}
          canUpdateStatus={canUpdateStatus}
        />
      </div>
    </article>
  );
}
