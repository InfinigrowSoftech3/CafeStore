import {
  ensureContrastColor,
  generateThemeScaleFromHex,
  getAccessibleForeground,
  hexToRgbChannels,
  mixHex,
  normalizeHex,
  rgba,
} from './themeColorUtils.js';

export const THEME_IDS = [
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
];

export const CUSTOM_THEME_ID = 'custom';

export const THEME_ALIASES = {
  blue: 'ocean',
  orange: 'sunset',
  grey: 'stone',
  gray: 'stone',
  violet: 'purple',
  indigo: 'ocean',
};

export const CAFE_THEMES = {
  emerald: {
    id: 'emerald',
    name: 'Emerald Green',
    description: 'Deep luxury botanical emerald paired with crisp mint and champagne gold.',
    light: {
      primary: '#075B43',
      primaryHover: '#064A37',
      primaryForeground: '#FFFFFF',
      secondary: '#0D7A56',
      secondaryForeground: '#FFFFFF',
      accent: '#D6AE63',
      accentForeground: '#17251F',
      background: '#F5F8F5',
      surface: '#FFFFFF',
      surfaceElevated: '#EEF4F0',
      textPrimary: '#17251F',
      textSecondary: '#4B5E55',
      border: '#D7E3DC',
      sidebarBg: '#043D2D',
      sidebarSecondaryBg: '#075B43',
      sidebarActiveBg: '#F5E6BD',
      sidebarActiveText: '#033D2E',
      sidebarText: '#F5FFF9',
      sidebarTextMuted: '#A7C9BA',
      sidebarHoverBg: '#096B4F',
      sidebarBorder: '#0E5B45',
      softBg: '#DCFCE7',
      softText: '#065F46',
      ring: 'rgba(7, 91, 67, 0.24)',
    },
    dark: {
      primary: '#12A878',
      primaryHover: '#0E8F66',
      primaryForeground: '#04231A',
      secondary: '#34D399',
      secondaryForeground: '#06281E',
      accent: '#D6AE63',
      accentForeground: '#17251F',
      background: '#091512',
      surface: '#10211C',
      surfaceElevated: '#162C25',
      textPrimary: '#F0FDF7',
      textSecondary: '#9BC0B1',
      border: '#1E3A31',
      sidebarBg: '#041E17',
      sidebarSecondaryBg: '#072D23',
      sidebarActiveBg: '#F5E6BD',
      sidebarActiveText: '#033D2E',
      sidebarText: '#ECFDF5',
      sidebarTextMuted: '#86B3A2',
      sidebarHoverBg: '#0C3B2E',
      sidebarBorder: '#154234',
      softBg: 'rgba(18, 168, 120, 0.16)',
      softText: '#6EE7B7',
      ring: 'rgba(18, 168, 120, 0.35)',
    },
  },
  ocean: {
    id: 'ocean',
    name: 'Ocean Blue',
    description: 'Confident sapphire cobalt with sky-blue highlights and cool slate clarity.',
    light: {
      primary: '#1D4ED8',
      primaryHover: '#1E40AF',
      primaryForeground: '#FFFFFF',
      secondary: '#2563EB',
      secondaryForeground: '#FFFFFF',
      accent: '#60A5FA',
      accentForeground: '#0F172A',
      background: '#F3F7FF',
      surface: '#FFFFFF',
      surfaceElevated: '#EBF2FE',
      textPrimary: '#172554',
      textSecondary: '#475569',
      border: '#CBDDFB',
      sidebarBg: '#1E3A8A',
      sidebarSecondaryBg: '#1D4ED8',
      sidebarActiveBg: '#3B82F6',
      sidebarActiveText: '#FFFFFF',
      sidebarText: '#F0F6FF',
      sidebarTextMuted: '#BFDBFE',
      sidebarHoverBg: '#2563EB',
      sidebarBorder: '#1E40AF',
      softBg: '#DBEAFE',
      softText: '#1E40AF',
      ring: 'rgba(29, 78, 216, 0.24)',
    },
    dark: {
      primary: '#3B82F6',
      primaryHover: '#2563EB',
      primaryForeground: '#0B1220',
      secondary: '#60A5FA',
      secondaryForeground: '#0F172A',
      accent: '#93C5FD',
      accentForeground: '#0F172A',
      background: '#0B1220',
      surface: '#111B2E',
      surfaceElevated: '#17253D',
      textPrimary: '#EFF6FF',
      textSecondary: '#9FB1C8',
      border: '#1E304F',
      sidebarBg: '#091536',
      sidebarSecondaryBg: '#112252',
      sidebarActiveBg: '#3B82F6',
      sidebarActiveText: '#0B1220',
      sidebarText: '#EFF6FF',
      sidebarTextMuted: '#93C5FD',
      sidebarHoverBg: '#172E6E',
      sidebarBorder: '#1E3A8A',
      softBg: 'rgba(59, 130, 246, 0.16)',
      softText: '#93C5FD',
      ring: 'rgba(59, 130, 246, 0.35)',
    },
  },
  purple: {
    id: 'purple',
    name: 'Royal Purple',
    description: 'Editorial violet and soft lavender accents crafted for boutique spaces.',
    light: {
      primary: '#6D28D9',
      primaryHover: '#5B21B6',
      primaryForeground: '#FFFFFF',
      secondary: '#7C3AED',
      secondaryForeground: '#FFFFFF',
      accent: '#C4B5FD',
      accentForeground: '#2E1065',
      background: '#F7F5FF',
      surface: '#FFFFFF',
      surfaceElevated: '#EFEBFB',
      textPrimary: '#2E1065',
      textSecondary: '#5B4C73',
      border: '#DDD0FB',
      sidebarBg: '#4C1D95',
      sidebarSecondaryBg: '#6D28D9',
      sidebarActiveBg: '#8B5CF6',
      sidebarActiveText: '#FFFFFF',
      sidebarText: '#FAF5FF',
      sidebarTextMuted: '#DDD6FE',
      sidebarHoverBg: '#7C3AED',
      sidebarBorder: '#5B21B6',
      softBg: '#EDE9FE',
      softText: '#5B21B6',
      ring: 'rgba(109, 40, 217, 0.24)',
    },
    dark: {
      primary: '#A78BFA',
      primaryHover: '#8B5CF6',
      primaryForeground: '#1E103B',
      secondary: '#C4B5FD',
      secondaryForeground: '#1E103B',
      accent: '#DDD6FE',
      accentForeground: '#1E103B',
      background: '#110D1D',
      surface: '#1A142D',
      surfaceElevated: '#241C3D',
      textPrimary: '#F5F3FF',
      textSecondary: '#B6A8CE',
      border: '#31254D',
      sidebarBg: '#190E33',
      sidebarSecondaryBg: '#27174F',
      sidebarActiveBg: '#8B5CF6',
      sidebarActiveText: '#FFFFFF',
      sidebarText: '#F5F3FF',
      sidebarTextMuted: '#C4B5FD',
      sidebarHoverBg: '#37216D',
      sidebarBorder: '#4C1D95',
      softBg: 'rgba(167, 139, 250, 0.16)',
      softText: '#DDD6FE',
      ring: 'rgba(167, 139, 250, 0.35)',
    },
  },
  sunset: {
    id: 'sunset',
    name: 'Sunset Orange',
    description: 'Warm artisan terracotta paired with amber roast and toasted cream.',
    light: {
      primary: '#C2410C',
      primaryHover: '#9A3412',
      primaryForeground: '#FFFFFF',
      secondary: '#F59E0B',
      secondaryForeground: '#2A1203',
      accent: '#FDBA74',
      accentForeground: '#431407',
      background: '#FFF8F1',
      surface: '#FFFFFF',
      surfaceElevated: '#FDF0E3',
      textPrimary: '#431407',
      textSecondary: '#6F5549',
      border: '#F7D2A8',
      sidebarBg: '#7C2D12',
      sidebarSecondaryBg: '#9A3412',
      sidebarActiveBg: '#FDBA74',
      sidebarActiveText: '#431407',
      sidebarText: '#FFF7ED',
      sidebarTextMuted: '#FED7AA',
      sidebarHoverBg: '#B44314',
      sidebarBorder: '#9A3412',
      softBg: '#FFEDD5',
      softText: '#9A3412',
      ring: 'rgba(194, 65, 12, 0.24)',
    },
    dark: {
      primary: '#FB923C',
      primaryHover: '#F97316',
      primaryForeground: '#2A1006',
      secondary: '#FBBF24',
      secondaryForeground: '#2A1006',
      accent: '#FDBA74',
      accentForeground: '#2A1006',
      background: '#170E09',
      surface: '#23160E',
      surfaceElevated: '#2E1E14',
      textPrimary: '#FFF7ED',
      textSecondary: '#CCB0A0',
      border: '#432A1B',
      sidebarBg: '#260E05',
      sidebarSecondaryBg: '#3B180A',
      sidebarActiveBg: '#FB923C',
      sidebarActiveText: '#2A1006',
      sidebarText: '#FFF7ED',
      sidebarTextMuted: '#FDBA74',
      sidebarHoverBg: '#52220F',
      sidebarBorder: '#7C2D12',
      softBg: 'rgba(251, 146, 60, 0.16)',
      softText: '#FDBA74',
      ring: 'rgba(251, 146, 60, 0.35)',
    },
  },
  rose: {
    id: 'rose',
    name: 'Rose Pink',
    description: 'Patisserie rose magenta with blush surfaces and refined berry contrast.',
    light: {
      primary: '#BE185D',
      primaryHover: '#9D174D',
      primaryForeground: '#FFFFFF',
      secondary: '#DB2777',
      secondaryForeground: '#FFFFFF',
      accent: '#F9A8D4',
      accentForeground: '#500724',
      background: '#FFF5F8',
      surface: '#FFFFFF',
      surfaceElevated: '#FDECF2',
      textPrimary: '#500724',
      textSecondary: '#734B5E',
      border: '#F7CBE1',
      sidebarBg: '#831843',
      sidebarSecondaryBg: '#9D174D',
      sidebarActiveBg: '#FBCFE8',
      sidebarActiveText: '#500724',
      sidebarText: '#FDF2F8',
      sidebarTextMuted: '#FBCFE8',
      sidebarHoverBg: '#BE185D',
      sidebarBorder: '#9D174D',
      softBg: '#FCE7F3',
      softText: '#9D174D',
      ring: 'rgba(190, 24, 93, 0.24)',
    },
    dark: {
      primary: '#F472B6',
      primaryHover: '#EC4899',
      primaryForeground: '#330618',
      secondary: '#F9A8D4',
      secondaryForeground: '#330618',
      accent: '#FBCFE8',
      accentForeground: '#330618',
      background: '#170A12',
      surface: '#24101C',
      surfaceElevated: '#311626',
      textPrimary: '#FDF2F8',
      textSecondary: '#CFA4B9',
      border: '#4A1E37',
      sidebarBg: '#2B0719',
      sidebarSecondaryBg: '#420B26',
      sidebarActiveBg: '#F472B6',
      sidebarActiveText: '#330618',
      sidebarText: '#FDF2F8',
      sidebarTextMuted: '#F9A8D4',
      sidebarHoverBg: '#5C1136',
      sidebarBorder: '#831843',
      softBg: 'rgba(244, 114, 182, 0.16)',
      softText: '#FBCFE8',
      ring: 'rgba(244, 114, 182, 0.35)',
    },
  },
  stone: {
    id: 'stone',
    name: 'Stone Grey',
    description: 'Modern neutral grey with clean contrast and a professional look.',
    light: {
      primary: '#374151',
      primaryHover: '#1F2937',
      primaryForeground: '#FFFFFF',
      secondary: '#6B7280',
      secondaryForeground: '#FFFFFF',
      accent: '#9CA3AF',
      accentForeground: '#111827',
      background: '#F3F4F6',
      surface: '#FFFFFF',
      surfaceElevated: '#E5E7EB',
      textPrimary: '#111827',
      textSecondary: '#4B5563',
      border: '#D1D5DB',
      sidebarBg: '#1F2937',
      sidebarSecondaryBg: '#374151',
      sidebarActiveBg: '#F3F4F6',
      sidebarActiveText: '#111827',
      sidebarText: '#F9FAFB',
      sidebarTextMuted: '#9CA3AF',
      sidebarHoverBg: '#374151',
      sidebarBorder: '#374151',
      softBg: '#E5E7EB',
      softText: '#1F2937',
      ring: 'rgba(55, 65, 81, 0.24)',
    },
    dark: {
      primary: '#9CA3AF',
      primaryHover: '#D1D5DB',
      primaryForeground: '#111827',
      secondary: '#D1D5DB',
      secondaryForeground: '#111827',
      accent: '#E5E7EB',
      accentForeground: '#111827',
      background: '#111827',
      surface: '#1F2937',
      surfaceElevated: '#2B3646',
      textPrimary: '#F9FAFB',
      textSecondary: '#B3BDCB',
      border: '#374151',
      sidebarBg: '#0B111A',
      sidebarSecondaryBg: '#1F2937',
      sidebarActiveBg: '#E5E7EB',
      sidebarActiveText: '#111827',
      sidebarText: '#F9FAFB',
      sidebarTextMuted: '#9CA3AF',
      sidebarHoverBg: '#374151',
      sidebarBorder: '#374151',
      softBg: 'rgba(156, 163, 175, 0.16)',
      softText: '#F3F4F6',
      ring: 'rgba(156, 163, 175, 0.35)',
    },
  },
  green: {
    id: 'green',
    name: 'Classic Green',
    description: 'Fresh organic leaf green balanced with crisp neutral surfaces.',
    light: {
      primary: '#15803D',
      primaryHover: '#166534',
      primaryForeground: '#FFFFFF',
      secondary: '#166534',
      secondaryForeground: '#FFFFFF',
      accent: '#86EFAC',
      accentForeground: '#052E16',
      background: '#F3FAF5',
      surface: '#FFFFFF',
      surfaceElevated: '#E8F5EC',
      textPrimary: '#14291C',
      textSecondary: '#475C50',
      border: '#CFE4D6',
      sidebarBg: '#14532D',
      sidebarSecondaryBg: '#166534',
      sidebarActiveBg: '#DCFCE7',
      sidebarActiveText: '#14532D',
      sidebarText: '#F0FDF4',
      sidebarTextMuted: '#A7F3D0',
      sidebarHoverBg: '#15803D',
      sidebarBorder: '#166534',
      softBg: '#DCFCE7',
      softText: '#166534',
      ring: 'rgba(21, 128, 61, 0.24)',
    },
    dark: {
      primary: '#4ADE80',
      primaryHover: '#22C55E',
      primaryForeground: '#052E16',
      secondary: '#86EFAC',
      secondaryForeground: '#052E16',
      accent: '#BBF7D0',
      accentForeground: '#052E16',
      background: '#0B160F',
      surface: '#122218',
      surfaceElevated: '#1A3022',
      textPrimary: '#F0FDF4',
      textSecondary: '#A4C7B0',
      border: '#223E2D',
      sidebarBg: '#07140C',
      sidebarSecondaryBg: '#0F2617',
      sidebarActiveBg: '#4ADE80',
      sidebarActiveText: '#052E16',
      sidebarText: '#F0FDF4',
      sidebarTextMuted: '#86EFAC',
      sidebarHoverBg: '#163823',
      sidebarBorder: '#1D442B',
      softBg: 'rgba(74, 222, 128, 0.16)',
      softText: '#86EFAC',
      ring: 'rgba(74, 222, 128, 0.35)',
    },
  },
  teal: {
    id: 'teal',
    name: 'Lagoon Teal',
    description: 'Calm coastal teal with refined seafoam highlights and airy contrast.',
    light: {
      primary: '#0F766E',
      primaryHover: '#115E59',
      primaryForeground: '#FFFFFF',
      secondary: '#0E7490',
      secondaryForeground: '#FFFFFF',
      accent: '#5EEAD4',
      accentForeground: '#042F2E',
      background: '#F0FDFA',
      surface: '#FFFFFF',
      surfaceElevated: '#E2F7F3',
      textPrimary: '#132A28',
      textSecondary: '#445C59',
      border: '#CBE6E1',
      sidebarBg: '#134E4A',
      sidebarSecondaryBg: '#0F766E',
      sidebarActiveBg: '#CCFBF1',
      sidebarActiveText: '#134E4A',
      sidebarText: '#F0FDFA',
      sidebarTextMuted: '#99F6E4',
      sidebarHoverBg: '#0F766E',
      sidebarBorder: '#115E59',
      softBg: '#CCFBF1',
      softText: '#115E59',
      ring: 'rgba(15, 118, 110, 0.24)',
    },
    dark: {
      primary: '#2DD4BF',
      primaryHover: '#14B8A6',
      primaryForeground: '#042F2E',
      secondary: '#5EEAD4',
      secondaryForeground: '#042F2E',
      accent: '#99F6E4',
      accentForeground: '#042F2E',
      background: '#081514',
      surface: '#0F2220',
      surfaceElevated: '#16302D',
      textPrimary: '#F0FDFA',
      textSecondary: '#98C4BF',
      border: '#1F3E3B',
      sidebarBg: '#051413',
      sidebarSecondaryBg: '#0C2422',
      sidebarActiveBg: '#2DD4BF',
      sidebarActiveText: '#042F2E',
      sidebarText: '#F0FDFA',
      sidebarTextMuted: '#5EEAD4',
      sidebarHoverBg: '#133532',
      sidebarBorder: '#1D4642',
      softBg: 'rgba(45, 212, 191, 0.16)',
      softText: '#99F6E4',
      ring: 'rgba(45, 212, 191, 0.35)',
    },
  },
  cyan: {
    id: 'cyan',
    name: 'Arctic Cyan',
    description: 'Crisp glacier cyan with ice-tinted surfaces for bright modern cafés.',
    light: {
      primary: '#0E7490',
      primaryHover: '#155E75',
      primaryForeground: '#FFFFFF',
      secondary: '#0369A1',
      secondaryForeground: '#FFFFFF',
      accent: '#67E8F9',
      accentForeground: '#083344',
      background: '#F0FAFC',
      surface: '#FFFFFF',
      surfaceElevated: '#E1F4F8',
      textPrimary: '#0E2A33',
      textSecondary: '#415B63',
      border: '#C6E4EC',
      sidebarBg: '#164E63',
      sidebarSecondaryBg: '#0E7490',
      sidebarActiveBg: '#CFFAFE',
      sidebarActiveText: '#164E63',
      sidebarText: '#ECFEFF',
      sidebarTextMuted: '#A5F3FC',
      sidebarHoverBg: '#0E7490',
      sidebarBorder: '#155E75',
      softBg: '#CFFAFE',
      softText: '#155E75',
      ring: 'rgba(14, 116, 144, 0.24)',
    },
    dark: {
      primary: '#22D3EE',
      primaryHover: '#06B6D4',
      primaryForeground: '#083344',
      secondary: '#67E8F9',
      secondaryForeground: '#083344',
      accent: '#A5F3FC',
      accentForeground: '#083344',
      background: '#081317',
      surface: '#0F2026',
      surfaceElevated: '#162D35',
      textPrimary: '#ECFEFF',
      textSecondary: '#98BFC9',
      border: '#1F3B45',
      sidebarBg: '#051216',
      sidebarSecondaryBg: '#0B2128',
      sidebarActiveBg: '#22D3EE',
      sidebarActiveText: '#083344',
      sidebarText: '#ECFEFF',
      sidebarTextMuted: '#67E8F9',
      sidebarHoverBg: '#12313B',
      sidebarBorder: '#1A424E',
      softBg: 'rgba(34, 211, 238, 0.16)',
      softText: '#A5F3FC',
      ring: 'rgba(34, 211, 238, 0.35)',
    },
  },
  amber: {
    id: 'amber',
    name: 'Warm Amber',
    description: 'Golden espresso amber with honey warmth and roasted coffee readability.',
    light: {
      primary: '#B45309',
      primaryHover: '#92400E',
      primaryForeground: '#FFFFFF',
      secondary: '#F59E0B',
      secondaryForeground: '#241403',
      accent: '#FCD34D',
      accentForeground: '#291704',
      background: '#FFFBEB',
      surface: '#FFFFFF',
      surfaceElevated: '#FEF3C7',
      textPrimary: '#3B2306',
      textSecondary: '#6A5337',
      border: '#F4DF9B',
      sidebarBg: '#78350F',
      sidebarSecondaryBg: '#92400E',
      sidebarActiveBg: '#FEF3C7',
      sidebarActiveText: '#78350F',
      sidebarText: '#FFFBEB',
      sidebarTextMuted: '#FDE68A',
      sidebarHoverBg: '#92400E',
      sidebarBorder: '#92400E',
      softBg: '#FEF3C7',
      softText: '#92400E',
      ring: 'rgba(180, 83, 9, 0.24)',
    },
    dark: {
      primary: '#FBBF24',
      primaryHover: '#F59E0B',
      primaryForeground: '#241403',
      secondary: '#FCD34D',
      secondaryForeground: '#241403',
      accent: '#FDE68A',
      accentForeground: '#241403',
      background: '#161006',
      surface: '#22180A',
      surfaceElevated: '#2E220F',
      textPrimary: '#FFFBEB',
      textSecondary: '#C9B591',
      border: '#423117',
      sidebarBg: '#1C1104',
      sidebarSecondaryBg: '#2D1B07',
      sidebarActiveBg: '#FBBF24',
      sidebarActiveText: '#241403',
      sidebarText: '#FFFBEB',
      sidebarTextMuted: '#FCD34D',
      sidebarHoverBg: '#3B240A',
      sidebarBorder: '#52340F',
      softBg: 'rgba(251, 191, 36, 0.16)',
      softText: '#FDE68A',
      ring: 'rgba(251, 191, 36, 0.35)',
    },
  },
  red: {
    id: 'red',
    name: 'Crimson Red',
    description: 'Bold bistro crimson paired with crisp ivory surfaces and charcoal ink.',
    light: {
      primary: '#B91C1C',
      primaryHover: '#991B1B',
      primaryForeground: '#FFFFFF',
      secondary: '#DC2626',
      secondaryForeground: '#FFFFFF',
      accent: '#FCA5A5',
      accentForeground: '#450A0A',
      background: '#FEF5F5',
      surface: '#FFFFFF',
      surfaceElevated: '#FCE8E8',
      textPrimary: '#3B0F0F',
      textSecondary: '#6B4848',
      border: '#F2CACA',
      sidebarBg: '#7F1D1D',
      sidebarSecondaryBg: '#991B1B',
      sidebarActiveBg: '#FEE2E2',
      sidebarActiveText: '#7F1D1D',
      sidebarText: '#FEF2F2',
      sidebarTextMuted: '#FECACA',
      sidebarHoverBg: '#991B1B',
      sidebarBorder: '#991B1B',
      softBg: '#FEE2E2',
      softText: '#991B1B',
      ring: 'rgba(185, 28, 28, 0.24)',
    },
    dark: {
      primary: '#F87171',
      primaryHover: '#EF4444',
      primaryForeground: '#310909',
      secondary: '#FCA5A5',
      secondaryForeground: '#310909',
      accent: '#FECACA',
      accentForeground: '#310909',
      background: '#170A0A',
      surface: '#241010',
      surfaceElevated: '#311616',
      textPrimary: '#FEF2F2',
      textSecondary: '#CCA3A3',
      border: '#492020',
      sidebarBg: '#240909',
      sidebarSecondaryBg: '#380E0E',
      sidebarActiveBg: '#F87171',
      sidebarActiveText: '#310909',
      sidebarText: '#FEF2F2',
      sidebarTextMuted: '#FCA5A5',
      sidebarHoverBg: '#471313',
      sidebarBorder: '#5C1818',
      softBg: 'rgba(248, 113, 113, 0.16)',
      softText: '#FECACA',
      ring: 'rgba(248, 113, 113, 0.35)',
    },
  },
  pink: {
    id: 'pink',
    name: 'Blush Pink',
    description: 'Vibrant bakery magenta-pink with soft petal tints and clean clarity.',
    light: {
      primary: '#A21CAF',
      primaryHover: '#86198F',
      primaryForeground: '#FFFFFF',
      secondary: '#C026D3',
      secondaryForeground: '#FFFFFF',
      accent: '#F0ABFC',
      accentForeground: '#4A044E',
      background: '#FDF4FF',
      surface: '#FFFFFF',
      surfaceElevated: '#F9E6FE',
      textPrimary: '#3D0742',
      textSecondary: '#6B476F',
      border: '#ECCCF5',
      sidebarBg: '#701A75',
      sidebarSecondaryBg: '#86198F',
      sidebarActiveBg: '#FAE8FF',
      sidebarActiveText: '#701A75',
      sidebarText: '#FDF4FF',
      sidebarTextMuted: '#F5D0FE',
      sidebarHoverBg: '#86198F',
      sidebarBorder: '#86198F',
      softBg: '#FAE8FF',
      softText: '#86198F',
      ring: 'rgba(162, 28, 175, 0.24)',
    },
    dark: {
      primary: '#E879F9',
      primaryHover: '#D946EF',
      primaryForeground: '#2E0333',
      secondary: '#F0ABFC',
      secondaryForeground: '#2E0333',
      accent: '#F5D0FE',
      accentForeground: '#2E0333',
      background: '#160919',
      surface: '#220F26',
      surfaceElevated: '#2F1534',
      textPrimary: '#FDF4FF',
      textSecondary: '#C8A1CE',
      border: '#46204C',
      sidebarBg: '#220726',
      sidebarSecondaryBg: '#360C3D',
      sidebarActiveBg: '#E879F9',
      sidebarActiveText: '#2E0333',
      sidebarText: '#FDF4FF',
      sidebarTextMuted: '#F0ABFC',
      sidebarHoverBg: '#46104E',
      sidebarBorder: '#5C1666',
      softBg: 'rgba(232, 121, 249, 0.16)',
      softText: '#F5D0FE',
      ring: 'rgba(232, 121, 249, 0.35)',
    },
  },
};

