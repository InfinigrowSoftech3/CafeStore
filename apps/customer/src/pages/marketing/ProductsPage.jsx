import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import {
  QrCode,
  Store,
  ChefHat,
  BarChart3,
  CheckCircle2,
  ArrowRight,
  ExternalLink,
  ShieldCheck,
  Zap,
  Smartphone,
  Cpu,
  Layers,
} from 'lucide-react';
import {
  QrOrderingMockup,
  PosRegisterMockup,
  KdsTicketMockup,
  ManagementDashboardMockup,
} from '../../components/marketing/InteractiveProductMockup';
import CtaBanner from '../../components/marketing/CtaBanner';

const PRODUCTS = [
  {
    id: 'qr-ordering',
    slug: '/products/qr-ordering',
    badge: 'Guest Experience & Tables',
    title: 'INFINIDINE QR Ordering',
    headline: 'Frictionless table ordering directly from the guest’s smartphone.',
    desc: 'Empower guests to browse high-resolution dishes, view dietary tags, customize ingredients, and pay directly via UPI. Completely web-based—zero app download required.',
    mockup: QrOrderingMockup,
    demoLink: '/demo#qr-ordering',
    liveLink: 'https://cafestore-customer.vercel.app/menu?cafe=brewhaus',
    benefits: [
      'Increase table turnover by 28% during peak lunch and dinner rushes',
      'Boost average order value with automated modifier & pairing prompts',
      'Eliminate guest frustration caused by delayed server attention',
      'Support multilingual guests with clear allergen & dietary indicators',
    ],
    features: [
      'Table-specific QR code generation and print layouts',
      'Mobile-first responsive guest ordering storefront',
      'Menu categories, search, and veg/non-veg dietary filters',
      'Item customizations, milk choices, sweetness levels & add-ons',
      'Razorpay payment gateway supporting UPI, Cards, Netbanking',
      'Live real-time order status tracking with prep countdown',
      'Customer order history and digital GST bill receipt',
    ],
  },
  {
    id: 'pos',
    slug: '/products/pos',
    badge: 'Front-Of-House & Register',
    title: 'INFINIDINE POS',
    headline: 'Lightning-fast counter ordering engineered for peak coffee rushes.',
    desc: 'The mission-critical counter terminal built for baristas and cashiers. Handles rapid product search, held tickets, split payments, and continues operating without pause when internet disconnects.',
    mockup: PosRegisterMockup,
    demoLink: '/demo#pos',
    liveLink: 'https://cafestore-pos.vercel.app',
    benefits: [
      'Punch orders in less than 3 taps with categorized quick grids',
      'Zero downtime with background offline order caching and sync',
      'Accurate cash drawer reconciliation with cashier shift handovers',
      'Instant thermal receipt printing via ESC/POS USB or LAN printers',
    ],
    features: [
      'Fast counter ordering with customizable favorite shortcuts',
      'Real-time product and SKU search with category filters',
      'Multi-ticket held bills for queued customers stepping aside',
      'Split tender payments (Cash, UPI, Credit Card, Vouchers)',
      'Offline ordering with automated queue synchronization',
      'Discount authorization with cashier limits & manager PIN overrides',
      'Direct thermal kitchen slip & receipt printing support',
    ],
  },
  {
    id: 'kds',
    slug: '/products/kds',
    badge: 'Kitchen Flow & Back-Of-House',
    title: 'INFINIDINE KDS',
    headline: 'Real-time kitchen tickets with preparation timers & audio alerts.',
    desc: 'Replace chaotic paper kitchen chits with digital ticket screens. Baristas and chefs receive order notifications instantly, monitor live preparation times, and prioritize tickets effectively.',
    mockup: KdsTicketMockup,
    demoLink: '/demo#kds',
    liveLink: 'https://cafestore-kds.vercel.app',
    benefits: [
      'Zero lost tickets or grease-stained unreadable orders',
      'Color-coded timers highlight orders approaching service thresholds',
      'Clear special notes prevent costly food waste from order errors',
      'Audio chimes alert kitchen staff immediately upon new ticket arrival',
    ],
    features: [
      'Real-time digital kitchen order tickets with table numbers',
      'Live preparation timers with progressive color alerts',
      'Prominent customer special instructions & allergy notices',
      'Audible chime notifications on incoming ticket dispatch',
      'Item-level checkbox bump & order status updates (Prep / Ready)',
      'Station and course routing (Coffee bar vs Hot kitchen)',
      'Recall history for recently completed order tickets',
    ],
  },
  {
    id: 'management',
    slug: '/products/management',
    badge: 'Owner Hub & Multi-Outlet',
    title: 'INFINIDINE Management',
    headline: 'Complete business visibility, recipes, inventory & GST billing.',
    desc: 'The central brain of your café enterprise. Maintain menu items across outlets, track ingredient consumption per beverage, audit staff roles, and generate compliant Indian GST reports.',
    mockup: ManagementDashboardMockup,
    demoLink: '/demo#management',
    liveLink: 'https://cafestore-admin.vercel.app',
    benefits: [
      'Know your exact food cost percentage per menu item',
      'Prevent employee shrinkage with audit trails and role locks',
      'Eliminate monthly accounting headaches with one-click GST exports',
      'Compare outlet performance across your growing café footprint',
    ],
    features: [
      'Centralized menu editor with category sorting & pricing controls',
      'Visual floor planner & table layout configuration',
      'Role-based staff accounts with granular permission matrices',
      'Gram & millilitre recipe ingredient deduction engine',
      'Low stock automated reorder alerts & supplier records',
      'Daily expense tracking, petty cash logging & purchase orders',
      'CGST, SGST, IGST tax breakdown & B2B GSTIN tax invoicing',
      'Multi-outlet franchise performance dashboard & consolidation',
    ],
  },
];

