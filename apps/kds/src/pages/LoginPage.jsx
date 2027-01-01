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
import { CafeLogo } from '@cafe/shared';

export default function LoginPage() {
  const tenant = useTenant();
  const { login, pendingCafeSelection, selectCafe, cancelCafeSelection } = useAuth();
  const [selectingCafeId, setSelectingCafeId] = useState('');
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

  const handleSelectCafe = async (cafeId) => {
    if (!cafeId || selectingCafeId) return;
    setSelectingCafeId(cafeId);
    setError('');
    try {
      await selectCafe(cafeId);
    } catch (err) {
      setError(err.message || 'Unable to select cafe. Please try again.');
    } finally {
      setSelectingCafeId('');
    }
  };

  const isButtonDisabled = loading || rateLimitCountdown > 0;
  const cafeDisplayName =
    tenant?.id && tenant?.name && tenant.name !== 'Café' ? tenant.name : 'Kitchen Display';

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-x-hidden bg-theme-background p-3.5 font-body text-theme-text-primary sm:p-6 lg:p-8">
      {/* Top-Left Decorative Theme Corner Curves */}
      <svg
        aria-hidden="true"
        viewBox="0 0 380 380"
        fill="none"
        className="pointer-events-none fixed top-0 left-0 z-0 h-44 w-44 sm:h-64 sm:w-64 lg:h-80 lg:w-80"
        preserveAspectRatio="none"
      >
        <path
          d="M0 0 H330 C280 72, 210 112, 145 156 C85 198, 56 266, 0 330 Z"
          fill="var(--theme-primary)"
          opacity="0.09"
        />
        <path
          d="M350 0 C295 78, 224 122, 154 170 C90 214, 58 286, 0 355"
          stroke="var(--theme-secondary)"
          strokeWidth="1.2"
          strokeOpacity="0.35"
          strokeLinecap="round"
        />
      </svg>

      {/* Bottom-Right Decorative Theme Corner Curves */}
      <svg
        aria-hidden="true"
        viewBox="0 0 380 380"
        fill="none"
        className="pointer-events-none fixed bottom-0 right-0 z-0 h-44 w-44 sm:h-64 sm:w-64 lg:h-80 lg:w-80"
        preserveAspectRatio="none"
      >
        <path
          d="M380 380 H50 C100 308, 170 268, 235 224 C295 182, 324 114, 380 50 Z"
          fill="var(--theme-primary-hover)"
          opacity="0.09"
        />
        <path
          d="M30 380 C85 302, 156 258, 226 210 C290 166, 322 94, 380 25"
          stroke="var(--theme-secondary)"
          strokeWidth="1.2"
          strokeOpacity="0.35"
          strokeLinecap="round"
        />
      </svg>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: 'easeOut' }}
        className="relative z-10 grid w-full max-w-[1060px] grid-cols-1 overflow-hidden rounded-[28px] border border-theme-border bg-theme-surface shadow-[0_24px_64px_-16px_rgb(var(--theme-primary-rgb)/0.16),0_4px_20px_-6px_rgba(0,0,0,0.08)] md:grid-cols-12"
      >
        {/* ── Left Branded Panel ───────────────── */}
        <aside
          style={{ background: 'linear-gradient(155deg, var(--theme-primary-active) 0%, var(--theme-primary-hover) 48%, var(--theme-primary) 100%)' }}
          className="relative flex flex-col justify-between overflow-hidden p-5 text-theme-primary-foreground sm:p-6 md:col-span-5 md:p-6 lg:p-8"
        >
          {/* Subtle Decorative Curves Inside Panel */}
          <svg
            aria-hidden="true"
            viewBox="0 0 420 620"
            fill="none"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
            preserveAspectRatio="none"
          >
            <path
              d="M-30 95 C90 45, 220 120, 320 40 C380 -8, 430 15, 460 55"
              stroke="var(--theme-primary-foreground)"
              strokeWidth="1.1"
              strokeOpacity="0.45"
            />
            <path
              d="M-20 520 C110 470, 210 560, 350 485 C400 458, 430 430, 460 410"
              stroke="var(--theme-primary-foreground)"
              strokeWidth="1.1"
              strokeOpacity="0.35"
            />
            <circle cx="380" cy="80" r="110" stroke="var(--theme-primary-foreground)" strokeWidth="0.9" strokeOpacity="0.22" />
          </svg>

          <div className="relative z-10 space-y-4 md:space-y-5">
            {/* Brand Header */}
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-3 min-w-0">
                <CafeLogo tenant={tenant} size={44} roundedClass="rounded-2xl" />
                <div className="min-w-0">
                  <div className="truncate font-display text-base sm:text-lg font-extrabold tracking-tight text-theme-primary-foreground">
                    {cafeDisplayName}
                  </div>
                  <div className="truncate text-[11px] font-medium text-theme-primary-foreground opacity-85">
                    Kitchen Display System (KDS)
                  </div>
                </div>
              </div>
            </div>

            {/* Main Heading & Description */}
            <div className="space-y-1.5 pt-1">
              <h2 className="font-display text-xl sm:text-2xl font-extrabold leading-snug tracking-tight text-theme-primary-foreground">
                Real-Time Kitchen &amp; Bar Ticket Board
              </h2>
              <p className="text-xs leading-relaxed text-theme-primary-foreground opacity-85">
                Track incoming orders by station, manage prep timers, and signal ready-to-serve tickets to front-of-house staff in real time.
              </p>
            </div>

            {/* Framed Kitchen & Digital Display Showcase */}
            <div className="relative h-36 sm:h-40 md:h-44 overflow-hidden rounded-2xl border border-white/20 bg-black/40 shadow-md">
              <img
                src="/images/cafe-hero-clean.jpg"
                alt="Chef and barista working with digital kitchen display"
                className="h-full w-full object-cover object-center"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent"
                aria-hidden="true"
              />

              {/* Sleek Miniature Digital KDS Ticket Card Overlay */}
              <div className="hidden sm:flex absolute top-2.5 right-2.5 items-center gap-2 rounded-xl border border-white/25 bg-black/65 px-2.5 py-1.5 text-[10px] text-white backdrop-blur-xs shadow-sm">
                <span className="flex h-2 w-2 rounded-full bg-theme-success animate-pulse" />
                <div className="leading-tight">
                  <div className="font-bold text-white">#ORD-204 · Table 4</div>
                  <div className="text-[9px] text-white/80">2× Flat White · Cooking</div>
                </div>
              </div>

              <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 text-[10px] lg:text-[11px] font-semibold text-white">
                <span className="whitespace-nowrap rounded-lg border border-white/20 bg-black/60 px-2 lg:px-2.5 py-1 backdrop-blur-xs">
                  Chef &amp; Barista Board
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
                <div key={label} className="flex items-center gap-2.5 text-xs text-theme-primary-foreground opacity-95">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-theme-primary-foreground">
                    <Icon size={14} />
                  </span>
                  <span className="leading-snug">{label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Bottom Auth & Security Indicator */}
          <div className="relative z-10 mt-4 md:mt-6 flex items-center justify-between border-t border-white/15 pt-3.5 text-[11px] font-medium text-theme-primary-foreground opacity-85">
            <span>Kitchen &amp; Bar Station Auth</span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-theme-primary-foreground">
              <ShieldCheck size={14} className="text-theme-primary-foreground" />
              Encrypted
            </span>
          </div>
        </aside>

        {/* ── Right Login Panel ────────────────── */}
        <section className="relative flex flex-col justify-center bg-theme-surface p-6 sm:p-8 md:col-span-7 md:p-7 lg:p-11">
          <div className="mx-auto w-full max-w-md">
            {/* Heading */}
            <div className="mb-7 space-y-2">
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-theme-text-primary sm:text-3xl">
                Sign in to Kitchen Board
              </h1>
              <p className="text-xs font-medium text-theme-text-secondary sm:text-sm">
                Cook, Barista &amp; Kitchen Staff Live Ticket Board
              </p>
            </div>

            {/* Cold start waking notice */}
            {isWaking && loading && (
              <div className="mb-5 flex items-center gap-3 rounded-xl border border-theme-primary-border bg-theme-primary-subtle p-3.5 text-xs text-theme-primary-text">
                <Loader2 size={18} className="shrink-0 animate-spin text-theme-primary-text" />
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
                    ? 'border-theme-warning-border bg-theme-warning-bg text-theme-warning-text'
                    : 'border-theme-danger-border bg-theme-danger-bg text-theme-danger-text'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {rateLimitCountdown > 0 ? (
                    <Clock size={16} className="mt-0.5 shrink-0 animate-spin text-theme-warning" />
                  ) : (
                    <AlertCircle size={16} className="mt-0.5 shrink-0 text-theme-danger" />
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
                    className="mt-1 inline-flex items-center justify-center gap-1.5 self-start rounded-lg bg-theme-primary px-3.5 py-1.5 text-xs font-bold text-theme-primary-foreground shadow-xs transition hover:bg-theme-primary-hover cursor-pointer"
                  >
                    <RotateCw size={13} />
                    <span>Retry</span>
                  </button>
                )}
              </div>
            )}

            {/* Minimalist Underline-Only Form or Multi-Cafe Selector */}
            {pendingCafeSelection?.cafes?.length > 0 ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-theme-primary-border bg-theme-primary-subtle p-3.5 text-xs text-theme-text-primary">
                  <p className="font-bold text-theme-primary-text">Select Authorized Café</p>
                  <p className="mt-1 text-theme-text-secondary">
                    Your account has access to multiple cafés. Choose which Kitchen Display board to open.
                  </p>
                </div>
                <div className="space-y-2.5">
                  {pendingCafeSelection.cafes.map((c) => {
                    const isBusy = selectingCafeId === c.cafeId;
                    return (
                      <button
                        key={c.cafeId}
                        type="button"
                        disabled={Boolean(selectingCafeId)}
                        onClick={() => handleSelectCafe(c.cafeId)}
                        className="flex w-full items-center justify-between rounded-xl border border-theme-border bg-theme-surface px-4 py-3 text-left transition hover:border-theme-primary hover:bg-theme-surface-elevated disabled:opacity-60 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-bold text-theme-text-primary">{c.name}</div>
                          <div className="mt-0.5 text-[11px] font-medium capitalize text-theme-text-secondary">
                            Role: {c.role} · /{c.slug}
                          </div>
                        </div>
                        {isBusy ? (
                          <Loader2 size={16} className="shrink-0 animate-spin text-theme-primary-text" />
                        ) : (
                          <ArrowRight size={16} className="shrink-0 text-theme-primary-text" />
                        )}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    cancelCafeSelection();
                    setError('');
                  }}
                  className="text-xs font-semibold text-theme-text-secondary hover:text-theme-primary-text cursor-pointer"
                >
                  ← Back to credentials
                </button>
              </div>
            ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Staff Email */}
              <div className="group relative">
                <label
                  htmlFor="kds-staff-email"
                  className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-theme-text-secondary transition-colors group-focus-within:text-theme-primary-text"
                >
                  Staff Email
                </label>
                <div className="relative flex items-center border-b border-theme-border-strong transition-colors duration-200 focus-within:border-theme-primary">
                  <Mail
                    size={17}
                    strokeWidth={1.8}
                    className="shrink-0 text-theme-text-secondary transition-colors duration-200 group-focus-within:text-theme-primary-text"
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
                    className="kds-login-input w-full border-0 bg-transparent py-3 pl-3 pr-2 text-sm text-theme-text-primary placeholder:text-theme-text-muted focus:outline-none focus-visible:outline-none focus:ring-0 disabled:cursor-not-allowed disabled:opacity-60"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-px left-0 h-[2px] w-full origin-center scale-x-0 opacity-0 bg-theme-primary transition-all duration-200 group-focus-within:scale-x-100 group-focus-within:opacity-100"
                  />
                </div>
              </div>

              {/* Password */}
              <div className="group relative">
                <label
                  htmlFor="kds-staff-password"
                  className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-theme-text-secondary transition-colors group-focus-within:text-theme-primary-text"
                >
                  Password
                </label>
                <div className="relative flex items-center border-b border-theme-border-strong transition-colors duration-200 focus-within:border-theme-primary">
                  <Lock
                    size={17}
                    strokeWidth={1.8}
                    className="shrink-0 text-theme-text-secondary transition-colors duration-200 group-focus-within:text-theme-primary-text"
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
                    className="kds-login-input w-full border-0 bg-transparent py-3 pl-3 pr-10 text-sm text-theme-text-primary placeholder:text-theme-text-muted focus:outline-none focus-visible:outline-none focus:ring-0 disabled:cursor-not-allowed disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-0 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-theme-text-secondary transition-colors hover:text-theme-primary-text focus-visible:outline-none focus-visible:text-theme-primary-text cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={17} strokeWidth={1.8} /> : <Eye size={17} strokeWidth={1.8} />}
                  </button>
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-px left-0 h-[2px] w-full origin-center scale-x-0 opacity-0 bg-theme-primary transition-all duration-200 group-focus-within:scale-x-100 group-focus-within:opacity-100"
                  />
                </div>
              </div>

              {/* Two-Factor Code (when required) */}
              {requiresTwoFactor && (
                <div className="group relative">
                  <label
                    htmlFor="kds-two-factor"
                    className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-theme-primary-text"
                  >
                    2FA Verification Code
                  </label>
                  <div className="relative flex items-center border-b border-theme-border-strong transition-colors duration-200 focus-within:border-theme-primary">
                    <ShieldCheck
                      size={17}
                      strokeWidth={1.8}
                      className="shrink-0 text-theme-text-secondary transition-colors duration-200 group-focus-within:text-theme-primary-text"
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
                      className="kds-login-input w-full border-0 bg-transparent py-3 pl-3 pr-2 font-mono text-sm tracking-[0.3em] text-theme-text-primary placeholder:font-sans placeholder:tracking-normal placeholder:text-theme-text-muted focus:outline-none focus-visible:outline-none focus:ring-0 disabled:cursor-not-allowed disabled:opacity-60"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -bottom-px left-0 h-[2px] w-full origin-center scale-x-0 opacity-0 bg-theme-primary transition-all duration-200 group-focus-within:scale-x-100 group-focus-within:opacity-100"
                    />
                  </div>
                </div>
              )}

              {/* Submit Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isButtonDisabled}
                  className="group flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-theme-primary px-5 py-3.5 text-sm font-bold text-theme-primary-foreground shadow-[0_8px_20px_-6px_rgb(var(--theme-primary-rgb)/0.38)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-theme-primary-hover hover:shadow-[0_14px_28px_-8px_rgb(var(--theme-primary-rgb)/0.48)] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:translate-y-0 cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 size={18} className="animate-spin text-theme-primary-foreground" />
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
            )}

            {/* Quick Navigation Footer */}
            <div className="mt-7 flex flex-wrap items-center justify-between gap-2 border-t border-theme-border pt-5 text-xs text-theme-text-secondary">
              <a
                href={env.posUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[32px] items-center gap-1.5 px-1 font-semibold transition-colors hover:text-theme-primary-text"
              >
                <Monitor size={14} className="text-theme-primary-text" />
                <span>POS Register</span>
                <ExternalLink size={11} className="opacity-70" />
              </a>

              <span className="text-theme-border-strong" aria-hidden="true">·</span>

              <a
                href={env.adminUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[32px] items-center gap-1.5 px-1 font-semibold transition-colors hover:text-theme-primary-text"
              >
                <LayoutDashboard size={14} className="text-theme-primary-text" />
                <span>Back Office</span>
                <ExternalLink size={11} className="opacity-70" />
              </a>

              <span className="text-theme-border-strong" aria-hidden="true">·</span>

              <a
                href={env.customerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[32px] items-center gap-1.5 px-1 font-semibold transition-colors hover:text-theme-primary-text"
              >
                <Store size={14} className="text-theme-primary-text" />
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
