import React from 'react';
import { Loader2 } from 'lucide-react';

export default function Button({
  children,
  variant = 'primary',
  size = 'default',
  className = '',
  loading = false,
  isLoading = false,
  disabled = false,
  icon: Icon = null,
  iconRight: IconRight = null,
  type = 'button',
  onClick,
  ...props
}) {
  const busy = loading || isLoading;
  const baseClasses =
    'relative inline-flex items-center justify-center font-bold tracking-tight rounded-xl select-none transition-all duration-200 touch-press disabled:opacity-45 disabled:pointer-events-none disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087443] focus-visible:ring-offset-2';

  const sizeClasses = {
    sm: 'min-h-[38px] px-3 py-1.5 text-xs gap-1.5',
    default: 'min-h-[44px] px-4 py-2.5 text-sm gap-2',
    lg: 'min-h-[50px] px-5 py-3 text-sm gap-2',
  }[size] || 'min-h-[44px] px-4 py-2.5 text-sm gap-2';

  const variantClasses = {
    primary:
      'bg-gradient-to-r from-[#064E35] to-[#087443] text-white hover:from-[#053E2A] hover:to-[#065E36] shadow-xs border border-[#064E35]',
    secondary:
      'bg-white text-[#102A20] hover:bg-[#F4F8F5] border border-[#DCE8DF] hover:border-[#087443]/40 shadow-2xs',
    ghost:
      'bg-transparent text-[#64748B] hover:text-[#102A20] hover:bg-[#F4F8F5]',
    danger:
      'bg-red-50 text-[#EF4444] hover:bg-red-100 border border-red-200',
    outline:
      'bg-white text-[#064E35] border border-[#087443]/40 hover:bg-[#DCFCE7]/50',
  }[variant] || 'bg-[#064E35] text-white hover:bg-[#087443]';

  return (
    <button
      type={type}
      disabled={disabled || busy}
      onClick={onClick}
      className={`${baseClasses} ${sizeClasses} ${variantClasses} ${className}`}
      {...props}
    >
      {busy ? (
        <Loader2 size={size === 'lg' ? 18 : 15} className="animate-spin" />
      ) : (
        <>
          {Icon && <Icon size={size === 'lg' ? 18 : 15} className="shrink-0" />}
          {children}
          {IconRight && <IconRight size={size === 'lg' ? 18 : 15} className="shrink-0" />}
        </>
      )}
    </button>
  );
}
