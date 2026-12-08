import React from 'react';
import { ChefHat, Loader2, PauseCircle } from 'lucide-react';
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
  onSendToKitchen,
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
          style={{ backgroundColor: 'var(--soft-bg)', color: 'var(--soft-text)', borderColor: 'var(--border)' }}
          className="inline-flex shrink-0 items-center justify-center rounded-xl border px-3.5 py-3 text-xs font-extrabold uppercase tracking-wider transition-all duration-200 hover:opacity-90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
        >
          PAY NOW
        </button>

        <button
          type="button"
          onClick={onPrimaryCharge}
          disabled={cartEmpty || processing}
          style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-foreground)' }}
          className="flex flex-1 min-h-[48px] items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-extrabold shadow-xs transition-all duration-200 hover:opacity-95 hover:shadow-sm active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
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

      {/* Send to Kitchen (KOT) + Hold Order Row */}
      <div className="grid grid-cols-2 gap-2">
        {onSendToKitchen && (
          <button
            type="button"
            onClick={onSendToKitchen}
            disabled={cartEmpty || processing}
            className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#087443]/35 bg-[#ECFDF5] px-3 py-2 text-xs font-bold text-[#064E35] transition-all duration-200 hover:border-[#064E35] hover:bg-[#DCFCE7] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
          >
            <ChefHat size={15} className="text-[#087443]" />
            <span>Send to Kitchen</span>
          </button>
        )}

        <button
          type="button"
          onClick={onHoldOrder}
          disabled={cartEmpty || processing}
          className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#DCE8DF] bg-[#F4F8F5] px-3 py-2 text-xs font-bold text-[#102A20] transition-all duration-200 hover:border-[#087443]/40 hover:bg-[#DCFCE7]/50 hover:text-[#064E35] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer ${
            onSendToKitchen ? '' : 'col-span-2'
          }`}
        >
          <PauseCircle size={15} className="text-[#087443]" />
          <span>Hold Order</span>
        </button>
      </div>
    </div>
  );
}
