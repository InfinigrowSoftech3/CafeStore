import { useState } from 'react';
import { ChevronDown, HelpCircle } from 'lucide-react';

const FAQS = [
  {
    q: 'Do guests or staff need to install any mobile apps?',
    a: 'No. Infinidine is completely web-based and runs on any modern browser (Chrome, Safari, Edge, Firefox). Dining guests scan the table QR code and the menu loads instantly as a Progressive Web App (PWA). Front-of-house staff, baristas, and managers can access the POS, KDS, and Admin console on existing tablets, iPads, laptops, or touch POS hardware without installing native software.',
  },
  {
    q: 'How does payment settlement work with Razorpay?',
    a: 'Infinidine integrates directly with your own Razorpay business account. Customer payments made via UPI (GPay, PhonePe, Paytm, BHIM), debit/credit cards, and netbanking go straight to your merchant gateway. Razorpay settles funds directly into your verified business bank account according to your standard settlement schedule (T+1 or T+2 days). Infinidine never holds your revenue.',
  },
  {
    q: 'How does Infinidine handle GST billing and invoices?',
    a: 'Infinidine automatically computes CGST (2.5%) and SGST (2.5%) on restaurant food and beverage items, or full IGST for inter-state orders. You can configure tax rates, capture customer GSTIN numbers for corporate diners, print compliant tax receipts with HSN/SAC codes, and export complete GSTR-ready monthly reports in CSV/Excel format.',
  },
  {
    q: 'What happens to the POS counter if the café internet connection drops?',
    a: 'The Infinidine POS terminal features offline resilience. When connectivity is interrupted, cashiers can continue searching products, holding tickets, printing counter slips, and completing cash or offline UPI sales. Orders are stored securely in local browser storage and automatically synchronize to the cloud and kitchen display the moment internet connectivity restores.',
  },
  {
    q: 'How is our café data isolated from other businesses?',
    a: 'Infinidine employs enterprise multi-tenant database isolation. Every query, inventory deduction, staff login, and customer order is strictly partitioned by unique tenant identifier and tenant slug. No tenant can view, access, or modify another café’s orders, recipes, customer lists, or financial ledgers.',
  },
  {
    q: 'How does the 14-day free trial work, and how are subscriptions billed?',
    a: 'Your 14-day free trial provides full access to the Pro plan features with zero credit card commitment. At the end of the trial, you can choose Starter (₹999/mo), Pro (₹2,499/mo), or Enterprise (₹6,999/mo) with GST. Subscriptions are billed monthly via Razorpay Subscriptions. You can cancel or export your entire café data anytime without lock-in.',
  },
];

export default function FaqAccordion() {
  const [openIndex, setOpenIndex] = useState(0);

  const toggle = (idx) => {
    setOpenIndex(openIndex === idx ? -1 : idx);
  };

  return (
    <section className="py-20 lg:py-28 bg-[#FFFFFF] border-b border-[#A7B6A6]/20">
      <div className="max-w-site mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto space-y-12">
          {/* Section Header */}
          <div className="text-center space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#193C32]/8 text-[#193C32] text-xs font-semibold uppercase tracking-wider">
              Common Questions
            </div>
            <h2 className="text-3xl sm:text-4xl font-sora font-extrabold text-[#193C32] tracking-tight">
              Frequently asked questions.
            </h2>
            <p className="text-base text-[#252A27]/80 leading-relaxed font-inter">
              Everything you need to know about deployment, hardware requirements, payments, and data isolation.
            </p>
          </div>

          {/* Accordion List */}
          <div className="space-y-3.5">
            {FAQS.map((faq, idx) => {
              const isOpen = openIndex === idx;
              return (
                <div
                  key={faq.q}
                  className={`rounded-xl border transition-all ${
                    isOpen
                      ? 'border-[#193C32] bg-[#FAF8F3] shadow-xs'
                      : 'border-[#A7B6A6]/30 bg-[#FFFFFF] hover:border-[#193C32]/40'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggle(idx)}
                    className="w-full flex items-center justify-between gap-4 p-5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#193C32] rounded-xl"
                    aria-expanded={isOpen}
                  >
                    <span className="font-sora text-sm sm:text-base font-bold text-[#193C32] leading-snug">
                      {faq.q}
                    </span>
                    <span
                      className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 transition-transform duration-200 ${
                        isOpen ? 'bg-[#193C32] text-[#FFFFFF] rotate-180' : 'bg-[#193C32]/8 text-[#193C32]'
                      }`}
                    >
                      <ChevronDown size={16} />
                    </span>
                  </button>

                  {isOpen && (
                    <div className="px-5 pb-5 pt-1 text-xs sm:text-sm text-[#252A27]/80 leading-relaxed border-t border-[#A7B6A6]/15 font-inter">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
