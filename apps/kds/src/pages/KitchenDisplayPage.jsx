import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { getAccessToken, subscribeToLiveStream } from '@cafe/shared';
import api from '../services/api';
import { env } from '../config/env';
import { useTenant } from '../context/TenantContext';
import { getSampleOrders } from '../data/sampleOrders';
import KDSHeader from '../components/kds/KDSHeader';
import KDSStatistics from '../components/kds/KDSStatistics';
import StationFilters from '../components/kds/StationFilters';
import OrderQueueTabs from '../components/kds/OrderQueueTabs';
import OrderTicketCard from '../components/kds/OrderTicketCard';
import KDSLoadingState from '../components/kds/KDSLoadingState';
import KDSEmptyState from '../components/kds/KDSEmptyState';

const STATIONS = ['ALL', 'KITCHEN', 'BAR', 'BAKERY', 'DESSERT'];

const STATUS_LABEL = {
  pending: 'Received',
  confirmed: 'Queued',
  preparing: 'Cooking',
  ready: 'Ready',
  completed: 'Served',
  cancelled: 'Cancelled',
};

const formatOrderCode = (order) => {
  const raw = order?.orderNumber || (order?._id ? String(order._id).slice(-4) : '');
  if (!raw) return '';
  return String(raw).toUpperCase().startsWith('CAF') ? `#${raw}` : `#CAF${raw}`;
};

// Web Audio API chimes for kitchen audio cues
const playSound = (type) => {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    if (ctx.state === 'suspended') ctx.resume();

    const sounds = {
      'new-order': { freq: 880, duration: 0.45, gain: 0.16 },
      confirm: { freq: 660, duration: 0.3, gain: 0.12 },
      ready: { freq: 784, duration: 0.4, gain: 0.14 },
      complete: { freq: 1046, duration: 0.5, gain: 0.18 },
      delayed: { freq: 440, duration: 0.6, gain: 0.22 },
    };

    const sound = sounds[type] || sounds['new-order'];
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.frequency.value = sound.freq;
    gain.gain.setValueAtTime(sound.gain, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + sound.duration);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + sound.duration);
  } catch {
    // Audio is best-effort
  }
};

