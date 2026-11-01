import { Smartphone, Store, TrendingUp, CheckCircle, Clock, ShieldCheck, HeartHandshake } from 'lucide-react';

export default function BuiltForTeams() {
  return (
    <section className="py-20 lg:py-28 bg-[#FFFFFF] border-b border-[#A7B6A6]/20">
      <div className="max-w-site mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* Section Header */}
        <div className="max-w-2xl mx-auto text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#193C32]/8 text-[#193C32] text-xs font-semibold uppercase tracking-wider">
            Role-Optimized Experience
          </div>
          <h2 className="text-3xl sm:text-4xl font-sora font-extrabold text-[#193C32] tracking-tight">
            Designed for every person in your café ecosystem.
          </h2>
          <p className="text-base text-[#252A27]/80 leading-relaxed font-inter">
            A great hospitality platform should delight customers, empower frontline staff, and give café owners peace of mind.
          </p>
        </div>

        {/* 3 Editorial Columns */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Card 1: For Guests */}
          <div className="rounded-2xl border border-[#A7B6A6]/30 bg-[#FAF8F3] p-7 flex flex-col justify-between hover:border-[#193C32]/40 hover:shadow-card transition-all">
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-xl bg-[#193C32] text-[#F5F2E9] flex items-center justify-center shadow-xs">
                <Smartphone size={22} className="text-[#C47B51]" />
              </div>

              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#C47B51]">
                  For Guests
                </span>
                <h3 className="text-xl font-sora font-bold text-[#193C32] mt-1">
                  Simple, frictionless ordering.
                </h3>
              </div>

              <p className="text-xs sm:text-sm text-[#252A27]/80 leading-relaxed">
                Guests enjoy a clean, fast web menu without downloading an app or waiting for busy servers. They browse photos, select dietary filters, order, and pay securely within 45 seconds.
              </p>

              {/* Realistic Interface Preview Snippet */}
              <div className="rounded-xl border border-[#A7B6A6]/30 bg-[#FFFFFF] p-3.5 space-y-2 text-xs shadow-2xs">
                <div className="flex justify-between items-center text-[11px] pb-1.5 border-b border-[#F5F2E9]">
                  <span className="font-semibold text-[#193C32]">Table 04 Order Status</span>
                  <span className="text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded">Paid via UPI</span>
                </div>
                <div className="space-y-1 text-[11px] text-[#69726E]">
                  <div className="flex justify-between">
                    <span>1x Iced Vanilla Latte (Oat)</span>
                    <span className="font-semibold text-[#252A27]">₹260</span>
                  </div>
                  <div className="flex justify-between">
                    <span>1x Blueberry Cheesecake</span>
                    <span className="font-semibold text-[#252A27]">₹220</span>
                  </div>
                </div>
                <div className="pt-1.5 border-t border-[#F5F2E9] flex justify-between text-[11px] font-bold text-[#193C32]">
                  <span>Total Bill (Incl. GST)</span>
                  <span className="text-[#C47B51]">₹504</span>
                </div>
              </div>

              {/* Key Bullet Points */}
              <ul className="space-y-2 text-xs text-[#252A27]/90 pt-1">
                <li className="flex items-center gap-2">
                  <CheckCircle size={14} className="text-[#193C32] flex-shrink-0" />
                  <span>Zero app download required</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle size={14} className="text-[#193C32] flex-shrink-0" />
                  <span>Real-time preparation tracking</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle size={14} className="text-[#193C32] flex-shrink-0" />
                  <span>Instant UPI &amp; card checkout</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Card 2: For Café Teams */}
          <div className="rounded-2xl border border-[#A7B6A6]/30 bg-[#FAF8F3] p-7 flex flex-col justify-between hover:border-[#193C32]/40 hover:shadow-card transition-all">
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-xl bg-[#193C32] text-[#F5F2E9] flex items-center justify-center shadow-xs">
                <Store size={22} className="text-[#C47B51]" />
              </div>

              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#C47B51]">
                  For Café Teams
                </span>
                <h3 className="text-xl font-sora font-bold text-[#193C32] mt-1">
                  Fast POS operations &amp; kitchen coordination.
                </h3>
              </div>

              <p className="text-xs sm:text-sm text-[#252A27]/80 leading-relaxed">
                Baristas and cashiers eliminate order mix-ups. Counter bills take 2 taps, tickets sync automatically to kitchen monitors with audio alerts, and held bills keep checkout lines moving.
              </p>

              {/* Realistic Interface Preview Snippet */}
              <div className="rounded-xl border border-[#A7B6A6]/30 bg-[#FFFFFF] p-3.5 space-y-2 text-xs shadow-2xs">
                <div className="flex justify-between items-center text-[11px] pb-1.5 border-b border-[#F5F2E9]">
                  <span className="font-semibold text-[#193C32]">KDS Live Kitchen Ticket</span>
                  <span className="text-amber-800 font-bold bg-amber-50 px-2 py-0.5 rounded font-mono">02:18 timer</span>
                </div>
                <div className="space-y-1 text-[11px] text-[#252A27]">
                  <div className="font-semibold">Order #1043 &middot; Counter Takeaway</div>
                  <div className="text-[10px] text-[#69726E] pl-2 border-l-2 border-[#C47B51]">
                    2x Cappuccino (Extra Hot, Sugarless)
                  </div>
                </div>
                <div className="pt-1.5 border-t border-[#F5F2E9] flex justify-between items-center text-[10px]">
                  <span className="text-emerald-700 font-semibold">● Offline POS synced</span>
                  <span className="px-2 py-0.5 rounded bg-[#193C32] text-[#FFFFFF] font-bold">Bump Item</span>
                </div>
              </div>

              {/* Key Bullet Points */}
              <ul className="space-y-2 text-xs text-[#252A27]/90 pt-1">
                <li className="flex items-center gap-2">
                  <CheckCircle size={14} className="text-[#193C32] flex-shrink-0" />
                  <span>Offline resilient counter billing</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle size={14} className="text-[#193C32] flex-shrink-0" />
                  <span>Held bills &amp; multi-tender splits</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle size={14} className="text-[#193C32] flex-shrink-0" />
                  <span>Clear kitchen prep countdowns</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Card 3: For Café Owners */}
          <div className="rounded-2xl border border-[#A7B6A6]/30 bg-[#FAF8F3] p-7 flex flex-col justify-between hover:border-[#193C32]/40 hover:shadow-card transition-all">
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-xl bg-[#193C32] text-[#F5F2E9] flex items-center justify-center shadow-xs">
                <TrendingUp size={22} className="text-[#C47B51]" />
              </div>

              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#C47B51]">
                  For Café Owners
                </span>
                <h3 className="text-xl font-sora font-bold text-[#193C32] mt-1">
                  Business visibility, inventory &amp; reporting.
                </h3>
              </div>

              <p className="text-xs sm:text-sm text-[#252A27]/80 leading-relaxed">
                Know your margins down to the rupee. Track stock consumption per beverage, prevent staff shrinkage with manager PIN overrides, generate compliant GST reports, and monitor all outlets.
              </p>

              {/* Realistic Interface Preview Snippet */}
              <div className="rounded-xl border border-[#A7B6A6]/30 bg-[#FFFFFF] p-3.5 space-y-2 text-xs shadow-2xs">
                <div className="flex justify-between items-center text-[11px] pb-1.5 border-b border-[#F5F2E9]">
                  <span className="font-semibold text-[#193C32]">End of Day Summary</span>
                  <span className="text-[#C47B51] font-bold">Nov 01, 2026</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[10px]">
                  <div className="p-1.5 rounded bg-[#FAF8F3]">
                    <div className="text-[#69726E]">Net Revenue</div>
                    <div className="font-bold text-xs text-[#193C32]">₹54,320</div>
                  </div>
                  <div className="p-1.5 rounded bg-[#FAF8F3]">
                    <div className="text-[#69726E]">Total Invoices</div>
                    <div className="font-bold text-xs text-[#193C32]">142 orders</div>
                  </div>
                </div>
                <div className="pt-1 border-t border-[#F5F2E9] flex justify-between items-center text-[10px]">
                  <span className="text-[#69726E]">Recipe variance: <strong>0.4% (Normal)</strong></span>
                  <span className="text-blue-700 font-bold">Export GST</span>
                </div>
              </div>

              {/* Key Bullet Points */}
              <ul className="space-y-2 text-xs text-[#252A27]/90 pt-1">
                <li className="flex items-center gap-2">
                  <CheckCircle size={14} className="text-[#193C32] flex-shrink-0" />
                  <span>Gram-level recipe deductions</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle size={14} className="text-[#193C32] flex-shrink-0" />
                  <span>Automated CGST/SGST breakdowns</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle size={14} className="text-[#193C32] flex-shrink-0" />
                  <span>Multi-outlet consolidated dashboard</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
