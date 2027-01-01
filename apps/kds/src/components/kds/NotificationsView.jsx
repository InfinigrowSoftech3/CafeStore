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
    wrapClass: 'border-[var(--color-primary-border,#86EFAC)] bg-[var(--color-primary-soft,#ECFDF5)]/70',
    iconClass: 'bg-[var(--color-primary,#047857)] text-[var(--color-primary-foreground,#FFFFFF)]',
    badgeClass: 'bg-[var(--color-primary-soft,#DCFCE7)] text-[var(--color-primary,#047857)]',
  },
  delayed: {
    label: 'Delayed Alert',
    icon: AlertTriangle,
    wrapClass: 'border-red-200 bg-red-50/70',
    iconClass: 'bg-red-600 text-white',
    badgeClass: 'bg-red-100 text-red-700',
  },
  cancelled: {
    label: 'Cancelled Order',
    icon: XCircle,
    wrapClass: 'border-slate-200 bg-slate-50',
    iconClass: 'bg-slate-600 text-white',
    badgeClass: 'bg-slate-200 text-slate-700',
  },
  instructions: {
    label: 'Special Prep Note',
    icon: MessageSquareText,
    wrapClass: 'border-amber-200 bg-amber-50/70',
    iconClass: 'bg-amber-500 text-white',
    badgeClass: 'bg-amber-100 text-amber-900',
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
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#111827]">
            Kitchen Notifications
          </h2>
          <p className="mt-1 text-xs font-medium text-[#64748B] sm:text-sm">
            Real-time operational alerts for incoming tickets, delays, cancellations, and special prep notes.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--color-primary,#047857)] px-4 py-2 text-xs font-bold text-[var(--color-primary-foreground,#FFFFFF)] shadow-xs transition hover:bg-[var(--color-primary-hover,#065F46)] cursor-pointer"
          >
            <CheckCheck size={14} />
            Mark All Read ({unreadCount})
          </button>
        )}
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] p-2 shadow-xs">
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
                ? 'bg-[var(--color-primary,#047857)] text-[var(--color-primary-foreground,#FFFFFF)]'
                : 'text-[var(--color-text-secondary,#64748B)] hover:bg-[var(--color-background,#F8FAF9)] hover:text-[var(--color-primary,#047857)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Notification List */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-card,#FFFFFF)] px-6 py-16 text-center shadow-xs">
          <p className="font-display text-base font-bold text-[var(--color-text-primary,#111827)]">
            No kitchen alerts in this category
          </p>
          <p className="mt-1 text-xs text-[var(--color-text-secondary,#64748B)]">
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
                } ${!notif.read ? 'ring-1 ring-[var(--color-primary,#047857)]/40' : 'opacity-85'}`}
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
                      <span className="text-[11px] font-mono text-[var(--color-text-secondary,#64748B)]">
                        {formatOrderTime(notif.createdAt)}
                      </span>
                      {!notif.read && (
                        <span className="h-2 w-2 rounded-full bg-[#16A34A]" title="Unread" />
                      )}
                    </div>
                    <h3 className="mt-1 text-sm font-bold text-[var(--color-text-primary,#111827)]">
                      {notif.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-[var(--color-text-secondary,#475569)]">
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
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] px-3.5 py-2 text-xs font-bold text-[var(--color-primary,#047857)] transition hover:border-[var(--color-primary,#047857)] hover:bg-[var(--color-primary-soft,#DCFCE7)] cursor-pointer"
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
