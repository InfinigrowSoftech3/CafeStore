import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { QrCode, UtensilsCrossed, Clock, BadgePercent } from 'lucide-react';
import { CafeLogo } from '@cafe/shared';
import { useTenant } from '../../context/TenantContext';
import useCartStore from '../../context/cartStore';

export default function Navbar() {
  const tenant = useTenant();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const currentSearch = searchParams.toString() ? `?${searchParams.toString()}` : '';
  const tableNumber = useCartStore((state) => state.tableNumber);
  const openScanner = useCartStore((state) => state.openScanner);

  // Focused checkout flows and the immersive About story use their own header.
  if (['/cart', '/checkout', '/about'].includes(location.pathname)) {
    return null;
  }

  const subtitle = tenant.tagline || `Welcome to ${tenant.name || 'our café'}`;
  const isMenuRoute = location.pathname === '/menu';
  const isOrdersRoute = location.pathname === '/orders';
  const isOffersRoute = location.pathname === '/offers';

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[var(--border)] bg-[var(--surface)]">
      <div className="customer-container flex h-16 items-center justify-between gap-4">
        {/* Left: Cafe Identity */}
        <Link
          to={`/menu${currentSearch}`}
          aria-label={`${tenant.name || 'Café'} — Menu`}
          className="group flex min-h-[44px] min-w-0 items-center gap-3 rounded-lg transition-opacity hover:opacity-90 active:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
        >
          <CafeLogo
            tenant={tenant}
            logoUrl={tenant.logoUrl}
            name={tenant.name || 'Café'}
            size={38}
            roundedClass="rounded-lg"
          />
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-sora text-[15px] font-semibold leading-tight tracking-tight text-[var(--text-primary)]">
              {tenant.name || 'Café'}
            </span>
            <span className="truncate text-[11px] font-medium leading-tight text-[var(--text-secondary)]">
              {subtitle}
            </span>
          </div>
        </Link>

        {/* Center/Right: Desktop Navigation + Table Status */}
        <div className="flex shrink-0 items-center gap-2 lg:gap-4">
          <nav aria-label="Primary Navigation" className="hidden items-center gap-1 lg:flex">
            <Link
              to={`/menu${currentSearch}`}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors ${
                isMenuRoute
                  ? 'bg-[var(--surface-elevated)] text-[var(--primary)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]'
              }`}
            >
              <UtensilsCrossed size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Menu</span>
            </Link>
            <Link
              to={`/offers${currentSearch}`}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors ${
                isOffersRoute
                  ? 'bg-[var(--surface-elevated)] text-[var(--primary)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]'
              }`}
            >
              <BadgePercent size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Offers</span>
            </Link>
            <Link
              to={`/orders${currentSearch}`}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors ${
                isOrdersRoute
                  ? 'bg-[var(--surface-elevated)] text-[var(--primary)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Clock size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Orders</span>
            </Link>
          </nav>

          {/* Table indicator / Scan Table button */}
          {tableNumber ? (
            <button
              type="button"
              onClick={openScanner}
              title={`Connected to Table ${String(tableNumber).padStart(2, '0')}. Tap to switch table.`}
              aria-label={`Connected to Table ${String(tableNumber).padStart(2, '0')}. Tap to switch table.`}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[var(--success-border,#86EFAC)] bg-[var(--success-bg,rgba(22,163,74,0.1))] px-3.5 text-xs font-semibold text-[var(--success-text,#166534)] transition-colors hover:brightness-95 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
            >
              <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--success,#16A34A)]" aria-hidden="true" />
              <span className="whitespace-nowrap">Table {String(tableNumber).padStart(2, '0')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={openScanner}
              title="Scan table QR code to order"
              aria-label="Scan table QR code to order"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-semibold text-[var(--primary)] transition-colors hover:border-[var(--primary)] hover:bg-[var(--surface-elevated)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
            >
              <QrCode size={16} strokeWidth={1.75} aria-hidden="true" />
              <span className="whitespace-nowrap">Scan Table</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
