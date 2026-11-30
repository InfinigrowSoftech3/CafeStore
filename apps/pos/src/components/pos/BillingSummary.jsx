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
        <span className="font-mono font-semibold text-[#102A20] tabular-nums">
          {formatMoney(subtotal, currency)}
        </span>
      </div>

      {discountAmount > 0 && (
        <div className="flex items-center justify-between font-semibold text-[#16A34A]">
          <span>Discount</span>
          <span className="font-mono tabular-nums">
            -{formatMoney(discountAmount, currency)}
          </span>
        </div>
      )}

      <div className="flex items-center justify-between text-[11px]">
        <span>GST / Tax ({taxRate}%)</span>
        <span className="font-mono tabular-nums text-[#102A20]">
          +{formatMoney(taxAmount, currency)}
        </span>
      </div>

      <div className="flex items-baseline justify-between border-t border-[#DCE8DF] pt-2">
        <span className="font-display text-sm font-extrabold text-[#102A20]">
          Total Payable
        </span>
        <span className="font-display text-2xl font-extrabold text-[#087443] tabular-nums">
          {formatMoney(totalAmount, currency)}
        </span>
      </div>
    </div>
  );
}
