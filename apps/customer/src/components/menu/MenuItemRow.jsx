import { useState } from 'react';
import { Plus, Minus, Clock, Coffee, SlidersHorizontal, Heart } from 'lucide-react';
import toast from 'react-hot-toast';
import useCartStore from '../../context/cartStore';
import { useTenant } from '../../context/TenantContext';
import VegMark from './VegMark';

const CURRENCY_MAP = {
  '₹': 'INR',
  '$': 'USD',
  '€': 'EUR',
  '£': 'GBP',
};

function formatCardPrice(value, currency = 'INR') {
  const num = Number(value || 0);
  const normalized =
    CURRENCY_MAP[currency] || (currency && currency.length === 3 ? currency.toUpperCase() : 'INR');
  const fractionDigits = Number.isInteger(num) ? 0 : 2;

  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: normalized,
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }).format(num);
  } catch {
    return `₹${num.toLocaleString('en-IN', {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    })}`;
  }
}

export function MenuItemSkeleton() {
  return (
    <article
      aria-hidden="true"
      className="flex flex-row-reverse items-start justify-between gap-4 border-b border-[var(--border)] py-4 sm:flex-col sm:justify-start sm:gap-0 sm:overflow-hidden sm:rounded-xl sm:border sm:bg-[var(--surface)] sm:p-0"
    >
      <div className="h-24 w-24 shrink-0 rounded-lg skeleton sm:aspect-[16/10] sm:h-auto sm:w-full sm:rounded-none" />
      <div className="flex min-w-0 flex-1 flex-col sm:w-full sm:p-4">
        <div className="mb-2 flex items-center gap-2">
          <span className="h-3.5 w-3.5 rounded-[3px] skeleton" />
          <span className="h-3 w-12 rounded skeleton" />
        </div>
        <span className="h-4 w-3/4 rounded skeleton" />
        <span className="mt-2 h-3 w-full rounded skeleton" />
        <span className="mt-1 h-3 w-2/3 rounded skeleton" />
        <div className="mt-4 flex items-center justify-between gap-2 sm:mt-auto sm:pt-4">
          <span className="h-4 w-12 rounded skeleton" />
          <span className="h-9 w-[72px] rounded-full skeleton" />
        </div>
      </div>
    </article>
  );
}

