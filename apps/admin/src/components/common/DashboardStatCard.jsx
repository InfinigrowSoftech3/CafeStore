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
  iconTone = 'primary', // 'primary' | 'neutral' (legacy 'emerald' maps to 'primary')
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
      ? 'bg-theme-surface-muted text-theme-text-secondary border-theme-border'
      : 'bg-theme-primary-subtle text-theme-primary-text border-theme-primary-border';

  return (
    <div
      onClick={onClick}
      className={`rounded-2xl border border-theme-card-border bg-theme-card p-4 sm:p-5 shadow-[0_1px_3px_var(--theme-shadow)] transition-[color,background-color,border-color,box-shadow] duration-150 hover:shadow-[0_6px_18px_-6px_var(--theme-focus-ring)] flex flex-col justify-between ${
        onClick ? 'cursor-pointer hover:border-theme-primary-border' : ''
      } ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-theme-text-secondary truncate">
              {displayLabel}
            </span>
            {badge && (
              <span className="inline-flex items-center gap-1 rounded-full bg-theme-primary-subtle px-2 py-0.5 text-[10px] font-semibold text-theme-primary-text border border-theme-primary-border shrink-0">
                <span className="h-1.5 w-1.5 rounded-full bg-theme-primary animate-pulse" />
                {badge}
              </span>
            )}
          </div>

          <div className="mt-2 font-display text-2xl font-bold tracking-tight text-theme-text-primary tabular-nums truncate">
            {value}
          </div>

          {displaySublabel && (
            <div className="mt-1 text-xs text-theme-text-secondary truncate">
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
        <div className="mt-3.5 pt-3 border-t border-theme-divider flex items-center justify-between text-xs gap-2">
          <div
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold shrink-0 border ${
              isPositive
                ? 'bg-theme-success-bg text-theme-success-text border-theme-success-border'
                : isNegative
                ? 'bg-theme-danger-bg text-theme-danger-text border-theme-danger-border'
                : 'bg-theme-surface-muted text-theme-text-secondary border-theme-border'
            }`}
          >
            {isPositive && <TrendingUp size={11} />}
            {isNegative && <TrendingDown size={11} />}
            {isNeutral && <Minus size={11} />}
            <span className="tabular-nums">
              {numericChange !== null ? `${isPositive ? '+' : ''}${numericChange}%` : textTrend}
            </span>
          </div>
          <span className="text-[11px] text-theme-text-muted truncate text-right">{changeLabel}</span>
        </div>
      )}
    </div>
  );
}
