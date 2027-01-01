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
    <div className="col-span-full flex flex-col items-center justify-center rounded-[20px] border border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] px-6 py-14 text-center shadow-[0_1px_3px_rgba(17,24,39,0.04)]">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-primary-soft)] text-[var(--color-primary)] border border-[var(--color-primary-border)]">
        <CheckCircle2 size={26} />
      </div>
      <h2 className="font-display text-lg font-bold text-[var(--color-text-primary,#111827)]">
        No tickets in {selectedStation === 'ALL' ? 'this view' : getStationLabel(selectedStation)}
      </h2>
      <p className="mt-1 max-w-sm text-xs font-medium text-[var(--color-text-secondary,#64748B)]">
        {messages[viewFilter] || messages['all-active']}
      </p>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        {selectedStation !== 'ALL' && onResetStation && (
          <button
            type="button"
            onClick={onResetStation}
            className="rounded-xl border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] px-4 py-2 text-xs font-semibold text-[var(--color-primary)] transition hover:brightness-95 cursor-pointer"
          >
            Show All Stations
          </button>
        )}
        {viewFilter !== 'all-active' && onResetView && (
          <button
            type="button"
            onClick={onResetView}
            className="rounded-xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] px-4 py-2 text-xs font-semibold text-[var(--color-text-primary,#111827)] transition hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary)] cursor-pointer"
          >
            View All Active Orders
          </button>
        )}
      </div>
    </div>
  );
}

export default EmptyOrdersState;
