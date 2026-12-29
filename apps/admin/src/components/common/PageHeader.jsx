import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function PageHeader({
  title,
  subtitle,
  breadcrumbs = [],
  actions,
  badge,
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 pb-4 border-b border-[var(--border)] mb-6">
      <div className="space-y-1 min-w-0 flex-1">
        {breadcrumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] font-medium mb-1 overflow-x-auto no-scrollbar whitespace-nowrap">
            {breadcrumbs.map((crumb, idx) => (
              <span key={idx} className="flex items-center gap-1.5 shrink-0">
                {idx > 0 && <ChevronRight size={12} className="opacity-60 shrink-0" />}
                {crumb.to ? (
                  <Link to={crumb.to} className="hover:text-[var(--primary)] transition-colors">
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="text-[var(--text-primary)] font-semibold">{crumb.label}</span>
                )}
              </span>
            ))}
          </nav>
        )}
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-primary)] leading-snug">
            {title}
          </h1>
          {badge && (
            <span
              style={{ backgroundColor: 'var(--soft-bg)', color: 'var(--soft-text)', borderColor: 'var(--border)' }}
              className="inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium border"
            >
              {badge}
            </span>
          )}
        </div>
        {subtitle && (
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] font-normal leading-relaxed max-w-2xl">
            {subtitle}
          </p>
        )}
      </div>

      {actions && (
        <div className="flex items-center gap-2 flex-wrap shrink-0 w-full sm:w-auto pt-1 sm:pt-0">
          {actions}
        </div>
      )}
    </div>
  );
}
