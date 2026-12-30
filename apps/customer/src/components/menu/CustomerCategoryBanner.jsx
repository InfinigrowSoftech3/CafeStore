import { getCategoryIcon } from '../../utils/categoryIcons';

export default function CustomerCategoryBanner({ category, itemCount }) {
  const catName = category?.name || 'Menu';
  const subtitle = category?.description || category?.subtitle || '';
  const Icon = getCategoryIcon(category);

  return (
    <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--border)] pb-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-elevated)] text-[var(--primary)]">
          <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="truncate font-sora text-xl font-semibold leading-tight tracking-tight text-[var(--text-primary)]">
            {catName}
          </h2>
          {subtitle && (
            <p className="mt-0.5 text-sm leading-snug text-[var(--text-secondary)]">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {typeof itemCount === 'number' && (
        <span className="shrink-0 text-xs font-medium tabular-nums text-[var(--text-secondary)]">
          {itemCount} {itemCount === 1 ? 'item' : 'items'}
        </span>
      )}
    </div>
  );
}
