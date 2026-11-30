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
      className={`touch-press group relative flex w-full flex-col justify-between overflow-hidden rounded-[18px] border bg-white text-left transition-all duration-200 select-none shadow-[0_2px_10px_rgba(16,42,32,0.04)] ${
        isAvailable
          ? quantity > 0
            ? 'border-[#064E35] ring-1 ring-[#064E35]/20 shadow-[0_6px_18px_rgba(6,78,53,0.09)]'
            : 'border-[#DCE8DF] hover:-translate-y-0.5 hover:border-[#087443]/50 hover:shadow-[0_8px_22px_rgba(6,78,53,0.08)]'
          : 'border-[#DCE8DF]/60 opacity-55 cursor-not-allowed'
      } ${className}`}
    >
      {/* 4:3 Product Image Container */}
      <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden bg-[#F7F3EA]">
        <ImageWithFallback
          src={product?.image}
          alt={product?.name || 'Dish'}
          fallbackText={product?.name || 'Dish'}
          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
        />

        {/* Product Availability Indicator */}
        <span
          className="absolute left-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-md border border-[#22C55E]/40 bg-white/90 backdrop-blur-xs shadow-2xs"
          title={isAvailable ? 'Available' : 'Unavailable'}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              isAvailable ? 'bg-[#22C55E]' : 'bg-[#EF4444]'
            }`}
          />
        </span>

        {/* Size / Variant Badge */}
        {hasVariants && (
          <span className="absolute right-2.5 top-2.5 rounded-full border border-[#DCE8DF] bg-white/95 px-2 py-0.5 text-[10px] font-bold text-[#064E35] shadow-2xs backdrop-blur-xs">
            {product.variants.length} Sizes
          </span>
        )}

        {/* In-Cart Quantity Badge */}
        {quantity > 0 && (
          <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1 rounded-full bg-[#064E35] px-2.5 py-0.5 text-xs font-extrabold text-white shadow-sm">
            <Check size={12} strokeWidth={3} className="text-[#22C55E]" />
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
          <h4 className="font-display text-sm font-bold leading-snug text-[#102A20] line-clamp-1">
            {product?.name || 'Menu Item'}
          </h4>
          {product?.description && (
            <p className="mt-0.5 text-[11px] font-normal text-[#64748B] line-clamp-1">
              {product.description}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#DCE8DF]/70 pt-2.5">
          <span className="font-display text-base font-extrabold text-[#087443] tabular-nums">
            {formatMoney(price, currency)}
          </span>

          <span
            className={`inline-flex h-8 w-8 items-center justify-center rounded-xl transition-all duration-200 ${
              quantity > 0
                ? 'bg-[#064E35] text-white shadow-xs'
                : 'bg-[#DCFCE7] text-[#064E35] group-hover:bg-[#064E35] group-hover:text-white'
            }`}
          >
            <Plus size={16} strokeWidth={2.5} />
          </span>
        </div>
      </div>
    </button>
  );
}
