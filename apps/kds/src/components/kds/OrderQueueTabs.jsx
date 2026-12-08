import { AlertTriangle, Bell, BellRing, Flame, Layers, Search, X } from 'lucide-react';

export default function OrderQueueTabs({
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
        className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none"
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
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition-all duration-200 cursor-pointer ${
                isSelected
                  ? tab.id === 'delayed'
                    ? 'border-red-600 bg-red-600 text-white shadow-xs'
                    : 'border-[#064E35] bg-[#064E35] text-white shadow-xs'
                  : tab.danger
                  ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                  : 'border-[#DCE8DF] bg-white text-[#064E35] hover:border-[#087443]/40 hover:bg-[#DCFCE7]/40'
              }`}
            >
              <Icon
                size={14}
                className={
                  isSelected
                    ? tab.id === 'delayed'
                      ? 'text-white'
                      : 'text-[#22C55E]'
                    : tab.danger
                    ? 'text-red-600'
                    : 'text-[#087443]'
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
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]"
        />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onChangeSearch(e.target.value)}
          placeholder="Search order # or table..."
          className="h-9 w-full rounded-xl border border-[#DCE8DF] bg-white pl-8 pr-8 text-xs font-medium text-[#102A20] placeholder:text-[#94A3B8] focus:border-[#087443] focus:outline-none"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onChangeSearch('')}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#102A20] cursor-pointer"
          >
            <X size={13} />
          </button>
        )}
      </div>
    </div>
  );
}
