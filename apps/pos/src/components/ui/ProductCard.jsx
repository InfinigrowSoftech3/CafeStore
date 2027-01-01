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
      className={`touch-press group relative flex w-full flex-col justify-between overflow-hidden rounded-[16px] border bg-[var(--color-surface,#FFFFFF)] text-left transition-all duration-150 select-none shadow-[0_1px_3px_rgba(17,24,39,0.05)] ${
        isAvailable
          ? quantity > 0
            ? 'border-[var(--color-primary)] ring-1 ring-[var(--color-focus-ring)] shadow-[0_6px_18px_var(--color-focus-ring)]'
            : 'border-[var(--color-border,#E5E7EB)] hover:-translate-y-0.5 hover:border-[var(--color-primary)] hover:shadow-[0_8px_20px_var(--color-focus-ring)] cursor-pointer'
          : 'border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface-secondary,#F1F5F9)] opacity-65 cursor-not-allowed'
      } ${className}`}
    >
      {/* 4:3 Product Image Container */}
      <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden bg-[var(--color-background,#F8FAF9)]">
        <ImageWithFallback
          src={product?.image}
          alt={product?.name || 'Dish'}
          fallbackText={product?.name || 'Dish'}
          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
        />

        {/* Semantic Product Availability Indicator */}
        <span
          className="absolute left-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-md border border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)]/95 backdrop-blur-xs shadow-2xs"
          title={isAvailable ? 'Available' : 'Unavailable'}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              isAvailable ? 'bg-[#16A34A]' : 'bg-[#EF4444]'
            }`}
          />
        </span>

        {/* Size / Variant Badge */}
        {hasVariants && (
          <span className="absolute right-2.5 top-2.5 rounded-full border border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)]/95 px-2 py-0.5 text-[10px] font-semibold text-[var(--color-primary)] shadow-2xs backdrop-blur-xs">
            {product.variants.length} Sizes
          </span>
        )}

        {/* In-Cart Quantity Badge */}
        {quantity > 0 && (
          <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1 rounded-full bg-[var(--color-primary)] px-2.5 py-0.5 text-xs font-bold text-[var(--color-primary-foreground,#FFFFFF)] shadow-sm">
            <Check size={12} strokeWidth={3} className="text-white" />
            <span className="font-mono tabular-nums">{quantity}</span>
          </div>
        )}

        {/* Out-of-stock Overlay */}
        {!isAvailable && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/80 backdrop-blur-xs">
            <span className="rounded-full border border-red-200 bg-red-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#EF4444]">
              Out of stock
            </span>
          </div>
        )}
      </div>

      {/* Product Information */}
      <div className="flex flex-1 flex-col justify-between gap-2.5 p-3.5">
        <div>
          <h4 className="font-display text-sm font-bold leading-snug text-[var(--color-text-primary,#111827)] line-clamp-1">
            {product?.name || 'Menu Item'}
          </h4>
          {product?.description && (
            <p className="mt-0.5 text-[11px] font-normal text-[var(--color-text-secondary,#64748B)] line-clamp-1">
              {product.description}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--color-border,#F1F5F9)] pt-2.5">
          <span className="font-display text-base font-bold text-[var(--color-primary)] tabular-nums">
            {formatMoney(price, currency)}
          </span>

          <span
            className={`inline-flex h-8 w-8 items-center justify-center rounded-xl transition-colors duration-150 ${
              !isAvailable
                ? 'bg-[var(--color-surface-secondary,#F1F5F9)] text-[var(--color-text-secondary,#64748B)]'
                : quantity > 0
                ? 'bg-[var(--color-primary)] text-[var(--color-primary-foreground,#FFFFFF)] shadow-xs'
                : 'bg-[var(--color-primary-soft)] text-[var(--color-primary)] group-hover:bg-[var(--color-primary)] group-hover:text-[var(--color-primary-foreground,#FFFFFF)]'
            }`}
          >
            <Plus size={16} strokeWidth={2.5} />
          </span>
        </div>
      </div>
    </button>
  );
}
