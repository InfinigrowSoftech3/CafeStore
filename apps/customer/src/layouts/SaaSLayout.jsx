import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Header from '../components/marketing/Header';
import Footer from '../components/marketing/Footer';

/**
 * ScrollToTop ensures scroll position resets when changing routes
 */
function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

export default function SaaSLayout({ children }) {
  useEffect(() => {
    // Keep InfiniDine SaaS marketing pages isolated from any previously visited cafe theme or dark mode
    if (typeof document !== 'undefined') {
      document.documentElement.removeAttribute('data-cafe-theme');
      document.documentElement.setAttribute('data-theme', 'light');
      document.documentElement.classList.remove('dark');
    }
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F2E9] text-[#252A27] font-inter selection:bg-[#193C32] selection:text-[#F5F2E9]">
      <ScrollToTop />
      <Header />
      <main className="flex-1 w-full">
        {children || <Outlet />}
      </main>
      <Footer />
    </div>
  );
}
