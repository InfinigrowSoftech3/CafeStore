import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  Bell,
  ChefHat,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  Flame,
  Loader2,
  Lock,
  Mail,
  Monitor,
  RotateCw,
  ShieldCheck,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';
import { env } from '../config/env';
import { wakeServer } from '../services/api';

export default function LoginPage() {
  const tenant = useTenant();
  const { login, demoLogin } = useAuth();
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

  const handleFillCredentials = (demoEmail, demoPass) => {
    setEmail(demoEmail);
    setPassword(demoPass);
    setError('');
  };

  const isButtonDisabled = loading || rateLimitCountdown > 0;
  const cafeDisplayName =
    tenant?.name && tenant.name !== 'Café' ? tenant.name : 'CafeStore';

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-x-hidden bg-[#F4F8F5] p-4 font-sans text-[#102A20] select-none sm:p-6 lg:p-8">
      {/* Subtle architectural dot background */}
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(#C7DCCD_1.2px,transparent_1.2px)] [background-size:26px_26px] opacity-70"
        aria-hidden="true"
      />

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="relative z-10 grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-[24px] border border-[#DCE8DF] bg-white shadow-[0_20px_50px_rgba(6,78,53,0.09)] lg:grid-cols-12"
      >
        {/* Left Emerald Brand Showcase (Desktop) */}
        <aside className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-[#043D29] via-[#064E35] to-[#087443] p-8 text-white lg:col-span-5 lg:flex">
          <div
            className="pointer-events-none absolute -right-14 -top-16 h-56 w-56 rounded-full bg-white/[0.05]"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-20 -left-16 h-64 w-64 rounded-full border border-white/[0.08]"
            aria-hidden="true"
          />

          <div className="relative z-10 space-y-6">
            {/* Brand Header */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/15 bg-white/10 shadow-xs">
                  <img
                    src={tenant?.logoUrl || '/logo.png'}
                    alt="CafeStore logo"
                    className="h-8 w-8 object-contain"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                </div>
                <div>
                  <div className="font-display text-lg font-extrabold tracking-tight text-white">
                    {cafeDisplayName}
                  </div>
                  <div className="text-[11px] font-medium text-[#DCFCE7]/80">
                    Kitchen Display System (KDS)
                  </div>
                </div>
              </div>

              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#22C55E]/40 bg-[#22C55E]/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#DCFCE7]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" />
                Kitchen KDS
              </span>
            </div>

            {/* Hero Headline */}
            <div className="space-y-2 pt-2">
              <h2 className="font-display text-2xl font-extrabold leading-snug tracking-tight text-white">
                Real-Time Kitchen &amp; Bar Ticket Board
              </h2>
              <p className="text-xs leading-relaxed text-[#DCFCE7]/85">
                Track incoming orders by station, manage prep timers, and signal ready-to-serve tickets to front-of-house staff in real time.
              </p>
            </div>

            {/* Framed Cafe Interior Visual */}
            <div className="relative h-40 overflow-hidden rounded-2xl border border-white/15 bg-[#043B27]/50 shadow-sm">
              <img
                src="/images/cafe-hero-clean.jpg"
                alt="CafeStore kitchen and dining room"
                className="h-full w-full object-cover object-center"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-[#043D29]/80 via-[#064E35]/20 to-transparent"
                aria-hidden="true"
              />
              <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between text-[11px] font-semibold text-white">
                <span className="rounded-md border border-white/15 bg-[#064E35]/85 px-2.5 py-1 backdrop-blur-xs">
                  Chef &amp; Barista Board
                </span>
                <span className="text-[#DCFCE7]">Live SSE Stream</span>
              </div>
            </div>

            {/* Feature Highlights */}
            <div className="space-y-2.5 pt-1">
              {[
                { icon: Flame, label: 'One-tap Start Cooking, Ready & Complete transitions' },
                { icon: UtensilsCrossed, label: 'Filter tickets by Kitchen, Bar, Bakery & Dessert' },
                { icon: Bell, label: 'Delay threshold alerts & audio order chimes' },
              ].map(({ icon: Icon, label }) => (
                <div key={label} className="flex items-center gap-2.5 text-xs text-[#DCFCE7]/90">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-[#22C55E]">
                    <Icon size={14} />
                  </span>
                  <span>{label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="relative z-10 mt-6 flex items-center justify-between border-t border-white/15 pt-4 text-[11px] font-medium text-[#DCFCE7]/75">
            <span>Kitchen &amp; Bar Station Auth</span>
            <span className="inline-flex items-center gap-1 text-[#DCFCE7]">
              <ShieldCheck size={13} className="text-[#22C55E]" />
              Encrypted
            </span>
          </div>
        </aside>

        {/* Right Sign-In Form Panel */}
        <section className="flex flex-col justify-center p-6 sm:p-8 lg:col-span-7 lg:p-10">
          {/* Compact Mobile/Tablet Header */}
          <div className="mb-6 flex items-center justify-between gap-3 lg:hidden">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-[#064E35] to-[#087443] text-white shadow-xs">
                <img
                  src={tenant?.logoUrl || '/logo.png'}
                  alt="CafeStore logo"
                  className="h-7 w-7 object-contain"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              </div>
              <div>
                <div className="font-display text-base font-extrabold text-[#102A20] leading-tight">
                  {cafeDisplayName}
                </div>
                <div className="text-[11px] font-medium text-[#64748B]">
                  Kitchen Display (KDS)
                </div>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#22C55E]/30 bg-[#DCFCE7] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#064E35]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" />
              KDS
            </span>
          </div>

          {/* Heading */}
          <div className="mb-6 space-y-1.5">
            <div className="hidden lg:inline-flex items-center gap-1.5 rounded-full border border-[#22C55E]/30 bg-[#DCFCE7] px-3 py-1 text-[11px] font-bold text-[#064E35]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" />
              <span>Kitchen &amp; Bar Display Station</span>
            </div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#102A20] sm:text-3xl">
              {tenant?.name && tenant.name !== 'Café' ? `${tenant.name} KDS` : 'Sign in to Kitchen Board'}
            </h1>
            <p className="text-xs font-medium text-[#64748B] sm:text-sm">
              Cook, Barista &amp; Kitchen Staff Live Ticket Board
            </p>
          </div>

          {/* 1-Click Quick Display Login */}
          <div className="mb-6 rounded-2xl border border-[#DCE8DF] bg-[#F4F8F5] p-4">
            <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#087443]">
              <Sparkles size={14} className="text-[#087443]" />
              <span>Quick Display Login (1-Click)</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={loading}
                onClick={() => demoLogin('kitchen')}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#DCE8DF] bg-white px-3 py-2.5 text-xs font-bold text-[#102A20] shadow-2xs transition-all duration-200 hover:border-[#087443] hover:bg-[#DCFCE7]/40 hover:text-[#064E35] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                <ChefHat size={15} className="text-[#087443]" />
                <span>Kitchen Staff</span>
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => demoLogin('manager')}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#DCE8DF] bg-white px-3 py-2.5 text-xs font-bold text-[#102A20] shadow-2xs transition-all duration-200 hover:border-[#087443] hover:bg-[#DCFCE7]/40 hover:text-[#064E35] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                <ShieldCheck size={15} className="text-[#087443]" />
                <span>Manager</span>
              </button>
            </div>
            <p className="mt-2 text-center text-[11px] font-medium text-[#64748B]">
              Instantly enters board with live kitchen staff privileges
            </p>
          </div>

          <div className="relative mb-5">
            <div className="absolute inset-0 flex items-center" aria-hidden="true">
              <div className="w-full border-t border-[#DCE8DF]" />
            </div>
            <div className="relative flex justify-center text-[11px] font-bold uppercase tracking-wider">
              <span className="bg-white px-3 text-[#64748B]">Or sign in with email</span>
            </div>
          </div>

          {/* Cold start waking notice */}
          {isWaking && loading && (
            <div className="mb-4 flex items-center gap-3 rounded-xl border border-[#22C55E]/35 bg-[#DCFCE7]/70 p-3.5 text-xs text-[#064E35]">
              <Loader2 size={18} className="shrink-0 animate-spin text-[#087443]" />
              <span className="font-medium leading-relaxed">
                Waking up the server, this can take up to a minute on first load…
              </span>
            </div>
          )}

          {/* Error / Rate Limit Notification */}
          {error && (
            <div
              role="alert"
              className={`mb-5 flex flex-col gap-2 rounded-2xl border p-4 text-xs font-medium ${
                rateLimitCountdown > 0
                  ? 'border-amber-300 bg-amber-50 text-amber-900'
                  : 'border-red-200 bg-red-50 text-red-900'
              }`}
            >
              <div className="flex items-start gap-3">
                {rateLimitCountdown > 0 ? (
                  <Clock size={18} className="mt-0.5 shrink-0 animate-spin text-amber-700" />
                ) : (
                  <AlertCircle size={18} className="mt-0.5 shrink-0 text-[#EF4444]" />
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
                  className="mt-1 inline-flex items-center justify-center gap-1.5 self-start rounded-xl bg-[#064E35] px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#087443] cursor-pointer"
                >
                  <RotateCw size={13} />
                  <span>Retry</span>
                </button>
              )}
            </div>
          )}

          {/* Email / Password Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="kds-staff-email"
                  className="block text-xs font-bold uppercase tracking-wider text-[#64748B]"
                >
                  Staff Email
                </label>
                <button
                  type="button"
                  onClick={() => handleFillCredentials('manager@infinidine-demo.com', 'Manager@123')}
                  className="text-xs font-semibold text-[#087443] transition hover:text-[#064E35] hover:underline cursor-pointer"
                >
                  Auto-fill demo
                </button>
              </div>
              <div className="relative flex items-center">
                <Mail size={17} className="pointer-events-none absolute left-3.5 text-[#64748B]" />
                <input
                  id="kds-staff-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="chef@yourcafe.com"
                  className="min-h-[48px] w-full rounded-xl border border-[#DCE8DF] bg-[#F4F8F5]/60 py-3 pl-10 pr-4 text-sm text-[#102A20] placeholder-[#64748B]/70 outline-none transition-all duration-200 focus:border-[#087443] focus:bg-white focus:ring-2 focus:ring-[#087443]/15"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="kds-staff-password"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#64748B]"
              >
                Password
              </label>
              <div className="relative flex items-center">
                <Lock size={17} className="pointer-events-none absolute left-3.5 text-[#64748B]" />
                <input
                  id="kds-staff-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="min-h-[48px] w-full rounded-xl border border-[#DCE8DF] bg-[#F4F8F5]/60 py-3 pl-10 pr-12 text-sm text-[#102A20] placeholder-[#64748B]/70 outline-none transition-all duration-200 focus:border-[#087443] focus:bg-white focus:ring-2 focus:ring-[#087443]/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 rounded-lg p-2 text-[#64748B] transition hover:bg-[#DCFCE7]/50 hover:text-[#064E35] cursor-pointer"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {requiresTwoFactor && (
              <div>
                <label
                  htmlFor="kds-two-factor"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#064E35]"
                >
                  2FA Verification Code
                </label>
                <input
                  id="kds-two-factor"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  value={twoFactorCode}
                  onChange={(e) => setTwoFactorCode(e.target.value)}
                  placeholder="6-digit code"
                  maxLength={6}
                  className="min-h-[48px] w-full rounded-xl border border-[#087443]/50 bg-[#F4F8F5]/60 px-4 py-3 text-center font-mono text-base tracking-widest text-[#102A20] placeholder-[#64748B]/60 outline-none transition focus:border-[#064E35] focus:bg-white focus:ring-2 focus:ring-[#087443]/20"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={isButtonDisabled}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#064E35] to-[#087443] px-5 py-3 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:from-[#053E2A] hover:to-[#065E36] hover:shadow-md active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              {loading && <Loader2 size={18} className="animate-spin text-white" />}
              <span>
                {loading
                  ? isWaking
                    ? 'Waking up the server, this can take up to a minute on first load…'
                    : 'Connecting Board...'
                  : rateLimitCountdown > 0
                  ? `Wait ${rateLimitCountdown}s to retry`
                  : 'Sign in to Kitchen Board'}
              </span>
            </button>
          </form>

          {/* Cross-App Navigation Footer */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#DCE8DF] pt-5 text-xs text-[#64748B]">
            <a
              href={env.posUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[32px] items-center gap-1.5 px-1 font-semibold transition hover:text-[#064E35]"
            >
              <Monitor size={13} className="text-[#087443]" />
              <span>POS Register</span>
            </a>
            <span className="text-[#DCE8DF]" aria-hidden="true">·</span>
            <a
              href={env.adminUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[32px] items-center gap-1.5 px-1 font-semibold transition hover:text-[#064E35]"
            >
              <span>Back Office</span>
              <ExternalLink size={12} />
            </a>
            <span className="text-[#DCE8DF]" aria-hidden="true">·</span>
            <a
              href={env.customerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[32px] items-center gap-1.5 px-1 font-semibold transition hover:text-[#064E35]"
            >
              <span>Storefront</span>
              <ExternalLink size={12} />
            </a>
          </div>
        </section>
      </motion.div>
    </div>
  );
}