export const CAFE_THEME_LIST = THEME_IDS.map((id) => CAFE_THEMES[id]);

export const resolveThemeId = (themeId = 'emerald') => {
  const key = String(themeId || 'emerald').toLowerCase().trim();
  if (key === CUSTOM_THEME_ID) return CUSTOM_THEME_ID;
  if (CAFE_THEMES[key]) return key;
  if (THEME_ALIASES[key]) return THEME_ALIASES[key];
  return 'emerald';
};

export const getThemeTokens = (themeId = 'emerald', appearance = 'light') => {
  const resolved = resolveThemeId(themeId);
  const safeId = resolved === CUSTOM_THEME_ID ? 'stone' : resolved;
  const safeMode = appearance === 'dark' ? 'dark' : 'light';
  const theme = CAFE_THEMES[safeId];
  return {
    ...theme,
    id: resolved === CUSTOM_THEME_ID ? CUSTOM_THEME_ID : theme.id,
    name: resolved === CUSTOM_THEME_ID ? 'Custom Color' : theme.name,
    appearance: safeMode,
    palette: theme[safeMode],
  };
};

export const buildCssVariablesFromBranding = (branding = {}) => {
  const rawThemeId = resolveThemeId(branding?.theme || 'emerald');
  const appearance = branding?.appearance === 'dark' ? 'dark' : 'light';
  const isDark = appearance === 'dark';
  const { palette } = getThemeTokens(rawThemeId, appearance);

  const normalizedCustomHex = normalizeHex(branding?.primaryColor || '', '');
  const presetPrimaryHex = normalizeHex(palette.primary, '');
  const useCustom =
    Boolean(normalizedCustomHex) &&
    (branding?.useCustomPrimary === true ||
      rawThemeId === CUSTOM_THEME_ID ||
      (branding?.useCustomPrimary !== false && normalizedCustomHex !== presetPrimaryHex));

  const customScale = useCustom
    ? generateThemeScaleFromHex(normalizedCustomHex, appearance)
    : null;

  const primary = customScale ? customScale.primary : palette.primary;
  const primaryHover = customScale ? customScale.primaryHover : palette.primaryHover;
  const primaryActive = customScale
    ? customScale.primaryActive
    : mixHex(palette.primaryHover, '#000000', isDark ? 0.85 : 0.88);
  const primaryForeground = customScale
    ? customScale.primaryForeground
    : getAccessibleForeground(primary, '#FFFFFF', '#0F172A');

  const secondary = customScale ? customScale.secondary : palette.secondary;
  const secondaryHover = customScale
    ? customScale.secondaryHover
    : mixHex(palette.secondary, '#000000', 0.86);
  const secondaryForeground = customScale
    ? customScale.secondaryForeground
    : getAccessibleForeground(secondary, '#FFFFFF', '#0F172A');

  const accent = customScale ? customScale.accent : palette.accent;
  const accentForeground = customScale
    ? customScale.accentForeground
    : getAccessibleForeground(accent, '#FFFFFF', '#0F172A');

  const primarySubtle = customScale ? customScale.softBg : palette.softBg;
  const primaryText = customScale
    ? customScale.softText
    : ensureContrastColor(
        isDark ? palette.softText : primary,
        isDark ? palette.surface : palette.surface,
        4.5
      );
  const primarySubtleText = customScale
    ? customScale.softText
    : ensureContrastColor(
        palette.softText || primary,
        isDark ? palette.surfaceElevated : primarySubtle,
        4.5
      );
  const primaryBorder = customScale
    ? customScale.primaryBorder
    : isDark
      ? rgba(primary, 0.36)
      : mixHex(primary, '#FFFFFF', 0.32);

  const surface = palette.surface;
  const surfaceElevated = palette.surfaceElevated;
  const surfaceMuted = isDark
    ? mixHex(palette.surfaceElevated, palette.background, 0.65)
    : mixHex(palette.background, '#FFFFFF', 0.55);
  const background = palette.background;
  const cardBorder = palette.border;
  const borderStrong = isDark
    ? mixHex(palette.border, palette.textSecondary, 0.65)
    : mixHex(palette.border, '#64748B', 0.68);
  const divider = isDark ? mixHex(palette.border, palette.surface, 0.7) : mixHex(palette.border, '#FFFFFF', 0.65);

  const textPrimary = palette.textPrimary;
  const textSecondary = ensureContrastColor(palette.textSecondary, surface, 4.5);
  const textMuted = ensureContrastColor(
    mixHex(textSecondary, surface, isDark ? 0.85 : 0.88),
    surface,
    4.5
  );

  const ring = customScale ? customScale.ring : palette.ring;
  const shadowColor = isDark ? 'rgba(0, 0, 0, 0.45)' : rgba(primary, 0.14);

  const sidebarBackground = isDark ? surface : '#FFFFFF';
  const sidebarForeground = textPrimary;
  const sidebarMuted = textSecondary;
  const sidebarActiveBg = `linear-gradient(135deg, ${primary}, ${primaryHover})`;
  const sidebarActiveForeground = primaryForeground;
  const sidebarHoverBg = primarySubtle;
  const sidebarHoverForeground = primarySubtleText;
  const sidebarIcon = isDark ? textSecondary : '#334155';

  const modalOverlay = isDark ? 'rgba(0, 0, 0, 0.72)' : 'rgba(15, 23, 42, 0.52)';
  const chartScale = customScale || generateThemeScaleFromHex(primary, appearance);
  const chart1 = chartScale.charts[0];
  const chart2 = chartScale.charts[1];
  const chart3 = chartScale.charts[2];
  const chart4 = chartScale.charts[3];
  const chart5 = chartScale.charts[4];
  const chartGrid = isDark ? mixHex(cardBorder, surface, 0.6) : cardBorder;
  const chartAxis = textSecondary;

  // Semantically fixed status palettes (dark-mode safe WCAG AA pairs)
  const success = isDark ? '#4ADE80' : '#16A34A';
  const successBg = isDark ? 'rgba(34, 197, 94, 0.16)' : '#DCFCE7';
  const successBorder = isDark ? 'rgba(134, 239, 172, 0.35)' : '#86EFAC';
  const successText = isDark ? '#86EFAC' : '#166534';

  const warning = isDark ? '#FBBF24' : '#D97706';
  const warningBg = isDark ? 'rgba(245, 158, 11, 0.16)' : '#FEF3C7';
  const warningBorder = isDark ? 'rgba(253, 230, 138, 0.35)' : '#FCD34D';
  const warningText = isDark ? '#FDE68A' : '#92400E';

  const danger = isDark ? '#F87171' : '#DC2626';
  const dangerBg = isDark ? 'rgba(239, 68, 68, 0.16)' : '#FEE2E2';
  const dangerBorder = isDark ? 'rgba(252, 165, 165, 0.35)' : '#FCA5A5';
  const dangerText = isDark ? '#FCA5A5' : '#991B1B';

  const info = isDark ? '#38BDF8' : '#0284C7';
  const infoBg = isDark ? 'rgba(14, 165, 233, 0.16)' : '#E0F2FE';
  const infoBorder = isDark ? 'rgba(125, 211, 252, 0.35)' : '#7DD3FC';
  const infoText = isDark ? '#7DD3FC' : '#075985';

  // RGB channels for Tailwind opacity modifiers: rgb(var(--theme-primary-rgb) / <alpha-value>)
  const primaryRgb = hexToRgbChannels(primary);
  const secondaryRgb = hexToRgbChannels(secondary);
  const accentRgb = hexToRgbChannels(accent);
  const backgroundRgb = hexToRgbChannels(background);
  const surfaceRgb = hexToRgbChannels(surface);
  const surfaceElevatedRgb = hexToRgbChannels(surfaceElevated);
  const borderRgb = hexToRgbChannels(cardBorder);
  const textPrimaryRgb = hexToRgbChannels(textPrimary);
  const textSecondaryRgb = hexToRgbChannels(textSecondary);

  return {
    // ── CANONICAL SEMANTIC THEME TOKENS (--theme-*) ──────────────
    '--theme-primary': primary,
    '--theme-primary-rgb': primaryRgb,
    '--theme-primary-hover': primaryHover,
    '--theme-primary-active': primaryActive,
    '--theme-primary-subtle': primarySubtle,
    '--theme-primary-light': primarySubtle,
    '--theme-primary-border': primaryBorder,
    '--theme-primary-foreground': primaryForeground,
    '--theme-primary-text': primaryText,

    '--theme-secondary': secondary,
    '--theme-secondary-rgb': secondaryRgb,
    '--theme-secondary-hover': secondaryHover,
    '--theme-secondary-foreground': secondaryForeground,
    '--theme-accent': accent,
    '--theme-accent-rgb': accentRgb,
    '--theme-accent-foreground': accentForeground,

    '--theme-background': background,
    '--theme-background-rgb': backgroundRgb,
    '--theme-surface': surface,
    '--theme-surface-rgb': surfaceRgb,
    '--theme-surface-elevated': surfaceElevated,
    '--theme-surface-elevated-rgb': surfaceElevatedRgb,
    '--theme-surface-muted': surfaceMuted,
    '--theme-card': surface,
    '--theme-card-border': cardBorder,
    '--theme-card-hover': surfaceElevated,

    '--theme-text-primary': textPrimary,
    '--theme-text-primary-rgb': textPrimaryRgb,
    '--theme-text-secondary': textSecondary,
    '--theme-text-secondary-rgb': textSecondaryRgb,
    '--theme-text-muted': textMuted,
    '--theme-text-inverse': '#FFFFFF',

    '--theme-border': cardBorder,
    '--theme-border-rgb': borderRgb,
    '--theme-border-strong': borderStrong,
    '--theme-divider': divider,
    '--theme-input-background': surface,
    '--theme-input-border': cardBorder,
    '--theme-input-text': textPrimary,
    '--theme-input-placeholder': isDark ? textSecondary : '#64748B',
    '--theme-focus-ring': ring,
    '--theme-hover-bg': isDark ? surfaceElevated : primarySubtle,
    '--theme-active-bg': primarySubtle,
    '--theme-shadow': shadowColor,

    '--theme-sidebar-background': sidebarBackground,
    '--theme-sidebar-foreground': sidebarForeground,
    '--theme-sidebar-muted': sidebarMuted,
    '--theme-sidebar-active': sidebarActiveBg,
    '--theme-sidebar-active-foreground': sidebarActiveForeground,
    '--theme-sidebar-hover': sidebarHoverBg,
    '--theme-sidebar-hover-foreground': sidebarHoverForeground,
    '--theme-sidebar-border': cardBorder,

    '--theme-header-background': surface,
    '--theme-header-foreground': textPrimary,
    '--theme-header-border': cardBorder,

    '--theme-table-header': surfaceMuted,
    '--theme-table-row-hover': isDark ? surfaceElevated : mixHex(primarySubtle, surface, 0.45),
    '--theme-modal-background': surface,
    '--theme-modal-overlay': modalOverlay,

    '--theme-chart-1': chart1,
    '--theme-chart-2': chart2,
    '--theme-chart-3': chart3,
    '--theme-chart-4': chart4,
    '--theme-chart-5': chart5,
    '--theme-chart-grid': chartGrid,
    '--theme-chart-axis': chartAxis,

    '--theme-success': success,
    '--theme-success-bg': successBg,
    '--theme-success-border': successBorder,
    '--theme-success-text': successText,
    '--theme-warning': warning,
    '--theme-warning-bg': warningBg,
    '--theme-warning-border': warningBorder,
    '--theme-warning-text': warningText,
    '--theme-danger': danger,
    '--theme-danger-bg': dangerBg,
    '--theme-danger-border': dangerBorder,
    '--theme-danger-text': dangerText,
    '--theme-info': info,
    '--theme-info-bg': infoBg,
    '--theme-info-border': infoBorder,
    '--theme-info-text': infoText,

    // ── BACKWARD-COMPATIBLE ALIASES (--color-*) ──────────────────
    '--color-primary': primary,
    '--color-primary-hover': primaryHover,
    '--color-primary-active': primaryActive,
    '--color-primary-foreground': primaryForeground,
    '--color-primary-soft': primarySubtle,
    '--color-primary-border': primaryBorder,
    '--color-primary-shadow': ring,

    '--color-secondary': secondary,
    '--color-secondary-hover': secondaryHover,
    '--color-secondary-foreground': secondaryForeground,

    '--color-background': background,
    '--color-surface': surface,
    '--color-surface-secondary': surfaceElevated,
    '--color-card': surface,
    '--color-card-hover': surfaceElevated,

    '--color-text-primary': textPrimary,
    '--color-text-secondary': textSecondary,
    '--color-text-muted': textMuted,
    '--color-text-inverse': '#FFFFFF',

    '--color-border': cardBorder,
    '--color-border-strong': borderStrong,
    '--color-divider': divider,
    '--color-input-border': cardBorder,

    '--color-focus-ring': ring,
    '--color-shadow': shadowColor,
    '--color-link': primaryText,
    '--color-accent': accent,
    '--color-accent-foreground': accentForeground,

    // ── NAVIGATION / SIDEBAR / BUTTON ALIASES ────────────────────
    '--sidebar-background': sidebarBackground,
    '--sidebar-text': sidebarForeground,
    '--sidebar-icon': sidebarIcon,
    '--sidebar-active-background': sidebarActiveBg,
    '--sidebar-active-text': sidebarActiveForeground,
    '--sidebar-active-border': secondary || accent,
    '--sidebar-hover-background': sidebarHoverBg,
    '--sidebar-hover-text': sidebarHoverForeground,

    '--button-primary-background': primary,
    '--button-primary-text': primaryForeground,
    '--button-secondary-background': surface,
    '--button-secondary-text': textPrimary,
    '--button-hover-background': primaryHover,
    '--button-disabled-background': surfaceElevated,

    // ── CAFE SCOPE & BARE LEGACY ALIASES ─────────────────────────
    '--cafe-primary': primary,
    '--cafe-primary-rgb': primaryRgb,
    '--cafe-primary-hover': primaryHover,
    '--cafe-primary-active': primaryActive,
    '--cafe-primary-subtle': primarySubtle,
    '--cafe-primary-light': primarySubtle,
    '--cafe-primary-border': primaryBorder,
    '--cafe-primary-foreground': primaryForeground,
    '--cafe-primary-text': primaryText,
    '--cafe-secondary': secondary,
    '--cafe-secondary-rgb': secondaryRgb,
    '--cafe-background': background,
    '--cafe-surface': surface,
    '--cafe-surface-elevated': surfaceElevated,
    '--cafe-surface-muted': surfaceMuted,
    '--cafe-text-primary': textPrimary,
    '--cafe-text-secondary': textSecondary,
    '--cafe-border': cardBorder,
    '--cafe-border-strong': borderStrong,

    '--primary': primary,
    '--primary-hover': primaryHover,
    '--primary-active': primaryActive,
    '--primary-light': mixHex(primary, surface, 0.16),
    '--primary-subtle': primarySubtle,
    '--primary-foreground': primaryForeground,
    '--secondary': secondary,
    '--secondary-foreground': secondaryForeground,
    '--accent': accent,
    '--accent-foreground': accentForeground,
    '--background': background,
    '--surface': surface,
    '--surface-muted': surfaceMuted,
    '--surface-elevated': surfaceElevated,
    '--text-primary': textPrimary,
    '--text-secondary': textSecondary,
    '--text-muted': textMuted,
    '--text-inverse': '#FFFFFF',
    '--border': cardBorder,
    '--border-strong': borderStrong,
    '--border-primary': cardBorder,
    '--border-subtle': divider,
    '--border-focus': primary,
    '--soft-bg': primarySubtle,
    '--soft-text': primarySubtleText,
    '--focus-ring': ring,
    '--input-background': surface,
    '--card-background': surface,
    '--card-border': cardBorder,
    '--sidebar-foreground': sidebarForeground,
    '--sidebar-active': sidebarActiveBg,
    '--sidebar-hover': sidebarHoverBg,

    // Shell Aliases
    '--bg-canvas': background,
    '--bg-surface': surface,
    '--bg-elevated': surfaceElevated,
    '--bg-card': surface,
    '--bg-overlay': modalOverlay,
    '--header-bg': surface,
    '--header-border': cardBorder,
    '--header-text': textPrimary,
    '--header-text-muted': textSecondary,
    '--sidebar-bg': sidebarBackground,
    '--sidebar-secondary-bg': isDark ? surfaceElevated : primarySubtle,
    '--sidebar-active-bg': sidebarActiveBg,
    '--sidebar-inactive': sidebarIcon,
    '--sidebar-text-muted': sidebarMuted,
    '--sidebar-icons': sidebarIcon,
    '--sidebar-icons-active': sidebarActiveForeground,
    '--sidebar-heading': sidebarMuted,
    '--sidebar-hover-bg': sidebarHoverBg,
    '--sidebar-border': cardBorder,
    '--sidebar-profile-avatar': primary,
    '--sidebar-signout-border': primary,

    // Brand / Tenant / Table / Input Aliases
    '--brand-primary': primary,
    '--brand-primary-hover': primaryHover,
    '--brand-primary-subtle': primarySubtle,
    '--brand-primary-border': primaryBorder,
    '--brand-accent': accent,
    '--brand-accent-hover': primaryHover,
    '--brand-accent-subtle': primarySubtle,
    '--brand-active-text': primarySubtleText,
    '--tenant-primary': primary,
    '--tenant-accent': accent,
    '--tenant-primary-subtle': primarySubtle,
    '--tenant-primary-border': primaryBorder,
    '--tenant-primary-hover': primaryHover,
    '--selected-bg': primarySubtle,
    '--active-bg': primarySubtle,
    '--hover-bg': isDark ? surfaceElevated : primarySubtle,
    '--input-bg': surface,
    '--input-border': cardBorder,
    '--input-text': textPrimary,
    '--input-placeholder': isDark ? textSecondary : '#64748B',
    '--input-focus-border': primary,
    '--input-focus-ring': ring,
    '--table-header-bg': surfaceMuted,
    '--table-row-bg': surface,
    '--table-row-hover': isDark ? surfaceElevated : mixHex(primarySubtle, surface, 0.45),
    '--table-border': cardBorder,
    '--popover-bg': surface,
    '--popover-border': cardBorder,
    '--modal-backdrop': modalOverlay,
    '--drawer-backdrop': isDark ? 'rgba(0, 0, 0, 0.65)' : 'rgba(15, 23, 42, 0.45)',
    '--scrollbar-track': 'transparent',
    '--scrollbar-thumb': isDark ? rgba(textSecondary, 0.35) : 'rgba(15, 23, 42, 0.18)',
    '--scrollbar-thumb-hover': primary,

    // Customer Storefront Aliases
    '--bg-cream': background,
    '--text-espresso': textPrimary,
    '--primary-rust': primary,
    '--primary-pressed': primaryHover,
    '--caramel': secondary,
    '--divider': divider,
    '--inactive-chip': surfaceElevated,
    '--bg': background,
    '--surface-clean': surface,
    '--ink': textPrimary,
    '--muted': textSecondary,
    '--hero': primary,
    '--brand': primary,
    '--brand-strong': primaryHover,
    '--brand-soft': primarySubtle,
    '--menu-bg': background,
    '--menu-ink': textPrimary,
    '--menu-accent': primary,
    '--menu-accent-text': primaryForeground,
    '--menu-card': surface,
    '--menu-butter': surfaceElevated,

    // POS Aliases
    '--pos-bg': background,
    '--pos-surface': surface,
    '--pos-raised': surfaceElevated,
    '--pos-text': textPrimary,
    '--pos-muted': textSecondary,
    '--pos-accent': primary,
    '--pos-accent-hover': primaryHover,
    '--pos-border': cardBorder,
    '--pos-border-focus': primary,
    '--pos-dark': primary,
    '--pos-dark-secondary': primaryHover,
    '--pos-dark-active': primary,
    '--pos-dark-accent': secondary,
    '--pos-dark-border': cardBorder,
    '--pos-dark-hover': primarySubtle,

    // Semantic Status Aliases
    '--success': success,
    '--success-bg': successBg,
    '--success-border': successBorder,
    '--success-text': successText,
    '--warning': warning,
    '--warning-bg': warningBg,
    '--warning-border': warningBorder,
    '--warning-text': warningText,
    '--danger': danger,
    '--danger-bg': dangerBg,
    '--danger-border': dangerBorder,
    '--danger-text': dangerText,
    '--info': info,
    '--info-bg': infoBg,
    '--info-border': infoBorder,
    '--info-text': infoText,
  };
};

