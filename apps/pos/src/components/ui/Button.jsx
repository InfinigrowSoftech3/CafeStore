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
    'relative inline-flex items-center justify-center font-semibold tracking-tight rounded-xl select-none transition-colors duration-150 touch-press disabled:bg-[var(--button-disabled-background,#F1F5F9)] disabled:text-[var(--color-text-secondary,#64748B)] disabled:border-[var(--color-border,#E5E7EB)] disabled:pointer-events-none disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary,#047857)] focus-visible:ring-offset-2';

  const sizeClasses = {
    sm: 'min-h-[38px] px-3 py-1.5 text-xs gap-1.5',
    default: 'min-h-[44px] px-4 py-2.5 text-sm gap-2',
    lg: 'min-h-[50px] px-5 py-3 text-sm gap-2',
  }[size] || 'min-h-[44px] px-4 py-2.5 text-sm gap-2';

  const variantClasses = {
    primary:
      'bg-[var(--button-primary-background,var(--color-primary,#047857))] text-[var(--button-primary-text,#FFFFFF)] hover:bg-[var(--color-primary-hover,#065F46)] shadow-xs border border-[var(--color-primary,#047857)]',
    secondary:
      'bg-[var(--button-secondary-background,var(--color-surface,#FFFFFF))] text-[var(--button-secondary-text,var(--color-text-primary,#111827))] hover:bg-[var(--button-hover-background,var(--color-primary-soft,#ECFDF5))] hover:text-[var(--color-primary,#047857)] border border-[var(--color-border,#E5E7EB)] hover:border-[var(--color-primary-border,#A7F3D0)] shadow-2xs',
    ghost:
      'bg-transparent text-[var(--color-text-secondary,#64748B)] hover:text-[var(--color-primary,#047857)] hover:bg-[var(--color-primary-soft,#ECFDF5)]',
    danger:
      'bg-red-50 text-[#EF4444] hover:bg-red-100 border border-red-200',
    outline:
      'bg-[var(--color-surface,#FFFFFF)] text-[var(--color-primary,#047857)] border border-[var(--color-primary,#047857)] hover:bg-[var(--color-primary-soft,#ECFDF5)]',
  }[variant] || 'bg-[var(--color-primary,#047857)] text-[var(--color-primary-foreground,#FFFFFF)] hover:bg-[var(--color-primary-hover,#065F46)]';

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
