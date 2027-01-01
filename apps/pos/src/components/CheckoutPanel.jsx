import React from 'react';
import {
  AlertCircle,
  Bike,
  Check,
  MapPin,
  Phone,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  UtensilsCrossed,
  Zap,
} from 'lucide-react';
import Select from './ui/Select';
import TicketItem from './pos/TicketItem';
import DiscountSelector from './pos/DiscountSelector';
import BillingSummary from './pos/BillingSummary';
import CheckoutActions from './pos/CheckoutActions';

export default function CheckoutPanel({
  cart = [],
  orderType = 'counter',
  tableNumber = '',
  tables = [],
  customerPhone = '',
  customerName = '',
  deliveryAddress = '',
  orderNotes = '',
  manualDiscount = '',
  subtotal = 0,
  discountAmount = 0,
  taxRate = 5,
  taxAmount = 0,
  totalAmount = 0,
  currency = '₹',
  processing = false,
  checkoutError = null,
  selectedPaymentMethod = 'cash',
  onClearCart,
  onUpdateCartQty,
  onRemoveCartItem,
  onSelectOrderMode,
  onSelectTable,
  onChangeCustomerPhone,
  onChangeCustomerName,
  onChangeDeliveryAddress,
  onChangeOrderNotes,
  onSetDiscount,
  onSendToKitchen,
  onHoldOrder,
  onPrimaryCharge,
  onSelectPaymentMethod,
  onRetryCheckout,
}) {
  const isPhonePartial =
    customerPhone.length > 0 && customerPhone.length < 10;

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[var(--color-surface,#FFFFFF)] text-[var(--color-text-primary,#111827)] select-none">
      {/* 8. Ticket Header & Customer Info */}
      <div className="shrink-0 space-y-3 border-b border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-base font-bold tracking-tight text-[var(--color-text-primary,#111827)]">
              Current Ticket
            </h2>
            <span className="rounded-full border border-[var(--color-primary-border,#A7F3D0)] bg-[var(--color-primary-soft,#DCFCE7)] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-primary,#047857)]">
              {orderType.replace('_', ' ')}
            </span>
          </div>

          {cart.length > 0 && (
            <button
              type="button"
              onClick={onClearCart}
              className="inline-flex min-h-[30px] items-center gap-1 rounded-lg px-2 text-xs font-semibold text-[#EF4444] transition hover:bg-red-50 cursor-pointer"
            >
              <Trash2 size={13} />
              <span>Clear</span>
            </button>
          )}
        </div>

        {/* Service Mode / Table & Customer Mobile */}
        <div className="grid grid-cols-2 gap-2">
          {orderType === 'dine_in' ? (
            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                Table <span className="text-[#EF4444]">*</span>
              </label>
              <Select
                value={tableNumber}
                onChange={(val) => onSelectTable(val)}
                ariaLabel="Select dining table"
                placeholder="Select Table"
                options={[
                  { value: '', label: 'Select Table' },
                  ...tables.map((t) => {
                    const num = String(t.tableNumber);
                    return {
                      value: num,
                      label: `Table ${num} (${t.seats || 4} Seats)`,
                      icon: UtensilsCrossed,
                    };
                  }),
                ]}
              />
            </div>
          ) : (
            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                Service Mode
              </label>
              <Select
                value={orderType}
                onChange={(val) => onSelectOrderMode?.(val)}
                ariaLabel="Service mode"
                options={[
                  { value: 'counter', label: 'Counter', icon: Zap },
                  { value: 'dine_in', label: 'Dine-In', icon: UtensilsCrossed },
                  { value: 'takeaway', label: 'Takeaway', icon: ShoppingBag },
                  { value: 'delivery', label: 'Delivery', icon: Bike },
                ]}
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
              Customer Mobile
            </label>
            <div className="relative flex items-center">
              <Phone
                size={13}
                className="pointer-events-none absolute left-2.5 text-[#64748B]"
              />
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                placeholder="10-digit phone"
                value={customerPhone}
                onChange={(e) =>
                  onChangeCustomerPhone(e.target.value.replace(/\D/g, ''))
                }
                aria-invalid={isPhonePartial}
                className={`min-h-[42px] w-full rounded-xl border bg-[var(--color-surface,#FFFFFF)] py-2 pl-8 pr-2 text-xs font-semibold text-[var(--color-text-primary,#111827)] placeholder-[var(--color-text-secondary,#64748B)] outline-none transition ${
                  isPhonePartial
                    ? 'border-amber-400 focus:border-amber-500 focus:ring-2 focus:ring-amber-200'
                    : 'border-[var(--color-input-border,#E5E7EB)] focus:border-[var(--color-primary,#047857)] focus:ring-2 focus:ring-[var(--color-focus-ring,rgba(4,120,87,0.16))]'
                }`}
              />
            </div>
          </div>
        </div>

        {isPhonePartial && (
          <p className="text-[11px] font-medium text-amber-700">
            Enter a valid 10-digit mobile number ({10 - customerPhone.length} digits left)
          </p>
        )}

        {customerName && (
          <div className="flex items-center gap-1.5 rounded-xl border border-[var(--color-primary-border,#A7F3D0)] bg-[var(--color-primary-soft,#DCFCE7)] px-3 py-1.5 text-xs font-semibold text-[var(--color-primary,#047857)]">
            <Check size={14} className="shrink-0 text-[var(--color-primary,#047857)]" />
            <span className="truncate">Guest: {customerName}</span>
          </div>
        )}

        {/* Takeaway / Delivery Contextual Fields */}
        {['takeaway', 'delivery'].includes(orderType) && !customerName && (
          <input
            type="text"
            placeholder="Customer name (optional)"
            value={customerName}
            onChange={(e) => onChangeCustomerName?.(e.target.value)}
            className="min-h-[38px] w-full rounded-xl border border-[var(--color-input-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-primary,#111827)] placeholder-[var(--color-text-secondary,#64748B)] outline-none transition focus:border-[var(--color-primary,#047857)] focus:ring-2 focus:ring-[var(--color-focus-ring,rgba(4,120,87,0.16))]"
          />
        )}

        {orderType === 'delivery' && (
          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[var(--color-text-secondary,#64748B)]">
              Delivery Address
            </label>
            <div className="relative flex items-center">
              <MapPin
                size={13}
                className="pointer-events-none absolute left-2.5 text-[var(--color-text-secondary,#64748B)]"
              />
              <input
                type="text"
                placeholder="Flat / Building, Street, Landmark..."
                value={deliveryAddress}
                onChange={(e) => onChangeDeliveryAddress(e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-[var(--color-input-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] py-2 pl-8 pr-2.5 text-xs font-semibold text-[var(--color-text-primary,#111827)] placeholder-[var(--color-text-secondary,#64748B)] outline-none transition focus:border-[var(--color-primary,#047857)] focus:ring-2 focus:ring-[var(--color-focus-ring,rgba(4,120,87,0.16))]"
              />
            </div>
          </div>
        )}

        {cart.length > 0 && (
          <input
            type="text"
            placeholder="Kitchen / order note (optional)"
            value={orderNotes}
            onChange={(e) => onChangeOrderNotes?.(e.target.value)}
            className="min-h-[36px] w-full rounded-xl border border-[var(--color-input-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] px-3 py-1.5 text-xs text-[var(--color-text-primary,#111827)] placeholder-[var(--color-text-secondary,#64748B)] outline-none transition focus:border-[var(--color-primary,#047857)] focus:ring-2 focus:ring-[var(--color-focus-ring,rgba(4,120,87,0.16))]"
          />
        )}
      </div>

      {/* 9. Empty Cart State & 10. Ticket Items List */}
      <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5 pos-scrollbar bg-[var(--color-surface,#FFFFFF)]">
        {cart.length === 0 ? (
          <div className="flex h-full min-h-[190px] flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--color-border,#E5E7EB)] bg-[var(--color-background,#F8FAF9)] p-6 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--color-primary-border,#A7F3D0)] bg-[var(--color-primary-soft,#DCFCE7)] text-[var(--color-primary,#047857)]">
              <ShoppingCart size={22} />
            </div>
            <h3 className="font-display text-sm font-bold text-[var(--color-text-primary,#111827)]">
              No items in ticket
            </h3>
            <p className="mt-1 max-w-[210px] text-xs text-[var(--color-text-secondary,#64748B)]">
              Add items from the menu to get started.
            </p>
          </div>
        ) : (
          cart.map((item) => (
            <TicketItem
              key={item.cartKey}
              item={item}
              currency={currency}
              onUpdateQty={onUpdateCartQty}
              onRemove={onRemoveCartItem}
            />
          ))
        )}
      </div>

      {/* 11, 12, 13. Discount, Billing Summary & Payment Actions */}
      <div className="shrink-0 space-y-3 border-t border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] p-4 shadow-[0_-4px_16px_rgba(17,24,39,0.03)]">
        <DiscountSelector
          subtotal={subtotal}
          currency={currency}
          manualDiscount={manualDiscount}
          discountAmount={discountAmount}
          onSetDiscount={onSetDiscount}
        />

        <BillingSummary
          subtotal={subtotal}
          discountAmount={discountAmount}
          taxRate={taxRate}
          taxAmount={taxAmount}
          totalAmount={totalAmount}
          currency={currency}
        />

        {checkoutError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-3 text-xs text-red-900"
          >
            <AlertCircle size={15} className="mt-0.5 shrink-0 text-[#EF4444]" />
            <div className="min-w-0 flex-1">
              <div className="font-bold">Checkout Interrupted (Cart Safe)</div>
              <div className="mt-0.5 truncate text-[11px] opacity-90">
                {checkoutError.message}
              </div>
            </div>
            {checkoutError.canRetry && (
              <button
                type="button"
                onClick={onRetryCheckout}
                disabled={processing}
                className="shrink-0 rounded-lg bg-[var(--color-primary,#047857)] px-2.5 py-1 text-[11px] font-semibold text-[var(--color-primary-foreground,#FFFFFF)] transition hover:bg-[var(--color-primary-hover,#065F46)] disabled:opacity-50 cursor-pointer"
              >
                {processing ? '...' : 'Retry'}
              </button>
            )}
          </div>
        )}

        <CheckoutActions
          cartEmpty={cart.length === 0}
          processing={processing}
          totalAmount={totalAmount}
          currency={currency}
          selectedPaymentMethod={selectedPaymentMethod}
          onPrimaryCharge={onPrimaryCharge}
          onSelectPaymentMethod={onSelectPaymentMethod}
          onSendToKitchen={onSendToKitchen}
          onHoldOrder={onHoldOrder}
        />
      </div>
    </div>
  );
}

export { CheckoutPanel as CurrentTicketPanel };
