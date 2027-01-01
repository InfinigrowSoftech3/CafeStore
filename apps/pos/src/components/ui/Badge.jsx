import React from 'react';

export default function Badge({
  children,
  variant = 'default',
  size = 'default',
  icon: Icon = null,
  pulse = false,
  className = '',
}) {
  const variantClasses = {
    default: 'bg-theme-surface-elevated text-theme-text-secondary border-theme-border',
    accent: 'bg-theme-primary-subtle text-theme-primary-text border-theme-primary-border',
    success: 'bg-theme-success-bg text-theme-success-text border-theme-success-border',
    warning: 'bg-theme-warning-bg text-theme-warning-text border-theme-warning-border',
    danger: 'bg-theme-danger-bg text-theme-danger-text border-theme-danger-border',
    espresso: 'bg-theme-surface text-theme-text-primary border-theme-border',
  }[variant] || 'bg-theme-surface-elevated text-theme-text-secondary border-theme-border';

  const sizeClasses = {
    sm: 'text-[10px] px-2 py-0.5 gap-1',
    default: 'text-xs px-2.5 py-1 gap-1.5',
    lg: 'text-sm px-3.5 py-1.5 gap-2',
  }[size] || 'text-xs px-2.5 py-1 gap-1.5';

  return (
    <span
      className={`inline-flex items-center font-bold uppercase tracking-wider rounded-lg border ${variantClasses} ${sizeClasses} ${className}`}
    >
      {pulse && (
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-current opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-current" />
        </span>
      )}
      {Icon && <Icon size={size === 'sm' ? 12 : 14} className="shrink-0" />}
      {children}
    </span>
  );
}
