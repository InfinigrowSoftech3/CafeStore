import { QrCode, Store, ChefHat, Database, ArrowRight, Check } from 'lucide-react';

const STAGES = [
  {
    step: '01',
    title: 'Guest scans table QR code',
    desc: 'Guests view digital menu, select customizations, and place orders directly from their smartphone without waiting for waitstaff.',
    icon: QrCode,
    detail: 'Table #04 verified &middot; Zero app download required',
    badge: 'Mobile Storefront',
  },
  {
    step: '02',
    title: 'Order reaches POS and kitchen',
    desc: 'Within milliseconds, the order is routed simultaneously to the front counter register and kitchen display screen.',
    icon: Store,
    detail: 'Ticket #1042 auto-generated &middot; Offline sync ready',
    badge: 'Dual Routing',
  },
  {
    step: '03',
    title: 'Kitchen prepares and updates order',
    desc: 'Kitchen staff view preparation timers, dietary instructions, and mark items ready with single-tap status dispatch.',
    icon: ChefHat,
    detail: 'Prep timer running &middot; Audio bell notification',
    badge: 'KDS Workflow',
  },
  {
    step: '04',
    title: 'Inventory & sales records update',
    desc: 'Every espresso shot and ingredient is automatically deducted from stock while GST invoices and reports update in real time.',
    icon: Database,
    detail: 'Arabica beans deducted &middot; CGST/SGST ledger updated',
    badge: 'Automated Ledger',
  },
];

export default function ProductWorkflow() {
  return (
    <section className="py-18 lg:py-24 bg-[#FFFFFF] border-b border-[#A7B6A6]/20">
      <div className="max-w-site mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="max-w-2xl mx-auto text-center space-y-3 mb-14">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#193C32]/8 text-[#193C32] text-xs font-semibold uppercase tracking-wider">
            Synchronized Café Operations
          </div>
          <h2 className="text-3xl sm:text-4xl font-sora font-extrabold text-[#193C32] tracking-tight">
            One order. Every team in sync.
          </h2>
          <p className="text-base text-[#252A27]/80 leading-relaxed font-inter">
            No missed tickets, no manual paper bills, no inventory guesswork. Watch how a single guest order orchestrates your entire café operation.
          </p>
        </div>

        {/* 4-Stage Connected Workflow Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 relative">
          {STAGES.map((stage, idx) => {
            const Icon = stage.icon;
            return (
              <div
                key={stage.step}
                className="relative rounded-xl border border-[#A7B6A6]/30 bg-[#FAF8F3] p-6 flex flex-col justify-between hover:border-[#193C32]/50 hover:shadow-card transition-all"
              >
                {/* Step Header */}
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="font-sora text-2xl font-extrabold text-[#C47B51]">
                      {stage.step}
                    </span>
                    <div className="w-10 h-10 rounded-lg bg-[#193C32] text-[#F5F2E9] flex items-center justify-center shadow-xs">
                      <Icon size={18} />
                    </div>
                  </div>

                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#193C32] bg-[#193C32]/10 px-2 py-0.5 rounded-sm inline-block mb-2">
                    {stage.badge}
                  </span>

                  <h3 className="text-base font-sora font-bold text-[#193C32] mb-2 leading-snug">
                    {stage.title}
                  </h3>

                  <p className="text-xs text-[#252A27]/80 leading-relaxed mb-4">
                    {stage.desc}
                  </p>
                </div>

                {/* Sub-detail tag */}
                <div className="pt-3 border-t border-[#A7B6A6]/20 text-[11px] font-medium text-[#193C32] flex items-center gap-1.5">
                  <Check size={13} className="text-[#C47B51] flex-shrink-0" />
                  <span className="truncate">{stage.detail}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
