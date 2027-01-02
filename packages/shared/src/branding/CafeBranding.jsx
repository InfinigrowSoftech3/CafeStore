import { useState, useEffect } from 'react';
import { BuiltInLogoSvg, LOGO_TYPOGRAPHY_OPTIONS, deriveCafeInitials } from './LogoTemplates.jsx';
import {
  generateThemeScaleFromHex,
  getThemeTokens,
  isValidHex,
  normalizeHex,
} from '../themes.js';

const SHAPE_ROUNDED = {
  original: 'rounded-xl',
  square: 'rounded-xl',
  circular: 'rounded-full',
  horizontal: 'rounded-xl',
};

export function CafeLogo({
  tenant = null,
  logoUrl = '',
  logoConfig = null,
  logoSettings = null,
  name = 'Café',
  size = 40,
  shape: shapeOverride = '',
  variant: variantOverride = '',
  className = '',
  roundedClass = '',
  showWordmark = false,
  wordmarkClassName = '',
}) {
  const [imgFailed, setImgFailed] = useState(false);

  const effectiveName =
    name && name !== 'Café'
      ? name
      : tenant?.branding?.cafeDisplayName || tenant?.name || tenant?.cafeName || 'Café';

  const effectiveConfig = logoConfig || tenant?.branding?.logoConfig || null;
  const effectiveSettings = logoSettings || tenant?.branding?.logoSettings || null;

  const rawResolvedUrl =
    effectiveConfig?.type === 'builtin'
      ? ''
      : (effectiveConfig?.imageUrl || logoUrl || tenant?.branding?.logo || tenant?.logoUrl || '');

  const versionStamp = tenant?.branding?.updatedAt || '';
  const resolvedUrl =
    rawResolvedUrl &&
    versionStamp &&
    rawResolvedUrl.startsWith('/uploads/') &&
    !rawResolvedUrl.includes('?')
      ? `${rawResolvedUrl}?v=${encodeURIComponent(String(versionStamp))}`
      : rawResolvedUrl;

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedUrl, effectiveConfig?.type, effectiveConfig?.templateId]);

  const themeId = tenant?.branding?.theme || tenant?.theme || 'emerald';
  const themeVariant = variantOverride || effectiveSettings?.variant || tenant?.branding?.appearance || tenant?.appearance || 'light';
  const basePalette = getThemeTokens(themeId, themeVariant).palette;
  const savedPrimary = tenant?.branding?.primaryColor;
  const usesCustomBrandPrimary =
    tenant?.branding?.useCustomPrimary === true || themeId === 'custom';
  const customScale = usesCustomBrandPrimary && isValidHex(savedPrimary)
    ? generateThemeScaleFromHex(normalizeHex(savedPrimary, basePalette.primary), themeVariant)
    : null;
  const palette = customScale
    ? { ...basePalette, primary: customScale.primary, primaryForeground: customScale.primaryForeground }
    : basePalette;

  const shape = shapeOverride || effectiveSettings?.shape || 'square';
  const hasCustomImage =
    Boolean(resolvedUrl) &&
    !imgFailed &&
    resolvedUrl !== '/logo.png' &&
    effectiveConfig?.type !== 'builtin';

  const badgeShapeClass = roundedClass || SHAPE_ROUNDED[shape] || 'rounded-xl';
  const zoom = Number(effectiveSettings?.zoom || 1);
  const offsetX = Number(effectiveSettings?.offsetX || 0);
  const offsetY = Number(effectiveSettings?.offsetY || 0);

  const customization = effectiveConfig?.customization || {};
  const customColorsEnabled = Boolean(customization.customColors);
  const transparentBg = customization.transparentBg !== undefined ? Boolean(customization.transparentBg) : true;
  const svgBg = customColorsEnabled && customization.backgroundColor
    ? customization.backgroundColor
    : '#FFFFFF';
  const svgSymbol = customColorsEnabled && customization.symbolColor
    ? customization.symbolColor
    : '#C89B3C';
  const svgText = customColorsEnabled && customization.textColor
    ? customization.textColor
    : palette.primary;
  const effectiveTagline = customization.tagline ?? tenant?.branding?.tagline ?? '';
  const effectiveSpacing = Number.isFinite(Number(customization.letterSpacing)) ? Number(customization.letterSpacing) : 2;
  const effectiveBorder = Boolean(customization.showBorder);

  const wordmarkTypo = LOGO_TYPOGRAPHY_OPTIONS.find((t) => t.id === customization.typography) || LOGO_TYPOGRAPHY_OPTIONS[0];

  const badgeStyle = shape === 'horizontal'
    ? { minWidth: size, height: size, width: Math.round(size * 1.65) }
    : shape === 'original'
    ? { minWidth: size, height: size, maxWidth: Math.round(size * 2.2) }
    : { width: size, height: size };

  const emblem = hasCustomImage ? (
    <div
      style={badgeStyle}
      data-logo-type="custom"
      data-logo-template=""
      className={`shrink-0 overflow-hidden flex items-center justify-center border border-white/15 bg-transparent shadow-xs ${badgeShapeClass} ${!showWordmark ? className : ''}`}
    >
      <img
        src={resolvedUrl}
        alt={`${effectiveName} logo`}
        style={{
          transform: `translate(${offsetX}%, ${offsetY}%) scale(${zoom})`,
          transformOrigin: 'center center',
        }}
        className="h-full w-full object-contain transition-transform duration-150"
        onError={() => setImgFailed(true)}
      />
    </div>
  ) : (
    <div
      style={{ width: size, height: size }}
      data-logo-type="builtin"
      data-logo-template={effectiveConfig?.templateId || 'classic-coffee-cup'}
      className={`shrink-0 overflow-hidden flex items-center justify-center bg-transparent ${badgeShapeClass} ${!showWordmark ? className : ''}`}
    >
      <BuiltInLogoSvg
        templateId={effectiveConfig?.templateId || 'classic-coffee-cup'}
        cafeName={customization.cafeName || effectiveName}
        tagline={effectiveTagline}
        initials={customization.initials || deriveCafeInitials(effectiveName)}
        backgroundColor={svgBg}
        symbolColor={svgSymbol}
        textColor={svgText}
        typography={customization.typography || 'serif'}
        shape={shape}
        transparentBg={transparentBg}
        showBorder={effectiveBorder}
        letterSpacing={effectiveSpacing}
        zoom={zoom}
        variant="mark"
      />
    </div>
  );

  if (!showWordmark) {
    return emblem;
  }

  return (
    <div className={`inline-flex items-center gap-2.5 min-w-0 ${className}`}>
      {emblem}
      {showWordmark && (
        <span
          style={{ fontFamily: wordmarkTypo.fontFamily }}
          className={`truncate font-bold tracking-tight ${wordmarkClassName}`}
        >
          {customization.cafeName || effectiveName}
        </span>
      )}
    </div>
  );
}

