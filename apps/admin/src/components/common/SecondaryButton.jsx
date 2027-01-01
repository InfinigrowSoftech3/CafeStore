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
      ? 'border-theme-primary bg-theme-surface text-theme-primary-text hover:bg-theme-primary-subtle'
      : 'border-theme-border bg-theme-surface text-theme-text-primary hover:bg-theme-primary-subtle hover:border-theme-primary-border hover:text-theme-primary-text';

  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 border font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-focus-ring)] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer ${sizeClass} ${variantClass} ${className}`}
      {...props}
    >
      {Icon && (
        <Icon
          size={size === 'sm' ? 14 : 15}
          className={`shrink-0 ${variant === 'emerald' ? 'text-theme-primary-text' : 'text-theme-text-secondary'}`}
        />
      )}
      {children}
    </button>
  );
}
