import { useMemo, useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  UtensilsCrossed,
  QrCode,
  Clock,
  MoreHorizontal,
  X,
  BadgePercent,
  Store,
  MapPin,
  Camera,
  ScrollText,
  Wallet,
  Scale,
  BellOff,
  ShoppingBag,
  ArrowRight,
} from 'lucide-react';
import useCartStore, { cartItemCount, cartSubtotal } from '../../context/cartStore';
import { useTenant } from '../../context/TenantContext';
import { formatMoney } from '../../utils/money';

const MORE_ITEMS = [
  { label: 'Offers',  path: '/offers',      icon: BadgePercent, desc: 'Daily deals & specials' },
  { label: 'About',   path: '/about',       icon: Store,        desc: 'Our story & team'       },
  { label: 'Contact', path: '/contact',     icon: MapPin,       desc: 'Location & hours'       },
  { label: 'Gallery', path: '/gallery',     icon: Camera,       desc: 'Photos & moments'       },
  { label: 'Receipt', path: '/receipt',     icon: ScrollText,   desc: 'View session receipt'   },
  { label: 'Bill',    path: '/bill',        icon: Wallet,       desc: 'Table bill & payment'   },
  { label: 'Legal',   path: '/privacy',     icon: Scale,        desc: 'Terms & privacy'        },
  { label: 'Alerts',  path: '/unsubscribe', icon: BellOff,      desc: 'Manage notifications'   },
];

