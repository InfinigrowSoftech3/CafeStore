import React from 'react';
import { formatMoney } from '@cafe/shared';

export default function BillingSummary({
  subtotal = 0,
  discountAmount = 0,
  taxRate = 5,
  taxAmount = 0,
  totalAmount = 0,
  currency = '₹',
}) {
  return (
    <div className="space-y-1.5 text-xs text-[#64748B]">
      <div className="flex items-center justify-between">
        <span>Subtotal</span>
        <span className="font-mono font-semibold text-[#111827] tabular-nums">
          {formatMoney(subtotal, currency)}
        </span>
      </div>

      {discountAmount > 0 && (
        <div className="flex items-center justify-between font-semibold text-[var(--color-primary)]">
          <span>Discount</span>
          <span className="font-mono tabular-nums">
            -{formatMoney(discountAmount, currency)}
          </span>
        </div>
      )}

      <div className="flex items-center justify-between text-[11px]">
        <span>GST / Tax ({taxRate}%)</span>
        <span className="font-mono tabular-nums text-[var(--color-text-primary,#111827)]">
          +{formatMoney(taxAmount, currency)}
        </span>
      </div>

      <div className="flex items-baseline justify-between border-t border-[var(--color-border,#E5E7EB)] pt-2">
        <span className="font-display text-sm font-bold text-[var(--color-text-primary,#111827)]">
          Total Payable
        </span>
        <span className="font-display text-2xl font-bold text-[var(--color-primary)] tabular-nums">
          {formatMoney(totalAmount, currency)}
        </span>
      </div>
    </div>
  );
}

export { BillingSummary as BillSummary };
