import { CheckCircle2 } from 'lucide-react';

export default function KDSEmptyState({ viewFilter, selectedStation, onResetStation }) {
  const message =
    viewFilter === 'active'
      ? 'All kitchen tickets have been prepared and served.'
      : viewFilter === 'ready'
      ? 'No tickets are currently waiting for pickup or service.'
      : 'No completed tickets logged in this session.';

  return (
    <div className="col-span-full flex flex-col items-center justify-center rounded-[20px] border border-[#DCE8DF] bg-white px-6 py-16 text-center shadow-xs">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#16A34A]">
        <CheckCircle2 size={26} />
      </div>
      <h2 className="font-display text-lg font-extrabold text-[#102A20]">
        No tickets in this view
      </h2>
      <p className="mt-1 max-w-sm text-xs font-medium text-[#64748B]">
        {message}
      </p>
      {selectedStation !== 'ALL' && onResetStation && (
        <button
          type="button"
          onClick={onResetStation}
          className="mt-4 rounded-xl border border-[#087443]/30 bg-[#DCFCE7]/50 px-4 py-2 text-xs font-bold text-[#064E35] transition hover:bg-[#DCFCE7] cursor-pointer"
        >
          Show All Stations
        </button>
      )}
    </div>
  );
}
