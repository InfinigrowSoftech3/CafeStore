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
              className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#064E35] bg-white px-3 py-2 text-xs font-bold text-[#064E35] transition-all duration-200 hover:bg-[#DCFCE7]/60 disabled:cursor-wait disabled:opacity-60 cursor-pointer"
            >
              {isUpdating ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Check size={14} />
              )}
              <span>Accept Order</span>
            </button>
          )}
          {canUpdateStatus && (
            <button
              type="button"
              disabled={isUpdating}
              onClick={() => onUpdateStatus('preparing')}
              className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#064E35] px-3 py-2 text-xs font-bold text-white shadow-xs transition-all duration-200 hover:bg-[#087443] disabled:cursor-wait disabled:opacity-60 cursor-pointer"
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
          className="flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#064E35] px-4 py-2 text-xs font-bold text-white shadow-xs transition-all duration-200 hover:bg-[#087443] disabled:cursor-wait disabled:opacity-60 cursor-pointer"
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
          className="flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-4 py-2 text-xs font-bold text-white shadow-xs transition-all duration-200 hover:bg-[#087443] disabled:cursor-wait disabled:opacity-60 cursor-pointer"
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
          className="flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#064E35] px-4 py-2 text-xs font-bold text-white shadow-xs transition-all duration-200 hover:bg-[#043B27] disabled:cursor-wait disabled:opacity-60 cursor-pointer"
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
          className="flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#DCE8DF] bg-white px-3 py-2 text-xs font-bold text-[#064E35] transition hover:border-[#087443]/40 hover:bg-[#DCFCE7]/40 cursor-pointer"
        >
          <Eye size={15} />
          <span className="hidden sm:inline">Details</span>
        </button>
      )}
    </div>
  );
}
