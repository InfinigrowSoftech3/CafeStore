import { CakeSlice, ChefHat, Coffee, Croissant, LayoutGrid } from 'lucide-react';

const STATION_META = {
  ALL: { label: 'ALL', icon: LayoutGrid },
  KITCHEN: { label: 'KITCHEN', icon: ChefHat },
  BAR: { label: 'BAR', icon: Coffee },
  BAKERY: { label: 'BAKERY', icon: Croissant },
  DESSERT: { label: 'DESSERT', icon: CakeSlice },
};

export default function StationFilters({
  stations,
  selectedStation,
  onSelectStation,
  stationCounts = {},
}) {
  return (
    <div
      role="group"
      aria-label="Kitchen station filters"
      className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none"
    >
      {stations.map((station) => {
        const meta = STATION_META[station] || { label: station, icon: ChefHat };
        const Icon = meta.icon;
        const isSelected = selectedStation === station;
        const count = stationCounts[station];

        return (
          <button
            key={station}
            type="button"
            onClick={() => onSelectStation(station)}
            aria-pressed={isSelected}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition-all duration-200 cursor-pointer ${
              isSelected
                ? 'border-[#064E35] bg-[#064E35] text-white shadow-xs'
                : 'border-[#DCE8DF] bg-white text-[#102A20] hover:border-[#087443]/40 hover:bg-[#DCFCE7]/50'
            }`}
          >
            <Icon
              size={14}
              className={isSelected ? 'text-[#DCFCE7]' : 'text-[#087443]'}
            />
            <span>{meta.label}</span>
            {typeof count === 'number' && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums leading-none ${
                  isSelected
                    ? 'bg-white/20 text-white'
                    : 'bg-[#F4F8F5] text-[#64748B]'
                }`}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
