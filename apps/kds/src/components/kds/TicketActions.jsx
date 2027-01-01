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
              className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] px-3 py-2 text-xs font-semibold text-[var(--color-text-primary,#111827)] transition-colors duration-150 hover:border-[var(--color-primary-border)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary)] disabled:cursor-wait disabled:opacity-60 cursor-pointer"
            >
              {isUpdating ? (
                <Loader2 size={14} className="animate-spin text-[var(--color-primary)]" />
              ) : (
                <Check size={14} className="text-[var(--color-primary)]" />
              )}
              <span>Accept Order</span>
            </button>
          )}
          {canUpdateStatus && (
            <button
              type="button"
              disabled={isUpdating}
              onClick={() => onUpdateStatus('preparing')}
              className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--color-primary)] px-3 py-2 text-xs font-semibold text-[var(--color-primary-foreground,#FFFFFF)] shadow-xs transition-colors duration-150 hover:bg-[var(--color-primary-hover)] disabled:cursor-wait disabled:opacity-60 cursor-pointer"
            >
              {isUpdating ? (
                <Loader2 size={14} className="animate-spin text-white" />
              ) : (
                <Flame size={14} className="text-white" />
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
          className="flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-4 py-2 text-xs font-semibold text-[var(--color-primary-foreground,#FFFFFF)] shadow-xs transition-colors duration-150 hover:bg-[var(--color-primary-hover)] disabled:cursor-wait disabled:opacity-60 cursor-pointer"
        >
          {isUpdating ? (
            <Loader2 size={15} className="animate-spin text-white" />
          ) : (
            <Flame size={15} className="text-white" />
          )}
          <span>Start Preparing</span>
        </button>
      )}

      {orderStatus === 'preparing' && canUpdateStatus && (
        <button
          type="button"
          disabled={isUpdating}
          onClick={() => onUpdateStatus('ready')}
          className="flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-4 py-2 text-xs font-semibold text-[var(--color-primary-foreground,#FFFFFF)] shadow-xs transition-colors duration-150 hover:bg-[var(--color-primary-hover)] disabled:cursor-wait disabled:opacity-60 cursor-pointer"
        >
          {isUpdating ? (
            <Loader2 size={15} className="animate-spin text-white" />
          ) : (
            <Bell size={15} className="text-white" />
          )}
          <span>Mark Ready</span>
        </button>
      )}

      {orderStatus === 'ready' && canUpdateStatus && (
        <button
          type="button"
          disabled={isUpdating}
          onClick={() => onUpdateStatus('completed')}
          className="flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--color-primary-hover)] px-4 py-2 text-xs font-semibold text-[var(--color-primary-foreground,#FFFFFF)] shadow-xs transition-colors duration-150 hover:bg-[var(--color-primary)] disabled:cursor-wait disabled:opacity-60 cursor-pointer"
        >
          {isUpdating ? (
            <Loader2 size={15} className="animate-spin text-white" />
          ) : (
            <CheckCircle2 size={15} className="text-white" />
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
          className="flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-semibold text-[#334155] transition-colors duration-150 hover:border-[#A7F3D0] hover:bg-[#ECFDF5] hover:text-[#047857] cursor-pointer"
        >
          <Eye size={15} />
          <span className="hidden sm:inline">Details</span>
        </button>
      )}
    </div>
  );
}
