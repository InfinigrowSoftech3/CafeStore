import { CheckCircle2, Flame, Loader2, Square } from 'lucide-react';
import { STATION_META } from '../../utils/kdsConstants';

const ITEM_STATUS_NEXT = {
  pending: { next: 'preparing', label: 'Prep', badge: 'New', badgeClass: 'bg-theme-warning-bg text-theme-warning-text border-theme-warning-border' },
  accepted: { next: 'preparing', label: 'Start Prep', badge: 'Accepted', badgeClass: 'bg-theme-info-bg text-theme-info-text border-theme-info-border' },
  preparing: { next: 'ready', label: 'Mark Ready', badge: 'Preparing', badgeClass: 'bg-theme-primary-subtle text-theme-primary-text border-theme-primary-border' },
  ready: { next: 'preparing', label: 'Undo', badge: 'Ready', badgeClass: 'bg-theme-success-bg text-theme-success-text border-theme-success-border' },
  completed: { next: null, label: null, badge: 'Served', badgeClass: 'bg-theme-surface-muted text-theme-text-secondary border-theme-border' },
  cancelled: { next: null, label: null, badge: 'Cancelled', badgeClass: 'bg-theme-danger-bg text-theme-danger-text border-theme-danger-border' },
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
          ? 'border-theme-success-border bg-theme-success-bg'
          : dimmed
          ? 'border-theme-border bg-theme-background opacity-65 hover:opacity-100'
          : 'border-theme-border bg-theme-surface hover:border-theme-primary'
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
          <Loader2 size={17} className="animate-spin text-theme-primary" />
        ) : isItemDone ? (
          <CheckCircle2 size={17} className="text-theme-success" />
        ) : itemStatus === 'preparing' ? (
          <Flame size={17} className="text-theme-warning" />
        ) : (
          <Square size={17} className="text-theme-text-secondary" />
        )}
      </button>

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-start justify-between gap-2">
          <div className={`min-w-0 text-sm font-semibold text-theme-text-primary leading-snug ${isItemDone ? 'line-through opacity-75' : ''}`}>
            <span
              className={`mr-1.5 inline-flex items-center rounded-md border px-1.5 py-0.5 text-xs font-extrabold tabular-nums ${
                isItemDone
                  ? 'border-theme-success-border bg-theme-success-bg text-theme-success-text'
                  : 'border-theme-warning-border bg-theme-warning-bg text-theme-warning-text'
              }`}
            >
              {item.quantity}x
            </span>
            <span>{item.name}</span>
            {item.variant?.name && (
              <span className="ml-1 text-xs font-medium text-theme-text-secondary">
                ({item.variant.name})
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <span className="rounded-md border border-theme-primary-border bg-theme-primary-subtle px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-theme-primary-text">
              {stationShort}
            </span>
          </div>
        </div>

        {!compact && item.description && (
          <p className="text-xs text-theme-text-secondary line-clamp-2 leading-relaxed">
            {item.description}
          </p>
        )}

        {item.addons?.length > 0 && (
          <div className="text-[11px] font-medium text-theme-primary-text">
            + {item.addons.map((a) => a.name).join(', ')}
          </div>
        )}

        {item.specialInstructions && (
          <div className="inline-block rounded-md border border-theme-warning-border bg-theme-warning-bg px-2 py-0.5 text-[11px] font-semibold text-theme-warning-text">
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
                  className="rounded-md border border-theme-border bg-theme-surface px-2 py-0.5 text-[10px] font-bold text-theme-primary-text hover:bg-theme-primary-subtle cursor-pointer"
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
                    ? 'border border-theme-success-border bg-theme-success-bg text-theme-success-text hover:brightness-95'
                    : itemStatus === 'ready'
                    ? 'border border-theme-border bg-theme-surface text-theme-text-secondary hover:text-theme-text-primary'
                    : 'bg-theme-primary text-theme-primary-foreground hover:bg-theme-primary-hover'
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
