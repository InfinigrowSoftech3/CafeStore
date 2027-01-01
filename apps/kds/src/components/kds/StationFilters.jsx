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
      className="flex flex-wrap items-center gap-2 rounded-2xl border border-theme-border bg-theme-surface px-3 py-2 shadow-[0_1px_2px_rgba(17,24,39,0.03)]"
    >
      <span className="text-[11px] font-bold uppercase tracking-wider text-theme-text-secondary px-1">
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
                ? 'border-theme-primary bg-theme-primary text-theme-primary-foreground shadow-xs cursor-pointer'
                : disabled
                ? 'border-theme-border bg-theme-surface-muted text-theme-text-muted cursor-not-allowed'
                : 'border-theme-border bg-theme-surface text-theme-text-secondary hover:border-theme-primary-border hover:bg-theme-primary-subtle hover:text-theme-primary-text cursor-pointer'
            }`}
          >
            <span>{station.shortLabel}</span>
            <span
              className={`inline-flex h-4 min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-bold tabular-nums ${
                isActive
                  ? 'bg-white/20 text-theme-primary-foreground'
                  : 'bg-theme-surface-muted text-theme-text-secondary'
              }`}
            >
              {count}
            </span>
          </button>
        );
      })}

      {!canSwitchStation && (
        <span className="ml-auto inline-flex items-center gap-1 text-[11px] font-medium text-theme-text-secondary px-2">
          <Lock size={11} />
          Station locked to role
        </span>
      )}
    </div>
  );
}

export default KitchenStationFilter;
