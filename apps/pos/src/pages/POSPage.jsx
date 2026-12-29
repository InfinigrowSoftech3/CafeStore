import React, { useState, useEffect, useMemo, useRef, useDeferredValue } from 'react';
import { AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';
import { formatMoney, getAccessToken, subscribeOrderSocket } from '@cafe/shared';
import { env } from '../config/env';
import {
  saveOfflineOrder,
  getPendingOfflineOrders,
  removeOfflineOrder,
  updateOfflineOrderStatus,
  cacheCatalog,
  getCachedCatalog,
} from '../utils/posOfflineStorage';

// Modular POS Components
import POSHeader from '../components/POSHeader';
import POSSidebar from '../components/POSSidebar';
import CheckoutPanel from '../components/CheckoutPanel';
import ServiceModeSelector from '../components/pos/ServiceModeSelector';
import StationFilters from '../components/pos/StationFilters';
import CategoryNavigation from '../components/pos/CategoryNavigation';
import ProductGrid from '../components/pos/ProductGrid';
import ProductModifierModal from '../components/ProductModifierModal';
import CashPaymentModal from '../components/CashPaymentModal';
import SplitPaymentModal from '../components/SplitPaymentModal';
import HeldOrdersModal from '../components/HeldOrdersModal';
import RecentOrdersModal from '../components/RecentOrdersModal';
import TablesFloorModal from '../components/TablesFloorModal';
import CustomersModal from '../components/CustomersModal';
import ShiftReportsModal from '../components/ShiftReportsModal';
import StationSettingsModal from '../components/StationSettingsModal';
import ScanQrModal from '../components/ScanQrModal';
import ReceiptModal from '../components/ReceiptModal';

import { SearchInput, Button, Modal } from '../components/ui';

const STATIONS = ['ALL', 'KITCHEN', 'BAR', 'BAKERY', 'DESSERT'];

// Synthesized audio feedback (No external asset dependency)
function playCashRegisterChime() {
  try {
    const soundEnabled = localStorage.getItem('pos:soundEnabled') !== 'false';
    if (!soundEnabled) return;
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(587.33, now);
    osc1.frequency.exponentialRampToValueAtTime(880, now + 0.15);

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(880, now);
    osc2.frequency.exponentialRampToValueAtTime(1174.66, now + 0.2);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.45);
    osc2.stop(now + 0.45);
  } catch {
    // Best-effort audio chime
  }
}

