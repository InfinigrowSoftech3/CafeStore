export default function SecondaryButton({
  children,
  type = 'button',
  disabled = false,
  size = 'md',
  variant = 'neutral', // 'neutral' | 'emerald'
  className = '',
  icon: Icon,
  ...props
}) {
  const sizeClass =
    size === 'sm'
      ? 'h-8 px-3 text-xs rounded-lg'
      : size === 'lg'
      ? 'h-11 px-5 text-sm rounded-xl'
      : 'h-9 px-3.5 text-xs sm:text-sm rounded-xl';

  const variantClass =
    variant === 'emerald'
      ? 'border-[var(--color-primary)] bg-[var(--color-surface,#FFFFFF)] text-[var(--color-primary)] hover:bg-[var(--color-primary-soft)]'
      : 'border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] text-[var(--color-text-primary,#111827)] hover:bg-[var(--color-primary-soft)] hover:border-[var(--color-primary-border)] hover:text-[var(--color-primary)]';

  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 border font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer ${sizeClass} ${variantClass} ${className}`}
      {...props}
    >
      {Icon && (
        <Icon
          size={size === 'sm' ? 14 : 15}
          className={`shrink-0 ${variant === 'emerald' ? 'text-[var(--color-primary)]' : 'text-[var(--color-text-secondary,#64748B)]'}`}
        />
      )}
      {children}
    </button>
  );
}
