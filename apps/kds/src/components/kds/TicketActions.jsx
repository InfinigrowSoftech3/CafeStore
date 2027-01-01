import { Bell, Check, CheckCircle2, Eye, Flame, Loader2 } from 'lucide-react';

export default function TicketActions({
  orderStatus,
  isUpdating,
  onUpdateStatus,
  onViewDetails,
  canAcceptOrder = true,
  canUpdateStatus = true,
}) {
  return (
    <div className="flex items-center gap-2">
      {orderStatus === 'pending' && (
        <>
          {canAcceptOrder && (
            <button
              type="button"
              disabled={isUpdating}
              onClick={() => onUpdateStatus('confirmed')}
              className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-theme-border bg-theme-surface px-3 py-2 text-xs font-semibold text-theme-text-primary transition-colors duration-150 hover:border-theme-primary-border hover:bg-theme-primary-subtle hover:text-theme-primary-text disabled:cursor-wait disabled:opacity-60 cursor-pointer"
            >
              {isUpdating ? (
                <Loader2 size={14} className="animate-spin text-theme-primary-text" />
              ) : (
                <Check size={14} className="text-theme-primary-text" />
              )}
              <span>Accept Order</span>
            </button>
          )}
          {canUpdateStatus && (
            <button
              type="button"
              disabled={isUpdating}
              onClick={() => onUpdateStatus('preparing')}
              className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-theme-primary px-3 py-2 text-xs font-semibold text-theme-primary-foreground shadow-xs transition-colors duration-150 hover:bg-theme-primary-hover disabled:cursor-wait disabled:opacity-60 cursor-pointer"
            >
              {isUpdating ? (
                <Loader2 size={14} className="animate-spin text-theme-primary-foreground" />
              ) : (
                <Flame size={14} className="text-theme-primary-foreground" />
              )}
              <span>Start Preparing</span>
            </button>
          )}
        </>
      )}

      {orderStatus === 'confirmed' && canUpdateStatus && (
        <button
          type="button"
          disabled={isUpdating}
          onClick={() => onUpdateStatus('preparing')}
          className="flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-theme-primary px-4 py-2 text-xs font-semibold text-theme-primary-foreground shadow-xs transition-colors duration-150 hover:bg-theme-primary-hover disabled:cursor-wait disabled:opacity-60 cursor-pointer"
        >
          {isUpdating ? (
            <Loader2 size={15} className="animate-spin text-theme-primary-foreground" />
          ) : (
            <Flame size={15} className="text-theme-primary-foreground" />
          )}
          <span>Start Preparing</span>
        </button>
      )}

      {orderStatus === 'preparing' && canUpdateStatus && (
        <button
          type="button"
          disabled={isUpdating}
          onClick={() => onUpdateStatus('ready')}
          className="flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-theme-primary px-4 py-2 text-xs font-semibold text-theme-primary-foreground shadow-xs transition-colors duration-150 hover:bg-theme-primary-hover disabled:cursor-wait disabled:opacity-60 cursor-pointer"
        >
          {isUpdating ? (
            <Loader2 size={15} className="animate-spin text-theme-primary-foreground" />
          ) : (
            <Bell size={15} className="text-theme-primary-foreground" />
          )}
          <span>Mark Ready</span>
        </button>
      )}

      {orderStatus === 'ready' && canUpdateStatus && (
        <button
          type="button"
          disabled={isUpdating}
          onClick={() => onUpdateStatus('completed')}
          className="flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-theme-primary-hover px-4 py-2 text-xs font-semibold text-theme-primary-foreground shadow-xs transition-colors duration-150 hover:bg-theme-primary disabled:cursor-wait disabled:opacity-60 cursor-pointer"
        >
          {isUpdating ? (
            <Loader2 size={15} className="animate-spin text-theme-primary-foreground" />
          ) : (
            <CheckCircle2 size={15} className="text-theme-primary-foreground" />
          )}
          <span>Mark Served</span>
        </button>
      )}

      {onViewDetails && (
        <button
          type="button"
          onClick={onViewDetails}
          title="View Order Details"
          aria-label="View Order Details"
          className="flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-theme-border bg-theme-surface px-3 py-2 text-xs font-semibold text-theme-text-secondary transition-colors duration-150 hover:border-theme-primary-border hover:bg-theme-primary-subtle hover:text-theme-primary-text cursor-pointer"
        >
          <Eye size={15} />
          <span className="hidden sm:inline">Details</span>
        </button>
      )}
    </div>
  );
}
