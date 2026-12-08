import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { BarChart3, Check, Loader2, Settings, Users } from 'lucide-react';
import { CafeLogo } from '@cafe/shared';

const DEFAULT_STAGE_META = [
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'staff-access', label: 'Staff Access', icon: Users },
  { id: 'store-settings', label: 'Store Settings', icon: Settings },
];

const STAGE_ICON_MAP = {
  analytics: BarChart3,
  'staff-access': Users,
  'store-settings': Settings,
};

/**
 * Luxury café-inspired glassmorphism loading screen for Infinidine Café Admin.
 * Displays real initialization stage states and deterministic progress when available.
 */
export default function AdminLoadingScreen({
  progress = null,
  stages = null,
  tenant = null,
  logoUrl = '/logo.png',
  brandName = 'INFINIDINE CAFÉ ADMIN',
  heading = 'Loading Back Office...',
  subtitle = 'Synchronizing analytics, staff permissions, and store settings',
}) {
  const prefersReducedMotion = useReducedMotion();
  const [resolvedLogo, setResolvedLogo] = useState(logoUrl || '/logo.png');
  const hasDynamicLogo = Boolean(
    tenant?.branding?.logoConfig?.type === 'custom'
      ? tenant.branding.logoConfig.imageUrl
      : tenant?.branding?.logoConfig?.templateId
  );

  const resolvedStages = DEFAULT_STAGE_META.map((meta, index) => {
    const incoming = Array.isArray(stages) ? stages[index] : null;
    const id = incoming?.id || meta.id;
    return {
      id,
      label: incoming?.label || meta.label,
      status: incoming?.status || (index === 0 ? 'current' : 'pending'),
      Icon: incoming?.icon || STAGE_ICON_MAP[id] || meta.icon,
    };
  });

  const hasNumericProgress = typeof progress === 'number' && Number.isFinite(progress);
  const clampedProgress = hasNumericProgress ? Math.max(0, Math.min(100, Math.round(progress))) : null;

  const activeStage =
    resolvedStages.find((stage) => stage.status === 'current') ||
    resolvedStages[resolvedStages.length - 1];

  return (
    <main
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={`${brandName} — ${heading}`}
      className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-[#001D18] px-4 py-8 text-[#F8F7F0] font-body sm:px-6"
    >
      {/* Cinematic Café Interior Backdrop */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <img
          src="/images/cafe-hero-clean.jpg"
          alt=""
          loading="eager"
          decoding="async"
          className="h-full w-full scale-[1.06] object-cover object-center blur-[6px] brightness-[0.42] contrast-[1.08] saturate-[1.05]"
        />

        {/* Deep Forest & Emerald Readability Overlay */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(155deg, rgba(0, 29, 24, 0.84) 0%, rgba(0, 59, 47, 0.56) 46%, rgba(0, 16, 13, 0.90) 100%)',
          }}
        />

        {/* Radial Vignette */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 45%, transparent 25%, rgba(0, 14, 11, 0.72) 100%)',
          }}
        />

        {/* Warm Pendant Accent Glow (Top) & Emerald Ambient Glow */}
        <div
          className="admin-ambient-glow absolute -top-24 left-1/2 h-[340px] w-[520px] -translate-x-1/2 rounded-full blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(214, 174, 99, 0.14) 0%, rgba(32, 214, 160, 0.10) 45%, transparent 72%)',
          }}
        />
        <div
          className="admin-ambient-glow absolute -bottom-28 left-1/2 h-[360px] w-[600px] -translate-x-1/2 rounded-full blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(32, 214, 160, 0.14) 0%, rgba(0, 59, 47, 0.35) 55%, transparent 78%)',
          }}
        />
      </div>

      {/* Central Glassmorphism Card */}
      <motion.section
        initial={prefersReducedMotion ? false : { opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: prefersReducedMotion ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-[490px] rounded-[28px] border border-[#20D6A0]/25 bg-[#001D18]/75 px-5 py-7 shadow-[0_28px_72px_-16px_rgba(0,0,0,0.72),0_0_52px_-12px_rgba(32,214,160,0.20),inset_0_1px_0_rgba(248,247,240,0.09)] backdrop-blur-xl sm:px-9 sm:py-10"
        style={{
          backgroundImage:
            'linear-gradient(165deg, rgba(0, 59, 47, 0.50) 0%, rgba(0, 29, 24, 0.84) 100%)',
        }}
      >
        {/* Top Champagne Gold Hairline */}
        <div
          aria-hidden="true"
          className="mx-auto mb-6 h-[2px] w-16 rounded-full bg-gradient-to-r from-transparent via-[#D6AE63] to-transparent opacity-80"
        />

        {/* Branding Header */}
        <div className="flex flex-col items-center text-center">
          <div className="relative mb-5">
            {/* Soft Emerald Glow Halo */}
            <div
              aria-hidden="true"
              className="admin-logo-glow absolute -inset-2.5 rounded-3xl bg-[#20D6A0]/25 blur-xl"
            />
            <div className="relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-[#20D6A0]/40 bg-[#003B2F] p-2 shadow-[0_0_28px_rgba(32,214,160,0.28),0_12px_24px_-8px_rgba(0,0,0,0.55)] ring-1 ring-[#D6AE63]/25 sm:h-[72px] sm:w-[72px]">
              {hasDynamicLogo ? (
                <CafeLogo
                  tenant={tenant}
                  logoUrl={logoUrl}
                  name={brandName}
                  size={52}
                />
              ) : (
                <img
                  src={resolvedLogo}
                  alt="Café Logo"
                  onError={() => {
                    if (resolvedLogo !== '/logo.png') setResolvedLogo('/logo.png');
                  }}
                  className="h-full w-full object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,0.45)]"
                />
              )}
            </div>
          </div>

          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#D6AE63]/35 bg-[#003B2F]/70 px-3.5 py-1 shadow-[inset_0_1px_0_rgba(214,174,99,0.16)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#D6AE63] shadow-[0_0_8px_rgba(214,174,99,0.85)]" />
            <span className="font-display text-[10px] font-bold uppercase tracking-[0.22em] text-[#D6AE63] sm:text-[11px]">
              {brandName}
            </span>
          </div>

          {/* Loading Heading & Subtitle */}
          <motion.h1
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.4, delay: prefersReducedMotion ? 0 : 0.08 }}
            className="font-display text-2xl font-bold tracking-tight text-[#F8F7F0] sm:text-[28px]"
          >
            {heading}
          </motion.h1>

          <motion.p
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.4, delay: prefersReducedMotion ? 0 : 0.14 }}
            className="mt-2 max-w-[340px] text-xs leading-relaxed text-[#AAB8B2] sm:text-[13px]"
          >
            {subtitle}
          </motion.p>
        </div>

        {/* Progress Bar */}
        <div className="mt-7">
          <div className="mb-2 flex items-center justify-between gap-3 text-xs">
            <span className="font-medium text-[#AAB8B2]">
              {activeStage ? `Syncing ${activeStage.label}...` : 'Initializing workspace...'}
            </span>
            <span
              className="tabular-nums font-semibold tracking-wide text-[#20D6A0]"
              aria-label={hasNumericProgress ? `${clampedProgress} percent complete` : 'Synchronizing'}
            >
              {hasNumericProgress ? `${clampedProgress}%` : 'Syncing'}
            </span>
          </div>

          <div
            role="progressbar"
            aria-label="Back office initialization progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={hasNumericProgress ? clampedProgress : undefined}
            className="relative h-2.5 w-full overflow-hidden rounded-full border border-[#20D6A0]/20 bg-[#001D18]/90 p-[1px]"
          >
            {hasNumericProgress ? (
              <>
                {clampedProgress === 0 && (
                  <div
                    aria-hidden="true"
                    className="admin-bar-indeterminate h-full w-1/4 rounded-full opacity-55"
                    style={{
                      background: 'linear-gradient(90deg, transparent 0%, rgba(32, 214, 160, 0.55) 50%, transparent 100%)',
                    }}
                  />
                )}
                {clampedProgress > 0 && (
                  <div
                    className="relative h-full overflow-hidden rounded-full transition-[width] duration-500 ease-out"
                    style={{
                      width: `${clampedProgress}%`,
                      background: 'linear-gradient(90deg, #003B2F 0%, #10B981 45%, #20D6A0 100%)',
                      boxShadow: '0 0 14px rgba(32, 214, 160, 0.45)',
                    }}
                  >
                    <div
                      aria-hidden="true"
                      className="admin-bar-shimmer absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/30 to-transparent"
                    />
                  </div>
                )}
              </>
            ) : (
              <div
                aria-hidden="true"
                className="admin-bar-indeterminate h-full w-2/5 rounded-full"
                style={{
                  background: 'linear-gradient(90deg, #003B2F 0%, #10B981 50%, #20D6A0 100%)',
                  boxShadow: '0 0 14px rgba(32, 214, 160, 0.45)',
                }}
              />
            )}
          </div>
        </div>

        {/* Horizontal Loading Stages with Connecting Lines */}
        <div
          aria-label="Initialization stages"
          className="mt-7 rounded-2xl border border-[#20D6A0]/15 bg-[#001D18]/55 px-3 py-4 sm:px-5"
        >
          <div className="flex items-start justify-between">
            {resolvedStages.map((stage, index) => {
              const isCompleted = stage.status === 'completed';
              const isCurrent = stage.status === 'current';
              const isPending = !isCompleted && !isCurrent;
              const StageIcon = stage.Icon;
              const showConnectorAfter = index < resolvedStages.length - 1;

              return (
                <div
                  key={stage.id}
                  className={`flex items-start ${showConnectorAfter ? 'flex-1' : 'shrink-0'}`}
                >
                  {/* Stage Node */}
                  <div
                    aria-label={`${stage.label}: ${
                      isCompleted ? 'completed' : isCurrent ? 'in progress' : 'pending'
                    }`}
                    className={`flex flex-col items-center text-center transition-opacity duration-300 ${
                      isPending ? 'opacity-45' : 'opacity-100'
                    }`}
                  >
                    <div className="relative flex h-10 w-10 items-center justify-center sm:h-11 sm:w-11">
                      {/* Animated Circular Loader Ring for Current Stage */}
                      {isCurrent && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-0 rounded-full border-2 border-[#20D6A0]/20 border-t-[#20D6A0] border-r-[#D6AE63]/70 animate-spin"
                        />
                      )}

                      {/* Stage Circle Surface */}
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-full border transition-all duration-300 sm:h-10 sm:w-10 ${
                          isCompleted
                            ? 'border-[#20D6A0]/70 bg-[#20D6A0]/15 text-[#20D6A0] shadow-[0_0_16px_rgba(32,214,160,0.28)]'
                            : isCurrent
                            ? 'border-[#20D6A0]/40 bg-[#003B2F] text-[#F8F7F0] shadow-[0_0_18px_rgba(32,214,160,0.24)]'
                            : 'border-[#AAB8B2]/20 bg-[#001D18]/80 text-[#AAB8B2]'
                        }`}
                      >
                        <StageIcon size={16} strokeWidth={2} />
                      </div>

                      {/* Status Badge (Green Checkmark or Mini Loader) */}
                      {isCompleted && (
                        <span
                          aria-hidden="true"
                          className="absolute -bottom-0.5 -right-0.5 flex h-4.5 w-4.5 items-center justify-center rounded-full border border-[#001D18] bg-[#20D6A0] text-[#001D18] shadow-sm"
                        >
                          <Check size={10} strokeWidth={3} />
                        </span>
                      )}
                      {isCurrent && (
                        <span
                          aria-hidden="true"
                          className="absolute -bottom-0.5 -right-0.5 flex h-4.5 w-4.5 items-center justify-center rounded-full border border-[#001D18] bg-[#003B2F] text-[#20D6A0] shadow-sm"
                        >
                          <Loader2 size={10} strokeWidth={2.5} className="animate-spin" />
                        </span>
                      )}
                    </div>

                    <span
                      className={`mt-2 max-w-[64px] text-[11px] font-semibold leading-tight transition-colors duration-300 sm:max-w-none sm:text-xs ${
                        isCompleted
                          ? 'text-[#20D6A0]'
                          : isCurrent
                          ? 'text-[#F8F7F0]'
                          : 'text-[#AAB8B2]'
                      }`}
                    >
                      {stage.label}
                    </span>
                  </div>

                  {/* Connecting Line Between Stages */}
                  {showConnectorAfter && (
                    <div className="mx-1.5 mt-5 flex-1 sm:mx-2.5" aria-hidden="true">
                      <div className="h-[2px] w-full overflow-hidden rounded-full bg-[#AAB8B2]/20">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ease-out ${
                            isCompleted
                              ? 'w-full bg-gradient-to-r from-[#20D6A0] to-[#10B981] shadow-[0_0_8px_rgba(32,214,160,0.45)]'
                              : isCurrent
                              ? 'w-1/2 bg-gradient-to-r from-[#20D6A0]/70 to-transparent'
                              : 'w-0'
                          }`}
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </motion.section>
    </main>
  );
}
