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
          ? 'bg-theme-primary-subtle text-theme-primary-text border-theme-primary-border shadow-2xs'
          : 'bg-theme-surface text-theme-text-primary border-theme-border hover:border-theme-primary-border hover:bg-theme-primary-subtle hover:text-theme-primary-text'
      } ${className}`}
    >
      {icon && (
        <span className={`text-sm shrink-0 leading-none ${isSelected ? 'text-theme-primary-text' : 'text-theme-text-secondary'}`}>
          {icon}
        </span>
      )}
      <span className="truncate whitespace-nowrap">{name}</span>
      {typeof count === 'number' && (
        <span
          className={`text-[11px] px-2 py-0.5 rounded-full font-mono tabular-nums leading-none ${
            isSelected
              ? 'bg-theme-primary text-theme-primary-foreground font-semibold'
              : 'bg-theme-background text-theme-text-secondary border border-theme-border'
          }`}
        >
          {count}
        </span>
      )}
    </button>
  );
}

export default MenuCategoryButton;
