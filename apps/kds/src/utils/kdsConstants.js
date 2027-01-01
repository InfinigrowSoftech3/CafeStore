export const KDS_STATIONS = [
  {
    id: 'ALL',
    label: 'All Stations',
    shortLabel: 'All Stations',
    subtitle: 'Unified Kitchen Feed',
    description: 'Monitor incoming tickets across every preparation station.',
  },
  {
    id: 'BAR',
    label: 'Coffee Station',
    shortLabel: 'Coffee',
    subtitle: 'Espresso, Cold Brews & Beverages',
    description: 'Espresso bar, manual brews, iced beverages, and signature drinks.',
  },
  {
    id: 'KITCHEN',
    label: 'Food Station',
    shortLabel: 'Food',
    subtitle: 'Hot Kitchen & Savoury Prep',
    description: 'Sandwiches, bowls, mains, sides, and cooked-to-order savoury dishes.',
  },
  {
    id: 'DESSERT',
    label: 'Dessert Station',
    shortLabel: 'Dessert',
    subtitle: 'Plated Sweets & Gelato',
    description: 'Cakes, plated desserts, parfaits, and chilled sweet finishes.',
  },
  {
    id: 'BAKERY',
    label: 'Bakery Station',
    shortLabel: 'Bakery',
    subtitle: 'Ovens, Croissants & Pastry',
    description: 'Warm croissants, artisan loaves, muffins, and freshly baked goods.',
  },
];

export const STATION_META = KDS_STATIONS.reduce((acc, station) => {
  acc[station.id] = station;
  return acc;
}, {});

export const ORDER_TYPE_META = {
  dine_in: { label: 'Dine-In', badgeClass: 'bg-[var(--color-primary-soft,#ECFDF5)] text-[var(--color-primary,#047857)] border-[var(--color-primary-border,#A7F3D0)]' },
  takeaway: { label: 'Takeaway', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  delivery: { label: 'Delivery', badgeClass: 'bg-sky-50 text-sky-800 border-sky-200' },
  counter: { label: 'Counter', badgeClass: 'bg-[var(--color-primary-soft,#DCFCE7)] text-[var(--color-primary,#065F46)] border-[var(--color-primary-border,#A7F3D0)]' },
};

export const ORDER_STATUS_META = {
  pending: { label: 'New Order', badgeClass: 'bg-amber-100 text-amber-900 border-amber-200' },
  confirmed: { label: 'Accepted', badgeClass: 'bg-sky-100 text-sky-900 border-sky-200' },
  preparing: { label: 'Preparing', badgeClass: 'bg-[var(--color-primary-soft,#ECFDF5)] text-[var(--color-primary,#047857)] border-[var(--color-primary-border,#A7F3D0)]' },
  ready: { label: 'Ready', badgeClass: 'bg-[#DCFCE7] text-[#166534] border-[#86EFAC]' },
  completed: { label: 'Completed', badgeClass: 'bg-[#F1F5F9] text-[#64748B] border-[#E5E7EB]' },
  cancelled: { label: 'Cancelled', badgeClass: 'bg-red-50 text-[#DC2626] border-red-200' },
};

export const DEFAULT_KDS_SETTINGS = {
  audioEnabled: true,
  compactCards: false,
  autoStationFilter: false,
  showCompletedItems: true,
  warningMinutes: 10,
  delayedMinutes: 20,
  autoRefreshSeconds: 0,
};

export const loadKdsSettings = () => {
  try {
    const raw = localStorage.getItem('kds_settings_v2');
    const parsed = raw ? JSON.parse(raw) : {};
    const legacyAudio = localStorage.getItem('kds_audio_enabled');
    return {
      ...DEFAULT_KDS_SETTINGS,
      ...parsed,
      audioEnabled:
        typeof parsed.audioEnabled === 'boolean'
          ? parsed.audioEnabled
          : legacyAudio !== 'false',
    };
  } catch {
    return { ...DEFAULT_KDS_SETTINGS };
  }
};

export const saveKdsSettings = (settings) => {
  try {
    localStorage.setItem('kds_settings_v2', JSON.stringify(settings));
    localStorage.setItem('kds_audio_enabled', String(Boolean(settings.audioEnabled)));
  } catch {
    // Ignore storage quota errors
  }
};

export const getStationLabel = (stationId) => {
  return STATION_META[stationId]?.label || STATION_META.ALL.label;
};

export const resolveItemStation = (item, menuStationMap = {}) => {
  const direct = String(item?.kitchenStation || item?.station || '').trim().toUpperCase();
  if (direct && STATION_META[direct]) return direct;
  const productId = item?.product ? String(item.product._id || item.product) : '';
  const mapped = productId ? String(menuStationMap[productId] || '').toUpperCase() : '';
  if (mapped && STATION_META[mapped]) return mapped;
  return 'KITCHEN';
};

export const formatOrderCode = (order) => {
  if (order?.orderNumber) return `#${order.orderNumber}`;
  const raw = String(order?._id || '').slice(-4).toUpperCase();
  return raw ? `#${raw}` : '#----';
};

export const formatElapsedTimer = (createdAt, nowMs) => {
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(createdAt).getTime()) / 1000));
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return {
    mins,
    secs,
    formatted: `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
  };
};

export const formatOrderTime = (dateValue) => {
  if (!dateValue) return '--:--';
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '--:--';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

export const playKdsSound = (type = 'new-order') => {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'new-order') {
      osc.frequency.setValueAtTime(660, ctx.currentTime);
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.4);
    } else if (type === 'delayed') {
      osc.frequency.setValueAtTime(420, ctx.currentTime);
      osc.frequency.setValueAtTime(520, ctx.currentTime + 0.14);
      gain.gain.setValueAtTime(0.16, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.45);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.45);
    } else if (type === 'ready') {
      osc.frequency.setValueAtTime(523, ctx.currentTime);
      osc.frequency.setValueAtTime(659, ctx.currentTime + 0.1);
      osc.frequency.setValueAtTime(784, ctx.currentTime + 0.2);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.45);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.45);
    } else {
      osc.frequency.setValueAtTime(580, ctx.currentTime);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.22);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.22);
    }
  } catch {
    // Audio playback is best-effort
  }
};
