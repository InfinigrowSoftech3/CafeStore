export default function EmptyState({
  icon: Icon,
  title = 'No items found',
  description = 'There are no records to display here yet.',
  action,
  actionLabel,
  actionText,
  onAction,
  secondaryAction,
}) {
  const ctaLabel = actionLabel || actionText;
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-primary)] bg-[var(--bg-card)] py-12 px-6 text-center">
      {Icon && (
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-primary)]">
          <Icon size={22} strokeWidth={1.75} />
        </div>
      )}
      <h3 className="text-base font-semibold text-[var(--text-primary)]">
        {title}
      </h3>
      <p className="mt-1.5 max-w-sm text-sm text-[var(--text-secondary)] leading-relaxed">
        {description}
      </p>
      {(action || (ctaLabel && onAction)) && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          {action ? (
            action
          ) : (
            <button
              type="button"
              onClick={onAction}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--brand-primary)] text-white hover:bg-[var(--brand-primary-hover)] px-4 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
            >
              {ctaLabel}
            </button>
          )}
          {secondaryAction}
        </div>
      )}
    </div>
  );
}
