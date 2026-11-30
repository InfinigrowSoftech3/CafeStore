import React from 'react';
import { Banknote, CreditCard, QrCode, Split } from 'lucide-react';

const METHODS = [
  { id: 'cash', label: 'Cash', icon: Banknote },
  { id: 'upi', label: 'UPI', icon: QrCode },
  { id: 'card', label: 'Card', icon: CreditCard },
  { id: 'split', label: 'Split', icon: Split },
];

export default function PaymentMethods({
  selectedMethod = 'cash',
  onSelectAndTrigger,
  disabled = false,
}) {
  return (
    <div className="grid grid-cols-4 gap-2" role="group" aria-label="Payment methods">
      {METHODS.map(({ id, label, icon: Icon }) => {
        const isSelected = selectedMethod === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onSelectAndTrigger(id)}
            disabled={disabled}
            aria-pressed={isSelected}
            className={`touch-press flex min-h-[52px] flex-col items-center justify-center rounded-xl border p-2 transition-all duration-200 cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 ${
              isSelected
                ? 'border-[#064E35] bg-[#DCFCE7] text-[#064E35] shadow-2xs'
                : 'border-[#DCE8DF] bg-white text-[#102A20] hover:border-[#087443]/50 hover:bg-[#F4F8F5]'
            }`}
          >
            <Icon
              size={17}
              className={isSelected ? 'text-[#064E35]' : 'text-[#087443]'}
            />
            <span className="mt-1 text-[11px] font-bold">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
