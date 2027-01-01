import React from 'react';
import { Trash2 } from 'lucide-react';
import { formatMoney } from '@cafe/shared';
import QuantityStepper from '../ui/QuantityStepper';

export default function TicketItem({
  item,
  currency = '₹',
  onUpdateQty,
  onRemove,
}) {
  return (
    <div className="rounded-2xl border border-theme-border bg-theme-background p-3 space-y-2.5 transition-colors duration-150 hover:border-theme-primary-border">
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="font-display text-sm font-bold leading-snug text-theme-text-primary truncate">
            {item.name}
          </div>
          <div className="text-[11px] font-medium text-theme-text-secondary tabular-nums">
            {formatMoney(item.unitPrice, currency)} each
          </div>
          {item.variant?.name && (
            <div className="inline-block rounded-md bg-theme-primary-subtle px-1.5 py-0.5 text-[10px] font-semibold text-theme-primary-text">
              Size: {item.variant.name}
            </div>
          )}
          {item.addons?.length > 0 && (
            <div className="text-[11px] font-medium text-theme-primary-text">
              + {item.addons.map((a) => a.name).join(', ')}
            </div>
          )}
          {item.specialInstructions && (
            <div className="text-[11px] italic text-theme-warning-text">
              &ldquo;{item.specialInstructions}&rdquo;
            </div>
          )}
        </div>

        <div className="shrink-0 text-right">
          <span className="font-display text-sm font-bold text-theme-primary-text tabular-nums">
            {formatMoney(item.itemTotal, currency)}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-theme-border pt-2">
        <QuantityStepper
          quantity={item.quantity}
          onDecrease={() => onUpdateQty(item.cartKey, -1)}
          onIncrease={() => onUpdateQty(item.cartKey, 1)}
        />
        <button
          type="button"
          onClick={() => onRemove(item.cartKey)}
          aria-label={`Remove ${item.name}`}
          title="Remove item"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-theme-text-secondary transition hover:border-theme-danger-border hover:bg-theme-danger-bg hover:text-theme-danger-text cursor-pointer"
        >
          <Trash2 size={15} />
        </button>
      </div>
    </div>
  );
}
