import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export default function Select({
  value,
  onChange,
  options = [],
  placeholder = 'Select option',
  ariaLabel,
  className = '',
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleOutsideClick = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const selectedOption = options.find((opt) => String(opt.value) === String(value));
  const SelectedIcon = selectedOption?.icon || null;

  return (
    <div ref={containerRef} className={`relative w-full text-left ${className}`}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`flex min-h-[42px] w-full items-center justify-between gap-2 rounded-xl border bg-theme-surface px-2.5 py-2 text-xs font-semibold text-theme-text-primary outline-none transition cursor-pointer select-none ${
          isOpen
            ? 'border-theme-primary ring-2 ring-[var(--theme-focus-ring)]'
            : 'border-theme-border hover:border-theme-primary'
        }`}
      >
        <span className="flex items-center gap-1.5 min-w-0 truncate">
          {SelectedIcon && (
            <SelectedIcon size={13} className="shrink-0 text-theme-primary-text" />
          )}
          <span className="truncate">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <ChevronDown
          size={14}
          className={`shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-theme-primary-text' : 'text-theme-text-secondary'
          }`}
        />
      </button>

      {isOpen && (
        <div
          role="listbox"
          className="absolute left-0 top-full z-50 mt-1.5 w-full min-w-[170px] max-h-60 overflow-y-auto rounded-2xl border border-theme-border bg-theme-surface p-1.5 pos-scrollbar shadow-xl"
        >
          {options.map((opt) => {
            const isSelected = String(opt.value) === String(value);
            const OptionIcon = opt.icon || null;
            return (
              <button
                key={String(opt.value)}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange?.(opt.value);
                  setIsOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition cursor-pointer ${
                  isSelected
                    ? 'bg-theme-primary-subtle font-semibold text-theme-primary-text'
                    : 'font-medium text-theme-text-primary hover:bg-theme-primary-subtle hover:text-theme-primary-text'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0 truncate">
                  {OptionIcon && (
                    <OptionIcon
                      size={13}
                      className={`shrink-0 ${isSelected ? 'text-theme-primary-text' : 'text-theme-text-secondary'}`}
                    />
                  )}
                  <span className="truncate">{opt.label}</span>
                </span>
                {isSelected && (
                  <Check size={14} strokeWidth={2.5} className="shrink-0 text-theme-primary-text" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
