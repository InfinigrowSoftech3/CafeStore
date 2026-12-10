import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-hot-toast';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { getAccessToken, hasUserPermission, effectiveRole, subscribeToLiveStream, subscribeOrderSocket } from '@cafe/shared';
import { useTenant } from '../context/TenantContext';
import api from '../services/api';
import { env } from '../config/env';
import KDSSidebar from '../components/kds/KDSSidebar';
import KDSHeader from '../components/kds/KDSHeader';
import KDSStatistics from '../components/kds/KDSStatistics';
import StationFilters from '../components/kds/StationFilters';
import OrderQueueTabs from '../components/kds/OrderQueueTabs';
import OrderTicketCard from '../components/kds/OrderTicketCard';
import KDSEmptyState from '../components/kds/KDSEmptyState';
import KDSLoadingState from '../components/kds/KDSLoadingState';
import OrderDetailsModal from '../components/kds/OrderDetailsModal';
import OrderHistoryView from '../components/kds/OrderHistoryView';
import KitchenStationsView from '../components/kds/KitchenStationsView';
import MenuAvailabilityView from '../components/kds/MenuAvailabilityView';
import NotificationsView from '../components/kds/NotificationsView';
import KdsSettingsView from '../components/kds/KdsSettingsView';
import {
  formatOrderCode,
  KDS_STATIONS,
  loadKdsSettings,
  playKdsSound,
  resolveItemStation,
  saveKdsSettings,
} from '../utils/kdsConstants';