export default function ProductsPage() {
  return (
    <>
      <Helmet>
        <title>Products Suite — INFINIDINE Hospitality Operating System</title>
        <meta
          name="description"
          content="Explore the 4 specialized products powering modern cafés: QR Table Ordering, POS Counter Register, Kitchen Display System (KDS), and Multi-Outlet Management Hub."
        />
        <link rel="canonical" href="https://infinidine.vercel.app/products" />
      </Helmet>

      <div className="py-12 lg:py-20 bg-[#F5F2E9]">
        <div className="max-w-site mx-auto px-4 sm:px-6 lg:px-8 space-y-20 lg:space-y-28">
          {/* Page Hero Header */}
          <div className="max-w-3xl mx-auto text-center space-y-4">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#193C32]/8 text-[#193C32] text-xs font-semibold uppercase tracking-wider">
              <Layers size={13} className="text-[#C47B51]" />
              <span>INFINIDINE PRODUCT PLATFORM</span>
            </div>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-sora font-extrabold text-[#193C32] tracking-tight leading-tight">
              Crafted for hospitality speed.<br />
              <span className="text-[#C47B51]">Connected in real time.</span>
            </h1>
            <p className="text-base sm:text-lg text-[#252A27]/80 leading-relaxed font-inter">
              Unlike generic retail software retrofitted for food service, Infinidine was designed from day one around the rhythm and demands of modern cafés.
            </p>
          </div>

          {/* 4 Alternating Product Showcases */}
          <div className="space-y-24 lg:space-y-32">
            {PRODUCTS.map((prod, idx) => {
              const isEven = idx % 2 === 1;
              const MockupComponent = prod.mockup;

              return (
                <div
                  key={prod.id}
                  id={prod.id}
                  className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center scroll-mt-24"
                >
                  {/* Text Column */}
                  <div className={`lg:col-span-6 space-y-6 ${isEven ? 'order-1 lg:order-2' : ''}`}>
                    <div className="space-y-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#C47B51]">
                        {prod.badge}
                      </span>
                      <h2 className="text-2xl sm:text-3xl font-sora font-bold text-[#193C32]">
                        {prod.title}
                      </h2>
                      <p className="text-sm sm:text-base font-semibold text-[#193C32]/90 leading-snug">
                        {prod.headline}
                      </p>
                    </div>

                    <p className="text-xs sm:text-sm text-[#252A27]/80 leading-relaxed">
                      {prod.desc}
                    </p>

                    {/* Key Benefits */}
                    <div className="space-y-2 pt-1">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#193C32]">
                        Operational Benefits:
                      </span>
                      <div className="space-y-1.5">
                        {prod.benefits.map((b) => (
                          <div key={b} className="flex items-start gap-2 text-xs text-[#252A27]">
                            <Zap size={14} className="text-[#C47B51] mt-0.5 flex-shrink-0" />
                            <span>{b}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Feature Matrix */}
                    <div className="space-y-2 pt-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#193C32]">
                        Included Capabilities:
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#252A27]">
                        {prod.features.map((f) => (
                          <div key={f} className="flex items-start gap-2">
                            <CheckCircle2 size={13} className="text-[#193C32] mt-0.5 flex-shrink-0" />
                            <span>{f}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* CTAs */}
                    <div className="pt-3 flex flex-wrap items-center gap-3">
                      <a
                        href={prod.liveLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold text-[#FFFFFF] bg-[#193C32] hover:bg-[#2A5C4D] transition-all shadow-subtle"
                      >
                        <span>Launch Live Demo</span>
                        <ExternalLink size={13} />
                      </a>

                      <Link
                        to={prod.slug}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold text-[#193C32] bg-[#FFFFFF] border border-[#A7B6A6]/40 hover:bg-[#FAF8F3] transition-all"
                      >
                        <span>Product Specification</span>
                        <ArrowRight size={14} className="text-[#C47B51]" />
                      </Link>
                    </div>
                  </div>

                  {/* Mockup Column */}
                  <div className={`lg:col-span-6 flex justify-center ${isEven ? 'order-2 lg:order-1' : ''}`}>
                    <div className="p-4 sm:p-6 rounded-2xl bg-[#FFFFFF] border border-[#A7B6A6]/30 shadow-card w-full flex justify-center">
                      <MockupComponent />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Guided Demo Final CTA */}
          <div className="rounded-2xl bg-[#193C32] text-[#F5F2E9] p-8 sm:p-12 text-center space-y-6">
            <span className="text-xs font-bold uppercase tracking-wider text-[#C47B51]">
              Personalized Walkthrough
            </span>
            <h3 className="text-2xl sm:text-3xl font-sora font-extrabold text-[#F5F2E9]">
              Want a guided walkthrough for your café setup?
            </h3>
            <p className="text-sm sm:text-base text-[#A7B6A6] max-w-xl mx-auto leading-relaxed">
              Our hospitality product engineers will set up your menu categories, table QR codes, and demonstrate POS synchronization over a 20-minute video session.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                to="/contact"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg text-sm font-semibold text-[#FFFFFF] bg-[#C47B51] hover:bg-[#B0653B] transition-all shadow-copper"
              >
                <span>Book a Guided Demo Session</span>
                <ArrowRight size={15} />
              </Link>
              <Link
                to="/demo"
                className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg text-sm font-semibold text-[#F5F2E9] border border-[#A7B6A6]/40 hover:bg-[#2A5C4D]"
              >
                <span>Browse Interactive Demos</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
