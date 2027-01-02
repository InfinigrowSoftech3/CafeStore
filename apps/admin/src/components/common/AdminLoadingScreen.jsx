import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { AlertCircle, BarChart3, Check, LogOut, RefreshCw, Settings, Users } from 'lucide-react';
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

const DEFAULT_LOGO_SRC = '/logo.png';
const DEFAULT_BG_SRC = '/images/cafe-loading-bg.jpg';

const SHAPE_CLASSES = {
  circular: 'rounded-full',
  square: 'rounded-2xl',
  original: 'rounded-xl',
  horizontal: 'rounded-xl',
};

/**
 * Resolves the tenant's uploaded logo URL when available and distinct from the built-in template.
 * Always falls back cleanly to the premium transparent coffee logo (/logo.png).
 */
function resolveTenantCustomLogo(tenant, logoUrl) {
  const logoConfig = tenant?.branding?.logoConfig;
  if (logoConfig?.type === 'builtin') return '';

  const candidate = String(
    (logoConfig?.type === 'custom' ? logoConfig.imageUrl : '') ||
      logoUrl ||
      tenant?.branding?.logo ||
      tenant?.logoUrl ||
      ''
  ).trim();

  if (!candidate || candidate === DEFAULT_LOGO_SRC) return '';
  return candidate;
}

/**
 * Premium Café Admin full-screen loading experience.
 * Clean white glass card over a softly blurred, naturally lit café interior.
 */
