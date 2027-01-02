import classicCoffeeCupImg from './assets/classic-coffee-cup.png';
import modernCoffeeBeanImg from './assets/modern-coffee-bean.png';
import luxuryCafeEmblemImg from './assets/luxury-cafe-emblem.png';
import modernMonogramImg from './assets/modern-monogram.png';
import botanicalCafeImg from './assets/botanical-cafe.png';

export const BUILTIN_LOGO_ASSETS = {
  'classic-coffee-cup': classicCoffeeCupImg,
  'modern-coffee-bean': modernCoffeeBeanImg,
  'luxury-cafe-emblem': luxuryCafeEmblemImg,
  'modern-monogram': modernMonogramImg,
  'botanical-cafe': botanicalCafeImg,
};

export const BUILTIN_LOGO_TEMPLATES = [
  {
    id: 'classic-coffee-cup',
    name: 'Classic Coffee Cup',
    category: 'Signature Café',
    styleTag: 'Classic & Artisan',
    description: 'Illustrated espresso cup with rosetta latte art, golden steam, coffee leaf, and roasted beans in a refined seal.',
    defaultTagline: 'ARTISAN COFFEE HOUSE',
    defaultTypography: 'serif',
    defaultBg: '#FFFFFF',
    defaultSymbolColor: '#C89B3C',
    defaultTextColor: '#1E2923',
  },
  {
    id: 'modern-coffee-bean',
    name: 'Modern Coffee Bean',
    category: 'Specialty Roastery',
    styleTag: 'Minimal & Geometric',
    description: 'Sculpted faceted coffee bean framed in art-deco gold geometry with clean contemporary typography.',
    defaultTagline: 'SMALL-BATCH ROASTERS',
    defaultTypography: 'modern',
    defaultBg: '#FFFFFF',
    defaultSymbolColor: '#C89B3C',
    defaultTextColor: '#2B1B12',
  },
  {
    id: 'luxury-cafe-emblem',
    name: 'Luxury Café Emblem',
    category: 'Heritage Crest',
    styleTag: 'Luxury & Royal',
    description: 'Deep forest-green shield crowned with antique gold filigree, espresso cup artwork, and symmetrical coffee laurels.',
    defaultTagline: 'FINE ESPRESSO & BAKERY',
    defaultTypography: 'serif',
    defaultBg: '#FFFFFF',
    defaultSymbolColor: '#C89B3C',
    defaultTextColor: '#0F3D2E',
  },
  {
    id: 'modern-monogram',
    name: 'Modern Monogram',
    category: 'Editorial Seal',
    styleTag: 'Minimal Luxury',
    description: 'Double-hairline Parisian medallion crest cradling custom serif initials beneath a delicate gold coffee bean.',
    defaultTagline: 'CAFÉ & PATISSERIE',
    defaultTypography: 'serif',
    defaultBg: '#FFFFFF',
    defaultSymbolColor: '#C89B3C',
    defaultTextColor: '#0F3D2E',
  },
  {
    id: 'botanical-cafe',
    name: 'Botanical Café',
    category: 'Organic Hospitality',
    styleTag: 'Fresh & Natural',
    description: 'Porcelain cappuccino cup with rosetta foam cradled by lush coffee-plant leaves, blossoms, and ripe cherries.',
    defaultTagline: 'ORGANIC COFFEE & TEA',
    defaultTypography: 'display',
    defaultBg: '#FFFFFF',
    defaultSymbolColor: '#2E6F4E',
    defaultTextColor: '#173A2B',
  },
];

export const LOGO_SHAPE_OPTIONS = [
  { id: 'original', label: 'Original', description: 'Preserves natural aspect ratio without cropping' },
  { id: 'square', label: 'Square', description: 'Balanced 1:1 mark for sidebars & favicons' },
  { id: 'circular', label: 'Circular', description: 'Precision medallion framing' },
  { id: 'horizontal', label: 'Horizontal', description: 'Emblem paired with clean café wordmark' },
];

