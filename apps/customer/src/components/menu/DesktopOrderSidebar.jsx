import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ShoppingBag, ArrowRight, Plus, Minus, QrCode, AlertCircle, Trash2 } from 'lucide-react';
import useCartStore, { cartSubtotal, cartItemCount } from '../../context/cartStore';
import { useTenant } from '../../context/TenantContext';
import { formatMoney } from '../../utils/money';
import VegMark from './VegMark';

export default function DesktopOrderSidebar({ onOpenScanner, isKitchenOpen = true }) {
  const tenant = useTenant();
  const [searchParams] = useSearchParams();
  const currentSearch = searchParams.toString() ? `?${searchParams.toString()}` : '';
  const { items, updateQuantity, removeItem, clearCart, tableNumber } = useCartStore();
  const [confirmClear, setConfirmClear] = useState(false);

  const count = useCartStore(cartItemCount);
  const subtotal = useCartStore(cartSubtotal);
  const taxRate = Number(tenant.taxRate || 0);
  const tax = Number(((subtotal * taxRate) / 100).toFixed(2));
  const total = subtotal + tax;

  return (
    <aside
      aria-label="Your Order"
      className="sticky top-20 flex w-full flex-col overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-3.5">
        <div className="flex items-center gap-2">
          <h2 className="font-sora text-base font-semibold tracking-tight text-[var(--text-primary)]">
            Your Order
          </h2>
          {count > 0 && (
            <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--primary)] px-1.5 text-[11px] font-bold tabular-nums text-[var(--primary-foreground)]">
              {count}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenScanner}
          aria-label={tableNumber ? `Connected to Table ${tableNumber}, click to switch` : 'Scan table QR code'}
          className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-semibold transition-colors ${
            tableNumber
              ? 'border-[var(--success-border,#86EFAC)] bg-[var(--success-bg,rgba(22,163,74,0.1))] text-[var(--success-text,#166534)]'
              : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--primary)] hover:border-[var(--primary)]'
          }`}
        >
          {tableNumber ? (
            <>
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--success,#16A34A)]" aria-hidden="true" />
              <span>Table {String(tableNumber).padStart(2, '0')}</span>
            </>
          ) : (
            <>
              <QrCode size={13} strokeWidth={1.75} aria-hidden="true" />
              <span>Set Table</span>
            </>
          )}
        </button>
      </div>

      {/* Body */}
      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--surface-elevated)] text-[var(--text-secondary)]">
            <ShoppingBag size={22} strokeWidth={1.75} aria-hidden="true" />
          </div>
          <p className="font-sora text-sm font-semibold text-[var(--text-primary)]">
            Your order is empty
          </p>
          <p className="mt-1 max-w-[210px] text-xs leading-relaxed text-[var(--text-secondary)]">
            {tableNumber
              ? 'Add dishes or drinks from the menu to begin.'
              : 'Scan your table QR code to add items and place an order.'}
          </p>
        </div>
      ) : (
        <>
          {/* Item list */}
          <div className="no-scrollbar max-h-[340px] divide-y divide-[var(--border)] overflow-y-auto px-4">
            {items.map((item) => {
              const variantName = item.variant?.name || item.selectedVariant?.name || '';
              const addonList = Array.isArray(item.addons)
                ? item.addons
                : Array.isArray(item.selectedAddons)
                  ? item.selectedAddons
                  : [];

              return (
                <div key={item.key} className="py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <VegMark isVeg={item.isVeg} size={13} />
                        <span className="truncate text-sm font-semibold text-[var(--text-primary)]">
                          {item.name}
                        </span>
                      </div>

                      {(variantName || addonList.length > 0) && (
                        <p className="mt-0.5 truncate pl-5 text-xs text-[var(--text-secondary)]">
                          {[variantName, ...addonList.map((a) => `+${a.name}`)]
                            .filter(Boolean)
                            .join(', ')}
                        </p>
                      )}

                      {item.specialInstructions && (
                        <p className="mt-0.5 truncate pl-5 text-[11px] italic text-[var(--text-secondary)]">
                          &ldquo;{item.specialInstructions}&rdquo;
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => removeItem(item.key)}
                      aria-label={`Remove ${item.name}`}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--text-secondary)] transition-colors hover:bg-[var(--danger-bg,rgba(220,38,38,0.1))] hover:text-[var(--danger,#DC2626)]"
                    >
                      <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between pl-5">
                    <div className="inline-flex h-8 items-center rounded-full border border-[var(--border)] bg-[var(--surface-elevated)]">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.key, item.quantity - 1)}
                        aria-label={`Decrease quantity of ${item.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-l-full text-[var(--text-primary)] transition-colors hover:bg-[var(--border)]"
                      >
                        <Minus size={12} strokeWidth={2} />
                      </button>
                      <span className="min-w-[20px] text-center text-xs font-bold tabular-nums text-[var(--text-primary)]">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.key, item.quantity + 1)}
                        aria-label={`Increase quantity of ${item.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-r-full text-[var(--text-primary)] transition-colors hover:bg-[var(--border)]"
                      >
                        <Plus size={12} strokeWidth={2} />
                      </button>
                    </div>

                    <span className="font-sora text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                      {formatMoney(item.itemTotal ?? item.price * item.quantity, tenant.currency)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Totals */}
          <div className="space-y-2 border-t border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-3.5 text-xs">
            <div className="flex items-center justify-between text-[var(--text-secondary)]">
              <span>Subtotal</span>
              <span className="font-medium tabular-nums text-[var(--text-primary)]">
                {formatMoney(subtotal, tenant.currency)}
              </span>
            </div>
            {tax > 0 && (
              <div className="flex items-center justify-between text-[var(--text-secondary)]">
                <span>GST ({taxRate}%)</span>
                <span className="font-medium tabular-nums text-[var(--text-primary)]">
                  {formatMoney(tax, tenant.currency)}
                </span>
              </div>
            )}
            <div className="flex items-baseline justify-between border-t border-[var(--border)] pt-2">
              <span className="text-sm font-semibold text-[var(--text-primary)]">Total</span>
              <span className="font-sora text-lg font-bold tabular-nums text-[var(--text-primary)]">
                {formatMoney(total, tenant.currency)}
              </span>
            </div>
          </div>

          {/* Actions */}
          <div className="space-y-2 border-t border-[var(--border)] p-4">
            {!isKitchenOpen ? (
              <div className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full bg-[var(--surface-elevated)] text-xs font-semibold text-[var(--text-secondary)]">
                <AlertCircle size={15} strokeWidth={1.75} />
                <span>Kitchen currently closed</span>
              </div>
            ) : (
              <Link
                to={`/cart${currentSearch}`}
                aria-label={`View order and checkout, total ${formatMoney(total, tenant.currency)}`}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-foreground)] transition-colors hover:bg-[var(--primary-hover)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
              >
                <span>View Order &amp; Checkout</span>
                <ArrowRight size={16} strokeWidth={2} />
              </Link>
            )}

            {confirmClear ? (
              <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                <span className="text-[var(--text-secondary)]">Clear all items?</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="rounded-full px-2.5 py-1 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clearCart();
                      setConfirmClear(false);
                    }}
                    className="rounded-full bg-[var(--danger-bg,rgba(220,38,38,0.1))] px-2.5 py-1 font-semibold text-[var(--danger,#DC2626)] hover:opacity-90"
                  >
                    Clear
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="w-full py-1 text-center text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--danger,#DC2626)]"
              >
                Clear order
              </button>
            )}
          </div>
        </>
      )}
    </aside>
  );
}
