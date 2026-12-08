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
    wrapClass: 'border-[#86EFAC] bg-[#ECFDF5]/60',
    iconClass: 'bg-[#064E35] text-white',
    badgeClass: 'bg-[#DCFCE7] text-[#064E35]',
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
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#102A20]">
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
            className="inline-flex items-center gap-2 rounded-xl bg-[#064E35] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#087443] cursor-pointer"
          >
            <CheckCheck size={14} />
            Mark All Read ({unreadCount})
          </button>
        )}
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#DCE8DF] bg-white p-2 shadow-xs">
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
                ? 'bg-[#064E35] text-white'
                : 'text-[#64748B] hover:bg-[#F4F8F5] hover:text-[#064E35]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Notification List */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-[#DCE8DF] bg-white px-6 py-16 text-center shadow-xs">
          <p className="font-display text-base font-bold text-[#102A20]">
            No kitchen alerts in this category
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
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
                } ${!notif.read ? 'ring-1 ring-[#087443]/30' : 'opacity-85'}`}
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
                      <span className="text-[11px] font-mono text-[#64748B]">
                        {formatOrderTime(notif.createdAt)}
                      </span>
                      {!notif.read && (
                        <span className="h-2 w-2 rounded-full bg-[#16A34A]" title="Unread" />
                      )}
                    </div>
                    <h3 className="mt-1 text-sm font-bold text-[#102A20]">
                      {notif.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#475569]">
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
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#DCE8DF] bg-white px-3.5 py-2 text-xs font-bold text-[#064E35] transition hover:border-[#087443]/40 hover:bg-[#DCFCE7]/40 cursor-pointer"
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
