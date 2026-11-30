import React from 'react';
import { Bike, ShoppingBag, UtensilsCrossed, Zap } from 'lucide-react';

export const SERVICE_MODES = [
  { id: 'counter', label: 'Counter', icon: Zap },
  { id: 'dine_in', label: 'Dine-in', icon: UtensilsCrossed },
  { id: 'takeaway', label: 'Takeaway', icon: ShoppingBag },
  { id: 'delivery', label: 'Delivery', icon: Bike },
];

export default function ServiceModeSelector({
  orderType = 'counter',
  onSelectMode,
  tableNumber = '',
  onOpenTables,
  compact = false,
}) {
  return (
    <div className="flex items-center gap-1.5 overflow-x-auto pos-scrollbar">
      {SERVICE_MODES.map((mode) => {
        const Icon = mode.icon;
        const isActive = orderType === mode.id;
        return (
          <button
            key={mode.id}
            type="button"
            onClick={() => onSelectMode(mode.id)}
            aria-pressed={isActive}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border font-bold transition-all duration-200 touch-press cursor-pointer ${
              compact ? 'px-2.5 py-1.5 text-xs min-h-[36px]' : 'px-3 py-1.5 text-xs min-h-[38px]'
            } ${
              isActive
                ? 'border-[#064E35] bg-[#064E35] text-white shadow-xs'
                : 'border-[#DCE8DF] bg-white text-[#102A20] hover:border-[#087443]/40 hover:bg-[#DCFCE7]/40'
            }`}
          >
            <Icon
              size={14}
              className={isActive ? 'text-[#22C55E]' : 'text-[#087443]'}
            />
            <span>{mode.label}</span>
          </button>
        );
      })}

      {orderType === 'dine_in' && onOpenTables && (
        <button
          type="button"
          onClick={onOpenTables}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all duration-200 touch-press min-h-[36px] cursor-pointer ${
            tableNumber
              ? 'border-[#22C55E]/40 bg-[#DCFCE7] text-[#064E35]'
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
