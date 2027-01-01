import React from 'react';
import { Banknote, CreditCard, QrCode, Split } from 'lucide-react';

const METHODS = [
  { id: 'cash', label: 'Cash', icon: Banknote },
  { id: 'upi', label: 'UPI', icon: QrCode },
  { id: 'card', label: 'Card', icon: CreditCard },
  { id: 'split', label: 'Split', icon: Split },
];

export function PaymentMethodButton({ id, label, icon: Icon, isSelected, disabled, onClick }) {
  return (
    <button
      key={id}
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={isSelected}
      className={`touch-press flex min-h-[52px] flex-col items-center justify-center rounded-xl border p-2 transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed disabled:bg-[var(--button-disabled-background,#F1F5F9)] disabled:text-[var(--color-text-secondary,#64748B)] disabled:border-[var(--color-border,#E5E7EB)] ${
        isSelected
          ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)] shadow-2xs'
          : 'border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] text-[var(--color-text-secondary,#64748B)] hover:border-[var(--color-primary-border)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary)]'
      }`}
    >
      <Icon
        size={17}
        className={isSelected ? 'text-[var(--color-primary)]' : 'text-[var(--color-text-secondary,#64748B)]'}
      />
      <span className="mt-1 text-[11px] font-semibold">{label}</span>
    </button>
  );
}

export default function PaymentMethods({
  selectedMethod = 'cash',
  onSelectAndTrigger,
  disabled = false,
}) {
  return (
    <div className="grid grid-cols-4 gap-2" role="group" aria-label="Payment methods">
      {METHODS.map(({ id, label, icon }) => (
        <PaymentMethodButton
          key={id}
          id={id}
          label={label}
          icon={icon}
          isSelected={selectedMethod === id}
          disabled={disabled}
          onClick={() => onSelectAndTrigger(id)}
        />
      ))}
    </div>
  );
}