export const THEME_BOOT_STORAGE_KEY = 'cafe_theme_boot_v1';

export const applyThemeToDocument = (branding = {}) => {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const themeId = resolveThemeId(branding?.theme || 'emerald');
  const appearance = branding?.appearance === 'dark' ? 'dark' : 'light';
  const vars = buildCssVariablesFromBranding({ ...branding, theme: themeId, appearance });

  for (const [key, value] of Object.entries(vars)) {
    root.style.setProperty(key, value);
  }

  root.setAttribute('data-cafe-theme', themeId);
  root.setAttribute('data-theme', appearance);
  if (appearance === 'dark') {
    root.classList.add('dark');
    root.classList.remove('light');
    root.style.colorScheme = 'dark';
  } else {
    root.classList.remove('dark');
    root.classList.add('light');
    root.style.colorScheme = 'light';
  }

  // Sync browser chrome / PWA theme-color dynamically
  try {
    const metaTheme = typeof document.querySelector === 'function'
      ? document.querySelector('meta[name="theme-color"]')
      : null;
    if (metaTheme) {
      metaTheme.setAttribute('content', vars['--theme-primary']);
    }
  } catch {
    // ignore in minimal DOM mocks
  }

  // Persist tiny pre-hydration boot snapshot to eliminate FOUC on page reload
  try {
    if (typeof localStorage !== 'undefined' && typeof localStorage.setItem === 'function') {
      localStorage.setItem(
        THEME_BOOT_STORAGE_KEY,
        JSON.stringify({
          theme: themeId,
          appearance,
          primaryColor: vars['--theme-primary'],
          background: vars['--theme-background'],
          surface: vars['--theme-surface'],
          textPrimary: vars['--theme-text-primary'],
          vars: {
            '--theme-primary': vars['--theme-primary'],
            '--theme-primary-rgb': vars['--theme-primary-rgb'],
            '--theme-background': vars['--theme-background'],
            '--theme-surface': vars['--theme-surface'],
            '--theme-text-primary': vars['--theme-text-primary'],
          },
        })
      );
    }
  } catch {
    // ignore storage errors
  }
};

