import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCheck,
  Eye,
  MessageSquareText,
  XCircle,
} from 'lucide-react';
import { formatOrderTime } from '../../utils/kdsConstants';

const TYPE_META = {
  new: {
    label: 'New Order',
    icon: BellRing,
    wrapClass: 'border-theme-primary-border bg-theme-primary-subtle',
    iconClass: 'bg-theme-primary text-theme-primary-foreground',
    badgeClass: 'bg-theme-primary-subtle text-theme-primary-text border border-theme-primary-border',
  },
  delayed: {
    label: 'Delayed Alert',
    icon: AlertTriangle,
    wrapClass: 'border-theme-danger-border bg-theme-danger-bg',
    iconClass: 'bg-theme-danger-bg text-theme-danger border border-theme-danger-border',
    badgeClass: 'bg-theme-danger-bg text-theme-danger-text border border-theme-danger-border',
  },
  cancelled: {
    label: 'Cancelled Order',
    icon: XCircle,
    wrapClass: 'border-theme-border bg-theme-surface-muted',
    iconClass: 'bg-theme-surface-elevated text-theme-text-secondary border border-theme-border',
    badgeClass: 'bg-theme-surface-elevated text-theme-text-secondary border border-theme-border',
  },
  instructions: {
    label: 'Special Prep Note',
    icon: MessageSquareText,
    wrapClass: 'border-theme-warning-border bg-theme-warning-bg',
    iconClass: 'bg-theme-warning-bg text-theme-warning border border-theme-warning-border',
    badgeClass: 'bg-theme-warning-bg text-theme-warning-text border border-theme-warning-border',
  },
};

export default function NotificationsView({
  notifications = [],
  orders = [],
  onMarkAllRead,
  onMarkRead,
  onInspectOrder,
}) {
  const [filterType, setFilterType] = useState('all');

  const filtered = useMemo(() => {
    if (filterType === 'all') return notifications;
    return notifications.filter((n) => n.type === filterType);
  }, [notifications, filterType]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-theme-text-primary">
            Kitchen Notifications
          </h2>
          <p className="mt-1 text-xs font-medium text-theme-text-secondary sm:text-sm">
            Real-time operational alerts for incoming tickets, delays, cancellations, and special prep notes.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="inline-flex items-center gap-2 rounded-xl bg-theme-primary px-4 py-2 text-xs font-bold text-theme-primary-foreground shadow-xs transition hover:bg-theme-primary-hover cursor-pointer"
          >
            <CheckCheck size={14} />
            Mark All Read ({unreadCount})
          </button>
        )}
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-theme-border bg-theme-surface p-2 shadow-xs">
        {[
          { id: 'all', label: 'All Alerts' },
          { id: 'new', label: 'New Orders' },
          { id: 'delayed', label: 'Delayed Orders' },
          { id: 'cancelled', label: 'Cancelled Orders' },
          { id: 'instructions', label: 'Special Instructions' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilterType(tab.id)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
              filterType === tab.id
                ? 'bg-theme-primary text-theme-primary-foreground'
                : 'text-theme-text-secondary hover:bg-theme-background hover:text-theme-primary-text'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Notification List */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-theme-border bg-theme-card px-6 py-16 text-center shadow-xs">
          <p className="font-display text-base font-bold text-theme-text-primary">
            No kitchen alerts in this category
          </p>
          <p className="mt-1 text-xs text-theme-text-secondary">
            Incoming tickets, delays, cancellations, and preparation notes will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((notif) => {
            const meta = TYPE_META[notif.type] || TYPE_META.new;
            const Icon = meta.icon;
            const linkedOrder = notif.orderId
              ? orders.find((o) => String(o._id) === String(notif.orderId))
              : null;

            return (
              <div
                key={notif.id}
                onClick={() => onMarkRead?.(notif.id)}
                className={`flex flex-col gap-3 rounded-2xl border p-4 transition sm:flex-row sm:items-center sm:justify-between ${
                  meta.wrapClass
                } ${!notif.read ? 'ring-1 ring-theme-primary/40' : 'opacity-85'}`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${meta.iconClass}`}>
                    <Icon size={18} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase ${meta.badgeClass}`}>
                        {meta.label}
                      </span>
                      <span className="text-[11px] font-mono text-theme-text-secondary">
                        {formatOrderTime(notif.createdAt)}
                      </span>
                      {!notif.read && (
                        <span className="h-2 w-2 rounded-full bg-theme-success" title="Unread" />
                      )}
                    </div>
                    <h3 className="mt-1 text-sm font-bold text-theme-text-primary">
                      {notif.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-theme-text-secondary">
                      {notif.message}
                    </p>
                  </div>
                </div>

                {linkedOrder && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onMarkRead?.(notif.id);
                      onInspectOrder?.(linkedOrder);
                    }}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-theme-border bg-theme-surface px-3.5 py-2 text-xs font-bold text-theme-primary-text transition hover:border-theme-primary hover:bg-theme-primary-subtle cursor-pointer"
                  >
                    <Eye size={14} />
                    Inspect Ticket
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
