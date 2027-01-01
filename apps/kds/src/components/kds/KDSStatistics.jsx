import { AlertTriangle, BellRing, CheckCircle2, Flame, Layers } from 'lucide-react';

export function KitchenStatCard({
  label,
  value,
  sublabel,
  icon: Icon,
  cardClass = 'border-[var(--color-border,#E5E7EB)] bg-[var(--color-card,#FFFFFF)]',
  iconWrapClass = 'bg-[var(--color-primary-soft,#DCFCE7)] text-[var(--color-primary,#047857)]',
  valueClass = 'text-[var(--color-text-primary,#111827)]',
  compact = false,
}) {
  return (
    <div
      className={`rounded-[16px] border ${compact ? 'p-3.5' : 'p-4'} shadow-[0_1px_3px_rgba(17,24,39,0.04)] transition-shadow duration-150 hover:shadow-[0_6px_18px_-6px_var(--color-primary-shadow,rgba(4,120,87,0.12))] ${cardClass}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary,#64748B)]">
          {label}
        </span>
        {Icon && (
          <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${iconWrapClass}`}>
            <Icon size={16} />
          </span>
        )}
      </div>
      <div className={`mt-2 font-display text-2xl font-bold tabular-nums ${valueClass}`}>
        {value}
      </div>
      <p className="mt-0.5 text-[11px] font-medium text-[var(--color-text-secondary,#64748B)]">
        {sublabel}
      </p>
    </div>
  );
}

export default function KDSStatistics({ counts, delayedMinutes = 20, compact = false }) {
  const cards = [
    {
      id: 'totalActive',
      label: 'Total Active Orders',
      value: counts.totalActive,
      sublabel: 'In kitchen queue',
      icon: Layers,
      cardClass: 'border-[var(--color-border,#E5E7EB)] bg-[var(--color-card,#FFFFFF)]',
      iconWrapClass: 'bg-[var(--color-primary-soft,#DCFCE7)] text-[var(--color-primary,#047857)]',
      valueClass: 'text-[var(--color-text-primary,#111827)]',
    },
    {
      id: 'newOrders',
      label: 'New Orders',
      value: counts.newOrders,
      sublabel: 'Awaiting prep start',
      icon: BellRing,
      cardClass: 'border-[var(--color-border,#E5E7EB)] bg-[var(--color-card,#FFFFFF)]',
      iconWrapClass: 'bg-amber-100 text-[#D97706]',
      valueClass: 'text-[var(--color-text-primary,#111827)]',
    },
    {
      id: 'preparing',
      label: 'Currently Preparing',
      value: counts.preparing,
      sublabel: 'Active on stations',
      icon: Flame,
      cardClass: 'border-[var(--color-border,#E5E7EB)] bg-[var(--color-card,#FFFFFF)]',
      iconWrapClass: 'bg-[var(--color-primary-soft,#DCFCE7)] text-[var(--color-primary,#047857)]',
      valueClass: 'text-[var(--color-text-primary,#111827)]',
    },
    {
      id: 'ready',
      label: 'Ready for Pickup',
      value: counts.ready,
      sublabel: 'Awaiting serve / handoff',
      icon: CheckCircle2,
      cardClass: 'border-[var(--color-border,#E5E7EB)] bg-[var(--color-card,#FFFFFF)]',
      iconWrapClass: 'bg-[#DCFCE7] text-[#16A34A]',
      valueClass: 'text-[var(--color-text-primary,#111827)]',
    },
    {
      id: 'delayed',
      label: 'Delayed Orders',
      value: counts.delayed,
      sublabel: `Exceeding ${delayedMinutes}m target`,
      icon: AlertTriangle,
      cardClass: counts.delayed > 0 ? 'border-red-200 bg-[var(--color-card,#FFFFFF)]' : 'border-[var(--color-border,#E5E7EB)] bg-[var(--color-card,#FFFFFF)]',
      iconWrapClass: 'bg-red-50 text-[#DC2626]',
      valueClass: counts.delayed > 0 ? 'text-[#DC2626]' : 'text-[var(--color-text-primary,#111827)]',
    },
  ];

  return (
    <section aria-label="Live kitchen summary statistics">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {cards.map((card) => (
          <KitchenStatCard
            key={card.id}
            label={card.label}
            value={card.value}
            sublabel={card.sublabel}
            icon={card.icon}
            cardClass={card.cardClass}
            iconWrapClass={card.iconWrapClass}
            valueClass={card.valueClass}
            compact={compact}
          />
        ))}
      </div>
    </section>
  );
}
