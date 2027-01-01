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
      <div className="absolute left-3.5 pointer-events-none text-theme-text-secondary">
        <Search size={17} />
      </div>
      <input
        ref={ref}
        type="text"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="w-full min-h-[42px] rounded-xl bg-theme-input-bg border border-theme-input-border pl-10 pr-20 py-2 text-sm text-theme-text-primary placeholder-[var(--theme-input-placeholder)] transition-all duration-150 outline-none focus:border-theme-primary focus:ring-2 focus:ring-[var(--theme-focus-ring)]"
        {...props}
      />
      {value ? (
        <button
          type="button"
          onClick={onClear || (() => onChange({ target: { value: '' } }))}
          className="absolute right-2 flex h-8 w-8 items-center justify-center rounded-lg text-theme-text-secondary hover:text-theme-primary-text hover:bg-theme-primary-subtle transition active:scale-95 cursor-pointer"
          aria-label="Clear search"
        >
          <X size={16} />
        </button>
      ) : (
        <div className="absolute right-3 hidden sm:flex items-center pointer-events-none">
          <kbd className="px-2 py-0.5 text-[10px] font-mono font-semibold text-theme-text-secondary bg-theme-background border border-theme-border rounded-md">
            Ctrl + K
          </kbd>
        </div>
      )}
    </div>
  );
});

export default SearchInput;
