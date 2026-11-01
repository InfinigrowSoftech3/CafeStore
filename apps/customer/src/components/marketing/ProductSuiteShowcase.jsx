import { Link } from 'react-router-dom';
import {
  QrCode,
  Store,
  ChefHat,
  BarChart3,
  CheckCircle2,
  ArrowRight,
  ExternalLink,
  Smartphone,
  CreditCard,
  WifiOff,
  Layers,
  FileSpreadsheet,
} from 'lucide-react';
import {
  QrOrderingMockup,
  PosRegisterMockup,
  KdsTicketMockup,
  ManagementDashboardMockup,
} from './InteractiveProductMockup';

export default function ProductSuiteShowcase() {
  return (
    <section className="py-20 lg:py-28 bg-[#F5F2E9] border-b border-[#A7B6A6]/20">
      <div className="max-w-site mx-auto px-4 sm:px-6 lg:px-8 space-y-24">
        {/* Section Heading */}
        <div className="max-w-3xl mx-auto text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#193C32]/8 text-[#193C32] text-xs font-semibold uppercase tracking-wider">
            Complete Hospitality Suite
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-sora font-extrabold text-[#193C32] tracking-tight">
            Four specialized products.<br />
            <span className="text-[#C47B51]">One unified engine.</span>
          </h2>
          <p className="text-base text-[#252A27]/80 leading-relaxed font-inter">
            Every product in the Infinidine suite is purpose-built for its user—from your dining guest to your head barista, kitchen chef, and accountant.
          </p>
        </div>

        {/* ── Product A: INFINIDINE QR ORDERING (Image Right, Text Left) ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-[#193C32] text-[#F5F2E9] text-xs font-bold uppercase tracking-wider">
              <QrCode size={13} className="text-[#C47B51]" />
              <span>INFINIDINE QR ORDERING</span>
            </div>

            <h3 className="text-2xl sm:text-3xl font-sora font-bold text-[#193C32] leading-tight">
              Frictionless table ordering from the guest's own smartphone.
            </h3>

            <p className="text-sm sm:text-base text-[#252A27]/80 leading-relaxed">
              Eliminate waiting for waitstaff during peak café hours. Guests scan a unique table QR code, browse high-resolution dishes with dietary preferences, customize milk or add-ons, and pay via UPI or card directly.
            </p>

            {/* Feature List */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-medium text-[#252A27]">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#C47B51] flex-shrink-0" />
                <span>Table-specific QR codes</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#C47B51] flex-shrink-0" />
                <span>Mobile-first guest menu</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#C47B51] flex-shrink-0" />
                <span>Menu categories &amp; dietary filters</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#C47B51] flex-shrink-0" />
                <span>Customization and add-ons</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#C47B51] flex-shrink-0" />
                <span>Razorpay UPI &amp; card payments</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#C47B51] flex-shrink-0" />
                <span>Live real-time order tracking</span>
              </div>
            </div>

            {/* Action CTAs */}
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <Link
                to="/products/qr-ordering"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-[#FFFFFF] bg-[#193C32] hover:bg-[#2A5C4D] transition-all shadow-subtle"
              >
                <span>Explore QR Ordering</span>
                <ArrowRight size={14} className="text-[#C47B51]" />
              </Link>
              <Link
                to="/demo"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium text-[#193C32] bg-[#FFFFFF] border border-[#A7B6A6]/40 hover:bg-[#FAF8F3] transition-all"
              >
                <span>View Live Menu Demo</span>
                <ExternalLink size={13} />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 flex justify-center">
            <div className="p-4 sm:p-6 rounded-2xl bg-[#FFFFFF] border border-[#A7B6A6]/30 shadow-card">
              <QrOrderingMockup />
            </div>
          </div>
        </div>

        {/* ── Product B: INFINIDINE POS (Image Left, Text Right) ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-6 order-2 lg:order-1 flex justify-center">
            <div className="p-4 sm:p-6 rounded-2xl bg-[#FFFFFF] border border-[#A7B6A6]/30 shadow-card w-full flex justify-center">
              <PosRegisterMockup />
            </div>
          </div>

          <div className="lg:col-span-6 order-1 lg:order-2 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-[#193C32] text-[#F5F2E9] text-xs font-bold uppercase tracking-wider">
              <Store size={13} className="text-[#C47B51]" />
              <span>INFINIDINE POS REGISTER</span>
            </div>

            <h3 className="text-2xl sm:text-3xl font-sora font-bold text-[#193C32] leading-tight">
              Speed at the counter. Reliable even when Wi-Fi drops.
            </h3>

            <p className="text-sm sm:text-base text-[#252A27]/80 leading-relaxed">
              Designed for busy coffee shops where seconds matter. Instant item lookup, one-tap modifiers, bill hold/resume, and split tender payments with automatic offline queuing.
            </p>

            {/* Feature List */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-medium text-[#252A27]">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#C47B51] flex-shrink-0" />
                <span>Fast counter ordering</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#C47B51] flex-shrink-0" />
                <span>Instant product &amp; barcode search</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#C47B51] flex-shrink-0" />
                <span>Multi-ticket held bills</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#C47B51] flex-shrink-0" />
                <span>Split payments (Cash / UPI / Card)</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#C47B51] flex-shrink-0" />
                <span>Offline ordering &amp; background sync</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#C47B51] flex-shrink-0" />
                <span>Thermal ESC/POS printing</span>
              </div>
            </div>

            {/* Action CTAs */}
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <Link
                to="/products/pos"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-[#FFFFFF] bg-[#193C32] hover:bg-[#2A5C4D] transition-all shadow-subtle"
              >
                <span>Explore POS Terminal</span>
                <ArrowRight size={14} className="text-[#C47B51]" />
              </Link>
              <a
                href="https://cafestore-pos.vercel.app"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium text-[#193C32] bg-[#FFFFFF] border border-[#A7B6A6]/40 hover:bg-[#FAF8F3] transition-all"
              >
                <span>Launch Live POS Demo</span>
                <ExternalLink size={13} />
              </a>
            </div>
          </div>
        </div>

        {/* ── Product C: INFINIDINE KDS (Image Right, Text Left) ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-[#193C32] text-[#F5F2E9] text-xs font-bold uppercase tracking-wider">
              <ChefHat size={13} className="text-[#C47B51]" />
              <span>INFINIDINE KDS</span>
            </div>

            <h3 className="text-2xl sm:text-3xl font-sora font-bold text-[#193C32] leading-tight">
              Total kitchen clarity. Real-time timers &amp; audio alerts.
            </h3>

            <p className="text-sm sm:text-base text-[#252A27]/80 leading-relaxed">
              Replace messy paper chits with a sleek, high-visibility kitchen display. Baristas and chefs view preparation countdowns, special allergy instructions, and update ticket states instantly.
            </p>

            {/* Feature List */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-medium text-[#252A27]">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#C47B51] flex-shrink-0" />
                <span>Real-time kitchen digital tickets</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#C47B51] flex-shrink-0" />
                <span>Preparation timers &amp; delay alerts</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#C47B51] flex-shrink-0" />
                <span>Special customer instructions &amp; notes</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#C47B51] flex-shrink-0" />
                <span>Audible chime notifications</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#C47B51] flex-shrink-0" />
                <span>Order status management (New/Prep/Ready)</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#C47B51] flex-shrink-0" />
                <span>Course &amp; station routing</span>
              </div>
            </div>

            {/* Action CTAs */}
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <Link
                to="/products/kds"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-[#FFFFFF] bg-[#193C32] hover:bg-[#2A5C4D] transition-all shadow-subtle"
              >
                <span>Explore KDS Details</span>
                <ArrowRight size={14} className="text-[#C47B51]" />
              </Link>
              <a
                href="https://cafestore-kds.vercel.app"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium text-[#193C32] bg-[#FFFFFF] border border-[#A7B6A6]/40 hover:bg-[#FAF8F3] transition-all"
              >
                <span>Launch Kitchen Display Demo</span>
                <ExternalLink size={13} />
              </a>
            </div>
          </div>

          <div className="lg:col-span-6 flex justify-center">
            <div className="p-4 sm:p-6 rounded-2xl bg-[#FFFFFF] border border-[#A7B6A6]/30 shadow-card">
              <KdsTicketMockup />
            </div>
          </div>
        </div>

        {/* ── Product D: INFINIDINE MANAGEMENT (Image Left, Text Right) ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-6 order-2 lg:order-1 flex justify-center">
            <div className="p-4 sm:p-6 rounded-2xl bg-[#FFFFFF] border border-[#A7B6A6]/30 shadow-card w-full flex justify-center">
              <ManagementDashboardMockup />
            </div>
          </div>

          <div className="lg:col-span-6 order-1 lg:order-2 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-[#193C32] text-[#F5F2E9] text-xs font-bold uppercase tracking-wider">
              <BarChart3 size={13} className="text-[#C47B51]" />
              <span>INFINIDINE MANAGEMENT</span>
            </div>

            <h3 className="text-2xl sm:text-3xl font-sora font-bold text-[#193C32] leading-tight">
              Back-office control, recipes, inventory &amp; GST billing.
            </h3>

            <p className="text-sm sm:text-base text-[#252A27]/80 leading-relaxed">
              Run your business with absolute financial and operational clarity. Track recipes down to grams and millilitres, calculate CGST/SGST automatically, manage staff permissions, and monitor multi-outlet performance.
            </p>

            {/* Feature List */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-medium text-[#252A27]">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#C47B51] flex-shrink-0" />
                <span>Centralized menu &amp; pricing editor</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#C47B51] flex-shrink-0" />
                <span>Interactive floor &amp; table layout</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#C47B51] flex-shrink-0" />
                <span>Granular staff roles &amp; PIN access</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#C47B51] flex-shrink-0" />
                <span>Recipe ingredient deductions &amp; low stock</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#C47B51] flex-shrink-0" />
                <span>Daily expense &amp; petty cash logging</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#C47B51] flex-shrink-0" />
                <span>Indian GST billing &amp; B2B invoice export</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#C47B51] flex-shrink-0" />
                <span>Sales analytics &amp; item profitability</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#C47B51] flex-shrink-0" />
                <span>Multi-outlet franchise management</span>
              </div>
            </div>

            {/* Action CTAs */}
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <Link
                to="/products/management"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-[#FFFFFF] bg-[#193C32] hover:bg-[#2A5C4D] transition-all shadow-subtle"
              >
                <span>Explore Management Console</span>
                <ArrowRight size={14} className="text-[#C47B51]" />
              </Link>
              <a
                href="https://cafestore-admin.vercel.app"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium text-[#193C32] bg-[#FFFFFF] border border-[#A7B6A6]/40 hover:bg-[#FAF8F3] transition-all"
              >
                <span>View Admin Console</span>
                <ExternalLink size={13} />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
