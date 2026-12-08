import { CheckCircle2, Flame, Loader2, Square } from 'lucide-react';
import { STATION_META } from '../../utils/kdsConstants';

const ITEM_STATUS_NEXT = {
  pending: { next: 'preparing', label: 'Prep', badge: 'New', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  accepted: { next: 'preparing', label: 'Start Prep', badge: 'Accepted', badgeClass: 'bg-sky-50 text-sky-800 border-sky-200' },
  preparing: { next: 'ready', label: 'Mark Ready', badge: 'Preparing', badgeClass: 'bg-[#DCFCE7] text-[#065F46] border-[#86EFAC]' },
  ready: { next: 'preparing', label: 'Undo', badge: 'Ready', badgeClass: 'bg-[#064E35] text-white border-[#064E35]' },
  completed: { next: null, label: null, badge: 'Served', badgeClass: 'bg-slate-100 text-slate-600 border-slate-200' },
  cancelled: { next: null, label: null, badge: 'Cancelled', badgeClass: 'bg-red-50 text-red-700 border-red-200' },
};

export default function OrderItemRow({
  item,
  resolvedStation = 'KITCHEN',
  isChecked,
  isUpdating = false,
  canUpdateStatus = true,
  onToggle,
  onUpdateItemStatus,
  compact = false,
  dimmed = false,
}) {
  const stationShort = STATION_META[resolvedStation]?.shortLabel || resolvedStation;
  const itemStatus = item?.status || (isChecked ? 'ready' : 'pending');
  const statusMeta = ITEM_STATUS_NEXT[itemStatus] || ITEM_STATUS_NEXT.pending;
  const isItemDone = ['ready', 'completed'].includes(itemStatus) || isChecked;

  const handleAction = (e) => {
    e.stopPropagation();
    if (isUpdating) return;
    if (onUpdateItemStatus && statusMeta.next) {
      onUpdateItemStatus(statusMeta.next);
    } else if (onToggle) {
      onToggle();
    }
  };

  return (
    <div
      className={`w-full text-left rounded-xl border ${compact ? 'p-2.5' : 'p-3'} transition-all duration-200 flex items-start gap-2.5 select-none ${
        isItemDone
          ? 'border-[#86EFAC]/70 bg-[#ECFDF5]/60'
          : dimmed
          ? 'border-[#DCE8DF]/70 bg-[#F8FAFC] opacity-65 hover:opacity-100'
          : 'border-[#DCE8DF] bg-white hover:border-[#087443]/40'
      }`}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={isItemDone}
        disabled={isUpdating || (!canUpdateStatus && !onToggle)}
        onClick={handleAction}
        title={statusMeta.label || 'Item status'}
        className="mt-0.5 shrink-0 cursor-pointer disabled:cursor-wait"
      >
        {isUpdating ? (
          <Loader2 size={17} className="animate-spin text-[#087443]" />
        ) : isItemDone ? (
          <CheckCircle2 size={17} className="text-[#16A34A]" />
        ) : itemStatus === 'preparing' ? (
          <Flame size={17} className="text-amber-500" />
        ) : (
          <Square size={17} className="text-[#64748B]" />
        )}
      </button>

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-start justify-between gap-2">
          <div className={`min-w-0 text-sm font-semibold text-[#102A20] leading-snug ${isItemDone ? 'line-through opacity-75' : ''}`}>
            <span
              className={`mr-1.5 inline-flex items-center rounded-md px-1.5 py-0.5 text-xs font-extrabold tabular-nums ${
                isItemDone
                  ? 'bg-[#DCFCE7] text-[#16A34A]'
                  : 'bg-amber-50 text-[#D97706] border border-amber-200/80'
              }`}
            >
              {item.quantity}x
            </span>
            <span>{item.name}</span>
            {item.variant?.name && (
              <span className="ml-1 text-xs font-medium text-[#64748B]">
                ({item.variant.name})
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <span className="rounded-md border border-[#22C55E]/25 bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#064E35]">
              {stationShort}
            </span>
          </div>
        </div>

        {!compact && item.description && (
          <p className="text-xs text-[#64748B] line-clamp-2 leading-relaxed">
            {item.description}
          </p>
        )}

        {item.addons?.length > 0 && (
          <div className="text-[11px] font-medium text-[#087443]">
            + {item.addons.map((a) => a.name).join(', ')}
          </div>
        )}

        {item.specialInstructions && (
          <div className="inline-block rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
            Note: &ldquo;{item.specialInstructions}&rdquo;
          </div>
        )}

        {/* Item-level Status & Quick Action Bar */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <span className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${statusMeta.badgeClass}`}>
            {statusMeta.badge}
          </span>

          {canUpdateStatus && onUpdateItemStatus && statusMeta.next && (
            <div className="flex items-center gap-1">
              {itemStatus === 'pending' && (
                <button
                  type="button"
                  disabled={isUpdating}
                  onClick={(e) => {
                    e.stopPropagation();
                    onUpdateItemStatus('accepted');
                  }}
                  className="rounded-md border border-[#DCE8DF] bg-white px-2 py-0.5 text-[10px] font-bold text-[#064E35] hover:bg-[#DCFCE7]/50 cursor-pointer"
                >
                  Accept
                </button>
              )}
              <button
                type="button"
                disabled={isUpdating}
                onClick={handleAction}
                className={`rounded-md px-2 py-0.5 text-[10px] font-bold transition cursor-pointer ${
                  itemStatus === 'preparing'
                    ? 'bg-[#16A34A] text-white hover:bg-[#15803D]'
                    : itemStatus === 'ready'
                    ? 'border border-[#DCE8DF] bg-white text-[#64748B] hover:text-[#102A20]'
                    : 'bg-[#064E35] text-white hover:bg-[#087443]'
                }`}
              >
                {statusMeta.label}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
