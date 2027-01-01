import { useMemo, useState } from 'react';
import { Calendar, CheckCheck, Eye, Search, X, XCircle } from 'lucide-react';
import {
  formatOrderCode,
  formatOrderTime,
  ORDER_STATUS_META,
  ORDER_TYPE_META,
  resolveItemStation,
  STATION_META,
} from '../../utils/kdsConstants';

export default function OrderHistoryView({
  orders = [],
  menuStationMap = {},
  onViewDetails,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'completed' | 'cancelled'
  const [dateFilter, setDateFilter] = useState('all'); // 'all' | 'today' | 'yesterday' | '7d'

  const historyOrders = useMemo(() => {
    return orders
      .filter((o) => ['completed', 'cancelled'].includes(o.orderStatus))
      .sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));
  }, [orders]);

  const counts = useMemo(() => {
    const completed = historyOrders.filter((o) => o.orderStatus === 'completed').length;
    const cancelled = historyOrders.filter((o) => o.orderStatus === 'cancelled').length;
    return { total: historyOrders.length, completed, cancelled };
  }, [historyOrders]);

  const filteredOrders = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const startOfYesterday = new Date(startOfToday);
    startOfYesterday.setDate(startOfYesterday.getDate() - 1);
    const sevenDaysAgo = new Date(startOfToday);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    return historyOrders.filter((order) => {
      if (statusFilter !== 'all' && order.orderStatus !== statusFilter) return false;

      if (dateFilter !== 'all') {
        const ts = new Date(order.createdAt);
        if (dateFilter === 'today' && ts < startOfToday) return false;
        if (dateFilter === 'yesterday' && (ts < startOfYesterday || ts >= startOfToday)) return false;
        if (dateFilter === '7d' && ts < sevenDaysAgo) return false;
      }

      if (query) {
        const orderCode = formatOrderCode(order).toLowerCase();
        const guest = String(order.customer?.name || '').toLowerCase();
        const tableStr = order.tableNumber > 0 ? `table ${order.tableNumber}` : '';
        return orderCode.includes(query) || guest.includes(query) || tableStr.includes(query);
      }

      return true;
    });
  }, [historyOrders, statusFilter, dateFilter, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Header & Summary */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-theme-text-primary">
            Order History
          </h2>
          <p className="mt-1 text-xs font-medium text-theme-text-secondary sm:text-sm">
            Review completed and cancelled kitchen tickets with timestamps and station logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-2 rounded-xl border border-theme-success-border bg-theme-success-bg px-3.5 py-2 text-xs font-bold text-theme-success-text">
            <CheckCheck size={14} className="text-theme-success" />
            <span>{counts.completed} Completed</span>
          </div>
          <div className="inline-flex items-center gap-2 rounded-xl border border-theme-danger-border bg-theme-danger-bg px-3.5 py-2 text-xs font-bold text-theme-danger-text">
            <XCircle size={14} className="text-theme-danger" />
            <span>{counts.cancelled} Cancelled</span>
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-theme-border bg-theme-surface p-3.5 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        {/* Search by Order Number */}
        <div className="relative flex-1 max-w-md">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-theme-text-secondary" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by order number (#CAF...), guest, or table..."
            className="h-9 w-full rounded-xl border border-theme-input-border bg-theme-background pl-9 pr-8 text-xs font-medium text-theme-text-primary placeholder:text-[var(--theme-input-placeholder)] focus:border-theme-primary focus:bg-theme-input-bg focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear order history search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-theme-text-secondary hover:text-theme-text-primary cursor-pointer"
            >
              <X size={13} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Status Pills */}
          <div className="flex items-center gap-1 rounded-xl bg-theme-background p-1">
            {[
              { id: 'all', label: 'All' },
              { id: 'completed', label: 'Completed' },
              { id: 'cancelled', label: 'Cancelled' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`rounded-lg px-3 py-1 text-xs font-bold transition cursor-pointer ${
                  statusFilter === opt.id
                    ? 'bg-theme-primary text-theme-primary-foreground shadow-xs'
                    : 'text-theme-text-secondary hover:text-theme-primary-text'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Date Filter Pills */}
          <div className="flex items-center gap-1 rounded-xl border border-theme-border bg-theme-surface px-2 py-1">
            <Calendar size={13} className="text-theme-primary-text ml-1" />
            {[
              { id: 'all', label: 'All Dates' },
              { id: 'today', label: 'Today' },
              { id: 'yesterday', label: 'Yesterday' },
              { id: '7d', label: 'Last 7 Days' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDateFilter(opt.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                  dateFilter === opt.id
                    ? 'bg-theme-primary-subtle text-theme-primary-text font-bold'
                    : 'text-theme-text-secondary hover:bg-theme-background'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Results List */}
      {filteredOrders.length === 0 ? (
        <div className="rounded-3xl border border-theme-border bg-theme-card px-6 py-16 text-center shadow-xs">
          <p className="font-display text-base font-bold text-theme-text-primary">
            No matching historical orders
          </p>
          <p className="mt-1 text-xs text-theme-text-secondary">
            Try clearing your search or adjusting the date and status filters.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-theme-border bg-theme-card shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-theme-divider text-left text-xs">
              <thead className="bg-[var(--theme-table-header)] text-[11px] font-bold uppercase tracking-wider text-theme-text-secondary">
                <tr>
                  <th className="px-4 py-3">Order #</th>
                  <th className="px-4 py-3">Type / Table</th>
                  <th className="px-4 py-3">Items Summary</th>
                  <th className="px-4 py-3">Stations</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-theme-divider">
                {filteredOrders.map((order) => {
                  const statusMeta = ORDER_STATUS_META[order.orderStatus] || ORDER_STATUS_META.completed;
                  const typeMeta =
                    ORDER_TYPE_META[order.orderType] ||
                    (order.tableNumber > 0 ? ORDER_TYPE_META.dine_in : ORDER_TYPE_META.takeaway);
                  const stations = Array.from(
                    new Set((order.items || []).map((it) => resolveItemStation(it, menuStationMap)))
                  );

                  return (
                    <tr key={order._id} className="hover:bg-[var(--theme-table-row-hover)] transition-colors">
                      <td className="px-4 py-3.5 font-display text-sm font-extrabold text-theme-primary-text">
                        {formatOrderCode(order)}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-theme-text-primary">
                          {order.tableNumber > 0 ? `Table ${order.tableNumber}` : typeMeta.label}
                        </div>
                        <div className="text-[11px] text-theme-text-secondary">
                          {order.customer?.name || 'Walk-in Guest'}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 max-w-xs">
                        <div className="truncate font-medium text-theme-text-primary">
                          {(order.items || []).map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                        </div>
                        <div className="text-[11px] text-theme-text-secondary">
                          {order.items?.length || 0} line item{(order.items?.length || 0) === 1 ? '' : 's'}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1">
                          {stations.map((st) => (
                            <span
                              key={st}
                              className="rounded-md border border-theme-primary-border bg-theme-primary-subtle px-1.5 py-0.5 text-[10px] font-bold uppercase text-theme-primary-text"
                            >
                              {STATION_META[st]?.shortLabel || st}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[11px] text-theme-text-secondary">
                        <div>{new Date(order.createdAt).toLocaleDateString()}</div>
                        <div className="text-theme-text-muted">{formatOrderTime(order.createdAt)}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-bold ${statusMeta.badgeClass}`}>
                          {statusMeta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => onViewDetails(order)}
                          className="inline-flex items-center gap-1 rounded-lg border border-theme-border bg-theme-surface px-2.5 py-1.5 text-xs font-bold text-theme-primary-text transition hover:border-theme-primary hover:bg-theme-primary-subtle cursor-pointer"
                        >
                          <Eye size={13} />
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
