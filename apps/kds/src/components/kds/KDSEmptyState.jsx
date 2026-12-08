import { CheckCircle2 } from 'lucide-react';
import { getStationLabel } from '../../utils/kdsConstants';

export default function KDSEmptyState({ viewFilter, selectedStation, onResetStation, onResetView }) {
  const messages = {
    'all-active': 'All active kitchen tickets have been prepared.',
    new: 'No incoming new orders waiting in the queue.',
    preparing: 'No orders are currently being prepared on stations.',
    ready: 'No orders are waiting for pickup or service.',
    delayed: 'Great pace — zero delayed orders right now.',
  };

  return (
    <div className="col-span-full flex flex-col items-center justify-center rounded-[20px] border border-[#DCE8DF] bg-white px-6 py-14 text-center shadow-xs">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#16A34A]">
        <CheckCircle2 size={26} />
      </div>
      <h2 className="font-display text-lg font-extrabold text-[#102A20]">
        No tickets in {selectedStation === 'ALL' ? 'this view' : getStationLabel(selectedStation)}
      </h2>
      <p className="mt-1 max-w-sm text-xs font-medium text-[#64748B]">
        {messages[viewFilter] || messages['all-active']}
      </p>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        {selectedStation !== 'ALL' && onResetStation && (
          <button
            type="button"
            onClick={onResetStation}
            className="rounded-xl border border-[#087443]/30 bg-[#DCFCE7]/50 px-4 py-2 text-xs font-bold text-[#064E35] transition hover:bg-[#DCFCE7] cursor-pointer"
          >
            Show All Stations
          </button>
        )}
        {viewFilter !== 'all-active' && onResetView && (
          <button
            type="button"
            onClick={onResetView}
            className="rounded-xl border border-[#DCE8DF] bg-white px-4 py-2 text-xs font-bold text-[#102A20] transition hover:bg-[#F4F8F5] cursor-pointer"
          >
            View All Active Orders
          </button>
        )}
      </div>
    </div>
  );
}
