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
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#102A20]">
            Order History
          </h2>
          <p className="mt-1 text-xs font-medium text-[#64748B] sm:text-sm">
            Review completed and cancelled kitchen tickets with timestamps and station logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-2 rounded-xl border border-[#86EFAC] bg-[#DCFCE7]/60 px-3.5 py-2 text-xs font-bold text-[#064E35]">
            <CheckCheck size={14} className="text-[#16A34A]" />
            <span>{counts.completed} Completed</span>
          </div>
          <div className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-bold text-red-700">
            <XCircle size={14} className="text-red-600" />
            <span>{counts.cancelled} Cancelled</span>
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#DCE8DF] bg-white p-3.5 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        {/* Search by Order Number */}
        <div className="relative flex-1 max-w-md">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by order number (#CAF...), guest, or table..."
            className="h-9 w-full rounded-xl border border-[#DCE8DF] bg-[#F4F8F5]/50 pl-9 pr-8 text-xs font-medium text-[#102A20] placeholder:text-[#94A3B8] focus:border-[#087443] focus:bg-white focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear order history search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#102A20] cursor-pointer"
            >
              <X size={13} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Status Pills */}
          <div className="flex items-center gap-1 rounded-xl bg-[#F4F8F5] p-1">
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
                    ? 'bg-[#064E35] text-white shadow-xs'
                    : 'text-[#64748B] hover:text-[#064E35]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Date Filter Pills */}
          <div className="flex items-center gap-1 rounded-xl border border-[#DCE8DF] bg-white px-2 py-1">
            <Calendar size={13} className="text-[#087443] ml-1" />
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
                    ? 'bg-[#DCFCE7] text-[#064E35] font-bold'
                    : 'text-[#64748B] hover:bg-[#F4F8F5]'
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
        <div className="rounded-3xl border border-[#DCE8DF] bg-white px-6 py-16 text-center shadow-xs">
          <p className="font-display text-base font-bold text-[#102A20]">
            No matching historical orders
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            Try clearing your search or adjusting the date and status filters.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#DCE8DF] bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#DCE8DF] text-left text-xs">
              <thead className="bg-[#F4F8F5] text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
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
              <tbody className="divide-y divide-[#DCE8DF]/70">
                {filteredOrders.map((order) => {
                  const statusMeta = ORDER_STATUS_META[order.orderStatus] || ORDER_STATUS_META.completed;
                  const typeMeta =
                    ORDER_TYPE_META[order.orderType] ||
                    (order.tableNumber > 0 ? ORDER_TYPE_META.dine_in : ORDER_TYPE_META.takeaway);
                  const stations = Array.from(
                    new Set((order.items || []).map((it) => resolveItemStation(it, menuStationMap)))
                  );

                  return (
                    <tr key={order._id} className="hover:bg-[#F4F8F5]/60 transition-colors">
                      <td className="px-4 py-3.5 font-display text-sm font-extrabold text-[#064E35]">
                        {formatOrderCode(order)}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-[#102A20]">
                          {order.tableNumber > 0 ? `Table ${order.tableNumber}` : typeMeta.label}
                        </div>
                        <div className="text-[11px] text-[#64748B]">
                          {order.customer?.name || 'Walk-in Guest'}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 max-w-xs">
                        <div className="truncate font-medium text-[#102A20]">
                          {(order.items || []).map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                        </div>
                        <div className="text-[11px] text-[#64748B]">
                          {order.items?.length || 0} line item{(order.items?.length || 0) === 1 ? '' : 's'}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1">
                          {stations.map((st) => (
                            <span
                              key={st}
                              className="rounded-md border border-[#22C55E]/25 bg-[#DCFCE7]/70 px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#064E35]"
                            >
                              {STATION_META[st]?.shortLabel || st}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[11px] text-[#475569]">
                        <div>{new Date(order.createdAt).toLocaleDateString()}</div>
                        <div className="text-[#64748B]">{formatOrderTime(order.createdAt)}</div>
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
                          className="inline-flex items-center gap-1 rounded-lg border border-[#DCE8DF] bg-white px-2.5 py-1.5 text-xs font-bold text-[#064E35] transition hover:border-[#087443]/40 hover:bg-[#DCFCE7]/40 cursor-pointer"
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
