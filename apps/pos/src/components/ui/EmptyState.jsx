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
      className={`flex flex-col items-center justify-center p-8 text-center rounded-2xl border border-dashed border-[var(--color-border,#E5E7EB)] bg-[var(--color-background,#F8FAF9)] ${className}`}
    >
      {Icon && (
        <div className="flex items-center justify-center w-14 h-14 rounded-2xl bg-[var(--color-primary-soft,#DCFCE7)] text-[var(--color-primary,#047857)] mb-4 border border-[var(--color-primary-border,#A7F3D0)]">
          <Icon size={24} strokeWidth={1.75} />
        </div>
      )}
      <h4 className="font-display text-base font-bold text-[var(--color-text-primary,#111827)] tracking-tight">
        {title}
      </h4>
      {description && (
        <p className="text-xs text-[var(--color-text-secondary,#64748B)] max-w-xs mt-1.5 leading-relaxed">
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
