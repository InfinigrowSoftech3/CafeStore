import React from 'react';
import { UtensilsCrossed } from 'lucide-react';
import ProductCard from '../ui/ProductCard';
import { ProductCardSkeleton } from '../ui/Skeleton';
import EmptyState from '../ui/EmptyState';
import ErrorState from '../ui/ErrorState';

export default function ProductGrid({
  products = [],
  loading = false,
  error = null,
  currency = '₹',
  cartQuantityByProduct = {},
  onProductClick,
  onRetry,
  onClearFilters,
}) {
  return (
    <div className="flex-1 overflow-y-auto p-4 pos-scrollbar">
      {loading ? (
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </div>
      ) : error ? (
        <div className="py-12">
          <ErrorState
            title="Menu catalog could not be loaded"
            message={error}
            onRetry={onRetry}
          />
        </div>
      ) : products.length === 0 ? (
        <div className="py-12">
          <EmptyState
            icon={UtensilsCrossed}
            title="No dishes found"
            description="Try adjusting your search query, station filter, or category."
            actionLabel="Clear Filters"
            onAction={onClearFilters}
          />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-4">
          {products.map((prod) => (
            <ProductCard
              key={prod._id}
              product={prod}
              currency={currency}
              cartQuantity={cartQuantityByProduct[prod._id] || 0}
              onClick={() => onProductClick(prod)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
