import React from 'react';

export default function DiscountSelector({
  subtotal = 0,
  currency = '₹',
  manualDiscount = '',
  discountAmount = 0,
  onSetDiscount,
}) {
  const presets = [
    { id: 'pct5', label: '5%', val: Math.round(subtotal * 0.05) },
    { id: 'pct10', label: '10%', val: Math.round(subtotal * 0.1) },
    { id: 'flat50', label: `${currency}50`, val: 50 },
  ];

  const currentVal = Number(manualDiscount) || 0;

  return (
    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 pos-scrollbar">
      <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
        Discount:
      </span>

      {presets.map((preset) => {
        const isSelected = currentVal > 0 && currentVal === preset.val;
        return (
          <button
            key={preset.id}
            type="button"
            disabled={subtotal <= 0}
            onClick={() => onSetDiscount(isSelected ? '' : String(preset.val))}
            aria-pressed={isSelected}
            className={`min-h-[30px] shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed disabled:bg-[var(--button-disabled-background,#F1F5F9)] disabled:text-[var(--color-text-secondary,#64748B)] disabled:border-[var(--color-border,#E5E7EB)] ${
              isSelected
                ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-primary-foreground,#FFFFFF)] shadow-2xs'
                : 'border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] text-[var(--color-text-primary,#111827)] hover:border-[var(--color-primary-border)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary)]'
            }`}
          >
            {preset.label}
          </button>
        );
      })}

      {discountAmount > 0 && (
        <button
          type="button"
          onClick={() => onSetDiscount('')}
          className="ml-auto shrink-0 text-[11px] font-bold text-[#EF4444] hover:underline cursor-pointer"
        >
          Reset
        </button>
      )}
    </div>
  );
}
