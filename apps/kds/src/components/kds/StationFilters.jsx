import { Lock } from 'lucide-react';
import { KDS_STATIONS } from '../../utils/kdsConstants';

export function KitchenStationFilter({
  selectedStation,
  onSelectStation,
  stationCounts = {},
  canSwitchStation = true,
}) {
  return (
    <div
      role="group"
      aria-label="Kitchen station filters"
      className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] px-3 py-2 shadow-[0_1px_2px_rgba(17,24,39,0.03)]"
    >
      <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-secondary,#64748B)] px-1">
        Station:
      </span>

      {KDS_STATIONS.map((station) => {
        const isActive = selectedStation === station.id;
        const count = stationCounts[station.id] ?? 0;
        const disabled = !canSwitchStation && !isActive;

        return (
          <button
            key={station.id}
            type="button"
            disabled={disabled}
            onClick={() => canSwitchStation && onSelectStation(station.id)}
            aria-pressed={isActive}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors duration-150 border ${
              isActive
                ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-primary-foreground,#FFFFFF)] shadow-xs cursor-pointer'
                : disabled
                ? 'border-[var(--color-border,#E5E7EB)] bg-[var(--button-disabled-background,#F1F5F9)] text-[var(--color-text-secondary,#94A3B8)] cursor-not-allowed'
                : 'border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] text-[var(--sidebar-icon,#334155)] hover:border-[var(--color-primary-border)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary)] cursor-pointer'
            }`}
          >
            <span>{station.shortLabel}</span>
            <span
              className={`inline-flex h-4 min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-bold tabular-nums ${
                isActive
                  ? 'bg-white/20 text-white'
                  : 'bg-[var(--color-surface-secondary,#F1F5F9)] text-[var(--color-text-secondary,#64748B)]'
              }`}
            >
              {count}
            </span>
          </button>
        );
      })}

      {!canSwitchStation && (
        <span className="ml-auto inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B] px-2">
          <Lock size={11} />
          Station locked to role
        </span>
      )}
    </div>
  );
}

export default KitchenStationFilter;