export function CafeName({
  name = 'Café',
  tagline = '',
  subtitle = '',
  className = '',
  nameClassName = '',
  subtitleClassName = '',
}) {
  return (
    <div className={`min-w-0 ${className}`}>
      <div className={`truncate font-display font-extrabold tracking-tight ${nameClassName}`}>
        {name || 'Café'}
      </div>
      {(subtitle || tagline) && (
        <div className={`truncate text-[11px] font-medium ${subtitleClassName}`}>
          {subtitle || tagline}
        </div>
      )}
    </div>
  );
}

export function CafeBranding({
  tenant,
  branchName = '',
  branchCode = '',
  roleLabel = '',
  size = 40,
  className = '',
  nameClassName = 'text-sm text-white',
  metaClassName = 'text-white/75',
}) {
  const displayName = tenant?.branding?.cafeDisplayName || tenant?.name || tenant?.cafeName || 'Café';
  const logoUrl = tenant?.branding?.logo || tenant?.logoUrl || '';
  const tagline = tenant?.branding?.tagline || tenant?.tagline || '';

  return (
    <div className={`flex items-center gap-3 min-w-0 ${className}`}>
      <CafeLogo
        tenant={tenant}
        logoUrl={logoUrl}
        logoConfig={tenant?.branding?.logoConfig}
        logoSettings={tenant?.branding?.logoSettings}
        name={displayName}
        size={size}
      />
      <div className="min-w-0 flex-1">
        <div className={`truncate font-display font-extrabold tracking-tight ${nameClassName}`}>
          {displayName}
        </div>
        {(branchName || roleLabel || tagline) && (
          <div className={`truncate text-[11px] font-medium ${metaClassName}`}>
            {branchName ? `${branchName}${branchCode ? ` (${branchCode})` : ''}` : tagline}
            {branchName && roleLabel ? ` · ${roleLabel}` : roleLabel && !branchName ? roleLabel : ''}
          </div>
        )}
      </div>
    </div>
  );
}

export function BranchSelector({
  branches = [],
  value = '',
  onChange,
  includeAllOption = false,
  allLabel = 'All Branches',
  className = '',
  disabled = false,
}) {
  if (!Array.isArray(branches) || branches.length === 0) return null;

  return (
    <select
      value={value || ''}
      disabled={disabled}
      onChange={(e) => onChange?.(e.target.value)}
      aria-label="Select café branch"
      className={`h-9 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none ${className}`}
    >
      {includeAllOption && <option value="">{allLabel}</option>}
      {branches.map((branch) => (
        <option key={branch._id || branch.id} value={branch._id || branch.id}>
          {branch.name} {branch.isMain ? '(Main)' : ''}
        </option>
      ))}
    </select>
  );
}
