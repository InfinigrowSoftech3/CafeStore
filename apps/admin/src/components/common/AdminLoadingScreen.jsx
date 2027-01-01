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
 * Clean White & Emerald Green loading screen for Café Admin.
 */
export default function AdminLoadingScreen({
  progress = null,
  stages = null,
  tenant = null,
  logoUrl = '',
  brandName = 'CAFÉ ADMIN',
  heading = 'Loading Back Office...',
  subtitle = 'Synchronizing analytics, staff permissions, and store settings',
}) {
  const prefersReducedMotion = useReducedMotion();
  const [resolvedLogo, setResolvedLogo] = useState(logoUrl || '');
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
      className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-theme-background px-4 py-8 text-theme-text-primary font-body sm:px-6"
    >
      {/* Subtle Ambient Theme Wash */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div
          className="absolute -top-24 left-1/2 h-[360px] w-[540px] -translate-x-1/2 rounded-full blur-3xl opacity-50"
          style={{
            background: 'radial-gradient(circle, var(--theme-primary-subtle) 0%, transparent 72%)',
          }}
        />
      </div>

      {/* Central Clean Card */}
      <motion.section
        initial={prefersReducedMotion ? false : { opacity: 0, y: 12, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: prefersReducedMotion ? 0 : 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-[490px] rounded-[24px] border border-theme-border bg-theme-card px-5 py-7 sm:px-9 sm:py-10"
        style={{ boxShadow: '0 20px 50px -15px var(--theme-focus-ring)' }}
      >
        <div
          aria-hidden="true"
          className="mx-auto mb-6 h-[3px] w-14 rounded-full"
          style={{ background: 'linear-gradient(90deg, var(--theme-primary), var(--theme-primary-hover))' }}
        />

        {/* Branding Header */}
        <div className="flex flex-col items-center text-center">
          <div className="relative mb-5">
            <div className="relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-theme-primary-border bg-theme-primary-subtle p-2 shadow-xs sm:h-[72px] sm:w-[72px]">
              {hasDynamicLogo ? (
                <CafeLogo
                  tenant={tenant}
                  logoUrl={logoUrl}
                  name={brandName}
                  size={52}
                />
              ) : resolvedLogo ? (
                <img
                  src={resolvedLogo}
                  alt="Café Logo"
                  onError={() => {
                    setResolvedLogo('');
                  }}
                  className="h-full w-full object-contain"
                />
              ) : (
                <Loader2 size={26} className="animate-spin text-theme-primary-text" />
              )}
            </div>
          </div>

          <motion.h1
            initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.3, delay: prefersReducedMotion ? 0 : 0.06 }}
            className="font-display text-2xl font-bold tracking-tight text-theme-text-primary sm:text-[26px]"
          >
            {heading}
          </motion.h1>

          <motion.p
            initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.3, delay: prefersReducedMotion ? 0 : 0.1 }}
            className="mt-2 max-w-[340px] text-xs leading-relaxed text-theme-text-secondary sm:text-[13px]"
          >
            {subtitle}
          </motion.p>
        </div>

        {/* Progress Bar */}
        <div className="mt-7">
          <div className="mb-2 flex items-center justify-between gap-3 text-xs">
            <span className="font-medium text-theme-text-secondary">
              {activeStage ? `Syncing ${activeStage.label}...` : 'Initializing workspace...'}
            </span>
            <span
              className="tabular-nums font-semibold tracking-wide text-theme-primary-text"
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
            className="relative h-2.5 w-full overflow-hidden rounded-full border border-theme-border bg-theme-surface-muted p-[1px]"
          >
            {hasNumericProgress ? (
              <>
                {clampedProgress === 0 && (
                  <div
                    aria-hidden="true"
                    className="admin-bar-indeterminate h-full w-1/4 rounded-full opacity-60 bg-theme-primary"
                  />
                )}
                {clampedProgress > 0 && (
                  <div
                    className="relative h-full overflow-hidden rounded-full transition-[width] duration-500 ease-out"
                    style={{
                      width: `${clampedProgress}%`,
                      background: 'linear-gradient(90deg, var(--theme-primary) 0%, var(--theme-secondary) 100%)',
                    }}
                  />
                )}
              </>
            ) : (
              <div
                aria-hidden="true"
                className="admin-bar-indeterminate h-full w-2/5 rounded-full"
                style={{
                  background: 'linear-gradient(90deg, var(--theme-primary) 0%, var(--theme-secondary) 100%)',
                }}
              />
            )}
          </div>
        </div>

        {/* Stages */}
        <div
          aria-label="Initialization stages"
          className="mt-7 rounded-2xl border border-theme-border bg-theme-background px-3 py-4 sm:px-5"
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
                  <div
                    aria-label={`${stage.label}: ${
                      isCompleted ? 'completed' : isCurrent ? 'in progress' : 'pending'
                    }`}
                    className={`flex flex-col items-center text-center transition-opacity duration-300 ${
                      isPending ? 'opacity-50' : 'opacity-100'
                    }`}
                  >
                    <div className="relative flex h-10 w-10 items-center justify-center sm:h-11 sm:w-11">
                      {isCurrent && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-0 rounded-full border-2 border-theme-primary-border border-t-theme-primary animate-spin"
                        />
                      )}

                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-full border transition-all duration-300 sm:h-10 sm:w-10 ${
                          isCompleted
                            ? 'border-theme-primary-border bg-theme-primary-subtle text-theme-primary-text'
                            : isCurrent
                            ? 'border-theme-primary bg-theme-primary text-theme-primary-foreground'
                            : 'border-theme-border bg-theme-surface text-theme-text-secondary'
                        }`}
                      >
                        <StageIcon size={16} strokeWidth={2} />
                      </div>

                      {isCompleted && (
                        <span
                          aria-hidden="true"
                          className="absolute -bottom-0.5 -right-0.5 flex h-4.5 w-4.5 items-center justify-center rounded-full border border-theme-surface bg-theme-primary text-theme-primary-foreground shadow-xs"
                        >
                          <Check size={10} strokeWidth={3} />
                        </span>
                      )}
                      {isCurrent && (
                        <span
                          aria-hidden="true"
                          className="absolute -bottom-0.5 -right-0.5 flex h-4.5 w-4.5 items-center justify-center rounded-full border border-theme-surface bg-theme-primary-subtle text-theme-primary-text shadow-xs"
                        >
                          <Loader2 size={10} strokeWidth={2.5} className="animate-spin" />
                        </span>
                      )}
                    </div>

                    <span
                      className={`mt-2 max-w-[64px] text-[11px] font-semibold leading-tight transition-colors duration-300 sm:max-w-none sm:text-xs ${
                        isCompleted
                          ? 'text-theme-primary-text'
                          : isCurrent
                          ? 'text-theme-text-primary'
                          : 'text-theme-text-secondary'
                      }`}
                    >
                      {stage.label}
                    </span>
                  </div>

                  {showConnectorAfter && (
                    <div className="mx-1.5 mt-5 flex-1 sm:mx-2.5" aria-hidden="true">
                      <div className="h-[2px] w-full overflow-hidden rounded-full bg-theme-border">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ease-out ${
                            isCompleted
                              ? 'w-full bg-theme-primary'
                              : isCurrent
                              ? 'w-1/2 bg-theme-secondary'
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
