import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

export default function KpiCard({
  title,
  value,
  previousValue,
  changePercent,
  trend = 'neutral', // 'up' | 'down' | 'neutral'
  semantic = 'healthy', // 'healthy' (green) | 'problem' (red) | 'neutral' (amber/blue)
  icon: Icon,
  subtitle,
  sparklineData = [],
  loading = false,
}) {
  if (loading) {
    return (
      <div className="kpi-card">
        <div className="flex items-center justify-between mb-3">
          <div className="h-3 w-20 bg-[var(--border-primary)] rounded animate-pulse" />
          <div className="h-7 w-7 bg-[var(--border-primary)] rounded-lg animate-pulse" />
        </div>
        <div className="h-7 w-28 bg-[var(--border-primary)] rounded mb-2 animate-pulse" />
        <div className="h-3 w-36 bg-[var(--hover-bg)] rounded animate-pulse" />
      </div>
    );
  }

  // Generate SVG path for sparkline only when telemetry series is provided
  const safeSeries = Array.isArray(sparklineData) && sparklineData.length > 1 ? sparklineData : [];
  const min = safeSeries.length ? Math.min(...safeSeries) : 0;
  const max = safeSeries.length ? Math.max(...safeSeries) : 0;
  const range = max - min || 1;
  const width = 80;
  const height = 24;
  const points = safeSeries
    .map((val, idx) => {
      const x = (idx / (safeSeries.length - 1)) * width;
      const y = height - ((val - min) / range) * (height - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const getSemanticColor = () => {
    const isGmv = title?.toLowerCase().includes('gmv') || title?.toLowerCase().includes('revenue');
    const isSuspended = title?.toLowerCase().includes('suspended') || semantic === 'problem';

    if (isGmv) {
      return {
        badge: 'bg-[var(--sa-primary-tint)] text-[var(--sa-primary)] border-[var(--sa-primary-border)]',
        stroke: 'stroke-[var(--sa-primary)]',
        icon: 'text-[var(--sa-primary)]',
        chip: 'bg-[var(--sa-primary-subtle)] text-[var(--sa-primary)] border-[var(--sa-primary-border)]',
      };
    }

    if (isSuspended) {
      return {
        badge: 'bg-[var(--danger-bg)] text-[var(--danger-text)] border-[var(--danger-border)]',
        stroke: 'stroke-[var(--sa-accent)]',
        icon: 'text-[var(--sa-accent)]',
        chip: 'bg-[var(--danger-bg)] text-[var(--danger-text)] border-[var(--danger-border)]',
      };
    }

    // Default / Positive / Active cards -> Royal blue sparkline, soft blue chip
    return {
      badge: 'bg-[var(--sa-primary-subtle)] text-[var(--sa-primary)] border-[var(--sa-primary-border)]',
      stroke: 'stroke-[var(--sa-primary)]',
      icon: 'text-[var(--sa-primary)]',
      chip: 'bg-[var(--sa-primary-subtle)] text-[var(--sa-primary)] border-[var(--sa-primary-border)]',
    };
  };

  const colors = getSemanticColor();

  return (
    <motion.div
      whileHover={{ y: -2 }}
      transition={{ duration: 0.15 }}
      className="kpi-card hover:border-[var(--border-primary)]"
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-semibold tracking-wide uppercase text-[var(--text-muted)]">
          {title}
        </span>
        {Icon && (
          <div className={`flex h-8 w-8 items-center justify-center rounded-xl border ${colors.chip}`}>
            <Icon size={16} className={colors.icon} />
          </div>
        )}
      </div>

      <div className="flex items-baseline justify-between gap-2 mt-1">
        <div className="text-2xl font-black tracking-tight text-[var(--text-primary)] tabular-nums">
          {value}
        </div>

        {/* Sparkline */}
        {safeSeries.length > 1 && (
          <div className="hidden sm:block">
            <svg width={width} height={height} className="overflow-visible">
              <polyline
                fill="none"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={points}
                className={colors.stroke}
              />
            </svg>
          </div>
        )}
      </div>

      <div className="mt-2.5 flex items-center justify-between text-[11px]">
        {changePercent !== undefined && changePercent !== null ? (
          <div className="flex items-center gap-1 font-semibold">
            <span
              className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-bold border ${colors.badge}`}
            >
              {trend === 'up' && <TrendingUp size={10} />}
              {trend === 'down' && <TrendingDown size={10} />}
              {trend === 'neutral' && <Minus size={10} />}
              {changePercent > 0 ? `+${changePercent}%` : `${changePercent}%`}
            </span>
            <span className="text-[var(--text-muted)]">vs prev period</span>
          </div>
        ) : (
          <span className="text-[var(--text-muted)]">{subtitle || 'Platform telemetry'}</span>
        )}

        {subtitle && changePercent !== undefined && (
          <span className="text-[var(--text-muted)] truncate max-w-[140px]">{subtitle}</span>
        )}
      </div>
    </motion.div>
  );
}