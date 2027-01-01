import { Loader2 } from 'lucide-react';

export default function PrimaryButton({
  children,
  type = 'button',
  loading = false,
  disabled = false,
  size = 'md',
  className = '',
  icon: Icon,
  ...props
}) {
  const sizeClass =
    size === 'sm'
      ? 'h-8 px-3 text-xs rounded-lg'
      : size === 'lg'
      ? 'h-11 px-5 text-sm rounded-xl'
      : 'h-9 px-4 text-xs sm:text-sm rounded-xl';

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 bg-theme-primary hover:bg-theme-primary-hover text-theme-primary-foreground font-semibold shadow-xs transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-focus-ring)] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer ${sizeClass} ${className}`}
      {...props}
    >
      {loading ? (
        <Loader2 size={size === 'sm' ? 13 : 15} className="animate-spin shrink-0 text-theme-primary-foreground" />
      ) : Icon ? (
        <Icon size={size === 'sm' ? 14 : 16} className="shrink-0 text-theme-primary-foreground" />
      ) : null}
      {children}
    </button>
  );
}
