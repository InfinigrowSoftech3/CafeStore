import { Bell, CheckCheck, Flame } from 'lucide-react';

export default function OrderQueueTabs({ viewFilter, onChangeView, counts }) {
  const tabs = [
    {
      id: 'active',
      label: 'Active Queue',
      count: counts.active,
      icon: Flame,
    },
    {
      id: 'ready',
      label: 'Ready to Serve',
      count: counts.ready,
      icon: Bell,
    },
    {
      id: 'history',
      label: 'Completed History',
      count: counts.history,
      icon: CheckCheck,
    },
  ];

  return (
    <div
      role="tablist"
      aria-label="Order queue views"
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
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition-all duration-200 cursor-pointer ${
              isSelected
                ? 'border-[#064E35] bg-[#064E35] text-white shadow-xs'
                : 'border-[#DCE8DF] bg-white text-[#064E35] hover:border-[#087443]/40 hover:bg-[#DCFCE7]/40'
            }`}
          >
            <Icon
              size={14}
              className={isSelected ? 'text-[#22C55E]' : 'text-[#087443]'}
            />
            <span>
              {tab.label} (<span className="tabular-nums">{tab.count}</span>)
            </span>
          </button>
        );
      })}
    </div>
  );
}
