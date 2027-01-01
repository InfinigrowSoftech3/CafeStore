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
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-theme-text-primary">
            Menu Availability
          </h2>
          <p className="mt-1 text-xs font-medium text-theme-text-secondary sm:text-sm">
            Mark assigned station items Available, Sold Out, or Temporarily Paused in real time across Customer & POS panels.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefreshMenu}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-theme-border bg-theme-surface px-3.5 py-2 text-xs font-bold text-theme-primary-text shadow-xs transition hover:border-theme-primary-border hover:bg-theme-primary-subtle cursor-pointer"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          <span>Sync Menu Stock</span>
        </button>
      </div>

      {/* Live Stock Summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-theme-border bg-theme-card p-3.5 shadow-xs">
          <div className="text-[11px] font-bold uppercase text-theme-text-secondary">Total Items</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-theme-text-primary tabular-nums">
            {counts.total}
          </div>
        </div>
        <div className="rounded-2xl border border-theme-success-border bg-theme-success-bg p-3.5 shadow-xs">
          <div className="text-[11px] font-bold uppercase text-theme-success-text">Available</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-theme-success-text tabular-nums">
            {counts.availableCount}
          </div>
        </div>
        <div className="rounded-2xl border border-theme-warning-border bg-theme-warning-bg p-3.5 shadow-xs">
          <div className="text-[11px] font-bold uppercase text-theme-warning-text">Temp Sold Out</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-theme-warning-text tabular-nums">
            {counts.tempPausedCount}
          </div>
        </div>
        <div className="rounded-2xl border border-theme-danger-border bg-theme-danger-bg p-3.5 shadow-xs">
          <div className="text-[11px] font-bold uppercase text-theme-danger-text">Unavailable</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-theme-danger-text tabular-nums">
            {counts.unavailableCount}
          </div>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-theme-border bg-theme-surface p-3.5 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-theme-text-secondary" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search menu item or category..."
            className="h-9 w-full rounded-xl border border-theme-input-border bg-theme-background pl-9 pr-8 text-xs font-medium text-theme-text-primary placeholder:text-[var(--theme-input-placeholder)] focus:border-theme-primary focus:bg-theme-input-bg focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear menu search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-theme-text-secondary hover:text-theme-text-primary cursor-pointer"
            >
              <X size={13} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-theme-background p-1">
            {KDS_STATIONS.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStationFilter(st.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                  stationFilter === st.id
                    ? 'bg-theme-primary text-theme-primary-foreground'
                    : 'text-theme-text-secondary hover:text-theme-primary-text'
                }`}
              >
                {st.shortLabel}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-theme-border bg-theme-surface p-1">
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
                    ? 'bg-theme-primary-subtle text-theme-primary-text font-bold'
                    : 'text-theme-text-secondary hover:bg-theme-background'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Notice: No Pricing / Full CRUD */}
      <div className="flex items-center gap-2 rounded-xl border border-theme-border bg-theme-surface px-4 py-2.5 text-xs text-theme-text-secondary">
        <ShieldAlert size={14} className="shrink-0 text-theme-primary-text" />
        <span>
          Kitchen availability controls update stock status in real time. Pricing and full menu editing remain restricted to Café Admin.
        </span>
      </div>

      {/* Menu Availability Cards */}
      {filteredProducts.length === 0 ? (
        <div className="rounded-3xl border border-theme-border bg-theme-card px-6 py-16 text-center shadow-xs">
          <p className="font-display text-base font-bold text-theme-text-primary">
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
                    ? 'border-theme-border bg-theme-card'
                    : isTempPaused
                    ? 'border-theme-warning-border bg-theme-warning-bg'
                    : 'border-theme-danger-border bg-theme-danger-bg'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md border border-theme-primary-border bg-theme-primary-subtle px-2 py-0.5 text-[10px] font-bold uppercase text-theme-primary-text">
                        {stationShort}
                      </span>
                      {product.category?.name && (
                        <span className="text-[11px] font-medium text-theme-text-secondary">
                          {product.category.name}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1.5 font-display text-sm font-extrabold text-theme-text-primary truncate">
                      {product.name}
                    </h3>
                    <div className="mt-1 flex items-center gap-2 text-[11px] font-medium text-theme-text-secondary">
                      <span>Prep: {product.prepTime || 10}m</span>
                      {resumeTimeLabel && (
                        <span className="inline-flex items-center gap-1 text-theme-warning-text font-semibold">
                          <Clock size={11} />
                          Resumes {resumeTimeLabel}
                        </span>
                      )}
                    </div>
                  </div>

                  <span
                    className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider ${
                      isAvailableNow
                        ? 'border-theme-success-border bg-theme-success-bg text-theme-success-text'
                        : isTempPaused
                        ? 'border-theme-warning-border bg-theme-warning-bg text-theme-warning-text'
                        : 'border-theme-danger-border bg-theme-danger-bg text-theme-danger-text'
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
                <div className="mt-4 flex flex-wrap items-center gap-2 pt-3 border-t border-theme-divider">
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
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-theme-primary px-3 py-2 text-xs font-bold text-theme-primary-foreground transition hover:bg-theme-primary-hover disabled:opacity-60 cursor-pointer"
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
                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-theme-warning-border bg-theme-warning-bg px-2.5 py-2 text-[11px] font-bold text-theme-warning-text transition hover:brightness-95 disabled:opacity-60 cursor-pointer"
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
                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-theme-danger-border bg-theme-danger-bg px-2.5 py-2 text-[11px] font-bold text-theme-danger-text transition hover:brightness-95 disabled:opacity-60 cursor-pointer"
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