export const LOGO_TYPOGRAPHY_OPTIONS = [
  { id: 'serif', label: 'Luxury Serif', fontFamily: "'Georgia', 'Playfair Display', 'Times New Roman', serif", letterSpacing: '0.06em' },
  { id: 'display', label: 'Display Sans', fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif", letterSpacing: '0.03em' },
  { id: 'modern', label: 'Modern Geometric', fontFamily: "'Sora', 'Plus Jakarta Sans', system-ui, sans-serif", letterSpacing: '0.1em' },
  { id: 'mono', label: 'Roastery Mono', fontFamily: "'JetBrains Mono', 'Fira Code', monospace", letterSpacing: '0.12em' },
];

export const deriveCafeInitials = (name = '') => {
  const words = String(name || 'C').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'C';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
};

const getTypographyStyle = (typography = 'serif') =>
  LOGO_TYPOGRAPHY_OPTIONS.find((item) => item.id === typography) || LOGO_TYPOGRAPHY_OPTIONS[0];

const getTemplateMeta = (templateId = 'classic-coffee-cup') =>
  BUILTIN_LOGO_TEMPLATES.find((t) => t.id === templateId) || BUILTIN_LOGO_TEMPLATES[0];

/**
 * Reusable professional café brand logo renderer.
 * Composes real high-resolution transparent PNG illustration artwork with crisp,
 * live-editable vector frames, custom monogram initials, café name, tagline,
 * typography, colors, background transparency, size, and letter-spacing.
 *
 * Modes:
 * - variant="mark" (default): crisp emblem mark optimized for sidebars, headers, avatars & cards
 * - variant="lockup": full horizontal/stacked business brand lockup (emblem + café name + tagline)
 *   for logo studio previews, menus, invoices, receipts, landing pages, and login headers.
 */
export function BuiltInLogoSvg({
  templateId = 'classic-coffee-cup',
  cafeName = 'Café',
  tagline = '',
  initials = '',
  backgroundColor = '#FFFFFF',
  symbolColor = '#C89B3C',
  textColor = '#0F3D2E',
  typography = 'serif',
  shape = 'original',
  transparentBg = true,
  showBorder = false,
  letterSpacing = 2,
  zoom = 1,
  variant = 'mark',
  className = '',
  title = '',
}) {
  const tpl = getTemplateMeta(templateId);
  const artSrc = BUILTIN_LOGO_ASSETS[tpl.id] || BUILTIN_LOGO_ASSETS['classic-coffee-cup'];
  const safeName = String(cafeName || 'Café').trim();
  const safeTagline = String(tagline || '').trim();
  const safeInitials = String(initials || deriveCafeInitials(safeName)).trim().toUpperCase().slice(0, 3) || 'C';
  const typo = getTypographyStyle(typography || tpl.defaultTypography);
  const safeZoom = Math.min(2.2, Math.max(0.55, Number(zoom) || 1));
  const spacingPx = Number.isFinite(Number(letterSpacing)) ? Number(letterSpacing) : 2;
  const effectiveBg = transparentBg ? 'none' : (backgroundColor || '#FFFFFF');
  const isCircular = shape === 'circular';
  const cornerRx = isCircular ? 50 : shape === 'original' ? 14 : 18;
  const resolvedAccent = symbolColor || tpl.defaultSymbolColor || '#C89B3C';
  const resolvedText = textColor || tpl.defaultTextColor || '#0F3D2E';
  const isMonogram = tpl.id === 'modern-monogram';
  const isClassicSeal = tpl.id === 'classic-coffee-cup';

  // Full vertical brand lockup (ideal for Logo Studio cards, final preview, receipts, invoices, landing hero)
  if (variant === 'lockup') {
    const viewW = 240;
    const viewH = safeTagline ? 236 : 216;
    const artSize = isMonogram ? 142 : 146;
    const artX = (viewW - artSize) / 2;
    const artY = 12;
    const nameFontSize = safeName.length > 20 ? 15 : safeName.length > 14 ? 17.5 : 20;
    const nameLetterSpacing = `${(spacingPx * 0.015).toFixed(3)}em`;
    const tagLetterSpacing = `${Math.max(0.14, 0.14 + spacingPx * 0.018).toFixed(3)}em`;

    return (
      <svg
        viewBox={`0 0 ${viewW} ${viewH}`}
        role="img"
        aria-label={title || `${safeName} brand logo`}
        className={`h-full w-full select-none ${className}`}
        xmlns="http://www.w3.org/2000/svg"
      >
        {!transparentBg && (
          <rect
            x="2"
            y="2"
            width={viewW - 4}
            height={viewH - 4}
            rx={isCircular ? 116 : 22}
            fill={effectiveBg}
          />
        )}

        {showBorder && (
          <>
            <rect
              x="7"
              y="7"
              width={viewW - 14}
              height={viewH - 14}
              rx={isCircular ? 110 : 18}
              fill="none"
              stroke={resolvedAccent}
              strokeOpacity="0.65"
              strokeWidth="1.25"
            />
            <rect
              x="12"
              y="12"
              width={viewW - 24}
              height={viewH - 24}
              rx={isCircular ? 105 : 14}
              fill="none"
              stroke={resolvedAccent}
              strokeOpacity="0.28"
              strokeWidth="0.75"
            />
          </>
        )}

        {/* Artwork Layer (scaled around its center via zoom) */}
        <g transform={`translate(${viewW / 2} ${artY + artSize / 2}) scale(${safeZoom}) translate(${-viewW / 2} ${-(artY + artSize / 2)})`}>
          {isClassicSeal && (
            <g fill="none">
              <circle cx={viewW / 2} cy={artY + artSize / 2} r={artSize * 0.49} stroke={resolvedAccent} strokeOpacity="0.45" strokeWidth="1.15" />
              <circle cx={viewW / 2} cy={artY + artSize / 2} r={artSize * 0.455} stroke={resolvedAccent} strokeOpacity="0.2" strokeWidth="0.75" strokeDasharray="2.5 3.5" />
            </g>
          )}

          <image
            href={artSrc}
            x={artX}
            y={artY}
            width={artSize}
            height={artSize}
            preserveAspectRatio="xMidYMid meet"
          />

          {/* Live-editable monogram initials inside the blank Parisian medallion */}
          {isMonogram && (
            <text
              x={viewW / 2}
              y={artY + artSize * 0.565}
              textAnchor="middle"
              fill={resolvedText}
              fontSize={safeInitials.length >= 3 ? '28' : safeInitials.length === 2 ? '36' : '42'}
              fontWeight="700"
              style={{
                fontFamily: typo.fontFamily,
                letterSpacing: `${Math.max(0.02, spacingPx * 0.012).toFixed(3)}em`,
              }}
            >
              {safeInitials}
            </text>
          )}
        </g>

        {/* Ornamental subtle divider dot/lines */}
        <g aria-hidden="true" opacity="0.65">
          <line x1={viewW / 2 - 42} y1={168} x2={viewW / 2 - 8} y2={168} stroke={resolvedAccent} strokeWidth="0.9" strokeLinecap="round" />
          <path d={`M${viewW / 2} 165.4 L${viewW / 2 + 2.6} 168 L${viewW / 2} 170.6 L${viewW / 2 - 2.6} 168 Z`} fill={resolvedAccent} />
          <line x1={viewW / 2 + 8} y1={168} x2={viewW / 2 + 42} y2={168} stroke={resolvedAccent} strokeWidth="0.9" strokeLinecap="round" />
        </g>

        {/* Live-editable Café Name */}
        <text
          x={viewW / 2}
          y={192}
          textAnchor="middle"
          fill={resolvedText}
          fontSize={nameFontSize}
          fontWeight="700"
          style={{
            fontFamily: typo.fontFamily,
            letterSpacing: nameLetterSpacing,
          }}
        >
          {safeName}
        </text>

        {/* Live-editable Tagline */}
        {safeTagline && (
          <text
            x={viewW / 2}
            y={212}
            textAnchor="middle"
            fill={resolvedAccent}
            fontSize="8.5"
            fontWeight="600"
            style={{
              fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif",
              letterSpacing: tagLetterSpacing,
              textTransform: 'uppercase',
            }}
          >
            {safeTagline.toUpperCase()}
          </text>
        )}
      </svg>
    );
  }

  // Compact mark mode (for sidebars, headers, mobile avatars, POS/KDS/Customer badges)
  const markSize = isMonogram ? 88 : 90;
  const markOffset = (100 - markSize) / 2;

  return (
    <svg
      viewBox="0 0 100 100"
      role="img"
      aria-label={title || `${safeName} logo`}
      className={`h-full w-full select-none ${className}`}
      xmlns="http://www.w3.org/2000/svg"
    >
      {!transparentBg && (
        <rect x="2" y="2" width="96" height="96" rx={cornerRx} fill={effectiveBg} />
      )}

      {showBorder && (
        <rect
          x="3.5"
          y="3.5"
          width="93"
          height="93"
          rx={isCircular ? 46.5 : Math.max(8, cornerRx - 2)}
          fill="none"
          stroke={resolvedAccent}
          strokeOpacity="0.6"
          strokeWidth="1.5"
        />
      )}

      <g transform={`translate(50 50) scale(${safeZoom}) translate(-50 -50)`}>
        <image
          href={artSrc}
          x={markOffset}
          y={markOffset}
          width={markSize}
          height={markSize}
          preserveAspectRatio="xMidYMid meet"
        />

        {isMonogram && (
          <text
            x="50"
            y="55.5"
            textAnchor="middle"
            fill={resolvedText}
            fontSize={safeInitials.length >= 3 ? '17.5' : safeInitials.length === 2 ? '22.5' : '26'}
            fontWeight="700"
            style={{
              fontFamily: typo.fontFamily,
              letterSpacing: `${Math.max(0.01, spacingPx * 0.01).toFixed(3)}em`,
            }}
          >
            {safeInitials}
          </text>
        )}
      </g>
    </svg>
  );
}
