import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

export default function DashboardStatCard({
  icon: Icon,
  label,
  title,
  value,
  sublabel,
  subtext,
  change,
  trend,
  trendDirection,
  changeLabel = 'vs yesterday',
  badge,
  iconTone = 'emerald', // 'emerald' | 'neutral'
  onClick,
  className = '',
}) {
  const displayLabel = label ?? title ?? '';
  const displaySublabel = sublabel ?? subtext ?? '';
  const numericChange =
    typeof change === 'number' ? change : typeof trend === 'number' ? trend : null;
  const textTrend = typeof trend === 'string' && trend.trim() ? trend.trim() : null;

  const isPositive = numericChange !== null ? numericChange > 0 : trendDirection === 'up';
  const isNegative = numericChange !== null ? numericChange < 0 : trendDirection === 'down';
  const isNeutral = numericChange !== null && numericChange === 0;

  const iconClasses =
    iconTone === 'neutral'
      ? 'bg-[var(--color-background,#F8FAF9)] text-[var(--color-text-secondary,#64748B)] border-[var(--color-border,#E5E7EB)]'
      : 'bg-[var(--color-primary-soft)] text-[var(--color-primary)] border-[var(--color-primary-border)]';

  return (
    <div
      onClick={onClick}
      className={`rounded-2xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] p-4 sm:p-5 shadow-[0_1px_3px_rgba(17,24,39,0.04)] transition-shadow duration-150 hover:shadow-[0_6px_18px_-6px_var(--color-focus-ring)] flex flex-col justify-between ${
        onClick ? 'cursor-pointer hover:border-[var(--color-primary-border)]' : ''
      } ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[var(--color-text-secondary,#64748B)] truncate">
              {displayLabel}
            </span>
            {badge && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-primary-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-primary)] border border-[var(--color-primary-border)] shrink-0">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-primary)] animate-pulse" />
                {badge}
              </span>
            )}
          </div>

          <div className="mt-2 font-display text-2xl font-bold tracking-tight text-[var(--color-text-primary,#111827)] tabular-nums truncate">
            {value}
          </div>

          {displaySublabel && (
            <div className="mt-1 text-xs text-[var(--color-text-secondary,#64748B)] truncate">
              {displaySublabel}
            </div>
          )}
        </div>

        {Icon && (
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${iconClasses}`}
          >
            <Icon size={18} strokeWidth={1.9} />
          </div>
        )}
      </div>

      {(numericChange !== null || textTrend || changeLabel) && (numericChange !== null || textTrend) && (
        <div className="mt-3.5 pt-3 border-t border-[#F1F5F9] flex items-center justify-between text-xs gap-2">
          <div
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold shrink-0 border ${
              isPositive
                ? 'bg-[#DCFCE7] text-[#047857] border-[#A7F3D0]'
                : isNegative
                ? 'bg-red-50 text-red-700 border-red-200'
                : 'bg-[#F8FAF9] text-[#64748B] border-[#E5E7EB]'
            }`}
          >
            {isPositive && <TrendingUp size={11} />}
            {isNegative && <TrendingDown size={11} />}
            {isNeutral && <Minus size={11} />}
            <span className="tabular-nums">
              {numericChange !== null ? `${isPositive ? '+' : ''}${numericChange}%` : textTrend}
            </span>
          </div>
          <span className="text-[11px] text-[#64748B] truncate text-right">{changeLabel}</span>
        </div>
      )}
    </div>
  );
}
