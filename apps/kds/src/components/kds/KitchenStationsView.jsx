import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CakeSlice,
  CheckCircle2,
  ChefHat,
  Coffee,
  Croissant,
  Layers,
  Lock,
  UtensilsCrossed,
} from 'lucide-react';
import { KDS_STATIONS, resolveItemStation } from '../../utils/kdsConstants';

const STATION_ICONS = {
  ALL: Layers,
  BAR: Coffee,
  KITCHEN: UtensilsCrossed,
  DESSERT: CakeSlice,
  BAKERY: Croissant,
};

export default function KitchenStationsView({
  orders = [],
  menuStationMap = {},
  assignedStation = 'ALL',
  onSelectStation,
  onOpenDisplayForStation,
  canSwitchStation = true,
  now,
  delayedMinutes = 20,
}) {
  const stationStats = useMemo(() => {
    const activeOrders = orders.filter((o) =>
      ['pending', 'confirmed', 'preparing'].includes(o.orderStatus)
    );

    const map = {};
    for (const station of KDS_STATIONS) {
      if (station.id === 'ALL') {
        const delayedCount = activeOrders.filter(
          (o) => (now - new Date(o.createdAt).getTime()) / 60000 >= delayedMinutes
        ).length;
        const itemCount = activeOrders.reduce((sum, o) => sum + (o.items?.length || 0), 0);
        map.ALL = {
          orderCount: activeOrders.length,
          itemCount,
          delayedCount,
          preparingCount: activeOrders.filter((o) => o.orderStatus === 'preparing').length,
        };
        continue;
      }

      const matchingOrders = activeOrders.filter((o) =>
        o.items?.some((it) => resolveItemStation(it, menuStationMap) === station.id)
      );
      const itemCount = matchingOrders.reduce(
        (sum, o) =>
          sum +
          (o.items || [])
            .filter((it) => resolveItemStation(it, menuStationMap) === station.id)
            .reduce((qty, it) => qty + (it.quantity || 1), 0),
        0
      );
      const delayedCount = matchingOrders.filter(
        (o) => (now - new Date(o.createdAt).getTime()) / 60000 >= delayedMinutes
      ).length;

      map[station.id] = {
        orderCount: matchingOrders.length,
        itemCount,
        delayedCount,
        preparingCount: matchingOrders.filter((o) => o.orderStatus === 'preparing').length,
      };
    }

    return map;
  }, [orders, menuStationMap, now, delayedMinutes]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#102A20]">
            Kitchen Stations
          </h2>
          <p className="mt-1 text-xs font-medium text-[#64748B] sm:text-sm">
            Multi-station routing monitor across Coffee, Food, Dessert, and Bakery stations.
          </p>
        </div>

        {!canSwitchStation && (
          <div className="inline-flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900">
            <Lock size={14} className="text-amber-700" />
            <span>Station switching requires Manager, Owner, or Kitchen Admin permission.</span>
          </div>
        )}
      </div>

      {/* Assigned Station Banner */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#86EFAC] bg-gradient-to-r from-[#064E35] to-[#087443] p-5 text-white shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 border border-white/20">
            <ChefHat size={24} className="text-[#D6AE63]" />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#D6AE63]">
              Active Assigned Station
            </div>
            <div className="font-display text-xl font-extrabold">
              {KDS_STATIONS.find((s) => s.id === assignedStation)?.label || 'All Stations'}
            </div>
            <p className="text-xs text-[#DCFCE7]/85">
              {stationStats[assignedStation]?.orderCount || 0} active order(s) ·{' '}
              {stationStats[assignedStation]?.itemCount || 0} item(s) currently queued
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onOpenDisplayForStation(assignedStation)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-extrabold text-[#064E35] shadow-xs transition hover:bg-[#DCFCE7] cursor-pointer"
        >
          <span>Open Live Queue</span>
          <ArrowRight size={14} />
        </button>
      </div>

      {/* Individual Station Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {KDS_STATIONS.map((station) => {
          const Icon = STATION_ICONS[station.id] || Layers;
          const isAssigned = assignedStation === station.id;
          const stats = stationStats[station.id] || {
            orderCount: 0,
            itemCount: 0,
            delayedCount: 0,
            preparingCount: 0,
          };

          return (
            <div
              key={station.id}
              className={`flex flex-col justify-between rounded-2xl border p-5 transition-all duration-200 shadow-xs ${
                isAssigned
                  ? 'border-[#064E35] bg-white ring-2 ring-[#22C55E]/30'
                  : 'border-[#DCE8DF] bg-white hover:border-[#087443]/40'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                        isAssigned
                          ? 'bg-[#064E35] text-white'
                          : 'bg-[#ECFDF5] text-[#064E35]'
                      }`}
                    >
                      <Icon size={20} />
                    </div>
                    <div>
                      <h3 className="font-display text-base font-extrabold text-[#102A20]">
                        {station.label}
                      </h3>
                      <p className="text-[11px] font-semibold text-[#087443]">
                        {station.subtitle}
                      </p>
                    </div>
                  </div>

                  {isAssigned && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-1 text-[10px] font-extrabold text-[#064E35]">
                      <CheckCircle2 size={11} />
                      Assigned
                    </span>
                  )}
                </div>

                <p className="mt-3 text-xs text-[#64748B] leading-relaxed">
                  {station.description}
                </p>

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-[#F4F8F5] p-3 text-center">
                  <div>
                    <div className="font-display text-lg font-extrabold text-[#102A20] tabular-nums">
                      {stats.orderCount}
                    </div>
                    <div className="text-[10px] font-bold uppercase text-[#64748B]">
                      Orders
                    </div>
                  </div>
                  <div>
                    <div className="font-display text-lg font-extrabold text-[#064E35] tabular-nums">
                      {stats.itemCount}
                    </div>
                    <div className="text-[10px] font-bold uppercase text-[#64748B]">
                      Items
                    </div>
                  </div>
                  <div>
                    <div
                      className={`font-display text-lg font-extrabold tabular-nums ${
                        stats.delayedCount > 0 ? 'text-red-600' : 'text-[#64748B]'
                      }`}
                    >
                      {stats.delayedCount}
                    </div>
                    <div className="text-[10px] font-bold uppercase text-[#64748B]">
                      Delayed
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2 pt-3 border-t border-[#DCE8DF]">
                {!isAssigned ? (
                  <button
                    type="button"
                    disabled={!canSwitchStation}
                    onClick={() => {
                      onSelectStation(station.id);
                    }}
                    className={`flex-1 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                      canSwitchStation
                        ? 'border-[#064E35] bg-white text-[#064E35] hover:bg-[#DCFCE7]/60 cursor-pointer'
                        : 'border-[#DCE8DF] bg-[#F8FAFC] text-[#94A3B8] cursor-not-allowed'
                    }`}
                  >
                    {canSwitchStation ? 'Switch to Station' : 'Restricted'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenDisplayForStation(station.id)}
                    className="flex-1 rounded-xl bg-[#064E35] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#087443] cursor-pointer"
                  >
                    View Tickets
                  </button>
                )}

                {stats.delayedCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-2 text-[11px] font-bold text-red-700">
                    <AlertTriangle size={12} />
                    Attention
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
