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
  const isDisabled = cartEmpty || processing;

  return (
    <div className="space-y-2.5">
      {/* Primary Actions Row: PAY NOW (Soft Theme) + Charge (Primary Theme) */}
      <div className="flex items-stretch gap-2">
        <button
          type="button"
          onClick={onPrimaryCharge}
          disabled={isDisabled}
          className="inline-flex shrink-0 items-center justify-center rounded-xl border border-theme-primary-border bg-theme-primary-subtle px-3.5 py-3 text-xs font-bold uppercase tracking-wider text-theme-primary-text transition-all duration-150 hover:brightness-95 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-theme-surface-muted disabled:text-theme-text-muted disabled:border-theme-border cursor-pointer"
        >
          PAY NOW
        </button>

        <button
          type="button"
          onClick={onPrimaryCharge}
          disabled={isDisabled}
          className="flex flex-1 min-h-[48px] items-center justify-center gap-2 rounded-xl bg-theme-primary hover:bg-theme-primary-hover px-4 py-3 text-sm font-bold text-theme-primary-foreground shadow-xs transition-colors duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-theme-surface-muted disabled:text-theme-text-muted disabled:shadow-none cursor-pointer"
        >
          {processing ? (
            <>
              <Loader2 size={16} className="animate-spin text-theme-primary-foreground" />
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
        disabled={isDisabled}
        onSelectAndTrigger={onSelectPaymentMethod}
      />

      {/* Send to Kitchen (KOT) + Hold Order Row */}
      <div className="grid grid-cols-2 gap-2">
        {onSendToKitchen && (
          <button
            type="button"
            onClick={onSendToKitchen}
            disabled={isDisabled}
            className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-theme-primary-border bg-theme-surface px-3 py-2 text-xs font-semibold text-theme-primary-text transition-colors duration-150 hover:bg-theme-primary-subtle hover:border-theme-primary disabled:cursor-not-allowed disabled:bg-theme-surface-muted disabled:text-theme-text-muted disabled:border-theme-border cursor-pointer"
          >
            <ChefHat size={15} className={isDisabled ? 'text-theme-text-muted' : 'text-theme-primary-text'} />
            <span>Send to Kitchen</span>
          </button>
        )}

        <button
          type="button"
          onClick={onHoldOrder}
          disabled={isDisabled}
          className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-theme-border bg-theme-surface px-3 py-2 text-xs font-semibold text-theme-text-primary transition-colors duration-150 hover:border-theme-primary-border hover:bg-theme-primary-subtle hover:text-theme-primary-text disabled:cursor-not-allowed disabled:bg-theme-surface-muted disabled:text-theme-text-muted disabled:border-theme-border cursor-pointer ${
            onSendToKitchen ? '' : 'col-span-2'
          }`}
        >
          <PauseCircle size={15} className={isDisabled ? 'text-theme-text-muted' : 'text-theme-primary-text'} />
          <span>Hold Order</span>
        </button>
      </div>
    </div>
  );
}
