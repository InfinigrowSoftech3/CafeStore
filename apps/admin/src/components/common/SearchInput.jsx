import { Search, X } from 'lucide-react';

export default function SearchInput({
  value,
  onChange,
  onClear,
  placeholder = 'Search...',
  className = '',
  inputClassName = '',
  size = 'md',
  ...props
}) {
  const isSmall = size === 'sm';

  const handleClear = () => {
    if (onClear) {
      onClear();
    } else if (onChange) {
      onChange({ target: { value: '' } });
    }
  };

  return (
    <div className={`relative flex items-center group ${className}`}>
      <Search
        size={isSmall ? 14 : 16}
        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary,#64748B)] group-focus-within:text-[var(--color-primary)] pointer-events-none transition-colors shrink-0"
      />
      <input
        type="text"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className={`w-full rounded-xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] text-[var(--color-text-primary,#111827)] placeholder:text-[var(--input-placeholder,#94A3B8)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-focus-ring)] transition shadow-2xs ${
          isSmall
            ? 'py-1.5 pl-9 pr-8 text-xs'
            : 'py-2.5 pl-10 pr-9 text-xs sm:text-sm'
        } ${inputClassName}`}
        {...props}
      />
      {value && (
        <button
          type="button"
          onClick={handleClear}
          aria-label="Clear search"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 h-6 w-6 rounded-lg flex items-center justify-center text-[var(--color-text-secondary,#64748B)] hover:text-[var(--color-primary)] hover:bg-[var(--color-primary-soft)] transition cursor-pointer"
        >
          <X size={isSmall ? 13 : 14} />
        </button>
      )}
    </div>
  );
}
