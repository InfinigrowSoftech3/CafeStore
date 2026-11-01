import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  QrCode,
  Smartphone,
  CreditCard,
  Clock,
  Receipt,
  LayoutGrid,
  Monitor,
  Flame,
  Users,
  Layers,
  Package,
  TrendingUp,
  FileSpreadsheet,
  Building2,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  Zap,
  Split,
  ChefHat,
  Search,
  Bell,
  Coins
} from 'lucide-react';

export default function FeaturesPage() {
  const [activeTab, setActiveTab] = useState('guest-experience');

  const navLinks = [
    { id: 'guest-experience', label: 'Guest Experience' },
    { id: 'cafe-operations', label: 'Café Operations' },
    { id: 'business-management', label: 'Business & Inventory' },
    { id: 'india-ready', label: 'India-Ready Compliance' },
    { id: 'feature-matrix', label: 'Capability Matrix' },
  ];

  const scrollToSection = (id) => {
    setActiveTab(id);
    const element = document.getElementById(id);
    if (element) {
      const yOffset = -100;
      const y = element.getBoundingClientRect().top + window.pageYOffset + yOffset;
      window.scrollTo({ top: y, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    const handleScroll = () => {
      const sections = navLinks.map(link => document.getElementById(link.id));
      const scrollPos = window.scrollY + 140;

      for (let i = sections.length - 1; i >= 0; i--) {
        const section = sections[i];
        if (section && section.offsetTop <= scrollPos) {
          setActiveTab(navLinks[i].id);
          break;
        }
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div className="w-full bg-[#F5F2E9]">
      {/* Hero Header */}
      <section className="pt-32 pb-16 px-6 lg:px-8 border-b border-[#252A27]/10 bg-white">
        <div className="max-w-site mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#193C32]/5 border border-[#193C32]/10 mb-6">
            <span className="w-2 h-2 rounded-full bg-[#C47B51]" />
            <span className="text-xs font-semibold tracking-wider uppercase text-[#193C32]">Comprehensive Capabilities</span>
          </div>
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-sora font-bold text-[#193C32] tracking-tight max-w-4xl mx-auto leading-[1.15]">
            Engineered for every touchpoint of your café service.
          </h1>
          <p className="mt-6 text-lg md:text-xl text-[#252A27]/80 max-w-2xl mx-auto leading-relaxed">
            From table QR scans and high-speed counter POS to kitchen order dispatch, automated recipe inventory, and multi-outlet GST reporting.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <a
              href="https://cafestore-admin.vercel.app/signup"
              target="_blank"
              rel="noopener noreferrer"
              className="px-6 py-3.5 rounded-lg bg-[#193C32] text-white text-sm font-semibold hover:bg-[#193C32]/90 transition shadow-xs"
            >
              Start 14-Day Free Trial
            </a>
            <Link
              to="/demo"
              className="px-6 py-3.5 rounded-lg border border-[#252A27]/20 bg-transparent text-[#252A27] text-sm font-semibold hover:bg-[#F5F2E9] transition"
            >
              Explore Live Demos
            </Link>
          </div>
        </div>
      </section>

      {/* Sticky Secondary Anchor Sub-Nav */}
      <div className="sticky top-[73px] z-30 bg-white/95 backdrop-blur-md border-b border-[#252A27]/10 shadow-xs">
        <div className="max-w-site mx-auto px-6 lg:px-8 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-2 py-3 min-w-max">
            {navLinks.map((link) => (
              <button
                key={link.id}
                onClick={() => scrollToSection(link.id)}
                className={`px-4 py-2 rounded-full text-xs font-medium transition whitespace-nowrap ${
                  activeTab === link.id
                    ? 'bg-[#193C32] text-white shadow-xs'
                    : 'text-[#252A27]/70 hover:text-[#193C32] hover:bg-[#F5F2E9]'
                }`}
              >
                {link.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* SECTION 1: Guest Experience */}
      <section id="guest-experience" className="py-20 px-6 lg:px-8 max-w-site mx-auto">
        <div className="mb-12">
          <div className="text-xs font-semibold tracking-wider uppercase text-[#C47B51] mb-2 font-inter">
            Guest Experience Suite
          </div>
          <h2 className="text-3xl md:text-4xl font-sora font-bold text-[#193C32] tracking-tight">
            Frictionless, app-free dining for your customers.
          </h2>
          <p className="mt-3 text-base text-[#252A27]/75 max-w-2xl">
            Give guests the freedom to browse rich photography, customize orders to their exact tastes, and settle the bill instantly from their phone.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Card 1 */}
          <div className="bg-white rounded-xl p-6 border border-[#252A27]/10 shadow-xs flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-lg bg-[#193C32]/5 border border-[#193C32]/10 flex items-center justify-center text-[#193C32] mb-5">
                <QrCode className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-sora font-semibold text-[#193C32] mb-2">
                Table-Specific Dynamic QR Codes
              </h3>
              <p className="text-sm text-[#252A27]/75 leading-relaxed">
                Unique encrypted QR codes assigned to each physical table. Guests point their camera, land instantly on your menu, and the table number is automatically pinned to their order.
              </p>
            </div>
            <ul className="mt-6 pt-4 border-t border-[#252A27]/10 space-y-2 text-xs text-[#252A27]/70">
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Zero app installation or registration needed</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Instant camera-to-browser launch (&lt;1s load)</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Prevents fraudulent remote orders via table tokens</li>
            </ul>
          </div>

          {/* Card 2 */}
          <div className="bg-white rounded-xl p-6 border border-[#252A27]/10 shadow-xs flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-lg bg-[#193C32]/5 border border-[#193C32]/10 flex items-center justify-center text-[#193C32] mb-5">
                <Smartphone className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-sora font-semibold text-[#193C32] mb-2">
                Smart Modifiers & Dietary Filters
              </h3>
              <p className="text-sm text-[#252A27]/75 leading-relaxed">
                Empower diners to specify milk alternatives (Oat, Almond, Soy), espresso roast, sweetness levels, and dietary requirements like Veg, Vegan, Gluten-free, and Jain.
              </p>
            </div>
            <ul className="mt-6 pt-4 border-t border-[#252A27]/10 space-y-2 text-xs text-[#252A27]/70">
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Required vs optional modifier grouping</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Upcharging for premium add-ons</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> High-res dish photography and calorie tags</li>
            </ul>
          </div>

          {/* Card 3 */}
          <div className="bg-white rounded-xl p-6 border border-[#252A27]/10 shadow-xs flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-lg bg-[#193C32]/5 border border-[#193C32]/10 flex items-center justify-center text-[#193C32] mb-5">
                <CreditCard className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-sora font-semibold text-[#193C32] mb-2">
                Native UPI & Online Payments
              </h3>
              <p className="text-sm text-[#252A27]/75 leading-relaxed">
                Direct integration with Razorpay supports instant Google Pay, PhonePe, Paytm, CRED UPI intents, and cards. Customers pay without waiting for the physical EDC machine.
              </p>
            </div>
            <ul className="mt-6 pt-4 border-t border-[#252A27]/10 space-y-2 text-xs text-[#252A27]/70">
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> 1-tap UPI app intent on mobile phones</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Support for Pay at Counter / Cash</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Automated payment confirmation webhook</li>
            </ul>
          </div>

          {/* Card 4 */}
          <div className="bg-white rounded-xl p-6 border border-[#252A27]/10 shadow-xs flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-lg bg-[#193C32]/5 border border-[#193C32]/10 flex items-center justify-center text-[#193C32] mb-5">
                <Clock className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-sora font-semibold text-[#193C32] mb-2">
                Live Turn-by-Turn Order Tracking
              </h3>
              <p className="text-sm text-[#252A27]/75 leading-relaxed">
                Guests watch their ticket move through the kitchen in real time. Eliminates the anxiety of wondering if an order was placed or how long it will take.
              </p>
            </div>
            <ul className="mt-6 pt-4 border-t border-[#252A27]/10 space-y-2 text-xs text-[#252A27]/70">
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Received → Kitchen Cooking → Ready → Served</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Estimated preparation countdown timer</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Web push notification on dish readiness</li>
            </ul>
          </div>

          {/* Card 5 */}
          <div className="bg-white rounded-xl p-6 border border-[#252A27]/10 shadow-xs flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-lg bg-[#193C32]/5 border border-[#193C32]/10 flex items-center justify-center text-[#193C32] mb-5">
                <Receipt className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-sora font-semibold text-[#193C32] mb-2">
                Digital GST Receipts & WhatsApp
              </h3>
              <p className="text-sm text-[#252A27]/75 leading-relaxed">
                Save paper and thermal roll costs. Guests access a permanent digital receipt with full tax break-ups, business GSTIN, and direct download links.
              </p>
            </div>
            <ul className="mt-6 pt-4 border-t border-[#252A27]/10 space-y-2 text-xs text-[#252A27]/70">
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Itemized CGST & SGST percentage breakdown</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Customer GSTIN input for corporate reimbursements</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> WhatsApp receipt forwarding trigger</li>
            </ul>
          </div>

          {/* Card 6 */}
          <div className="bg-white rounded-xl p-6 border border-[#252A27]/10 shadow-xs flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-lg bg-[#193C32]/5 border border-[#193C32]/10 flex items-center justify-center text-[#193C32] mb-5">
                <Users className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-sora font-semibold text-[#193C32] mb-2">
                Guest Profiles & Order Re-ordering
              </h3>
              <p className="text-sm text-[#252A27]/75 leading-relaxed">
                Returning guests can view previous visits and re-order their favorite morning pour-over or pastry with a single tap, fostering repeat footfall.
              </p>
            </div>
            <ul className="mt-6 pt-4 border-t border-[#252A27]/10 space-y-2 text-xs text-[#252A27]/70">
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Past order history preserved per phone number</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Favorite dishes bookmarking</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Post-meal feedback ratings directly to manager</li>
            </ul>
          </div>
        </div>
      </section>

      {/* SECTION 2: Café Operations */}
      <section id="cafe-operations" className="py-20 px-6 lg:px-8 border-t border-[#252A27]/10 bg-white">
        <div className="max-w-site mx-auto">
          <div className="mb-12">
            <div className="text-xs font-semibold tracking-wider uppercase text-[#C47B51] mb-2 font-inter">
              Operations & In-Store Coordination
            </div>
            <h2 className="text-3xl md:text-4xl font-sora font-bold text-[#193C32] tracking-tight">
              Speed, precision, and zero missed orders on the floor.
            </h2>
            <p className="mt-3 text-base text-[#252A27]/75 max-w-2xl">
              Equip your cashiers, baristas, and chefs with unified tools built for peak rush volume.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* POS Register */}
            <div className="bg-[#F5F2E9] rounded-xl p-6 border border-[#252A27]/10 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-lg bg-[#193C32] text-white flex items-center justify-center mb-5">
                  <Monitor className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-sora font-semibold text-[#193C32] mb-2">
                  High-Speed Counter POS
                </h3>
                <p className="text-sm text-[#252A27]/75 leading-relaxed">
                  Engineered for lightning-fast counter service. Punch orders in under 3 taps, search items by name or category, and issue thermal prints in seconds.
                </p>
              </div>
              <ul className="mt-6 pt-4 border-t border-[#252A27]/10 space-y-2 text-xs text-[#252A27]/70">
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> ESC/POS thermal printer support (USB/LAN/Bluetooth)</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Fast SKU search and barcode compatibility</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Works on iPads, Android tablets, and PC browsers</li>
              </ul>
            </div>

            {/* KDS */}
            <div className="bg-[#F5F2E9] rounded-xl p-6 border border-[#252A27]/10 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-lg bg-[#193C32] text-white flex items-center justify-center mb-5">
                  <ChefHat className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-sora font-semibold text-[#193C32] mb-2">
                  Kitchen Display System (KDS)
                </h3>
                <p className="text-sm text-[#252A27]/75 leading-relaxed">
                  Eliminate messy paper tickets. The kitchen screen receives orders live via WebSockets, organizing tickets by prep time and urgency color coding.
                </p>
              </div>
              <ul className="mt-6 pt-4 border-t border-[#252A27]/10 space-y-2 text-xs text-[#252A27]/70">
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Color alerts: Green (&lt;5m), Amber (5-10m), Red (&gt;10m)</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> 1-tap bump to mark item or entire order done</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Clear display of special cooking instructions & modifiers</li>
              </ul>
            </div>

            {/* Table Layout */}
            <div className="bg-[#F5F2E9] rounded-xl p-6 border border-[#252A27]/10 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-lg bg-[#193C32] text-white flex items-center justify-center mb-5">
                  <LayoutGrid className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-sora font-semibold text-[#193C32] mb-2">
                  Interactive Floor & Table Map
                </h3>
                <p className="text-sm text-[#252A27]/75 leading-relaxed">
                  Visual representation of your café layout (Main Hall, Patio, Bar, First Floor). Monitor live table occupancy, ongoing orders, and unpaid bills at a glance.
                </p>
              </div>
              <ul className="mt-6 pt-4 border-t border-[#252A27]/10 space-y-2 text-xs text-[#252A27]/70">
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Color states: Empty, Seated, Bill Requested, Cleaning</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Instant guest re-assignment from Table A to Table B</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Table turnaround duration tracking</li>
              </ul>
            </div>

            {/* Held Orders & Split Bills */}
            <div className="bg-[#F5F2E9] rounded-xl p-6 border border-[#252A27]/10 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-lg bg-[#193C32] text-white flex items-center justify-center mb-5">
                  <Split className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-sora font-semibold text-[#193C32] mb-2">
                  Held Bills & Split Payments
                </h3>
                <p className="text-sm text-[#252A27]/75 leading-relaxed">
                  Dine-in tables often add coffees and desserts across a 2-hour stay. Park open tabs, add dishes continuously, and easily split payment methods at checkout.
                </p>
              </div>
              <ul className="mt-6 pt-4 border-t border-[#252A27]/10 space-y-2 text-xs text-[#252A27]/70">
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Split by custom amounts or equal headcount</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Combine cash + UPI in a single settlement</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> KOT (Kitchen Order Ticket) reprint with 1-click</li>
              </ul>
            </div>

            {/* Offline Resilience */}
            <div className="bg-[#F5F2E9] rounded-xl p-6 border border-[#252A27]/10 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-lg bg-[#193C32] text-white flex items-center justify-center mb-5">
                  <Zap className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-sora font-semibold text-[#193C32] mb-2">
                  Offline Fallback & Cloud Sync
                </h3>
                <p className="text-sm text-[#252A27]/75 leading-relaxed">
                  Never stop serving even when the café broadband drops. Local caching ensures cashiers continue generating bills; data reconciles automatically upon reconnection.
                </p>
              </div>
              <ul className="mt-6 pt-4 border-t border-[#252A27]/10 space-y-2 text-xs text-[#252A27]/70">
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> IndexedDB local storage cache</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Conflict-free queued bill synchronization</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Zero order loss guarantee during network cuts</li>
              </ul>
            </div>

            {/* Staff Roles & PINs */}
            <div className="bg-[#F5F2E9] rounded-xl p-6 border border-[#252A27]/10 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-lg bg-[#193C32] text-white flex items-center justify-center mb-5">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-sora font-semibold text-[#193C32] mb-2">
                  Staff Roles, PINs & Audit Trail
                </h3>
                <p className="text-sm text-[#252A27]/75 leading-relaxed">
                  Safeguard business revenues with precise access control. Assign quick 4-digit PINs for cashiers, waiters, and kitchen crew with strict manager approval workflows.
                </p>
              </div>
              <ul className="mt-6 pt-4 border-t border-[#252A27]/10 space-y-2 text-xs text-[#252A27]/70">
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Manager PIN required for item voids or discounts</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Shift start float and end-of-day drawer count</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Immutable audit log of all voided bills</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: Business & Inventory */}
      <section id="business-management" className="py-20 px-6 lg:px-8 max-w-site mx-auto">
        <div className="mb-12">
          <div className="text-xs font-semibold tracking-wider uppercase text-[#C47B51] mb-2 font-inter">
            Business & Inventory Control
          </div>
          <h2 className="text-3xl md:text-4xl font-sora font-bold text-[#193C32] tracking-tight">
            Stop inventory leakage and master your margins.
          </h2>
          <p className="mt-3 text-base text-[#252A27]/75 max-w-2xl">
            Track ingredients down to the gram, automate vendor re-ordering, and see real gross profit per dish.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Card 1 */}
          <div className="bg-white rounded-xl p-6 border border-[#252A27]/10 shadow-xs flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-lg bg-[#193C32]/5 border border-[#193C32]/10 flex items-center justify-center text-[#193C32] mb-5">
                <Layers className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-sora font-semibold text-[#193C32] mb-2">
                Automatic Recipe Deductions
              </h3>
              <p className="text-sm text-[#252A27]/75 leading-relaxed">
                Connect your menu items to underlying ingredients. When a cappuccino sells, the system automatically deducts 18g espresso beans, 180ml full-cream milk, and 1 paper cup.
              </p>
            </div>
            <ul className="mt-6 pt-4 border-t border-[#252A27]/10 space-y-2 text-xs text-[#252A27]/70">
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Multi-level sub-recipe costing</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Dynamic modifier ingredient adjustments</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Real-time cost-of-goods-sold (COGS) calculation</li>
            </ul>
          </div>

          {/* Card 2 */}
          <div className="bg-white rounded-xl p-6 border border-[#252A27]/10 shadow-xs flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-lg bg-[#193C32]/5 border border-[#193C32]/10 flex items-center justify-center text-[#193C32] mb-5">
                <Package className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-sora font-semibold text-[#193C32] mb-2">
                Supplier POs & Stock Inward
              </h3>
              <p className="text-sm text-[#252A27]/75 leading-relaxed">
                Maintain complete supplier contacts and purchase price histories. Log inward inventory batches with batch expiry dates, invoice numbers, and unit costs.
              </p>
            </div>
            <ul className="mt-6 pt-4 border-t border-[#252A27]/10 space-y-2 text-xs text-[#252A27]/70">
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Automatic purchase order generation</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Low-stock threshold email/WhatsApp alerts</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Wastage & spoilage deduction logging</li>
            </ul>
          </div>

          {/* Card 3 */}
          <div className="bg-white rounded-xl p-6 border border-[#252A27]/10 shadow-xs flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-lg bg-[#193C32]/5 border border-[#193C32]/10 flex items-center justify-center text-[#193C32] mb-5">
                <TrendingUp className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-sora font-semibold text-[#193C32] mb-2">
                Actionable Business Analytics
              </h3>
              <p className="text-sm text-[#252A27]/75 leading-relaxed">
                Make data-informed decisions. Understand your busiest rush hours, identify high-margin stars vs loss leaders, and monitor customer average order value (AOV).
              </p>
            </div>
            <ul className="mt-6 pt-4 border-t border-[#252A27]/10 space-y-2 text-xs text-[#252A27]/70">
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Hourly sales and footfall heatmaps</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Menu engineering quadrant analysis</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Cashier sales contribution reports</li>
            </ul>
          </div>

          {/* Card 4 */}
          <div className="bg-white rounded-xl p-6 border border-[#252A27]/10 shadow-xs flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-lg bg-[#193C32]/5 border border-[#193C32]/10 flex items-center justify-center text-[#193C32] mb-5">
                <Coins className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-sora font-semibold text-[#193C32] mb-2">
                Petty Cash & Expense Tracking
              </h3>
              <p className="text-sm text-[#252A27]/75 leading-relaxed">
                Record day-to-day café operating expenses right in the system: daily ice block purchases, milk top-ups, cleaning supplies, and recurring utility bills.
              </p>
            </div>
            <ul className="mt-6 pt-4 border-t border-[#252A27]/10 space-y-2 text-xs text-[#252A27]/70">
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Custom expense categorization</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Photo receipt upload for expense proof</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Daily Net Cash-in-Hand calculation</li>
            </ul>
          </div>

          {/* Card 5 */}
          <div className="bg-white rounded-xl p-6 border border-[#252A27]/10 shadow-xs flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-lg bg-[#193C32]/5 border border-[#193C32]/10 flex items-center justify-center text-[#193C32] mb-5">
                <Building2 className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-sora font-semibold text-[#193C32] mb-2">
                Multi-Outlet Central Control
              </h3>
              <p className="text-sm text-[#252A27]/75 leading-relaxed">
                Manage multiple café branches from a single unified account. Push seasonal recipes to all outlets or configure outlet-specific pricing and taxes.
              </p>
            </div>
            <ul className="mt-6 pt-4 border-t border-[#252A27]/10 space-y-2 text-xs text-[#252A27]/70">
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Centralized master menu with branch overrides</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Consolidated chain-wide revenue overview</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Inter-store stock transfer logging</li>
            </ul>
          </div>

          {/* Card 6 */}
          <div className="bg-white rounded-xl p-6 border border-[#252A27]/10 shadow-xs flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-lg bg-[#193C32]/5 border border-[#193C32]/10 flex items-center justify-center text-[#193C32] mb-5">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-sora font-semibold text-[#193C32] mb-2">
                1-Click Excel / CSV Exports
              </h3>
              <p className="text-sm text-[#252A27]/75 leading-relaxed">
                Your accountant will thank you. Export comprehensive ledger reports, raw item-by-item sales records, tax summaries, and ingredient usage in standard formats.
              </p>
            </div>
            <ul className="mt-6 pt-4 border-t border-[#252A27]/10 space-y-2 text-xs text-[#252A27]/70">
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Tally & Zoho Books compatible export formats</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Daily EOD (End of Day) Z-report summary</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#193C32]" /> Automated monthly email summary to founders</li>
            </ul>
          </div>
        </div>
      </section>

      {/* SECTION 4: India-Ready Operations */}
      <section id="india-ready" className="py-20 px-6 lg:px-8 border-t border-[#252A27]/10 bg-white">
        <div className="max-w-site mx-auto">
          <div className="mb-12">
            <div className="text-xs font-semibold tracking-wider uppercase text-[#C47B51] mb-2 font-inter">
              Indian Market Compliance
            </div>
            <h2 className="text-3xl md:text-4xl font-sora font-bold text-[#193C32] tracking-tight">
              Built natively for Indian tax law, UPI rails, and local banking.
            </h2>
            <p className="mt-3 text-base text-[#252A27]/75 max-w-2xl">
              No overseas plugins, no currency conversion hacks. Full support for CGST/SGST/IGST, Razorpay payouts, and rupee formatting.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="border border-[#252A27]/10 rounded-xl p-6 bg-[#F5F2E9]">
              <div className="text-2xl mb-4 font-sora font-bold text-[#193C32]">₹ 0%</div>
              <h3 className="text-lg font-sora font-semibold text-[#193C32] mb-2">Zero Order Commissions</h3>
              <p className="text-sm text-[#252A27]/75 leading-relaxed">
                Unlike delivery aggregators that extract 20% to 30% commission per order, Infinidine charges zero commission on your QR dining or counter sales. You keep 100% of your earnings.
              </p>
            </div>

            <div className="border border-[#252A27]/10 rounded-xl p-6 bg-[#F5F2E9]">
              <div className="text-2xl mb-4 font-sora font-bold text-[#193C32]">GSTIN</div>
              <h3 className="text-lg font-sora font-semibold text-[#193C32] mb-2">CGST, SGST & IGST Compliant</h3>
              <p className="text-sm text-[#252A27]/75 leading-relaxed">
                Configurable 5% food & beverage GST split (2.5% CGST + 2.5% SGST) or 18% services GST. Automatically prints your 15-digit GSTIN, serial invoice numbers, and HSN/SAC codes.
              </p>
            </div>

            <div className="border border-[#252A27]/10 rounded-xl p-6 bg-[#F5F2E9]">
              <div className="text-2xl mb-4 font-sora font-bold text-[#193C32]">T+1</div>
              <h3 className="text-lg font-sora font-semibold text-[#193C32] mb-2">Direct Bank Settlement</h3>
              <p className="text-sm text-[#252A27]/75 leading-relaxed">
                Connect your existing Indian current bank account via Razorpay. Online guest payments settle directly into your business bank on standard T+1 banking schedules.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 5: Capability Matrix */}
      <section id="feature-matrix" className="py-20 px-6 lg:px-8 max-w-site mx-auto">
        <div className="text-center mb-12">
          <div className="text-xs font-semibold tracking-wider uppercase text-[#C47B51] mb-2 font-inter">
            Detailed Comparison
          </div>
          <h2 className="text-3xl md:text-4xl font-sora font-bold text-[#193C32] tracking-tight">
            Complete Capability Breakdown
          </h2>
          <p className="mt-3 text-base text-[#252A27]/75 max-w-2xl mx-auto">
            Review how Infinidine covers your entire operation across guest, service, and administrative workflows.
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#252A27]/10 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="bg-[#193C32] text-white font-sora">
                  <th className="py-4 px-6 font-semibold">Capability Area</th>
                  <th className="py-4 px-6 font-semibold">Key Features</th>
                  <th className="py-4 px-6 font-semibold">Supported Interfaces</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#252A27]/10 text-[#252A27]/80">
                <tr className="hover:bg-[#F5F2E9]/50 transition">
                  <td className="py-4 px-6 font-semibold text-[#193C32]">QR Dine-in Ordering</td>
                  <td className="py-4 px-6">Table QR scanning, dynamic modifier sets, dietary tags, multi-dish carts, order notes</td>
                  <td className="py-4 px-6 text-xs font-medium">Guest Mobile Browser (iOS & Android)</td>
                </tr>
                <tr className="hover:bg-[#F5F2E9]/50 transition">
                  <td className="py-4 px-6 font-semibold text-[#193C32]">Counter POS Billing</td>
                  <td className="py-4 px-6">Fast SKU lookups, held tables, split cash/UPI bills, thermal KOT & customer receipt printing</td>
                  <td className="py-4 px-6 text-xs font-medium">Tablet & Desktop Web POS</td>
                </tr>
                <tr className="hover:bg-[#F5F2E9]/50 transition">
                  <td className="py-4 px-6 font-semibold text-[#193C32]">Kitchen Display (KDS)</td>
                  <td className="py-4 px-6">Real-time WebSocket order stream, color-coded prep timers, item bump bar, audio notifications</td>
                  <td className="py-4 px-6 text-xs font-medium">Kitchen Wall Monitor / Tablet</td>
                </tr>
                <tr className="hover:bg-[#F5F2E9]/50 transition">
                  <td className="py-4 px-6 font-semibold text-[#193C32]">Inventory & Recipes</td>
                  <td className="py-4 px-6">Ingredient auto-deductions, low-stock threshold alerts, supplier POs, waste tracking</td>
                  <td className="py-4 px-6 text-xs font-medium">Admin & Manager Console</td>
                </tr>
                <tr className="hover:bg-[#F5F2E9]/50 transition">
                  <td className="py-4 px-6 font-semibold text-[#193C32]">Table Floor Map</td>
                  <td className="py-4 px-6">Visual floor arrangement, live seating status, bill requested highlights, table-to-table transfers</td>
                  <td className="py-4 px-6 text-xs font-medium">POS Register & Admin Console</td>
                </tr>
                <tr className="hover:bg-[#F5F2E9]/50 transition">
                  <td className="py-4 px-6 font-semibold text-[#193C32]">Staff & Roles</td>
                  <td className="py-4 px-6">Cashier PIN access, manager override for voids/discounts, cash drawer float logging</td>
                  <td className="py-4 px-6 text-xs font-medium">POS Terminal & Admin Console</td>
                </tr>
                <tr className="hover:bg-[#F5F2E9]/50 transition">
                  <td className="py-4 px-6 font-semibold text-[#193C32]">Taxes & Payments</td>
                  <td className="py-4 px-6">Automated CGST/SGST/IGST calculation, B2B GSTIN invoices, Razorpay UPI & card gateway</td>
                  <td className="py-4 px-6 text-xs font-medium">All Customer & POS Touchpoints</td>
                </tr>
                <tr className="hover:bg-[#F5F2E9]/50 transition">
                  <td className="py-4 px-6 font-semibold text-[#193C32]">Multi-Outlet HQ</td>
                  <td className="py-4 px-6">Unified menu catalog, branch-level pricing overrides, chain-wide analytics consolidation</td>
                  <td className="py-4 px-6 text-xs font-medium">Enterprise Admin Console</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Conversion Banner */}
      <section className="py-16 px-6 lg:px-8 bg-[#193C32] text-white">
        <div className="max-w-site mx-auto flex flex-col md:flex-row items-center justify-between gap-8">
          <div>
            <h2 className="text-2xl md:text-3xl font-sora font-bold tracking-tight">
              Ready to see Infinidine in your café?
            </h2>
            <p className="mt-2 text-[#A7B6A6] text-sm md:text-base max-w-xl">
              Start your 14-day free trial today or book a 20-minute tailored walkthrough with our hospitality technology specialist.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href="https://cafestore-admin.vercel.app/signup"
              target="_blank"
              rel="noopener noreferrer"
              className="px-6 py-3.5 rounded-lg bg-[#C47B51] text-white text-sm font-semibold hover:bg-[#C47B51]/90 transition shadow-xs"
            >
              Start 14-Day Free Trial
            </a>
            <Link
              to="/contact"
              className="px-6 py-3.5 rounded-lg border border-[#A7B6A6]/40 text-white text-sm font-semibold hover:bg-white/10 transition"
            >
              Book a Personal Demo
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
