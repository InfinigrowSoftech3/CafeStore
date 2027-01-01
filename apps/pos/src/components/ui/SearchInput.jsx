import React, { forwardRef } from 'react';
import { Search, X } from 'lucide-react';

const SearchInput = forwardRef(function SearchInput(
  {
    value,
    onChange,
    onClear,
    placeholder = 'Search dishes, ingredients or SKU... (Ctrl + K)',
    className = '',
    ...props
  },
  ref
) {
  return (
    <div className={`relative flex items-center w-full ${className}`}>
      <div className="absolute left-3.5 pointer-events-none text-[var(--color-text-secondary,#334155)]">
        <Search size={17} />
      </div>
      <input
        ref={ref}
        type="text"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="w-full min-h-[42px] rounded-xl bg-[var(--color-surface,#FFFFFF)] border border-[var(--color-input-border,#E5E7EB)] pl-10 pr-20 py-2 text-sm text-[var(--color-text-primary,#111827)] placeholder-[var(--color-text-secondary,#64748B)] transition-all duration-150 outline-none focus:border-[var(--color-primary,#047857)] focus:ring-2 focus:ring-[var(--color-focus-ring,rgba(4,120,87,0.16))]"
        {...props}
      />
      {value ? (
        <button
          type="button"
          onClick={onClear || (() => onChange({ target: { value: '' } }))}
          className="absolute right-2 flex h-8 w-8 items-center justify-center rounded-lg text-[var(--color-text-secondary,#64748B)] hover:text-[var(--color-primary,#047857)] hover:bg-[var(--color-primary-soft,#ECFDF5)] transition active:scale-95 cursor-pointer"
          aria-label="Clear search"
        >
          <X size={16} />
        </button>
      ) : (
        <div className="absolute right-3 hidden sm:flex items-center pointer-events-none">
          <kbd className="px-2 py-0.5 text-[10px] font-mono font-semibold text-[var(--color-text-secondary,#64748B)] bg-[var(--color-background,#F8FAF9)] border border-[var(--color-border,#E5E7EB)] rounded-md">
            Ctrl + K
          </kbd>
        </div>
      )}
    </div>
  );
});

export default SearchInput;
