import { CheckCircle2 } from 'lucide-react';
import { getStationLabel } from '../../utils/kdsConstants';

export function EmptyOrdersState({ viewFilter, selectedStation, onResetStation, onResetView }) {
  const messages = {
    'all-active': 'All active kitchen tickets have been prepared.',
    new: 'No incoming new orders waiting in the queue.',
    preparing: 'No orders are currently being prepared on stations.',
    ready: 'No orders are waiting for pickup or service.',
    delayed: 'Great pace — zero delayed orders right now.',
  };

  return (
    <div className="col-span-full flex flex-col items-center justify-center rounded-[20px] border border-theme-border bg-theme-surface px-6 py-14 text-center shadow-[0_1px_3px_rgba(17,24,39,0.04)]">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-theme-primary-subtle text-theme-primary-text border border-theme-primary-border">
        <CheckCircle2 size={26} />
      </div>
      <h2 className="font-display text-lg font-bold text-theme-text-primary">
        No tickets in {selectedStation === 'ALL' ? 'this view' : getStationLabel(selectedStation)}
      </h2>
      <p className="mt-1 max-w-sm text-xs font-medium text-theme-text-secondary">
        {messages[viewFilter] || messages['all-active']}
      </p>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        {selectedStation !== 'ALL' && onResetStation && (
          <button
            type="button"
            onClick={onResetStation}
            className="rounded-xl border border-theme-primary-border bg-theme-primary-subtle px-4 py-2 text-xs font-semibold text-theme-primary-text transition hover:brightness-95 cursor-pointer"
          >
            Show All Stations
          </button>
        )}
        {viewFilter !== 'all-active' && onResetView && (
          <button
            type="button"
            onClick={onResetView}
            className="rounded-xl border border-theme-border bg-theme-surface px-4 py-2 text-xs font-semibold text-theme-text-primary transition hover:bg-theme-primary-subtle hover:text-theme-primary-text cursor-pointer"
          >
            View All Active Orders
          </button>
        )}
      </div>
    </div>
  );
}

export default EmptyOrdersState;
