import { Link } from 'react-router-dom';
import { UserPlus, Settings, QrCode, UtensilsCrossed, ArrowRight } from 'lucide-react';

const STEPS = [
  {
    step: '01',
    title: 'Create your café account',
    desc: 'Sign up with your business email in under 60 seconds. No credit card required. Receive immediate access to your 14-day full Pro trial.',
    icon: UserPlus,
    time: 'Takes 1 min',
  },
  {
    step: '02',
    title: 'Configure menu, branding & tables',
    desc: 'Upload your logo, define table numbers, and enter your menu categories, dishes, modifiers, and GST tax settings using the guided wizard.',
    icon: Settings,
    time: 'Takes 10 mins',
  },
  {
    step: '03',
    title: 'Generate table QR codes',
    desc: 'Download high-resolution, branded print-ready table QR tent cards directly from the admin dashboard with your logo and colors.',
    icon: QrCode,
    time: 'Instant download',
  },
  {
    step: '04',
    title: 'Start receiving live orders',
    desc: 'Place the QR cards on tables, open your counter POS and kitchen screen, and watch orders flow in with automated ingredient deductions.',
    icon: UtensilsCrossed,
    time: 'Day 1 live',
  },
];

export default function OnboardingTimeline() {
  return (
    <section className="py-20 lg:py-28 bg-[#FFFFFF] border-b border-[#A7B6A6]/20">
      <div className="max-w-site mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* Section Header */}
        <div className="max-w-2xl mx-auto text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#193C32]/8 text-[#193C32] text-xs font-semibold uppercase tracking-wider">
            Fast Time-To-Value
          </div>
          <h2 className="text-3xl sm:text-4xl font-sora font-extrabold text-[#193C32] tracking-tight">
            Go live with your entire café in four clear steps.
          </h2>
          <p className="text-base text-[#252A27]/80 leading-relaxed font-inter">
            No complex hardware setup or lengthy onboarding consultants required. Start in the morning, accept table orders by lunch.
          </p>
        </div>

        {/* 4-Step Horizontal Timeline */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {STEPS.map((step, idx) => {
            const Icon = step.icon;
            return (
              <div
                key={step.step}
                className="rounded-xl border border-[#A7B6A6]/30 bg-[#FAF8F3] p-6 flex flex-col justify-between hover:border-[#193C32]/50 hover:shadow-card transition-all"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="font-sora text-3xl font-extrabold text-[#193C32]">
                      {step.step}
                    </span>
                    <div className="w-10 h-10 rounded-lg bg-[#C47B51] text-[#FFFFFF] flex items-center justify-center shadow-xs">
                      <Icon size={18} />
                    </div>
                  </div>

                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#193C32]/8 text-[#193C32] inline-block mb-2">
                    {step.time}
                  </span>

                  <h3 className="text-base font-sora font-bold text-[#193C32] mb-2 leading-snug">
                    {step.title}
                  </h3>

                  <p className="text-xs sm:text-sm text-[#252A27]/80 leading-relaxed">
                    {step.desc}
                  </p>
                </div>

                <div className="pt-4 mt-4 border-t border-[#A7B6A6]/20 flex items-center text-xs font-semibold text-[#C47B51]">
                  <span>Step {idx + 1} of 4</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Action Link */}
        <div className="text-center pt-2">
          <a
            href="https://cafestore-admin.vercel.app/signup"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold text-[#FFFFFF] bg-[#193C32] hover:bg-[#2A5C4D] transition-all shadow-subtle"
          >
            <span>Begin Step 01: Create Free Account</span>
            <ArrowRight size={15} className="text-[#C47B51]" />
          </a>
        </div>
      </div>
    </section>
  );
}
