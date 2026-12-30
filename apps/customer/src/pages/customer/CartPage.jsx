import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Trash2,
  Plus,
  Minus,
  ShoppingBag,
  QrCode,
  ShieldCheck,
  Coffee,
  ArrowRight,
} from 'lucide-react';
import toast from 'react-hot-toast';
import useCartStore, { cartItemCount } from '../../context/cartStore';
import { useTenant } from '../../context/TenantContext';
import { formatMoney } from '../../utils/money';
import QrScannerModal from '../../components/ui/QrScannerModal';
import VegMark from '../../components/menu/VegMark';
import usePageMeta from '../../hooks/usePageMeta';

export default function CartPage() {
  const tenant = useTenant();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const currentSearch = searchParams.toString() ? `?${searchParams.toString()}` : '';
  const {
    items,
    tableNumber,
    removeItem,
    updateQuantity,
    clearCart,
    isScannerOpen,
    openScanner,
    closeScanner,
  } = useCartStore();
  const itemCount = useCartStore(cartItemCount);
  const [confirmClear, setConfirmClear] = useState(false);

  usePageMeta(
    `Your Order (${itemCount}) — ${tenant.name || 'Café'}`,
    'Review your selected dishes, beverages, and order items before table checkout.'
  );

  const subtotal = items.reduce((s, i) => s + i.itemTotal, 0);
  const taxRate = Number(tenant.taxRate || 0);
  const tax = Number(((subtotal * taxRate) / 100).toFixed(2));
  const total = subtotal + tax;

  const handleProceedCheckout = () => {
    if (!tableNumber) {
      toast.error('Scan your table QR code to proceed with your order.');
      openScanner();
      return;
    }
    navigate(`/checkout${currentSearch}`);
  };

  if (items.length === 0) {
    return (
      <div className="flex min-h-[100dvh] flex-col bg-[var(--background)]">
        <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]">
          <div className="customer-container flex h-16 items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(`/menu${currentSearch}`)}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-elevated)] active:scale-95"
              aria-label="Back to Menu"
            >
              <ArrowLeft size={18} strokeWidth={1.75} />
            </button>
            <h1 className="font-sora text-base font-semibold text-[var(--text-primary)]">
              Your Order
            </h1>
          </div>
        </header>

        <main className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center px-6 py-12 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--surface-elevated)] text-[var(--primary)]">
            <Coffee size={26} strokeWidth={1.75} aria-hidden="true" />
          </div>
          <h2 className="font-sora text-xl font-bold text-[var(--text-primary)]">
            Your order is empty
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            Browse the menu to add coffees, food, and desserts to your order.
          </p>
          <Link
            to={`/menu${currentSearch}`}
            className="mt-6 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[var(--primary)] px-6 text-sm font-semibold text-[var(--primary-foreground)] transition-colors hover:bg-[var(--primary-hover)] active:scale-[0.98]"
          >
            <span>Browse Menu</span>
            <ArrowRight size={16} strokeWidth={2} />
          </Link>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[var(--background)]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="customer-container flex h-16 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(`/menu${currentSearch}`)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border)] text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-elevated)] active:scale-95"
              aria-label="Back to Menu"
            >
              <ArrowLeft size={18} strokeWidth={1.75} />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-sora text-base font-semibold leading-tight text-[var(--text-primary)]">
                Your Order
              </h1>
              <p className="truncate text-xs text-[var(--text-secondary)]">
                {itemCount} {itemCount === 1 ? 'item' : 'items'} · {tenant.name}
              </p>
            </div>
          </div>

          {confirmClear ? (
            <div className="flex items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="min-h-[36px] rounded-full px-3 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  clearCart();
                  setConfirmClear(false);
                }}
                className="min-h-[36px] rounded-full bg-[var(--danger-bg,rgba(220,38,38,0.1))] px-3 font-semibold text-[var(--danger,#DC2626)] hover:opacity-90"
              >
                Confirm Clear
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="min-h-[38px] shrink-0 rounded-full border border-[var(--border)] px-3.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--danger-border,#FECACA)] hover:text-[var(--danger,#DC2626)]"
            >
              Clear All
            </button>
          )}
        </div>
      </header>

      {/* Main Layout */}
      <main className="customer-container flex-1 py-6 pb-32 lg:pb-12">
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          {/* Left Column */}
          <div className="space-y-4">
            {/* Table Status */}
            <div
              className={`flex items-center justify-between gap-3 rounded-xl border p-4 ${
                tableNumber
                  ? 'border-[var(--border)] bg-[var(--surface)]'
                  : 'border-[var(--warning-border,#FDE68A)] bg-[var(--warning-bg,rgba(217,119,6,0.1))]'
              }`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg font-sora text-sm font-bold ${
                    tableNumber
                      ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                      : 'bg-[var(--warning,#D97706)] text-white'
                  }`}
                >
                  {tableNumber ? String(tableNumber).padStart(2, '0') : <QrCode size={18} strokeWidth={1.75} />}
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    {tableNumber ? 'Connected Table' : 'Table Required'}
                  </p>
                  <p className="truncate font-sora text-sm font-semibold text-[var(--text-primary)]">
                    {tableNumber
                      ? `Table ${String(tableNumber).padStart(2, '0')}`
                      : 'Scan your table QR to order'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={openScanner}
                className="min-h-[38px] shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--primary)] hover:bg-[var(--surface-elevated)]"
              >
                {tableNumber ? 'Switch Table' : 'Scan QR'}
              </button>
            </div>

            {/* Selected Items */}
            <section className="space-y-2">
              <div className="flex items-center justify-between px-1 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                <span>Selected Items ({items.length})</span>
                <Link
                  to={`/menu${currentSearch}`}
                  className="font-semibold normal-case tracking-normal text-[var(--primary)] hover:underline"
                >
                  + Add more
                </Link>
              </div>

              <div className="divide-y divide-[var(--border)] overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
                <AnimatePresence initial={false}>
                  {items.map((item) => (
                    <motion.article
                      key={item.key}
                      layout
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.98 }}
                      transition={{ duration: 0.18 }}
                      className="flex items-start gap-3.5 p-4"
                    >
                      <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-[var(--surface-elevated)]">
                        {item.image ? (
                          <img
                            src={item.image}
                            alt={item.name}
                            width="80"
                            height="80"
                            loading="lazy"
                            className="h-full w-full object-cover object-center"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[var(--text-secondary)]">
                            <Coffee size={20} strokeWidth={1.5} />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <VegMark isVeg={item.isVeg} size={13} />
                            <h2 className="truncate font-sora text-sm font-semibold text-[var(--text-primary)]">
                              {item.name}
                            </h2>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeItem(item.key)}
                            aria-label={`Remove ${item.name}`}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--text-secondary)] transition-colors hover:bg-[var(--danger-bg,rgba(220,38,38,0.1))] hover:text-[var(--danger,#DC2626)]"
                          >
                            <Trash2 size={15} strokeWidth={1.75} />
                          </button>
                        </div>

                        {(item.variant || item.addons?.length > 0) && (
                          <p className="mt-1 pl-5 text-xs text-[var(--text-secondary)]">
                            {[
                              item.variant?.name,
                              ...(item.addons || []).map((a) => `+${a.name}`),
                            ]
                              .filter(Boolean)
                              .join(', ')}
                          </p>
                        )}

                        {item.specialInstructions && (
                          <p className="mt-1 truncate pl-5 text-[11px] italic text-[var(--text-secondary)]">
                            &ldquo;{item.specialInstructions}&rdquo;
                          </p>
                        )}

                        <div className="mt-3 flex items-center justify-between gap-2 pl-5">
                          <div className="inline-flex h-8 items-center rounded-full border border-[var(--border)] bg-[var(--surface-elevated)]">
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.key, item.quantity - 1)}
                              className="flex h-8 w-8 items-center justify-center rounded-l-full text-[var(--text-primary)] hover:bg-[var(--border)]"
                              aria-label={`Decrease quantity of ${item.name}`}
                            >
                              <Minus size={12} strokeWidth={2} />
                            </button>
                            <span className="min-w-[22px] text-center text-xs font-bold tabular-nums text-[var(--text-primary)]">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.key, item.quantity + 1)}
                              className="flex h-8 w-8 items-center justify-center rounded-r-full text-[var(--text-primary)] hover:bg-[var(--border)]"
                              aria-label={`Increase quantity of ${item.name}`}
                            >
                              <Plus size={12} strokeWidth={2} />
                            </button>
                          </div>

                          <span className="font-sora text-sm font-bold tabular-nums text-[var(--text-primary)]">
                            {formatMoney(item.itemTotal, tenant.currency)}
                          </span>
                        </div>
                      </div>
                    </motion.article>
                  ))}
                </AnimatePresence>
              </div>
            </section>
          </div>

          {/* Right Column: Order Summary */}
          <aside className="sticky top-20 space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="border-b border-[var(--border)] pb-3 font-sora text-base font-semibold text-[var(--text-primary)]">
              Order Summary
            </h2>

            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between text-[var(--text-secondary)]">
                <span>Subtotal</span>
                <span className="font-medium tabular-nums text-[var(--text-primary)]">
                  {formatMoney(subtotal, tenant.currency)}
                </span>
              </div>
              <div className="flex justify-between text-[var(--text-secondary)]">
                <span>GST ({taxRate}%)</span>
                <span className="font-medium tabular-nums text-[var(--text-primary)]">
                  {formatMoney(tax, tenant.currency)}
                </span>
              </div>
              <div className="flex items-baseline justify-between border-t border-[var(--border)] pt-3">
                <span className="font-semibold text-[var(--text-primary)]">Total</span>
                <span className="font-sora text-xl font-bold tabular-nums text-[var(--text-primary)]">
                  {formatMoney(total, tenant.currency)}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-lg bg-[var(--surface-elevated)] p-3 text-xs text-[var(--text-secondary)]">
              <ShieldCheck size={16} strokeWidth={1.75} className="shrink-0 text-[var(--primary)]" />
              <span>Prepared fresh by {tenant.name} after you place the order.</span>
            </div>

            <button
              type="button"
              onClick={handleProceedCheckout}
              className="hidden min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[var(--primary)] px-5 text-sm font-semibold text-[var(--primary-foreground)] transition-colors hover:bg-[var(--primary-hover)] active:scale-[0.98] lg:flex"
            >
              <ShoppingBag size={16} strokeWidth={1.75} />
              <span>Proceed to Checkout</span>
            </button>
          </aside>
        </div>
      </main>

      {/* Mobile Checkout Bar */}
      <div
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 lg:hidden"
        style={{ paddingBottom: 'calc(12px + env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="mx-auto flex max-w-[540px] items-center justify-between gap-4">
          <div className="shrink-0">
            <p className="text-[11px] font-medium text-[var(--text-secondary)]">Total</p>
            <p className="font-sora text-lg font-bold leading-none tabular-nums text-[var(--text-primary)]">
              {formatMoney(total, tenant.currency)}
            </p>
          </div>
          <button
            type="button"
            onClick={handleProceedCheckout}
            className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-full bg-[var(--primary)] px-5 text-sm font-semibold text-[var(--primary-foreground)] transition-colors hover:bg-[var(--primary-hover)] active:scale-[0.98]"
          >
            <ShoppingBag size={16} strokeWidth={1.75} />
            <span>Checkout</span>
          </button>
        </div>
      </div>

      <AnimatePresence>
        {isScannerOpen && (
          <QrScannerModal
            onClose={closeScanner}
            onTableFound={(num, token) => {
              closeScanner();
              if (token) {
                navigate(`/cart?tableToken=${encodeURIComponent(token)}`, { replace: true });
              }
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
