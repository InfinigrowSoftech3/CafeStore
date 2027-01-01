import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Store,
  Mail,
  Lock,
  Globe,
  Eye,
  EyeOff,
  KeyRound,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { BuiltInLogoSvg } from '@cafe/shared';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const RESERVED_SLUGS = new Set([
  'admin', 'administrator', 'api', 'app', 'auth', 'billing', 'brewhaus', 'cdn',
  'dashboard', 'dev', 'developer', 'docs', 'help', 'login', 'mail', 'master',
  'metrics', 'oauth', 'platform', 'portal', 'root', 'saas', 'settings', 'signin',
  'signup', 'staging', 'status', 'superadmin', 'support', 'sysadmin', 'system',
  'test', 'webhook', 'webhooks', 'www',
]);

const SLUG_REGEX = /^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])?$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SignupPage() {
  const navigate = useNavigate();
  const { setAuthSession } = useAuth();

  const [step, setStep] = useState('form'); // 'form' | 'verify'
  const [cafeName, setCafeName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [slug, setSlug] = useState('');
  const [slugAutoModified, setSlugAutoModified] = useState(false);
  const [touched, setTouched] = useState({});
  const [verificationCode, setVerificationCode] = useState('');
  const [resendLoading, setResendLoading] = useState(false);
  const [resendSuccess, setResendSuccess] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const markTouched = (field) => {
    setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
  };

  // Handle café name change and auto-generate slug unless manually edited
  const handleNameChange = (e) => {
    const name = e.target.value;
    setCafeName(name);
    if (!slugAutoModified) {
      const generated = name
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 28);
      setSlug(generated);
    }
  };

  const handleSlugChange = (e) => {
    setSlugAutoModified(true);
    setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 30));
  };

  // Client-side validation matching backend rules
  const trimmedName = cafeName.trim();
  const trimmedEmail = email.trim();
  const slugIsReserved = RESERVED_SLUGS.has(slug);
  const isNameValid = trimmedName.length >= 2 && trimmedName.length <= 100;
  const isSlugFormatValid = Boolean(slug) && SLUG_REGEX.test(slug);
  const isSlugValid = isSlugFormatValid && !slugIsReserved;
  const isEmailValid = Boolean(trimmedEmail) && EMAIL_REGEX.test(trimmedEmail);
  const isPasswordValid = password.length >= 8;
  const isFormValid = isNameValid && isSlugValid && isEmailValid && isPasswordValid;

  const nameError =
    touched.cafeName && !isNameValid
      ? 'Café name must be between 2 and 100 characters.'
      : '';
  const slugError = slugIsReserved
    ? `"${slug}" is a reserved system URL. Please pick another slug.`
    : touched.slug && !isSlugFormatValid
      ? 'Use 3–30 lowercase letters, numbers, or hyphens (cannot start or end with a hyphen).'
      : '';
  const emailError =
    touched.email && !isEmailValid
      ? 'Please enter a valid owner email address.'
      : '';
  const passwordError =
    touched.password && !isPasswordValid
      ? 'Password must be at least 8 characters.'
      : '';

  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    setTouched({ cafeName: true, slug: true, email: true, password: true });

    if (!trimmedName || !trimmedEmail || !password || !slug) {
      setError('Please fill out all fields.');
      return;
    }

    if (!isNameValid) {
      setError('Café name must be between 2 and 100 characters.');
      return;
    }

    if (slugIsReserved) {
      setError(`"${slug}" is a reserved system URL. Please pick another URL slug.`);
      return;
    }

    if (!isSlugFormatValid) {
      setError('Subdomain slug must be 3–30 lowercase letters, numbers, or hyphens.');
      return;
    }

    if (!isEmailValid) {
      setError('Please enter a valid owner email address.');
      return;
    }

    if (!isPasswordValid) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      await api.post('/platform/auth/signup', {
        cafeName: trimmedName,
        email: trimmedEmail,
        password,
        slug,
      });

      setVerificationCode('');
      setStep('verify');
    } catch (err) {
      setError(err.message || 'Unable to register café. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifySubmit = async (e) => {
    e.preventDefault();
    if (!verificationCode || verificationCode.length < 6) {
      setError('Please enter the 6-digit verification code.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const { data } = await api.post('/platform/auth/verify-email', {
        email: trimmedEmail,
        code: verificationCode,
      });

      setAuthSession(data.token, data.user, data.refreshToken);
      navigate('/setup-wizard', { replace: true });
    } catch (err) {
      setError(err.message || 'Verification failed. Please check the code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendCode = async () => {
    if (!trimmedEmail) return;
    setResendLoading(true);
    setResendSuccess('');
    setError('');

    try {
      const { data } = await api.post('/platform/auth/resend-code', { email: trimmedEmail });
      setResendSuccess(data.message || 'Verification code resent successfully.');
      setVerificationCode('');
    } catch (err) {
      setError(err.message || 'Unable to resend code. Please try again.');
    } finally {
      setResendLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center px-3.5 py-8 sm:px-6 sm:py-10 lg:px-8 bg-theme-background font-body text-theme-text-primary overflow-x-hidden">
      {/* Top-Left Decorative Theme Curves */}
      <svg
        aria-hidden="true"
        viewBox="0 0 420 420"
        fill="none"
        className="pointer-events-none fixed top-0 left-0 z-0 h-44 w-44 sm:h-72 sm:w-72 lg:h-[390px] lg:w-[390px]"
        preserveAspectRatio="none"
      >
        <path
          d="M0 0 H370 C325 78, 250 118, 178 168 C108 216, 78 292, 0 365 Z"
          fill="var(--theme-primary-hover)"
          opacity="0.96"
        />
        <path
          d="M0 0 H285 C245 68, 182 104, 125 148 C68 192, 46 254, 0 305 Z"
          fill="var(--theme-primary)"
          opacity="0.92"
        />
        <path
          d="M392 0 C342 86, 266 132, 190 184 C118 234, 86 314, 0 390"
          stroke="var(--theme-accent)"
          strokeWidth="1.6"
          strokeOpacity="0.85"
          strokeLinecap="round"
        />
        <path
          d="M332 0 C288 74, 222 115, 155 162 C92 206, 65 276, 0 338"
          stroke="var(--theme-accent)"
          strokeWidth="0.95"
          strokeOpacity="0.5"
          strokeLinecap="round"
        />
      </svg>

      {/* Bottom-Right Decorative Theme Curves */}
      <svg
        aria-hidden="true"
        viewBox="0 0 420 420"
        fill="none"
        className="pointer-events-none fixed bottom-0 right-0 z-0 h-44 w-44 sm:h-72 sm:w-72 lg:h-[390px] lg:w-[390px]"
        preserveAspectRatio="none"
      >
        <path
          d="M420 420 H50 C95 342, 170 302, 242 252 C312 204, 342 128, 420 55 Z"
          fill="var(--theme-primary-hover)"
          opacity="0.96"
        />
        <path
          d="M420 420 H135 C175 352, 238 316, 295 272 C352 228, 374 166, 420 115 Z"
          fill="var(--theme-primary)"
          opacity="0.92"
        />
        <path
          d="M28 420 C78 334, 154 288, 230 236 C302 186, 334 106, 420 30"
          stroke="var(--theme-accent)"
          strokeWidth="1.6"
          strokeOpacity="0.85"
          strokeLinecap="round"
        />
        <path
          d="M88 420 C132 346, 198 305, 265 258 C328 214, 355 144, 420 82"
          stroke="var(--theme-accent)"
          strokeWidth="0.95"
          strokeOpacity="0.5"
          strokeLinecap="round"
        />
      </svg>

      {/* Café-Inspired Botanical & Coffee Bean Decorative Illustrations */}
      <svg
        aria-hidden="true"
        viewBox="0 0 220 220"
        fill="none"
        className="pointer-events-none fixed top-10 right-8 z-0 hidden h-44 w-44 opacity-[0.14] md:block lg:right-16 lg:h-52 lg:w-52"
      >
        <path
          d="M175 28 C142 62, 126 108, 120 165"
          stroke="var(--theme-primary)"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M148 56 C122 46, 98 54, 88 74 C112 82, 134 74, 148 56 Z"
          stroke="var(--theme-primary)"
          strokeWidth="1.3"
          fill="var(--theme-secondary)"
          fillOpacity="0.14"
        />
        <path
          d="M135 94 C162 84, 186 92, 196 112 C172 120, 150 112, 135 94 Z"
          stroke="var(--theme-primary)"
          strokeWidth="1.3"
          fill="var(--theme-accent)"
          fillOpacity="0.2"
        />
        <path
          d="M126 128 C100 120, 78 130, 70 150 C92 156, 114 146, 126 128 Z"
          stroke="var(--theme-primary)"
          strokeWidth="1.3"
          fill="var(--theme-secondary)"
          fillOpacity="0.12"
        />
        <ellipse cx="64" cy="48" rx="13" ry="18" transform="rotate(-24 64 48)" stroke="var(--theme-accent)" strokeWidth="1.4" />
        <path d="M58 34 C65 44, 63 54, 70 62" stroke="var(--theme-accent)" strokeWidth="1.2" strokeLinecap="round" />
      </svg>

      <svg
        aria-hidden="true"
        viewBox="0 0 220 220"
        fill="none"
        className="pointer-events-none fixed bottom-10 left-8 z-0 hidden h-44 w-44 opacity-[0.14] md:block lg:left-16 lg:h-52 lg:w-52"
      >
        <path
          d="M52 192 C74 150, 96 112, 112 62"
          stroke="var(--theme-primary)"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M78 148 C50 142, 32 122, 34 98 C58 106, 72 124, 78 148 Z"
          stroke="var(--theme-primary)"
          strokeWidth="1.3"
          fill="var(--theme-secondary)"
          fillOpacity="0.14"
        />
        <path
          d="M95 112 C122 118, 144 106, 152 84 C128 80, 108 92, 95 112 Z"
          stroke="var(--theme-primary)"
          strokeWidth="1.3"
          fill="var(--theme-accent)"
          fillOpacity="0.2"
        />
        <ellipse cx="158" cy="164" rx="14" ry="19" transform="rotate(28 158 164)" stroke="var(--theme-primary)" strokeWidth="1.4" />
        <path d="M164 149 C155 160, 160 170, 152 179" stroke="var(--theme-primary)" strokeWidth="1.2" strokeLinecap="round" />
      </svg>

      {/* Subtle warm radial glow behind card */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(circle_at_center,rgba(var(--theme-accent-rgb),0.14)_0%,transparent_62%)]"
      />

      {/* Main Centered Registration Card */}
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-[520px] overflow-hidden rounded-3xl border border-theme-primary/15 bg-theme-surface p-6 sm:p-9 lg:p-10 shadow-[0_24px_60px_-18px_rgba(var(--theme-primary-rgb),0.18),0_4px_20px_-6px_rgba(0,0,0,0.08)]"
      >
        {/* Subtle interior corner filigree */}
        <svg
          aria-hidden="true"
          viewBox="0 0 120 120"
          fill="none"
          className="pointer-events-none absolute -top-3 -right-3 h-24 w-24 opacity-[0.07]"
        >
          <circle cx="96" cy="24" r="56" stroke="var(--theme-primary)" strokeWidth="1.5" />
          <circle cx="96" cy="24" r="38" stroke="var(--theme-accent)" strokeWidth="1.2" strokeDasharray="4 4" />
        </svg>

        {/* Subtle top accent hairline */}
        <div
          aria-hidden="true"
          className="mx-auto mb-5 h-[2px] w-14 rounded-full bg-gradient-to-r from-transparent via-[var(--theme-accent)] to-transparent"
        />

        {/* Header */}
        <div className="mb-7 sm:mb-8 text-center">
          <div className="mx-auto mb-4 flex flex-col items-center">
            <div className="h-14 w-14 overflow-hidden rounded-2xl border border-theme-accent/60 bg-gradient-to-br from-theme-primary to-theme-primary-hover shadow-[0_10px_24px_-8px_rgba(var(--theme-primary-rgb),0.45)]">
              <BuiltInLogoSvg
                templateId="classic-coffee-cup"
                cafeName="CafeStore"
                backgroundColor="var(--theme-primary-hover)"
                symbolColor="var(--theme-primary-foreground)"
                title="CafeStore logo"
              />
            </div>
            <span className="mt-2 text-[11px] font-bold uppercase tracking-[0.2em] text-theme-primary-text">
              CafeStore
            </span>
          </div>

          <h1 className="font-display text-2xl sm:text-[30px] font-bold tracking-tight text-theme-text-primary">
            {step === 'form' ? 'Launch Your Café' : 'Verify Your Email'}
          </h1>
          <p className="mx-auto mt-1.5 max-w-sm text-xs sm:text-[13px] leading-relaxed text-theme-text-secondary">
            {step === 'form'
              ? 'Complete onboarding to generate table QR codes and activate POS.'
              : `We sent a 6-digit confirmation code to ${trimmedEmail}`}
          </p>
        </div>

        {/* Form-level Server / Validation Error Banner */}
        {error && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-xl border border-theme-danger-border bg-theme-danger-bg p-3.5 text-xs font-medium text-theme-danger-text"
          >
            <AlertCircle size={16} className="mt-0.5 shrink-0 text-theme-danger" />
            <span>{error}</span>
          </div>
        )}

        <AnimatePresence mode="wait">
          {step === 'form' ? (
            <motion.form
              key="step-form"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              transition={{ duration: 0.2 }}
              onSubmit={handleSignupSubmit}
              noValidate
              className="space-y-5 sm:space-y-6"
            >
              {/* 1. Café Name (Minimalist Underline-Only Input) */}
              <div className="group relative">
                <label
                  htmlFor="signup-cafe-name"
                  className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-theme-text-primary"
                >
                  <span>Café Name</span>
                  <span className="text-theme-primary" aria-hidden="true">*</span>
                </label>
                <div
                  className={`relative flex items-center border-b transition-colors duration-200 ${
                    nameError
                      ? 'border-theme-danger focus-within:border-theme-danger'
                      : 'border-theme-primary/35 focus-within:border-theme-primary'
                  }`}
                >
                  <Store
                    size={17}
                    strokeWidth={1.8}
                    className={`shrink-0 transition-colors duration-200 ${
                      nameError
                        ? 'text-theme-danger'
                        : 'text-theme-text-secondary group-focus-within:text-theme-primary'
                    }`}
                  />
                  <input
                    id="signup-cafe-name"
                    type="text"
                    required
                    maxLength={100}
                    autoComplete="organization"
                    value={cafeName}
                    onChange={handleNameChange}
                    onBlur={() => markTouched('cafeName')}
                    disabled={loading}
                    placeholder="e.g. Velvet Roast Artisan Coffee"
                    className="admin-login-input w-full border-0 bg-transparent py-2.5 pl-3 pr-2 text-sm text-theme-text-primary placeholder:text-theme-text-muted focus:outline-none focus:ring-0 disabled:cursor-not-allowed disabled:opacity-60"
                  />
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute -bottom-px left-0 h-[2px] w-full origin-center scale-x-0 transition-transform duration-200 group-focus-within:scale-x-100 ${
                      nameError ? 'bg-theme-danger' : 'bg-theme-primary'
                    }`}
                  />
                </div>
                {nameError && (
                  <p className="mt-1.5 text-[11px] font-medium text-theme-danger-text">{nameError}</p>
                )}
              </div>

              {/* 2. Subdomain Slug (Minimalist Underline-Only Input + Storefront URL Preview) */}
              <div className="group relative">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label
                    htmlFor="signup-subdomain-slug"
                    className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-theme-text-primary"
                  >
                    <span>Subdomain Slug</span>
                    <span className="text-theme-primary" aria-hidden="true">*</span>
                  </label>
                  {slug && (
                    <span
                      className={`text-[10px] font-semibold ${
                        slugIsReserved || !isSlugFormatValid ? 'text-theme-danger-text' : 'text-theme-primary-text'
                      }`}
                    >
                      {slugIsReserved
                        ? 'Reserved word'
                        : !isSlugFormatValid
                          ? 'Invalid format'
                          : 'Valid slug'}
                    </span>
                  )}
                </div>
                <div
                  className={`relative flex items-center border-b transition-colors duration-200 ${
                    slugError
                      ? 'border-theme-danger focus-within:border-theme-danger'
                      : 'border-theme-primary/35 focus-within:border-theme-primary'
                  }`}
                >
                  <Globe
                    size={17}
                    strokeWidth={1.8}
                    className={`shrink-0 transition-colors duration-200 ${
                      slugError
                        ? 'text-theme-danger'
                        : 'text-theme-text-secondary group-focus-within:text-theme-primary'
                    }`}
                  />
                  <input
                    id="signup-subdomain-slug"
                    type="text"
                    required
                    maxLength={30}
                    value={slug}
                    onChange={handleSlugChange}
                    onBlur={() => markTouched('slug')}
                    disabled={loading}
                    placeholder="velvet-roast"
                    className="admin-login-input w-full border-0 bg-transparent py-2.5 pl-3 pr-2 font-mono text-sm text-theme-text-primary placeholder:font-body placeholder:text-theme-text-muted focus:outline-none focus:ring-0 disabled:cursor-not-allowed disabled:opacity-60"
                  />
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute -bottom-px left-0 h-[2px] w-full origin-center scale-x-0 transition-transform duration-200 group-focus-within:scale-x-100 ${
                      slugError ? 'bg-theme-danger' : 'bg-theme-primary'
                    }`}
                  />
                </div>

                {/* Subtle Storefront URL Preview Container */}
                <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-theme-primary-border bg-theme-primary-subtle px-3.5 py-2 text-[11px] sm:text-xs">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-theme-primary" />
                    <span className="truncate sm:whitespace-normal sm:break-all text-theme-text-secondary">
                      Storefront:{' '}
                      <span className="font-semibold text-theme-primary-text">
                        {slug
                          ? `cafestore-customer.vercel.app/menu?cafe=${slug}`
                          : 'cafestore-customer.vercel.app/menu'}
                      </span>
                    </span>
                  </div>
                </div>
                {slugError && (
                  <p className="mt-1.5 text-[11px] font-medium text-theme-danger-text">{slugError}</p>
                )}
              </div>

              {/* 3. Owner Email (Minimalist Underline-Only Input) */}
              <div className="group relative">
                <label
                  htmlFor="signup-owner-email"
                  className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-theme-text-primary"
                >
                  <span>Owner Email</span>
                  <span className="text-theme-primary" aria-hidden="true">*</span>
                </label>
                <div
                  className={`relative flex items-center border-b transition-colors duration-200 ${
                    emailError
                      ? 'border-theme-danger focus-within:border-theme-danger'
                      : 'border-theme-primary/35 focus-within:border-theme-primary'
                  }`}
                >
                  <Mail
                    size={17}
                    strokeWidth={1.8}
                    className={`shrink-0 transition-colors duration-200 ${
                      emailError
                        ? 'text-theme-danger'
                        : 'text-theme-text-secondary group-focus-within:text-theme-primary'
                    }`}
                  />
                  <input
                    id="signup-owner-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onBlur={() => markTouched('email')}
                    disabled={loading}
                    placeholder="owner@yourcafe.com"
                    className="admin-login-input w-full border-0 bg-transparent py-2.5 pl-3 pr-2 text-sm text-theme-text-primary placeholder:text-theme-text-muted focus:outline-none focus:ring-0 disabled:cursor-not-allowed disabled:opacity-60"
                  />
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute -bottom-px left-0 h-[2px] w-full origin-center scale-x-0 transition-transform duration-200 group-focus-within:scale-x-100 ${
                      emailError ? 'bg-theme-danger' : 'bg-theme-primary'
                    }`}
                  />
                </div>
                {emailError && (
                  <p className="mt-1.5 text-[11px] font-medium text-theme-danger-text">{emailError}</p>
                )}
              </div>

              {/* 4. Password (Minimalist Underline-Only Input with Visibility Toggle) */}
              <div className="group relative">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label
                    htmlFor="signup-password"
                    className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-theme-text-primary"
                  >
                    <span>Password</span>
                    <span className="text-theme-primary" aria-hidden="true">*</span>
                  </label>
                  <span
                    className={`text-[11px] font-medium transition-colors ${
                      isPasswordValid ? 'text-theme-primary-text' : 'text-theme-text-secondary'
                    }`}
                  >
                    {isPasswordValid ? '8+ characters ✓' : 'Min. 8 characters'}
                  </span>
                </div>
                <div
                  className={`relative flex items-center border-b transition-colors duration-200 ${
                    passwordError
                      ? 'border-theme-danger focus-within:border-theme-danger'
                      : 'border-theme-primary/35 focus-within:border-theme-primary'
                  }`}
                >
                  <Lock
                    size={17}
                    strokeWidth={1.8}
                    className={`shrink-0 transition-colors duration-200 ${
                      passwordError
                        ? 'text-theme-danger'
                        : 'text-theme-text-secondary group-focus-within:text-theme-primary'
                    }`}
                  />
                  <input
                    id="signup-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onBlur={() => markTouched('password')}
                    disabled={loading}
                    placeholder="Minimum 8 characters"
                    className="admin-login-input w-full border-0 bg-transparent py-2.5 pl-3 pr-9 text-sm text-theme-text-primary placeholder:text-theme-text-muted focus:outline-none focus:ring-0 disabled:cursor-not-allowed disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-0 top-1/2 -translate-y-1/2 p-1.5 text-theme-text-secondary hover:text-theme-primary focus-visible:outline-none focus-visible:text-theme-primary transition-colors"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={17} strokeWidth={1.8} /> : <Eye size={17} strokeWidth={1.8} />}
                  </button>
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute -bottom-px left-0 h-[2px] w-full origin-center scale-x-0 transition-transform duration-200 group-focus-within:scale-x-100 ${
                      passwordError ? 'bg-theme-danger' : 'bg-theme-primary'
                    }`}
                  />
                </div>
                {passwordError && (
                  <p className="mt-1.5 text-[11px] font-medium text-theme-danger-text">{passwordError}</p>
                )}
              </div>

              {/* Continue Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={loading || !isFormValid}
                  className="group flex w-full items-center justify-center gap-2 rounded-xl bg-theme-primary hover:bg-theme-primary-hover px-5 py-3.5 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-theme-primary-foreground shadow-[0_10px_24px_-8px_rgba(var(--theme-primary-rgb),0.45)] hover:-translate-y-0.5 hover:shadow-[0_16px_30px_-8px_rgba(var(--theme-primary-rgb),0.55)] active:translate-y-0 transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span className="normal-case tracking-normal text-xs font-semibold">
                        Creating your account...
                      </span>
                    </>
                  ) : (
                    <>
                      <span>Continue</span>
                      <ArrowRight
                        size={16}
                        strokeWidth={2.2}
                        className="transition-transform duration-200 group-hover:translate-x-0.5"
                      />
                    </>
                  )}
                </button>
              </div>

              {/* Footer */}
              <div className="pt-2 border-t border-theme-divider text-center text-xs text-theme-text-secondary font-normal">
                Already have a café account?{' '}
                <Link
                  to="/login"
                  className="font-semibold text-theme-primary-text hover:text-theme-primary hover:underline underline-offset-4 transition-colors"
                >
                  Sign in here
                </Link>
              </div>
            </motion.form>
          ) : (
            <motion.form
              key="step-verify"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.2 }}
              onSubmit={handleVerifySubmit}
              className="space-y-6"
            >
              <p className="text-center text-xs leading-relaxed text-theme-text-secondary">
                Enter the 6-digit verification code sent to{' '}
                <strong className="font-semibold text-theme-text-primary">{trimmedEmail}</strong>. Check your inbox and spam folder.
              </p>

              <div className="group relative">
                <label
                  htmlFor="signup-verify-code"
                  className="mb-1.5 block text-center text-[11px] font-semibold uppercase tracking-[0.08em] text-theme-text-primary"
                >
                  Enter 6-Digit Code
                </label>
                <div className="relative flex items-center border-b border-theme-primary/35 transition-colors duration-200 focus-within:border-theme-primary">
                  <KeyRound
                    size={17}
                    strokeWidth={1.8}
                    className="shrink-0 text-theme-text-secondary transition-colors duration-200 group-focus-within:text-theme-primary"
                  />
                  <input
                    id="signup-verify-code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    maxLength={6}
                    value={verificationCode}
                    onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    disabled={loading}
                    className="admin-login-input w-full border-0 bg-transparent py-3 pr-6 text-center font-mono text-2xl font-bold tracking-[0.45em] text-theme-text-primary placeholder:text-theme-text-muted focus:outline-none focus:ring-0 disabled:cursor-not-allowed disabled:opacity-60"
                    placeholder="000000"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-px left-0 h-[2px] w-full origin-center scale-x-0 bg-theme-primary transition-transform duration-200 group-focus-within:scale-x-100"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || verificationCode.length < 6}
                className="group flex w-full items-center justify-center gap-2 rounded-xl bg-theme-primary hover:bg-theme-primary-hover px-5 py-3.5 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-theme-primary-foreground shadow-[0_10px_24px_-8px_rgba(var(--theme-primary-rgb),0.45)] hover:-translate-y-0.5 hover:shadow-[0_16px_30px_-8px_rgba(var(--theme-primary-rgb),0.55)] active:translate-y-0 transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span className="normal-case tracking-normal text-xs font-semibold">
                      Provisioning your café...
                    </span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={16} />
                    <span>Verify &amp; Launch Café</span>
                  </>
                )}
              </button>

              {resendSuccess && (
                <div className="rounded-xl border border-theme-success-border bg-theme-success-bg p-3 text-center text-xs font-semibold text-theme-success-text">
                  {resendSuccess}
                </div>
              )}

              <div className="flex items-center justify-between border-t border-theme-divider pt-3 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setStep('form');
                  }}
                  className="font-semibold text-theme-text-secondary hover:text-theme-text-primary hover:underline underline-offset-4 transition-colors cursor-pointer"
                >
                  ← Back to details
                </button>
                <button
                  type="button"
                  disabled={resendLoading}
                  onClick={handleResendCode}
                  className="font-semibold text-theme-primary-text hover:text-theme-primary hover:underline underline-offset-4 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {resendLoading ? 'Sending new code...' : 'Resend code'}
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
