import { useEffect, useRef } from 'react';
import { LayoutGrid } from 'lucide-react';
import { getCategoryIcon } from '../../utils/categoryIcons';

export default function CustomerCategoryCircles({
  categories = [],
  selectedCategory = 'all',
  countsByCategoryId = {},
  totalCount = 0,
  onSelectCategory,
}) {
  const scrollRef = useRef(null);

  // Keep active category chip scrolled smoothly into horizontal view
  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    const activeBtn = container.querySelector('[aria-pressed="true"]');
    if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
      activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    }
  }, [selectedCategory]);

  return (
    <div className="relative w-full">
      <div
        ref={scrollRef}
        role="tablist"
        aria-label="Menu categories"
        className="no-scrollbar scroll-fade-right flex items-center gap-1.5 overflow-x-auto py-1 pr-6 sm:pr-0"
      >
        <button
          type="button"
          role="tab"
          aria-selected={selectedCategory === 'all'}
          aria-pressed={selectedCategory === 'all'}
          onClick={() => onSelectCategory('all')}
          className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-xs font-semibold transition-colors active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
            selectedCategory === 'all'
              ? 'border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]'
              : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] hover:border-[var(--primary)] hover:bg-[var(--surface-elevated)]'
          }`}
        >
          <LayoutGrid size={15} strokeWidth={1.75} aria-hidden="true" />
          <span>All</span>
          {totalCount > 0 && (
            <span
              className={`tabular-nums text-[11px] font-medium ${
                selectedCategory === 'all' ? 'opacity-80' : 'text-[var(--text-secondary)]'
              }`}
            >
              {totalCount}
            </span>
          )}
        </button>

        {categories.map((cat) => {
          const isSelected = selectedCategory === cat._id;
          const Icon = getCategoryIcon(cat);
          const count = countsByCategoryId[String(cat._id)];

          return (
            <button
              key={cat._id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-pressed={isSelected}
              onClick={() => onSelectCategory(cat._id)}
              className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-xs font-semibold transition-colors active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
                isSelected
                  ? 'border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] hover:border-[var(--primary)] hover:bg-[var(--surface-elevated)]'
              }`}
            >
              <Icon size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>{cat.name}</span>
              {typeof count === 'number' && count > 0 && (
                <span
                  className={`tabular-nums text-[11px] font-medium ${
                    isSelected ? 'opacity-80' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
