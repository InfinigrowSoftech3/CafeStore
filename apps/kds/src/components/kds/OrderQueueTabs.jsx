import { AlertTriangle, Bell, BellRing, Flame, Layers, Search, X } from 'lucide-react';

export function OrderStatusFilter({
  viewFilter,
  onChangeView,
  counts,
  searchQuery,
  onChangeSearch,
}) {
  const tabs = [
    { id: 'all-active', label: 'All Active', count: counts.totalActive, icon: Layers },
    { id: 'new', label: 'New Orders', count: counts.newOrders, icon: BellRing },
    { id: 'preparing', label: 'Preparing', count: counts.preparing, icon: Flame },
    { id: 'ready', label: 'Ready', count: counts.ready, icon: Bell },
    { id: 'delayed', label: 'Delayed', count: counts.delayed, icon: AlertTriangle, danger: counts.delayed > 0 },
  ];

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div
        role="tablist"
        aria-label="Kitchen order sections"
        className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isSelected = viewFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => onChangeView(tab.id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all duration-150 cursor-pointer ${
                isSelected
                  ? tab.id === 'delayed'
                    ? 'border-[#DC2626] bg-[#DC2626] text-white shadow-xs'
                    : 'border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-primary-foreground,#FFFFFF)] shadow-xs'
                  : tab.danger
                  ? 'border-red-200 bg-[var(--color-surface,#FFFFFF)] text-[#DC2626] hover:bg-red-50'
                  : 'border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] text-[var(--color-text-primary,#111827)] hover:border-[var(--color-primary-border)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary)]'
              }`}
            >
              <Icon
                size={14}
                className={
                  isSelected
                    ? 'text-[var(--color-primary-foreground,#FFFFFF)]'
                    : tab.danger
                    ? 'text-[#DC2626]'
                    : 'text-[var(--sidebar-icon,#334155)]'
                }
              />
              <span>
                {tab.label}{' '}
                <span className="tabular-nums opacity-90">({tab.count})</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Quick Order Number / Table Search */}
      <div className="relative w-full lg:w-64 shrink-0">
        <Search
          size={14}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary,#64748B)]"
        />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onChangeSearch(e.target.value)}
          placeholder="Search order #, table, guest..."
          className="h-9 w-full rounded-xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] pl-8 pr-8 text-xs font-medium text-[var(--color-text-primary,#111827)] placeholder:text-[var(--color-text-secondary,#64748B)] focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-focus-ring)] focus:outline-none transition"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onChangeSearch('')}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary,#64748B)] hover:text-[var(--color-primary)] cursor-pointer"
          >
            <X size={13} />
          </button>
        )}
      </div>
    </div>
  );
}

export default OrderStatusFilter;
