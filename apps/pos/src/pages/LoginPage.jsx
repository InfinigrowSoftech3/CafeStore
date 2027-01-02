import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  ChefHat,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Receipt,
  RotateCw,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';
import { env } from '../config/env';
import { wakeServer } from '../services/api';
import { CafeLogo } from '@cafe/shared';

export default function LoginPage() {
  const tenant = useTenant();
  const prefersReducedMotion = useReducedMotion();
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
    if (typeof document !== 'undefined') {
      document.title =
        tenant?.id && tenant?.name && tenant.name !== 'Café'
          ? `${tenant.name} · POS Terminal`
          : 'Café POS · Sign In';
    }
  }, [tenant?.id, tenant?.name]);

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
      setError('Please enter your staff email and password.');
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
  const hasTenantIdentity = Boolean(tenant?.id);
  const hasTenantLogo = Boolean(
    hasTenantIdentity &&
      ((tenant?.branding?.logoConfig?.type === 'custom' && tenant?.branding?.logoConfig?.imageUrl) ||
        (tenant?.logoUrl && tenant.logoUrl !== '/logo.png') ||
        tenant?.branding?.logoConfig?.type === 'builtin')
  );

  // Respect the active tenant theme dynamically (defaults to Emerald Green #075B43 like the previous POS login page).
  const themeStyle = {
    '--pos-login-primary': 'var(--theme-primary, #075B43)',
    '--pos-login-primary-hover': 'var(--theme-primary-hover, #064A37)',
    '--pos-login-accent': 'var(--theme-primary, #075B43)',
    '--pos-login-primary-rgb': 'var(--theme-primary-rgb, 7 91 67)',
  };

  return (
    <main
      style={themeStyle}
      className="pos-login-page relative flex min-h-[100dvh] w-full items-center justify-center overflow-x-hidden px-4 py-8 font-body sm:px-6 sm:py-10"
    >
      {/* Full-screen Café POS background */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#F8EBDD]">
        <div
          className={`pos-login-bg-image absolute inset-0 bg-cover bg-center bg-no-repeat ${
            prefersReducedMotion ? '' : 'pos-login-bg-drift'
          }`}
          style={{
            backgroundImage: "url('/images/cafe-pos-background.webp')",
          }}
        />
        <div className="pos-login-center-veil absolute inset-0" />
      </div>

      {/* Single Centered White Login Card */}
      <motion.section
        initial={prefersReducedMotion ? false : { opacity: 0, y: 16, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: prefersReducedMotion ? 0 : 0.36, ease: [0.22, 1, 0.36, 1] }}
        className="pos-login-card relative z-10 w-[92%] max-w-[620px] rounded-[26px] border px-6 py-9 sm:w-full sm:px-12 sm:py-11"
      >
        {/* Café POS Branding */}
        <div className="flex flex-col items-center text-center">
          <div className="mb-3.5 flex items-center justify-center">
            {hasTenantLogo ? (
              <CafeLogo tenant={tenant} size={82} roundedClass="rounded-2xl" />
            ) : (
              <img
                src="/logo.png"
                alt="Café POS logo"
                className="h-20 w-auto max-w-[116px] object-contain sm:h-[92px] sm:max-w-[130px]"
              />
            )}
          </div>

          <h1 className="pos-login-brand font-display text-[30px] font-extrabold leading-tight tracking-[-0.02em] sm:text-[36px]">
            Café <span className="pos-login-primary-text">POS</span>
          </h1>
          <p className="pos-login-subtitle mt-1 text-xs font-medium sm:text-sm">
            {hasTenantIdentity && tenant?.name && tenant.name !== 'Café'
              ? `${tenant.name} · POS & Café Management`
              : 'POS & Café Management'}
          </p>
        </div>

        {/* Heading with Horizontal Copper-Brown Lines */}
        <div className="my-7 flex items-center gap-3 sm:my-8 sm:gap-4">
          <span aria-hidden="true" className="pos-login-rule h-px flex-1" />
          <h2 className="pos-login-heading shrink-0 font-display text-[17px] font-bold tracking-[-0.015em] sm:text-[20px]">
            Sign in to POS Terminal
          </h2>
          <span aria-hidden="true" className="pos-login-rule h-px flex-1" />
        </div>

        {/* Cold start waking notice */}
        {isWaking && loading && (
          <div className="mb-5 flex items-center gap-3 rounded-xl border border-[#E5C9A1] bg-[#FCF6EE] p-3.5 text-xs text-[#6F2D08]">
            <Loader2 size={18} className="shrink-0 animate-spin" />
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
                ? 'border-amber-200 bg-amber-50 text-amber-900'
                : 'border-red-200 bg-red-50 text-red-800'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {rateLimitCountdown > 0 ? (
                <Clock size={16} className="mt-0.5 shrink-0 animate-spin text-amber-600" />
              ) : (
                <AlertCircle size={16} className="mt-0.5 shrink-0 text-red-600" />
              )}
              <div className="flex-1">
                <span>{error}</span>
                {rateLimitCountdown > 0 && (
                  <div className="mt-1 text-[11px] opacity-85">
                    Terminal will re-enable in <strong className="font-mono">{rateLimitCountdown}s</strong>.
                  </div>
                )}
              </div>
            </div>
            {isTimeoutError && (
              <button
                type="button"
                onClick={(e) => handleSubmit(e)}
                className="pos-login-submit mt-1 inline-flex items-center justify-center gap-1.5 self-start rounded-lg px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition cursor-pointer"
              >
                <RotateCw size={13} />
                <span>Retry</span>
              </button>
            )}
          </div>
        )}

        {/* Multi-Café Selector or Underline Form */}
        {pendingCafeSelection?.cafes?.length > 0 ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#E5D2B8] bg-[#FAF4EB] p-3.5 text-xs text-[#252525]">
              <p className="font-bold text-[#6F2D08]">Select Authorized Café</p>
              <p className="mt-1 text-[#77716B]">
                Your account has access to multiple cafés. Choose which POS terminal environment to open.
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
                    className="flex w-full items-center justify-between rounded-xl border border-[#E2DAD0] bg-white px-4 py-3 text-left transition hover:border-[var(--pos-login-accent)] hover:bg-[#FCF8F3] disabled:opacity-60 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-[#252525]">{c.name}</div>
                      <div className="mt-0.5 text-[11px] font-medium capitalize text-[#77716B]">
                        Role: {c.role} · /{c.slug}
                      </div>
                    </div>
                    {isBusy ? (
                      <Loader2 size={16} className="shrink-0 animate-spin pos-login-accent-text" />
                    ) : (
                      <ArrowRight size={16} className="shrink-0 pos-login-accent-text" />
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
              className="text-xs font-semibold text-[#77716B] transition hover:text-[#252525] cursor-pointer"
            >
              ← Back to credentials
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mx-auto max-w-[460px] space-y-6">
            {/* Email Field (Underline-only) */}
            <div className="group relative">
              <label htmlFor="pos-staff-email" className="sr-only">
                Email Address
              </label>
              <div className="pos-login-field relative flex items-center transition-colors duration-200">
                <Mail
                  size={18}
                  strokeWidth={1.75}
                  className="pos-login-icon shrink-0 transition-colors duration-200"
                />
                <input
                  id="pos-staff-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loading || rateLimitCountdown > 0}
                  placeholder="cashier@yourcafe.com"
                  className="pos-login-input w-full border-0 bg-transparent py-3 pl-3.5 pr-2 text-[15px] text-[#252525] placeholder:text-[#9A9086] focus:outline-none focus-visible:outline-none focus:ring-0 disabled:cursor-not-allowed disabled:opacity-60"
                />
                <span aria-hidden="true" className="pos-login-underline" />
              </div>
            </div>

            {/* Password Field (Underline-only) */}
            <div className="group relative">
              <label htmlFor="pos-staff-password" className="sr-only">
                Password
              </label>
              <div className="pos-login-field relative flex items-center transition-colors duration-200">
                <Lock
                  size={18}
                  strokeWidth={1.75}
                  className="pos-login-icon shrink-0 transition-colors duration-200"
                />
                <input
                  id="pos-staff-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading || rateLimitCountdown > 0}
                  placeholder="Enter your password"
                  className="pos-login-input w-full border-0 bg-transparent py-3 pl-3.5 pr-10 text-[15px] text-[#252525] placeholder:text-[#9A9086] focus:outline-none focus-visible:outline-none focus:ring-0 disabled:cursor-not-allowed disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="pos-login-eye absolute right-0 top-1/2 -translate-y-1/2 rounded-lg p-1.5 transition-colors cursor-pointer focus-visible:outline-none"
                >
                  {showPassword ? <EyeOff size={18} strokeWidth={1.75} /> : <Eye size={18} strokeWidth={1.75} />}
                </button>
                <span aria-hidden="true" className="pos-login-underline" />
              </div>
            </div>

            {/* Two-Factor Code (when required) */}
            {requiresTwoFactor && (
              <div className="group relative">
                <label htmlFor="pos-two-factor" className="sr-only">
                  Two-Factor Code
                </label>
                <div className="pos-login-field relative flex items-center transition-colors duration-200">
                  <ShieldCheck
                    size={18}
                    strokeWidth={1.75}
                    className="pos-login-icon shrink-0 transition-colors duration-200"
                  />
                  <input
                    id="pos-two-factor"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    value={twoFactorCode}
                    onChange={(e) => setTwoFactorCode(e.target.value)}
                    disabled={loading || rateLimitCountdown > 0}
                    placeholder="6-digit verification code"
                    maxLength={6}
                    className="pos-login-input w-full border-0 bg-transparent py-3 pl-3.5 pr-2 font-mono text-[15px] tracking-[0.28em] text-[#252525] placeholder:font-sans placeholder:tracking-normal placeholder:text-[#9A9086] focus:outline-none focus-visible:outline-none focus:ring-0 disabled:cursor-not-allowed disabled:opacity-60"
                  />
                  <span aria-hidden="true" className="pos-login-underline" />
                </div>
              </div>
            )}

            {/* Full-Width Sign-In Button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={isButtonDisabled}
                className="pos-login-submit group flex min-h-[52px] w-full items-center justify-center gap-2.5 whitespace-nowrap rounded-xl px-5 py-3.5 text-[14.5px] font-bold text-white transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:translate-y-0 cursor-pointer sm:min-h-[54px] sm:text-[15px]"
              >
                {loading ? (
                  <>
                    <Loader2 size={18} className="animate-spin text-white" />
                    <span className="text-xs font-semibold sm:text-sm">
                      {isWaking
                        ? 'Waking up the server, this can take up to a minute…'
                        : 'Verifying Station...'}
                    </span>
                  </>
                ) : rateLimitCountdown > 0 ? (
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                    <Clock size={16} />
                    <span>Wait {rateLimitCountdown}s to retry</span>
                  </span>
                ) : (
                  <>
                    <Receipt size={18} strokeWidth={2} />
                    <span>Sign in to Terminal</span>
                    <ArrowRight
                      size={18}
                      strokeWidth={2.2}
                      className="transition-transform duration-200 group-hover:translate-x-0.5"
                    />
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* Bottom Navigation Links */}
        <nav
          aria-label="Quick panel navigation"
          className="mx-auto mt-8 flex max-w-[460px] flex-wrap items-center justify-between gap-3 border-t border-[#ECE4DA] pt-6 text-xs sm:flex-nowrap sm:text-[13px]"
        >
          <a
            href={env.adminUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="pos-login-navlink inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap px-1 font-semibold transition-colors"
          >
            <ShieldCheck size={15} className="pos-login-navicon shrink-0" />
            <span>Admin Back-Office</span>
            <ExternalLink size={11} className="opacity-55" />
          </a>

          <span className="hidden text-[#DDD3C7] sm:inline" aria-hidden="true">|</span>

          <a
            href={env.kdsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="pos-login-navlink inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap px-1 font-semibold transition-colors"
          >
            <ChefHat size={15} className="pos-login-navicon shrink-0" />
            <span>Kitchen Display</span>
            <ExternalLink size={11} className="opacity-55" />
          </a>
        </nav>
      </motion.section>
    </main>
  );
}
