import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { X, Plus, Minus, ShoppingBag, Clock, QrCode, Check, Coffee } from 'lucide-react';
import toast from 'react-hot-toast';
import useCartStore from '../../context/cartStore';
import { useTenant } from '../../context/TenantContext';
import { formatMoney } from '../../utils/money';
import VegMark from './VegMark';

function getInstructionPresets(product) {
  const station = String(product?.kitchenStation || '').toUpperCase();
  const catName = String(
    typeof product?.category === 'object' ? product.category?.name || '' : ''
  ).toLowerCase();
  const name = String(product?.name || '').toLowerCase();

  if (station === 'DESSERT' || station === 'BAKERY' || /dessert|bakery|cake|pastry|croissant|tiramisu/.test(catName + ' ' + name)) {
    return ['Serve warm', 'Less sweet', 'Extra napkin'];
  }
  if (station === 'BAR' || /brew|coffee|tea|latte|espresso|beverage|drink|shake|cooler/.test(catName)) {
    if (/cold|iced|shake|cooler|smoothie|juice/.test(catName + ' ' + name)) {
      return ['Less ice', 'No sugar', 'Less sweet'];
    }
    return ['Extra hot', 'No sugar', 'Less sweet'];
  }
  return ['Mild spicy', 'No onions', 'Sauce on side'];
}

