import React from 'react';
import { Loader2, PauseCircle } from 'lucide-react';
import { formatMoney } from '@cafe/shared';
import PaymentMethods from './PaymentMethods';

export default function CheckoutActions({
  cartEmpty = true,
  processing = false,
  totalAmount = 0,
  currency = '₹',
  selectedPaymentMethod = 'cash',
  onPrimaryCharge,
  onSelectPaymentMethod,
  onHoldOrder,
}) {
  return (
    <div className="space-y-2.5">
      {/* Primary Actions Row: PAY NOW (Mint) + Charge ₹X.XX → (Emerald) */}
      <div className="flex items-stretch gap-2">
        <button
          type="button"
          onClick={onPrimaryCharge}
          disabled={cartEmpty || processing}
          className="inline-flex shrink-0 items-center justify-center rounded-xl border border-[#22C55E]/35 bg-[#DCFCE7] px-3.5 py-3 text-xs font-extrabold uppercase tracking-wider text-[#064E35] transition-all duration-200 hover:bg-[#DCFCE7]/80 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
        >
          PAY NOW
        </button>

        <button
          type="button"
          onClick={onPrimaryCharge}
          disabled={cartEmpty || processing}
          className="flex flex-1 min-h-[48px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#064E35] to-[#087443] px-4 py-3 text-sm font-extrabold text-white shadow-xs transition-all duration-200 hover:from-[#053E2A] hover:to-[#065E36] hover:shadow-sm active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
        >
          {processing ? (
            <>
              <Loader2 size={16} className="animate-spin text-white" />
              <span>Processing...</span>
            </>
          ) : (
            <span className="tabular-nums">
              Charge {formatMoney(totalAmount, currency)} &rarr;
            </span>
          )}
        </button>
      </div>

      {/* 4 Payment Method Buttons */}
      <PaymentMethods
        selectedMethod={selectedPaymentMethod}
        disabled={cartEmpty || processing}
        onSelectAndTrigger={onSelectPaymentMethod}
      />

      {/* Hold Order for Later */}
      <button
        type="button"
        onClick={onHoldOrder}
        disabled={cartEmpty || processing}
        className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#DCE8DF] bg-[#F4F8F5] px-3 py-2 text-xs font-bold text-[#102A20] transition-all duration-200 hover:border-[#087443]/40 hover:bg-[#DCFCE7]/50 hover:text-[#064E35] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
      >
        <PauseCircle size={15} className="text-[#087443]" />
        <span>Hold Order for Later</span>
      </button>
    </div>
  );
}
