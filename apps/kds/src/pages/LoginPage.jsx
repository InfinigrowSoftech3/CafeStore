import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  Flame,
  LayoutDashboard,
  Loader2,
  Lock,
  Mail,
  Monitor,
  RotateCw,
  ShieldCheck,
  Store,
  UtensilsCrossed,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';
import { env } from '../config/env';
import { wakeServer } from '../services/api';

export default function LoginPage() {
  const tenant = useTenant();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [requiresTwoFactor, setRequiresTwoFactor] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [rateLimitCountdown, setRateLimitCountdown] = useState(0);
  const [isWaking, setIsWaking] = useState(false);
  const [isTimeoutError, setIsTimeoutError] = useState(false);

  useEffect(() => {
    wakeServer();
  }, []);

  useEffect(() => {
    if (rateLimitCountdown <= 0) return;
    const interval = setInterval(() => {
      setRateLimitCountdown((prev) => {
        if (prev <= 1) {
          setError('');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [rateLimitCountdown]);

  const handleSubmit = async (event) => {
    if (event && typeof event.preventDefault === 'function') event.preventDefault();
    if (loading || rateLimitCountdown > 0) return;

    if (!email || !password) {
      setError('Please enter your kitchen staff email and password.');
      return;
    }

    setLoading(true);
    setIsWaking(false);
    setIsTimeoutError(false);
    setError('');

    const wakeTimer = setTimeout(() => {
      setIsWaking(true);
    }, 4000);

    try {
      await login(email, password, twoFactorCode);
      clearTimeout(wakeTimer);
      setIsWaking(false);
    } catch (err) {
      clearTimeout(wakeTimer);
      setIsWaking(false);

      if (err.code === 'TWO_FACTOR_REQUIRED') {
        setRequiresTwoFactor(true);
      }

      const isTimeout =
        err.isTimeout ||
        err.code === 'ECONNABORTED' ||
        Boolean(err.message && /timeout|taking too long|network\s*error/i.test(err.message)) ||
        !err.response;

      if (err.status === 429 || err.code === 'RATE_LIMITED') {
        setIsTimeoutError(false);
        const retrySec = Number(err.retryAfter) || 30;
        setRateLimitCountdown(retrySec);
        setError(`Too many login attempts. Please wait ${retrySec} seconds before trying again.`);
      } else if (isTimeout) {
        setIsTimeoutError(true);
        setError('Server is taking too long. Please try again');
      } else {
        setIsTimeoutError(false);
        setError(err.message || 'Unable to sign in. Please verify your credentials.');
      }
    } finally {
      clearTimeout(wakeTimer);
      setLoading(false);
    }
  };

  const isButtonDisabled = loading || rateLimitCountdown > 0;
  const cafeDisplayName =
    tenant?.name && tenant.name !== 'Café' ? tenant.name : 'CafeStore';

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-x-hidden bg-[#FAF8F2] p-3.5 font-body text-[#142D26] sm:p-6 lg:p-8">
      {/* Top-Left Decorative Dark-Green & Gold Corner Curves */}
      <svg
        aria-hidden="true"
        viewBox="0 0 380 380"
        fill="none"
        className="pointer-events-none fixed top-0 left-0 z-0 h-44 w-44 sm:h-64 sm:w-64 lg:h-80 lg:w-80"
        preserveAspectRatio="none"
      >
        <path
          d="M0 0 H330 C280 72, 210 112, 145 156 C85 198, 56 266, 0 330 Z"
          fill="#033D2E"
          opacity="0.12"
        />
        <path
          d="M350 0 C295 78, 224 122, 154 170 C90 214, 58 286, 0 355"
          stroke="#D4AF63"
          strokeWidth="1.4"
          strokeOpacity="0.65"
          strokeLinecap="round"
        />
      </svg>

      {/* Bottom-Right Decorative Dark-Green & Gold Corner Curves */}
      <svg
        aria-hidden="true"
        viewBox="0 0 380 380"
        fill="none"
        className="pointer-events-none fixed bottom-0 right-0 z-0 h-44 w-44 sm:h-64 sm:w-64 lg:h-80 lg:w-80"
        preserveAspectRatio="none"
      >
        <path
          d="M380 380 H50 C100 308, 170 268, 235 224 C295 182, 324 114, 380 50 Z"
          fill="#064E3B"
          opacity="0.12"
        />
        <path
          d="M30 380 C85 302, 156 258, 226 210 C290 166, 322 94, 380 25"
          stroke="#D4AF63"
          strokeWidth="1.4"
          strokeOpacity="0.65"
          strokeLinecap="round"
        />
      </svg>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: 'easeOut' }}
        className="relative z-10 grid w-full max-w-[1060px] grid-cols-1 overflow-hidden rounded-[28px] border border-[#D4AF63]/25 bg-[#FFFFFF] shadow-[0_24px_64px_-16px_rgba(3,61,46,0.18),0_4px_20px_-6px_rgba(20,45,38,0.08)] md:grid-cols-12"
      >
        {/* ── Left Dark Forest-Green Branding Panel ───────────────── */}
        <aside className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#033D2E] via-[#064E3B] to-[#087A50] p-5 text-white sm:p-6 md:col-span-5 md:p-6 lg:p-8">
          {/* Champagne-Gold Decorative Curves Inside Panel */}
          <svg
            aria-hidden="true"
            viewBox="0 0 420 620"
            fill="none"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-40"
            preserveAspectRatio="none"
          >
            <path
              d="M-30 95 C90 45, 220 120, 320 40 C380 -8, 430 15, 460 55"
              stroke="#D4AF63"
              strokeWidth="1.1"
              strokeOpacity="0.55"
            />
            <path
              d="M-20 520 C110 470, 210 560, 350 485 C400 458, 430 430, 460 410"
              stroke="#D4AF63"
              strokeWidth="1.1"
              strokeOpacity="0.45"
            />
            <circle cx="380" cy="80" r="110" stroke="#D4AF63" strokeWidth="0.8" strokeOpacity="0.25" />
          </svg>

          <div className="relative z-10 space-y-4 md:space-y-5">
            {/* Brand Header & Status Badge */}
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#D4AF63]/45 bg-[#033D2E]/80 shadow-sm">
                  <img
                    src={tenant?.logoUrl || '/logo.png'}
                    alt="CafeStore logo"
                    className="h-8 w-8 object-contain"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                </div>
                <div className="min-w-0">
                  <div className="truncate font-display text-base sm:text-lg font-extrabold tracking-tight text-white">
                    {cafeDisplayName}
                  </div>
                  <div className="truncate text-[11px] font-medium text-[#DCFCE7]/80">
                    Kitchen Display System (KDS)
                  </div>
                </div>
              </div>

              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#D4AF63]/45 bg-[#033D2E]/70 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#FAF8F2]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E] animate-pulse" />
                KITCHEN KDS
              </span>
            </div>

            {/* Main Heading & Description */}
            <div className="space-y-1.5 pt-1">
              <h2 className="font-display text-xl sm:text-2xl font-extrabold leading-snug tracking-tight text-white">
                Real-Time Kitchen &amp; Bar Ticket Board
              </h2>
              <p className="text-xs leading-relaxed text-[#DCFCE7]/85">
                Track incoming orders by station, manage prep timers, and signal ready-to-serve tickets to front-of-house staff in real time.
              </p>
            </div>

            {/* Framed Kitchen & Digital Display Showcase */}
            <div className="relative h-36 sm:h-40 md:h-44 overflow-hidden rounded-2xl border border-[#D4AF63]/35 bg-[#033D2E]/70 shadow-md">
              <img
                src="/images/cafe-hero-clean.jpg"
                alt="Chef and barista working with digital kitchen display"
                className="h-full w-full object-cover object-center"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-[#033D2E]/90 via-[#064E3B]/30 to-transparent"
                aria-hidden="true"
              />

              {/* Sleek Miniature Digital KDS Ticket Card Overlay */}
              <div className="hidden sm:flex absolute top-2.5 right-2.5 items-center gap-2 rounded-xl border border-[#D4AF63]/40 bg-[#033D2E]/85 px-2.5 py-1.5 text-[10px] text-white backdrop-blur-xs shadow-sm">
                <span className="flex h-2 w-2 rounded-full bg-[#22C55E] animate-pulse" />
                <div className="leading-tight">
                  <div className="font-bold text-[#FAF8F2]">#ORD-204 · Table 4</div>
                  <div className="text-[9px] text-[#D4AF63]">2× Flat White · Cooking</div>
                </div>
              </div>

              <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 text-[10px] lg:text-[11px] font-semibold text-white">
                <span className="whitespace-nowrap rounded-lg border border-white/20 bg-[#033D2E]/85 px-2 lg:px-2.5 py-1 backdrop-blur-xs">
                  Chef &amp; Barista Board
                </span>
                <span className="inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg border border-[#D4AF63]/35 bg-[#033D2E]/80 px-2 lg:px-2.5 py-1 text-[#D4AF63] backdrop-blur-xs">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" />
                  Live SSE Stream
                </span>
              </div>
            </div>

            {/* Three Feature Highlights */}
            <div className="hidden sm:block space-y-2.5 pt-1">
              {[
                { icon: Flame, label: 'One-tap Start Cooking, Ready & Complete transitions.' },
                { icon: UtensilsCrossed, label: 'Filter tickets by Kitchen, Bar, Bakery & Dessert.' },
                { icon: Bell, label: 'Delay threshold alerts & audio order chimes.' },
              ].map(({ icon: Icon, label }) => (
                <div key={label} className="flex items-center gap-2.5 text-xs text-[#FAF8F2]/90">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#D4AF63]/25 bg-white/10 text-[#D4AF63]">
                    <Icon size={14} />
                  </span>
                  <span className="leading-snug">{label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Bottom Auth & Security Indicator */}
          <div className="relative z-10 mt-4 md:mt-6 flex items-center justify-between border-t border-[#D4AF63]/25 pt-3.5 text-[11px] font-medium text-[#DCFCE7]/80">
            <span>Kitchen &amp; Bar Station Auth</span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#FAF8F2]">
              <ShieldCheck size={14} className="text-[#D4AF63]" />
              Encrypted
            </span>
          </div>
        </aside>

        {/* ── Right Warm White / Cream Login Panel ────────────────── */}
        <section className="relative flex flex-col justify-center bg-gradient-to-b from-[#FFFFFF] via-[#FFFFFF] to-[#FAF8F2]/60 p-6 sm:p-8 md:col-span-7 md:p-7 lg:p-11">
          <div className="mx-auto w-full max-w-md">
            {/* Station Badge & Heading */}
            <div className="mb-7 space-y-2">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#064E3B]/15 bg-[#064E3B]/[0.06] px-3 py-1 text-[11px] font-semibold tracking-wide text-[#064E3B]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#087A50]" />
                <span>Kitchen &amp; Bar Display Station</span>
              </div>
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#142D26] sm:text-3xl">
                Sign in to Kitchen Board
              </h1>
              <p className="text-xs font-medium text-[#718096] sm:text-sm">
                Cook, Barista &amp; Kitchen Staff Live Ticket Board
              </p>
            </div>

            {/* Cold start waking notice */}
            {isWaking && loading && (
              <div className="mb-5 flex items-center gap-3 rounded-xl border border-[#087A50]/25 bg-[#087A50]/[0.07] p-3.5 text-xs text-[#064E3B]">
                <Loader2 size={18} className="shrink-0 animate-spin text-[#087A50]" />
                <span className="font-medium leading-relaxed">
                  Waking up the server, this can take up to a minute on first load…
                </span>
              </div>
            )}

            {/* Error / Rate Limit Notification */}
            {error && (
              <div
                role="alert"
                className={`mb-5 flex flex-col gap-2 rounded-xl border p-3.5 text-xs font-medium ${
                  rateLimitCountdown > 0
                    ? 'border-amber-300 bg-amber-50 text-amber-900'
                    : 'border-rose-200 bg-rose-50 text-rose-900'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {rateLimitCountdown > 0 ? (
                    <Clock size={16} className="mt-0.5 shrink-0 animate-spin text-amber-700" />
                  ) : (
                    <AlertCircle size={16} className="mt-0.5 shrink-0 text-rose-600" />
                  )}
                  <div className="flex-1">
                    <span>{error}</span>
                    {rateLimitCountdown > 0 && (
                      <div className="mt-1 text-[11px] opacity-85">
                        Board will re-enable in <strong className="font-mono">{rateLimitCountdown}s</strong>.
                      </div>
                    )}
                  </div>
                </div>
                {isTimeoutError && (
                  <button
                    type="button"
                    onClick={(e) => handleSubmit(e)}
                    className="mt-1 inline-flex items-center justify-center gap-1.5 self-start rounded-lg bg-[#064E3B] px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#033D2E] cursor-pointer"
                  >
                    <RotateCw size={13} />
                    <span>Retry</span>
                  </button>
                )}
              </div>
            )}

            {/* Minimalist Underline-Only Form */}
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Staff Email */}
              <div className="group relative">
                <label
                  htmlFor="kds-staff-email"
                  className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#718096] transition-colors group-focus-within:text-[#064E3B]"
                >
                  Staff Email
                </label>
                <div className="relative flex items-center border-b border-[#064E3B]/25 transition-colors duration-200 focus-within:border-[#064E3B]">
                  <Mail
                    size={17}
                    strokeWidth={1.8}
                    className="shrink-0 text-[#718096] transition-colors duration-200 group-focus-within:text-[#064E3B]"
                  />
                  <input
                    id="kds-staff-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={loading || rateLimitCountdown > 0}
                    placeholder="chef@yourcafe.com"
                    className="kds-login-input w-full border-0 bg-transparent py-3 pl-3 pr-2 text-sm text-[#142D26] placeholder:text-[#718096]/70 focus:outline-none focus:ring-0 disabled:cursor-not-allowed disabled:opacity-60"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-px left-0 h-[2px] w-full origin-center scale-x-0 opacity-0 bg-[#064E3B] transition-all duration-200 group-focus-within:scale-x-100 group-focus-within:opacity-100"
                  />
                </div>
              </div>

              {/* Password */}
              <div className="group relative">
                <label
                  htmlFor="kds-staff-password"
                  className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#718096] transition-colors group-focus-within:text-[#064E3B]"
                >
                  Password
                </label>
                <div className="relative flex items-center border-b border-[#064E3B]/25 transition-colors duration-200 focus-within:border-[#064E3B]">
                  <Lock
                    size={17}
                    strokeWidth={1.8}
                    className="shrink-0 text-[#718096] transition-colors duration-200 group-focus-within:text-[#064E3B]"
                  />
                  <input
                    id="kds-staff-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading || rateLimitCountdown > 0}
                    placeholder="Enter your password"
                    className="kds-login-input w-full border-0 bg-transparent py-3 pl-3 pr-10 text-sm text-[#142D26] placeholder:text-[#718096]/70 focus:outline-none focus:ring-0 disabled:cursor-not-allowed disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-0 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#718096] transition-colors hover:text-[#064E3B] focus-visible:outline-none focus-visible:text-[#064E3B] cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={17} strokeWidth={1.8} /> : <Eye size={17} strokeWidth={1.8} />}
                  </button>
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-px left-0 h-[2px] w-full origin-center scale-x-0 opacity-0 bg-[#064E3B] transition-all duration-200 group-focus-within:scale-x-100 group-focus-within:opacity-100"
                  />
                </div>
              </div>

              {/* Two-Factor Code (when required) */}
              {requiresTwoFactor && (
                <div className="group relative">
                  <label
                    htmlFor="kds-two-factor"
                    className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#064E3B]"
                  >
                    2FA Verification Code
                  </label>
                  <div className="relative flex items-center border-b border-[#064E3B]/25 transition-colors duration-200 focus-within:border-[#064E3B]">
                    <ShieldCheck
                      size={17}
                      strokeWidth={1.8}
                      className="shrink-0 text-[#718096] transition-colors duration-200 group-focus-within:text-[#064E3B]"
                    />
                    <input
                      id="kds-two-factor"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      required
                      value={twoFactorCode}
                      onChange={(e) => setTwoFactorCode(e.target.value)}
                      disabled={loading || rateLimitCountdown > 0}
                      placeholder="6-digit code"
                      maxLength={6}
                      className="kds-login-input w-full border-0 bg-transparent py-3 pl-3 pr-2 font-mono text-sm tracking-[0.3em] text-[#142D26] placeholder:font-sans placeholder:tracking-normal placeholder:text-[#718096]/70 focus:outline-none focus:ring-0 disabled:cursor-not-allowed disabled:opacity-60"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -bottom-px left-0 h-[2px] w-full origin-center scale-x-0 bg-[#064E3B] transition-transform duration-200 group-focus-within:scale-x-100"
                    />
                  </div>
                </div>
              )}

              {/* Submit Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isButtonDisabled}
                  className="group flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#033D2E] via-[#064E3B] to-[#087A50] px-5 py-3.5 text-sm font-bold text-white shadow-[0_8px_20px_-6px_rgba(6,78,59,0.38)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-8px_rgba(6,78,59,0.48)] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:translate-y-0 cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 size={18} className="animate-spin text-white" />
                      <span className="text-xs font-semibold">
                        {isWaking
                          ? 'Waking up the server, this can take up to a minute on first load…'
                          : 'Connecting Board...'}
                      </span>
                    </>
                  ) : rateLimitCountdown > 0 ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                      <Clock size={15} />
                      <span>Wait {rateLimitCountdown}s to retry</span>
                    </span>
                  ) : (
                    <>
                      <span>Sign in to Kitchen Board</span>
                      <ArrowRight
                        size={17}
                        strokeWidth={2.2}
                        className="transition-transform duration-200 group-hover:translate-x-0.5"
                      />
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* Quick Navigation Footer */}
            <div className="mt-7 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E0D5] pt-5 text-xs text-[#718096]">
              <a
                href={env.posUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[32px] items-center gap-1.5 px-1 font-semibold transition-colors hover:text-[#064E3B]"
              >
                <Monitor size={14} className="text-[#087A50]" />
                <span>POS Register</span>
                <ExternalLink size={11} className="opacity-70" />
              </a>

              <span className="text-[#D4AF63]/60" aria-hidden="true">·</span>

              <a
                href={env.adminUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[32px] items-center gap-1.5 px-1 font-semibold transition-colors hover:text-[#064E3B]"
              >
                <LayoutDashboard size={14} className="text-[#087A50]" />
                <span>Back Office</span>
                <ExternalLink size={11} className="opacity-70" />
              </a>

              <span className="text-[#D4AF63]/60" aria-hidden="true">·</span>

              <a
                href={env.customerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[32px] items-center gap-1.5 px-1 font-semibold transition-colors hover:text-[#064E3B]"
              >
                <Store size={14} className="text-[#087A50]" />
                <span>Storefront</span>
                <ExternalLink size={11} className="opacity-70" />
              </a>
            </div>
          </div>
        </section>
      </motion.div>
    </div>
  );
}
