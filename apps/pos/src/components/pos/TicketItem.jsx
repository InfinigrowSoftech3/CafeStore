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
    <div className="rounded-2xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-background,#F8FAF9)] p-3 space-y-2.5 transition-colors duration-150 hover:border-[var(--color-primary-border,#A7F3D0)]">
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="font-display text-sm font-bold leading-snug text-[var(--color-text-primary,#111827)] truncate">
            {item.name}
          </div>
          <div className="text-[11px] font-medium text-[var(--color-text-secondary,#64748B)] tabular-nums">
            {formatMoney(item.unitPrice, currency)} each
          </div>
          {item.variant?.name && (
            <div className="inline-block rounded-md bg-[var(--color-primary-soft,#DCFCE7)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--color-primary,#047857)]">
              Size: {item.variant.name}
            </div>
          )}
          {item.addons?.length > 0 && (
            <div className="text-[11px] font-medium text-[var(--color-primary,#047857)]">
              + {item.addons.map((a) => a.name).join(', ')}
            </div>
          )}
          {item.specialInstructions && (
            <div className="text-[11px] italic text-amber-800">
              &ldquo;{item.specialInstructions}&rdquo;
            </div>
          )}
        </div>

        <div className="shrink-0 text-right">
          <span className="font-display text-sm font-bold text-[var(--color-primary,#047857)] tabular-nums">
            {formatMoney(item.itemTotal, currency)}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-[var(--color-border,#E5E7EB)] pt-2">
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
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-[#64748B] transition hover:border-red-200 hover:bg-red-50 hover:text-[#EF4444] cursor-pointer"
        >
          <Trash2 size={15} />
        </button>
      </div>
    </div>
  );
}
