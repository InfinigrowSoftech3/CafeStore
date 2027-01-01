import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check } from 'lucide-react';

export default function CustomSelect({
  value,
  onChange,
  options = [],
  placeholder = 'Select option',
  icon: Icon,
  className = '',
  dropdownClassName = '',
  align = 'left',
  variant = 'light',
  title,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  // Close on click outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Close on Escape key
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const selectedOption = options.find((opt) => String(opt.value) === String(value));
  const displayLabel = selectedOption ? selectedOption.label : placeholder;

  const handleSelect = (val) => {
    if (typeof onChange === 'function') {
      // Consumers normalize either the raw value or an event-shaped fallback.
      onChange(val);
    }
    setIsOpen(false);
  };

  const isDark = variant === 'dark';
  const isFullWidth = /\bw-full\b/.test(className);

  const triggerThemeClasses = isDark
    ? 'border-[#174B3C] bg-[#0B3B2E] text-[#F5FFF9] hover:border-[#20D99A]/40 hover:bg-[#104737] focus:ring-[#20D99A]/25'
    : 'border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] text-[var(--color-text-primary,#111827)] hover:border-[var(--color-primary)] hover:bg-[var(--color-background)] focus:ring-[var(--color-focus-ring)]';

  const triggerOpenClasses = isDark
    ? (isOpen ? 'border-[#20D99A]/50 ring-2 ring-[#20D99A]/20' : '')
    : (isOpen ? 'border-[var(--color-primary)] ring-2 ring-[var(--color-focus-ring)]' : '');

  const dropdownThemeClasses = isDark
    ? 'border-[#174B3C] bg-[#062F25] text-[#F5FFF9]'
    : 'border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] text-[var(--color-text-primary,#111827)]';

  return (
    <div
      ref={containerRef}
      className={`relative max-w-full min-w-0 text-left ${isFullWidth ? 'block w-full' : 'inline-block'}`}
      title={title}
    >
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`relative inline-flex max-w-full min-w-0 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-semibold shadow-2xs focus:outline-none focus:ring-2 transition cursor-pointer select-none min-h-[38px] ${triggerThemeClasses} ${triggerOpenClasses} ${className}`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
          {Icon && (
            <Icon
              size={14}
              className={`shrink-0 ${isDark ? 'text-[#20D99A]' : 'text-[var(--color-primary)]'}`}
            />
          )}
          <span className="truncate">{displayLabel}</span>
        </span>
        <ChevronDown
          size={14}
          className={`shrink-0 transition-transform duration-200 ${
            isOpen
              ? `rotate-180 ${isDark ? 'text-[#20D99A]' : 'text-[var(--color-primary)]'}`
              : isDark ? 'text-[#A9CFC0]' : 'text-[var(--color-text-secondary,#64748B)]'
          }`}
        />
      </button>

      {/* Popover Dropdown Menu */}
      {isOpen && (
        <div
          role="listbox"
          className={`absolute top-full mt-1.5 z-50 min-w-full ${isFullWidth ? 'w-full' : 'w-max max-w-[min(280px,calc(100vw-2rem))]'} max-h-64 overflow-y-auto rounded-2xl border p-1.5 shadow-xl custom-scrollbar touch-scroll animate-in fade-in-0 zoom-in-95 duration-100 ${
            align === 'right' ? 'right-0' : 'left-0'
          } ${dropdownThemeClasses} ${dropdownClassName}`}
          style={{ boxShadow: isDark ? '0 14px 32px -4px rgba(0, 0, 0, 0.45)' : '0 12px 32px -4px var(--color-focus-ring), 0 4px 12px rgba(0, 0, 0, 0.06)' }}
        >
          {options.map((opt) => {
            const isSelected = String(opt.value) === String(value);
            const optionClasses = isDark
              ? (isSelected
                  ? 'bg-[#105B43] text-[#F5FFF9] font-bold'
                  : 'text-[#A9C7B8] hover:bg-[#104737] hover:text-[#F5FFF9]')
              : (isSelected
                  ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)] font-semibold'
                  : 'text-[var(--color-text-primary,#334155)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary)]');

            return (
              <div
                key={opt.value}
                role="option"
                aria-selected={isSelected}
                onClick={() => handleSelect(opt.value)}
                className={`flex items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-xs font-medium cursor-pointer transition select-none ${optionClasses}`}
              >
                <div className="flex items-center gap-2 min-w-0 truncate">
                  {opt.dot && (
                    <span className={`h-2 w-2 rounded-full shrink-0 ${opt.dot}`} />
                  )}
                  <span className="truncate">{opt.label}</span>
                </div>
                {isSelected && (
                  <Check
                    size={14}
                    className={`shrink-0 ${isDark ? 'text-[#20D99A]' : 'text-[#047857]'}`}
                    strokeWidth={2.5}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
