import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';

export default function CtaBanner() {
  return (
    <section className="py-20 lg:py-28 bg-[#193C32] text-[#F5F2E9] relative overflow-hidden">
      {/* Subtle decorative geometric background lines */}
      <div className="absolute inset-0 opacity-10 pointer-events-none" aria-hidden="true">
        <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#F5F2E9" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />
        </svg>
      </div>

      <div className="max-w-site mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center space-y-8">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#2A5C4D] text-[#F5F2E9] text-xs font-semibold uppercase tracking-wider">
          <span className="w-1.5 h-1.5 rounded-full bg-[#C47B51]" />
          <span>Launch Your Modern Café Today</span>
        </div>

        <div className="max-w-3xl mx-auto space-y-4">
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-sora font-extrabold text-[#F5F2E9] tracking-tight leading-tight">
            Make every café operation work together.
          </h2>
          <p className="text-base sm:text-lg text-[#A7B6A6] font-inter max-w-xl mx-auto leading-relaxed">
            Start with one café. Connect every part of your service.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
          <a
            href="https://cafestore-admin.vercel.app/signup"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-lg text-sm font-semibold text-[#FFFFFF] bg-[#C47B51] hover:bg-[#B0653B] transition-all shadow-copper hover:shadow-copper-hover active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5F2E9]"
          >
            <span>Start Free Trial</span>
            <ArrowRight size={16} />
          </a>

          <Link
            to="/contact"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg text-sm font-semibold text-[#F5F2E9] bg-transparent border border-[#A7B6A6]/40 hover:border-[#F5F2E9] hover:bg-[#2A5C4D]/40 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5F2E9]"
          >
            <span>Book a Personal Demo</span>
          </Link>
        </div>

        {/* Reassurance text */}
        <div className="pt-4 flex flex-wrap items-center justify-center gap-6 text-xs text-[#A7B6A6]">
          <div className="flex items-center gap-1.5">
            <CheckCircle2 size={14} className="text-[#C47B51]" />
            <span>14-day full Pro trial</span>
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 size={14} className="text-[#C47B51]" />
            <span>No credit card required</span>
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 size={14} className="text-[#C47B51]" />
            <span>Setup in under 15 minutes</span>
          </div>
        </div>
      </div>
    </section>
  );
}
