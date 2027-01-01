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
        className={`flex min-h-[42px] w-full items-center justify-between gap-2 rounded-xl border bg-[var(--color-surface,#FFFFFF)] px-2.5 py-2 text-xs font-semibold text-[var(--color-text-primary,#111827)] outline-none transition cursor-pointer select-none ${
          isOpen
            ? 'border-[var(--color-primary,#047857)] ring-2 ring-[var(--color-focus-ring,rgba(4,120,87,0.16))]'
            : 'border-[var(--color-border,#E5E7EB)] hover:border-[var(--color-primary,#047857)]'
        }`}
      >
        <span className="flex items-center gap-1.5 min-w-0 truncate">
          {SelectedIcon && (
            <SelectedIcon size={13} className="shrink-0 text-[var(--color-primary,#047857)]" />
          )}
          <span className="truncate">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <ChevronDown
          size={14}
          className={`shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-[var(--color-primary,#047857)]' : 'text-[var(--color-text-secondary,#64748B)]'
          }`}
        />
      </button>

      {isOpen && (
        <div
          role="listbox"
          className="absolute left-0 top-full z-50 mt-1.5 w-full min-w-[170px] max-h-60 overflow-y-auto rounded-2xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] p-1.5 pos-scrollbar shadow-xl"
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
                    ? 'bg-[var(--color-primary-soft,#DCFCE7)] font-semibold text-[var(--color-primary,#047857)]'
                    : 'font-medium text-[var(--color-text-primary,#111827)] hover:bg-[var(--color-primary-soft,#ECFDF5)] hover:text-[var(--color-primary,#047857)]'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0 truncate">
                  {OptionIcon && (
                    <OptionIcon
                      size={13}
                      className={`shrink-0 ${isSelected ? 'text-[var(--color-primary,#047857)]' : 'text-[var(--color-text-secondary,#64748B)]'}`}
                    />
                  )}
                  <span className="truncate">{opt.label}</span>
                </span>
                {isSelected && (
                  <Check size={14} strokeWidth={2.5} className="shrink-0 text-[var(--color-primary,#047857)]" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
