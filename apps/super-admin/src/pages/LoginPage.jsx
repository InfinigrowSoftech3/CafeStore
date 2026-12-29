import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  ShieldCheck,
  ShieldAlert,
  Lock,
  Mail,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  Smartphone,
  RotateCw,
  KeyRound,
  Layers,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api, { wakeServer } from '../services/api';

export default function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [require2fa, setRequire2fa] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [forgotInfoOpen, setForgotInfoOpen] = useState(false);
  const [shake, setShake] = useState(false);
  const [isWaking, setIsWaking] = useState(false);
  const [isTimeoutError, setIsTimeoutError] = useState(false);

  useEffect(() => {
    wakeServer();
  }, []);

  const handleSubmit = async (e) => {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    if (!email || !password) {
      setError('Please provide administrative email and password.');
      setShake(true);
      setTimeout(() => setShake(false), 500);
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
      const { data } = await api.post('/platform/admin/login', {
        email,
        password,
        twoFactorCode: require2fa ? twoFactorCode : undefined,
      });

      clearTimeout(wakeTimer);
      setIsWaking(false);

      if (data.require2fa) {
        setRequire2fa(true);
        setLoading(false);
        return;
      }

      // Save platform admin session token
      sessionStorage.setItem('brewhaus_superadmin_token', data.token);
      sessionStorage.setItem('brewhaus_superadmin_user', JSON.stringify(data.admin));

      navigate('/', { replace: true });
    } catch (err) {
      clearTimeout(wakeTimer);
      setIsWaking(false);

      const isTimeout =
        err.isTimeout ||
        err.code === 'ECONNABORTED' ||
        Boolean(err.message && /timeout|taking too long|network\s*error/i.test(err.message)) ||
        !err.response;

      if (isTimeout) {
        setIsTimeoutError(true);
        setError('Server is taking too long. Please try again');
      } else {
        setIsTimeoutError(false);
        const rawErr = err.response?.data?.error;
        const msg =
          (typeof rawErr === 'string' ? rawErr : rawErr?.message) ||
          err.response?.data?.message ||
          err.message ||
          'Invalid platform admin credentials.';
        setError(msg);
      }
      setShake(true);
      setTimeout(() => setShake(false), 500);
    } finally {
      clearTimeout(wakeTimer);
      setLoading(false);
    }
  };

  const featureCards = [
    {
      icon: Layers,
      title: 'Full Tenant Lifecycle & Quotas',
      desc: 'Automated table generation, menu catalog sync, and plan tier quota management.',
    },
    {
      icon: ShieldCheck,
      title: 'Secure Impersonation & Audit Trail',
      desc: 'Troubleshoot owner dashboards safely with mandatory reason capture and tamper-evident logs.',
    },
    {
      icon: Smartphone,
      title: 'Storefront Live Diagnostics',
      desc: 'Preview live dining ordering storefronts across mobile, tablet, and desktop views.',
    },
  ];

  return (
    <div className="super-admin-theme flex min-h-screen flex-col bg-[#F4F3FF] text-[#172554] font-body md:flex-row">
      {/* ── Left Panel: Deep Navy / Royal Indigo Platform Command ── */}
      <aside className="relative flex w-full flex-col justify-between overflow-hidden bg-gradient-to-br from-[#111A46] via-[#1B266E] to-[#2637A0] p-6 text-white md:min-h-screen md:w-[48%] md:p-8 lg:w-1/2 lg:p-11">
        {/* Ambient Purple & Indigo Glow + Subtle Geometric Grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-[#5145CD]/35 blur-[110px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 bottom-12 h-80 w-80 rounded-full bg-[#2637A0]/45 blur-[120px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(244,243,255,0.08)_1px,transparent_1px)] [background-size:24px_24px] opacity-40"
        />

        {/* Top Brand Header */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/10 text-white shadow-sm backdrop-blur-xs">
              <ShieldCheck size={23} className="text-[#F4F3FF]" />
            </div>
            <div>
              <span className="block font-display text-lg sm:text-xl font-extrabold tracking-tight text-white">
                Infinidine
              </span>
              <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[#C7C2FF]">
                PLATFORM ADMINISTRATION
              </span>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[10px] font-bold tracking-wide text-[#F4F3FF] backdrop-blur-xs">
            <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" />
            Enterprise Platform v2.4
          </span>
        </div>

        {/* Center Hero, Storefront Preview & Feature Cards */}
        <div className="relative z-10 my-6 space-y-5 md:my-auto md:py-6 lg:space-y-6">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#5145CD]/60 bg-[#5145CD]/25 px-3 py-1 text-[11px] font-semibold text-[#F4F3FF]">
              <Sparkles size={12} className="text-[#C7C2FF]" />
              <span>Multi-Tenant Dining Infrastructure</span>
            </span>

            <h1 className="font-display text-2xl sm:text-3xl lg:text-[38px] font-extrabold tracking-tight text-white leading-[1.15]">
              Centralized Command for 18+ Live Cafés.
            </h1>

            <p className="max-w-lg text-xs sm:text-[13px] leading-relaxed text-white/80">
              Real-time platform metrics, tenant isolation oversight, automated QR table-ordering provision, and bank-grade audit trail compliance.
            </p>
          </div>

          {/* Elegant Café Storefront Preview Illustration */}
          <div className="relative h-36 sm:h-40 overflow-hidden rounded-2xl border border-white/15 bg-[#111A46]/70 shadow-lg">
            <img
              src="/images/cafe-hero-clean.jpg"
              alt="Multi-tenant café storefront illustration"
              className="h-full w-full object-cover object-center opacity-80"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-[#111A46]/90 via-[#2637A0]/55 to-[#5145CD]/35"
            />
            <div className="absolute inset-0 flex flex-col justify-between p-3.5 sm:p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-[#111A46]/80 px-2.5 py-1 text-[10px] font-semibold text-[#F4F3FF] backdrop-blur-xs">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E] animate-pulse" />
                  Live Storefront Diagnostics
                </span>
                <span className="rounded-lg border border-white/15 bg-white/10 px-2 py-0.5 text-[10px] font-mono text-white/90 backdrop-blur-xs">
                  TLS 1.3 · Isolated
                </span>
              </div>

              <div className="flex items-end justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-white">Multi-Tenant Café Mesh</div>
                  <div className="text-[10px] text-white/75">
                    QR Menus · Counter POS · Kitchen Boards synced
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#22C55E]/20 border border-[#22C55E]/40 px-2 py-0.5 text-[10px] font-bold text-[#86EFAC]">
                  <CheckCircle2 size={11} />
                  Healthy
                </span>
              </div>
            </div>
          </div>

          {/* Three Feature Cards */}
          <div className="hidden sm:grid gap-2.5">
            {featureCards.map(({ icon: Icon, title, desc }) => (
              <div
                key={title}
                className="group flex items-start gap-3 rounded-2xl border border-white/12 bg-white/[0.07] p-3.5 backdrop-blur-md transition-all duration-200 hover:border-[#5145CD]/60 hover:bg-white/[0.11]"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-[#5145CD]/30 text-[#F4F3FF] transition-transform duration-200 group-hover:scale-105">
                  <Icon size={16} />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white">{title}</div>
                  <div className="mt-0.5 text-[11px] leading-snug text-white/75">{desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom Branding & Systems Nominal Indicator */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-4 text-xs text-white/70">
          <span>Infinidine Platform v2.4 (Enterprise Core)</span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#22C55E]">
            <span className="h-2 w-2 rounded-full bg-[#22C55E] animate-pulse" />
            99.99% Systems Nominal
          </span>
        </div>
      </aside>

      {/* ── Right Panel: Clean White / Light Lavender Auth Card ─── */}
      <main className="relative flex flex-1 items-center justify-center bg-gradient-to-br from-[#F4F3FF] via-[#F9F8FF] to-[#FFFFFF] p-4 sm:p-8 md:min-h-screen lg:p-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(81,69,205,0.08),transparent_55%)]"
        />

        <motion.div
          animate={shake ? { x: [-10, 10, -8, 8, -4, 4, 0] } : {}}
          transition={{ duration: 0.4 }}
          className="relative z-10 w-full max-w-[460px] rounded-3xl border border-[#2637A0]/12 bg-[#FFFFFF] p-6 sm:p-9 shadow-[0_24px_60px_-16px_rgba(17,26,70,0.14),0_4px_20px_-6px_rgba(81,69,205,0.08)]"
        >
          {/* Card Header */}
          <div className="mb-7">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#111A46] to-[#2637A0] text-white shadow-md">
                <ShieldCheck size={24} />
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DC2626]/25 bg-[#DC2626]/[0.07] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#DC2626]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#DC2626]" />
                ELEVATED ACCESS
              </span>
            </div>

            <h2 className="mt-5 font-display text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#172554]">
              Super Admin Sign In
            </h2>
            <p className="mt-1.5 text-xs sm:text-[13px] leading-relaxed text-slate-500">
              Enter your elevated administrative credentials to access platform controls.
            </p>
          </div>

          {/* Cold start waking notice */}
          {isWaking && loading && (
            <div className="mb-5 flex items-center gap-3 rounded-xl border border-[#5145CD]/25 bg-[#F4F3FF] p-3.5 text-xs text-[#172554]">
              <Loader2 size={18} className="animate-spin shrink-0 text-[#5145CD]" />
              <span className="font-medium leading-relaxed">
                Waking up the server, this can take up to a minute on first load…
              </span>
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div
              role="alert"
              className="mb-5 flex flex-col gap-2.5 rounded-xl border border-[#DC2626]/25 bg-red-50/90 p-3.5 text-xs text-[#DC2626]"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <span className="flex-1 font-medium">{error}</span>
              </div>
              {isTimeoutError && (
                <button
                  type="button"
                  onClick={(e) => handleSubmit(e)}
                  className="mt-1 inline-flex items-center justify-center gap-1.5 self-start rounded-lg bg-[#2637A0] hover:bg-[#111A46] px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition cursor-pointer"
                >
                  <RotateCw size={13} />
                  <span>Retry</span>
                </button>
              )}
            </div>
          )}

          {/* Minimalist Underline-Only Form */}
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Super Admin Email */}
            <div className="group relative">
              <label
                htmlFor="sa-email"
                className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500 transition-colors group-focus-within:text-[#5145CD]"
              >
                Super Admin Email
              </label>
              <div className="relative flex items-center border-b border-[#2637A0]/30 transition-colors duration-200 focus-within:border-[#5145CD]">
                <Mail
                  size={17}
                  strokeWidth={1.8}
                  className="shrink-0 text-slate-400 transition-colors duration-200 group-focus-within:text-[#5145CD]"
                />
                <input
                  id="sa-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loading}
                  placeholder="admin@infinidine.com"
                  className="sa-login-input w-full border-0 bg-transparent py-3 pl-3 pr-2 text-sm text-[#172554] placeholder:text-slate-400 focus:outline-none focus:ring-0 disabled:cursor-not-allowed disabled:opacity-60"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-px left-0 h-[2px] w-full origin-center scale-x-0 opacity-0 bg-[#5145CD] transition-all duration-200 group-focus-within:scale-x-100 group-focus-within:opacity-100"
                />
              </div>
            </div>

            {/* Password */}
            <div className="group relative">
              <div className="mb-1 flex items-center justify-between gap-2">
                <label
                  htmlFor="sa-password"
                  className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 transition-colors group-focus-within:text-[#5145CD]"
                >
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setForgotInfoOpen((prev) => !prev)}
                  className="text-[11px] font-semibold text-[#2637A0] hover:text-[#5145CD] hover:underline focus-visible:outline-none cursor-pointer"
                  title="Contact systems security administrator"
                >
                  Forgot credentials?
                </button>
              </div>
              <div className="relative flex items-center border-b border-[#2637A0]/30 transition-colors duration-200 focus-within:border-[#5145CD]">
                <Lock
                  size={17}
                  strokeWidth={1.8}
                  className="shrink-0 text-slate-400 transition-colors duration-200 group-focus-within:text-[#5145CD]"
                />
                <input
                  id="sa-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                  placeholder="••••••••••••"
                  className="sa-login-input w-full border-0 bg-transparent py-3 pl-3 pr-10 text-sm text-[#172554] placeholder:text-slate-400 focus:outline-none focus:ring-0 disabled:cursor-not-allowed disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-0 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition-colors hover:text-[#5145CD] focus-visible:outline-none focus-visible:text-[#5145CD] cursor-pointer"
                >
                  {showPassword ? <EyeOff size={17} strokeWidth={1.8} /> : <Eye size={17} strokeWidth={1.8} />}
                </button>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-px left-0 h-[2px] w-full origin-center scale-x-0 opacity-0 bg-[#5145CD] transition-all duration-200 group-focus-within:scale-x-100 group-focus-within:opacity-100"
                />
              </div>

              {forgotInfoOpen && (
                <div className="mt-2 rounded-lg border border-[#5145CD]/20 bg-[#F4F3FF] px-3 py-2 text-[11px] text-[#172554]">
                  Super Admin credentials are hardware-isolated. Contact your Infinidine systems security administrator to rotate credentials.
                </div>
              )}
            </div>

            {/* 2FA input if required */}
            {require2fa && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="group relative"
              >
                <label
                  htmlFor="sa-two-factor"
                  className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#2637A0]"
                >
                  Two-Factor Authentication Code (TOTP)
                </label>
                <div className="relative flex items-center border-b border-[#2637A0]/30 transition-colors duration-200 focus-within:border-[#5145CD]">
                  <KeyRound
                    size={17}
                    strokeWidth={1.8}
                    className="shrink-0 text-slate-400 transition-colors duration-200 group-focus-within:text-[#5145CD]"
                  />
                  <input
                    id="sa-two-factor"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    value={twoFactorCode}
                    onChange={(e) => setTwoFactorCode(e.target.value)}
                    placeholder="6-digit code or backup code"
                    className="sa-login-input w-full border-0 bg-transparent py-3 pl-3 pr-2 font-mono text-sm tracking-[0.25em] text-[#172554] placeholder:font-sans placeholder:tracking-normal placeholder:text-slate-400 focus:outline-none focus:ring-0"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-px left-0 h-[2px] w-full origin-center scale-x-0 opacity-0 bg-[#5145CD] transition-all duration-200 group-focus-within:scale-x-100 group-focus-within:opacity-100"
                  />
                </div>
              </motion.div>
            )}

            {/* Royal Indigo Gradient Submit Button */}
            <div className="pt-1">
              <button
                type="submit"
                disabled={loading}
                className="group flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#111A46] via-[#2637A0] to-[#5145CD] px-5 py-3.5 text-sm font-bold text-white shadow-[0_10px_24px_-6px_rgba(38,55,160,0.42)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_30px_-8px_rgba(81,69,205,0.5)] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 size={16} className="animate-spin text-white" />
                    <span className="text-xs">
                      {isWaking
                        ? 'Waking up the server, this can take up to a minute on first load…'
                        : 'Authenticating Core Session...'}
                    </span>
                  </>
                ) : (
                  <>
                    <span>Sign in to Platform</span>
                    <ArrowRight
                      size={16}
                      strokeWidth={2.2}
                      className="transition-transform duration-200 group-hover:translate-x-0.5"
                    />
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Security Notice */}
          <div className="mt-6 flex items-start gap-2.5 rounded-2xl border border-[#5145CD]/20 bg-[#F4F3FF] p-3.5 text-[11px] leading-relaxed text-[#172554]/85">
            <ShieldAlert size={16} className="mt-0.5 shrink-0 text-[#DC2626]" />
            <div>
              <span className="font-bold text-[#172554]">Security Notice:</span> Access to this platform is strictly monitored and rate-limited. Unauthorized access attempts are flagged, IP-logged, and automatically blocked.
            </div>
          </div>
        </motion.div>
      </main>
    </div>
  );
}
