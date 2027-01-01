import { useMemo, useState } from 'react';
import { Clock, Loader2, RefreshCw, Search, ShieldAlert, X } from 'lucide-react';
import { KDS_STATIONS, STATION_META } from '../../utils/kdsConstants';

const isScheduledAvailableNow = (product) => {
  if (!product) return false;
  const now = new Date();
  const startsAt = product.availableFrom ? new Date(product.availableFrom) : null;
  const endsAt = product.availableUntil ? new Date(product.availableUntil) : null;
  return (!startsAt || startsAt <= now) && (!endsAt || endsAt > now);
};

export default function MenuAvailabilityView({
  products = [],
  loading = false,
  onRefreshMenu,
  onToggleAvailability,
  updatingProductId = null,
  initialStation = 'ALL',
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [stationFilter, setStationFilter] = useState(initialStation);
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'available' | 'unavailable' | 'temp'

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const station = String(p.kitchenStation || 'KITCHEN').toUpperCase();
      if (stationFilter !== 'ALL' && station !== stationFilter) return false;

      const scheduledOk = isScheduledAvailableNow(p);
      const isEffectivelyAvailable = Boolean(p.available) && scheduledOk;
      const isTempSoldOut = Boolean(p.available) && !scheduledOk;

      if (statusFilter === 'available' && !isEffectivelyAvailable) return false;
      if (statusFilter === 'unavailable' && isEffectivelyAvailable) return false;
      if (statusFilter === 'temp' && !isTempSoldOut) return false;

      if (query) {
        const catName = String(p.category?.name || '').toLowerCase();
        return (
          String(p.name || '').toLowerCase().includes(query) ||
          catName.includes(query)
        );
      }

      return true;
    });
  }, [products, searchQuery, stationFilter, statusFilter]);

  const counts = useMemo(() => {
    let availableCount = 0;
    let unavailableCount = 0;
    let tempPausedCount = 0;
    for (const p of products) {
      const scheduledOk = isScheduledAvailableNow(p);
      if (p.available && scheduledOk) availableCount += 1;
      else if (p.available && !scheduledOk) tempPausedCount += 1;
      else unavailableCount += 1;
    }
    return { total: products.length, availableCount, unavailableCount, tempPausedCount };
  }, [products]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#111827]">
            Menu Availability
          </h2>
          <p className="mt-1 text-xs font-medium text-[#64748B] sm:text-sm">
            Mark assigned station items Available, Sold Out, or Temporarily Paused in real time across Customer & POS panels.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefreshMenu}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-bold text-[#047857] shadow-xs transition hover:border-[#047857]/40 hover:bg-[#DCFCE7]/40 cursor-pointer"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          <span>Sync Menu Stock</span>
        </button>
      </div>

      {/* Live Stock Summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-3.5 shadow-xs">
          <div className="text-[11px] font-bold uppercase text-[#64748B]">Total Items</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-[#111827] tabular-nums">
            {counts.total}
          </div>
        </div>
        <div className="rounded-2xl border border-[#86EFAC] bg-[#DCFCE7]/50 p-3.5 shadow-xs">
          <div className="text-[11px] font-bold uppercase text-[#047857]">Available</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-[#16A34A] tabular-nums">
            {counts.availableCount}
          </div>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 shadow-xs">
          <div className="text-[11px] font-bold uppercase text-amber-800">Temp Sold Out</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-amber-700 tabular-nums">
            {counts.tempPausedCount}
          </div>
        </div>
        <div className="rounded-2xl border border-red-200 bg-red-50 p-3.5 shadow-xs">
          <div className="text-[11px] font-bold uppercase text-red-700">Unavailable</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-red-600 tabular-nums">
            {counts.unavailableCount}
          </div>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] p-3.5 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary,#64748B)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search menu item or category..."
            className="h-9 w-full rounded-xl border border-[var(--color-input-border,#E5E7EB)] bg-[var(--color-background,#F8FAF9)] pl-9 pr-8 text-xs font-medium text-[var(--color-text-primary,#111827)] placeholder:text-[#94A3B8] focus:border-[var(--color-primary,#047857)] focus:bg-[var(--color-surface,#FFFFFF)] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear menu search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary,#64748B)] hover:text-[var(--color-text-primary,#111827)] cursor-pointer"
            >
              <X size={13} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[var(--color-background,#F8FAF9)] p-1">
            {KDS_STATIONS.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStationFilter(st.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                  stationFilter === st.id
                    ? 'bg-[var(--color-primary,#047857)] text-[var(--color-primary-foreground,#FFFFFF)]'
                    : 'text-[var(--color-text-secondary,#64748B)] hover:text-[var(--color-primary,#047857)]'
                }`}
              >
                {st.shortLabel}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] p-1">
            {[
              { id: 'all', label: 'All' },
              { id: 'available', label: 'Available' },
              { id: 'temp', label: 'Temp Out' },
              { id: 'unavailable', label: 'Sold Out' },
            ].map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStatusFilter(st.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                  statusFilter === st.id
                    ? 'bg-[var(--color-primary-soft,#DCFCE7)] text-[var(--color-primary,#047857)] font-bold'
                    : 'text-[var(--color-text-secondary,#64748B)] hover:bg-[var(--color-background,#F8FAF9)]'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Notice: No Pricing / Full CRUD */}
      <div className="flex items-center gap-2 rounded-xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] px-4 py-2.5 text-xs text-[var(--color-text-secondary,#64748B)]">
        <ShieldAlert size={14} className="shrink-0 text-[var(--color-primary,#047857)]" />
        <span>
          Kitchen availability controls update stock status in real time. Pricing and full menu editing remain restricted to Café Admin.
        </span>
      </div>

      {/* Menu Availability Cards */}
      {filteredProducts.length === 0 ? (
        <div className="rounded-3xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-card,#FFFFFF)] px-6 py-16 text-center shadow-xs">
          <p className="font-display text-base font-bold text-[var(--color-text-primary,#111827)]">
            No menu items match your filters
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {filteredProducts.map((product) => {
            const station = String(product.kitchenStation || 'KITCHEN').toUpperCase();
            const stationShort = STATION_META[station]?.shortLabel || station;
            const scheduledOk = isScheduledAvailableNow(product);
            const isAvailableNow = Boolean(product.available) && scheduledOk;
            const isTempPaused = Boolean(product.available) && !scheduledOk;
            const isUpdating = String(updatingProductId) === String(product._id);

            const resumeTimeLabel =
              isTempPaused && product.availableFrom
                ? new Date(product.availableFrom).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : null;

            return (
              <div
                key={product._id}
                className={`flex flex-col justify-between rounded-2xl border p-4 shadow-xs transition-all duration-200 ${
                  isAvailableNow
                    ? 'border-[var(--color-border,#E5E7EB)] bg-[var(--color-card,#FFFFFF)]'
                    : isTempPaused
                    ? 'border-amber-200 bg-amber-50/40'
                    : 'border-red-200 bg-red-50/35'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md border border-[var(--color-primary-border,#A7F3D0)] bg-[var(--color-primary-soft,#DCFCE7)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--color-primary,#047857)]">
                        {stationShort}
                      </span>
                      {product.category?.name && (
                        <span className="text-[11px] font-medium text-[var(--color-text-secondary,#64748B)]">
                          {product.category.name}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1.5 font-display text-sm font-extrabold text-[var(--color-text-primary,#111827)] truncate">
                      {product.name}
                    </h3>
                    <div className="mt-1 flex items-center gap-2 text-[11px] font-medium text-[var(--color-text-secondary,#64748B)]">
                      <span>Prep: {product.prepTime || 10}m</span>
                      {resumeTimeLabel && (
                        <span className="inline-flex items-center gap-1 text-amber-800 font-semibold">
                          <Clock size={11} />
                          Resumes {resumeTimeLabel}
                        </span>
                      )}
                    </div>
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider ${
                      isAvailableNow
                        ? 'bg-[#DCFCE7] text-[#16A34A]'
                        : isTempPaused
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {isAvailableNow
                      ? 'Available'
                      : isTempPaused
                      ? 'Temp Sold Out'
                      : 'Unavailable'}
                  </span>
                </div>

                {/* Action Buttons */}
                <div className="mt-4 flex flex-wrap items-center gap-2 pt-3 border-t border-[#E5E7EB]/70">
                  {!isAvailableNow ? (
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() =>
                        onToggleAvailability(product, {
                          available: true,
                          availableFrom: null,
                          availableUntil: null,
                          reason: 'Marked available from KDS',
                        })
                      }
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--color-primary,#047857)] px-3 py-2 text-xs font-bold text-[var(--color-primary-foreground,#FFFFFF)] transition hover:bg-[var(--color-primary-hover,#065F46)] disabled:opacity-60 cursor-pointer"
                    >
                      {isUpdating && <Loader2 size={13} className="animate-spin" />}
                      Mark Available
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() =>
                          onToggleAvailability(product, {
                            available: true,
                            availableFrom: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
                            availableUntil: null,
                            reason: 'Temporarily sold out for 2 hours from KDS',
                          })
                        }
                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-2 text-[11px] font-bold text-amber-900 transition hover:bg-amber-100 disabled:opacity-60 cursor-pointer"
                      >
                        {isUpdating && <Loader2 size={12} className="animate-spin" />}
                        Temp Out (2h)
                      </button>

                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() =>
                          onToggleAvailability(product, {
                            available: false,
                            availableFrom: null,
                            availableUntil: null,
                            reason: 'Marked sold out from KDS',
                          })
                        }
                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-red-200 bg-red-50 px-2.5 py-2 text-[11px] font-bold text-red-700 transition hover:bg-red-100 disabled:opacity-60 cursor-pointer"
                      >
                        {isUpdating && <Loader2 size={12} className="animate-spin" />}
                        Mark Sold Out
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
