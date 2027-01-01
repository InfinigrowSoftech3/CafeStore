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
            : 'border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] text-[var(--color-text-primary,#111827)] hover:border-[var(--color-primary,#047857)] hover:bg-[var(--color-primary-soft,#ECFDF5)]'
        }`}
      >
        {isMin && showTrashOnMin ? <Trash2 size={14} /> : <Minus size={14} />}
      </button>

      <span className="w-7 text-center font-bold text-sm font-mono tabular-nums text-[var(--color-text-primary,#111827)]">
        {quantity}
      </span>

      <button
        type="button"
        onClick={onIncrease}
        aria-label="Increase quantity"
        className="touch-press flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] text-[var(--color-primary,#047857)] hover:border-[var(--color-primary,#047857)] hover:bg-[var(--color-primary-soft,#DCFCE7)] transition cursor-pointer"
      >
        <Plus size={14} />
      </button>
    </div>
  );
}
