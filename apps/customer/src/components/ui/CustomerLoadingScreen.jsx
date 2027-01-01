import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { CafeLogo } from '@cafe/shared';

const DYNAMIC_MESSAGES = [
  'Preparing your menu...',
  'Finding your favorites...',
  'Setting the table...',
  'Almost ready to serve you...',
];

/**
 * Luxury café-inspired customer loading screen for INFINIDINE CAFÉ.
 * Renders only while customer initialization or route chunks are loading.
 */
export default function CustomerLoadingScreen({
  tenant = null,
  logoUrl = '',
  brandName = 'CAFÉ',
  tagline = 'Your Perfect Coffee Moment',
  heading = 'Brewing Something Special...',
  supportingText = 'Preparing your café experience. Just a moment!',
  footerMessage = 'Freshly brewed happiness, coming right up.',
  progress = null,
}) {
  const prefersReducedMotion = useReducedMotion();
  const [resolvedLogo, setResolvedLogo] = useState(logoUrl || '');
  const [messageIndex, setMessageIndex] = useState(0);
  const hasDynamicLogo = Boolean(
    tenant?.branding?.logoConfig?.type === 'custom'
      ? tenant.branding.logoConfig.imageUrl
      : tenant?.branding?.logoConfig?.templateId
  );

  useEffect(() => {
    setResolvedLogo(logoUrl || '');
  }, [logoUrl]);

  useEffect(() => {
    if (prefersReducedMotion) return undefined;
    const timer = setInterval(() => {
      setMessageIndex((prev) => (prev + 1) % DYNAMIC_MESSAGES.length);
    }, 2200);
    return () => clearInterval(timer);
  }, [prefersReducedMotion]);

  const hasNumericProgress = typeof progress === 'number' && Number.isFinite(progress);
  const clampedProgress = hasNumericProgress ? Math.max(0, Math.min(100, Math.round(progress))) : null;

  return (
    <main
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={`${brandName} — ${heading}`}
      className="relative flex min-h-[100dvh] w-full flex-col items-center justify-between overflow-hidden px-5 py-8 text-white font-body sm:px-8 sm:py-10"
      style={{ backgroundColor: 'color-mix(in srgb, var(--theme-primary, #075B43) 48%, #040908)' }}
    >
      {/* Immersive Café Interior Background */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <img
          src="/images/about/brewhaus-cinematic-hero.webp"
          alt=""
          loading="eager"
          decoding="async"
          className={`h-full w-full object-cover object-center brightness-[0.46] contrast-[1.06] saturate-[1.05] ${
            prefersReducedMotion ? 'scale-[1.03]' : 'cust-bg-zoom'
          }`}
        />

        {/* Soft Dark Theme-Matched Overlay for Readability */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(165deg, color-mix(in srgb, var(--theme-primary, #075B43) 68%, rgba(4, 9, 8, 0.88)) 0%, color-mix(in srgb, var(--theme-secondary, #0D7A56) 44%, rgba(4, 9, 8, 0.62)) 45%, rgba(4, 9, 8, 0.92) 100%)',
          }}
        />

        {/* Cinematic Depth-of-Field Vignette */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 45%, transparent 22%, rgba(0, 0, 0, 0.78) 100%)',
          }}
        />

        {/* Warm Ambient Pendant Glow (Top) & Theme Glow (Bottom) */}
        <div
          className="absolute -top-24 left-1/2 h-[320px] w-[480px] -translate-x-1/2 rounded-full blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgb(var(--theme-accent-rgb, 214 174 99) / 0.22) 0%, rgb(var(--theme-secondary-rgb, 13 122 86) / 0.12) 48%, transparent 74%)',
          }}
        />
        <div
          className="absolute -bottom-28 left-1/2 h-[340px] w-[560px] -translate-x-1/2 rounded-full blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgb(var(--theme-secondary-rgb, 13 122 86) / 0.42) 0%, rgb(var(--theme-primary-rgb, 7 91 67) / 0.25) 55%, transparent 78%)',
          }}
        />
      </div>

      {/* Top Subtle Spacer & Decorative Bean Flourish */}
      <div aria-hidden="true" className="relative z-10 flex w-full max-w-md items-center justify-center gap-3 opacity-60">
        <span className="h-[1px] w-10 bg-gradient-to-r from-transparent to-theme-accent/70" />
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" className="text-theme-accent">
          <ellipse cx="12" cy="12" rx="7" ry="10" transform="rotate(-25 12 12)" stroke="currentColor" strokeWidth="1.5" />
          <path d="M9.5 4.5C11.5 9 12.5 15 14.5 19.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
        <span className="h-[1px] w-10 bg-gradient-to-l from-transparent to-theme-accent/70" />
      </div>

      {/* Central Brand & Brewing Experience */}
      <motion.section
        initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: prefersReducedMotion ? 0 : 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 my-auto flex w-full max-w-[440px] flex-col items-center rounded-[28px] border border-theme-accent/25 px-6 py-8 text-center shadow-[0_28px_70px_-16px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.10)] backdrop-blur-xl sm:px-9 sm:py-10"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--theme-primary, #075B43) 40%, rgba(4, 9, 8, 0.72))',
          backgroundImage:
            'linear-gradient(165deg, rgb(var(--theme-secondary-rgb, 13 122 86) / 0.28) 0%, color-mix(in srgb, var(--theme-primary, #075B43) 45%, rgba(4, 9, 8, 0.85)) 100%)',
        }}
      >
        {/* Prominent Café Logo */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.55, ease: 'easeOut' }}
          className="relative mb-5"
        >
          <div
            aria-hidden="true"
            className={`absolute -inset-3 rounded-full bg-gradient-to-tr from-theme-secondary/50 via-theme-accent/25 to-theme-secondary/40 blur-xl ${
              prefersReducedMotion ? '' : 'cust-logo-glow'
            }`}
          />
          <div
            className="relative flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl border border-theme-accent/45 p-2 shadow-[0_12px_30px_-8px_rgba(0,0,0,0.55)] sm:h-[88px] sm:w-[88px]"
            style={{ backgroundColor: 'color-mix(in srgb, var(--theme-primary, #075B43) 55%, #040908)' }}
          >
            {hasDynamicLogo ? (
              <CafeLogo
                tenant={tenant}
                logoUrl={logoUrl}
                name={brandName}
                size={68}
              />
            ) : resolvedLogo ? (
              <img
                src={resolvedLogo}
                alt={`${brandName} Logo`}
                onError={() => {
                  setResolvedLogo('');
                }}
                className="h-full w-full object-contain drop-shadow-[0_3px_10px_rgba(0,0,0,0.45)]"
              />
            ) : (
              <span className="font-sora text-lg font-extrabold text-theme-accent">
                {(brandName || 'C').slice(0, 2).toUpperCase()}
              </span>
            )}
          </div>
        </motion.div>

        {/* Brand Name & Tagline */}
        <h1 className="font-sora text-xl font-extrabold uppercase tracking-[0.2em] text-white sm:text-2xl">
          {brandName}
        </h1>
        <div className="mt-2 flex items-center justify-center gap-2.5">
          <span className="h-[1px] w-5 bg-theme-accent/65" aria-hidden="true" />
          <p className="text-xs font-medium tracking-[0.12em] text-theme-accent sm:text-[13px]">
            {tagline}
          </p>
          <span className="h-[1px] w-5 bg-theme-accent/65" aria-hidden="true" />
        </div>

        {/* Unique Coffee Cup + Steam + Rotating Theme/Accent Ring */}
        <div className="relative my-7 flex h-24 w-24 items-center justify-center" aria-hidden="true">
          {/* Rotating Circular Progress Ring */}
          <svg
            viewBox="0 0 96 96"
            className={`absolute inset-0 h-full w-full ${prefersReducedMotion ? '' : 'cust-ring-spin'}`}
          >
            <defs>
              <linearGradient id="custRingGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="var(--theme-primary, #075B43)" stopOpacity="0.2" />
                <stop offset="55%" stopColor="var(--theme-secondary, #0D7A56)" stopOpacity="0.95" />
                <stop offset="100%" stopColor="var(--theme-accent, #D6AE63)" stopOpacity="1" />
              </linearGradient>
            </defs>
            <circle
              cx="48"
              cy="48"
              r="44"
              fill="none"
              stroke="rgba(255, 255, 255, 0.14)"
              strokeWidth="2"
            />
            <circle
              cx="48"
              cy="48"
              r="44"
              fill="none"
              stroke="url(#custRingGradient)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray="96 182"
            />
          </svg>

          {/* Minimal Coffee Cup & Animated Rising Steam */}
          <div className="relative flex flex-col items-center justify-center pt-1">
            {/* Steam Wisps */}
            <svg width="38" height="18" viewBox="0 0 38 18" fill="none" className="-mb-0.5 overflow-visible">
              <path
                d="M11 16C9.5 12.5 13 9.5 11.5 5.5C10.8 3.8 9.8 2.8 10.5 1.5"
                stroke="rgba(255, 255, 255, 0.92)"
                strokeWidth="1.6"
                strokeLinecap="round"
                className={prefersReducedMotion ? 'opacity-60' : 'cust-steam-1'}
              />
              <path
                d="M19 16.5C17.5 12 21.2 8.8 19.4 4.5C18.8 3 17.8 2 18.6 0.8"
                stroke="var(--theme-accent, #D6AE63)"
                strokeWidth="1.7"
                strokeLinecap="round"
                className={prefersReducedMotion ? 'opacity-70' : 'cust-steam-2'}
              />
              <path
                d="M27 16C25.6 12.6 28.8 9.6 27.4 5.8C26.8 4.1 25.9 3 26.5 1.8"
                stroke="rgba(255, 255, 255, 0.92)"
                strokeWidth="1.5"
                strokeLinecap="round"
                className={prefersReducedMotion ? 'opacity-55' : 'cust-steam-3'}
              />
            </svg>

            {/* Minimal Cup & Saucer */}
            <svg width="44" height="34" viewBox="0 0 44 34" fill="none">
              {/* Cup Body */}
              <path
                d="M9 7H31V17C31 22.5228 26.5228 27 21 27H19C13.4772 27 9 22.5228 9 17V7Z"
                fill="var(--theme-secondary, #0D7A56)"
                stroke="rgba(255, 255, 255, 0.92)"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              {/* Rim Crema Highlight */}
              <path
                d="M11 10.5H29"
                stroke="var(--theme-accent, #D6AE63)"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
              {/* Cup Handle */}
              <path
                d="M31 10H34C36.2091 10 38 11.7909 38 14V15C38 17.2091 36.2091 19 34 19H31"
                stroke="rgba(255, 255, 255, 0.92)"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              {/* Saucer */}
              <path
                d="M6 30.5C11 32 29 32 34 30.5"
                stroke="var(--theme-accent, #D6AE63)"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>

        {/* Main Loading Heading & Supporting Copy */}
        <h2 className="font-sora text-lg font-bold tracking-tight text-white/95 sm:text-xl">
          {heading}
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-white/75 sm:text-sm">
          {supportingText}
        </p>

        {/* Smooth Rotating Dynamic Status Text */}
        <div className="mt-3 flex h-5 items-center justify-center overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.span
              key={DYNAMIC_MESSAGES[messageIndex]}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.3 }}
              className="text-[11px] font-semibold uppercase tracking-[0.14em] text-theme-accent"
            >
              {DYNAMIC_MESSAGES[messageIndex]}
            </motion.span>
          </AnimatePresence>
        </div>

        {/* Thin Elegant Theme & Accent Progress Bar */}
        <div
          role="progressbar"
          aria-label="Preparing café experience"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={hasNumericProgress ? clampedProgress : undefined}
          className="relative mt-5 h-1.5 w-full max-w-[260px] overflow-hidden rounded-full border border-theme-accent/25 bg-black/40"
        >
          {hasNumericProgress ? (
            <div
              className="h-full rounded-full transition-[width] duration-500 ease-out"
              style={{
                width: `${clampedProgress}%`,
                background: 'linear-gradient(90deg, var(--theme-primary, #075B43) 0%, var(--theme-secondary, #0D7A56) 50%, var(--theme-accent, #D6AE63) 100%)',
              }}
            />
          ) : (
            <div
              aria-hidden="true"
              className={`h-full w-2/5 rounded-full ${prefersReducedMotion ? 'w-full opacity-75' : 'cust-bar-sweep'}`}
              style={{
                background: 'linear-gradient(90deg, var(--theme-primary, #075B43) 0%, var(--theme-secondary, #0D7A56) 50%, var(--theme-accent, #D6AE63) 100%)',
                boxShadow: '0 0 12px rgb(var(--theme-accent-rgb, 214 174 99) / 0.45)',
              }}
            />
          )}
        </div>
      </motion.section>

      {/* Bottom Welcoming Message */}
      <motion.footer
        initial={prefersReducedMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: prefersReducedMotion ? 0 : 0.6, delay: prefersReducedMotion ? 0 : 0.2 }}
        className="relative z-10 flex items-center gap-2 text-center text-xs font-medium tracking-wide text-white/80"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-theme-accent" aria-hidden="true" />
        <span>{footerMessage}</span>
        <span className="h-1.5 w-1.5 rounded-full bg-theme-accent" aria-hidden="true" />
      </motion.footer>
    </main>
  );
}