export default function ProductModal({ product, onClose }) {
  const tenant = useTenant();
  const { addItem, tableNumber, openScanner } = useCartStore();
  const [quantity, setQuantity] = useState(1);
  const [selectedAddons, setSelectedAddons] = useState([]);
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [instructions, setInstructions] = useState('');
  const [imgError, setImgError] = useState(false);
  const instructionsRef = useRef(null);

  const variants = Array.isArray(product?.variants) ? product.variants : [];
  const addons = Array.isArray(product?.addons) ? product.addons : [];
  const milkAddons = addons.filter((addon) => /milk/i.test(addon.name));
  const regularAddons = addons.filter((addon) => !/milk/i.test(addon.name));
  const presets = getInstructionPresets(product);

  const isAvailable =
    product.available !== false &&
    product.scheduledAvailable !== false &&
    product.inventoryAvailable !== false;
  const maxQty = product.maxOrderableQty ?? 99;
  const isVeg = product.isVeg !== undefined ? product.isVeg : product.isVegetarian !== false;

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    const nextVariants = Array.isArray(product?.variants) ? product.variants : [];
    setSelectedVariant(nextVariants.length > 0 ? nextVariants[0] : null);
    return () => {
      document.body.style.overflow = '';
    };
  }, [product?._id, product?.variants]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const toggleAddon = (addon) => {
    setSelectedAddons((previous) => {
      const selected = previous.some((item) => item.name === addon.name);
      if (/milk/i.test(addon.name)) {
        return [...previous.filter((item) => !/milk/i.test(item.name)), ...(selected ? [] : [addon])];
      }
      return selected
        ? previous.filter((item) => item.name !== addon.name)
        : [...previous, addon];
    });
  };

  const changeQty = (delta) => {
    setQuantity((prev) => Math.min(maxQty, Math.max(1, prev + delta)));
  };

  const handlePresetInstruction = (text) => {
    setInstructions((prev) => {
      if (!prev) return text;
      if (prev.toLowerCase().includes(text.toLowerCase())) return prev;
      const next = `${prev}, ${text}`;
      return next.length <= 120 ? next : prev;
    });
  };

  const basePrice = selectedVariant ? selectedVariant.price : product.price;
  const addonTotal = selectedAddons.reduce((s, a) => s + a.price, 0);
  const unitPrice = basePrice + addonTotal;
  const total = unitPrice * quantity;

  const handleAdd = () => {
    if (!isAvailable) return;
    if (!tableNumber) {
      toast.error('Scan your table QR code to start ordering.');
      openScanner();
      return;
    }
    if (quantity > maxQty) {
      toast.error(`Only ${maxQty} available. Please reduce your quantity.`);
      return;
    }
    const added = addItem(product, quantity, selectedAddons, selectedVariant, instructions.trim());
    if (added) {
      toast.success(`${product.name} added to order`);
      onClose();
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-modal-title"
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-[540px] flex-col overflow-hidden rounded-t-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl sm:rounded-2xl"
      >
        {/* Mobile drag handle */}
        <div className="flex justify-center pb-1 pt-2 sm:hidden" aria-hidden="true">
          <div className="h-1 w-10 rounded-full bg-[var(--border)]" />
        </div>

        {/* Image Header */}
        <div className="relative h-56 shrink-0 overflow-hidden bg-[var(--surface-elevated)] sm:h-60">
          {product.image && !imgError ? (
            <img
              src={product.image}
              alt={product.name}
              onError={() => setImgError(true)}
              className={`h-full w-full object-cover object-center ${!isAvailable ? 'opacity-50 grayscale' : ''}`}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[var(--text-secondary)]">
              <Coffee size={40} strokeWidth={1.5} aria-hidden="true" />
            </div>
          )}

          {/* Close button */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close item details"
            className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] shadow-md transition-colors hover:bg-[var(--surface-elevated)] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
          >
            <X size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="no-scrollbar flex-1 space-y-5 overflow-y-auto p-4 scroll-pb-24 sm:p-6">
          {/* Title, meta, price */}
          <div className="space-y-2 border-b border-[var(--border)] pb-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
              <VegMark isVeg={isVeg} size={14} />
              <span>{isVeg ? 'Vegetarian' : 'Non-Vegetarian'}</span>
              {product.prepTime ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Clock size={13} strokeWidth={1.75} aria-hidden="true" />
                    <span>{product.prepTime} min</span>
                  </span>
                </>
              ) : null}
              {product.popular && isAvailable && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-[var(--primary)]">Popular</span>
                </>
              )}
            </div>

            <div className="flex items-start justify-between gap-4">
              <h2
                id="product-modal-title"
                className="font-sora text-xl font-bold leading-tight tracking-tight text-[var(--text-primary)]"
              >
                {product.name}
              </h2>
              <span className="shrink-0 font-sora text-lg font-bold tabular-nums text-[var(--text-primary)]">
                {formatMoney(basePrice, tenant.currency)}
              </span>
            </div>

            {product.description && (
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                {product.description}
              </p>
            )}
          </div>

          {/* Variants */}
          {variants.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                  Size / Option
                </p>
                <span className="text-[11px] font-medium text-[var(--text-secondary)]">Required</span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {variants.map((v) => {
                  const isSelected = selectedVariant?.name === v.name;
                  return (
                    <button
                      key={v.name}
                      type="button"
                      onClick={() => setSelectedVariant(v)}
                      aria-pressed={isSelected}
                      className={`flex min-h-[46px] items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                        isSelected
                          ? 'border-[var(--primary)] bg-[var(--soft-bg,var(--surface-elevated))] text-[var(--text-primary)]'
                          : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] hover:border-[var(--primary)]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 text-sm font-medium">
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                            isSelected ? 'border-[var(--primary)] bg-[var(--primary)]' : 'border-[var(--text-secondary)]'
                          }`}
                        >
                          {isSelected && <span className="h-1.5 w-1.5 rounded-full bg-theme-primary-foreground" />}
                        </span>
                        <span>{v.name}</span>
                      </span>
                      <span className="text-xs font-semibold tabular-nums text-[var(--text-primary)]">
                        {formatMoney(v.price, tenant.currency)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Milk Options */}
          {milkAddons.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                Choice of Milk
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {milkAddons.map((milk) => {
                  const selected = selectedAddons.some((addon) => addon.name === milk.name);
                  return (
                    <button
                      key={milk.name}
                      type="button"
                      onClick={() => toggleAddon(milk)}
                      aria-pressed={selected}
                      className={`flex min-h-[44px] items-center justify-between rounded-xl border px-3.5 py-2 text-sm transition-colors ${
                        selected
                          ? 'border-[var(--primary)] bg-[var(--soft-bg,var(--surface-elevated))] font-semibold text-[var(--text-primary)]'
                          : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] hover:border-[var(--primary)]'
                      }`}
                    >
                      <span>{milk.name}</span>
                      <span className="text-xs font-semibold tabular-nums">
                        +{formatMoney(milk.price, tenant.currency)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Add-ons */}
          {regularAddons.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                Add-ons
              </p>
              <div className="divide-y divide-[var(--border)] overflow-hidden rounded-xl border border-[var(--border)]">
                {regularAddons.map((addon) => {
                  const selected = selectedAddons.some((a) => a.name === addon.name);
                  return (
                    <button
                      key={addon.name}
                      type="button"
                      onClick={() => toggleAddon(addon)}
                      aria-pressed={selected}
                      className={`flex min-h-[46px] w-full items-center justify-between px-3.5 py-2.5 text-left text-sm transition-colors ${
                        selected
                          ? 'bg-[var(--soft-bg,var(--surface-elevated))] font-semibold text-[var(--text-primary)]'
                          : 'bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-elevated)]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                            selected
                              ? 'border-[var(--primary)] bg-[var(--primary)] text-theme-primary-foreground'
                              : 'border-[var(--text-secondary)] bg-[var(--surface)]'
                          }`}
                        >
                          {selected && <Check size={12} strokeWidth={2.5} />}
                        </span>
                        <span>{addon.name}</span>
                      </span>
                      <span className="text-xs font-semibold tabular-nums">
                        +{formatMoney(addon.price, tenant.currency)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Special Instructions */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="special-instructions-input"
                className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]"
              >
                Special Instructions
              </label>
              <span className="text-[11px] tabular-nums text-[var(--text-secondary)]">
                {instructions.length}/120
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {presets.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handlePresetInstruction(preset)}
                  className="inline-flex min-h-[36px] items-center rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--primary)] active:scale-[0.97]"
                >
                  + {preset}
                </button>
              ))}
            </div>

            <input
              ref={instructionsRef}
              id="special-instructions-input"
              type="text"
              placeholder="Any preference for the kitchen..."
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              onFocus={() => {
                setTimeout(() => {
                  instructionsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }, 150);
              }}
              maxLength={120}
              className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]"
            />
          </div>
        </div>

        {/* Sticky Footer */}
        <div
          className="flex shrink-0 items-center gap-3 border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 sm:px-6"
          style={{ paddingBottom: 'calc(12px + env(safe-area-inset-bottom, 0px))' }}
        >
          {/* Quantity stepper */}
          <div className="inline-flex h-11 shrink-0 items-center rounded-full border border-[var(--border)] bg-[var(--surface-elevated)]">
            <button
              type="button"
              onClick={() => changeQty(-1)}
              disabled={!isAvailable || quantity <= 1}
              aria-label="Decrease quantity"
              className="flex h-11 w-10 items-center justify-center rounded-l-full text-[var(--text-primary)] transition-colors hover:bg-[var(--border)] disabled:opacity-35"
            >
              <Minus size={15} strokeWidth={2} />
            </button>
            <span className="min-w-[24px] text-center font-sora text-sm font-bold tabular-nums text-[var(--text-primary)]">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => changeQty(1)}
              disabled={!isAvailable || quantity >= maxQty}
              aria-label="Increase quantity"
              className="flex h-11 w-10 items-center justify-center rounded-r-full text-[var(--text-primary)] transition-colors hover:bg-[var(--border)] disabled:opacity-35"
            >
              <Plus size={15} strokeWidth={2} />
            </button>
          </div>

          {/* Primary Add CTA */}
          <button
            type="button"
            onClick={handleAdd}
            disabled={!isAvailable}
            className={`flex h-11 min-w-0 flex-1 items-center justify-between gap-2 whitespace-nowrap rounded-full px-5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
              !isAvailable
                ? 'cursor-not-allowed bg-[var(--surface-elevated)] text-[var(--text-secondary)]'
                : 'bg-[var(--primary)] text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)] active:scale-[0.98]'
            }`}
          >
            <span className="inline-flex items-center gap-2 whitespace-nowrap">
              {!isAvailable ? (
                <span>Unavailable</span>
              ) : !tableNumber ? (
                <>
                  <QrCode size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>Scan Table</span>
                </>
              ) : (
                <>
                  <ShoppingBag size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>Add to Order</span>
                </>
              )}
            </span>
            {isAvailable && (
              <span className="shrink-0 font-sora text-sm font-bold tabular-nums">
                {formatMoney(total, tenant.currency)}
              </span>
            )}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
