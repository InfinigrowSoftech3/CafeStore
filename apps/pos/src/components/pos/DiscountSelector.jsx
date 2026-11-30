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
            className={`min-h-[30px] shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-all duration-150 cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 ${
              isSelected
                ? 'border-[#064E35] bg-[#064E35] text-white shadow-2xs'
                : 'border-[#DCE8DF] bg-[#F7F3EA] text-[#102A20] hover:border-[#087443]/50 hover:bg-[#DCFCE7]/50'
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