export default function KitchenDisplayPage({
  onOpenMobileMenu,
  user,
  onLogout,
  posUrl,
  adminUrl,
  isManagerOrOwner,
  isOnline = true,
}) {
  const tenant = useTenant();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [audioEnabled, setAudioEnabled] = useState(() => {
    return localStorage.getItem('kds_audio_enabled') !== 'false';
  });
  const [isFullscreen, setIsFullscreen] = useState(
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );
  const [selectedStation, setSelectedStation] = useState('ALL');
  const [viewFilter, setViewFilter] = useState('active'); // 'active' | 'ready' | 'history'
  const [checkedItems, setCheckedItems] = useState({});
  const [now, setNow] = useState(Date.now());
  const [updatingOrderId, setUpdatingOrderId] = useState(null);

  const unsubRef = useRef(null);
  const audioEnabledRef = useRef(audioEnabled);
  audioEnabledRef.current = audioEnabled;

  // Update clock every second for precise real-time preparation timers
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  // Keep fullscreen state synced with Esc / browser exit
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleAudio = useCallback(() => {
    setAudioEnabled((prev) => {
      const next = !prev;
      localStorage.setItem('kds_audio_enabled', String(next));
      if (next) playSound('new-order');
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

  const mergeOrder = useCallback((incoming) => {
    if (!incoming?._id) return;
    setOrders((current) => {
      const exists = current.some(
        (order) => String(order._id) === String(incoming._id)
      );
      return exists
        ? current.map((order) =>
            String(order._id) === String(incoming._id)
              ? { ...order, ...incoming }
              : order
          )
        : [incoming, ...current];
    });
  }, []);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const params = new URLSearchParams();
      params.set('limit', '250');
      const { data } = await api.get(`/orders?${params.toString()}`);
      if (data?.orders && data.orders.length > 0) {
        setOrders(data.orders);
      } else {
        setOrders(getSampleOrders());
      }
    } catch (err) {
      setLoadError(err?.message || 'Unable to sync live kitchen orders.');
      setOrders((prev) => (prev.length > 0 ? prev : getSampleOrders()));
    } finally {
      setLoading(false);
    }
  }, []);

  // Add a test simulated kitchen ticket
  const addSimulatedOrder = useCallback(() => {
    const sampleItemsPool = [
      {
        name: 'Tiramisu Classico',
        description: 'Classic Italian dessert with coffee and mascarpone.',
        quantity: 1,
        kitchenStation: 'DESSERT',
        specialInstructions: 'Dust with cocoa powder',
      },
      {
        name: 'Artisan Flat White',
        description: 'Double ristretto with steamed silky oat milk.',
        quantity: 2,
        kitchenStation: 'BAR',
        variant: { name: 'Oat Milk' },
        specialInstructions: 'Extra hot',
      },
      {
        name: 'Avocado Sourdough Toast',
        description: 'Toasted artisan sourdough with Hass avocado and feta.',
        quantity: 1,
        kitchenStation: 'KITCHEN',
        specialInstructions: 'Poached egg soft runny yolk',
      },
      {
        name: 'Truffle Mushroom Croissant',
        description: 'Flaky butter croissant filled with wild mushrooms.',
        quantity: 1,
        kitchenStation: 'BAKERY',
        specialInstructions: 'Warm toasted crisp',
      },
      {
        name: 'Margherita Sourdough Pizza',
        description: 'San Marzano tomatoes, fresh mozzarella and sweet basil.',
        quantity: 1,
        kitchenStation: 'KITCHEN',
        specialInstructions: 'Extra basil',
      },
      {
        name: 'Kyoto Ceremonial Matcha',
        description: 'Japanese ceremonial grade matcha tonic.',
        quantity: 1,
        kitchenStation: 'BAR',
        specialInstructions: '',
      },
    ];

    const randomItems = [];
    const count = 1 + Math.floor(Math.random() * 2);
    for (let i = 0; i < count; i++) {
      randomItems.push(
        sampleItemsPool[Math.floor(Math.random() * sampleItemsPool.length)]
      );
    }

    const nextNum = Math.floor(1000 + Math.random() * 9000);
    const tableOptions = [1, 2, 3, 4, 5, 6, 7, 8, null];
    const pickedTable =
      tableOptions[Math.floor(Math.random() * tableOptions.length)];

    const newTicket = {
      _id: `ticket_live_${Date.now()}`,
      orderNumber: nextNum,
      orderType: pickedTable ? 'dine_in' : 'takeaway',
      tableNumber: pickedTable,
      orderStatus: 'confirmed',
      createdAt: new Date().toISOString(),
      customer: { name: 'Dhruvil Kyada', phone: '9876543210' },
      notes: '',
      items: randomItems,
    };

    mergeOrder(newTicket);
    if (audioEnabledRef.current) playSound('new-order');
    toast.success(
      `Ticket #CAF${nextNum} received (${pickedTable ? `Table ${pickedTable}` : 'Takeaway'})`
    );
  }, [mergeOrder]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  // Real-time Server-Sent Events (SSE) live subscription
  useEffect(() => {
    unsubRef.current = subscribeToLiveStream('/orders/events/admin', {
      getAccessToken,
      baseUrl: env.apiUrl,
      onEvent: (type, payload) => {
        if (type === 'connected') {
          setLoadError('');
          fetchOrders();
        } else if (
          (type === 'new-order' || type === 'order-update') &&
          payload?.order
        ) {
          const incoming = payload.order;
          const isNew = type === 'new-order';
          mergeOrder(incoming);

          if (audioEnabledRef.current) {
            if (isNew) playSound('new-order');
            else if (incoming.orderStatus === 'confirmed') playSound('confirm');
            else if (incoming.orderStatus === 'ready') playSound('ready');
            else if (incoming.orderStatus === 'completed') playSound('complete');
          }

          if (isNew) {
            toast.success(
              `New Ticket ${formatOrderCode(incoming)} (${
                incoming.tableNumber ? `Table ${incoming.tableNumber}` : 'Takeaway'
              })`
            );
          }
        }
      },
      onError: () => {},
    });

    return () => {
      if (typeof unsubRef.current === 'function') unsubRef.current();
    };
  }, [fetchOrders, mergeOrder]);

  // Order cooking lifecycle transitions
  const updateStatus = useCallback(async (orderId, newStatus) => {
    setUpdatingOrderId(orderId);
    try {
      const { data } = await api.put(`/orders/${orderId}/status`, {
        orderStatus: newStatus,
      });
      mergeOrder(data.order);
      if (audioEnabledRef.current) {
        if (newStatus === 'ready') playSound('ready');
        if (newStatus === 'completed') playSound('complete');
      }
      toast.success(
        `Order ${formatOrderCode(data.order)} moved to ${
          STATUS_LABEL[newStatus] || newStatus
        }`
      );
    } catch {
      // Optimistic fallback for simulated or offline tickets
      setOrders((current) =>
        current.map((order) =>
          String(order._id) === String(orderId)
            ? { ...order, orderStatus: newStatus }
            : order
        )
      );
      if (audioEnabledRef.current) {
        if (newStatus === 'ready') playSound('ready');
        if (newStatus === 'completed') playSound('complete');
      }
      toast.success(`Order moved to ${STATUS_LABEL[newStatus] || newStatus}`);
    } finally {
      setUpdatingOrderId(null);
    }
  }, [mergeOrder]);

  const toggleItemCheck = useCallback((orderId, itemIndex) => {
    const key = `${orderId}_${itemIndex}`;
    setCheckedItems((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  // Orders matching current queue tab (before station filtering)
  const queueOrders = useMemo(() => {
    return orders.filter((order) => {
      if (viewFilter === 'active') {
        return ['pending', 'confirmed', 'preparing'].includes(order.orderStatus);
      }
      if (viewFilter === 'ready') {
        return order.orderStatus === 'ready';
      }
      if (viewFilter === 'history') {
        return order.orderStatus === 'completed';
      }
      return true;
    });
  }, [orders, viewFilter]);

  // Station-specific order counts for the active queue view
  const stationCounts = useMemo(() => {
    const countsByStation = { ALL: queueOrders.length };
    for (const st of STATIONS) {
      if (st === 'ALL') continue;
      countsByStation[st] = queueOrders.filter((order) =>
        order.items?.some(
          (item) => (item.kitchenStation || item.station || 'KITCHEN') === st
        )
      ).length;
    }
    return countsByStation;
  }, [queueOrders]);

  // Filter orders according to queue tab and station
  const filteredOrders = useMemo(() => {
    return queueOrders
      .filter((order) => {
        if (selectedStation === 'ALL') return true;
        return order.items?.some(
          (item) =>
            (item.kitchenStation || item.station || 'KITCHEN') ===
            selectedStation
        );
      })
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  }, [queueOrders, selectedStation]);

  // Live summary indicators
  const counts = useMemo(() => {
    const active = orders.filter((o) =>
      ['pending', 'confirmed', 'preparing'].includes(o.orderStatus)
    ).length;
    const ready = orders.filter((o) => o.orderStatus === 'ready').length;
    const history = orders.filter((o) => o.orderStatus === 'completed').length;
    const delayed = orders.filter((o) => {
      if (!['pending', 'confirmed', 'preparing'].includes(o.orderStatus))
        return false;
      const mins = (now - new Date(o.createdAt).getTime()) / 60000;
      return mins > 20;
    }).length;
    return { active, ready, history, delayed };
  }, [orders, now]);

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#F4F8F5] text-[#102A20]">
      {/* 3. Header Section */}
      <KDSHeader
        tenantName={tenant?.name}
        tenantLogoUrl={tenant?.logoUrl}
        audioEnabled={audioEnabled}
        onToggleAudio={toggleAudio}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        loading={loading}
        onRefresh={fetchOrders}
        onNewTicket={addSimulatedOrder}
        onOpenMobileMenu={onOpenMobileMenu}
        user={user}
        onLogout={onLogout}
        posUrl={posUrl}
        adminUrl={adminUrl}
        isManagerOrOwner={isManagerOrOwner}
        accessToken={getAccessToken()}
      />

      {/* Scrollable Kitchen Workspace */}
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
                    ? 'Offline mode active — displaying cached kitchen tickets until connection resumes.'
                    : `${loadError} Displaying fallback kitchen queue.`}
                </span>
              </div>
              <button
                type="button"
                onClick={fetchOrders}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1 text-xs font-bold text-amber-900 transition hover:bg-amber-100 cursor-pointer"
              >
                <RefreshCw size={12} />
                Retry
              </button>
            </div>
          )}

          {/* 4. Page Heading and Statistics */}
          <KDSStatistics counts={counts} />

          {/* 5. Station Filters & 6. Order Queue Navigation */}
          <div className="flex flex-col gap-3.5 xl:flex-row xl:items-center xl:justify-between">
            <StationFilters
              stations={STATIONS}
              selectedStation={selectedStation}
              onSelectStation={setSelectedStation}
              stationCounts={stationCounts}
            />
            <OrderQueueTabs
              viewFilter={viewFilter}
              onChangeView={setViewFilter}
              counts={counts}
            />
          </div>

          {/* 7 & 8. Kitchen Ticket Cards Responsive Grid */}
          <section
            aria-label="Order tickets"
            className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 lg:gap-6 auto-rows-max"
          >
            {loading && orders.length === 0 ? (
              <KDSLoadingState />
            ) : filteredOrders.length === 0 ? (
              <KDSEmptyState
                viewFilter={viewFilter}
                selectedStation={selectedStation}
                onResetStation={() => setSelectedStation('ALL')}
              />
            ) : (
              filteredOrders.map((order) => (
                <OrderTicketCard
                  key={order._id}
                  order={order}
                  now={now}
                  checkedItems={checkedItems}
                  onToggleItem={toggleItemCheck}
                  onUpdateStatus={updateStatus}
                  isUpdating={updatingOrderId === order._id}
                />
              ))
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
