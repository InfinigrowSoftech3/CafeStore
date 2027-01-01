import { Component, lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useSearchParams, useLocation, Outlet } from 'react-router-dom';
import { RefreshCw, AlertCircle } from 'lucide-react';
import { Toaster } from 'react-hot-toast';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { CafeThemeProvider } from '@cafe/shared';
import { wakeServer } from './services/api';
import useCartStore from './context/cartStore';
import { useTenant } from './context/TenantContext';

import QuickCartPopup from './components/ui/QuickCartPopup';
import CustomerBottomNav from './components/ui/CustomerBottomNav';
import WebPushPrompt from './components/ui/WebPushPrompt';
import Navbar from './components/ui/Navbar';
import SaaSLayout from './layouts/SaaSLayout';
import CustomerLoadingScreen from './components/ui/CustomerLoadingScreen';

// Eagerly loaded primary menu for lightning-fast guest QR load
import MenuPage from './pages/customer/MenuPage';

// SaaS Marketing Pages (Lazy-loaded)
const HomePage = lazy(() => import('./pages/marketing/HomePage'));
const ProductsPage = lazy(() => import('./pages/marketing/ProductsPage'));
const ProductDetailPage = lazy(() => import('./pages/marketing/ProductDetailPage'));
const FeaturesPage = lazy(() => import('./pages/marketing/FeaturesPage'));
const PricingPage = lazy(() => import('./pages/marketing/PricingPage'));
const LiveDemosPage = lazy(() => import('./pages/marketing/LiveDemosPage'));
const ContactPage = lazy(() => import('./pages/marketing/ContactPage'));
const SecurityPage = lazy(() => import('./pages/marketing/SecurityPage'));
const LegalPage = lazy(() => import('./pages/marketing/LegalPage'));

// Customer Dining Pages (Lazy-loaded)
const AboutPage = lazy(() => import('./pages/customer/AboutPage'));
const CartPage = lazy(() => import('./pages/customer/CartPage'));
const CheckoutPage = lazy(() => import('./pages/customer/CheckoutPage'));
const OrderConfirmPage = lazy(() => import('./pages/customer/OrderConfirmPage'));
const TrackOrderPage = lazy(() => import('./pages/customer/TrackOrderPage'));
const OffersPage = lazy(() => import('./pages/customer/OffersPage'));
const GalleryPage = lazy(() => import('./pages/customer/GalleryPage'));
const ReceiptPage = lazy(() => import('./pages/customer/ReceiptPage'));
const OrdersPage = lazy(() => import('./pages/customer/OrdersPage'));
const BillPage = lazy(() => import('./pages/customer/BillPage'));
const UnsubscribePage = lazy(() => import('./pages/customer/UnsubscribePage'));
const NotFoundPage = lazy(() => import('./pages/customer/NotFoundPage'));
const QrScannerModal = lazy(() => import('./components/ui/QrScannerModal'));

class ChunkErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error) {
    const isChunkError =
      error?.name === 'ChunkLoadError' ||
      error?.message?.includes?.('Failed to fetch dynamically imported module') ||
      error?.message?.includes?.('dynamically imported module') ||
      error?.message?.includes?.('Expected a JavaScript-or-Wasm module script') ||
      error?.message?.includes?.("Unexpected token '<'") ||
      error?.message?.includes?.('is not valid JSON');
    return { hasError: true, isChunkError };
  }

  componentDidCatch(error) {
    const isChunkError =
      error?.name === 'ChunkLoadError' ||
      error?.message?.includes?.('Failed to fetch dynamically imported module') ||
      error?.message?.includes?.('dynamically imported module') ||
      error?.message?.includes?.('Expected a JavaScript-or-Wasm module script') ||
      error?.message?.includes?.("Unexpected token '<'") ||
      error?.message?.includes?.('is not valid JSON');

    if (isChunkError) {
      const reloadKey = 'chunk_boundary_reload';
      const lastReload = sessionStorage.getItem(reloadKey);
      const now = Date.now();
      if (!lastReload || now - parseInt(lastReload, 10) > 10000) {
        sessionStorage.setItem(reloadKey, now.toString());
        window.location.reload();
      }
    }
  }

  render() {
    if (this.state.hasError) {
      if (this.state.isChunkError) {
        return (
          <div className="min-h-[100dvh] bg-[var(--background,#F5F8F5)] text-[var(--text-primary,#17251F)] flex flex-col items-center justify-center p-6 text-center">
            <div className="w-12 h-12 rounded-xl border border-[var(--border,#E2EAE5)] bg-[var(--surface-elevated,#EEF4F0)] text-[var(--primary,#075B43)] flex items-center justify-center mb-4">
              <RefreshCw size={22} />
            </div>
            <h2 className="text-2xl font-bold font-display text-[var(--text-primary,#17251F)] mb-2 tracking-tight">Updated Version Available</h2>
            <p className="text-sm text-[var(--text-secondary,#718078)] max-w-sm mb-6 leading-relaxed">
              A new version of Infinidine was just deployed. Please refresh to load the updated page.
            </p>
            <button
              type="button"
              onClick={() => {
                sessionStorage.removeItem('chunk_boundary_reload');
                window.location.reload();
              }}
              className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[var(--primary,#075B43)] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-[var(--primary-foreground,#FFFFFF)] shadow-xs transition hover:bg-[var(--primary-hover,#064A37)] active:scale-95 cursor-pointer"
            >
              Refresh Now
            </button>
          </div>
        );
      }

      return (
        <div className="min-h-[100dvh] bg-[var(--background,#F5F8F5)] text-[var(--text-primary,#17251F)] flex flex-col items-center justify-center p-6 text-center">
          <div className="w-12 h-12 rounded-xl border border-[var(--border,#E2EAE5)] bg-[var(--surface-elevated,#EEF4F0)] text-[var(--primary,#075B43)] flex items-center justify-center mb-4">
            <AlertCircle size={22} />
          </div>
          <h2 className="text-xl font-bold font-display text-[var(--text-primary,#17251F)] mb-2">Something went wrong</h2>
          <p className="text-sm text-[var(--text-secondary,#718078)] max-w-sm mb-6">
            We encountered a temporary issue. Tap below to return to the homepage.
          </p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, isChunkError: false });
              window.location.href = '/';
            }}
            className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[var(--primary,#075B43)] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-[var(--primary-foreground,#FFFFFF)] shadow-xs transition hover:bg-[var(--primary-hover,#064A37)] active:scale-95 cursor-pointer"
          >
            Back to Homepage
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function PageFallback() {
  return <CustomerLoadingScreen />;
}

/**
 * RootHandler:
 * If a visitor arrives via a QR scan or table link (e.g. ?tableToken=... or ?cafeSlug=... or ?table=...),
 * smoothly forward them to /menu preserving their search params so physical QR dining works without disruption.
 * Otherwise, render the full Infinidine SaaS homepage.
 */
function RootHandler() {
  const [searchParams] = useSearchParams();
  const hasQrParam =
    searchParams.has('tableToken') ||
    searchParams.has('token') ||
    searchParams.has('cafeSlug') ||
    searchParams.has('cafe') ||
    searchParams.has('slug') ||
    searchParams.has('table');

  if (hasQrParam) {
    const search = searchParams.toString();
    return <Navigate to={`/menu?${search}`} replace />;
  }

  return <HomePage />;
}

function MenuRouteWrapper() {
  const [searchParams] = useSearchParams();
  const slug =
    searchParams.get('cafeSlug') ||
    searchParams.get('cafe') ||
    searchParams.get('cafeId') ||
    searchParams.get('slug') ||
    searchParams.get('token') ||
    searchParams.get('tableToken') ||
    '';
  return <MenuPage key={slug} />;
}

function GlobalScanner() {
  const location = useLocation();
  const isScannerOpen = useCartStore((state) => state.isScannerOpen);
  const closeScanner = useCartStore((state) => state.closeScanner);
  const hasPageScanner = location.pathname.startsWith('/menu') || location.pathname.startsWith('/cart');

  if (!isScannerOpen || hasPageScanner) return null;

  return (
    <Suspense fallback={null}>
      <QrScannerModal onClose={closeScanner} />
    </Suspense>
  );
}

/**
 * StorefrontLayout:
 * Wraps customer ordering touchpoints (Menu, Cart, Checkout, Order Tracking)
 * with the mobile dining navigation, bottom cart bar, and QR scanner.
 */
function StorefrontLayout() {
  const tenant = useTenant();
  return (
    <CafeThemeProvider
      branding={tenant?.branding}
      cacheKey={tenant?.slug || tenant?.id || 'default'}
    >
      <div className="flex min-h-[100dvh] w-full flex-col bg-[var(--color-background,var(--background,#F5F8F5))] text-[var(--color-text-primary,var(--text-primary,#17251F))]">
        <Navbar />
        <CustomerBottomNav />
        <GlobalScanner />
        <QuickCartPopup />
        <WebPushPrompt />
        <main className="flex-1">
          <Outlet />
        </main>
      </div>
    </CafeThemeProvider>
  );
}

export default function App() {
  useEffect(() => {
    wakeServer();
  }, []);

  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ChunkErrorBoundary>
        <Suspense fallback={<PageFallback />}>
          <Routes>
            {/* SaaS Marketing & Corporate Routes (Wrapped in SaaSLayout) */}
            <Route element={<SaaSLayout />}>
              <Route path="/" element={<RootHandler />} />
              <Route path="/products" element={<ProductsPage />} />
              <Route path="/products/:slug" element={<ProductDetailPage />} />
              <Route path="/features" element={<FeaturesPage />} />
              <Route path="/pricing" element={<PricingPage />} />
              <Route path="/demo" element={<LiveDemosPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/security" element={<SecurityPage />} />
              <Route path="/privacy" element={<LegalPage />} />
              <Route path="/terms" element={<LegalPage />} />
              <Route path="/refund-policy" element={<LegalPage />} />
            </Route>

            {/* Storefront Dining & Ordering Routes (Wrapped in StorefrontLayout) */}
            <Route element={<StorefrontLayout />}>
              <Route path="/menu" element={<MenuRouteWrapper />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/cart" element={<CartPage />} />
              <Route path="/checkout" element={<CheckoutPage />} />
              <Route path="/bill" element={<BillPage />} />
              <Route path="/offers" element={<OffersPage />} />
              <Route path="/gallery" element={<GalleryPage />} />
              <Route path="/receipt" element={<ReceiptPage />} />
              <Route path="/receipt/:orderId" element={<ReceiptPage />} />
              <Route path="/orders" element={<OrdersPage />} />
              <Route path="/order-confirm/:orderId" element={<OrderConfirmPage />} />
              <Route path="/track/:orderId" element={<TrackOrderPage />} />
              <Route path="/unsubscribe" element={<UnsubscribePage />} />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </ChunkErrorBoundary>

      {/* Global Analytics & Toast Notifications */}
      {typeof window !== 'undefined' && !['localhost', '127.0.0.1'].includes(window.location.hostname) && (
        <>
          <Analytics />
          <SpeedInsights dsn="CmYU8C4o7QrHziabP83DyQ2CEd" />
        </>
      )}

      <Toaster
        position="top-center"
        containerStyle={{ top: 72, zIndex: 70 }}
        toastOptions={{
          duration: 2800,
          style: {
            background: 'var(--text-primary, #17251F)',
            color: '#FFFFFF',
            border: '1px solid var(--border, #E2EAE5)',
            borderRadius: '12px',
            fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif',
            fontSize: '13px',
            fontWeight: 500,
            padding: '10px 14px',
            maxWidth: '400px',
            boxShadow: '0 8px 24px -4px rgba(15, 23, 20, 0.22)',
          },
          success: { iconTheme: { primary: 'var(--secondary, #12A878)', secondary: '#FFFFFF' } },
          error: { iconTheme: { primary: 'var(--danger, #DC2626)', secondary: '#FFFFFF' } },
        }}
      />
    </BrowserRouter>
  );
}
