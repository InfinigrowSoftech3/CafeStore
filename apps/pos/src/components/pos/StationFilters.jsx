import React from 'react';
import { CakeSlice, ChefHat, Coffee, Croissant, LayoutGrid } from 'lucide-react';

const STATION_META = {
  ALL: { label: 'ALL', icon: LayoutGrid },
  KITCHEN: { label: 'KITCHEN', icon: ChefHat },
  BAR: { label: 'BAR', icon: Coffee },
  BAKERY: { label: 'BAKERY', icon: Croissant },
  DESSERT: { label: 'DESSERT', icon: CakeSlice },
};

export default function StationFilters({
  stations = ['ALL', 'KITCHEN', 'BAR', 'BAKERY', 'DESSERT'],
  selectedStation = 'ALL',
  onSelectStation,
}) {
  return (
    <div
      role="group"
      aria-label="Kitchen station filters"
      className="flex items-center gap-1.5 overflow-x-auto pos-scrollbar py-0.5 shrink-0"
    >
      {stations.map((station) => {
        const meta = STATION_META[station] || { label: station, icon: ChefHat };
        const Icon = meta.icon;
        const isSelected = selectedStation === station;

        return (
          <button
            key={station}
            type="button"
            onClick={() => onSelectStation(station)}
            aria-pressed={isSelected}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-all duration-150 touch-press min-h-[40px] cursor-pointer ${
              isSelected
                ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-primary-foreground,#FFFFFF)] shadow-xs'
                : 'border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] text-[var(--color-text-primary,#111827)] hover:border-[var(--color-primary-border)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary)]'
            }`}
          >
            <Icon
              size={14}
              className={isSelected ? 'text-[var(--color-primary-foreground,#FFFFFF)]' : 'text-[var(--sidebar-icon,#334155)]'}
            />
            <span>{meta.label}</span>
          </button>
        );
      })}
    </div>
  );
}
