import { Bell, CheckCircle2, Flame, Loader2, RotateCcw } from 'lucide-react';

export default function TicketActions({ orderStatus, isUpdating, onUpdateStatus }) {
  if (['pending', 'confirmed'].includes(orderStatus)) {
    return (
      <button
        type="button"
        disabled={isUpdating}
        onClick={() => onUpdateStatus('preparing')}
        className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#064E35] px-4 py-2.5 text-sm font-bold text-white shadow-xs transition-all duration-200 hover:bg-[#087443] active:scale-[0.98] disabled:cursor-wait disabled:opacity-60 cursor-pointer"
      >
        {isUpdating ? (
          <Loader2 size={16} className="animate-spin text-white" />
        ) : (
          <Flame size={16} className="text-white" />
        )}
        <span>Start Cooking &rarr;</span>
      </button>
    );
  }

  if (orderStatus === 'preparing') {
    return (
      <button
        type="button"
        disabled={isUpdating}
        onClick={() => onUpdateStatus('ready')}
        className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-4 py-2.5 text-sm font-bold text-white shadow-xs transition-all duration-200 hover:bg-[#087443] active:scale-[0.98] disabled:cursor-wait disabled:opacity-60 cursor-pointer"
      >
        {isUpdating ? (
          <Loader2 size={16} className="animate-spin text-white" />
        ) : (
          <Bell size={16} className="text-white" />
        )}
        <span>Mark Ready</span>
      </button>
    );
  }

  if (orderStatus === 'ready') {
    return (
      <button
        type="button"
        disabled={isUpdating}
        onClick={() => onUpdateStatus('completed')}
        className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#064E35] px-4 py-2.5 text-sm font-bold text-white shadow-xs transition-all duration-200 hover:bg-[#043B27] active:scale-[0.98] disabled:cursor-wait disabled:opacity-60 cursor-pointer"
      >
        {isUpdating ? (
          <Loader2 size={16} className="animate-spin text-white" />
        ) : (
          <CheckCircle2 size={16} className="text-white" />
        )}
        <span>Complete Order</span>
      </button>
    );
  }

  if (orderStatus === 'completed') {
    return (
      <button
        type="button"
        disabled={isUpdating}
        onClick={() => onUpdateStatus('preparing')}
        className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-[#DCE8DF] bg-white px-4 py-2 text-xs font-bold text-[#064E35] transition-all duration-200 hover:border-[#087443]/50 hover:bg-[#DCFCE7]/50 disabled:cursor-wait disabled:opacity-60 cursor-pointer"
      >
        {isUpdating ? (
          <Loader2 size={14} className="animate-spin text-[#064E35]" />
        ) : (
          <RotateCcw size={14} />
        )}
        <span>Reopen Ticket</span>
      </button>
    );
  }

  return null;
}
