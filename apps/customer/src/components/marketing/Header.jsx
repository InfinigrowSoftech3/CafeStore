import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, ArrowRight, ExternalLink, ChevronDown } from 'lucide-react';
import InfinidineLogo from '../brand/InfinidineLogo';

const NAV_LINKS = [
  { label: 'Products', path: '/products', hasDropdown: true },
  { label: 'Features', path: '/features' },
  { label: 'Pricing', path: '/pricing' },
  { label: 'Live Demos', path: '/demo' },
  { label: 'Contact', path: '/contact' },
];

const PRODUCT_ITEMS = [
  {
    name: 'INFINIDINE QR Ordering',
    desc: 'Mobile-first guest ordering with table QR & payments',
    path: '/products/qr-ordering',
    badge: 'Guest Experience',
  },
  {
    name: 'INFINIDINE POS',
    desc: 'Lightning-fast counter register with offline sync',
    path: '/products/pos',
    badge: 'Operations',
  },
  {
    name: 'INFINIDINE KDS',
    desc: 'Real-time kitchen tickets with timers & audio alerts',
    path: '/products/kds',
    badge: 'Kitchen Flow',
  },
  {
    name: 'INFINIDINE Management',
    desc: 'Inventory recipes, GST billing & multi-outlet analytics',
    path: '/products/management',
    badge: 'Enterprise Hub',
  },
];

