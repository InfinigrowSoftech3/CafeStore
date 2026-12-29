import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

export default function KpiCard({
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
  variant,
  onClick,
  badge,
}) {
  const displayLabel = label ?? title ?? '';
  const displaySublabel = sublabel ?? subtext ?? '';
  const numericChange = typeof change === 'number'
    ? change
    : typeof trend === 'number'
    ? trend
    : null;
  const textTrend = typeof trend === 'string' && trend.trim() ? trend.trim() : null;

  const isPositive = numericChange !== null ? numericChange > 0 : trendDirection === 'up';
  const isNegative = numericChange !== null ? numericChange < 0 : trendDirection === 'down';
  const isNeutral = numericChange !== null && numericChange === 0;
  const isHighlight = variant === 'highlight';

  return (
    <div
      onClick={onClick}
      className={`rounded-xl border p-4 sm:p-5 transition-colors ${
        isHighlight
          ? 'bg-[var(--soft-bg)] border-[var(--brand-primary-border)]'
          : 'bg-[var(--bg-card)] border-[var(--border-primary)]'
      } ${onClick ? 'cursor-pointer hover:bg-[var(--hover-bg)]' : ''}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-[var(--text-secondary)] truncate">
              {displayLabel}
            </span>
            {badge && (
              <span className="rounded-md bg-[var(--soft-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--soft-text)] border border-[var(--border-primary)] shrink-0">
                {badge}
              </span>
            )}
          </div>

          <div className="mt-2 text-2xl font-semibold tracking-tight text-[var(--text-primary)] tabular-nums truncate">
            {value}
          </div>

          {displaySublabel && (
            <div className="mt-1 text-xs text-[var(--text-muted)] truncate">
              {displaySublabel}
            </div>
          )}
        </div>

        {Icon && (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-primary)]">
            <Icon size={18} strokeWidth={1.75} />
          </div>
        )}
      </div>

      {(numericChange !== null || textTrend) && (
        <div className="mt-3 pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs gap-2">
          <div className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium shrink-0 border ${
            isPositive
              ? 'bg-[var(--success-bg)] text-[var(--success-text)] border-[var(--success-border)]'
              : isNegative
              ? 'bg-[var(--danger-bg)] text-[var(--danger-text)] border-[var(--danger-border)]'
              : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-primary)]'
          }`}>
            {isPositive && <TrendingUp size={12} />}
            {isNegative && <TrendingDown size={12} />}
            {isNeutral && <Minus size={12} />}
            <span className="tabular-nums">
              {numericChange !== null ? `${isPositive ? '+' : ''}${numericChange}%` : textTrend}
            </span>
          </div>
          <span className="text-[11px] text-[var(--text-muted)] truncate text-right">{changeLabel}</span>
        </div>
      )}
    </div>
  );
}