export default function AdminLoadingScreen({
  progress = null,
  stages = null,
  tenant = null,
  logoUrl = '',
  heading = 'Loading Back Office...',
  subtitle = 'Synchronizing analytics, staff permissions, and store settings',
  error = '',
  onRetry = null,
  onSignOut = null,
}) {
  const prefersReducedMotion = useReducedMotion();
  const customLogoCandidate = resolveTenantCustomLogo(tenant, logoUrl);
  const [customLogoFailed, setCustomLogoFailed] = useState(false);

  useEffect(() => {
    setCustomLogoFailed(false);
  }, [customLogoCandidate]);

  const useCustomLogo = Boolean(customLogoCandidate) && !customLogoFailed;
  const activeLogoSrc = useCustomLogo ? customLogoCandidate : DEFAULT_LOGO_SRC;
  const tenantLogoConfig = tenant?.branding?.logoConfig || null;
  const useDynamicBuiltInLogo =
    !useCustomLogo &&
    Boolean(tenant?.id) &&
    tenantLogoConfig?.type === 'builtin' &&
    Boolean(tenantLogoConfig?.templateId);
  const logoSettings = tenant?.branding?.logoSettings || {};
  const logoShape = SHAPE_CLASSES[logoSettings.shape] || SHAPE_CLASSES.original;
  const zoom = Number(logoSettings.zoom || 1);
  const offsetX = Number(logoSettings.offsetX || 0);
  const offsetY = Number(logoSettings.offsetY || 0);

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

  const hasError = Boolean(error) || resolvedStages.some((s) => s.status === 'failed');
  const hasNumericProgress =
    typeof progress === 'number' && Number.isFinite(progress) && progress > 0;
  const clampedProgress = hasNumericProgress
    ? Math.max(0, Math.min(100, Math.round(progress)))
    : null;
  const allCompleted = resolvedStages.every((s) => s.status === 'completed');

  const statusLeftLabel = hasError ? 'Initialization paused' : 'Initializing workspace...';
  const statusRightLabel = hasError
    ? 'Action required'
    : allCompleted && clampedProgress === 100
    ? 'Ready'
    : 'Syncing...';

  return (
    <main
      role="status"
      aria-live={hasError ? 'assertive' : 'polite'}
      aria-busy={!hasError}
      aria-label={heading}
      className="admin-loading-screen relative flex min-h-[100dvh] w-full items-center justify-center overflow-x-hidden overflow-y-auto px-4 py-6 sm:px-6 sm:py-10"
    >
      {/* Full-screen realistic café interior background with soft DOF blur and bright white veil */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div
          className={`admin-loading-bg-image absolute -inset-4 bg-cover bg-center bg-no-repeat ${
            prefersReducedMotion ? '' : 'admin-loading-bg-drift'
          }`}
          style={{
            backgroundImage: `url('${DEFAULT_BG_SRC}')`,
          }}
        />
        <div className="admin-loading-bg-overlay absolute inset-0" />
      </div>

      {/* Centered white glass-style loading card */}
      <motion.section
        initial={prefersReducedMotion ? false : { opacity: 0, y: 18, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{
          duration: prefersReducedMotion ? 0 : 0.45,
          ease: [0.22, 1, 0.36, 1],
        }}
        className="admin-loading-card relative z-10 w-full max-w-[750px] rounded-[28px] px-5 py-8 text-center sm:px-10 sm:py-11 md:px-14 md:py-12"
      >
        {/* Single premium coffee logo (replaceable via tenant logo settings) */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.94, y: 6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{
            duration: prefersReducedMotion ? 0 : 0.45,
            delay: prefersReducedMotion ? 0 : 0.05,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="mx-auto mb-4 flex items-center justify-center sm:mb-5"
        >
          {useCustomLogo ? (
            <div
              className={`flex h-24 w-24 items-center justify-center overflow-hidden bg-transparent sm:h-28 sm:w-28 md:h-32 md:w-32 ${logoShape}`}
            >
              <img
                src={activeLogoSrc}
                alt={tenant?.name ? `${tenant.name} logo` : 'Café logo'}
                style={{
                  transform: `translate(${offsetX}%, ${offsetY}%) scale(${zoom})`,
                  transformOrigin: 'center center',
                }}
                onError={() => setCustomLogoFailed(true)}
                className="h-full w-full object-contain"
              />
            </div>
          ) : useDynamicBuiltInLogo ? (
            <div className="flex h-24 w-24 items-center justify-center bg-transparent sm:h-28 sm:w-28 md:h-32 md:w-32">
              <CafeLogo
                tenant={tenant}
                logoUrl={logoUrl}
                name={tenant?.name || 'Café'}
                size={112}
                roundedClass={logoShape}
              />
            </div>
          ) : (
            <img
              src={DEFAULT_LOGO_SRC}
              alt="Café logo"
              className="admin-loading-logo h-24 w-auto max-w-[140px] object-contain sm:h-28 sm:max-w-[164px] md:h-32 md:max-w-[180px]"
            />
          )}
        </motion.div>

        {/* Loading Heading */}
        <motion.h1
          initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: prefersReducedMotion ? 0 : 0.4,
            delay: prefersReducedMotion ? 0 : 0.1,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="admin-loading-heading font-display text-[28px] font-bold leading-[1.15] tracking-[-0.025em] sm:text-[38px] md:text-[46px]"
        >
          {heading}
        </motion.h1>

        {/* Loading Description */}
        <motion.p
          initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: prefersReducedMotion ? 0 : 0.4,
            delay: prefersReducedMotion ? 0 : 0.16,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="admin-loading-subtitle mx-auto mt-3 max-w-[600px] text-balance text-[14px] leading-[1.55] sm:mt-4 sm:text-[17px] md:text-[19px]"
        >
          {subtitle}
        </motion.p>

        {/* Progress Section */}
        <div className="mx-auto mt-8 w-full max-w-[600px] sm:mt-10">
          <div className="mb-2.5 flex items-center justify-between gap-3 text-[13px] sm:text-[15px]">
            <span
              className={`font-medium ${
                hasError ? 'admin-loading-error-text' : 'admin-loading-label-left'
              }`}
            >
              {statusLeftLabel}
            </span>
            <span
              className={`shrink-0 font-semibold tabular-nums ${
                hasError ? 'admin-loading-error-text' : 'admin-loading-label-right'
              }`}
            >
              {statusRightLabel}
            </span>
          </div>

          <div
            role="progressbar"
            aria-label="Back office initialization progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={hasNumericProgress ? clampedProgress : undefined}
            className="admin-loading-track relative h-3.5 w-full overflow-hidden rounded-full sm:h-4"
          >
            {hasNumericProgress ? (
              <div
                className={`relative flex h-full items-center justify-end overflow-hidden rounded-full transition-[width] duration-500 ease-out ${
                  hasError ? 'admin-loading-fill-error' : 'admin-loading-fill'
                }`}
                style={{ width: `${clampedProgress}%` }}
              >
                {clampedProgress >= 18 && (
                  <span className="pr-2 text-[10px] font-bold leading-none text-white tabular-nums sm:text-[11px]">
                    {clampedProgress}%
                  </span>
                )}
              </div>
            ) : hasError ? (
              <div className="admin-loading-fill-error h-full w-full rounded-full opacity-35" />
            ) : (
              <div
                aria-hidden="true"
                className="admin-loading-fill admin-bar-indeterminate h-full w-2/5 rounded-full"
              />
            )}
          </div>
        </div>

        {/* Loading Stages */}
        <div
          aria-label="Initialization stages"
          className="admin-loading-stages mx-auto mt-7 w-full max-w-[600px] rounded-[20px] px-3 py-5 sm:mt-8 sm:px-7 sm:py-6"
        >
          <div className="flex items-start justify-between">
            {resolvedStages.map((stage, index) => {
              const isCompleted = stage.status === 'completed';
              const isCurrent = stage.status === 'current';
              const isFailed = stage.status === 'failed';
              const isPending = !isCompleted && !isCurrent && !isFailed;
              const StageIcon = stage.Icon;
              const showConnectorAfter = index < resolvedStages.length - 1;

              const connectorStateClass = isCompleted
                ? 'w-full admin-loading-connector-done'
                : isFailed
                ? 'w-1/2 admin-loading-connector-failed'
                : isCurrent
                ? 'w-1/2 admin-loading-connector-active'
                : 'w-0';

              const statusWord = isCompleted
                ? 'completed'
                : isFailed
                ? 'failed'
                : isCurrent
                ? 'in progress'
                : 'pending';

              return (
                <div
                  key={stage.id}
                  className={`flex min-w-0 items-start ${showConnectorAfter ? 'flex-1' : 'shrink-0'}`}
                >
                  <div
                    aria-label={`${stage.label}: ${statusWord}`}
                    className="flex min-w-[66px] flex-col items-center text-center sm:min-w-[88px]"
                  >
                    <div
                      className={`relative flex h-11 w-11 items-center justify-center rounded-full border-2 transition-all duration-300 sm:h-[52px] sm:w-[52px] ${
                        isCompleted
                          ? 'admin-stage-circle-done'
                          : isFailed
                          ? 'admin-stage-circle-failed'
                          : isCurrent
                          ? `admin-stage-circle-active ${
                              prefersReducedMotion ? '' : 'admin-stage-glow'
                            }`
                          : 'admin-stage-circle-pending'
                      }`}
                    >
                      {isFailed ? (
                        <AlertCircle size={20} strokeWidth={2} />
                      ) : (
                        <StageIcon size={20} strokeWidth={1.9} />
                      )}

                      {isCompleted && (
                        <span
                          aria-hidden="true"
                          className="admin-stage-check-badge absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white text-white shadow-sm"
                        >
                          <Check size={11} strokeWidth={3} />
                        </span>
                      )}
                    </div>

                    <span
                      className={`mt-2.5 text-[11px] leading-tight transition-colors duration-300 sm:mt-3 sm:text-[14px] ${
                        isCompleted || isCurrent
                          ? 'font-semibold admin-stage-label-active'
                          : isFailed
                          ? 'font-semibold admin-loading-error-text'
                          : isPending
                          ? 'font-medium admin-stage-label-pending'
                          : 'font-medium admin-stage-label-pending'
                      }`}
                    >
                      {stage.label}
                    </span>
                  </div>

                  {showConnectorAfter && (
                    <div className="mx-1.5 mt-[21px] flex-1 sm:mx-3 sm:mt-[25px]" aria-hidden="true">
                      <div className="admin-loading-connector-track h-[2.5px] w-full overflow-hidden rounded-full">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ease-out ${connectorStateClass}`}
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Error / Timeout Recovery State */}
        {hasError && (
          <div className="mx-auto mt-6 flex w-full max-w-[600px] flex-col items-center gap-3 rounded-2xl border border-red-200/80 bg-red-50/85 px-4 py-4 text-center sm:px-5">
            <p className="text-xs font-medium leading-relaxed text-red-800 sm:text-sm">
              {error || 'We could not finish loading your workspace. Please try again.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {typeof onRetry === 'function' && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="admin-loading-retry-btn inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold text-white transition hover:brightness-105 focus-visible:outline-none sm:text-sm"
                >
                  <RefreshCw size={15} />
                  Retry
                </button>
              )}
              {typeof onSignOut === 'function' && (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none sm:text-sm"
                >
                  <LogOut size={14} />
                  Sign Out
                </button>
              )}
            </div>
          </div>
        )}
      </motion.section>
    </main>
  );
}
