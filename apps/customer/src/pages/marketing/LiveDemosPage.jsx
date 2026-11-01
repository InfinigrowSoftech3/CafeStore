import { Link } from 'react-router-dom';
import {
  ExternalLink,
  Smartphone,
  Monitor,
  ChefHat,
  LayoutDashboard,
  CheckCircle2,
  KeyRound,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Zap
} from 'lucide-react';
import {
  QrOrderingMockup,
  PosRegisterMockup,
  KdsTicketMockup,
  ManagementDashboardMockup,
} from '../../components/marketing/InteractiveProductMockup';

export default function LiveDemosPage() {
  const demos = [
    {
      id: 'qr-ordering',
      name: 'Customer QR Menu',
      role: 'Guest Ordering Experience',
      eyebrow: 'PRODUCT DEMO 01',
      description:
        'Experience what your guests see on their mobile phones. Point camera, scan table token, browse categorized dishes with dietary filters, customize ingredients, and see instant order dispatch.',
      capabilities: [
        'Zero app installation — instant load in Safari / Chrome',
        'Dietary tags: Veg, Vegan, Gluten-free & Jain filters',
        'Dynamic modifiers for milk, sweetener, and toppings',
        'Direct UPI (GPay, PhonePe) and cash-at-counter options',
        'Live order status tracking screen from prep to served',
      ],
      url: 'https://cafestore-customer.vercel.app/menu?cafe=brewhaus',
      buttonText: 'Launch Guest QR Menu',
      accessType: 'Instant Public Access · No Login Needed',
      badge: 'Guest Touchpoint',
      component: <QrOrderingMockup />,
    },
    {
      id: 'pos-register',
      name: 'Counter POS Terminal',
      role: 'Cashier & Floor Billing',
      eyebrow: 'PRODUCT DEMO 02',
      description:
        'Test lightning-fast counter order entry. Punch orders in under three taps, manage held tabs for dine-in tables, split bills, and print thermal KOT tickets.',
      capabilities: [
        'Sub-second item search and instant numeric keypad',
        'Floor map table management with live occupancy colors',
        'Park open bills and add follow-up orders seamlessly',
        'Offline billing resilience with automatic cloud sync',
        'Thermal printer integration (ESC/POS 58mm / 80mm)',
      ],
      url: 'https://cafestore-pos.vercel.app/',
      buttonText: 'Launch Counter POS',
      accessType: '1-Click Cashier Demo Login Available',
      credentials: 'Demo credentials provided on the POS login page',
      badge: 'Floor Staff',
      component: <PosRegisterMockup />,
    },
    {
      id: 'kds-screen',
      name: 'Kitchen Display System (KDS)',
      role: 'Live Kitchen Expeditor',
      eyebrow: 'PRODUCT DEMO 03',
      description:
        'Observe how orders appear to your kitchen brigade. Incoming tickets stream in real time over WebSockets with color-coded preparation timers and 1-tap bump completions.',
      capabilities: [
        'Color urgency: Green (<5m), Amber (5-10m), Red (>10m)',
        'Audio chime alert on incoming orders',
        'Special chef preparation notes and modifier highlights',
        'Bump items individually or complete entire table tickets',
        'Optimized for touchscreens and wall monitors',
      ],
      url: 'https://cafestore-kds.vercel.app/',
      buttonText: 'Launch Kitchen Display',
      accessType: 'Live Kitchen Stream Active',
      badge: 'Kitchen Brigade',
      component: <KdsTicketMockup />,
    },
    {
      id: 'admin-console',
      name: 'Admin & Business Console',
      role: 'Owner & Back-Office HQ',
      eyebrow: 'PRODUCT DEMO 04',
      description:
        'Complete administrative command center. Monitor real-time gross sales, configure recipes and ingredient inventory auto-deductions, manage staff PINs, and review GST invoices.',
      capabilities: [
        'Live sales dashboard and hourly rush heatmaps',
        'Inventory master with automated recipe deduction',
        'Staff role-based access control and manager PIN overrides',
        'Indian GST invoice configuration (CGST/SGST/IGST)',
        'Multi-outlet menu synchronization and branch reports',
      ],
      url: 'https://cafestore-admin.vercel.app/',
      buttonText: 'Launch Admin Console',
      accessType: 'Explore Back-Office Controls',
      credentials: 'Login or create a free test account in 30 seconds',
      badge: 'Owner / HQ',
      component: <ManagementDashboardMockup />,
    },
  ];

  return (
    <div className="w-full bg-[#F5F2E9]">
      {/* Hero Header */}
      <section className="pt-32 pb-16 px-6 lg:px-8 border-b border-[#252A27]/10 bg-white">
        <div className="max-w-site mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#193C32]/5 border border-[#193C32]/10 mb-6">
            <span className="w-2 h-2 rounded-full bg-[#C47B51]" />
            <span className="text-xs font-semibold tracking-wider uppercase text-[#193C32]">Interactive Product Demos</span>
          </div>
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-sora font-bold text-[#193C32] tracking-tight max-w-3xl mx-auto leading-[1.15]">
            Test the real applications. Live in your browser.
          </h1>
          <p className="mt-6 text-lg md:text-xl text-[#252A27]/80 max-w-2xl mx-auto leading-relaxed">
            Every Infinidine application is live and accessible. Test the guest menu, punch test tickets on the POS, inspect the kitchen queue, and explore the admin dashboard.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <a
              href="https://cafestore-admin.vercel.app/signup"
              target="_blank"
              rel="noopener noreferrer"
              className="px-6 py-3.5 rounded-lg bg-[#193C32] text-white text-sm font-semibold hover:bg-[#193C32]/90 transition shadow-xs"
            >
              Create Free Trial Account
            </a>
            <Link
              to="/contact"
              className="px-6 py-3.5 rounded-lg border border-[#252A27]/20 bg-transparent text-[#252A27] text-sm font-semibold hover:bg-[#F5F2E9] transition"
            >
              Book a Guided Walkthrough
            </Link>
          </div>
        </div>
      </section>

      {/* Demo Showcases */}
      <section className="py-20 px-6 lg:px-8 max-w-site mx-auto space-y-24">
        {demos.map((demo, index) => {
          const isReversed = index % 2 !== 0;

          return (
            <div
              key={demo.id}
              id={demo.id}
              className={`flex flex-col lg:items-center gap-12 ${
                isReversed ? 'lg:flex-row-reverse' : 'lg:flex-row'
              }`}
            >
              {/* Product Info Left/Right */}
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-3">
                  <span className="text-xs font-bold font-inter tracking-wider text-[#C47B51] uppercase">
                    {demo.eyebrow}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-md bg-[#193C32]/10 text-[#193C32] text-[11px] font-semibold">
                    {demo.badge}
                  </span>
                </div>

                <h2 className="text-3xl md:text-4xl font-sora font-bold text-[#193C32] tracking-tight">
                  {demo.name}
                </h2>
                <div className="text-sm font-medium text-[#252A27]/70 mt-1 mb-4">
                  {demo.role}
                </div>

                <p className="text-base text-[#252A27]/80 leading-relaxed mb-6">
                  {demo.description}
                </p>

                {/* Capabilities list */}
                <div className="space-y-2.5 mb-8">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#193C32]">
                    Key Capabilities
                  </div>
                  {demo.capabilities.map((cap, cIdx) => (
                    <div key={cIdx} className="flex items-start gap-2.5 text-sm text-[#252A27]/80">
                      <CheckCircle2 className="w-4 h-4 text-[#193C32] shrink-0 mt-0.5" />
                      <span>{cap}</span>
                    </div>
                  ))}
                </div>

                {/* Access note */}
                <div className="p-3.5 rounded-lg bg-white border border-[#252A27]/10 mb-6 text-xs text-[#252A27]/75 flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#C47B51] shrink-0" />
                  <span>{demo.accessType}</span>
                </div>

                {/* Launch Action */}
                <div className="flex flex-wrap items-center gap-4">
                  <a
                    href={demo.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#193C32] text-white text-sm font-semibold hover:bg-[#193C32]/90 transition shadow-xs"
                  >
                    <span>{demo.buttonText}</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                  <Link
                    to="/contact"
                    className="text-xs font-semibold text-[#193C32] hover:underline"
                  >
                    Request custom walkthrough →
                  </Link>
                </div>
              </div>

              {/* Product Recreated UI Preview Right/Left */}
              <div className="flex-1 w-full max-w-xl mx-auto flex items-center justify-center p-4 bg-white/60 rounded-2xl border border-[#252A27]/10 shadow-xs">
                {demo.component}
              </div>
            </div>
          );
        })}
      </section>

      {/* Guided Walkthrough Callout */}
      <section className="py-20 px-6 lg:px-8 border-t border-[#252A27]/10 bg-white">
        <div className="max-w-site mx-auto rounded-2xl bg-[#193C32] text-white p-8 md:p-12 flex flex-col lg:flex-row items-center justify-between gap-8 shadow-sm">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-[#A7B6A6] text-xs font-semibold mb-4">
              <Sparkles className="w-3.5 h-3.5 text-[#C47B51]" />
              <span>Tailored Consultation</span>
            </div>
            <h2 className="text-3xl font-sora font-bold tracking-tight">
              Prefer a guided demo with our hospitality specialist?
            </h2>
            <p className="mt-3 text-sm md:text-base text-[#A7B6A6] leading-relaxed">
              In 20 minutes, we’ll review your café’s layout, menu structure, kitchen flow, and show you exactly how Infinidine reduces ticket times and eliminates food waste.
            </p>
          </div>
          <div className="shrink-0 flex flex-col sm:flex-row gap-4 w-full sm:w-auto">
            <Link
              to="/contact"
              className="px-8 py-4 rounded-lg bg-[#C47B51] text-white text-sm font-semibold hover:bg-[#C47B51]/90 transition text-center shadow-xs"
            >
              Book a 1-on-1 Walkthrough
            </Link>
            <a
              href="https://cafestore-admin.vercel.app/signup"
              target="_blank"
              rel="noopener noreferrer"
              className="px-8 py-4 rounded-lg border border-white/20 text-white text-sm font-semibold hover:bg-white/10 transition text-center"
            >
              Start Free Trial
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