export const clearCafeThemeFromDocument = () => {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  for (const key of Object.keys(buildCssVariablesFromBranding({}))) {
    root.style.removeProperty(key);
  }
  root.removeAttribute('data-cafe-theme');
  root.setAttribute('data-theme', 'light');
  root.classList.remove('dark');
  root.classList.add('light');
  root.style.colorScheme = 'light';
};

export const getCachedThemeKey = (identifier = 'default', userId = '') => {
  const safeId = String(identifier || 'default').toLowerCase().trim();
  const safeUser = String(userId || '').toLowerCase().trim();
  return safeUser
    ? `cafe_branding_cache:u:${safeUser}:c:${safeId}`
    : `cafe_branding_cache:${safeId}`;
};

export const readCachedBranding = (identifier = 'default', userId = '') => {
  try {
    const key = getCachedThemeKey(identifier, userId);
    if (userId) {
      const rawSession = sessionStorage.getItem(key);
      return rawSession ? JSON.parse(rawSession) : null;
    }
    const raw =
      (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(key) : null) ||
      (typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const writeCachedBranding = (identifier, branding, userId = '') => {
  if (!identifier || !branding) return;
  try {
    const key = getCachedThemeKey(identifier, userId);
    const payload = JSON.stringify(branding);
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(key, payload);
    }
    if (!userId && typeof localStorage !== 'undefined') {
      localStorage.setItem(key, payload);
    }
  } catch {
    // ignore storage limits
  }
};

export const clearAllBrandingCaches = () => {
  try {
    if (typeof window === 'undefined') return;
    for (const storage of [sessionStorage, localStorage]) {
      for (let i = storage.length - 1; i >= 0; i -= 1) {
        const k = storage.key(i);
        if (
          k &&
          (k.startsWith('cafe_branding_cache:') ||
            k === THEME_BOOT_STORAGE_KEY ||
            k === 'admin:lastTenantId' ||
            k === 'pos:lastTenantId' ||
            k === 'kds:lastTenantId')
        ) {
          storage.removeItem(k);
        }
      }
    }
  } catch {
    // ignore
  }
};

const THEME_BROADCAST_CHANNEL = 'cafe_theme_sync_v1';

export const broadcastBrandingUpdate = (cafeKey, branding) => {
  if (typeof BroadcastChannel === 'undefined' || !cafeKey || !branding) return;
  try {
    const channel = new BroadcastChannel(THEME_BROADCAST_CHANNEL);
    channel.postMessage({ cafeKey: String(cafeKey), branding });
    channel.close();
  } catch {
    // BroadcastChannel unavailable
  }
};

export const subscribeBrandingBroadcast = (cafeKey, onUpdate) => {
  if (typeof BroadcastChannel === 'undefined' || !cafeKey || typeof onUpdate !== 'function') {
    return () => {};
  }
  let channel;
  try {
    channel = new BroadcastChannel(THEME_BROADCAST_CHANNEL);
    channel.onmessage = (event) => {
      const msg = event?.data;
      if (!msg || String(msg.cafeKey) !== String(cafeKey) || !msg.branding) return;
      onUpdate(msg.branding);
    };
  } catch {
    return () => {};
  }
  return () => {
    try {
      channel?.close();
    } catch { /* ignore */ }
  };
};

export {
  ensureContrastColor,
  generateThemeScaleFromHex,
  getAccessibleForeground,
  getContrastRatio,
  getRelativeLuminance,
  hexToRgb,
  hexToRgbChannels,
  isValidHex,
  mixHex,
  normalizeHex,
  rgba,
} from './themeColorUtils.js';