const STATUS_LABEL = {
  pending: 'New Order',
  confirmed: 'Accepted',
  preparing: 'Preparing',
  ready: 'Ready',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export default function KitchenDisplayPage({ user, onLogout }) {
  const tenant = useTenant();
  const [activeView, setActiveView] = useState('kitchen-display');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Live Data State
  const [orders, setOrders] = useState([]);
  const [menuProducts, setMenuProducts] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [menuLoading, setMenuLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [sseConnected, setSseConnected] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Operational Controls & Preferences
  const [settings, setSettings] = useState(() => loadKdsSettings());
  const [assignedStation, setAssignedStation] = useState(() => {
    const saved = localStorage.getItem('kds_assigned_station');
    return saved && KDS_STATIONS.some((s) => s.id === saved) ? saved : 'ALL';
  });
  const [selectedStation, setSelectedStation] = useState(() => {
    const saved = localStorage.getItem('kds_assigned_station');
    return saved && KDS_STATIONS.some((s) => s.id === saved) ? saved : 'ALL';
  });
  const [viewFilter, setViewFilter] = useState('all-active'); // 'all-active' | 'new' | 'preparing' | 'ready' | 'delayed'
  const [ticketSearch, setTicketSearch] = useState('');
  const [checkedItems, setCheckedItems] = useState({});
  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const [updatingItemKey, setUpdatingItemKey] = useState(null);
  const [updatingProductId, setUpdatingProductId] = useState(null);
  const [selectedOrderModalId, setSelectedOrderModalId] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );
  const [now, setNow] = useState(() => Date.now());
  const [clock, setClock] = useState(() => new Date());
  const [notifications, setNotifications] = useState([]);

  const unsubMenuRef = useRef(null);
  const socketCtrlRef = useRef(null);
  const seenOrderAlertsRef = useRef(new Set());
  const delayedNotifiedIdsRef = useRef(new Set());
  const audioEnabledRef = useRef(settings.audioEnabled);
  audioEnabledRef.current = settings.audioEnabled;

  // Role & Permission checks
  const role = effectiveRole(user);
  const isManagerOrOwner = ['owner', 'admin', 'manager'].includes(role);
  const canSwitchStation = isManagerOrOwner || role === 'kitchen' || hasUserPermission(user, 'kds.access');
  const canAcceptOrder = isManagerOrOwner || role === 'kitchen' || hasUserPermission(user, 'kds.accept_order');
  const canUpdateStatus = isManagerOrOwner || role === 'kitchen' || hasUserPermission(user, 'kds.update_status');

  // Active branch resolution
  const activeBranchId = useMemo(() => {
    const stored =
      user?.branchId ||
      localStorage.getItem('kds:activeBranchId') ||
      localStorage.getItem('pos:activeBranchId') ||
      localStorage.getItem('admin:activeBranchId');
    if (stored && stored !== 'all') return String(stored);
    if (!branches.length) return null;
    const main = branches.find((b) => b.isMain) || branches[0];
    return main?._id ? String(main._id) : null;
  }, [branches, user?.branchId]);

  const assignedBranchName = useMemo(() => {
    if (!branches.length) return 'Main Branch';
    const matched =
      (activeBranchId && branches.find((b) => String(b._id) === String(activeBranchId))) ||
      branches.find((b) => b.isMain) ||
      branches[0];
    return matched?.name || 'Main Branch';
  }, [branches, activeBranchId]);

  // Product -> Station map for accurate multi-station order routing
  const menuStationMap = useMemo(() => {
    const map = {};
    for (const p of menuProducts) {
      if (p?._id && p?.kitchenStation) {
        map[String(p._id)] = String(p.kitchenStation).toUpperCase();
      }
    }
    return map;
  }, [menuProducts]);

  // Clock & timers
  useEffect(() => {
    const timer = setInterval(() => {
      const d = new Date();
      setClock(d);
      setNow(d.getTime());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Online / Offline listener
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Fullscreen sync
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const updateSettings = useCallback((patch) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveKdsSettings(next);
      return next;
    });
  }, []);

  const toggleAudio = useCallback(() => {
    setSettings((prev) => {
      const nextAudio = !prev.audioEnabled;
      const next = { ...prev, audioEnabled: nextAudio };
      saveKdsSettings(next);
      if (nextAudio) playKdsSound('new-order');
      return next;
    });
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement
        .requestFullscreen?.()
        .then(() => setIsFullscreen(true))
        .catch(() => {});
    } else {
      document
        .exitFullscreen?.()
        .then(() => setIsFullscreen(false))
        .catch(() => {});
    }
  }, []);

  const handleSelectAssignedStation = useCallback((stationId) => {
    setAssignedStation(stationId);
    setSelectedStation(stationId);
    socketCtrlRef.current?.setStation(stationId);
    try {
      localStorage.setItem('kds_assigned_station', stationId);
    } catch {
      // ignore
    }
    toast.success(`Station switched to ${KDS_STATIONS.find((s) => s.id === stationId)?.label || stationId}`);
  }, []);

  const pushNotification = useCallback((entry) => {
    setNotifications((prev) => {
      if (prev.some((n) => n.id === entry.id)) return prev;
      return [{ ...entry, read: false }, ...prev].slice(0, 80);
    });
  }, []);

  const isKdsEligibleOrder = useCallback((order) => {
    if (!order) return false;
    if (order.paymentMethod === 'razorpay' && !['paid', 'refunded'].includes(order.paymentStatus)) {
      return false;
    }
    return true;
  }, []);

  const mergeOrder = useCallback((incoming) => {
    if (!incoming?._id) return;
    if (!isKdsEligibleOrder(incoming)) {
      setOrders((current) => current.filter((o) => String(o._id) !== String(incoming._id)));
      return;
    }
    setOrders((current) => {
      const idx = current.findIndex((o) => String(o._id) === String(incoming._id));
      if (idx === -1) {
        return [incoming, ...current];
      }
      const prevOrder = current[idx];
      const prevTs = prevOrder.updatedAt ? new Date(prevOrder.updatedAt).getTime() : 0;
      const nextTs = incoming.updatedAt ? new Date(incoming.updatedAt).getTime() : 0;
      if (prevTs && nextTs && nextTs < prevTs) {
        return current;
      }
      const nextList = [...current];
      nextList[idx] = { ...prevOrder, ...incoming };
      return nextList;
    });
  }, [isKdsEligibleOrder]);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const params = new URLSearchParams({ limit: '100' });
      if (activeBranchId) params.set('branchId', activeBranchId);
      const { data } = await api.get(`/orders?${params.toString()}`);
      const fetched = Array.isArray(data?.orders) ? data.orders : [];
      // Deduplicate by _id and exclude unpaid online orders as defense-in-depth
      const seen = new Set();
      const deduped = [];
      for (const ord of fetched) {
        if (!isKdsEligibleOrder(ord)) continue;
        const oid = String(ord._id);
        if (!seen.has(oid)) {
          seen.add(oid);
          seenOrderAlertsRef.current.add(oid);
          deduped.push(ord);
        }
      }
      setOrders(deduped);
    } catch (err) {
      setLoadError(err?.response?.data?.error || err?.message || 'Unable to sync live kitchen orders.');
    } finally {
      setLoading(false);
    }
  }, [activeBranchId, isKdsEligibleOrder]);

  const fetchMenuProducts = useCallback(async () => {
    setMenuLoading(true);
    try {
      const { data } = await api.get('/menu?limit=100');
      setMenuProducts(Array.isArray(data?.products) ? data.products : []);
    } catch {
      // Menu station mapping is enhanced when available
    } finally {
      setMenuLoading(false);
    }
  }, []);

  const fetchBranches = useCallback(async () => {
    try {
      const { data } = await api.get('/branches');
      if (Array.isArray(data?.branches)) {
        setBranches(data.branches);
      }
    } catch {
      // fallback to Main Branch
    }
  }, []);

  const resyncAll = useCallback(() => {
    fetchOrders();
    fetchMenuProducts();
    fetchBranches();
  }, [fetchOrders, fetchMenuProducts, fetchBranches]);

  useEffect(() => {
    resyncAll();
  }, [resyncAll]);

  // Seed special-instruction alerts & track delayed orders dynamically
  useEffect(() => {
    for (const order of orders) {
      const isActive = ['pending', 'confirmed', 'preparing'].includes(order.orderStatus);
      if (!isActive) continue;

      const mins = (now - new Date(order.createdAt).getTime()) / 60000;
      if (mins >= settings.delayedMinutes && !delayedNotifiedIdsRef.current.has(String(order._id))) {
        delayedNotifiedIdsRef.current.add(String(order._id));
        if (audioEnabledRef.current) playKdsSound('delayed');
        pushNotification({
          id: `delayed-${order._id}`,
          type: 'delayed',
          orderId: order._id,
          createdAt: new Date().toISOString(),
          title: `Delayed Order ${formatOrderCode(order)}`,
          message: `${order.tableNumber > 0 ? `Table ${order.tableNumber}` : 'Takeaway'} has been open for ${Math.floor(mins)} mins.`,
        });
      }

      const itemNotes = (order.items || [])
        .filter((i) => i.specialInstructions?.trim())
        .map((i) => `${i.name}: "${i.specialInstructions}"`);
      if (order.notes?.trim() || itemNotes.length > 0) {
        pushNotification({
          id: `note-${order._id}`,
          type: 'instructions',
          orderId: order._id,
          createdAt: order.createdAt || new Date().toISOString(),
          title: `Special Prep Note — ${formatOrderCode(order)}`,
          message: [order.notes, ...itemNotes].filter(Boolean).join(' · '),
        });
      }
    }
  }, [orders, now, settings.delayedMinutes, pushNotification]);

  // Live Socket.IO Subscriptions (Orders: order:new & order:updated) + Menu Availability SSE
  useEffect(() => {
    socketCtrlRef.current = subscribeOrderSocket({
      baseUrl: env.apiUrl,
      getAccessToken,
      branchId: activeBranchId,
      terminal: 'kds',
      station: assignedStation,
      onConnect: () => {
        setSseConnected(true);
        setLoadError('');
      },
      onReady: () => {
        setSseConnected(true);
        setLoadError('');
        // Always recover any missed orders after initial connect or offline reconnect
        fetchOrders();
      },
      onDisconnect: () => {
        setSseConnected(false);
      },
      onError: () => {
        setSseConnected(false);
      },
      onOrderNew: (incoming) => {
        if (!incoming?._id || !isKdsEligibleOrder(incoming)) return;
        const oid = String(incoming._id);
        const alreadySeen = seenOrderAlertsRef.current.has(oid);
        seenOrderAlertsRef.current.add(oid);
        mergeOrder(incoming);

        if (!alreadySeen) {
          if (audioEnabledRef.current) playKdsSound('new-order');
          const loc = incoming.tableNumber > 0 ? `Table ${incoming.tableNumber}` : 'Takeaway / Counter';
          toast.success(`New Ticket ${formatOrderCode(incoming)} (${loc})`);
          pushNotification({
            id: `new-${oid}`,
            type: 'new',
            orderId: incoming._id,
            createdAt: incoming.createdAt || new Date().toISOString(),
            title: `Incoming Order ${formatOrderCode(incoming)}`,
            message: `${loc} · ${incoming.items?.length || 0} item(s)`,
          });
        }
      },
      onOrderUpdated: (incoming) => {
        if (!incoming?._id) return;
        mergeOrder(incoming);
        if (audioEnabledRef.current) {
          if (incoming.orderStatus === 'ready') playKdsSound('ready');
          else if (incoming.orderStatus === 'confirmed') playKdsSound('confirm');
        }
        if (incoming.orderStatus === 'cancelled') {
          pushNotification({
            id: `cancelled-${incoming._id}`,
            type: 'cancelled',
            orderId: incoming._id,
            createdAt: new Date().toISOString(),
            title: `Order Cancelled ${formatOrderCode(incoming)}`,
            message: 'Preparation stopped — ticket marked cancelled from POS/Admin.',
          });
          toast.error(`Order ${formatOrderCode(incoming)} was cancelled`);
        }
      },
    });

    unsubMenuRef.current = subscribeToLiveStream('/menu/events', {
      getAccessToken,
      baseUrl: env.apiUrl,
      onEvent: (type, payload) => {
        if (type === 'availability' && payload?.productId) {
          setMenuProducts((prev) =>
            prev.map((p) =>
              String(p._id) === String(payload.productId)
                ? {
                    ...p,
                    available: typeof payload.available === 'boolean' ? payload.available : p.available,
                    availableFrom: payload.availableFrom !== undefined ? payload.availableFrom : p.availableFrom,
                    availableUntil: payload.availableUntil !== undefined ? payload.availableUntil : p.availableUntil,
                  }
                : p
            )
          );
        }
      },
      onError: () => {},
    });

    const handleNetworkRecovery = () => {
      resyncAll();
    };
    window.addEventListener('online', handleNetworkRecovery);

    return () => {
      window.removeEventListener('online', handleNetworkRecovery);
      socketCtrlRef.current?.close();
      socketCtrlRef.current = null;
      if (typeof unsubMenuRef.current === 'function') unsubMenuRef.current();
    };
  }, [activeBranchId, assignedStation, fetchOrders, mergeOrder, pushNotification, resyncAll]);

  const updateOrderStatus = useCallback(
    async (orderId, newStatus) => {
      setUpdatingOrderId(orderId);
      try {
        const { data } = await api.put(`/orders/${orderId}/status`, { orderStatus: newStatus });
        mergeOrder(data.order);
        if (audioEnabledRef.current) {
          if (newStatus === 'ready') playKdsSound('ready');
          else if (newStatus === 'completed') playKdsSound('complete');
        }
        toast.success(`Order ${formatOrderCode(data.order)} → ${STATUS_LABEL[newStatus] || newStatus}`);
      } catch (err) {
        toast.error(err?.response?.data?.error || err?.message || 'Failed to update order status.');
      } finally {
        setUpdatingOrderId(null);
      }
    },
    [mergeOrder]
  );

  const updateItemStatus = useCallback(
    async (orderId, itemIdOrIdx, nextItemStatus) => {
      const key = `${orderId}:${itemIdOrIdx}`;
      setUpdatingItemKey(key);
      try {
        const { data } = await api.patch(`/orders/${orderId}/items/${itemIdOrIdx}/status`, {
          status: nextItemStatus,
        });
        if (data?.order) {
          mergeOrder(data.order);
          if (audioEnabledRef.current && nextItemStatus === 'ready') {
            playKdsSound('ready');
          }
        }
      } catch (err) {
        toast.error(err?.response?.data?.error || err?.message || 'Failed to update item status.');
      } finally {
        setUpdatingItemKey(null);
      }
    },
    [mergeOrder]
  );

  const toggleProductAvailability = useCallback(async (product, payload) => {
    setUpdatingProductId(product._id);
    try {
      const { data } = await api.patch(`/menu/${product._id}/availability`, payload);
      if (data?.product) {
        setMenuProducts((prev) =>
          prev.map((p) => (String(p._id) === String(data.product._id) ? data.product : p))
        );
      }
      toast.success(`Updated availability for ${product.name}`);
    } catch (err) {
      toast.error(err?.response?.data?.error || err?.message || 'Unable to update item availability.');
    } finally {
      setUpdatingProductId(null);
    }
  }, []);

  const toggleItemCheck = useCallback((orderId, itemIndex) => {
    const key = `${orderId}_${itemIndex}`;
    setCheckedItems((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  // Summary Counts
  const counts = useMemo(() => {
    const activeOrders = orders.filter((o) =>
      ['pending', 'confirmed', 'preparing'].includes(o.orderStatus)
    );
    const newOrders = activeOrders.filter((o) => ['pending', 'confirmed'].includes(o.orderStatus)).length;
    const preparing = activeOrders.filter((o) => o.orderStatus === 'preparing').length;
    const ready = orders.filter((o) => o.orderStatus === 'ready').length;
    const delayed = activeOrders.filter(
      (o) => (now - new Date(o.createdAt).getTime()) / 60000 >= settings.delayedMinutes
    ).length;

    return {
      totalActive: activeOrders.length,
      newOrders,
      preparing,
      ready,
      delayed,
    };
  }, [orders, now, settings.delayedMinutes]);

  // Queue Tab Filtering (before station filter)
  const queueOrders = useMemo(() => {
    const q = ticketSearch.trim().toLowerCase();
    return orders.filter((order) => {
      if (!isKdsEligibleOrder(order)) return false;
      if (viewFilter === 'all-active' && !['pending', 'confirmed', 'preparing'].includes(order.orderStatus)) {
        return false;
      }
      if (viewFilter === 'new' && !['pending', 'confirmed'].includes(order.orderStatus)) {
        return false;
      }
      if (viewFilter === 'preparing' && order.orderStatus !== 'preparing') {
        return false;
      }
      if (viewFilter === 'ready' && order.orderStatus !== 'ready') {
        return false;
      }
      if (viewFilter === 'delayed') {
        const isActive = ['pending', 'confirmed', 'preparing'].includes(order.orderStatus);
        const mins = (now - new Date(order.createdAt).getTime()) / 60000;
        if (!isActive || mins < settings.delayedMinutes) return false;
      }

      if (q) {
        const code = formatOrderCode(order).toLowerCase();
        const tbl = order.tableNumber > 0 ? `table ${order.tableNumber}` : '';
        const guest = String(order.customer?.name || '').toLowerCase();
        return code.includes(q) || tbl.includes(q) || guest.includes(q);
      }

      return true;
    });
  }, [orders, viewFilter, ticketSearch, now, settings.delayedMinutes]);

  const stationCounts = useMemo(() => {
    const byStation = { ALL: queueOrders.length };
    for (const st of KDS_STATIONS) {
      if (st.id === 'ALL') continue;
      byStation[st.id] = queueOrders.filter((order) =>
        order.items?.some((item) => resolveItemStation(item, menuStationMap) === st.id)
      ).length;
    }
    return byStation;
  }, [queueOrders, menuStationMap]);

  const filteredTickets = useMemo(() => {
    return queueOrders
      .filter((order) => {
        if (selectedStation === 'ALL') return true;
        return order.items?.some((item) => resolveItemStation(item, menuStationMap) === selectedStation);
      })
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  }, [queueOrders, selectedStation, menuStationMap]);

  const unreadAlertsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const selectedModalOrder = useMemo(
    () =>
      selectedOrderModalId
        ? orders.find((o) => String(o._id) === String(selectedOrderModalId)) || null
        : null,
    [orders, selectedOrderModalId]
  );

  return (
    <div className="flex h-full w-full overflow-hidden bg-[#F4F8F5] text-[#102A20]">
      <KDSSidebar
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        activeView={activeView}
        onSelectView={setActiveView}
        tenant={tenant}
        tenantName={tenant?.name}
        tenantLogoUrl={tenant?.logoUrl}
        branchName={assignedBranchName}
        assignedStation={assignedStation}
        user={user}
        onLogout={onLogout}
        isOnline={isOnline}
        sseConnected={sseConnected}
        activeOrderCount={counts.totalActive}
        unreadAlertsCount={unreadAlertsCount}
        clock={clock}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <KDSHeader
          activeView={activeView}
          onSelectView={setActiveView}
          branchName={assignedBranchName}
          assignedStation={assignedStation}
          audioEnabled={settings.audioEnabled}
          onToggleAudio={toggleAudio}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          loading={loading}
          onRefresh={resyncAll}
          onOpenMobileMenu={() => setMobileSidebarOpen(true)}
          user={user}
          onLogout={onLogout}
          isOnline={isOnline}
          sseConnected={sseConnected}
          unreadAlertsCount={unreadAlertsCount}
        />

        <main className="flex-1 min-h-0 overflow-x-hidden overflow-y-auto p-4 sm:p-6 lg:p-8 kds-scrollbar">
          <div className="mx-auto w-full max-w-[1600px] space-y-6">
            {/* Network / API Error Notice */}
            {(loadError || !isOnline) && (
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900"
              >
                <div className="flex items-center gap-2">
                  <AlertCircle size={16} className="shrink-0 text-[#F59E0B]" />
                  <span>
                    {!isOnline
                      ? 'Offline mode active — displaying cached kitchen tickets until network resumes.'
                      : loadError}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={resyncAll}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1 text-xs font-bold text-amber-900 transition hover:bg-amber-100 cursor-pointer"
                >
                  <RefreshCw size={12} />
                  Retry
                </button>
              </div>
            )}

            {/* 1. Kitchen Display View */}
            {activeView === 'kitchen-display' && (
              <>
                <KDSStatistics
                  counts={counts}
                  delayedMinutes={settings.delayedMinutes}
                  compact={settings.compactCards}
                />

                <div className="space-y-3">
                  <OrderQueueTabs
                    viewFilter={viewFilter}
                    onChangeView={setViewFilter}
                    counts={counts}
                    searchQuery={ticketSearch}
                    onChangeSearch={setTicketSearch}
                  />

                  <StationFilters
                    selectedStation={selectedStation}
                    onSelectStation={setSelectedStation}
                    stationCounts={stationCounts}
                    canSwitchStation={canSwitchStation}
                  />
                </div>

                <section aria-label="Live kitchen tickets grid">
                  {loading && orders.length === 0 ? (
                    <KDSLoadingState />
                  ) : (
                    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                      {filteredTickets.length === 0 ? (
                        <KDSEmptyState
                          viewFilter={viewFilter}
                          selectedStation={selectedStation}
                          onResetStation={() => setSelectedStation('ALL')}
                          onResetView={() => setViewFilter('all-active')}
                        />
                      ) : (
                        filteredTickets.map((order) => (
                          <OrderTicketCard
                            key={order._id}
                            order={order}
                            now={now}
                            selectedStation={selectedStation}
                            menuStationMap={menuStationMap}
                            checkedItems={checkedItems}
                            updatingItemKey={updatingItemKey}
                            onToggleItem={toggleItemCheck}
                            onUpdateItemStatus={updateItemStatus}
                            isUpdating={String(updatingOrderId) === String(order._id)}
                            onUpdateStatus={updateOrderStatus}
                            onViewDetails={(ord) => setSelectedOrderModalId(ord._id)}
                            warningMinutes={settings.warningMinutes}
                            delayedMinutes={settings.delayedMinutes}
                            compact={settings.compactCards}
                            showCompletedItems={settings.showCompletedItems}
                            canAcceptOrder={canAcceptOrder}
                            canUpdateStatus={canUpdateStatus}
                          />
                        ))
                      )}
                    </div>
                  )}
                </section>
              </>
            )}

            {/* 2. Order History View */}
            {activeView === 'order-history' && (
              <OrderHistoryView
                orders={orders}
                menuStationMap={menuStationMap}
                onViewDetails={(ord) => setSelectedOrderModalId(ord._id)}
              />
            )}

            {/* 3. Kitchen Stations View */}
            {activeView === 'kitchen-stations' && (
              <KitchenStationsView
                orders={orders}
                menuStationMap={menuStationMap}
                assignedStation={assignedStation}
                onSelectStation={handleSelectAssignedStation}
                onOpenDisplayForStation={(stationId) => {
                  setSelectedStation(stationId);
                  setActiveView('kitchen-display');
                }}
                canSwitchStation={canSwitchStation}
                now={now}
                delayedMinutes={settings.delayedMinutes}
              />
            )}

            {/* 4. Menu Availability View */}
            {activeView === 'menu-availability' && (
              <MenuAvailabilityView
                products={menuProducts}
                loading={menuLoading}
                onRefreshMenu={fetchMenuProducts}
                onToggleAvailability={toggleProductAvailability}
                updatingProductId={updatingProductId}
                initialStation={assignedStation}
              />
            )}

            {/* 5. Notifications View */}
            {activeView === 'notifications' && (
              <NotificationsView
                notifications={notifications}
                orders={orders}
                onMarkAllRead={() =>
                  setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
                }
                onMarkRead={(id) =>
                  setNotifications((prev) =>
                    prev.map((n) => (n.id === id ? { ...n, read: true } : n))
                  )
                }
                onInspectOrder={(ord) => setSelectedOrderModalId(ord._id)}
              />
            )}

            {/* 6. KDS Settings View */}
            {activeView === 'kds-settings' && (
              <KdsSettingsView
                settings={settings}
                onUpdateSettings={updateSettings}
                isFullscreen={isFullscreen}
                onToggleFullscreen={toggleFullscreen}
                user={user}
                branchName={assignedBranchName}
                assignedStation={assignedStation}
                isOnline={isOnline}
                sseConnected={sseConnected}
                onResync={resyncAll}
                loading={loading}
              />
            )}
          </div>
        </main>
      </div>

      {/* Shared Order Details Modal */}
      {selectedModalOrder && (
        <OrderDetailsModal
          order={selectedModalOrder}
          now={now}
          menuStationMap={menuStationMap}
          checkedItems={checkedItems}
          updatingItemKey={updatingItemKey}
          onToggleItem={toggleItemCheck}
          onUpdateItemStatus={updateItemStatus}
          isUpdating={String(updatingOrderId) === String(selectedModalOrder._id)}
          onUpdateStatus={updateOrderStatus}
          onClose={() => setSelectedOrderModalId(null)}
          canAcceptOrder={canAcceptOrder}
          canUpdateStatus={canUpdateStatus}
        />
      )}
    </div>
  );
}
