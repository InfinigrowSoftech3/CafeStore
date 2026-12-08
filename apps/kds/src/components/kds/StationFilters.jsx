import { Lock } from 'lucide-react';
import { KDS_STATIONS } from '../../utils/kdsConstants';

export default function StationFilters({
  selectedStation,
  onSelectStation,
  stationCounts = {},
  canSwitchStation = true,
}) {
  return (
    <div
      role="group"
      aria-label="Kitchen station filters"
      className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#DCE8DF] bg-white px-3 py-2 shadow-xs"
    >
      <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] px-1">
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
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all duration-200 ${
              isActive
                ? 'bg-[#064E35] text-white shadow-xs cursor-pointer'
                : disabled
                ? 'bg-[#F4F8F5] text-[#94A3B8] cursor-not-allowed'
                : 'bg-[#F4F8F5] text-[#64748B] hover:bg-[#DCFCE7]/50 hover:text-[#064E35] cursor-pointer'
            }`}
          >
            <span>{station.shortLabel}</span>
            <span
              className={`inline-flex h-4 min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-bold tabular-nums ${
                isActive
                  ? 'bg-[#22C55E]/25 text-white'
                  : 'bg-white text-[#64748B]'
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
