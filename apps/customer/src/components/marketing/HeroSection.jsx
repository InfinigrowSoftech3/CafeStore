import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ShieldCheck, PlayCircle } from 'lucide-react';
import { ConnectedHeroShowcase } from './InteractiveProductMockup';

export default function HeroSection() {
  return (
    <section className="relative overflow-hidden pt-8 pb-16 lg:pt-14 lg:pb-24 border-b border-[#A7B6A6]/20 bg-[#F5F2E9]">
      <div className="max-w-site mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          {/* Left Column: Copy & CTAs */}
          <div className="lg:col-span-5 space-y-6">
            {/* Eyebrow */}
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#193C32]/8 border border-[#193C32]/15 text-[#193C32]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#C47B51]" />
              <span className="text-[11px] sm:text-xs font-semibold tracking-wider uppercase font-inter">
                THE OPERATING SYSTEM FOR MODERN CAFÉS
              </span>
            </div>

            {/* Headline */}
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-sora font-extrabold text-[#193C32] tracking-tight leading-[1.12]">
              Your entire café.<br />
              <span className="text-[#C47B51]">One connected platform.</span>
            </h1>

            {/* Supporting Text */}
            <p className="text-base sm:text-lg text-[#252A27]/80 font-inter leading-relaxed max-w-xl">
              From the first table QR scan to the final GST invoice, manage every part of your café with one intelligent operating system.
            </p>

            {/* CTAs */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
              <a
                href="https://cafestore-admin.vercel.app/signup"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg text-sm font-semibold text-[#FFFFFF] bg-[#C47B51] hover:bg-[#B0653B] transition-all shadow-copper hover:shadow-copper-hover active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#193C32]"
              >
                <span>Start 14-Day Free Trial</span>
                <ArrowRight size={16} />
              </a>

              <Link
                to="/products"
                className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg text-sm font-semibold text-[#193C32] bg-[#FFFFFF] border border-[#A7B6A6]/40 hover:border-[#193C32] hover:bg-[#FAF8F3] transition-all shadow-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#193C32]"
              >
                <span>Explore the Platform</span>
              </Link>
            </div>

            {/* Supporting Trust Indicators */}
            <div className="pt-3 border-t border-[#A7B6A6]/30 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs text-[#252A27]/80 font-medium">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 size={15} className="text-[#193C32] flex-shrink-0" />
                <span>No credit card required</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 size={15} className="text-[#193C32] flex-shrink-0" />
                <span>14-day free trial</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Link to="/demo" className="inline-flex items-center gap-1 text-[#C47B51] hover:underline">
                  <PlayCircle size={15} className="text-[#C47B51] flex-shrink-0" />
                  <span>Live product demos</span>
                </Link>
              </div>
            </div>
          </div>

          {/* Right Column: Realistic Connected Product Showcase */}
          <div className="lg:col-span-7 w-full">
            <ConnectedHeroShowcase />
          </div>
        </div>
      </div>
    </section>
  );
}
