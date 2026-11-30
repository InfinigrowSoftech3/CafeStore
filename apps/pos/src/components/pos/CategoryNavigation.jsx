import React from 'react';
import CategoryChip from '../ui/CategoryChip';
import { CategoryChipSkeleton } from '../ui/Skeleton';

const getCategoryIcon = (catName) => {
  const n = String(catName || '').toLowerCase();
  if (n.includes('coffee') || n.includes('brew')) return '☕';
  if (n.includes('cold') || n.includes('tonic') || n.includes('drink') || n.includes('beverage')) return '🧊';
  if (n.includes('bakery') || n.includes('toast') || n.includes('croissant')) return '🥐';
  if (n.includes('meal') || n.includes('pizza') || n.includes('burger') || n.includes('bites')) return '🍕';
  if (n.includes('dessert') || n.includes('cake') || n.includes('sweet')) return '🍰';
  return '🍽️';
};

export default function CategoryNavigation({
  categories = [],
  products = [],
  selectedCategory = 'ALL',
  onSelectCategory,
  loading = false,
}) {
  return (
    <nav
      aria-label="Product categories"
      className="flex items-center gap-2 overflow-x-auto border-b border-[#DCE8DF] bg-[#F7F3EA]/70 px-4 py-2.5 pos-scrollbar shrink-0"
    >
      <CategoryChip
        name="All Menu"
        icon="✨"
        count={products.length}
        isActive={selectedCategory === 'ALL'}
        onClick={() => onSelectCategory('ALL')}
      />
      {loading ? (
        <>
          <CategoryChipSkeleton />
          <CategoryChipSkeleton />
          <CategoryChipSkeleton />
        </>
      ) : (
        categories.map((cat) => {
          const catId = String(cat._id || cat.id || cat);
          const count = products.filter(
            (p) => String(p?.category?._id || p?.category || '') === catId
          ).length;

          return (
            <CategoryChip
              key={catId}
              name={cat.name || String(cat)}
              icon={cat.icon || getCategoryIcon(cat.name)}
              count={count}
              isActive={selectedCategory === catId}
              onClick={() => onSelectCategory(catId)}
            />
          );
        })
      )}
    </nav>
  );
}
