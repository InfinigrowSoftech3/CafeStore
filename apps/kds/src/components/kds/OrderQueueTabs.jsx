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
                    ? 'border-theme-danger bg-theme-danger-bg text-theme-danger-text shadow-xs'
                    : 'border-theme-primary bg-theme-primary text-theme-primary-foreground shadow-xs'
                  : tab.danger
                  ? 'border-theme-danger-border bg-theme-surface text-theme-danger-text hover:bg-theme-danger-bg'
                  : 'border-theme-border bg-theme-surface text-theme-text-primary hover:border-theme-primary-border hover:bg-theme-primary-subtle hover:text-theme-primary-text'
              }`}
            >
              <Icon
                size={14}
                className={
                  isSelected
                    ? tab.id === 'delayed'
                      ? 'text-theme-danger-text'
                      : 'text-theme-primary-foreground'
                    : tab.danger
                    ? 'text-theme-danger-text'
                    : 'text-theme-text-secondary'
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
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-theme-text-secondary"
        />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onChangeSearch(e.target.value)}
          placeholder="Search order #, table, guest..."
          className="h-9 w-full rounded-xl border border-theme-input-border bg-theme-input-bg pl-8 pr-8 text-xs font-medium text-theme-text-primary placeholder:text-[var(--theme-input-placeholder)] focus:border-theme-primary focus:ring-2 focus:ring-[var(--theme-focus-ring)] focus:outline-none transition"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onChangeSearch('')}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-theme-text-secondary hover:text-theme-primary-text cursor-pointer"
          >
            <X size={13} />
          </button>
        )}
      </div>
    </div>
  );
}

export default OrderStatusFilter;