export default function MenuItemRow({
  product,
  onSelect,
  isFavorite = false,
  onToggleFavorite,
  isKitchenOpen = true,
  eager = false,
}) {
  const tenant = useTenant();
  const { items, addItem, updateQuantity, tableNumber, openScanner } = useCartStore();
  const [imgError, setImgError] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);

  const isAvailable =
    isKitchenOpen &&
    product.available !== false &&
    product.scheduledAvailable !== false &&
    product.inventoryAvailable !== false;

  const hasCustomizations =
    (Array.isArray(product.addons) && product.addons.length > 0) ||
    (Array.isArray(product.variants) && product.variants.length > 0);

  const cartItems = items.filter((i) => i.product === product._id);
  const totalQtyInCart = cartItems.reduce((sum, i) => sum + i.quantity, 0);

  const handleQuickAdd = (e) => {
    e.stopPropagation();
    if (!isAvailable) return;

    if (!tableNumber) {
      toast.error('Scan your table QR code to start ordering.');
      openScanner();
      return;
    }

    if (hasCustomizations) {
      onSelect(product);
      return;
    }

    const added = addItem(product, 1, [], null, '');
    if (added) {
      toast.success(`${product.name} added to order`);
    }
  };

  const handleIncrement = (e) => {
    e.stopPropagation();
    if (!isAvailable) return;
    if (hasCustomizations) {
      onSelect(product);
      return;
    }
    const added = addItem(product, 1, [], null, '');
    if (added) {
      toast.success(`Added another ${product.name}`);
    }
  };

  const handleDecrement = (e) => {
    e.stopPropagation();
    if (hasCustomizations) {
      if (cartItems.length === 1) {
        updateQuantity(cartItems[0].key, cartItems[0].quantity - 1);
      } else {
        onSelect(product);
      }
      return;
    }
    if (cartItems.length > 0) {
      updateQuantity(cartItems[0].key, cartItems[0].quantity - 1);
    }
  };

  const handleHeartClick = (e) => {
    e.stopPropagation();
    if (onToggleFavorite) {
      onToggleFavorite(product._id);
    }
  };

  const isVeg = product.isVeg !== undefined ? product.isVeg : product.isVegetarian !== false;
  const showImage = Boolean(product.image && !imgError);

  return (
    <article
      role={isAvailable ? 'button' : undefined}
      tabIndex={isAvailable ? 0 : undefined}
      onClick={isAvailable ? () => onSelect(product) : undefined}
      onKeyDown={
        isAvailable
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelect(product);
              }
            }
          : undefined
      }
      className={`group flex flex-row-reverse items-start justify-between gap-4 border-b border-[var(--border)] py-4 transition-colors select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] sm:flex-col sm:justify-start sm:gap-0 sm:overflow-hidden sm:rounded-xl sm:border sm:bg-[var(--surface)] sm:p-0 ${
        isAvailable
          ? 'cursor-pointer sm:hover:border-[var(--primary)] sm:hover:shadow-[0_4px_16px_-4px_rgb(var(--theme-primary-rgb)/0.10)]'
          : 'cursor-default opacity-65'
      }`}
    >
      {/* Thumbnail — compact 96x96 square on mobile, clean 16:10 header on tablet/desktop */}
      <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-lg bg-[var(--surface-elevated)] sm:aspect-[16/10] sm:h-auto sm:w-full sm:rounded-none sm:border-b sm:border-[var(--border)]">
        {showImage ? (
          <>
            {!imgLoaded && (
              <div className="absolute inset-0 skeleton" aria-hidden="true" />
            )}
            <img
              src={product.image}
              alt={product.name}
              loading={eager ? 'eager' : 'lazy'}
              decoding="async"
              onLoad={() => setImgLoaded(true)}
              onError={() => setImgError(true)}
              className={`h-full w-full object-cover object-center transition-[transform,opacity] duration-300 ${
                imgLoaded ? 'opacity-100' : 'opacity-0'
              } ${isAvailable ? 'sm:group-hover:scale-[1.03]' : 'grayscale-[45%]'}`}
            />
          </>
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-[var(--surface-elevated)] text-[var(--text-secondary)]">
            <Coffee size={24} strokeWidth={1.5} aria-hidden="true" />
          </div>
        )}

        {/* Popular pill — desktop only to keep mobile 96x96 thumbnail crisp */}
        {product.popular && isAvailable && (
          <span className="absolute left-3 top-3 hidden rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--primary)] shadow-sm sm:inline-flex">
            Popular
          </span>
        )}

        {/* Favorite button — desktop overlay (mobile keeps thumbnail clean) */}
        {onToggleFavorite && (
          <button
            type="button"
            onClick={handleHeartClick}
            aria-label={isFavorite ? `Remove ${product.name} from favorites` : `Add ${product.name} to favorites`}
            aria-pressed={isFavorite}
            className={`absolute right-2.5 top-2.5 hidden h-9 w-9 items-center justify-center rounded-full border shadow-sm transition-colors active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] sm:flex ${
              isFavorite
                ? 'border-transparent bg-theme-danger text-white'
                : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Heart
              size={15}
              strokeWidth={1.75}
              fill={isFavorite ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
          </button>
        )}

        {/* Unavailable overlay */}
        {!isAvailable && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50 p-1 text-center">
            <span className="rounded-md bg-black/80 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
              Unavailable
            </span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex min-w-0 flex-1 flex-col sm:w-full sm:p-4">
        {/* Meta row: veg indicator, prep time, subtle popular text on mobile */}
        <div className="mb-1.5 flex items-center gap-2 text-xs text-[var(--text-secondary)]">
          <VegMark isVeg={isVeg} size={14} />
          {product.prepTime ? (
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Clock size={12} strokeWidth={1.75} aria-hidden="true" />
              <span>{product.prepTime} min</span>
            </span>
          ) : null}
          {product.popular && isAvailable && (
            <span className="text-[11px] font-semibold text-[var(--primary)] sm:hidden">
              Popular
            </span>
          )}
        </div>

        <h3 className="line-clamp-2 font-sora text-[15px] font-semibold leading-snug text-[var(--text-primary)] transition-colors group-hover:text-[var(--primary)]">
          {product.name}
        </h3>

        {product.description && (
          <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-[var(--text-secondary)]">
            {product.description}
          </p>
        )}

        {hasCustomizations && (
          <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-[var(--primary)]">
            <SlidersHorizontal size={12} strokeWidth={1.75} aria-hidden="true" />
            <span>Customisable</span>
          </div>
        )}

        {/* Footer: price + action button aligned cleanly */}
        <div
          className="mt-3 flex items-center justify-between gap-3 sm:mt-auto sm:pt-4"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex min-w-0 items-baseline gap-2">
            <span className="font-sora text-[15px] font-bold leading-none tabular-nums text-[var(--text-primary)]">
              {formatCardPrice(product.price, tenant?.currency)}
            </span>
            {product.originalPrice && product.originalPrice > product.price && (
              <span className="text-xs tabular-nums text-[var(--text-secondary)] line-through">
                {formatCardPrice(product.originalPrice, tenant?.currency)}
              </span>
            )}
          </div>

          <div className="shrink-0">
            {!isAvailable ? (
              <span className="inline-flex min-h-[36px] items-center rounded-full bg-[var(--surface-elevated)] px-3 text-xs font-medium text-[var(--text-secondary)]">
                Sold out
              </span>
            ) : totalQtyInCart > 0 && !hasCustomizations ? (
              <div className="inline-flex h-9 items-center rounded-full border border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]">
                <button
                  type="button"
                  onClick={handleDecrement}
                  aria-label={`Decrease quantity of ${product.name}`}
                  className="flex h-9 w-9 items-center justify-center rounded-l-full transition-colors hover:bg-black/10 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                >
                  <Minus size={14} strokeWidth={2} />
                </button>
                <span className="min-w-[20px] text-center text-xs font-bold tabular-nums">
                  {totalQtyInCart}
                </span>
                <button
                  type="button"
                  onClick={handleIncrement}
                  aria-label={`Increase quantity of ${product.name}`}
                  className="flex h-9 w-9 items-center justify-center rounded-r-full transition-colors hover:bg-black/10 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                >
                  <Plus size={14} strokeWidth={2} />
                </button>
              </div>
            ) : totalQtyInCart > 0 && hasCustomizations ? (
              <button
                type="button"
                onClick={() => onSelect(product)}
                aria-label={`Customize ${product.name} (${totalQtyInCart} in order)`}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--primary)] px-3.5 text-xs font-semibold text-[var(--primary-foreground)] transition-colors hover:bg-[var(--primary-hover)] active:scale-[0.97]"
              >
                <span className="tabular-nums">{totalQtyInCart} in order</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleQuickAdd}
                aria-label={`Add ${product.name} to order`}
                className="inline-flex h-9 min-w-[74px] items-center justify-center gap-1 rounded-full border border-[var(--primary)] bg-[var(--surface)] px-3.5 text-xs font-semibold text-[var(--primary)] transition-colors hover:bg-[var(--primary)] hover:text-[var(--primary-foreground)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
              >
                <span>Add</span>
                <Plus size={14} strokeWidth={2} />
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
