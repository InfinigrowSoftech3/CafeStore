import { IndianRupee, FileText, CreditCard, ArrowDownRight, Layers, Building2, CheckCircle2 } from 'lucide-react';

const CAPABILITIES = [
  {
    title: 'CGST and SGST Calculation',
    desc: 'Automatic 2.5% CGST + 2.5% SGST breakdown on food and beverage bills, configurable tax rates per item category, and clean invoice line items.',
    icon: FileText,
    badge: 'Dual Tax Slabs',
  },
  {
    title: 'IGST for Inter-State Orders',
    desc: 'Support for full IGST computation on cross-state packaged goods and corporate catering without manual tax recalculation.',
    icon: Building2,
    badge: 'Inter-State Ready',
  },
  {
    title: 'GSTIN Invoicing & B2B Tax Receipts',
    desc: 'Capture corporate customer GSTIN numbers, generate print-ready tax invoices with HSN/SAC codes, and export formatted reports for monthly GSTR filing.',
    icon: FileText,
    badge: 'B2B & Retail',
  },
  {
    title: 'Razorpay Direct Integration',
    desc: 'Connect your own Razorpay merchant account in minutes. Support QR UPI (Google Pay, PhonePe, Paytm), credit/debit cards, and netbanking.',
    icon: CreditCard,
    badge: 'Direct Gateway',
  },
  {
    title: 'Direct Merchant Bank Payouts',
    desc: 'Funds settle directly to your designated Indian business bank account on standard T+1/T+2 bank settlement schedules with zero intermediary holding.',
    icon: ArrowDownRight,
    badge: 'Direct Settlements',
  },
  {
    title: 'Native INR Pricing & Recipe Deductions',
    desc: 'Configured entirely in Indian Rupees (₹) with fractional paisa precision. Deduct raw dairy, coffee beans, syrups, and packaging per recipe order.',
    icon: Layers,
    badge: 'Gram & ML Precision',
  },
];

export default function IndiaReadyOperations() {
  return (
    <section className="py-20 lg:py-28 bg-[#FAF8F3] border-b border-[#A7B6A6]/20">
      <div className="max-w-site mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* Section Header */}
        <div className="max-w-3xl mx-auto text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#193C32]/8 text-[#193C32] text-xs font-semibold uppercase tracking-wider">
            Built Specifically For India
          </div>
          <h2 className="text-3xl sm:text-4xl font-sora font-extrabold text-[#193C32] tracking-tight">
            Engineered for Indian café compliance &amp; payments.
          </h2>
          <p className="text-base text-[#252A27]/80 leading-relaxed font-inter">
            No foreign currency workarounds or manual tax calculations. Infinidine handles the reality of Indian restaurant billing, tax structures, and UPI payments from day one.
          </p>
        </div>

        {/* 6 Grid Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <div
                key={cap.title}
                className="rounded-xl border border-[#A7B6A6]/30 bg-[#FFFFFF] p-6 flex flex-col justify-between hover:border-[#193C32]/40 hover:shadow-card transition-all"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-10 h-10 rounded-lg bg-[#193C32] text-[#F5F2E9] flex items-center justify-center shadow-xs">
                      <Icon size={18} className="text-[#C47B51]" />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#FAF8F3] text-[#193C32] border border-[#A7B6A6]/30">
                      {cap.badge}
                    </span>
                  </div>

                  <h3 className="text-base font-sora font-bold text-[#193C32] mb-2 leading-snug">
                    {cap.title}
                  </h3>

                  <p className="text-xs sm:text-sm text-[#252A27]/80 leading-relaxed">
                    {cap.desc}
                  </p>
                </div>

                <div className="pt-4 mt-4 border-t border-[#F5F2E9] flex items-center gap-1.5 text-xs text-[#193C32] font-semibold">
                  <CheckCircle2 size={13} className="text-[#C47B51]" />
                  <span>Production-tested capability</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Realistic Invoice Breakdown Snippet */}
        <div className="rounded-2xl border border-[#A7B6A6]/40 bg-[#FFFFFF] p-6 lg:p-8 shadow-card max-w-4xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            <div className="md:col-span-7 space-y-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#C47B51]">
                Compliance Transparency
              </span>
              <h4 className="text-xl font-sora font-bold text-[#193C32]">
                Audit-Ready Tax Invoicing For Every Transaction
              </h4>
              <p className="text-xs sm:text-sm text-[#252A27]/80 leading-relaxed">
                Generate authentic thermal bills and digital receipts containing café GSTIN, SAC/HSN codes, itemized taxable value, CGST, and SGST breakdowns. Export clean CSV/JSON ledgers anytime for your CA or accounting team.
              </p>
            </div>

            <div className="md:col-span-5 p-4 rounded-xl bg-[#F5F2E9] border border-[#E5E0D5] font-mono text-[11px] space-y-1.5 text-[#252A27]">
              <div className="text-center font-bold pb-1 border-b border-[#D5DFD5]">
                TAX INVOICE #1042
              </div>
              <div className="text-[10px] text-[#69726E] text-center">
                GSTIN: 29AAAAA0000A1Z5 &middot; HSN 9963
              </div>
              <div className="flex justify-between pt-1">
                <span>Taxable Amount</span>
                <span>₹560.00</span>
              </div>
              <div className="flex justify-between text-emerald-800">
                <span>CGST @ 2.5%</span>
                <span>₹14.00</span>
              </div>
              <div className="flex justify-between text-emerald-800">
                <span>SGST @ 2.5%</span>
                <span>₹14.00</span>
              </div>
              <div className="flex justify-between font-bold text-xs pt-1.5 border-t border-[#D5DFD5] text-[#193C32]">
                <span>Invoice Total</span>
                <span className="text-[#C47B51]">₹588.00</span>
              </div>
              <div className="text-[9px] text-[#69726E] pt-1 text-center font-sans">
                Payment: Direct Razorpay UPI Txn #pay_Q81a9Z
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
