import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Minus, HelpCircle, Shield, ArrowRight, Zap, CheckCircle2 } from 'lucide-react';

export default function PricingPage() {
  const plans = [
    {
      name: 'Starter',
      price: '999',
      cadence: '/month + GST',
      description: 'Ideal for small boutique cafés, kiosks, and coffee counters establishing digital ordering.',
      capacities: [
        { label: 'Tables', value: '5 tables' },
        { label: 'Menu Items', value: '15 items' },
        { label: 'Staff Accounts', value: '2 accounts' },
        { label: 'Outlets', value: '1 outlet' },
      ],
      ctaText: 'Start 14-Day Free Trial',
      ctaHref: 'https://cafestore-admin.vercel.app/signup',
      isPopular: false,
    },
    {
      name: 'Pro',
      price: '2,499',
      cadence: '/month + GST',
      description: 'Designed for bustling standalone cafés, bistros, and roasteries needing full operational power.',
      capacities: [
        { label: 'Tables', value: '25 tables' },
        { label: 'Menu Items', value: '100 items' },
        { label: 'Staff Accounts', value: '10 accounts' },
        { label: 'Outlets', value: '2 outlets' },
      ],
      ctaText: 'Start 14-Day Free Trial',
      ctaHref: 'https://cafestore-admin.vercel.app/signup',
      isPopular: true,
      badge: 'Most Popular for Cafés',
    },
    {
      name: 'Enterprise',
      price: '6,999',
      cadence: '/month + GST',
      description: 'Built for high-volume multi-chain café brands, franchises, and regional dining groups.',
      capacities: [
        { label: 'Tables', value: '1,000 tables' },
        { label: 'Menu Items', value: '2,000 items' },
        { label: 'Staff Accounts', value: '50 accounts' },
        { label: 'Outlets', value: '10 outlets' },
      ],
      ctaText: 'Start 14-Day Free Trial',
      ctaHref: 'https://cafestore-admin.vercel.app/signup',
      isPopular: false,
    },
  ];

  // Comprehensive feature comparison across categories
  const featureGroups = [
    {
      title: 'Platform Capacities',
      features: [
        { name: 'Active Table QR Codes', starter: '5', pro: '25', enterprise: '1,000' },
        { name: 'Menu Items Catalog', starter: '15 items', pro: '100 items', enterprise: '2,000 items' },
        { name: 'Staff PIN Accounts', starter: '2 accounts', pro: '10 accounts', enterprise: '50 accounts' },
        { name: 'Active Outlets / Branches', starter: '1 outlet', pro: '2 outlets', enterprise: '10 outlets' },
        { name: 'Monthly Order Processing', starter: 'Unlimited', pro: 'Unlimited', enterprise: 'Unlimited' },
      ],
    },
    {
      title: 'Guest Ordering & QR Menu',
      features: [
        { name: 'Table-Specific Dynamic QR Codes', starter: true, pro: true, enterprise: true },
        { name: 'Mobile Web Menu (Zero App Download)', starter: true, pro: true, enterprise: true },
        { name: 'Dietary Filters (Veg, Vegan, Gluten-free, Jain)', starter: true, pro: true, enterprise: true },
        { name: 'Modifiers, Milk Options & Add-ons', starter: true, pro: true, enterprise: true },
        { name: 'Direct Razorpay UPI & Card Checkout', starter: true, pro: true, enterprise: true },
        { name: 'Real-time Live Order Tracker', starter: true, pro: true, enterprise: true },
        { name: 'Digital WhatsApp/SMS GST Receipts', starter: true, pro: true, enterprise: true },
      ],
    },
    {
      title: 'Point of Sale & Kitchen (POS & KDS)',
      features: [
        { name: 'Counter POS Touch Billing', starter: true, pro: true, enterprise: true },
        { name: 'Thermal Receipt & KOT Printing (ESC/POS)', starter: true, pro: true, enterprise: true },
        { name: 'Visual Floor Map & Table Status', starter: false, pro: true, enterprise: true },
        { name: 'Held Orders & Open Tabs', starter: true, pro: true, enterprise: true },
        { name: 'Split Bills (Headcount & Custom)', starter: false, pro: true, enterprise: true },
        { name: 'Kitchen Display System (KDS Screen)', starter: false, pro: true, enterprise: true },
        { name: 'KDS Prep Timers & Color Urgency', starter: false, pro: true, enterprise: true },
        { name: 'Offline Billing Fallback Cache', starter: true, pro: true, enterprise: true },
      ],
    },
    {
      title: 'Inventory & Recipe Costing',
      features: [
        { name: 'Raw Material Stock Tracking', starter: false, pro: true, enterprise: true },
        { name: 'Automatic Recipe Ingredient Deductions', starter: false, pro: true, enterprise: true },
        { name: 'Low Stock Threshold WhatsApp/Email Alerts', starter: false, pro: true, enterprise: true },
        { name: 'Supplier Management & Purchase Orders', starter: false, pro: true, enterprise: true },
        { name: 'Petty Cash & Store Expense Recording', starter: false, pro: true, enterprise: true },
        { name: 'Wastage & Spoilage Incident Logs', starter: false, pro: true, enterprise: true },
      ],
    },
    {
      title: 'Reporting, GST & Governance',
      features: [
        { name: 'Automated CGST/SGST/IGST Invoicing', starter: true, pro: true, enterprise: true },
        { name: 'B2B GSTIN Recording on Bills', starter: true, pro: true, enterprise: true },
        { name: 'Hourly Sales & Rush Heatmap Analytics', starter: true, pro: true, enterprise: true },
        { name: 'Excel / CSV Financial Exports', starter: true, pro: true, enterprise: true },
        { name: 'Multi-Outlet Centralized Dashboard', starter: false, pro: false, enterprise: true },
        { name: 'Dedicated Account Manager & SLA', starter: false, pro: false, enterprise: true },
      ],
    },
  ];

  const faqs = [
    {
      q: 'Are there any hidden transaction fees or order commissions?',
      a: 'No. Infinidine never takes a percentage commission on your orders. You pay your fixed monthly subscription and standard payment gateway processing fees directly to Razorpay (typically ~2% for cards or 0% on standard UPI transactions).',
    },
    {
      q: 'How does the 14-day free trial work?',
      a: 'You can create your café account immediately with zero credit card required. You get full access to all features to configure your menu, print table QR codes, and run test orders. At the end of 14 days, simply choose the plan that matches your table and outlet count.',
    },
    {
      q: 'How is GST handled on subscription invoices?',
      a: 'In accordance with Indian tax regulations, 18% GST is added to all software subscription charges. If your café is GST-registered, enter your GSTIN during checkout to receive compliant B2B tax invoices with full Input Tax Credit (ITC) eligibility.',
    },
    {
      q: 'Can I upgrade or change my plan as my café expands?',
      a: 'Yes, absolutely. You can upgrade from Starter to Pro or Enterprise at any time directly from your Admin Console. Upgrades take effect immediately with pro-rated billing adjustments.',
    },
    {
      q: 'What hardware do I need to use Infinidine?',
      a: 'Infinidine runs smoothly on any existing device with a modern web browser. For POS, you can use an iPad, Android tablet, or desktop PC. For KDS, any basic monitor or tablet with internet access works. For thermal printing, we support standard 58mm and 80mm ESC/POS thermal printers over USB, LAN, or Bluetooth.',
    },
    {
      q: 'What happens if our café internet connection drops?',
      a: 'Infinidine POS features an offline caching engine. Your counter team can continue punching orders and issuing bills. Once your broadband or 4G connection is restored, all offline transactions synchronize securely to the cloud.',
    },
  ];

  const [openFaq, setOpenFaq] = useState(null);

  const toggleFaq = (index) => {
    setOpenFaq(openFaq === index ? null : index);
  };

  return (
    <div className="w-full bg-[#F5F2E9]">
      {/* Hero Section */}
      <section className="pt-32 pb-16 px-6 lg:px-8 border-b border-[#252A27]/10 bg-white">
        <div className="max-w-site mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#193C32]/5 border border-[#193C32]/10 mb-6">
            <span className="w-2 h-2 rounded-full bg-[#C47B51]" />
            <span className="text-xs font-semibold tracking-wider uppercase text-[#193C32]">Transparent Subscription Plans</span>
          </div>
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-sora font-bold text-[#193C32] tracking-tight max-w-3xl mx-auto leading-[1.15]">
            Simple, honest pricing. Zero order commissions.
          </h1>
          <p className="mt-6 text-lg md:text-xl text-[#252A27]/80 max-w-2xl mx-auto leading-relaxed">
            All plans include full QR ordering, counter POS, live order tracking, and Indian GST invoicing. Choose the plan sized for your table capacity.
          </p>
          <div className="mt-6 inline-flex items-center gap-6 text-xs text-[#252A27]/70 font-medium">
            <span className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-[#193C32]" /> 14-day free trial</span>
            <span className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-[#193C32]" /> No credit card required</span>
            <span className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-[#193C32]" /> Cancel anytime</span>
          </div>
        </div>
      </section>

      {/* Pricing Cards */}
      <section className="py-20 px-6 lg:px-8 max-w-site mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch">
          {plans.map((plan) => (
            <div
              key={plan.name}
              className={`relative rounded-2xl flex flex-col justify-between transition duration-200 ${
                plan.isPopular
                  ? 'bg-white border-2 border-[#193C32] shadow-md ring-4 ring-[#193C32]/5 p-8 lg:-translate-y-2'
                  : 'bg-white border border-[#252A27]/15 p-8 shadow-xs'
              }`}
            >
              {plan.isPopular && (
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-[#193C32] text-white text-xs font-semibold uppercase tracking-wider shadow-xs">
                  {plan.badge}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xl font-sora font-bold text-[#193C32]">{plan.name}</h3>
                </div>

                <p className="text-sm text-[#252A27]/75 min-h-[40px] leading-relaxed mb-6">
                  {plan.description}
                </p>

                <div className="mb-8 pb-8 border-b border-[#252A27]/10">
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-bold font-sora text-[#193C32]">₹</span>
                    <span className="text-5xl font-extrabold font-sora text-[#193C32] tracking-tight">{plan.price}</span>
                    <span className="text-xs text-[#252A27]/60 font-medium ml-1">{plan.cadence}</span>
                  </div>
                  <div className="text-[11px] text-[#252A27]/60 mt-1.5">
                    Billed monthly · 18% GST applicable under Indian tax laws
                  </div>
                </div>

                {/* Capacity Badges */}
                <div className="space-y-3 mb-8">
                  <div className="text-xs font-semibold tracking-wider uppercase text-[#193C32] mb-3">
                    Plan Capacities
                  </div>
                  {plan.capacities.map((cap) => (
                    <div key={cap.label} className="flex items-center justify-between text-sm py-1.5 px-3 rounded-lg bg-[#F5F2E9]/60 border border-[#252A27]/5">
                      <span className="text-[#252A27]/70 font-medium">{cap.label}</span>
                      <span className="font-semibold text-[#193C32]">{cap.value}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <a
                  href={plan.ctaHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`w-full py-3.5 px-6 rounded-lg font-semibold text-sm transition flex items-center justify-center gap-2 ${
                    plan.isPopular
                      ? 'bg-[#193C32] text-white hover:bg-[#193C32]/90 shadow-xs'
                      : 'border border-[#252A27]/25 text-[#193C32] hover:bg-[#F5F2E9]'
                  }`}
                >
                  <span>{plan.ctaText}</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
                <div className="mt-3 text-center">
                  <Link to="/contact" className="text-xs text-[#252A27]/60 hover:text-[#193C32] underline">
                    or schedule a personal walkthrough
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* GST & Regulatory Notice */}
        <div className="mt-12 p-6 rounded-xl bg-white border border-[#252A27]/10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Shield className="w-5 h-5 text-[#193C32] shrink-0 mt-0.5" />
            <div className="text-xs md:text-sm text-[#252A27]/80 leading-relaxed">
              <strong className="text-[#193C32] font-semibold">Indian Tax & Invoicing Compliance:</strong> All subscription charges are billed in Indian Rupees (INR) with 18% GST added. Tax invoices with your registered GSTIN are automatically generated and emailed each billing cycle for seamless Input Tax Credit (ITC) claiming.
            </div>
          </div>
          <Link
            to="/contact"
            className="shrink-0 text-xs font-semibold text-[#193C32] hover:underline"
          >
            Have tax questions? Talk to sales →
          </Link>
        </div>
      </section>

      {/* Feature Comparison Table */}
      <section className="py-16 px-6 lg:px-8 border-t border-[#252A27]/10 bg-white">
        <div className="max-w-site mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl md:text-3xl font-sora font-bold text-[#193C32] tracking-tight">
              Compare All Plan Features
            </h2>
            <p className="mt-2 text-sm md:text-base text-[#252A27]/70">
              Complete line-by-line capability matrix across all three subscription tiers.
            </p>
          </div>

          <div className="overflow-x-auto border border-[#252A27]/10 rounded-xl shadow-xs">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="bg-[#193C32] text-white font-sora">
                  <th className="py-4 px-6 font-semibold w-2/5">Features & Capacities</th>
                  <th className="py-4 px-6 font-semibold text-center w-1/5">Starter (₹999)</th>
                  <th className="py-4 px-6 font-semibold text-center w-1/5 bg-[#193C32]/80 border-x border-white/10">Pro (₹2,499)</th>
                  <th className="py-4 px-6 font-semibold text-center w-1/5">Enterprise (₹6,999)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#252A27]/10">
                {featureGroups.map((group, groupIdx) => (
                  <tr key={groupIdx} className="contents">
                    {/* Category Header Row */}
                    <tr className="bg-[#F5F2E9] font-sora font-bold text-xs uppercase tracking-wider text-[#193C32]">
                      <td colSpan={4} className="py-3 px-6">{group.title}</td>
                    </tr>
                    {/* Rows */}
                    {group.features.map((feat, fIdx) => (
                      <tr key={fIdx} className="hover:bg-[#F5F2E9]/40 transition text-[#252A27]/85">
                        <td className="py-3 px-6 font-medium text-xs md:text-sm">{feat.name}</td>

                        {/* Starter Value */}
                        <td className="py-3 px-6 text-center text-xs md:text-sm">
                          {typeof feat.starter === 'boolean' ? (
                            feat.starter ? (
                              <Check className="w-4 h-4 text-[#193C32] mx-auto" />
                            ) : (
                              <Minus className="w-4 h-4 text-[#252A27]/30 mx-auto" />
                            )
                          ) : (
                            <span className="font-semibold text-[#193C32]">{feat.starter}</span>
                          )}
                        </td>

                        {/* Pro Value */}
                        <td className="py-3 px-6 text-center text-xs md:text-sm bg-[#193C32]/5 border-x border-[#252A27]/10">
                          {typeof feat.pro === 'boolean' ? (
                            feat.pro ? (
                              <Check className="w-4 h-4 text-[#193C32] mx-auto font-bold" />
                            ) : (
                              <Minus className="w-4 h-4 text-[#252A27]/30 mx-auto" />
                            )
                          ) : (
                            <span className="font-semibold text-[#193C32]">{feat.pro}</span>
                          )}
                        </td>

                        {/* Enterprise Value */}
                        <td className="py-3 px-6 text-center text-xs md:text-sm">
                          {typeof feat.enterprise === 'boolean' ? (
                            feat.enterprise ? (
                              <Check className="w-4 h-4 text-[#193C32] mx-auto" />
                            ) : (
                              <Minus className="w-4 h-4 text-[#252A27]/30 mx-auto" />
                            )
                          ) : (
                            <span className="font-semibold text-[#193C32]">{feat.enterprise}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Pricing FAQs */}
      <section className="py-20 px-6 lg:px-8 max-w-site mx-auto">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-sora font-bold text-[#193C32] tracking-tight">
              Frequently Asked Billing Questions
            </h2>
            <p className="mt-2 text-base text-[#252A27]/75">
              Clear answers to common questions about subscriptions, setup, and billing.
            </p>
          </div>

          <div className="space-y-4">
            {faqs.map((faq, index) => {
              const isOpen = openFaq === index;
              return (
                <div
                  key={index}
                  className="rounded-xl border border-[#252A27]/10 bg-white overflow-hidden shadow-xs"
                >
                  <button
                    onClick={() => toggleFaq(index)}
                    className="w-full text-left py-4 px-6 flex items-center justify-between gap-4 font-sora font-semibold text-[#193C32] hover:bg-[#F5F2E9]/40 transition text-sm md:text-base"
                  >
                    <span>{faq.q}</span>
                    <span className="text-[#C47B51] text-lg font-mono">{isOpen ? '−' : '+'}</span>
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 pt-1 text-sm text-[#252A27]/75 leading-relaxed border-t border-[#252A27]/5">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bottom CTA Banner */}
      <section className="py-16 px-6 lg:px-8 bg-[#193C32] text-white">
        <div className="max-w-site mx-auto text-center">
          <h2 className="text-3xl md:text-4xl font-sora font-bold tracking-tight">
            Start your 14-day free trial today.
          </h2>
          <p className="mt-3 text-base text-[#A7B6A6] max-w-xl mx-auto">
            Experience the complete operating system. Zero risk, no credit card required, instant setup.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <a
              href="https://cafestore-admin.vercel.app/signup"
              target="_blank"
              rel="noopener noreferrer"
              className="px-8 py-3.5 rounded-lg bg-[#C47B51] text-white text-sm font-semibold hover:bg-[#C47B51]/90 transition shadow-xs"
            >
              Start Free Trial Now
            </a>
            <Link
              to="/contact"
              className="px-8 py-3.5 rounded-lg border border-[#A7B6A6]/40 text-white text-sm font-semibold hover:bg-white/10 transition"
            >
              Book Personal Demo
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
