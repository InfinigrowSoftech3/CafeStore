export const VALID_THEMES = [
  'emerald',
  'ocean',
  'purple',
  'sunset',
  'rose',
  'stone',
  'green',
  'teal',
  'cyan',
  'amber',
  'red',
  'pink',
  'custom',
];

export const THEME_ALIASES = {
  blue: 'ocean',
  orange: 'sunset',
  grey: 'stone',
  gray: 'stone',
  violet: 'purple',
  indigo: 'ocean',
};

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

// Synchronized 1:1 with packages/shared/src/themes.js light presets
export const BACKEND_THEME_PALETTES = {
  emerald: {
    id: 'emerald',
    name: 'Emerald Green',
    primaryColor: '#075B43',
    primaryHover: '#064A37',
    secondaryColor: '#0D7A56',
    accentColor: '#D6AE63',
    backgroundColor: '#F5F8F5',
    textPrimary: '#17251F',
  },
  ocean: {
    id: 'ocean',
    name: 'Ocean Blue',
    primaryColor: '#1D4ED8',
    primaryHover: '#1E40AF',
    secondaryColor: '#2563EB',
    accentColor: '#60A5FA',
    backgroundColor: '#F3F7FF',
    textPrimary: '#172554',
  },
  purple: {
    id: 'purple',
    name: 'Royal Purple',
    primaryColor: '#6D28D9',
    primaryHover: '#5B21B6',
    secondaryColor: '#7C3AED',
    accentColor: '#C4B5FD',
    backgroundColor: '#F7F5FF',
    textPrimary: '#2E1065',
  },
  sunset: {
    id: 'sunset',
    name: 'Sunset Orange',
    primaryColor: '#C2410C',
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
    secondaryColor: '#DB2777',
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
  green: {
    id: 'green',
    name: 'Classic Green',
    primaryColor: '#15803D',
    primaryHover: '#166534',
    secondaryColor: '#166534',
    accentColor: '#86EFAC',
    backgroundColor: '#F3FAF5',
    textPrimary: '#14291C',
  },
  teal: {
    id: 'teal',
    name: 'Lagoon Teal',
    primaryColor: '#0F766E',
    primaryHover: '#115E59',
    secondaryColor: '#0E7490',
    accentColor: '#5EEAD4',
    backgroundColor: '#F0FDFA',
    textPrimary: '#132A28',
  },
  cyan: {
    id: 'cyan',
    name: 'Arctic Cyan',
    primaryColor: '#0E7490',
    primaryHover: '#155E75',
    secondaryColor: '#0369A1',
    accentColor: '#67E8F9',
    backgroundColor: '#F0FAFC',
    textPrimary: '#0E2A33',
  },
  amber: {
    id: 'amber',
    name: 'Warm Amber',
    primaryColor: '#B45309',
    primaryHover: '#92400E',
    secondaryColor: '#F59E0B',
    accentColor: '#FCD34D',
    backgroundColor: '#FFFBEB',
    textPrimary: '#3B2306',
  },
  red: {
    id: 'red',
    name: 'Crimson Red',
    primaryColor: '#B91C1C',
    primaryHover: '#991B1B',
    secondaryColor: '#DC2626',
    accentColor: '#FCA5A5',
    backgroundColor: '#FEF5F5',
    textPrimary: '#3B0F0F',
  },
  pink: {
    id: 'pink',
    name: 'Blush Pink',
    primaryColor: '#A21CAF',
    primaryHover: '#86198F',
    secondaryColor: '#C026D3',
    accentColor: '#F0ABFC',
    backgroundColor: '#FDF4FF',
    textPrimary: '#3D0742',
  },
};

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export const resolveThemeId = (rawTheme = 'emerald') => {
  const key = String(rawTheme || 'emerald').toLowerCase().trim();
  if (key === 'custom') return 'custom';
  if (BACKEND_THEME_PALETTES[key]) return key;
  if (THEME_ALIASES[key]) return THEME_ALIASES[key];
  return 'emerald';
};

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

  const rawLetterSpacing = Number(rawCustom.letterSpacing);
  const letterSpacing = Number.isFinite(rawLetterSpacing)
    ? Math.min(16, Math.max(-2, rawLetterSpacing))
    : 2;

  const customization = {
    cafeName: resolvedDisplayName,
    tagline: String(rawCustom.tagline ?? '').trim().slice(0, 80),
    initials: resolvedInitials,
    backgroundColor: customColors && HEX_COLOR_RE.test(rawCustom.backgroundColor || '')
      ? rawCustom.backgroundColor
      : (HEX_COLOR_RE.test(rawCustom.backgroundColor || '') ? rawCustom.backgroundColor : '#FFFFFF'),
    symbolColor: customColors && HEX_COLOR_RE.test(rawCustom.symbolColor || '')
      ? rawCustom.symbolColor
      : (HEX_COLOR_RE.test(rawCustom.symbolColor || '') ? rawCustom.symbolColor : '#C89B3C'),
    textColor: customColors && HEX_COLOR_RE.test(rawCustom.textColor || '')
      ? rawCustom.textColor
      : (HEX_COLOR_RE.test(rawCustom.textColor || '') ? rawCustom.textColor : themePalette.primaryColor),
    typography: VALID_LOGO_TYPOGRAPHIES.includes(rawCustom.typography) ? rawCustom.typography : 'serif',
    customColors,
    transparentBg: rawCustom.transparentBg !== undefined ? Boolean(rawCustom.transparentBg) : true,
    letterSpacing,
    showBorder: rawCustom.showBorder !== undefined ? Boolean(rawCustom.showBorder) : false,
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
  const resolvedTheme = resolveThemeId(rawTheme);
  const theme = resolvedTheme === 'custom' ? 'custom' : resolvedTheme;
  const palette = BACKEND_THEME_PALETTES[theme === 'custom' ? 'stone' : theme];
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

  // settings.primaryColor is the legacy persisted field and can be more
  // authoritative than the schema's default branding color on older tenants.
  const storedPrimary = tenant?.settings?.primaryColor || tenant?.branding?.primaryColor || '';
  const rawPrimary = HEX_COLOR_RE.test(storedPrimary) ? String(storedPrimary).trim() : '';
  const primaryColor = rawPrimary || palette.primaryColor;
  const useCustomPrimary =
    tenant?.branding?.useCustomPrimary === true ||
    theme === 'custom' ||
    Boolean(rawPrimary && tenant?.branding?.useCustomPrimary !== false && rawPrimary.toUpperCase() !== palette.primaryColor.toUpperCase());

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
    useCustomPrimary,
    secondaryColor,
    backgroundColor,
    accentColor: tenant?.settings?.accentColor || palette.accentColor,
    updatedAt: tenant?.updatedAt ? new Date(tenant.updatedAt).toISOString() : undefined,
  };
};
