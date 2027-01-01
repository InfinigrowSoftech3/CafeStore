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
    ? 'border-theme-border bg-theme-surface-elevated text-theme-text-primary hover:border-theme-primary/50 hover:bg-theme-card-hover focus:ring-[var(--theme-focus-ring)]'
    : 'border-theme-border bg-theme-surface text-theme-text-primary hover:border-theme-primary hover:bg-theme-background focus:ring-[var(--theme-focus-ring)]';

  const triggerOpenClasses = isDark
    ? (isOpen ? 'border-theme-primary/60 ring-2 ring-[var(--theme-focus-ring)]' : '')
    : (isOpen ? 'border-theme-primary ring-2 ring-[var(--theme-focus-ring)]' : '');

  const dropdownThemeClasses = 'border-theme-border bg-theme-surface text-theme-text-primary';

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
              className="shrink-0 text-theme-primary-text"
            />
          )}
          <span className="truncate">{displayLabel}</span>
        </span>
        <ChevronDown
          size={14}
          className={`shrink-0 transition-transform duration-200 ${
            isOpen
              ? 'rotate-180 text-theme-primary-text'
              : 'text-theme-text-secondary'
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
          style={{ boxShadow: isDark ? '0 14px 32px -4px rgba(0, 0, 0, 0.45)' : '0 12px 32px -4px var(--theme-focus-ring), 0 4px 12px rgba(0, 0, 0, 0.06)' }}
        >
          {options.map((opt) => {
            const isSelected = String(opt.value) === String(value);
            const optionClasses = isSelected
              ? 'bg-theme-primary-subtle text-theme-primary-text font-semibold'
              : 'text-theme-text-primary hover:bg-theme-primary-subtle hover:text-theme-primary-text';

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
                    className="shrink-0 text-theme-primary-text"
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
