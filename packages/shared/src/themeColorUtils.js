const HEX_3_RE = /^#([0-9a-fA-F]{3})$/;
const HEX_6_RE = /^#([0-9a-fA-F]{6})$/;

export const isValidHex = (value) => {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return HEX_6_RE.test(trimmed) || HEX_3_RE.test(trimmed);
};

export const normalizeHex = (value, fallback = '#075B43') => {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (HEX_6_RE.test(trimmed)) return trimmed.toUpperCase();
  const short = trimmed.match(HEX_3_RE);
  if (short) {
    const [r, g, b] = short[1].split('');
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return fallback;
};

export const hexToRgb = (hex) => {
  const safe = normalizeHex(hex, '#000000').slice(1);
  return {
    r: parseInt(safe.slice(0, 2), 16),
    g: parseInt(safe.slice(2, 4), 16),
    b: parseInt(safe.slice(4, 6), 16),
  };
};

export const hexToRgbChannels = (hex) => {
  const { r, g, b } = hexToRgb(hex);
  return `${r} ${g} ${b}`;
};

const clampByte = (v) => Math.max(0, Math.min(255, Math.round(v)));

export const rgbToHex = (r, g, b) =>
  `#${[clampByte(r), clampByte(g), clampByte(b)]
    .map((n) => n.toString(16).padStart(2, '0'))
    .join('')}`.toUpperCase();

export const rgba = (hex, alpha = 1) => {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

export const mixHex = (hexA, hexB, weightA = 0.5) => {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const w = Math.max(0, Math.min(1, weightA));
  return rgbToHex(
    a.r * w + b.r * (1 - w),
    a.g * w + b.g * (1 - w),
    a.b * w + b.b * (1 - w)
  );
};

export const rgbToHsl = (r, g, b) => {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }

  return { h: h * 360, s: s * 100, l: l * 100 };
};

export const hslToRgb = (h, s, l) => {
  const hn = (((h % 360) + 360) % 360) / 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;

  if (sn === 0) {
    const v = clampByte(ln * 255);
    return { r: v, g: v, b: v };
  }

  const hue2rgb = (p, q, t) => {
    let tn = t;
    if (tn < 0) tn += 1;
    if (tn > 1) tn -= 1;
    if (tn < 1 / 6) return p + (q - p) * 6 * tn;
    if (tn < 1 / 2) return q;
    if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
    return p;
  };

  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;
  return {
    r: clampByte(hue2rgb(p, q, hn + 1 / 3) * 255),
    g: clampByte(hue2rgb(p, q, hn) * 255),
    b: clampByte(hue2rgb(p, q, hn - 1 / 3) * 255),
  };
};

export const hslToHex = (h, s, l) => {
  const { r, g, b } = hslToRgb(h, s, l);
  return rgbToHex(r, g, b);
};

export const getRelativeLuminance = (hex) => {
  const { r, g, b } = hexToRgb(hex);
  const linear = [r, g, b].map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
};

export const getContrastRatio = (hexA, hexB) => {
  const l1 = getRelativeLuminance(hexA);
  const l2 = getRelativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
};

export const getAccessibleForeground = (
  bgHex,
  lightCandidate = '#FFFFFF',
  darkCandidate = '#0F172A'
) => {
  const lightRatio = getContrastRatio(bgHex, lightCandidate);
  const darkRatio = getContrastRatio(bgHex, darkCandidate);
  if (lightRatio >= 4.5 && darkRatio >= 4.5) {
    return lightRatio >= darkRatio ? lightCandidate : darkCandidate;
  }
  if (lightRatio >= 4.5) return lightCandidate;
  if (darkRatio >= 4.5) return darkCandidate;
  return lightRatio >= darkRatio ? lightCandidate : darkCandidate;
};

export const ensureContrastColor = (fgHex, bgHex, minRatio = 4.5) => {
  const safeFg = normalizeHex(fgHex, '#111827');
  const safeBg = normalizeHex(bgHex, '#FFFFFF');
  if (getContrastRatio(safeFg, safeBg) >= minRatio) return safeFg;

  const bgLum = getRelativeLuminance(safeBg);
  const { r, g, b } = hexToRgb(safeFg);
  const hsl = rgbToHsl(r, g, b);
  const step = bgLum > 0.5 ? -3 : 3;

  let nextL = hsl.l;
  for (let i = 0; i < 34; i += 1) {
    nextL = Math.max(0, Math.min(100, nextL + step));
    const candidate = hslToHex(hsl.h, hsl.s, nextL);
    if (getContrastRatio(candidate, safeBg) >= minRatio) return candidate;
    if (nextL <= 0 || nextL >= 100) break;
  }

  return getAccessibleForeground(safeBg);
};

/**
 * Generates a coordinated, WCAG AA-checked palette scale from any custom HEX color.
 */
export const generateThemeScaleFromHex = (inputHex, appearance = 'light') => {
  const isDark = appearance === 'dark';
  const baseHex = normalizeHex(inputHex, '#075B43');
  const { r, g, b } = hexToRgb(baseHex);
  const { h, s, l } = rgbToHsl(r, g, b);

  // In dark mode, keep primary faithful while ensuring legibility on dark surfaces
  const primary = isDark
    ? hslToHex(h, Math.min(92, Math.max(s, s < 12 ? s : 48)), Math.max(46, Math.min(68, l + 10)))
    : baseHex;

  const primaryHsl = rgbToHsl(...Object.values(hexToRgb(primary)));
  const primaryHover = isDark
    ? hslToHex(primaryHsl.h, Math.min(95, primaryHsl.s + 2), Math.max(36, primaryHsl.l - 9))
    : hslToHex(primaryHsl.h, Math.min(95, primaryHsl.s + 4), Math.max(12, primaryHsl.l - 8));
  const primaryActive = isDark
    ? hslToHex(primaryHsl.h, Math.min(95, primaryHsl.s + 4), Math.max(28, primaryHsl.l - 16))
    : hslToHex(primaryHsl.h, Math.min(95, primaryHsl.s + 6), Math.max(10, primaryHsl.l - 15));

  const primaryForeground = getAccessibleForeground(primary, '#FFFFFF', '#0F172A');

  const secondaryHue = (h + 24) % 360;
  const secondary = isDark
    ? hslToHex(secondaryHue, Math.min(88, Math.max(s * 0.9, s < 12 ? s : 42)), Math.max(52, Math.min(72, primaryHsl.l + 8)))
    : hslToHex(secondaryHue, Math.min(85, Math.max(s * 0.85, s < 12 ? s : 42)), Math.max(28, Math.min(44, l)));
  const secondaryHover = hslToHex(secondaryHue, Math.min(90, s), Math.max(18, rgbToHsl(...Object.values(hexToRgb(secondary))).l - 9));
  const secondaryForeground = getAccessibleForeground(secondary, '#FFFFFF', '#0F172A');

  const accentHue = (h + 44) % 360;
  const accent = isDark
    ? hslToHex(accentHue, Math.min(88, Math.max(s * 0.8, s < 12 ? s : 45)), 72)
    : hslToHex(accentHue, Math.min(88, Math.max(s * 0.8, s < 12 ? s : 45)), 68);
  const accentForeground = getAccessibleForeground(accent, '#FFFFFF', '#0F172A');

  const softBg = isDark ? rgba(primary, 0.16) : mixHex(primary, '#FFFFFF', 0.11);
  const softTextBase = isDark ? hslToHex(primaryHsl.h, Math.min(90, primaryHsl.s), 78) : primaryHover;
  const softTextBgRef = isDark ? mixHex(primary, '#111827', 0.16) : softBg;
  const softText = ensureContrastColor(softTextBase, softTextBgRef, 4.5);

  const borderTint = isDark ? rgba(primary, 0.36) : mixHex(primary, '#FFFFFF', 0.28);
  const ring = isDark ? rgba(primary, 0.35) : rgba(primary, 0.24);

  const charts = [
    primary,
    secondary,
    hslToHex((h + 150) % 360, Math.min(72, Math.max(s, 36)), isDark ? 62 : 44),
    hslToHex((h + 38) % 360, Math.min(82, Math.max(s, 45)), isDark ? 66 : 48),
    hslToHex((h + 210) % 360, Math.min(68, Math.max(s, 32)), isDark ? 64 : 46),
  ];

  return {
    primary,
    primaryHover,
    primaryActive,
    primaryForeground,
    secondary,
    secondaryHover,
    secondaryForeground,
    accent,
    accentForeground,
    softBg,
    softText,
    primaryBorder: borderTint,
    ring,
    charts,
  };
};