export default function CustomerBottomNav() {
  const tenant = useTenant();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const itemCount = useCartStore(cartItemCount);
  const subtotal = useCartStore(cartSubtotal);
  const tableNumber = useCartStore((state) => state.tableNumber);
  const openScanner = useCartStore((state) => state.openScanner);
  const [moreOpen, setMoreOpen] = useState(false);
  const sheetRef = useRef(null);
  const navRef = useRef(null);

  useEffect(() => {
    setMoreOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!moreOpen) return;
    const onOutside = (e) => {
      const target = e.target;
      if (!sheetRef.current?.contains(target) && !navRef.current?.contains(target)) {
        setMoreOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    document.addEventListener('pointerdown', onOutside);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onOutside);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [moreOpen]);

  const isHiddenRoute = useMemo(() => {
    const p = location.pathname;
    return (
      p.startsWith('/checkout') ||
      p.startsWith('/cart') ||
      p.startsWith('/order-confirm') ||
      p.startsWith('/receipt') ||
      p.startsWith('/about')
    );
  }, [location.pathname]);

  if (isHiddenRoute) return null;

  const currentSearch = searchParams.toString() ? `?${searchParams.toString()}` : '';
  const showFloatingCartBar = location.pathname === '/menu' && itemCount > 0 && !moreOpen;

  const isMenuActive   = location.pathname === '/menu';
  const isOrdersActive = location.pathname === '/orders';
  const isMoreActive   = MORE_ITEMS.some((item) => location.pathname.startsWith(item.path));

  const go = (path) => {
    setMoreOpen(false);
    navigate(`${path}${currentSearch}`);
  };

  return (
    <>
      {/* ── More sheet backdrop (mobile/tablet only) ── */}
      {moreOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/35 backdrop-blur-[2px] lg:hidden"
          aria-hidden="true"
        />
      )}

      {/* ── More sheet ── */}
      {moreOpen && (
        <div
          ref={sheetRef}
          role="dialog"
          aria-modal="true"
          aria-label="More pages"
          className="fixed inset-x-0 z-50 mx-auto w-[calc(100%-24px)] max-w-[480px] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xl lg:hidden"
          style={{ bottom: 'calc(76px + env(safe-area-inset-bottom, 0px))' }}
        >
          <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              More
            </p>
            <button
              type="button"
              onClick={() => setMoreOpen(false)}
              aria-label="Close more menu"
              className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"
            >
              <X size={18} strokeWidth={1.75} />
            </button>
          </div>

          <div className="grid grid-cols-4 gap-2 p-3">
            {MORE_ITEMS.map(({ label, path, icon: Icon, desc }) => {
              const active = location.pathname.startsWith(path);
              return (
                <button
                  key={path}
                  type="button"
                  onClick={() => go(path)}
                  aria-label={desc}
                  className={`flex min-h-[64px] flex-col items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-center transition-colors active:scale-[0.97] ${
                    active
                      ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                      : 'bg-[var(--surface-elevated)] text-[var(--text-primary)] hover:opacity-90'
                  }`}
                >
                  <Icon size={18} strokeWidth={1.75} />
                  <span className="text-[11px] font-medium leading-none">{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Mobile compact floating cart bar (only when items exist) ── */}
      {showFloatingCartBar && (
        <div
          className="fixed inset-x-0 z-40 mx-auto w-[calc(100%-24px)] max-w-[480px] lg:hidden"
          style={{ bottom: 'calc(74px + env(safe-area-inset-bottom, 0px))' }}
        >
          <button
            type="button"
            onClick={() => go('/cart')}
            aria-label={`View order, ${itemCount} ${itemCount === 1 ? 'item' : 'items'}, subtotal ${formatMoney(subtotal, tenant.currency)}`}
            className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-xl bg-[var(--primary)] px-4 py-3 text-[var(--primary-foreground)] shadow-[0_8px_24px_rgb(var(--theme-primary-rgb)/0.28)] transition-all hover:bg-[var(--primary-hover)] active:scale-[0.98]"
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 text-xs font-bold tabular-nums">
                {itemCount}
              </span>
              <div className="text-left leading-tight">
                <p className="text-xs font-semibold">
                  {itemCount} {itemCount === 1 ? 'item' : 'items'} added
                </p>
                <p className="text-[11px] opacity-85 tabular-nums">
                  {formatMoney(subtotal, tenant.currency)} before tax
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
              <span>View Order</span>
              <ArrowRight size={15} strokeWidth={2} />
            </span>
          </button>
        </div>
      )}

      {/* ── Docked bottom navigation bar (mobile/tablet only) ── */}
      <nav
        ref={navRef}
        aria-label="Mobile Navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--surface)] lg:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="mx-auto grid h-16 max-w-[640px] grid-cols-5 items-center px-2">
          <button
            type="button"
            onClick={() => {
              setMoreOpen(false);
              if (location.pathname === '/menu') {
                window.scrollTo({ top: 0, behavior: 'smooth' });
              } else {
                go('/menu');
              }
            }}
            aria-label="Menu"
            className={`flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-lg transition-colors ${
              isMenuActive ? 'text-[var(--primary)]' : 'text-[var(--text-secondary)]'
            }`}
          >
            <UtensilsCrossed size={18} strokeWidth={isMenuActive ? 2.2 : 1.75} />
            <span className="text-[11px] font-medium leading-none">Menu</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMoreOpen(false);
              openScanner();
            }}
            aria-label={tableNumber ? `Switch Table ${tableNumber}` : 'Scan Table QR'}
            className="relative flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-lg text-[var(--text-secondary)] transition-colors active:text-[var(--primary)]"
          >
            <div className="relative">
              <QrCode size={18} strokeWidth={1.75} />
              {tableNumber ? (
                <span className="absolute -right-1.5 -top-1 h-2 w-2 rounded-full bg-theme-success ring-2 ring-[var(--surface)]" />
              ) : null}
            </div>
            <span className="text-[11px] font-medium leading-none">
              {tableNumber ? `T${String(tableNumber).padStart(2, '0')}` : 'Scan'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => go('/cart')}
            aria-label={`Cart (${itemCount} ${itemCount === 1 ? 'item' : 'items'})`}
            className="relative flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-lg text-[var(--text-secondary)] transition-colors active:text-[var(--primary)]"
          >
            <div className="relative">
              <ShoppingBag size={18} strokeWidth={1.75} />
              {itemCount > 0 && (
                <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--primary)] px-1 text-[10px] font-bold text-[var(--primary-foreground)] tabular-nums">
                  {itemCount > 99 ? '99+' : itemCount}
                </span>
              )}
            </div>
            <span className="text-[11px] font-medium leading-none">Cart</span>
          </button>

          <button
            type="button"
            onClick={() => go('/orders')}
            aria-label="Orders"
            className={`flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-lg transition-colors ${
              isOrdersActive ? 'text-[var(--primary)]' : 'text-[var(--text-secondary)]'
            }`}
          >
            <Clock size={18} strokeWidth={isOrdersActive ? 2.2 : 1.75} />
            <span className="text-[11px] font-medium leading-none">Orders</span>
          </button>

          <button
            type="button"
            onClick={() => setMoreOpen((prev) => !prev)}
            aria-label="More options"
            aria-expanded={moreOpen}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-lg transition-colors ${
              moreOpen || isMoreActive ? 'text-[var(--primary)]' : 'text-[var(--text-secondary)]'
            }`}
          >
            {moreOpen ? <X size={18} strokeWidth={2.2} /> : <MoreHorizontal size={18} strokeWidth={1.75} />}
            <span className="text-[11px] font-medium leading-none">More</span>
          </button>
        </div>
      </nav>
    </>
  );
}
