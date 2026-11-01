import { Link } from 'react-router-dom';
import { Mail, ArrowUpRight, ShieldCheck, CheckCircle2 } from 'lucide-react';
import InfinidineLogo from '../brand/InfinidineLogo';

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="w-full bg-[#193C32] text-[#F5F2E9] border-t border-[#132F27]">
      <div className="max-w-site mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 lg:gap-8 pb-12 border-b border-[#2A5C4D]/60">
          {/* Brand Intro Column */}
          <div className="lg:col-span-2 space-y-4">
            <Link to="/" className="inline-block" aria-label="INFINIDINE Homepage">
              <InfinidineLogo variant="light" size="lg" showTagline={true} />
            </Link>
            <p className="text-sm text-[#A7B6A6] leading-relaxed max-w-sm">
              The unified operating system for modern cafés. From the first table QR scan to the final GST invoice, connect every team on one intelligent, real-time hospitality platform.
            </p>
            <div className="pt-2 space-y-2">
              <div className="flex items-center gap-2 text-xs text-[#A7B6A6]">
                <ShieldCheck size={14} className="text-[#C47B51] flex-shrink-0" />
                <span>Multi-tenant data isolation &amp; Razorpay compliance</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-[#A7B6A6]">
                <CheckCircle2 size={14} className="text-[#A7B6A6] flex-shrink-0" />
                <span>Engineered by <strong>Infinigrow Softech</strong></span>
              </div>
              <a
                href="mailto:support@infinidine.com"
                className="inline-flex items-center gap-2 text-xs font-medium text-[#F5F2E9] hover:text-[#C47B51] pt-1 transition-colors"
              >
                <Mail size={14} className="text-[#C47B51]" />
                <span>support@infinidine.com</span>
              </a>
            </div>
          </div>

          {/* Product Suite Column */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#A7B6A6]">
              Products
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/products/qr-ordering" className="text-[#F5F2E9]/80 hover:text-[#F5F2E9] transition-colors">
                  QR Table Ordering
                </Link>
              </li>
              <li>
                <Link to="/products/pos" className="text-[#F5F2E9]/80 hover:text-[#F5F2E9] transition-colors">
                  POS Counter Register
                </Link>
              </li>
              <li>
                <Link to="/products/kds" className="text-[#F5F2E9]/80 hover:text-[#F5F2E9] transition-colors">
                  Kitchen Display (KDS)
                </Link>
              </li>
              <li>
                <Link to="/products/management" className="text-[#F5F2E9]/80 hover:text-[#F5F2E9] transition-colors">
                  Café Management Hub
                </Link>
              </li>
              <li>
                <Link to="/demo" className="inline-flex items-center gap-1 text-[#C47B51] hover:text-[#DEB29B] font-medium pt-1">
                  <span>Explore Live Demos</span>
                  <ArrowUpRight size={13} />
                </Link>
              </li>
            </ul>
          </div>

          {/* Platform & Solutions Column */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#A7B6A6]">
              Platform
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/features" className="text-[#F5F2E9]/80 hover:text-[#F5F2E9] transition-colors">
                  All Features
                </Link>
              </li>
              <li>
                <Link to="/pricing" className="text-[#F5F2E9]/80 hover:text-[#F5F2E9] transition-colors">
                  Pricing Plans
                </Link>
              </li>
              <li>
                <Link to="/about" className="text-[#F5F2E9]/80 hover:text-[#F5F2E9] transition-colors">
                  About Infinidine
                </Link>
              </li>
              <li>
                <Link to="/security" className="text-[#F5F2E9]/80 hover:text-[#F5F2E9] transition-colors">
                  Security &amp; Isolation
                </Link>
              </li>
              <li>
                <Link to="/contact" className="text-[#F5F2E9]/80 hover:text-[#F5F2E9] transition-colors">
                  Book a Personal Demo
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal & Compliance Column */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#A7B6A6]">
              Legal &amp; Trust
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/privacy" className="text-[#F5F2E9]/80 hover:text-[#F5F2E9] transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="text-[#F5F2E9]/80 hover:text-[#F5F2E9] transition-colors">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link to="/refund-policy" className="text-[#F5F2E9]/80 hover:text-[#F5F2E9] transition-colors">
                  Refund &amp; Cancellation
                </Link>
              </li>
              <li>
                <a
                  href="https://cafestore-admin.vercel.app/login"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#F5F2E9]/80 hover:text-[#F5F2E9] transition-colors"
                >
                  <span>Café Admin Login</span>
                  <ArrowUpRight size={13} className="text-[#A7B6A6]" />
                </a>
              </li>
              <li>
                <a
                  href="https://cafestore-pos.vercel.app"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#F5F2E9]/80 hover:text-[#F5F2E9] transition-colors"
                >
                  <span>POS Terminal Launch</span>
                  <ArrowUpRight size={13} className="text-[#A7B6A6]" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#A7B6A6]">
          <p>
            &copy; {currentYear} INFINIDINE &middot; A product of Infinigrow Softech. All rights reserved.
          </p>
          <div className="flex items-center gap-6">
            <span>Built for modern hospitality operations across India</span>
            <span className="inline-block w-1 h-1 rounded-full bg-[#C47B51]" />
            <span>Razorpay &amp; GST Ready</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
