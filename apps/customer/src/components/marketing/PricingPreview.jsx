import { Link } from 'react-router-dom';
import { Check, ArrowRight, ShieldCheck } from 'lucide-react';

const PLANS = [
  {
    id: 'starter',
    name: 'Starter Plan',
    price: '999',
    period: '/month',
    desc: 'For boutique coffee bars & pop-up kiosks starting with digital QR ordering.',
    limits: {
      tables: '5 tables',
      items: '15 menu items',
      staff: '2 staff accounts',
      outlets: '1 outlet',
    },
    features: [
      'Table QR code ordering',
      'Basic POS counter terminal',
      'Razorpay UPI payments',
      'Custom branding & logo',
      'Basic sales analytics',
    ],
    ctaText: 'Start 14-Day Free Trial',
    ctaLink: 'https://cafestore-admin.vercel.app/signup?plan=starter',
    isPopular: false,
  },
  {
    id: 'pro',
    name: 'Pro Plan',
    price: '2,499',
    period: '/month',
    desc: 'For busy independent cafés requiring full POS, kitchen screens, and recipe tracking.',
    limits: {
      tables: '25 tables',
      items: '100 menu items',
      staff: '10 staff accounts',
      outlets: '2 outlets',
    },
    features: [
      'Everything in Starter',
      'Full Kitchen Display (KDS)',
      'Ingredient recipe auto-deduction',
      'Split bill & held orders',
      'Advanced sales & item profitability',
      'Staff PIN access & manager override',
      'GSTIN tax invoice generation',
    ],
    ctaText: 'Start 14-Day Free Trial',
    ctaLink: 'https://cafestore-admin.vercel.app/signup?plan=pro',
    isPopular: true,
  },
  {
    id: 'enterprise',
    name: 'Enterprise Plan',
    price: '6,999',
    period: '/month',
    desc: 'For high-volume multi-chain café brands needing multi-branch controls and deep scale.',
    limits: {
      tables: '1,000 tables',
      items: '2,000 menu items',
      staff: '50 staff accounts',
      outlets: '10 outlets',
    },
    features: [
      'Everything in Pro',
      'Up to 10 café branch locations',
      'Franchise & multi-outlet consolidated analytics',
      'Supplier purchase orders & expense tracking',
      'Dedicated SLA & priority support',
      'Custom thermal ESC/POS layouts',
    ],
    ctaText: 'Start 14-Day Free Trial',
    ctaLink: 'https://cafestore-admin.vercel.app/signup?plan=enterprise',
    isPopular: false,
  },
];

export default function PricingPreview() {
  return (
    <section className="py-20 lg:py-28 bg-[#FAF8F3] border-b border-[#A7B6A6]/20">
      <div className="max-w-site mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* Section Header */}
        <div className="max-w-2xl mx-auto text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#193C32]/8 text-[#193C32] text-xs font-semibold uppercase tracking-wider">
            Predictable Pricing
          </div>
          <h2 className="text-3xl sm:text-4xl font-sora font-extrabold text-[#193C32] tracking-tight">
            Transparent pricing for every stage of your café.
          </h2>
          <p className="text-base text-[#252A27]/80 leading-relaxed font-inter">
            All plans include a full 14-day free trial. No credit card required. Applicable GST charged as per statutory norms.
          </p>
        </div>

        {/* 3 Pricing Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch">
          {PLANS.map((plan) => {
            return (
              <div
                key={plan.id}
                className={`rounded-2xl p-7 flex flex-col justify-between transition-all relative ${
                  plan.isPopular
                    ? 'border-2 border-[#193C32] bg-[#FFFFFF] shadow-xl ring-4 ring-[#193C32]/5'
                    : 'border border-[#A7B6A6]/30 bg-[#FFFFFF] shadow-card hover:border-[#193C32]/40'
                }`}
              >
                {/* Popular Badge */}
                {plan.isPopular && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-[#193C32] text-[#FFFFFF] text-[11px] font-bold uppercase tracking-wider shadow-sm">
                    Most Popular for Growing Cafés
                  </div>
                )}

                <div>
                  {/* Plan Name & Desc */}
                  <div className="mb-4">
                    <h3 className="text-xl font-sora font-bold text-[#193C32]">
                      {plan.name}
                    </h3>
                    <p className="text-xs text-[#252A27]/70 mt-1 min-h-[36px] leading-relaxed">
                      {plan.desc}
                    </p>
                  </div>

                  {/* Price */}
                  <div className="py-4 border-y border-[#F5F2E9] mb-5">
                    <div className="flex items-baseline gap-1">
                      <span className="text-2xl font-bold text-[#193C32]">₹</span>
                      <span className="text-4xl font-sora font-extrabold text-[#193C32] tracking-tight">
                        {plan.price}
                      </span>
                      <span className="text-xs text-[#69726E] font-medium">
                        {plan.period} + GST
                      </span>
                    </div>
                  </div>

                  {/* Guaranteed Limits Block */}
                  <div className="mb-5 p-3 rounded-lg bg-[#FAF8F3] border border-[#A7B6A6]/20 space-y-1.5 text-xs">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#69726E] block mb-1">
                      Capacity Limits
                    </span>
                    <div className="grid grid-cols-2 gap-1 text-[11px] font-semibold text-[#193C32]">
                      <div>&bull; {plan.limits.tables}</div>
                      <div>&bull; {plan.limits.items}</div>
                      <div>&bull; {plan.limits.staff}</div>
                      <div>&bull; {plan.limits.outlets}</div>
                    </div>
                  </div>

                  {/* Features List */}
                  <div className="space-y-2.5 text-xs text-[#252A27]">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#69726E] block mb-1">
                      Included Capabilities
                    </span>
                    {plan.features.map((feat) => (
                      <div key={feat} className="flex items-start gap-2">
                        <Check size={14} className="text-[#C47B51] mt-0.5 flex-shrink-0" />
                        <span>{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Card CTA Button */}
                <div className="pt-6 mt-6 border-t border-[#F5F2E9]">
                  <a
                    href={plan.ctaLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`w-full flex items-center justify-center gap-2 py-3 px-4 rounded-lg text-xs sm:text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 ${
                      plan.isPopular
                        ? 'bg-[#C47B51] hover:bg-[#B0653B] text-[#FFFFFF] shadow-copper hover:shadow-copper-hover'
                        : 'bg-[#193C32] hover:bg-[#2A5C4D] text-[#FFFFFF]'
                    }`}
                  >
                    <span>{plan.ctaText}</span>
                    <ArrowRight size={14} />
                  </a>
                </div>
              </div>
            );
          })}
        </div>

        {/* Compare All Plans CTA */}
        <div className="text-center pt-2 space-y-3">
          <Link
            to="/pricing"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold text-[#193C32] bg-[#FFFFFF] border border-[#A7B6A6]/40 hover:border-[#193C32] hover:bg-[#FAF8F3] transition-all shadow-subtle"
          >
            <span>Compare All Plans &amp; Full Feature Matrix</span>
            <ArrowRight size={15} className="text-[#C47B51]" />
          </Link>
          <p className="text-xs text-[#69726E]">
            Need a custom deployment for 10+ outlets? <Link to="/contact" className="text-[#C47B51] font-semibold hover:underline">Contact our sales team</Link>.
          </p>
        </div>
      </div>
    </section>
  );
}
