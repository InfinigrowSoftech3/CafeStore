import { AlertTriangle, Clock, MessageSquareText, ShoppingBag, Utensils } from 'lucide-react';
import OrderItemRow from './OrderItemRow';
import TicketActions from './TicketActions';
import KDSStatusBadge from './KDSStatusBadge';
import {
  formatElapsedTimer,
  formatOrderCode,
  formatOrderTime,
  ORDER_TYPE_META,
  resolveItemStation,
  STATION_META,
} from '../../utils/kdsConstants';

export function KitchenOrderCard({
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
    ? { label: 'Delayed Priority', badgeClass: 'bg-red-100 text-[#DC2626] border border-red-200' }
    : hasSpecialNotes || isWarning
    ? { label: 'High Priority', badgeClass: 'bg-amber-100 text-amber-800 border border-amber-200' }
    : { label: 'Normal', badgeClass: 'bg-[#F1F5F9] text-[#64748B] border border-[#E5E7EB]' };

  const orderTypeMeta =
    ORDER_TYPE_META[order.orderType] ||
    (order.tableNumber > 0 ? ORDER_TYPE_META.dine_in : ORDER_TYPE_META.takeaway);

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
      className={`flex flex-col justify-between overflow-hidden rounded-[16px] border bg-[var(--color-card,#FFFFFF)] shadow-[0_1px_3px_rgba(17,24,39,0.05)] transition-all duration-150 hover:shadow-[0_8px_20px_-6px_var(--color-primary-shadow,rgba(4,120,87,0.12))] ${
        isDelayed
          ? 'border-[#DC2626] ring-1 ring-red-200'
          : isWarning
          ? 'border-amber-300'
          : 'border-[var(--color-border,#E5E7EB)]'
      }`}
    >
      {/* Card Ticket Header */}
      <div>
        <div
          className={`px-4 py-3 border-b ${
            isDelayed
              ? 'border-red-200 bg-red-50/70'
              : 'border-[var(--color-border,#E5E7EB)] bg-[var(--color-card,#FFFFFF)]'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display text-lg font-bold tracking-tight text-[var(--color-text-primary,#111827)]">
                  {formatOrderCode(order)}
                </span>
                <span className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${priority.badgeClass}`}>
                  {priority.label}
                </span>
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--color-text-secondary,#64748B)]">
                <span className="inline-flex items-center gap-1 font-semibold text-[var(--color-text-primary,#111827)]">
                  {order.tableNumber > 0 ? (
                    <>
                      <Utensils size={11} className="text-[var(--color-primary,#047857)]" />
                      Table {order.tableNumber}
                    </>
                  ) : (
                    <>
                      <ShoppingBag size={11} className="text-[var(--color-primary,#047857)]" />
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
              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums border ${
                isDelayed
                  ? 'bg-red-50 border-red-200 text-[#DC2626]'
                  : isWarning
                  ? 'bg-amber-50 border-amber-200 text-[#D97706]'
                  : 'bg-[var(--color-primary-soft,#DCFCE7)] border-[var(--color-primary-border,#A7F3D0)] text-[var(--color-primary,#047857)]'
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
                  className="rounded-md bg-[var(--color-background,#F8FAF9)] border border-[var(--color-border,#E5E7EB)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary,#334155)]"
                >
                  {STATION_META[st]?.shortLabel || st}
                </span>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <span
                className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${
                  order.paymentStatus === 'paid'
                    ? 'border-[#BBF7D0] bg-[#DCFCE7] text-[#16A34A]'
                    : 'border-amber-200 bg-amber-50 text-amber-800'
                }`}
              >
                {order.paymentMethod === 'razorpay' ? 'ONLINE' : String(order.paymentMethod || 'CASH').toUpperCase()} · {String(order.paymentStatus || 'pending').toUpperCase()}
              </span>
              <KDSStatusBadge status={order.orderStatus} isDelayed={isDelayed} />
            </div>
          </div>
        </div>

        {/* Order-Level Progress & Metadata */}
        <div className="border-b border-[var(--color-border,#E5E7EB)] bg-[var(--color-background,#F8FAF9)] px-4 py-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[var(--color-text-primary,#111827)] truncate">
              {order.customer?.name || 'Walk-in Guest'}
            </span>
            <span className="text-[11px] font-semibold text-[var(--color-primary,#047857)] tabular-nums shrink-0">
              {checkedCount}/{totalItems} ready
            </span>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-border,#E5E7EB)]">
            <div
              className="h-full rounded-full bg-[#16A34A] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {order.notes && (
            <div className="flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900">
              <MessageSquareText size={13} className="mt-0.5 shrink-0 text-[#F59E0B]" />
              <span className="leading-snug">{order.notes}</span>
            </div>
          )}
        </div>

        {/* Item Rows */}
        <div className={`${compact ? 'p-3' : 'p-4'} space-y-2 bg-[var(--color-card,#FFFFFF)]`}>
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
            <div className="rounded-xl border border-dashed border-[var(--color-border-strong,#CBD5E1)] bg-[var(--color-background,#F8FAF9)] px-3 py-2 text-[11px] font-medium text-[var(--color-text-secondary,#64748B)]">
              + {otherStationCount} item{otherStationCount > 1 ? 's' : ''} assigned to other stations (multi-station order tracking active)
            </div>
          )}
        </div>
      </div>

      {/* Bottom Action Footer */}
      <div className="border-t border-[var(--color-border,#E5E7EB)] bg-[var(--color-background,#F8FAF9)] p-3.5">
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

export default KitchenOrderCard;
