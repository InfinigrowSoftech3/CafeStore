import { AlertTriangle, BellRing, CheckCircle2, Flame, Layers } from 'lucide-react';

export default function KDSStatistics({ counts, delayedMinutes = 20, compact = false }) {
  const cards = [
    {
      id: 'totalActive',
      label: 'Total Active Orders',
      value: counts.totalActive,
      sublabel: 'In kitchen queue',
      icon: Layers,
      cardClass: 'border-[#DCE8DF] bg-white',
      iconWrapClass: 'bg-[#ECFDF5] text-[#064E35]',
      valueClass: 'text-[#102A20]',
    },
    {
      id: 'newOrders',
      label: 'New Orders',
      value: counts.newOrders,
      sublabel: 'Awaiting prep start',
      icon: BellRing,
      cardClass: counts.newOrders > 0 ? 'border-amber-200 bg-amber-50/50' : 'border-[#DCE8DF] bg-white',
      iconWrapClass: 'bg-amber-100 text-amber-700',
      valueClass: 'text-amber-900',
    },
    {
      id: 'preparing',
      label: 'Currently Preparing',
      value: counts.preparing,
      sublabel: 'Active on stations',
      icon: Flame,
      cardClass: 'border-[#A7F3D0] bg-[#ECFDF5]/60',
      iconWrapClass: 'bg-[#DCFCE7] text-[#087443]',
      valueClass: 'text-[#064E35]',
    },
    {
      id: 'ready',
      label: 'Ready for Pickup',
      value: counts.ready,
      sublabel: 'Awaiting serve / handoff',
      icon: CheckCircle2,
      cardClass: 'border-[#86EFAC] bg-[#DCFCE7]/50',
      iconWrapClass: 'bg-[#16A34A] text-white',
      valueClass: 'text-[#166534]',
    },
    {
      id: 'delayed',
      label: 'Delayed Orders',
      value: counts.delayed,
      sublabel: `Exceeding ${delayedMinutes}m target`,
      icon: AlertTriangle,
      cardClass: counts.delayed > 0 ? 'border-red-300 bg-red-50' : 'border-[#DCE8DF] bg-white',
      iconWrapClass: counts.delayed > 0 ? 'bg-red-600 text-white' : 'bg-red-50 text-red-500',
      valueClass: counts.delayed > 0 ? 'text-red-700' : 'text-[#102A20]',
    },
  ];

  return (
    <section aria-label="Live kitchen summary statistics">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.id}
              className={`rounded-2xl border ${compact ? 'p-3' : 'p-4'} shadow-xs transition-all duration-200 ${card.cardClass}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  {card.label}
                </span>
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${card.iconWrapClass}`}>
                  <Icon size={16} />
                </span>
              </div>
              <div className={`mt-2 font-display text-2xl font-extrabold tabular-nums ${card.valueClass}`}>
                {card.value}
              </div>
              <p className="mt-0.5 text-[11px] font-medium text-[#64748B]">
                {card.sublabel}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
