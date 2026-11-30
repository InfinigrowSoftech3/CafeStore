import React from 'react';
import {
  AlertCircle,
  Check,
  MapPin,
  Phone,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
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
  onHoldOrder,
  onPrimaryCharge,
  onSelectPaymentMethod,
  onRetryCheckout,
}) {
  const isPhonePartial =
    customerPhone.length > 0 && customerPhone.length < 10;

  return (
    <div className="flex h-full flex-col overflow-hidden bg-white text-[#102A20] select-none">
      {/* 8. Ticket Header & Customer Info */}
      <div className="shrink-0 space-y-3 border-b border-[#DCE8DF] bg-[#F7F3EA]/70 p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-base font-extrabold tracking-tight text-[#102A20]">
              Current Ticket
            </h2>
            <span className="rounded-full border border-[#22C55E]/30 bg-[#DCFCE7] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#064E35]">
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
              <select
                value={tableNumber}
                onChange={(e) => onSelectTable(e.target.value)}
                aria-label="Select dining table"
                className="min-h-[42px] w-full rounded-xl border border-[#DCE8DF] bg-white px-2.5 py-2 text-xs font-bold text-[#102A20] outline-none transition focus:border-[#087443] focus:ring-2 focus:ring-[#087443]/15"
              >
                <option value="">Select Table</option>
                {tables.map((t) => {
                  const num = String(t.tableNumber);
                  return (
                    <option key={t._id || num} value={num}>
                      Table {num} ({t.seats || 4} Seats)
                    </option>
                  );
                })}
              </select>
            </div>
          ) : (
            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                Service Mode
              </label>
              <select
                value={orderType}
                onChange={(e) => onSelectOrderMode?.(e.target.value)}
                aria-label="Service mode"
                className="min-h-[42px] w-full rounded-xl border border-[#DCE8DF] bg-white px-2.5 py-2 text-xs font-bold capitalize text-[#102A20] outline-none transition focus:border-[#087443] focus:ring-2 focus:ring-[#087443]/15"
              >
                <option value="counter">Counter</option>
                <option value="dine_in">Dine-in</option>
                <option value="takeaway">Takeaway</option>
                <option value="delivery">Delivery</option>
              </select>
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
                maxLength={10}
                placeholder="10-digit phone"
                value={customerPhone}
                onChange={(e) =>
                  onChangeCustomerPhone(e.target.value.replace(/\D/g, ''))
                }
                aria-invalid={isPhonePartial}
                className={`min-h-[42px] w-full rounded-xl border bg-white py-2 pl-8 pr-2 text-xs font-semibold text-[#102A20] placeholder-[#64748B]/70 outline-none transition ${
                  isPhonePartial
                    ? 'border-amber-400 focus:border-amber-500 focus:ring-2 focus:ring-amber-200'
                    : 'border-[#DCE8DF] focus:border-[#087443] focus:ring-2 focus:ring-[#087443]/15'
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
          <div className="flex items-center gap-1.5 rounded-xl border border-[#22C55E]/30 bg-[#DCFCE7] px-3 py-1.5 text-xs font-bold text-[#064E35]">
            <Check size={14} className="shrink-0 text-[#16A34A]" />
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
            className="min-h-[38px] w-full rounded-xl border border-[#DCE8DF] bg-white px-3 py-1.5 text-xs font-medium text-[#102A20] placeholder-[#64748B]/70 outline-none transition focus:border-[#087443]"
          />
        )}

        {orderType === 'delivery' && (
          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
              Delivery Address
            </label>
            <div className="relative flex items-center">
              <MapPin
                size={13}
                className="pointer-events-none absolute left-2.5 text-[#64748B]"
              />
              <input
                type="text"
                placeholder="Flat / Building, Street, Landmark..."
                value={deliveryAddress}
                onChange={(e) => onChangeDeliveryAddress(e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-[#DCE8DF] bg-white py-2 pl-8 pr-2.5 text-xs font-semibold text-[#102A20] placeholder-[#64748B]/70 outline-none transition focus:border-[#087443] focus:ring-2 focus:ring-[#087443]/15"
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
            className="min-h-[36px] w-full rounded-xl border border-[#DCE8DF] bg-white px-3 py-1.5 text-xs text-[#102A20] placeholder-[#64748B]/70 outline-none transition focus:border-[#087443]"
          />
        )}
      </div>

      {/* 9. Empty Cart State & 10. Ticket Items List */}
      <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5 pos-scrollbar">
        {cart.length === 0 ? (
          <div className="flex h-full min-h-[190px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#DCE8DF] bg-[#F4F8F5]/70 p-6 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#22C55E]/25 bg-[#DCFCE7] text-[#064E35]">
              <ShoppingCart size={22} />
            </div>
            <h3 className="font-display text-sm font-bold text-[#102A20]">
              No items in ticket
            </h3>
            <p className="mt-1 max-w-[210px] text-xs text-[#64748B]">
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
      <div className="shrink-0 space-y-3 border-t border-[#DCE8DF] bg-white p-4 shadow-[0_-6px_20px_rgba(16,42,32,0.04)]">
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
                className="shrink-0 rounded-lg bg-[#064E35] px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-[#087443] disabled:opacity-50 cursor-pointer"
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
          onHoldOrder={onHoldOrder}
        />
      </div>
    </div>
  );
}
