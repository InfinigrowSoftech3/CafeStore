import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import {
  X,
  Plus,
  Minus,
  ShoppingBag,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Trash2,
} from 'lucide-react';
import useCartStore from '../../context/cartStore';
import { useTenant } from '../../context/TenantContext';
import { formatMoney } from '../../utils/money';

const PLACEHOLDER = '/images/coffee-placeholder.svg';

export default function QuickCartPopup() {
  const tenant = useTenant();
  const navigate = useNavigate();
  const location = useLocation();

  const {
    items,
    tableNumber,
    isQuickCartOpen,
    lastAddedItemKey,
    closeQuickCart,
    updateQuantity,
    removeItem,
  } = useCartStore();

  const [isHovered, setIsHovered] = useState(false);
  const [showAllItems, setShowAllItems] = useState(false);
  const [progress, setProgress] = useState(100);

  const itemCount = items.reduce((s, i) => s + i.quantity, 0);
  const subtotal = items.reduce((s, i) => s + i.itemTotal, 0);
  const tax = Number((subtotal * Number(tenant.taxRate || 0) / 100).toFixed(2));
  const total = subtotal + tax;

  // Find the last added item or the first item
  const recentItem =
    items.find((i) => i.key === lastAddedItemKey) || items[items.length - 1] || null;

  // Don't show popup on Cart, Checkout, Menu, or the immersive About story.
  const isExcludedPage =
    location.pathname === '/cart' ||
    location.pathname === '/checkout' ||
    location.pathname === '/menu' ||
    location.pathname === '/about';

  // Auto-dismiss countdown (5.5 seconds), pauses on hover
  useEffect(() => {
    if (!isQuickCartOpen || isExcludedPage || items.length === 0) {
      setProgress(100);
      return;
    }

    if (isHovered || showAllItems) {
      return;
    }

    const duration = 5500;
    const intervalTime = 50;
    const step = (intervalTime / duration) * 100;

    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev <= step) {
          clearInterval(timer);
          closeQuickCart();
          return 100;
        }
        return prev - step;
      });
    }, intervalTime);

    return () => clearInterval(timer);
  }, [isQuickCartOpen, isHovered, showAllItems, isExcludedPage, items.length, closeQuickCart, lastAddedItemKey]);

  // Reset progress bar on new item add
  useEffect(() => {
    if (isQuickCartOpen) {
      setProgress(100);
    }
  }, [lastAddedItemKey, isQuickCartOpen]);

  if (isExcludedPage || items.length === 0) {
    return null;
  }

  return (
    <AnimatePresence>
      {isQuickCartOpen && (
        <aside
          aria-label="Quick Cart Notification Popup"
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-[448px] pointer-events-auto"
        >
          <motion.div
            initial={{ opacity: 0, y: 35, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 25, scale: 0.94 }}
            transition={{ type: 'spring', damping: 25, stiffness: 350 }}
            className="overflow-hidden rounded-2xl border border-theme-border bg-theme-surface text-theme-text-primary shadow-xl"
          >
            {/* Auto-dismiss progress indicator line */}
            <div className="h-1 w-full bg-theme-surface-elevated">
              <div
                className="h-full bg-theme-primary transition-all duration-75 ease-linear"
                style={{ width: `${progress}%` }}
              />
            </div>

            {/* Popup Header */}
            <div className="flex items-center justify-between border-b border-theme-border bg-theme-surface px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-theme-primary-subtle border border-theme-primary-border text-theme-primary-text shadow-2xs">
                  <CheckCircle2 size={15} />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-theme-text-primary">
                    Added to Order
                  </p>
                  <p className="text-[11px] text-theme-text-secondary">
                    {itemCount} {itemCount === 1 ? 'item' : 'items'} in cart
                    {tableNumber ? ` • Table ${String(tableNumber).padStart(2, '0')}` : ''}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={closeQuickCart}
                aria-label="Dismiss quick cart popup"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-theme-border text-theme-text-muted transition hover:bg-theme-surface-elevated hover:text-theme-text-primary active:scale-90"
              >
                <X size={15} />
              </button>
            </div>

            {/* Recent Item Highlight Card */}
            {recentItem && (
              <div className="p-4">
                <div className="flex gap-3.5">
                  <div className="relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-xl border border-theme-border bg-theme-surface-elevated">
                    <img
                      src={recentItem.image || PLACEHOLDER}
                      alt={recentItem.name}
                      className="h-full w-full object-cover"
                      onError={(e) => {
                        e.target.src = PLACEHOLDER;
                      }}
                    />
                  </div>

                  <div className="flex flex-1 flex-col justify-between min-w-0">
                    <div>
                      <div className="flex items-start justify-between gap-1">
                        <h4 className="font-display text-base font-bold leading-tight text-theme-text-primary line-clamp-1">
                          {recentItem.name}
                        </h4>
                        <span className="price-tag text-sm font-bold text-theme-primary-text flex-shrink-0">
                          {formatMoney(recentItem.itemTotal, tenant.currency)}
                        </span>
                      </div>

                      {recentItem.variant && (
                        <span className="mt-0.5 inline-block rounded-full border border-theme-border bg-theme-surface-elevated px-2 py-0.5 text-[10px] font-semibold text-theme-text-secondary">
                          {recentItem.variant.name}
                        </span>
                      )}

                      {recentItem.addons?.length > 0 && (
                        <p className="text-[10px] text-theme-text-secondary line-clamp-1">
                          + {recentItem.addons.map((a) => a.name).join(', ')}
                        </p>
                      )}
                    </div>

                    {/* Quantity controls inside popup */}
                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center gap-2 rounded-full border border-theme-border bg-theme-background px-2 py-0.5 shadow-2xs">
                        <button
                          type="button"
                          onClick={() => updateQuantity(recentItem.key, recentItem.quantity - 1)}
                          className="flex h-5 w-5 items-center justify-center rounded-full text-theme-text-primary hover:bg-theme-primary hover:text-theme-primary-foreground transition active:scale-90"
                          aria-label="Decrease quantity"
                        >
                          <Minus size={10} />
                        </button>
                        <span className="w-4 text-center text-xs font-bold text-theme-text-primary font-mono">
                          {recentItem.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(recentItem.key, recentItem.quantity + 1)}
                          className="flex h-5 w-5 items-center justify-center rounded-full text-theme-text-primary hover:bg-theme-primary hover:text-theme-primary-foreground transition active:scale-90"
                          aria-label="Increase quantity"
                        >
                          <Plus size={10} />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeItem(recentItem.key)}
                        className="text-theme-text-muted hover:text-theme-danger-text transition text-[11px] flex items-center gap-1"
                        aria-label="Remove item"
                      >
                        <Trash2 size={12} />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* If multiple items exist in cart, allow expanding to view list */}
                {items.length > 1 && (
                  <div className="mt-3 border-t border-theme-border pt-2">
                    <button
                      type="button"
                      onClick={() => setShowAllItems((prev) => !prev)}
                      className="flex w-full items-center justify-between text-[11px] font-semibold text-theme-primary-text hover:text-theme-primary-hover transition py-0.5"
                    >
                      <span>
                        {showAllItems ? 'Hide other items' : `View all ${items.length} items in cart`}
                      </span>
                      {showAllItems ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>

                    <AnimatePresence>
                      {showAllItems && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="mt-2 space-y-2 max-h-40 overflow-y-auto pr-1"
                        >
                          {items
                            .filter((item) => item.key !== recentItem.key)
                            .map((item) => (
                              <div
                                key={item.key}
                                className="flex items-center justify-between rounded-xl bg-theme-background p-2 text-xs border border-theme-border"
                              >
                                <div className="min-w-0 flex-1 pr-2">
                                  <p className="font-medium text-theme-text-primary truncate">
                                    {item.name}
                                  </p>
                                  <p className="text-[10px] text-theme-text-secondary">
                                    Qty: {item.quantity} {item.variant ? `• ${item.variant.name}` : ''}
                                  </p>
                                </div>
                                <span className="font-mono font-bold text-theme-primary-text">
                                  {formatMoney(item.itemTotal, tenant.currency)}
                                </span>
                              </div>
                            ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}
              </div>
            )}

            {/* Popup Actions & Total */}
            <div className="border-t border-theme-border bg-theme-surface p-4">
              <div className="flex items-center justify-between pb-3 text-xs">
                <span className="text-theme-text-secondary font-medium">Cart Total (incl. tax)</span>
                <span className="price-tag text-lg font-bold text-theme-primary-text">{formatMoney(total, tenant.currency)}</span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    closeQuickCart();
                    navigate('/cart');
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-theme-border bg-theme-surface py-2.5 text-xs font-bold uppercase tracking-[0.1em] text-theme-text-primary shadow-2xs transition hover:bg-theme-surface-elevated active:scale-95"
                >
                  <ShoppingBag size={13} />
                  <span>View Cart</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    closeQuickCart();
                    navigate('/checkout');
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-theme-primary py-2.5 text-xs font-bold uppercase tracking-[0.1em] text-theme-primary-foreground shadow-2xs transition hover:bg-theme-primary-hover active:scale-95"
                >
                  <span>Checkout</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>
          </motion.div>
        </aside>
      )}
    </AnimatePresence>
  );
}
