import { useLocation, Link } from 'react-router-dom';
import { ShieldCheck, FileText, RefreshCw, Mail, ArrowRight } from 'lucide-react';

export default function LegalPage() {
  const { pathname } = useLocation();

  const documents = {
    '/privacy': {
      title: 'Privacy Policy & Data Protection',
      badge: 'Privacy Notice',
      updated: 'October 24, 2026',
      intro: 'This Privacy Policy explains how Infinigrow Softech Pvt. Ltd. (“Infinidine”, “we”, “our”, or “us”) collects, uses, processes, and protects your information when you access our SaaS platform, website (infinidine.vercel.app), POS terminals, kitchen display applications, or table QR ordering interfaces.',
      sections: [
        {
          heading: '1. Information We Collect',
          content: [
            'Guest Ordering Data: When dining at a partner café using our QR menu, we may collect your name, phone number, table number, ordered dishes, item modifiers, dietary notes, and digital receipt delivery preferences.',
            'Café Subscriber Data: When café owners register for Infinidine, we collect business name, GSTIN, registered billing address, owner contact information, outlet details, and staff login credentials.',
            'Payment Information: Online payments are processed exclusively through our integrated payment partner Razorpay. Infinidine does not receive, process, or store full credit/debit card numbers or UPI MPINs.',
            'Technical & Diagnostic Logs: We automatically collect IP addresses, browser user-agents, device models, and network latency statistics to monitor platform uptime and prevent fraudulent order submissions.',
          ],
        },
        {
          heading: '2. How We Use Your Information',
          content: [
            'To route guest orders instantly to the café’s POS and kitchen displays.',
            'To issue valid digital GST tax invoices and send SMS / WhatsApp receipts upon request.',
            'To maintain tenant data isolation and prevent cross-outlet data access.',
            'To deliver automated inventory recipe deductions and sales reports to café managers.',
            'To prevent fraudulent orders through table-token rate limiting and session validation.',
          ],
        },
        {
          heading: '3. Data Security & Storage',
          content: [
            'All customer data is encrypted in transit using TLS 1.3 and at rest using AES-256.',
            'Production databases are hosted in certified Tier-IV Indian datacenters complying with Indian IT Act and data protection regulations.',
            'Access to production systems is governed by zero-trust identity policies and multi-factor authentication.',
          ],
        },
        {
          heading: '4. Third-Party Disclosures',
          content: [
            'We never sell, rent, or monetize your dining history or personal information to third-party ad networks or brokers.',
            'Data is shared only with certified infrastructure sub-processors necessary to provide the service (e.g., Razorpay for payments, transactional SMS/WhatsApp gateways, and cloud hosting providers).',
          ],
        },
        {
          heading: '5. Your Rights & Contact Details',
          content: [
            'You have the right to request access to or deletion of your personal ordering records.',
            'For any privacy questions or data requests, contact our Data Privacy Officer at privacy@infinidine.com or write to: Infinigrow Softech Pvt. Ltd., Indiranagar, Bangalore, Karnataka 560038, India.',
          ],
        },
      ],
    },
    '/terms': {
      title: 'Terms of Service',
      badge: 'Legal Agreement',
      updated: 'October 24, 2026',
      intro: 'These Terms of Service (“Terms”) constitute a binding agreement between Infinigrow Softech Pvt. Ltd. (“Infinidine”) and the subscriber (“Café Owner” or “Customer”) or end-user (“Dining Guest”) accessing our websites, software, APIs, and ordering interfaces.',
      sections: [
        {
          heading: '1. Account Registration & Service Scope',
          content: [
            'Café subscribers must provide accurate business information, including valid contact details and registered GSTIN (if claiming business tax credits).',
            'Infinidine grants subscribers a non-exclusive, non-transferable right to access and use the platform according to their chosen subscription tier (Starter, Pro, or Enterprise).',
            'Subscribers are responsible for maintaining the confidentiality of staff PINs and managerial credentials.',
          ],
        },
        {
          heading: '2. Guest Ordering & Menu Accuracy',
          content: [
            'Cafés are solely responsible for setting accurate dish prices, allergen warnings, dietary labels (Veg, Vegan, Jain), and stock availability.',
            'An order placed via QR menu constitutes an offer to purchase food and beverage items from the independent café. The café reserves the right to reject orders in the event of kitchen stockouts.',
          ],
        },
        {
          heading: '3. Subscription Fees & Indian GST',
          content: [
            'Subscription plans are billed monthly in Indian Rupees (INR) plus applicable 18% GST.',
            'Infinidine charges zero order commissions on customer transactions. Payment processing fees are assessed directly by the merchant aggregator (Razorpay).',
            'Failure to renew subscription after the 14-day trial or grace period may result in suspension of POS or KDS services.',
          ],
        },
        {
          heading: '4. Service Availability & Offline Operations',
          content: [
            'While Infinidine strives for 99.9% uptime, we are not liable for internet outages, local broadband disruption, or power failures at the café premises.',
            'The POS includes offline caching to facilitate continued counter billing during broadband failures; subscribers must reconnect to sync queued orders.',
          ],
        },
        {
          heading: '5. Governing Law & Dispute Resolution',
          content: [
            'These Terms are governed by and construed in accordance with the laws of India.',
            'Any dispute arising out of or in connection with these Terms shall be subject to the exclusive jurisdiction of the courts in Bangalore, Karnataka, India.',
          ],
        },
      ],
    },
    '/refund-policy': {
      title: 'Refund & Cancellation Policy',
      badge: 'Billing Support',
      updated: 'October 24, 2026',
      intro: 'This Refund and Cancellation Policy outlines how subscription fees and customer dining payments are handled by Infinigrow Softech Pvt. Ltd. (“Infinidine”) and our partner cafés.',
      sections: [
        {
          heading: '1. SaaS Subscription Free Trial & Cancellation',
          content: [
            '14-Day Free Trial: All new café accounts receive full access for 14 days without requiring a credit card. No charges are incurred if you choose not to subscribe.',
            'Monthly Subscriptions: You can cancel your monthly subscription at any time via your Admin Console. Cancellation prevents subsequent billing cycles.',
            'Subscription Refunds: Subscription charges already billed for an active monthly period are non-refundable, but your access remains active until the end of that billing month.',
          ],
        },
        {
          heading: '2. Dining Orders & Food Refunds',
          content: [
            'Guest Food Orders: Infinidine operates solely as the technology provider. Food quality, order fulfillment, and cancellations are managed directly by the independent café.',
            'Cancellation Before Preparation: If you need to modify or cancel a dining order, notify the café staff immediately. Once the kitchen has started preparing food, orders cannot be cancelled.',
            'Incorrect or Defective Orders: If you receive an incorrect dish or have a quality grievance, the café manager is authorized to issue a replacement or process a refund directly through the POS.',
          ],
        },
        {
          heading: '3. Online Payment Debits & Settlement Failures',
          content: [
            'If an online payment was debited from your bank account or UPI app but the café POS did not confirm the order due to a network glitch, the debited amount is automatically reversed by Razorpay / your issuing bank within 3 to 5 business days.',
            'For disputed dining transactions, please provide your payment transaction reference (RRN / Razorpay Payment ID) to support@infinidine.com or the café manager.',
          ],
        },
        {
          heading: '4. Support Assistance',
          content: [
            'Our billing support desk is available to assist with any payment discrepancies Monday through Saturday, 9:00 AM – 7:00 PM IST at support@infinidine.com.',
          ],
        },
      ],
    },
  };

  const doc = documents[pathname] || documents['/privacy'];

  return (
    <div className="w-full bg-[#F5F2E9]">
      {/* Header */}
      <section className="pt-32 pb-16 px-6 lg:px-8 border-b border-[#252A27]/10 bg-white">
        <div className="max-w-site mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#193C32]/5 border border-[#193C32]/10 mb-4">
            <span className="w-2 h-2 rounded-full bg-[#C47B51]" />
            <span className="text-xs font-semibold tracking-wider uppercase text-[#193C32]">{doc.badge}</span>
          </div>
          <h1 className="text-3xl md:text-5xl font-sora font-bold text-[#193C32] tracking-tight">
            {doc.title}
          </h1>
          <p className="mt-2 text-xs md:text-sm text-[#252A27]/60">
            Last Updated: {doc.updated} &middot; Infinigrow Softech Pvt. Ltd.
          </p>
        </div>
      </section>

      {/* Main Content with Sticky Sidebar */}
      <section className="py-16 px-6 lg:px-8 max-w-site mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Sidebar Nav */}
          <div className="lg:col-span-4 sticky top-[100px] space-y-4">
            <div className="bg-white rounded-xl border border-[#252A27]/10 p-5 shadow-xs">
              <div className="text-xs font-bold uppercase tracking-wider text-[#C47B51] mb-3">
                Legal & Compliance Documents
              </div>
              <nav className="space-y-1">
                <Link
                  to="/privacy"
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium transition ${
                    pathname === '/privacy'
                      ? 'bg-[#193C32] text-white'
                      : 'text-[#252A27]/75 hover:bg-[#F5F2E9] hover:text-[#193C32]'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Privacy Policy</span>
                </Link>

                <Link
                  to="/terms"
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium transition ${
                    pathname === '/terms'
                      ? 'bg-[#193C32] text-white'
                      : 'text-[#252A27]/75 hover:bg-[#F5F2E9] hover:text-[#193C32]'
                  }`}
                >
                  <FileText className="w-4 h-4 shrink-0" />
                  <span>Terms of Service</span>
                </Link>

                <Link
                  to="/refund-policy"
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium transition ${
                    pathname === '/refund-policy'
                      ? 'bg-[#193C32] text-white'
                      : 'text-[#252A27]/75 hover:bg-[#F5F2E9] hover:text-[#193C32]'
                  }`}
                >
                  <RefreshCw className="w-4 h-4 shrink-0" />
                  <span>Refund Policy</span>
                </Link>
              </nav>
            </div>

            <div className="p-5 rounded-xl bg-white border border-[#252A27]/10 text-xs text-[#252A27]/80 space-y-2 shadow-xs">
              <div className="font-semibold text-[#193C32]">Need legal or tax assistance?</div>
              <p className="leading-relaxed">
                Contact our compliance counsel directly at <a href="mailto:legal@infinidine.com" className="text-[#193C32] underline font-semibold">legal@infinidine.com</a>.
              </p>
            </div>
          </div>

          {/* Document Content */}
          <div className="lg:col-span-8 bg-white rounded-2xl border border-[#252A27]/10 p-8 lg:p-12 shadow-xs space-y-8">
            <div className="p-4 rounded-xl bg-[#F5F2E9] border border-[#252A27]/10 text-xs md:text-sm text-[#252A27]/85 leading-relaxed">
              {doc.intro}
            </div>

            <div className="space-y-8">
              {doc.sections.map((section, idx) => (
                <div key={idx} className="space-y-3">
                  <h2 className="text-xl font-sora font-bold text-[#193C32]">
                    {section.heading}
                  </h2>
                  <div className="space-y-2 text-sm text-[#252A27]/80 leading-relaxed">
                    {section.content.map((paragraph, pIdx) => (
                      <p key={pIdx}>{paragraph}</p>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-8 border-t border-[#252A27]/10 text-xs text-[#252A27]/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>Infinigrow Softech Private Limited · CIN: U72900KA2024PTC180000</div>
              <Link to="/contact" className="text-[#193C32] font-semibold hover:underline">
                Contact Legal Department →
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
