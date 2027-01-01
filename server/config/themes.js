export const VALID_THEMES = ['emerald', 'ocean', 'purple', 'sunset', 'rose', 'stone'];
export const VALID_APPEARANCES = ['light', 'dark'];
export const VALID_LOGO_TYPES = ['custom', 'builtin'];
export const VALID_LOGO_SHAPES = ['original', 'square', 'circular', 'horizontal'];
export const VALID_LOGO_TEMPLATES = [
  'classic-coffee-cup',
  'modern-coffee-bean',
  'luxury-cafe-emblem',
  'modern-monogram',
  'botanical-cafe',
];
export const VALID_LOGO_TYPOGRAPHIES = ['display', 'serif', 'modern', 'mono'];

export const BACKEND_THEME_PALETTES = {
  emerald: {
    id: 'emerald',
    name: 'Emerald Green',
    primaryColor: '#075B43',
    primaryHover: '#064A37',
    secondaryColor: '#12A878',
    accentColor: '#D6AE63',
    backgroundColor: '#F5F8F5',
    textPrimary: '#17251F',
  },
  ocean: {
    id: 'ocean',
    name: 'Ocean Blue',
    primaryColor: '#1D4ED8',
    primaryHover: '#1E40AF',
    secondaryColor: '#3B82F6',
    accentColor: '#60A5FA',
    backgroundColor: '#F3F7FF',
    textPrimary: '#172554',
  },
  purple: {
    id: 'purple',
    name: 'Royal Purple',
    primaryColor: '#6D28D9',
    primaryHover: '#5B21B6',
    secondaryColor: '#A78BFA',
    accentColor: '#C4B5FD',
    backgroundColor: '#F7F5FF',
    textPrimary: '#2E1065',
  },
  sunset: {
    id: 'sunset',
    name: 'Sunset Orange',
    primaryColor: '#C45B20',
    primaryHover: '#9A3412',
    secondaryColor: '#F59E0B',
    accentColor: '#FDBA74',
    backgroundColor: '#FFF8F1',
    textPrimary: '#431407',
  },
  rose: {
    id: 'rose',
    name: 'Rose Pink',
    primaryColor: '#BE185D',
    primaryHover: '#9D174D',
    secondaryColor: '#EC4899',
    accentColor: '#F9A8D4',
    backgroundColor: '#FFF5F8',
    textPrimary: '#500724',
  },
  stone: {
    id: 'stone',
    name: 'Stone Grey',
    primaryColor: '#374151',
    primaryHover: '#1F2937',
    secondaryColor: '#6B7280',
    accentColor: '#9CA3AF',
    backgroundColor: '#F3F4F6',
    textPrimary: '#111827',
  },
};

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export const deriveCafeInitials = (name = '') => {
  const words = String(name || 'C').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'C';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
};

export const normalizeLogoConfig = (tenant = {}, themePalette = BACKEND_THEME_PALETTES.emerald, cafeDisplayName = 'Café') => {
  const rawConfig = tenant?.branding?.logoConfig || {};
  const legacyUrl = String(tenant?.branding?.logo || tenant?.settings?.logoUrl || '').trim();
  const explicitUrl = String(rawConfig.imageUrl || '').trim();
  const resolvedImageUrl = rawConfig.type === 'builtin'
    ? ''
    : (explicitUrl || (legacyUrl && legacyUrl !== '/logo.png' ? legacyUrl : ''));

  const type = VALID_LOGO_TYPES.includes(rawConfig.type)
    ? (rawConfig.type === 'custom' && resolvedImageUrl ? 'custom' : (rawConfig.type === 'builtin' ? 'builtin' : (resolvedImageUrl ? 'custom' : 'builtin')))
    : (resolvedImageUrl ? 'custom' : 'builtin');

  const templateId = VALID_LOGO_TEMPLATES.includes(rawConfig.templateId)
    ? rawConfig.templateId
    : 'classic-coffee-cup';

  const rawCustom = rawConfig.customization || {};
  const customColors = Boolean(rawCustom.customColors);
  const resolvedDisplayName = String(rawCustom.cafeName || cafeDisplayName || 'Café').trim().slice(0, 100);
  const resolvedInitials = String(rawCustom.initials || deriveCafeInitials(resolvedDisplayName))
    .trim()
    .toUpperCase()
    .slice(0, 4) || deriveCafeInitials(resolvedDisplayName);

  const inferredFormat = resolvedImageUrl
    ? (String(rawConfig.format || resolvedImageUrl.split('.').pop()?.split('?')[0] || '').toLowerCase().slice(0, 16))
    : '';

  const customization = {
    cafeName: resolvedDisplayName,
    initials: resolvedInitials,
    backgroundColor: customColors && HEX_COLOR_RE.test(rawCustom.backgroundColor || '')
      ? rawCustom.backgroundColor
      : themePalette.primaryColor,
    symbolColor: customColors && HEX_COLOR_RE.test(rawCustom.symbolColor || '')
      ? rawCustom.symbolColor
      : '#FFFFFF',
    textColor: customColors && HEX_COLOR_RE.test(rawCustom.textColor || '')
      ? rawCustom.textColor
      : '#FFFFFF',
    typography: VALID_LOGO_TYPOGRAPHIES.includes(rawCustom.typography) ? rawCustom.typography : 'display',
    customColors,
  };

  return {
    type,
    imageUrl: type === 'custom' ? resolvedImageUrl : '',
    format: type === 'custom' ? inferredFormat : '',
    templateId,
    customization,
  };
};

