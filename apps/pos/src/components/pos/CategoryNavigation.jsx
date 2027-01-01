import React from 'react';
import { Coffee, CupSoda, Croissant, UtensilsCrossed, CakeSlice, LayoutGrid } from 'lucide-react';
import CategoryChip from '../ui/CategoryChip';
import { CategoryChipSkeleton } from '../ui/Skeleton';

const renderCategoryIcon = (catName) => {
  const n = String(catName || '').toLowerCase();
  if (n.includes('coffee') || n.includes('brew') || n.includes('tea')) return <Coffee size={14} />;
  if (n.includes('cold') || n.includes('tonic') || n.includes('drink') || n.includes('beverage')) return <CupSoda size={14} />;
  if (n.includes('bakery') || n.includes('toast') || n.includes('croissant')) return <Croissant size={14} />;
  if (n.includes('dessert') || n.includes('cake') || n.includes('sweet')) return <CakeSlice size={14} />;
  return <UtensilsCrossed size={14} />;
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
      className="flex items-center gap-2 overflow-x-auto border-b border-theme-border bg-theme-surface px-4 py-2.5 pos-scrollbar shrink-0"
    >
      <CategoryChip
        name="All Menu"
        icon={<LayoutGrid size={14} />}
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
              icon={renderCategoryIcon(cat.name)}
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
