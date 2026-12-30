export default function CustomerSubcategoryTabs({
  subcategories = [],
  selectedSubcategory = 'all',
  onSelectSubcategory,
}) {
  if (!subcategories || subcategories.length === 0) {
    return null;
  }

  return (
    <div className="relative w-full py-1">
      <div className="no-scrollbar scroll-fade-right flex items-center gap-2 overflow-x-auto pb-1 pr-6">
        <button
          type="button"
          onClick={() => onSelectSubcategory('all')}
          className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-full border px-3.5 text-xs font-semibold transition-colors active:scale-[0.97] ${
            selectedSubcategory === 'all'
              ? 'border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]'
              : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] hover:border-[var(--primary)]'
          }`}
        >
          All
        </button>

        {subcategories.map((sub) => {
          const id = typeof sub === 'string' ? sub : sub._id || sub.id || sub.name;
          const label = typeof sub === 'string' ? sub : sub.name || sub.title;
          const isSelected = selectedSubcategory === id;

          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectSubcategory(id)}
              className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-full border px-3.5 text-xs font-semibold transition-colors active:scale-[0.97] ${
                isSelected
                  ? 'border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] hover:border-[var(--primary)]'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
