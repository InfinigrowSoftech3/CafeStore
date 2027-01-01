import React from 'react';
import Button from './Button';

export default function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  className = '',
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center p-8 text-center rounded-2xl border border-dashed border-theme-border bg-theme-background ${className}`}
    >
      {Icon && (
        <div className="flex items-center justify-center w-14 h-14 rounded-2xl bg-theme-primary-subtle text-theme-primary-text mb-4 border border-theme-primary-border">
          <Icon size={24} strokeWidth={1.75} />
        </div>
      )}
      <h4 className="font-display text-base font-bold text-theme-text-primary tracking-tight">
        {title}
      </h4>
      {description && (
        <p className="text-xs text-theme-text-secondary max-w-xs mt-1.5 leading-relaxed">
          {description}
        </p>
      )}
      {actionLabel && onAction && (
        <div className="mt-5">
          <Button variant="secondary" size="md" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
}
