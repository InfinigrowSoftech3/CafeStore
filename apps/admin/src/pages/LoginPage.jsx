import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Clock,
  ArrowRight,
  RotateCw,
  Mail,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';
import { env } from '../config/env';
import { wakeServer } from '../services/api';
import { CafeLogo } from '@cafe/shared';

export default function LoginPage() {
  const tenant = useTenant();
  const { login, pendingCafeSelection, selectCafe, cancelCafeSelection } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [requiresTwoFactor, setRequiresTwoFactor] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selectingCafeId, setSelectingCafeId] = useState('');
  const [error, setError] = useState('');
  const [rateLimitCountdown, setRateLimitCountdown] = useState(0);
  const [isWaking, setIsWaking] = useState(false);
  const [isTimeoutError, setIsTimeoutError] = useState(false);

  // Wake up server silently on page mount
  useEffect(() => {
    wakeServer();
    if (typeof document !== 'undefined') {
      document.title = tenant?.id && tenant?.name && tenant.name !== 'Café'
        ? `${tenant.name} Admin · Sign In`
        : 'Café Admin · Sign In';
    }
  }, [tenant?.id, tenant?.name]);

  // Active countdown timer when rate limited (429)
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
    if (loading || rateLimitCountdown > 0) return; // Prevent double-submit or submission while in cooldown

    if (!email || !password) {
      setError('Please enter your email and password.');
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
      const result = await login(email, password, twoFactorCode);
      clearTimeout(wakeTimer);
      setIsWaking(false);
      if (result?.requiresCafeSelection) {
        return;
      }
      navigate('/dashboard', { replace: true });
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
        setError(err.message || 'Unable to sign in. Please try again.');
      }
    } finally {
      clearTimeout(wakeTimer);
      setLoading(false);
    }
  };

  const isButtonDisabled = loading || rateLimitCountdown > 0;

  return (
    <div className="relative min-h-screen flex items-center justify-center px-4 py-10 sm:px-6 lg:px-8 bg-[#F8FAF9] font-body overflow-hidden">
      {/* Top-Left Decorative Dark-Green Curves with Golden Accent Lines */}
      <svg
        aria-hidden="true"
        viewBox="0 0 420 420"
        fill="none"
        className="pointer-events-none fixed top-0 left-0 z-0 h-48 w-48 sm:h-72 sm:w-72 lg:h-[400px] lg:w-[400px]"
        preserveAspectRatio="none"
      >
        <path
          d="M0 0 H370 C325 78, 250 118, 178 168 C108 216, 78 292, 0 365 Z"
          fill="#065F46"
        />
        <path
          d="M0 0 H285 C245 68, 182 104, 125 148 C68 192, 46 254, 0 305 Z"
          fill="#047857"
          opacity="0.92"
        />
        <path
          d="M392 0 C342 86, 266 132, 190 184 C118 234, 86 314, 0 390"
          stroke="#D4AF63"
          strokeWidth="1.5"
          strokeOpacity="0.8"
          strokeLinecap="round"
        />
        <path
          d="M332 0 C288 74, 222 115, 155 162 C92 206, 65 276, 0 338"
          stroke="#D4AF63"
          strokeWidth="0.9"
          strokeOpacity="0.45"
          strokeLinecap="round"
        />
      </svg>

      {/* Bottom-Right Decorative Dark-Green Curves with Golden Accent Lines */}
      <svg
        aria-hidden="true"
        viewBox="0 0 420 420"
        fill="none"
        className="pointer-events-none fixed bottom-0 right-0 z-0 h-48 w-48 sm:h-72 sm:w-72 lg:h-[400px] lg:w-[400px]"
        preserveAspectRatio="none"
      >
        <path
          d="M420 420 H50 C95 342, 170 302, 242 252 C312 204, 342 128, 420 55 Z"
          fill="#065F46"
        />
        <path
          d="M420 420 H135 C175 352, 238 316, 295 272 C352 228, 374 166, 420 115 Z"
          fill="#047857"
          opacity="0.92"
        />
        <path
          d="M28 420 C78 334, 154 288, 230 236 C302 186, 334 106, 420 30"
          stroke="#D4AF63"
          strokeWidth="1.5"
          strokeOpacity="0.8"
          strokeLinecap="round"
        />
        <path
          d="M88 420 C132 346, 198 305, 265 258 C328 214, 355 144, 420 82"
          stroke="#D4AF63"
          strokeWidth="0.9"
          strokeOpacity="0.45"
          strokeLinecap="round"
        />
      </svg>

      {/* Subtle warm radial glow behind card */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(circle_at_center,rgba(212,175,99,0.08)_0%,transparent_60%)]"
      />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: 'easeOut' }}
        className="relative z-10 w-full max-w-[440px] rounded-3xl border border-[#047857]/10 bg-[#FFFFFF] p-7 sm:p-10 shadow-[0_24px_60px_-18px_rgba(6,78,59,0.14),0_4px_20px_-6px_rgba(23,43,39,0.06)]"
      >
        {/* Subtle top gold hairline accent */}
        <div
          aria-hidden="true"
          className="mx-auto mb-6 h-[2px] w-12 rounded-full bg-gradient-to-r from-transparent via-[#D4AF63] to-transparent"
        />

        {/* Brand Header */}
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex justify-center">
            <CafeLogo tenant={tenant} size={56} roundedClass="rounded-2xl" />
          </div>

          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-[#047857]/15 bg-[#047857]/[0.06] px-3.5 py-1 text-[11px] font-semibold tracking-wide text-[#047857]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#047857]" />
            <span>Café Operations Console</span>
          </div>

          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[#111827]">
            {pendingCafeSelection
              ? 'Select Your Café'
              : tenant?.id && tenant?.name && tenant.name !== 'Café'
              ? `${tenant.name} Admin`
              : 'Café Admin'}
          </h1>
          <p className="mt-1.5 text-xs sm:text-[13px] leading-relaxed text-[#64748B]">
            {pendingCafeSelection
              ? 'Choose which authorized café workspace to open'
              : 'Sign in to manage orders, kitchen flow, and live sales'}
          </p>
        </div>

        {pendingCafeSelection ? (
          <div className="space-y-3">
            {pendingCafeSelection.cafes.map((cafe) => (
              <button
                key={cafe.id}
                type="button"
                disabled={Boolean(selectingCafeId)}
                onClick={async () => {
                  setSelectingCafeId(cafe.id);
                  setError('');
                  try {
                    await selectCafe(cafe.id);
                    navigate('/dashboard', { replace: true });
                  } catch (err) {
                    setError(err.message || 'Unable to open selected café.');
                  } finally {
                    setSelectingCafeId('');
                  }
                }}
                className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#047857]/15 bg-[#F8FAF9] p-4 text-left transition hover:border-[#047857] hover:bg-emerald-50/50 cursor-pointer disabled:opacity-60"
              >
                <div className="min-w-0">
                  <div className="truncate font-display text-base font-bold text-[#111827]">
                    {cafe.name}
                  </div>
                  <div className="text-xs font-medium text-[#64748B]">
                    Role: {cafe.role}
                  </div>
                </div>
                {selectingCafeId === cafe.id ? (
                  <Loader2 size={18} className="animate-spin text-[#047857] shrink-0" />
                ) : (
                  <ArrowRight size={18} className="text-[#047857] shrink-0" />
                )}
              </button>
            ))}

            {error && (
              <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50/90 p-3 text-xs font-medium text-rose-900">
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                cancelCafeSelection();
                setError('');
              }}
              className="mt-2 w-full rounded-xl border border-slate-200 py-2.5 text-xs font-semibold text-[#64748B] hover:bg-slate-50 cursor-pointer"
            >
              Use a different account
            </button>
          </div>
        ) : (
        <>

        {/* Slow connection / cold start waking notice */}
        {isWaking && loading && (
          <div className="mb-5 flex items-center gap-3 rounded-xl border border-[#047857]/20 bg-[#047857]/[0.05] p-3.5 text-xs text-[#111827]">
            <Loader2 size={17} className="animate-spin shrink-0 text-[#047857]" />
            <span className="font-medium leading-relaxed">
              Waking up the server, this can take up to a minute on first load…
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Email Address (Minimalist Underline Field) */}
          <div className="group relative">
            <label htmlFor="admin-login-email" className="sr-only">
              Email Address
            </label>
            <div className="relative flex items-center border-b border-slate-300/90 transition-colors duration-200 focus-within:border-[#047857]">
              <Mail
                size={17}
                strokeWidth={1.8}
                className="shrink-0 text-[#64748B] transition-colors duration-200 group-focus-within:text-[#047857]"
              />
              <input
                id="admin-login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                disabled={loading || rateLimitCountdown > 0}
                className="admin-login-input w-full border-0 bg-transparent py-3 pl-3 pr-2 text-sm text-[#111827] placeholder:text-[#64748B]/80 focus:outline-none focus:ring-0 disabled:cursor-not-allowed disabled:opacity-60"
                placeholder="Email Address"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-px left-0 h-[2px] w-full origin-center scale-x-0 bg-[#047857] transition-transform duration-200 group-focus-within:scale-x-100"
              />
            </div>
          </div>

          {/* Password (Minimalist Underline Field) */}
          <div className="group relative">
            <label htmlFor="admin-login-password" className="sr-only">
              Password
            </label>
            <div className="relative flex items-center border-b border-slate-300/90 transition-colors duration-200 focus-within:border-[#047857]">
              <Lock
                size={17}
                strokeWidth={1.8}
                className="shrink-0 text-[#64748B] transition-colors duration-200 group-focus-within:text-[#047857]"
              />
              <input
                id="admin-login-password"
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                disabled={loading || rateLimitCountdown > 0}
                className="admin-login-input w-full border-0 bg-transparent py-3 pl-3 pr-9 text-sm text-[#111827] placeholder:text-[#64748B]/80 focus:outline-none focus:ring-0 disabled:cursor-not-allowed disabled:opacity-60"
                placeholder="Password"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-0 top-1/2 -translate-y-1/2 p-1.5 text-[#64748B] hover:text-[#047857] focus-visible:outline-none focus-visible:text-[#047857] transition-colors"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={17} strokeWidth={1.8} /> : <Eye size={17} strokeWidth={1.8} />}
              </button>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-px left-0 h-[2px] w-full origin-center scale-x-0 bg-[#047857] transition-transform duration-200 group-focus-within:scale-x-100"
              />
            </div>
          </div>

          {/* Two-Factor Code (Minimalist Underline Field, shown when required) */}
          {requiresTwoFactor && (
            <div className="group relative">
              <label htmlFor="two-factor-code" className="sr-only">
                Two-Factor Code
              </label>
              <div className="relative flex items-center border-b border-slate-300/90 transition-colors duration-200 focus-within:border-[#047857]">
                <ShieldCheck
                  size={17}
                  strokeWidth={1.8}
                  className="shrink-0 text-[#64748B] transition-colors duration-200 group-focus-within:text-[#047857]"
                />
                <input
                  id="two-factor-code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={twoFactorCode}
                  onChange={(event) => setTwoFactorCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                  disabled={loading || rateLimitCountdown > 0}
                  className="admin-login-input w-full border-0 bg-transparent py-3 pl-3 pr-2 font-mono text-sm tracking-[0.35em] text-[#111827] placeholder:font-sans placeholder:tracking-normal placeholder:text-[#64748B]/80 focus:outline-none focus:ring-0 disabled:cursor-not-allowed disabled:opacity-60"
                  placeholder="Two-Factor Code (6 digits)"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-px left-0 h-[2px] w-full origin-center scale-x-0 bg-[#047857] transition-transform duration-200 group-focus-within:scale-x-100"
                />
              </div>
            </div>
          )}

          {/* Error & Rate Limit Feedback */}
          {error && (
            <div
              role="alert"
              className={`flex flex-col gap-2 rounded-xl border p-3.5 text-xs font-medium ${
                rateLimitCountdown > 0
                  ? 'border-amber-300/80 bg-amber-50/90 text-amber-900'
                  : 'border-rose-200 bg-rose-50/90 text-rose-900'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {rateLimitCountdown > 0 ? (
                  <Clock size={16} className="mt-0.5 shrink-0 text-amber-700 animate-spin" />
                ) : (
                  <AlertCircle size={16} className="mt-0.5 shrink-0 text-rose-600" />
                )}
                <div className="flex-1">
                  <span>{error}</span>
                  {rateLimitCountdown > 0 && (
                    <div className="mt-1 text-[11px] font-normal text-amber-800">
                      Button re-enables automatically in <strong className="font-mono">{rateLimitCountdown}s</strong>.
                    </div>
                  )}
                </div>
              </div>
              {isTimeoutError && (
                <button
                  type="button"
                  onClick={(e) => handleSubmit(e)}
                  className="mt-1 inline-flex items-center justify-center gap-1.5 self-start rounded-lg bg-[#047857] hover:bg-[#065F46] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition cursor-pointer"
                >
                  <RotateCw size={13} />
                  <span>Retry</span>
                </button>
              )}
            </div>
          )}

          {/* Submit Button */}
          <div className="pt-1">
            <button
              type="submit"
              disabled={isButtonDisabled}
              className="group flex w-full items-center justify-center gap-2 rounded-xl bg-[#047857] hover:bg-[#065F46] px-5 py-3.5 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-white shadow-[0_8px_20px_-6px_rgba(6,78,59,0.4)] hover:-translate-y-0.5 hover:shadow-[0_14px_26px_-8px_rgba(6,78,59,0.5)] active:translate-y-0 transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:translate-y-0"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span className="normal-case tracking-normal text-xs font-semibold">
                    {isWaking ? 'Waking up the server, this can take up to a minute on first load…' : 'Signing in...'}
                  </span>
                </>
              ) : rateLimitCountdown > 0 ? (
                <span className="flex items-center gap-1.5 normal-case tracking-normal text-xs font-semibold">
                  <Clock size={14} />
                  <span>Try again in {rateLimitCountdown}s</span>
                </span>
              ) : (
                <>
                  <span>SIGN IN TO DASHBOARD</span>
                  <ArrowRight
                    size={16}
                    strokeWidth={2.2}
                    className="transition-transform duration-200 group-hover:translate-x-0.5"
                  />
                </>
              )}
            </button>
          </div>

          {/* Footer Links */}
          <div className="pt-2 text-center space-y-3.5">
            <div className="text-xs text-[#64748B] font-normal">
              Opening a new café?{' '}
              <Link
                to="/signup"
                className="font-semibold text-[#047857] hover:text-[#065F46] hover:underline underline-offset-4 transition-colors"
              >
                Start 14-day free trial
              </Link>
            </div>

            <div className="pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-center gap-1.5 text-xs text-[#64748B] font-normal">
              <span>Looking for customer ordering?</span>
              <a
                href={env.customerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#047857] hover:text-[#065F46] hover:underline underline-offset-4 transition-colors"
              >
                <span>Live Menu</span>
                <ArrowRight size={12} />
              </a>
            </div>
          </div>
        </form>
        </>
        )}
      </motion.div>
    </div>
  );
}
