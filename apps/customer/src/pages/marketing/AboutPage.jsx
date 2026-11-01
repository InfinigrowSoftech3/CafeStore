import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Zap,
  HeartHandshake,
  Users,
  Building2,
  CheckCircle2,
  ArrowRight,
  Coffee,
  Sparkles,
  TrendingUp,
  Award
} from 'lucide-react';
import InfinidineLogo from '../../components/brand/InfinidineLogo';

export default function AboutPage() {
  const pillars = [
    {
      icon: <Zap className="w-5 h-5 text-[#C47B51]" />,
      title: 'Operational Speed & Dignity',
      desc: 'During a packed Saturday rush, hospitality staff do not have time for spinning loaders or 10-step screens. We design every interface for sub-second, 3-tap execution.',
    },
    {
      icon: <Award className="w-5 h-5 text-[#C47B51]" />,
      title: 'Zero Order Commissions',
      desc: 'Delivery aggregators take 20% to 30% of top-line revenue, eating away independent café margins. Infinidine provides modern dining technology at a flat, predictable monthly subscription.',
    },
    {
      icon: <ShieldCheck className="w-5 h-5 text-[#C47B51]" />,
      title: 'Indian Market Native',
      desc: 'Engineered specifically for Indian business realities: complex CGST/SGST/IGST tax breakdowns, B2B GSTIN invoicing, instant UPI payments, and direct bank settlements via Razorpay.',
    },
    {
      icon: <HeartHandshake className="w-5 h-5 text-[#C47B51]" />,
      title: 'Architectural Resilience',
      desc: 'Broadband cuts should never halt service. Our offline-resilient POS continues issuing receipts and logging tickets, syncing automatically as soon as connection is restored.',
    },
  ];

  return (
    <div className="w-full bg-[#F5F2E9]">
      {/* Hero Section */}
      <section className="pt-32 pb-20 px-6 lg:px-8 border-b border-[#252A27]/10 bg-white">
        <div className="max-w-site mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#193C32]/5 border border-[#193C32]/10 mb-6">
            <span className="w-2 h-2 rounded-full bg-[#C47B51]" />
            <span className="text-xs font-semibold tracking-wider uppercase text-[#193C32]">About Infinidine</span>
          </div>
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-sora font-bold text-[#193C32] tracking-tight max-w-4xl mx-auto leading-[1.15]">
            Building the operating system for modern hospitality.
          </h1>
          <p className="mt-6 text-lg md:text-xl text-[#252A27]/80 max-w-3xl mx-auto leading-relaxed">
            Infinidine was founded by <strong className="text-[#193C32] font-semibold">Infinigrow Softech</strong> to replace clunky, legacy restaurant software with an elegant, connected platform that unifies guests, floor staff, kitchen teams, and café founders.
          </p>
        </div>
      </section>

      {/* Story & Philosophy */}
      <section className="py-20 px-6 lg:px-8 max-w-site mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6 text-[#252A27]/85 text-base leading-relaxed">
            <div className="text-xs font-bold font-inter tracking-wider uppercase text-[#C47B51]">
              Our Origins
            </div>
            <h2 className="text-3xl md:text-4xl font-sora font-bold text-[#193C32] tracking-tight">
              Hospitality technology was due for a complete rebirth.
            </h2>
            <p>
              For decades, café owners have been trapped between two bad options: legacy Windows-based POS software designed in the early 2000s that requires proprietary bulky hardware, or modern delivery aggregators that charge exorbitant 25–30% commissions on every single bill.
            </p>
            <p>
              We believed there was a better way. Modern specialty coffee roasters, artisanal bakeries, and vibrant bistros deserve software crafted with the same attention to craft, flavor, and precision that they pour into their culinary offerings.
            </p>
            <p>
              Infinidine unifies every stage of service into one browser-accessible operating system. Table QR codes launch instantly without app downloads. Orders sync simultaneously to counter POS and kitchen screens over low-latency WebSockets. And every espresso shot poured automatically updates raw inventory.
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-[#252A27]/15 bg-white p-8 shadow-xs space-y-6">
              <div className="flex items-center gap-4 pb-6 border-b border-[#252A27]/10">
                <InfinidineLogo size="lg" />
                <div>
                  <div className="font-sora font-bold text-[#193C32] text-lg">Infinigrow Softech</div>
                  <div className="text-xs text-[#252A27]/60">Hospitality Engineering HQ · Bangalore, India</div>
                </div>
              </div>

              <div className="space-y-4 text-sm text-[#252A27]/80">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-[#193C32] shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-[#193C32]">Zero Proprietary Hardware Lock-In:</strong> Run on any iPad, Android tablet, MacBook, or Windows PC with a modern browser.
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-[#193C32] shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-[#193C32]">Indian Tax & Banking Ready:</strong> Complete CGST/SGST/IGST tax engine, HSN invoice support, and direct Razorpay payouts.
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-[#193C32] shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-[#193C32]">Sub-Second Real-Time Synchronization:</strong> Orders hit kitchen displays in less than 400 milliseconds.
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-[#252A27]/10 flex items-center justify-between text-xs text-[#252A27]/60">
                <span>Enterprise Tier-IV Indian Cloud Hosting</span>
                <span className="font-semibold text-[#193C32]">99.9% Uptime SLA</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Engineering Pillars */}
      <section className="py-20 px-6 lg:px-8 border-t border-[#252A27]/10 bg-white">
        <div className="max-w-site mx-auto">
          <div className="text-center mb-16">
            <div className="text-xs font-semibold tracking-wider uppercase text-[#C47B51] mb-2 font-inter">
              Core Principles
            </div>
            <h2 className="text-3xl md:text-4xl font-sora font-bold text-[#193C32] tracking-tight">
              The values guiding our engineering.
            </h2>
            <p className="mt-3 text-base text-[#252A27]/75 max-w-xl mx-auto">
              Every feature we ship must satisfy these four fundamental commitments to our café partners.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {pillars.map((pillar, idx) => (
              <div
                key={idx}
                className="p-8 rounded-2xl bg-[#F5F2E9] border border-[#252A27]/10 flex flex-col justify-between"
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-white border border-[#252A27]/10 flex items-center justify-center mb-6">
                    {pillar.icon}
                  </div>
                  <h3 className="text-xl font-sora font-bold text-[#193C32] mb-3">
                    {pillar.title}
                  </h3>
                  <p className="text-sm text-[#252A27]/80 leading-relaxed">
                    {pillar.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Company Details & Offices */}
      <section className="py-20 px-6 lg:px-8 max-w-site mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="p-6 rounded-xl bg-white border border-[#252A27]/10">
            <Building2 className="w-6 h-6 text-[#193C32] mb-3" />
            <h3 className="font-sora font-bold text-[#193C32] text-base mb-1">Company Headquarters</h3>
            <p className="text-xs text-[#252A27]/70 leading-relaxed">
              Infinigrow Softech Pvt. Ltd.<br />
              Indiranagar, 100 Feet Road<br />
              Bangalore, Karnataka 560038, India
            </p>
          </div>

          <div className="p-6 rounded-xl bg-white border border-[#252A27]/10">
            <Users className="w-6 h-6 text-[#193C32] mb-3" />
            <h3 className="font-sora font-bold text-[#193C32] text-base mb-1">Partnerships & Sales</h3>
            <p className="text-xs text-[#252A27]/70 leading-relaxed">
              For café chains, roastery groups, and franchise inquiries:<br />
              <a href="mailto:sales@infinidine.com" className="text-[#193C32] font-semibold underline">sales@infinidine.com</a><br />
              Mon – Sat: 9:00 AM – 7:00 PM IST
            </p>
          </div>

          <div className="p-6 rounded-xl bg-white border border-[#252A27]/10">
            <HeartHandshake className="w-6 h-6 text-[#193C32] mb-3" />
            <h3 className="font-sora font-bold text-[#193C32] text-base mb-1">Customer Support</h3>
            <p className="text-xs text-[#252A27]/70 leading-relaxed">
              Dedicated hospitality helpdesk for active café subscribers:<br />
              <a href="mailto:support@infinidine.com" className="text-[#193C32] font-semibold underline">support@infinidine.com</a><br />
              Priority WhatsApp hotline provided on onboarding
            </p>
          </div>
        </div>
      </section>

      {/* Call to Action */}
      <section className="py-16 px-6 lg:px-8 bg-[#193C32] text-white">
        <div className="max-w-site mx-auto text-center">
          <h2 className="text-3xl md:text-4xl font-sora font-bold tracking-tight">
            Join the modern café movement.
          </h2>
          <p className="mt-3 text-base text-[#A7B6A6] max-w-xl mx-auto">
            Give your guests a world-class ordering journey and your team the operational speed they deserve.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <a
              href="https://cafestore-admin.vercel.app/signup"
              target="_blank"
              rel="noopener noreferrer"
              className="px-8 py-3.5 rounded-lg bg-[#C47B51] text-white text-sm font-semibold hover:bg-[#C47B51]/90 transition shadow-xs"
            >
              Start 14-Day Free Trial
            </a>
            <Link
              to="/contact"
              className="px-8 py-3.5 rounded-lg border border-[#A7B6A6]/40 text-white text-sm font-semibold hover:bg-white/10 transition"
            >
              Talk to Our Founders
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