export const normalizeLogoSettings = (tenant = {}, themePalette = BACKEND_THEME_PALETTES.emerald) => {
  const raw = tenant?.branding?.logoSettings || {};
  const clampNum = (v, min, max, fallback) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  };

  return {
    shape: VALID_LOGO_SHAPES.includes(raw.shape) ? raw.shape : 'square',
    variant: VALID_APPEARANCES.includes(raw.variant) ? raw.variant : 'light',
    backgroundColor: HEX_COLOR_RE.test(raw.backgroundColor || '') ? raw.backgroundColor : '#FFFFFF',
    symbolColor: HEX_COLOR_RE.test(raw.symbolColor || '') ? raw.symbolColor : themePalette.primaryColor,
    textColor: HEX_COLOR_RE.test(raw.textColor || '') ? raw.textColor : themePalette.textPrimary,
    zoom: clampNum(raw.zoom, 0.5, 3, 1),
    offsetX: clampNum(raw.offsetX, -100, 100, 0),
    offsetY: clampNum(raw.offsetY, -100, 100, 0),
  };
};

export const normalizeCafeBranding = (tenant = {}) => {
  const rawTheme = tenant?.branding?.theme;
  const theme = VALID_THEMES.includes(rawTheme) ? rawTheme : 'emerald';
  const palette = BACKEND_THEME_PALETTES[theme];
  const appearance = VALID_APPEARANCES.includes(tenant?.branding?.appearance)
    ? tenant.branding.appearance
    : 'light';

  const cafeDisplayName =
    tenant?.branding?.cafeDisplayName ||
    tenant?.settings?.cafeName ||
    tenant?.name ||
    'Café';

  const logoConfig = normalizeLogoConfig(tenant, palette, cafeDisplayName);
  const logoSettings = normalizeLogoSettings(tenant, palette);

  const logo = logoConfig.type === 'custom'
    ? logoConfig.imageUrl
    : '';

  const tagline =
    tenant?.branding?.tagline !== undefined && tenant?.branding?.tagline !== ''
      ? tenant.branding.tagline
      : tenant?.settings?.tagline || '';

  const primaryColor =
    (tenant?.branding?.primaryColor && HEX_COLOR_RE.test(tenant.branding.primaryColor))
      ? tenant.branding.primaryColor
      : palette.primaryColor;

  const secondaryColor =
    (tenant?.settings?.secondaryColor && HEX_COLOR_RE.test(tenant.settings.secondaryColor))
      ? tenant.settings.secondaryColor
      : palette.secondaryColor;

  const backgroundColor =
    (tenant?.settings?.backgroundColor && HEX_COLOR_RE.test(tenant.settings.backgroundColor))
      ? tenant.settings.backgroundColor
      : palette.backgroundColor;

  return {
    theme,
    appearance,
    cafeDisplayName,
    logo,
    logoConfig,
    logoSettings,
    hasPreviousLogo: Boolean(tenant?.branding?.previousLogo),
    tagline,
    primaryColor,
    secondaryColor,
    backgroundColor,
    accentColor: tenant?.settings?.accentColor || palette.accentColor,
  };
};
