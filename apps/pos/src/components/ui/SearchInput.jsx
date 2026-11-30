import React from 'react';
import { Search, X } from 'lucide-react';

export default function SearchInput({
  value,
  onChange,
  onClear,
  placeholder = 'Search dishes, ingredients or SKU... (Ctrl + K)',
  className = '',
  ...props
}) {
  return (
    <div className={`relative flex items-center w-full ${className}`}>
      <div className="absolute left-3.5 pointer-events-none text-[#64748B]">
        <Search size={17} />
      </div>
      <input
        type="text"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="w-full min-h-[44px] rounded-xl bg-white border border-[#DCE8DF] pl-10 pr-20 py-2 text-sm text-[#102A20] placeholder-[#64748B]/75 transition-all duration-200 outline-none focus:border-[#087443] focus:ring-2 focus:ring-[#087443]/15"
        {...props}
      />
      {value ? (
        <button
          type="button"
          onClick={onClear || (() => onChange({ target: { value: '' } }))}
          className="absolute right-2 flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] hover:text-[#102A20] hover:bg-[#F4F8F5] transition active:scale-95 cursor-pointer"
          aria-label="Clear search"
        >
          <X size={16} />
        </button>
      ) : (
        <div className="absolute right-3 hidden sm:flex items-center pointer-events-none">
          <kbd className="px-2 py-0.5 text-[10px] font-mono font-bold text-[#64748B] bg-[#F4F8F5] border border-[#DCE8DF] rounded-md">
            Ctrl + K
          </kbd>
        </div>
      )}
    </div>
  );
}
