import { useParams, Link, Navigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import {
  QrCode,
  Store,
  ChefHat,
  BarChart3,
  CheckCircle2,
  ArrowRight,
  ExternalLink,
  ShieldCheck,
  Check,
  ArrowLeft,
} from 'lucide-react';
import {
  QrOrderingMockup,
  PosRegisterMockup,
  KdsTicketMockup,
  ManagementDashboardMockup,
} from '../../components/marketing/InteractiveProductMockup';
import CtaBanner from '../../components/marketing/CtaBanner';

const PRODUCT_DATA = {
  'qr-ordering': {
    title: 'INFINIDINE QR Ordering',
    badge: 'Guest Experience & Tables',
    tagline: 'Empower guests to order & pay in under 45 seconds directly from their table.',
    summary: 'The modern guest expects immediacy. Infinidine QR ordering eliminates wait times, provides high-resolution imagery and allergen transparency, and routes validated orders to the kitchen instantly.',
    mockup: QrOrderingMockup,
    demoLink: 'https://cafestore-customer.vercel.app/menu?cafe=brewhaus',
    hardware: 'Zero hardware required. Runs on guest mobile browsers (iOS Safari, Android Chrome).',
    specs: [
      { name: 'Architecture', val: 'Progressive Web App (PWA) with client-side offline token storage' },
      { name: 'Payments', val: 'Direct Razorpay gateway integration (UPI, QR, Cards, Netbanking)' },
      { name: 'Modifiers', val: 'Dynamic multi-tiered modifiers (Milk choice, Sweetness, Roasts, Add-ons)' },
      { name: 'Dietary Filters', val: 'Vegetarian, Vegan, Gluten-free, Chef recommendations' },
      { name: 'Tracking', val: 'Real-time WebSocket / polling order state synchronization' },
    ],
    faqs: [
      { q: 'Can guests still pay with cash at the counter?', a: 'Yes. Guests can select Cash at Counter or Pay Online via UPI/Card.' },
      { q: 'How do table QR codes prevent fraudulent off-premise orders?', a: 'Each table QR code incorporates an encrypted table token that validates proximity and active table session state.' },
    ],
  },
  'pos': {
    title: 'INFINIDINE POS Register',
    badge: 'Front-Of-House & Register',
    tagline: 'Lightning-fast counter terminal with offline resilience and split tender.',
    summary: 'Built specifically for the rhythm of specialty coffee bars and fast-casual dining. Rapid item selection, customizable quick keys, held orders, and continuous operation during internet dropouts.',
    mockup: PosRegisterMockup,
    demoLink: 'https://cafestore-pos.vercel.app',
    hardware: 'Compatible with standard touch monitors, Windows laptops, iPads, Android tablets, and ESC/POS thermal printers.',
    specs: [
      { name: 'Input Speed', val: 'Under 3 taps to tender a standard beverage order' },
      { name: 'Offline Engine', val: 'Local IndexedDB order caching with automatic cloud sync' },
      { name: 'Split Tender', val: 'Split across Cash, UPI, Card, and Store Credit' },
      { name: 'Held Bills', val: 'Hold up to 20 simultaneous bills with customer labels' },
      { name: 'Permissions', val: 'Cashier discount limit enforcement with Manager PIN override' },
    ],
    faqs: [
      { q: 'What happens if our Wi-Fi goes down during service?', a: 'The POS automatically enters offline mode. Cashiers continue taking orders and printing receipts. When internet restores, all orders sync automatically.' },
      { q: 'Does it support barcode scanners and kitchen printers?', a: 'Yes. Standard USB and Bluetooth HID barcode scanners and 80mm ESC/POS thermal printers are supported out of the box.' },
    ],
  },
  'kds': {
    title: 'INFINIDINE Kitchen Display',
    badge: 'Kitchen Flow & Back-Of-House',
    tagline: 'Real-time digital ticket stream with prep timers and audio chimes.',
    summary: 'Eliminate lost chits and order confusion. Kitchen staff receive tickets the moment they are placed, view live elapsed timers, and mark courses or orders complete with single-tap bump actions.',
    mockup: KdsTicketMockup,
    demoLink: 'https://cafestore-kds.vercel.app',
    hardware: 'Any standard 10-inch or larger tablet, Android TV, iPad, or touch monitor.',
    specs: [
      { name: 'Dispatch Latency', val: 'Sub-second real-time ticket arrival via live event streams' },
      { name: 'Timers', val: 'Live prep countdown with progressive color threshold alerts' },
      { name: 'Station Routing', val: 'Filter tickets by preparation station (e.g., Espresso Bar vs Hot Grill)' },
      { name: 'Allergy Alerts', val: 'High-contrast special instruction banners' },
      { name: 'Audit', val: 'Average preparation time metrics tracked per dish and shift' },
    ],
    faqs: [
      { q: 'Can we run multiple kitchen screens in different stations?', a: 'Yes. You can filter KDS screens by station category so the espresso bar only sees beverages while the kitchen only sees hot food.' },
      { q: 'Does it make a sound when an order comes in?', a: 'Yes. Configurable audio chimes alert kitchen staff immediately upon ticket arrival.' },
    ],
  },
  'management': {
    title: 'INFINIDINE Management Hub',
    badge: 'Owner Hub & Multi-Outlet',
    tagline: 'Complete financial visibility, recipe tracking, and multi-outlet controls.',
    summary: 'The centralized back office for single café owners and growing restaurant chains. Control menus, track ingredient consumption per recipe, audit staff roles, and generate Indian GST compliant tax ledgers.',
    mockup: ManagementDashboardMockup,
    demoLink: 'https://cafestore-admin.vercel.app',
    hardware: 'Web-based accessible on any desktop, laptop, or tablet browser.',
    specs: [
      { name: 'Recipe Inventory', val: 'Ingredient deductions calculated down to grams and millilitres' },
      { name: 'GST Engine', val: 'Automatic CGST (2.5%), SGST (2.5%), IGST, and B2B GSTIN invoices' },
      { name: 'Multi-Outlet', val: 'Centralized catalog with outlet-level stock and pricing overrides' },
      { name: 'Security', val: 'Granular RBAC (Cashier, Barista, Manager, Owner, Superadmin)' },
      { name: 'Export', val: 'One-click CSV/JSON export for monthly accounting and GSTR filing' },
    ],
    faqs: [
      { q: 'Can we manage multiple café locations under one account?', a: 'Yes. The Pro plan supports 2 outlets, and Enterprise supports up to 10 outlets with consolidated and branch-level analytics.' },
      { q: 'How does recipe inventory deduction work?', a: 'When an item like Flat White is sold, the system automatically deducts 18g coffee beans and 180ml oat milk from current stock.' },
    ],
  },
};

export default function ProductDetailPage() {
  const { slug } = useParams();
  const product = PRODUCT_DATA[slug];

  if (!product) {
    return <Navigate to="/products" replace />;
  }

  const MockupComponent = product.mockup;

  return (
    <>
      <Helmet>
        <title>{product.title} — INFINIDINE Hospitality OS</title>
        <meta name="description" content={product.summary} />
      </Helmet>

      <div className="py-12 lg:py-20 bg-[#F5F2E9]">
        <div className="max-w-site mx-auto px-4 sm:px-6 lg:px-8 space-y-16 lg:space-y-24">
          {/* Breadcrumb Navigation */}
          <div className="flex items-center gap-2 text-xs text-[#69726E]">
            <Link to="/products" className="hover:text-[#193C32] font-medium flex items-center gap-1">
              <ArrowLeft size={13} />
              <span>All Products</span>
            </Link>
            <span>/</span>
            <span className="font-semibold text-[#193C32]">{product.title}</span>
          </div>

          {/* Product Overview Hero */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-[#193C32] text-[#F5F2E9] text-xs font-bold uppercase tracking-wider">
                <span>{product.badge}</span>
              </div>

              <h1 className="text-3xl sm:text-4xl font-sora font-extrabold text-[#193C32] leading-tight">
                {product.title}
              </h1>

              <p className="text-base sm:text-lg font-semibold text-[#C47B51]">
                {product.tagline}
              </p>

              <p className="text-sm sm:text-base text-[#252A27]/80 leading-relaxed">
                {product.summary}
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <a
                  href={product.demoLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-[#FFFFFF] bg-[#C47B51] hover:bg-[#B0653B] transition-all shadow-copper"
                >
                  <span>Launch Live Demo</span>
                  <ExternalLink size={14} />
                </a>

                <Link
                  to="/contact"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-[#193C32] bg-[#FFFFFF] border border-[#A7B6A6]/40 hover:bg-[#FAF8F3] transition-all"
                >
                  <span>Request Custom Demo</span>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6 flex justify-center">
              <div className="p-6 rounded-2xl bg-[#FFFFFF] border border-[#A7B6A6]/30 shadow-card w-full flex justify-center">
                <MockupComponent />
              </div>
            </div>
          </div>

          {/* Technical Specifications Matrix */}
          <div className="p-8 rounded-2xl bg-[#FFFFFF] border border-[#A7B6A6]/30 shadow-card space-y-6">
            <div className="border-b border-[#F5F2E9] pb-4">
              <span className="text-xs font-bold uppercase tracking-wider text-[#C47B51]">
                Technical Architecture
              </span>
              <h2 className="text-2xl font-sora font-bold text-[#193C32] mt-1">
                System Specifications &amp; Compatibility
              </h2>
            </div>

            <div className="p-4 rounded-xl bg-[#FAF8F3] border border-[#A7B6A6]/20 text-xs sm:text-sm text-[#252A27]">
              <strong>Hardware Compatibility:</strong> {product.hardware}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {product.specs.map((spec) => (
                <div key={spec.name} className="p-4 rounded-xl border border-[#E5E0D5] bg-[#FFFFFF] space-y-1">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#193C32]">
                    {spec.name}
                  </div>
                  <div className="text-xs sm:text-sm text-[#252A27]/80 leading-snug">
                    {spec.val}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Product Specific FAQs */}
          <div className="space-y-6 max-w-3xl mx-auto">
            <div className="text-center space-y-2">
              <h3 className="text-2xl font-sora font-bold text-[#193C32]">
                Frequently Asked About {product.title}
              </h3>
            </div>
            <div className="space-y-3">
              {product.faqs.map((faq) => (
                <div key={faq.q} className="p-5 rounded-xl border border-[#A7B6A6]/30 bg-[#FFFFFF] space-y-2">
                  <h4 className="text-sm font-sora font-bold text-[#193C32]">{faq.q}</h4>
                  <p className="text-xs sm:text-sm text-[#252A27]/80 leading-relaxed">{faq.a}</p>
                </div>
              ))}
            </div>
          </div>

          <CtaBanner />
        </div>
      </div>
    </>
  );
}
