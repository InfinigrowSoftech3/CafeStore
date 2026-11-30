import React from 'react';
import { Minus, Plus, Trash2 } from 'lucide-react';

export default function QuantityStepper({
  quantity,
  onIncrease,
  onDecrease,
  min = 1,
  showTrashOnMin = false,
  className = '',
}) {
  const isMin = quantity <= min;

  return (
    <div className={`inline-flex items-center gap-1.5 select-none ${className}`}>
      <button
        type="button"
        onClick={onDecrease}
        aria-label={isMin && showTrashOnMin ? 'Remove item' : 'Decrease quantity'}
        className={`touch-press flex h-8 w-8 items-center justify-center rounded-lg border transition cursor-pointer ${
          isMin && showTrashOnMin
            ? 'border-red-200 bg-red-50 text-[#EF4444] hover:bg-red-100'
            : 'border-[#DCE8DF] bg-white text-[#102A20] hover:border-[#087443] hover:bg-[#DCFCE7]/40'
        }`}
      >
        {isMin && showTrashOnMin ? <Trash2 size={14} /> : <Minus size={14} />}
      </button>

      <span className="w-7 text-center font-bold text-sm font-mono tabular-nums text-[#102A20]">
        {quantity}
      </span>

      <button
        type="button"
        onClick={onIncrease}
        aria-label="Increase quantity"
        className="touch-press flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCE8DF] bg-white text-[#064E35] hover:border-[#087443] hover:bg-[#DCFCE7]/50 transition cursor-pointer"
      >
        <Plus size={14} />
      </button>
    </div>
  );
}
