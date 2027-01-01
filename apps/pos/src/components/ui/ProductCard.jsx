import React from 'react';
import { Plus, Check } from 'lucide-react';
import { formatMoney, ImageWithFallback } from '@cafe/shared';

export default function ProductCard({
  product,
  currency = '₹',
  inCartQty = 0,
  cartQuantity = 0,
  onSelect,
  onClick,
  className = '',
}) {
  const isAvailable = product?.available !== false;
  const hasVariants = product?.variants && product.variants.length > 0;
  const price = product?.price || 0;
  const quantity = inCartQty || cartQuantity || 0;

  const handleAction = () => {
    if (!isAvailable) return;
    if (onClick) onClick(product);
    else if (onSelect) onSelect(product);
  };

  return (
    <button
      type="button"
      onClick={handleAction}
      disabled={!isAvailable}
      aria-label={`${product?.name || 'Product'}, ${formatMoney(price, currency)}${
        !isAvailable ? ' - Out of stock' : ''
      }${quantity > 0 ? `, ${quantity} in order` : ''}`}
      className={`touch-press group relative flex w-full flex-col justify-between overflow-hidden rounded-[16px] border bg-theme-surface text-left transition-all duration-150 select-none shadow-[0_1px_3px_rgba(0,0,0,0.05)] ${
        isAvailable
          ? quantity > 0
            ? 'border-theme-primary ring-1 ring-[var(--theme-focus-ring)] shadow-[0_6px_18px_var(--theme-focus-ring)]'
            : 'border-theme-border hover:-translate-y-0.5 hover:border-theme-primary hover:shadow-[0_8px_20px_var(--theme-focus-ring)] cursor-pointer'
          : 'border-theme-border bg-theme-surface-muted opacity-65 cursor-not-allowed'
      } ${className}`}
    >
      {/* 4:3 Product Image Container */}
      <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden bg-theme-background">
        <ImageWithFallback
          src={product?.image}
          alt={product?.name || 'Dish'}
          fallbackText={product?.name || 'Dish'}
          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
        />

        {/* Semantic Product Availability Indicator */}
        <span
          className="absolute left-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-md border border-theme-border bg-theme-surface/95 backdrop-blur-xs shadow-2xs"
          title={isAvailable ? 'Available' : 'Unavailable'}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              isAvailable ? 'bg-theme-success' : 'bg-theme-danger'
            }`}
          />
        </span>

        {/* Size / Variant Badge */}
        {hasVariants && (
          <span className="absolute right-2.5 top-2.5 rounded-full border border-theme-border bg-theme-surface/95 px-2 py-0.5 text-[10px] font-semibold text-theme-primary-text shadow-2xs backdrop-blur-xs">
            {product.variants.length} Sizes
          </span>
        )}

        {/* In-Cart Quantity Badge */}
        {quantity > 0 && (
          <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1 rounded-full bg-theme-primary px-2.5 py-0.5 text-xs font-bold text-theme-primary-foreground shadow-sm">
            <Check size={12} strokeWidth={3} className="text-theme-primary-foreground" />
            <span className="font-mono tabular-nums">{quantity}</span>
          </div>
        )}

        {/* Out-of-stock Overlay */}
        {!isAvailable && (
          <div className="absolute inset-0 flex items-center justify-center bg-theme-surface/80 backdrop-blur-xs">
            <span className="rounded-full border border-theme-danger-border bg-theme-danger-bg px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-theme-danger-text">
              Out of stock
            </span>
          </div>
        )}
      </div>

      {/* Product Information */}
      <div className="flex flex-1 flex-col justify-between gap-2.5 p-3.5">
        <div>
          <h4 className="font-display text-sm font-bold leading-snug text-theme-text-primary line-clamp-1">
            {product?.name || 'Menu Item'}
          </h4>
          {product?.description && (
            <p className="mt-0.5 text-[11px] font-normal text-theme-text-secondary line-clamp-1">
              {product.description}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-theme-divider pt-2.5">
          <span className="font-display text-base font-bold text-theme-primary-text tabular-nums">
            {formatMoney(price, currency)}
          </span>

          <span
            className={`inline-flex h-8 w-8 items-center justify-center rounded-xl transition-colors duration-150 ${
              !isAvailable
                ? 'bg-theme-surface-muted text-theme-text-muted'
                : quantity > 0
                ? 'bg-theme-primary text-theme-primary-foreground shadow-xs'
                : 'bg-theme-primary-subtle text-theme-primary-text group-hover:bg-theme-primary group-hover:text-theme-primary-foreground'
            }`}
          >
            <Plus size={16} strokeWidth={2.5} />
          </span>
        </div>
      </div>
    </button>
  );
}
