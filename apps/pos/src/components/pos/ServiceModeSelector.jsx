import React from 'react';
import { Bike, ShoppingBag, UtensilsCrossed, Zap } from 'lucide-react';

export const SERVICE_MODES = [
  { id: 'counter', label: 'Counter', icon: Zap },
  { id: 'dine_in', label: 'Dine-in', icon: UtensilsCrossed },
  { id: 'takeaway', label: 'Takeaway', icon: ShoppingBag },
  { id: 'delivery', label: 'Delivery', icon: Bike },
];

export function ServiceModeButton({ mode, isActive, onClick, compact = false }) {
  const Icon = mode.icon;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isActive}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border font-semibold transition-all duration-150 touch-press cursor-pointer ${
        compact ? 'px-2.5 py-1.5 text-xs min-h-[36px]' : 'px-3.5 py-1.5 text-xs min-h-[36px]'
      } ${
        isActive
          ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-primary-foreground,#FFFFFF)] shadow-xs'
          : 'border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] text-[var(--sidebar-icon,#334155)] hover:border-[var(--color-primary-border)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary)]'
      }`}
    >
      <Icon
        size={14}
        className={isActive ? 'text-[var(--color-primary-foreground,#FFFFFF)]' : 'text-[var(--sidebar-icon,#334155)]'}
      />
      <span>{mode.label}</span>
    </button>
  );
}

export default function ServiceModeSelector({
  orderType = 'counter',
  onSelectMode,
  tableNumber = '',
  onOpenTables,
  compact = false,
}) {
  return (
    <div className="flex items-center gap-1.5 overflow-x-auto pos-scrollbar">
      {SERVICE_MODES.map((mode) => (
        <ServiceModeButton
          key={mode.id}
          mode={mode}
          isActive={orderType === mode.id}
          onClick={() => onSelectMode(mode.id)}
          compact={compact}
        />
      ))}

      {orderType === 'dine_in' && onOpenTables && (
        <button
          type="button"
          onClick={onOpenTables}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all duration-150 touch-press min-h-[36px] cursor-pointer ${
            tableNumber
              ? 'border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
              : 'border-amber-300 bg-amber-50 text-amber-800'
          }`}
        >
          <UtensilsCrossed size={13} />
          <span>{tableNumber ? `Table ${tableNumber}` : 'Assign Table *'}</span>
        </button>
      )}
    </div>
  );
}