export default function Header() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isProductsOpen, setIsProductsOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 15);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close mobile drawer on route change
  useEffect(() => {
    setIsMobileMenuOpen(false);
    setIsProductsOpen(false);
  }, [location.pathname]);

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isMobileMenuOpen]);

  // Close mobile menu on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsMobileMenuOpen(false);
        setIsProductsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const isActive = (path) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  return (
    <header
      className={`sticky top-0 z-50 w-full transition-all duration-200 ${
        isScrolled
          ? 'bg-[#F5F2E9]/95 backdrop-blur-md border-b border-[#A7B6A6]/30 shadow-subtle'
          : 'bg-[#F5F2E9] border-b border-transparent'
      }`}
    >
      <div className="max-w-site mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-18 items-center justify-between gap-4">
          {/* Left: Brand Logo */}
          <Link
            to="/"
            className="group flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#193C32] rounded-lg"
            aria-label="INFINIDINE Homepage"
          >
            <InfinidineLogo size="md" showTagline={true} />
          </Link>

          {/* Center: Desktop Navigation */}
          <nav
            className="hidden md:flex items-center gap-1 lg:gap-2"
            aria-label="Primary Navigation"
          >
            {NAV_LINKS.map((link) => {
              const active = isActive(link.path);

              if (link.hasDropdown) {
                return (
                  <div
                    key={link.path}
                    className="relative"
                    onMouseEnter={() => setIsProductsOpen(true)}
                    onMouseLeave={() => setIsProductsOpen(false)}
                  >
                    <Link
                      to={link.path}
                      className={`inline-flex items-center gap-1 px-3 py-2 text-sm font-medium rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#193C32] ${
                        active
                          ? 'text-[#193C32] font-semibold bg-[#193C32]/8'
                          : 'text-[#252A27] hover:text-[#193C32] hover:bg-[#193C32]/5'
                      }`}
                      aria-expanded={isProductsOpen}
                      aria-haspopup="true"
                    >
                      <span>{link.label}</span>
                      <ChevronDown
                        size={14}
                        className={`transition-transform duration-200 ${
                          isProductsOpen ? 'rotate-180 text-[#C47B51]' : 'text-[#69726E]'
                        }`}
                      />
                    </Link>

                    {/* Products Dropdown Menu */}
                    {isProductsOpen && (
                      <div className="absolute top-full left-0 w-80 pt-2 z-50">
                        <div className="rounded-xl border border-[#A7B6A6]/30 bg-[#FFFFFF] p-2 shadow-dropdown">
                          <div className="px-3 py-2 border-b border-[#F5F2E9] mb-1">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#69726E]">
                              INFINIDINE Product Suite
                            </span>
                          </div>
                          {PRODUCT_ITEMS.map((item) => (
                            <Link
                              key={item.path}
                              to={item.path}
                              className="group block px-3 py-2.5 rounded-lg transition-colors hover:bg-[#F5F2E9]"
                            >
                              <div className="flex items-center justify-between mb-0.5">
                                <span className="text-sm font-semibold text-[#193C32] group-hover:text-[#C47B51] transition-colors">
                                  {item.name}
                                </span>
                                <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#193C32]/8 text-[#193C32]">
                                  {item.badge}
                                </span>
                              </div>
                              <p className="text-xs text-[#69726E] leading-snug">
                                {item.desc}
                              </p>
                            </Link>
                          ))}
                          <div className="pt-2 mt-1 border-t border-[#F5F2E9] px-3 pb-1">
                            <Link
                              to="/products"
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C47B51] hover:text-[#B0653B]"
                            >
                              <span>Explore All 4 Products</span>
                              <ArrowRight size={12} />
                            </Link>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              }

              return (
                <Link
                  key={link.path}
                  to={link.path}
                  className={`px-3 py-2 text-sm font-medium rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#193C32] ${
                    active
                      ? 'text-[#193C32] font-semibold bg-[#193C32]/8'
                      : 'text-[#252A27] hover:text-[#193C32] hover:bg-[#193C32]/5'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Right: Action CTAs */}
          <div className="hidden sm:flex items-center gap-2.5">
            <a
              href="https://cafestore-admin.vercel.app/login"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-3.5 py-2 text-sm font-medium text-[#252A27] hover:text-[#193C32] hover:bg-[#193C32]/5 rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#193C32]"
            >
              <span>Login</span>
              <ExternalLink size={13} className="text-[#69726E]" />
            </a>

            <Link
              to="/contact"
              className="inline-flex items-center justify-center px-3.5 py-2 text-sm font-medium text-[#193C32] bg-[#FFFFFF] border border-[#A7B6A6]/40 hover:border-[#193C32]/50 hover:bg-[#FAF8F3] rounded-md transition-all shadow-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#193C32]"
            >
              Book a Demo
            </Link>

            <a
              href="https://cafestore-admin.vercel.app/signup"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-[#FFFFFF] bg-[#193C32] hover:bg-[#2A5C4D] rounded-md transition-all shadow-subtle active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C47B51]"
            >
              <span>Start Free Trial</span>
              <ArrowRight size={14} className="text-[#C47B51]" />
            </a>
          </div>

          {/* Mobile Hamburger Button */}
          <div className="flex md:hidden items-center gap-2">
            <a
              href="https://cafestore-admin.vercel.app/signup"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center px-3 py-1.5 text-xs font-semibold text-[#FFFFFF] bg-[#193C32] rounded-md"
            >
              Free Trial
            </a>
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="p-2 text-[#252A27] hover:text-[#193C32] hover:bg-[#193C32]/8 rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#193C32]"
              aria-label={isMobileMenuOpen ? 'Close Menu' : 'Open Menu'}
              aria-expanded={isMobileMenuOpen}
            >
              {isMobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 top-18 z-50 md:hidden bg-[#252A27]/40 backdrop-blur-xs">
          <div className="h-full w-full max-w-sm ml-auto bg-[#FFFFFF] shadow-2xl flex flex-col p-6 overflow-y-auto animate-fade-in border-l border-[#A7B6A6]/20">
            {/* Mobile Navigation Links */}
            <div className="space-y-1 mb-6">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#69726E] px-3 block mb-2">
                Navigation
              </span>
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.path}
                  to={link.path}
                  className={`block px-3 py-2.5 text-base rounded-md transition-colors ${
                    isActive(link.path)
                      ? 'text-[#193C32] font-semibold bg-[#193C32]/8'
                      : 'text-[#252A27] hover:text-[#193C32] hover:bg-[#F5F2E9]'
                  }`}
                >
                  {link.label}
                </Link>
              ))}
            </div>

            {/* Mobile Products Sub-menu */}
            <div className="border-t border-[#F5F2E9] pt-4 mb-6">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#69726E] px-3 block mb-2">
                Hospitality Products
              </span>
              <div className="space-y-1">
                {PRODUCT_ITEMS.map((item) => (
                  <Link
                    key={item.path}
                    to={item.path}
                    className="block px-3 py-2 text-sm text-[#252A27] hover:text-[#193C32] rounded-md hover:bg-[#F5F2E9]"
                  >
                    <span className="font-semibold block">{item.name}</span>
                    <span className="text-xs text-[#69726E]">{item.badge}</span>
                  </Link>
                ))}
              </div>
            </div>

            {/* Mobile Drawer Actions */}
            <div className="mt-auto border-t border-[#F5F2E9] pt-5 space-y-3">
              <a
                href="https://cafestore-admin.vercel.app/signup"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-md text-sm font-semibold text-[#FFFFFF] bg-[#193C32] hover:bg-[#2A5C4D] transition-colors shadow-subtle"
              >
                <span>Start 14-Day Free Trial</span>
                <ArrowRight size={14} className="text-[#C47B51]" />
              </a>

              <Link
                to="/contact"
                className="w-full flex items-center justify-center py-2.5 px-4 rounded-md text-sm font-medium text-[#193C32] bg-[#FAF8F3] border border-[#A7B6A6]/40 hover:bg-[#F5F2E9] transition-colors"
              >
                Book a Demo
              </Link>

              <a
                href="https://cafestore-admin.vercel.app/login"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-center gap-1.5 py-2 px-4 rounded-md text-sm font-medium text-[#69726E] hover:text-[#252A27]"
              >
                <span>Sign in to Café Back Office</span>
                <ExternalLink size={13} />
              </a>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
