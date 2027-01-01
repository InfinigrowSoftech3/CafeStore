import React from 'react';
import { Loader2 } from 'lucide-react';

export default function Button({
  children,
  variant = 'primary',
  size = 'default',
  className = '',
  loading = false,
  isLoading = false,
  disabled = false,
  icon: Icon = null,
  iconRight: IconRight = null,
  type = 'button',
  onClick,
  ...props
}) {
  const busy = loading || isLoading;
  const baseClasses =
    'relative inline-flex items-center justify-center font-semibold tracking-tight rounded-xl select-none transition-colors duration-150 touch-press disabled:bg-theme-surface-muted disabled:text-theme-text-muted disabled:border-theme-border disabled:pointer-events-none disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-theme-primary focus-visible:ring-offset-2';

  const sizeClasses = {
    sm: 'min-h-[38px] px-3 py-1.5 text-xs gap-1.5',
    default: 'min-h-[44px] px-4 py-2.5 text-sm gap-2',
    lg: 'min-h-[50px] px-5 py-3 text-sm gap-2',
  }[size] || 'min-h-[44px] px-4 py-2.5 text-sm gap-2';

  const variantClasses = {
    primary:
      'bg-theme-primary text-theme-primary-foreground hover:bg-theme-primary-hover shadow-xs border border-theme-primary',
    secondary:
      'bg-theme-surface text-theme-text-primary hover:bg-theme-primary-subtle hover:text-theme-primary-text border border-theme-border hover:border-theme-primary-border shadow-2xs',
    ghost:
      'bg-transparent text-theme-text-secondary hover:text-theme-primary-text hover:bg-theme-primary-subtle',
    danger:
      'bg-theme-danger-bg text-theme-danger-text hover:opacity-90 border border-theme-danger-border',
    outline:
      'bg-theme-surface text-theme-primary-text border border-theme-primary hover:bg-theme-primary-subtle',
  }[variant] || 'bg-theme-primary text-theme-primary-foreground hover:bg-theme-primary-hover';

  return (
    <button
      type={type}
      disabled={disabled || busy}
      onClick={onClick}
      className={`${baseClasses} ${sizeClasses} ${variantClasses} ${className}`}
      {...props}
    >
      {busy ? (
        <Loader2 size={size === 'lg' ? 18 : 15} className="animate-spin" />
      ) : (
        <>
          {Icon && <Icon size={size === 'lg' ? 18 : 15} className="shrink-0" />}
          {children}
          {IconRight && <IconRight size={size === 'lg' ? 18 : 15} className="shrink-0" />}
        </>
      )}
    </button>
  );
}
