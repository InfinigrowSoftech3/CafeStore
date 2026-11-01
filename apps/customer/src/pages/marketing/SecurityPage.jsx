import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Lock,
  Database,
  KeyRound,
  CreditCard,
  Cloud,
  CheckCircle2,
  FileCheck,
  AlertTriangle,
  Server
} from 'lucide-react';

export default function SecurityPage() {
  const securityFeatures = [
    {
      icon: <Database className="w-5 h-5 text-[#C47B51]" />,
      title: 'Multi-Tenant Data Isolation',
      desc: 'Every café on Infinidine operates within strict, cryptographically verified tenant boundaries. All database read and write operations are strictly scoped by tenant identifier, ensuring zero cross-tenant data leakage.',
      details: [
        'Tenant-scoped database indexing and query filters',
        'Isolated order sequences and independent serial billing numbers',
        'Separation of customer records and sales figures',
      ],
    },
    {
      icon: <CreditCard className="w-5 h-5 text-[#C47B51]" />,
      title: 'PCI-DSS Level 1 Payment Processing',
      desc: 'All customer payments via UPI, Credit/Debit Cards, and Net Banking are handled directly by Razorpay, a certified PCI-DSS Level 1 compliant payment processor.',
      details: [
        'Zero credit/debit card numbers ever stored or seen by Infinidine servers',
        'Cryptographic HMAC webhook verification on payment confirmations',
        'Direct merchant settlement to your Indian current bank account',
      ],
    },
    {
      icon: <KeyRound className="w-5 h-5 text-[#C47B51]" />,
      title: 'Role-Based Access Control (RBAC)',
      desc: 'Granular permissions ensure staff only access the tools necessary for their shift. Cashiers cannot view sensitive gross profit figures, and bill voids require authorized manager PIN overrides.',
      details: [
        'Four distinct roles: Owner, Store Manager, Cashier, Kitchen Crew',
        'Audited manager PIN override required for discounts or voids',
        'Immutable operational audit logs tracking all system interventions',
      ],
    },
    {
      icon: <Lock className="w-5 h-5 text-[#C47B51]" />,
      title: 'End-to-End Encryption',
      desc: 'All data exchanged between guest phones, POS terminals, kitchen monitors, and cloud servers is protected using modern cryptographic ciphers.',
      details: [
        'Strict HTTPS and TLS 1.3 on all web and API communications',
        'Encrypted WebSocket channels for sub-second real-time kitchen sync',
        'AES-256 database volume encryption at rest',
      ],
    },
    {
      icon: <Cloud className="w-5 h-5 text-[#C47B51]" />,
      title: 'Indian Datacenter Residency & Backups',
      desc: 'Our production clusters are hosted in Tier-IV enterprise datacenters located within India, adhering to national data residency and local business compliance.',
      details: [
        'High-availability hosting with 99.9% guaranteed uptime SLA',
        'Automated daily encrypted snapshot backups with point-in-time recovery',
        'Redundant load balancers with automated failover routing',
      ],
    },
    {
      icon: <ShieldCheck className="w-5 h-5 text-[#C47B51]" />,
      title: 'Table Token Anti-Fraud Protection',
      desc: 'To prevent malicious remote order injection, table QR codes are protected by short-lived cryptographic table tokens, ensuring orders can only be placed by physically present guests.',
      details: [
        'Dynamic table session token generation',
        'Anti-spoofing rate limiters preventing automated ticket flooding',
        'Instant manager toggle to freeze or reset individual table QR codes',
      ],
    },
  ];

  return (
    <div className="w-full bg-[#F5F2E9]">
      {/* Hero Section */}
      <section className="pt-32 pb-20 px-6 lg:px-8 border-b border-[#252A27]/10 bg-white">
        <div className="max-w-site mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#193C32]/5 border border-[#193C32]/10 mb-6">
            <span className="w-2 h-2 rounded-full bg-[#C47B51]" />
            <span className="text-xs font-semibold tracking-wider uppercase text-[#193C32]">Trust & Compliance</span>
          </div>
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-sora font-bold text-[#193C32] tracking-tight max-w-4xl mx-auto leading-[1.15]">
            Enterprise-grade security. Designed for hospitality.
          </h1>
          <p className="mt-6 text-lg md:text-xl text-[#252A27]/80 max-w-2xl mx-auto leading-relaxed">
            Your revenue figures, guest details, and operational records are safeguarded by strict multi-tenant isolation, PCI-DSS payment compliance, and encrypted cloud infrastructure.
          </p>
        </div>
      </section>

      {/* Security Architecture Grid */}
      <section className="py-20 px-6 lg:px-8 max-w-site mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {securityFeatures.map((feat, idx) => (
            <div
              key={idx}
              className="bg-white rounded-2xl p-8 border border-[#252A27]/15 shadow-xs flex flex-col justify-between"
            >
              <div>
                <div className="w-10 h-10 rounded-xl bg-[#193C32]/5 border border-[#193C32]/10 flex items-center justify-center mb-5">
                  {feat.icon}
                </div>
                <h3 className="text-lg font-sora font-bold text-[#193C32] mb-2">
                  {feat.title}
                </h3>
                <p className="text-sm text-[#252A27]/75 leading-relaxed mb-6">
                  {feat.desc}
                </p>
              </div>

              <div className="pt-4 border-t border-[#252A27]/10 space-y-2">
                {feat.details.map((detail, dIdx) => (
                  <div key={dIdx} className="flex items-start gap-2 text-xs text-[#252A27]/70">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#193C32] shrink-0 mt-0.5" />
                    <span>{detail}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Vulnerability Reporting & Responsible Disclosure */}
      <section className="py-16 px-6 lg:px-8 border-t border-[#252A27]/10 bg-white">
        <div className="max-w-site mx-auto flex flex-col md:flex-row items-center justify-between gap-8 p-8 rounded-2xl bg-[#F5F2E9] border border-[#252A27]/10">
          <div>
            <div className="flex items-center gap-2 text-[#C47B51] font-semibold text-xs uppercase tracking-wider mb-2">
              <ShieldCheck className="w-4 h-4" />
              <span>Responsible Disclosure</span>
            </div>
            <h3 className="text-2xl font-sora font-bold text-[#193C32]">
              Security Research & Vulnerability Reporting
            </h3>
            <p className="mt-2 text-sm text-[#252A27]/75 max-w-xl leading-relaxed">
              We take the security of our hospitality partners and their diners seriously. If you believe you have discovered a vulnerability in Infinidine, please disclose it responsibly to our engineering team.
            </p>
          </div>
          <div className="shrink-0">
            <a
              href="mailto:security@infinidine.com"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#193C32] text-white text-sm font-semibold hover:bg-[#193C32]/90 transition shadow-xs"
            >
              <span>Contact Security Team</span>
            </a>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 px-6 lg:px-8 bg-[#193C32] text-white">
        <div className="max-w-site mx-auto text-center">
          <h2 className="text-3xl font-sora font-bold tracking-tight">
            Deploy Infinidine with complete confidence.
          </h2>
          <p className="mt-3 text-sm md:text-base text-[#A7B6A6] max-w-lg mx-auto">
            Experience our secure, multi-tenant hospitality operating system in your café today.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
            <a
              href="https://cafestore-admin.vercel.app/signup"
              target="_blank"
              rel="noopener noreferrer"
              className="px-6 py-3 rounded-lg bg-[#C47B51] text-white text-xs font-semibold hover:bg-[#C47B51]/90 transition"
            >
              Start 14-Day Free Trial
            </a>
            <Link
              to="/contact"
              className="px-6 py-3 rounded-lg border border-white/20 text-white text-xs font-semibold hover:bg-white/10 transition"
            >
              Speak with Security Compliance
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
