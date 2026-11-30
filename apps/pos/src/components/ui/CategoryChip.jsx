import React from 'react';

export default function CategoryChip({
  id,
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
      className={`touch-press shrink-0 inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold border transition-all duration-200 select-none cursor-pointer ${
        isSelected
          ? 'bg-[#064E35] text-white border-[#064E35] shadow-xs'
          : 'bg-white text-[#102A20] border-[#DCE8DF] hover:border-[#087443]/40 hover:bg-[#DCFCE7]/40'
      } ${className}`}
    >
      {icon && <span className="text-sm shrink-0 leading-none">{icon}</span>}
      <span className="truncate whitespace-nowrap">{name}</span>
      {typeof count === 'number' && (
        <span
          className={`text-[11px] px-2 py-0.5 rounded-full font-mono tabular-nums leading-none ${
            isSelected
              ? 'bg-[#22C55E]/25 text-[#DCFCE7] font-extrabold'
              : 'bg-[#F4F8F5] text-[#64748B] border border-[#DCE8DF]'
          }`}
        >
          {count}
        </span>
      )}
    </button>
  );
}
