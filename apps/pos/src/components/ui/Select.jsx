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
        className={`flex min-h-[42px] w-full items-center justify-between gap-2 rounded-xl border bg-white px-2.5 py-2 text-xs font-bold text-[#102A20] outline-none transition cursor-pointer select-none ${
          isOpen
            ? 'border-[#087443] ring-2 ring-[#087443]/15'
            : 'border-[#DCE8DF] hover:border-[#087443]/50'
        }`}
      >
        <span className="flex items-center gap-1.5 min-w-0 truncate">
          {SelectedIcon && (
            <SelectedIcon size={13} className="shrink-0 text-[#087443]" />
          )}
          <span className="truncate">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <ChevronDown
          size={14}
          className={`shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-[#064E35]' : 'text-[#64748B]'
          }`}
        />
      </button>

      {isOpen && (
        <div
          role="listbox"
          className="absolute left-0 top-full z-50 mt-1.5 w-full min-w-[170px] max-h-60 overflow-y-auto rounded-2xl border border-[#DCE8DF] bg-white p-1.5 pos-scrollbar"
          style={{
            boxShadow: '0 12px 32px -4px rgba(6, 78, 53, 0.14), 0 4px 12px rgba(16, 42, 32, 0.06)',
          }}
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
                    ? 'bg-[#DCFCE7] font-bold text-[#064E35]'
                    : 'font-semibold text-[#102A20] hover:bg-[#F7F3EA]'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0 truncate">
                  {OptionIcon && (
                    <OptionIcon
                      size={13}
                      className={`shrink-0 ${isSelected ? 'text-[#064E35]' : 'text-[#087443]'}`}
                    />
                  )}
                  <span className="truncate">{opt.label}</span>
                </span>
                {isSelected && (
                  <Check size={14} strokeWidth={2.5} className="shrink-0 text-[#064E35]" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