export default function POSPage({ onLogout, user: propUser }) {
  const { user: authUser, logout } = useAuth();
  const user = propUser || authUser;
  const tenant = useTenant();
  const currency = tenant?.currency || '₹';

  const searchInputRef = useRef(null);

  // Layout & Responsive States
  const [activeNav, setActiveNav] = useState('counter');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isMobileCartOpen, setIsMobileCartOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );

  // Catalog State
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedStation, setSelectedStation] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearch = useDeferredValue(searchQuery);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState(null);

  // Current Ticket / Cart State
  const [cart, setCart] = useState([]);
  const [orderType, setOrderType] = useState('counter');
  const [tableNumber, setTableNumber] = useState('');
  const [tables, setTables] = useState([]);
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerGstin, setCustomerGstin] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [manualDiscount, setManualDiscount] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState('cash');

  // Modals State
  const [activeProductForModifier, setActiveProductForModifier] = useState(null);
  const [showCashModal, setShowCashModal] = useState(false);
  const [showSplitModal, setShowSplitModal] = useState(false);
  const [showHeldModal, setShowHeldModal] = useState(false);
  const [showRecentOrdersModal, setShowRecentOrdersModal] = useState(false);
  const [showTablesModal, setShowTablesModal] = useState(false);
  const [showCustomersModal, setShowCustomersModal] = useState(false);
  const [showShiftReportsModal, setShowShiftReportsModal] = useState(false);
  const [showStationSettingsModal, setShowStationSettingsModal] = useState(false);
  const [showScanQrModal, setShowScanQrModal] = useState(false);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [lastReceipt, setLastReceipt] = useState(null);

  // Held Orders & Sync
  const [heldOrders, setHeldOrders] = useState([]);
  const [processingOrder, setProcessingOrder] = useState(false);
  const [checkoutError, setCheckoutError] = useState(null);
  const [activeCheckoutSyncId, setActiveCheckoutSyncId] = useState(null);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [liveRecentOrders, setLiveRecentOrders] = useState([]);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [syncingOffline, setSyncingOffline] = useState(false);

  const activeBranchId = useMemo(() => {
    const raw =
      localStorage.getItem('pos:activeBranchId') ||
      localStorage.getItem('admin:activeBranchId') ||
      user?.branchId;
    return raw && raw !== 'all' ? String(raw) : null;
  }, [user?.branchId]);

  const mergeRecentOrder = (incoming) => {
    if (!incoming?._id) return;
    setLiveRecentOrders((prev) => {
      const idx = prev.findIndex((o) => String(o._id) === String(incoming._id));
      if (idx === -1) return [incoming, ...prev].slice(0, 30);
      const existing = prev[idx];
      const prevTs = existing.updatedAt ? new Date(existing.updatedAt).getTime() : 0;
      const nextTs = incoming.updatedAt ? new Date(incoming.updatedAt).getTime() : 0;
      if (prevTs && nextTs && nextTs < prevTs) return prev;
      const next = [...prev];
      next[idx] = { ...existing, ...incoming };
      return next;
    });
  };

  const fetchLiveRecentOrders = async () => {
    try {
      const { data } = await api.get('/pos/recent?limit=25');
      if (Array.isArray(data?.orders)) {
        setLiveRecentOrders(data.orders);
      }
    } catch {
      // ignore fetch errors while offline
    }
  };

  // Fullscreen sync
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = () => {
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
  };

  // Online / Offline Synchronization Listener
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      toast.success('Internet connection restored. Synchronizing station queue...');
      syncPendingOfflineOrders();
    };
    const handleOffline = () => {
      setIsOnline(false);
      toast.error('Station in Offline Mode. Sales are saved locally and will auto-sync.');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    checkPendingOfflineQueue();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const checkPendingOfflineQueue = async () => {
    try {
      const pending = await getPendingOfflineOrders();
      setPendingSyncCount(pending.length);
    } catch {
      // Best-effort
    }
  };

  const syncPendingOfflineOrders = async () => {
    if (!navigator.onLine || syncingOffline) return;
    setSyncingOffline(true);
    try {
      const pending = await getPendingOfflineOrders();
      if (pending.length === 0) {
        setPendingSyncCount(0);
        return;
      }

      const { data } = await api.post('/pos/sync', { orders: pending });
      if (data.synced && Array.isArray(data.synced)) {
        for (const item of data.synced) {
          await removeOfflineOrder(item.syncId);
        }
        toast.success(`Successfully synced ${data.synced.length} offline orders!`);
      }
      if (data.failed && data.failed.length > 0) {
        for (const failItem of data.failed) {
          if (failItem.syncId) {
            await updateOfflineOrderStatus(failItem.syncId, {
              status: 'sync_failed',
              lastError: failItem.error || 'Sync validation error',
              errorCode: failItem.code || 'SYNC_ERROR',
            });
          }
        }
      }
      await checkPendingOfflineQueue();
    } catch (err) {
      console.warn('[POS Offline Sync]:', err.message);
    } finally {
      setSyncingOffline(false);
    }
  };

  // Load Menu, Tables & Held Orders
  const loadInitialData = async () => {
    setLoadingCatalog(true);
    setCatalogError(null);
    try {
      const [catsRes, prodsRes, tablesRes, heldRes] = await Promise.all([
        api.get('/categories/all?limit=100').catch(() => api.get('/categories?limit=100')).catch(() => ({ data: { categories: [] } })),
        api.get('/menu?limit=100').catch(() => ({ data: { products: [] } })),
        api.get('/tables/all?limit=100').catch(() => ({ data: { tables: [] } })),
        api.get('/pos/held-orders?limit=100').catch(() => ({ data: { orders: [] } })),
      ]);

      const catList = Array.isArray(catsRes.data?.categories)
        ? catsRes.data.categories
        : Array.isArray(catsRes.data)
        ? catsRes.data
        : [];
      const prodList = Array.isArray(prodsRes.data?.products)
        ? prodsRes.data.products
        : Array.isArray(prodsRes.data)
        ? prodsRes.data
        : [];
      const tableList = Array.isArray(tablesRes.data?.tables)
        ? tablesRes.data.tables
        : Array.isArray(tablesRes.data)
        ? tablesRes.data
        : [];

      const finalTables = tableList.map((t, idx) => ({
        _id: t._id || t.id || `table_${t.tableNumber || t.number || idx + 1}`,
        tableNumber: Number(t.tableNumber || t.number || idx + 1),
        label: t.label || t.name || `Table ${t.tableNumber || t.number || idx + 1}`,
        seats: Number(t.seats || t.capacity || 4),
        status: t.status || 'AVAILABLE',
      }));

      setCategories(catList);
      setProducts(prodList);
      setTables(finalTables);
      setHeldOrders(Array.isArray(heldRes.data?.orders) ? heldRes.data.orders : []);

      await cacheCatalog(catList, prodList);
    } catch {
      const cached = await getCachedCatalog().catch(() => ({ products: [], categories: [] }));

      if (cached?.products?.length > 0) {
        setCategories(cached.categories || []);
        setProducts(cached.products || []);
        setTables([]);
        toast('Loaded menu from offline cache', { icon: '📦' });
      } else {
        setCategories([]);
        setProducts([]);
        setTables([]);
        toast.error('Unable to load menu catalog from server.');
      }
    } finally {
      setLoadingCatalog(false);
    }
  };

  useEffect(() => {
    loadInitialData();
    fetchLiveRecentOrders();
  }, []);

  // Real-time Socket.IO bi-directional sync with KDS
  useEffect(() => {
    const socketCtrl = subscribeOrderSocket({
      baseUrl: env.apiUrl,
      getAccessToken,
      branchId: activeBranchId,
      terminal: 'pos',
      onReady: () => {
        fetchLiveRecentOrders();
      },
      onOrderNew: (incoming) => {
        mergeRecentOrder(incoming);
      },
      onOrderUpdated: (incoming) => {
        if (!incoming?._id) return;
        setLiveRecentOrders((prev) => {
          const existing = prev.find((o) => String(o._id) === String(incoming._id));
          if (existing && existing.orderStatus !== 'ready' && incoming.orderStatus === 'ready') {
            playCashRegisterChime();
            toast.success(
              `Order #${incoming.orderNumber} is READY${incoming.tableNumber ? ` (Table ${incoming.tableNumber})` : ''}!`,
              { icon: '🍽️' }
            );
          }
          const idx = prev.findIndex((o) => String(o._id) === String(incoming._id));
          if (idx === -1) return [incoming, ...prev].slice(0, 30);
          const next = [...prev];
          next[idx] = { ...prev[idx], ...incoming };
          return next;
        });

        if (incoming.tableNumber > 0 && ['completed', 'cancelled'].includes(incoming.orderStatus)) {
          api.get('/tables/all?limit=100')
            .then(({ data }) => {
              if (Array.isArray(data?.tables)) {
                setTables(
                  data.tables.map((t, idx) => ({
                    _id: t._id || t.id || `table_${t.tableNumber || idx + 1}`,
                    tableNumber: Number(t.tableNumber || t.number || idx + 1),
                    label: t.label || t.name || `Table ${t.tableNumber || t.number || idx + 1}`,
                    seats: Number(t.seats || t.capacity || 4),
                    status: t.status || 'AVAILABLE',
                  }))
                );
              }
            })
            .catch(() => {});
        }
      },
      onTableUpdated: (incomingTable) => {
        if (!incomingTable) return;
        setTables((prev) =>
          prev.map((t) =>
            (incomingTable._id && String(t._id) === String(incomingTable._id)) ||
            (incomingTable.tableNumber && Number(t.tableNumber) === Number(incomingTable.tableNumber))
              ? { ...t, status: incomingTable.status || t.status }
              : t
          )
        );
      },
    });

    return () => {
      socketCtrl.close();
    };
  }, [activeBranchId]);

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const searchEl = document.querySelector('input[placeholder*="Search"]');
        if (searchEl) searchEl.focus();
      }

      if (e.key === 'Escape') {
        if (activeProductForModifier) setActiveProductForModifier(null);
        else if (showCashModal) setShowCashModal(false);
        else if (showSplitModal) setShowSplitModal(false);
        else if (showHeldModal) setShowHeldModal(false);
        else if (showRecentOrdersModal) setShowRecentOrdersModal(false);
        else if (showTablesModal) setShowTablesModal(false);
        else if (showCustomersModal) setShowCustomersModal(false);
        else if (showShiftReportsModal) setShowShiftReportsModal(false);
        else if (showStationSettingsModal) setShowStationSettingsModal(false);
        else if (showScanQrModal) setShowScanQrModal(false);
        else if (showReceiptModal) setShowReceiptModal(false);
        else if (searchQuery) setSearchQuery('');
      }

      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        if (cart.length > 0 && !processingOrder) {
          setShowCashModal(true);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeProductForModifier,
    showCashModal,
    showSplitModal,
    showHeldModal,
    showRecentOrdersModal,
    showTablesModal,
    showCustomersModal,
    showShiftReportsModal,
    showStationSettingsModal,
    showScanQrModal,
    showReceiptModal,
    searchQuery,
    cart.length,
    processingOrder,
  ]);

  // Filter Products (uses deferredSearch for smooth typing on large catalogs)
  const filteredProducts = useMemo(() => {
    return (products || []).filter((prod) => {
      if (!prod) return false;
      const catId = String(prod.category?._id || prod.category || '');
      if (selectedCategory !== 'ALL' && catId !== selectedCategory) {
        return false;
      }
      if (selectedStation !== 'ALL' && prod.kitchenStation !== selectedStation) {
        return false;
      }
      if (deferredSearch.trim()) {
        const q = deferredSearch.toLowerCase();
        const matchesName = String(prod.name || '').toLowerCase().includes(q);
        const matchesSku = String(prod.sku || '').toLowerCase().includes(q);
        const matchesDesc = String(prod.description || '').toLowerCase().includes(q);
        const matchesIng = Array.isArray(prod.ingredients)
          ? prod.ingredients.some((ing) => String(ing).toLowerCase().includes(q))
          : false;
        return matchesName || matchesSku || matchesDesc || matchesIng;
      }
      return true;
    });
  }, [products, selectedCategory, selectedStation, deferredSearch]);

  // Cart Quantity Map
  const cartQuantityByProduct = useMemo(() => {
    const map = {};
    for (const item of cart) {
      map[item.productId] = (map[item.productId] || 0) + item.quantity;
    }
    return map;
  }, [cart]);

  // Cart Operations
  const handleProductCardClick = (prod) => {
    if (prod?.available === false) return;
    const hasVariants = prod.variants && prod.variants.length > 0;
    const hasAddons = prod.addons && prod.addons.length > 0;

    if (hasVariants || hasAddons) {
      setActiveProductForModifier(prod);
    } else {
      addToCartDirect(prod);
    }
  };

  const addToCartDirect = (prod, qty = 1, variant = null, addons = [], notes = '') => {
    if (prod?.available === false) return;
    const variantPrice = variant ? variant.price : prod.price;
    const addonsPrice = addons.reduce((sum, a) => sum + (Number(a.price) || 0), 0);
    const unitPrice = variantPrice + addonsPrice;

    const cartKey = `${prod._id}_${variant?._id || 'novar'}_${addons.map((a) => a._id).sort().join('-')}_${notes}`;

    setCart((prev) => {
      const existingIdx = prev.findIndex((item) => item.cartKey === cartKey);
      if (existingIdx > -1) {
        const updated = [...prev];
        updated[existingIdx].quantity += qty;
        updated[existingIdx].itemTotal = Number(
          (updated[existingIdx].quantity * unitPrice).toFixed(2)
        );
        return updated;
      }
      return [
        ...prev,
        {
          cartKey,
          productId: prod._id,
          name: prod.name,
          image: prod.image,
          unitPrice,
          quantity: qty,
          variant,
          addons,
          specialInstructions: notes,
          itemTotal: Number((qty * unitPrice).toFixed(2)),
          kitchenStation: prod.kitchenStation || 'KITCHEN',
        },
      ];
    });
  };

  const updateCartQty = (cartKey, delta) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.cartKey === cartKey) {
            const newQty = item.quantity + delta;
            return newQty > 0
              ? {
                  ...item,
                  quantity: newQty,
                  itemTotal: Number((newQty * item.unitPrice).toFixed(2)),
                }
              : null;
          }
          return item;
        })
        .filter(Boolean)
    );
  };

  const removeCartItem = (cartKey) => {
    setCart((prev) => prev.filter((item) => item.cartKey !== cartKey));
  };

  const clearCart = () => {
    setCart([]);
    setTableNumber('');
    setCustomerPhone('');
    setCustomerName('');
    setCustomerGstin('');
    setDeliveryAddress('');
    setManualDiscount('');
    setCouponCode('');
    setOrderNotes('');
    setIsMobileCartOpen(false);
    setActiveCheckoutSyncId(null);
    setCheckoutError(null);
  };

  // Pricing & Tax Calculations (dynamic backend taxRate)
  const subtotal = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.itemTotal, 0);
  }, [cart]);

  const discountAmount = useMemo(() => {
    const manual = Number(manualDiscount) || 0;
    return Math.min(Math.max(0, manual), subtotal);
  }, [manualDiscount, subtotal]);

  const taxableAmount = Math.max(0, subtotal - discountAmount);
  const taxRate = Number(tenant?.settings?.taxRate ?? 5);
  const taxAmount = Number(((taxableAmount * taxRate) / 100).toFixed(2));
  const totalAmount = Number((taxableAmount + taxAmount).toFixed(2));

  // Customer Phone Lookup
  const handlePhoneChange = async (val) => {
    setCustomerPhone(val);
    const clean = val.replace(/\D/g, '');
    if (clean.length === 10 && isOnline) {
      try {
        const { data } = await api
          .get(`/customers?search=${encodeURIComponent(clean)}&limit=1`)
          .catch(() => ({ data: null }));
        const matched = data?.customers?.[0] || data?.customer;
        if (matched?.name) {
          setCustomerName(matched.name);
          toast.success(`Patron found: ${matched.name}`);
        }
      } catch {
        // Best-effort lookup
      }
    }
  };

  // Navigation Switching
  const handleSelectNav = (navId) => {
    setActiveNav(navId);
    if (['counter', 'dine_in', 'takeaway', 'delivery'].includes(navId)) {
      setOrderType(navId);
      setIsMobileSidebarOpen(false);
      if (navId === 'dine_in' && !tableNumber) {
        setShowTablesModal(true);
      }
    } else if (navId === 'orders') {
      setShowRecentOrdersModal(true);
      setIsMobileSidebarOpen(false);
    } else if (navId === 'customers') {
      setShowCustomersModal(true);
      setIsMobileSidebarOpen(false);
    } else if (navId === 'tables') {
      setShowTablesModal(true);
      setIsMobileSidebarOpen(false);
    } else if (navId === 'reports') {
      setShowShiftReportsModal(true);
      setIsMobileSidebarOpen(false);
    } else if (navId === 'settings') {
      setShowStationSettingsModal(true);
      setIsMobileSidebarOpen(false);
    }
  };

  const handleSelectOrderMode = (modeId) => {
    setOrderType(modeId);
    setActiveNav(modeId);
    if (modeId === 'dine_in' && !tableNumber) {
      setShowTablesModal(true);
    }
  };

  // Hold & Resume Orders
  const handleHoldOrder = async () => {
    if (cart.length === 0) {
      toast.error('Add items to order before holding');
      return;
    }

    try {
      const payload = {
        tableNumber: Number(tableNumber) || 0,
        orderType,
        customer: { name: customerName, phone: customerPhone },
        deliveryAddress: orderType === 'delivery' ? deliveryAddress : undefined,
        items: cart.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          variantId: item.variant?._id,
          addonIds: item.addons.map((a) => a._id),
          specialInstructions: item.specialInstructions,
        })),
        notes: orderNotes,
      };

      const { data } = await api.post('/pos/orders/hold', payload);
      setHeldOrders((prev) => [data.order, ...prev]);
      clearCart();
      toast.success('Ticket paused on station');
    } catch (err) {
      toast.error(err.message || 'Failed to hold order');
    }
  };

  const handleResumeHeldOrder = (held) => {
    setOrderType(held.orderType || 'counter');
    setActiveNav(held.orderType || 'counter');
    setTableNumber(held.tableNumber ? String(held.tableNumber) : '');
    setCustomerName(held.customer?.name || '');
    setCustomerPhone(held.customer?.phone || '');
    setDeliveryAddress(held.deliveryAddress || '');
    setOrderNotes(held.notes || '');

    const restoredCart = (held.items || []).map((item) => ({
      cartKey: `${item.product?._id || item.product}_${Date.now()}_${Math.random()}`,
      productId: item.product?._id || item.product,
      name: item.name,
      image: item.image,
      unitPrice: item.price,
      quantity: item.quantity,
      variant: item.variant,
      addons: item.addons || [],
      specialInstructions: item.specialInstructions || '',
      itemTotal: item.itemTotal || item.price * item.quantity,
      kitchenStation: 'KITCHEN',
    }));

    setCart(restoredCart);
    setShowHeldModal(false);
    api.delete(`/pos/held-orders/${held._id}`).catch(() => {});
    setHeldOrders((prev) => prev.filter((o) => o._id !== held._id));
    toast.success('Resumed held ticket');
  };

  const handleDiscardHeldOrder = async (heldId) => {
    try {
      await api.delete(`/pos/held-orders/${heldId}`);
      setHeldOrders((prev) => prev.filter((o) => o._id !== heldId));
      toast.success('Held order discarded');
    } catch {
      setHeldOrders((prev) => prev.filter((o) => o._id !== heldId));
    }
  };

  // Checkout & Payment
  const handleCheckout = async (
    paymentMethod,
    splitPayments = [],
    tendered = null
  ) => {
    if (processingOrder) return;
    if (cart.length === 0) {
      toast.error('Cart is empty');
      return;
    }

    if (orderType === 'dine_in' && !tableNumber) {
      toast.error('Please assign a Table for Dine-in');
      setShowTablesModal(true);
      return;
    }

    setProcessingOrder(true);
    setCheckoutError(null);

    const syncId =
      activeCheckoutSyncId ||
      `pos_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    setActiveCheckoutSyncId(syncId);

    const orderPayload = {
      ...(activeBranchId ? { branchId: activeBranchId } : {}),
      tableNumber: Number(tableNumber) || 0,
      orderType,
      sendToKitchen: true,
      customer: {
        name: customerName || 'Walk-in Guest',
        phone: customerPhone || '9999999999',
      },
      customerGstin: (customerGstin || '').trim().toUpperCase(),
      deliveryAddress: orderType === 'delivery' ? deliveryAddress : undefined,
      items: cart.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
        variantId: item.variant?._id,
        addonIds: item.addons.map((a) => a._id),
        specialInstructions: item.specialInstructions,
      })),
      paymentMethod,
      splitPayments,
      manualDiscount: discountAmount,
      couponCode,
      notes: orderNotes,
      tenderedAmount:
        paymentMethod === 'cash' ? tendered || totalAmount : undefined,
      externalPaymentReference: ['upi', 'card'].includes(paymentMethod)
        ? `POS-${paymentMethod.toUpperCase()}-${Date.now()}`
        : undefined,
      syncId,
    };

    if (!isOnline) {
      try {
        await saveOfflineOrder(orderPayload);
        await checkPendingOfflineQueue();
        playCashRegisterChime();
        toast.success(
          'Order stored in local offline queue! Will auto-sync on reconnect.',
          { icon: '💾' }
        );
        clearCart();
        setActiveCheckoutSyncId(null);
      } catch (err) {
        toast.error('Failed to store offline order: ' + err.message);
      } finally {
        setProcessingOrder(false);
      }
      return;
    }

    try {
      const { data } = await api.post('/pos/orders', orderPayload);
      playCashRegisterChime();
      if (data?.order) {
        mergeRecentOrder(data.order);
      }
      toast.success(
        paymentMethod === 'pending'
          ? `Order #${data.order.orderNumber} sent to Kitchen!`
          : `Order #${data.order.orderNumber} confirmed & sent to Kitchen!`,
        { icon: '✅' }
      );
      setLastReceipt({
        order: data.order,
        receipt: data.receipt,
      });
      if (paymentMethod !== 'pending') {
        setShowReceiptModal(true);
      }
      setShowCashModal(false);
      setShowSplitModal(false);
      clearCart();
      setActiveCheckoutSyncId(null);
      setCheckoutError(null);
    } catch (err) {
      const rawError = err.response?.data?.error;
      const safeMsg =
        (typeof rawError === 'string' ? rawError : rawError?.message) ||
        (err.status === 401 ? 'Session expired. Please sign in again.' : null) ||
        (err.status === 403
          ? 'You are not authorized for this transaction.'
          : null) ||
        err.message ||
        'Checkout interrupted. Cart preserved for retry.';

      setCheckoutError({
        message: safeMsg,
        code: err.code || err.status || err.response?.status,
        canRetry: true,
      });
      toast.error(safeMsg);
    } finally {
      setProcessingOrder(false);
    }
  };

  const triggerPaymentMethod = (method, closeMobileSheet = false) => {
    setSelectedPaymentMethod(method);
    if (cart.length === 0 || processingOrder) return;
    if (method === 'cash') {
      if (closeMobileSheet) setIsMobileCartOpen(false);
      setShowCashModal(true);
    } else if (method === 'split') {
      if (closeMobileSheet) setIsMobileCartOpen(false);
      setShowSplitModal(true);
    } else if (method === 'upi') {
      handleCheckout('upi');
    } else if (method === 'card') {
      handleCheckout('card');
    }
  };

  const checkoutProps = {
    cart,
    orderType,
    tableNumber,
    tables,
    customerPhone,
    customerName,
    deliveryAddress,
    orderNotes,
    manualDiscount,
    subtotal,
    discountAmount,
    taxRate,
    taxAmount,
    totalAmount,
    currency,
    processing: processingOrder,
    checkoutError,
    selectedPaymentMethod,
    onClearCart: clearCart,
    onUpdateCartQty: updateCartQty,
    onRemoveCartItem: removeCartItem,
    onSelectOrderMode: handleSelectOrderMode,
    onSelectTable: setTableNumber,
    onChangeCustomerPhone: handlePhoneChange,
    onChangeCustomerName: setCustomerName,
    onChangeDeliveryAddress: setDeliveryAddress,
    onChangeOrderNotes: setOrderNotes,
    onSetDiscount: setManualDiscount,
    onSendToKitchen: () => handleCheckout('pending'),
    onHoldOrder: handleHoldOrder,
    onRetryCheckout: () =>
      handleCheckout(
        selectedPaymentMethod === 'split' ? 'cash' : selectedPaymentMethod
      ),
  };

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#F4F8F5] font-sans text-[#102A20] select-none">
      {/* 3. Top Navigation Header */}
      <POSHeader
        tenant={tenant}
        user={user}
        orderType={orderType}
        tableNumber={tableNumber}
        onSelectOrderMode={handleSelectOrderMode}
        onOpenTables={() => setShowTablesModal(true)}
        isOnline={isOnline}
        pendingSyncCount={pendingSyncCount}
        syncingOffline={syncingOffline}
        onSyncOffline={syncPendingOfflineOrders}
        heldOrdersCount={heldOrders.length}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        onOpenNotifications={() => setShowRecentOrdersModal(true)}
        onOpenHeldOrders={() => setShowHeldModal(true)}
        onOpenScanQr={() => setShowScanQrModal(true)}
        onOpenSettings={() => setShowStationSettingsModal(true)}
        onToggleMobileSidebar={() => setIsMobileSidebarOpen((prev) => !prev)}
        onLogout={onLogout || logout}
      />

      {/* 4. Main Two-Panel POS Workspace */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Left Navigation Sidebar (Desktop) */}
        <div className="hidden lg:flex h-full shrink-0">
          <POSSidebar
            activeNav={activeNav}
            onSelectNav={handleSelectNav}
            heldOrdersCount={heldOrders.length}
            isOnline={isOnline}
            isCollapsed={isSidebarCollapsed}
            onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
          />
        </div>

        {/* Mobile Navigation Sidebar Drawer */}
        {isMobileSidebarOpen && (
          <div
            className="fixed inset-0 z-50 flex bg-black/50 backdrop-blur-xs lg:hidden"
            onClick={() => setIsMobileSidebarOpen(false)}
          >
            <div
              className="h-full w-[240px] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <POSSidebar
                activeNav={activeNav}
                onSelectNav={handleSelectNav}
                heldOrdersCount={heldOrders.length}
                isOnline={isOnline}
                isCollapsed={false}
                onToggleCollapse={() => setIsMobileSidebarOpen(false)}
              />
            </div>
          </div>
        )}

        {/* Left Panel (~70% Desktop): Menu Browsing & Product Selection */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[#F4F8F5]">
          {/* Mobile/Tablet Service Mode Bar (< lg) */}
          <div className="border-b border-[#DCE8DF] bg-white px-3.5 py-2 lg:hidden shrink-0">
            <ServiceModeSelector
              compact
              orderType={orderType}
              onSelectMode={handleSelectOrderMode}
              tableNumber={tableNumber}
              onOpenTables={() => setShowTablesModal(true)}
            />
          </div>

          {/* 5. Menu Search & Station Filters */}
          <div className="flex shrink-0 flex-col gap-3 border-b border-[#DCE8DF] bg-white p-3.5 sm:flex-row sm:items-center">
            <div className="flex-1">
              <SearchInput
                ref={searchInputRef}
                placeholder="Search dishes, ingredients or SKU... (Ctrl + K)"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onClear={() => setSearchQuery('')}
              />
            </div>

            <StationFilters
              stations={STATIONS}
              selectedStation={selectedStation}
              onSelectStation={setSelectedStation}
            />
          </div>

          {/* 6. Product Category Navigation */}
          <CategoryNavigation
            categories={categories}
            products={products}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            loading={loadingCatalog}
          />

          {/* 7. Product Grid */}
          <ProductGrid
            products={filteredProducts}
            loading={loadingCatalog}
            error={catalogError}
            currency={currency}
            cartQuantityByProduct={cartQuantityByProduct}
            onProductClick={handleProductCardClick}
            onRetry={loadInitialData}
            onClearFilters={() => {
              setSearchQuery('');
              setSelectedCategory('ALL');
              setSelectedStation('ALL');
            }}
          />

          {/* Mobile Bottom Ticket Bar (< lg) */}
          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-[#DCE8DF] bg-white p-3 shadow-[0_-4px_16px_rgba(16,42,32,0.06)] lg:hidden">
            <div>
              <span className="block text-[11px] font-bold uppercase text-[#64748B]">
                {cart.length} Item{cart.length === 1 ? '' : 's'} in Ticket
              </span>
              <span className="font-display text-xl font-extrabold text-[#087443] tabular-nums">
                {formatMoney(totalAmount, currency)}
              </span>
            </div>
            <Button
              variant="primary"
              size="lg"
              onClick={() => setIsMobileCartOpen(true)}
              className="flex-1 max-w-[200px] font-bold"
            >
              View Ticket &rarr;
            </Button>
          </div>
        </div>

        {/* Right Panel (~30% Desktop): Current Ticket & Checkout */}
        <aside className="hidden lg:flex w-[360px] xl:w-[400px] 2xl:w-[420px] shrink-0 flex-col h-full border-l border-[#DCE8DF] bg-white shadow-[-4px_0_20px_rgba(16,42,32,0.03)]">
          <CheckoutPanel
            {...checkoutProps}
            onPrimaryCharge={() => triggerPaymentMethod(selectedPaymentMethod, false)}
            onSelectPaymentMethod={(m) => triggerPaymentMethod(m, false)}
          />
        </aside>
      </div>

      {/* Mobile Ticket Panel Modal (< lg) */}
      <Modal
        isOpen={isMobileCartOpen}
        onClose={() => setIsMobileCartOpen(false)}
        title="Current Ticket"
        maxWidth="max-w-md"
        className="h-[88vh]"
      >
        <div className="-m-5 flex h-full flex-col">
          <CheckoutPanel
            {...checkoutProps}
            onPrimaryCharge={() => triggerPaymentMethod(selectedPaymentMethod, true)}
            onSelectPaymentMethod={(m) => triggerPaymentMethod(m, true)}
          />
        </div>
      </Modal>

      {/* Modals & Dialogs */}
      <ProductModifierModal
        product={activeProductForModifier}
        isOpen={Boolean(activeProductForModifier)}
        onClose={() => setActiveProductForModifier(null)}
        onAddToCart={addToCartDirect}
        currency={currency}
      />

      <CashPaymentModal
        isOpen={showCashModal}
        onClose={() => setShowCashModal(false)}
        totalAmount={totalAmount}
        currency={currency}
        processing={processingOrder}
        onConfirmPayment={(method, tendered) => handleCheckout(method, [], tendered)}
      />

      <SplitPaymentModal
        isOpen={showSplitModal}
        onClose={() => setShowSplitModal(false)}
        totalAmount={totalAmount}
        currency={currency}
        processing={processingOrder}
        onConfirmSplit={(splits) => handleCheckout('split', splits)}
      />

      <HeldOrdersModal
        isOpen={showHeldModal}
        onClose={() => setShowHeldModal(false)}
        heldOrders={heldOrders}
        onResume={handleResumeHeldOrder}
        onDiscard={handleDiscardHeldOrder}
        currency={currency}
      />

      <RecentOrdersModal
        isOpen={showRecentOrdersModal}
        onClose={() => setShowRecentOrdersModal(false)}
        liveOrders={liveRecentOrders}
        onOrdersSynced={(list, opts) => {
          if (opts?.merge && Array.isArray(list)) {
            list.forEach(mergeRecentOrder);
          } else if (Array.isArray(list)) {
            setLiveRecentOrders(list);
          }
        }}
        currency={currency}
        onViewReceipt={(ord) => {
          setLastReceipt({ order: ord });
          setShowReceiptModal(true);
        }}
      />

      <TablesFloorModal
        isOpen={showTablesModal}
        onClose={() => setShowTablesModal(false)}
        tables={tables}
        selectedTableNumber={tableNumber}
        onSelectTable={setTableNumber}
      />

      <CustomersModal
        isOpen={showCustomersModal}
        onClose={() => setShowCustomersModal(false)}
        onSelectCustomer={(name, phone) => {
          setCustomerName(name);
          setCustomerPhone(phone);
        }}
      />

      <ShiftReportsModal
        isOpen={showShiftReportsModal}
        onClose={() => setShowShiftReportsModal(false)}
        tenant={tenant}
        currency={currency}
      />

      <StationSettingsModal
        isOpen={showStationSettingsModal}
        onClose={() => setShowStationSettingsModal(false)}
        tenant={tenant}
        user={user}
      />

      <ScanQrModal
        isOpen={showScanQrModal}
        onClose={() => setShowScanQrModal(false)}
        onApplyTable={(tbl) => {
          setTableNumber(tbl);
          setOrderType('dine_in');
          setActiveNav('dine_in');
        }}
        onApplyCustomer={handlePhoneChange}
      />

      <ReceiptModal
        isOpen={showReceiptModal && Boolean(lastReceipt)}
        onClose={() => setShowReceiptModal(false)}
        lastReceipt={lastReceipt}
        tenant={tenant}
        currency={currency}
        onNewOrder={() => {
          setShowReceiptModal(false);
          setLastReceipt(null);
          clearCart();
        }}
      />
    </div>
  );
}
