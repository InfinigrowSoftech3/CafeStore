import { ORDER_STATUS_META } from '../../utils/kdsConstants';

export default function KDSStatusBadge({ status, isDelayed = false, className = '' }) {
  if (isDelayed) {
    return (
      <span
        className={`inline-flex items-center rounded-md border border-theme-danger-border bg-theme-danger-bg px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-theme-danger-text ${className}`}
      >
        Delayed
      </span>
    );
  }

  const meta = ORDER_STATUS_META[status] || ORDER_STATUS_META.pending;
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${meta.badgeClass} ${className}`}
    >
      {meta.label}
    </span>
  );
}
