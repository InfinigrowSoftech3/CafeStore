import React from 'react';

export function MenuCategoryButton({
  name,
  count,
  icon,
  active = false,
  isActive = false,
  onClick,
  className = '',
}) {
  const isSelected = active || isActive;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isSelected}
      className={`touch-press shrink-0 inline-flex items-center gap-2 min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all duration-150 select-none cursor-pointer ${
        isSelected
          ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)] border-[var(--color-primary-border)] shadow-2xs'
          : 'bg-[var(--color-surface,#FFFFFF)] text-[var(--color-text-primary,#111827)] border-[var(--color-border,#E5E7EB)] hover:border-[var(--color-primary-border)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary)]'
      } ${className}`}
    >
      {icon && (
        <span className={`text-sm shrink-0 leading-none ${isSelected ? 'text-[var(--color-primary)]' : 'text-[var(--color-text-secondary,#64748B)]'}`}>
          {icon}
        </span>
      )}
      <span className="truncate whitespace-nowrap">{name}</span>
      {typeof count === 'number' && (
        <span
          className={`text-[11px] px-2 py-0.5 rounded-full font-mono tabular-nums leading-none ${
            isSelected
              ? 'bg-[var(--color-primary)] text-[var(--color-primary-foreground,#FFFFFF)] font-semibold'
              : 'bg-[var(--color-background,#F8FAF9)] text-[var(--color-text-secondary,#64748B)] border border-[var(--color-border,#E5E7EB)]'
          }`}
        >
          {count}
        </span>
      )}
    </button>
  );
}

export default MenuCategoryButton;
