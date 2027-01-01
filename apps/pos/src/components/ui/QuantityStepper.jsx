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
            ? 'border-theme-danger-border bg-theme-danger-bg text-theme-danger-text hover:opacity-90'
            : 'border-theme-border bg-theme-surface text-theme-text-primary hover:border-theme-primary hover:bg-theme-primary-subtle'
        }`}
      >
        {isMin && showTrashOnMin ? <Trash2 size={14} /> : <Minus size={14} />}
      </button>

      <span className="w-7 text-center font-bold text-sm font-mono tabular-nums text-theme-text-primary">
        {quantity}
      </span>

      <button
        type="button"
        onClick={onIncrease}
        aria-label="Increase quantity"
        className="touch-press flex h-8 w-8 items-center justify-center rounded-lg border border-theme-border bg-theme-surface text-theme-primary-text hover:border-theme-primary hover:bg-theme-primary-subtle transition cursor-pointer"
      >
        <Plus size={14} />
      </button>
    </div>
  );
}
