export const BUILTIN_LOGO_TEMPLATES = [
  {
    id: 'classic-coffee-cup',
    name: 'Classic Coffee Cup',
    styleTag: 'Classic & Professional',
    description: 'Minimal coffee cup & saucer with rising aromatic steam in a clean circular seal.',
  },
  {
    id: 'modern-coffee-bean',
    name: 'Modern Coffee Bean',
    styleTag: 'Minimal & Contemporary',
    description: 'Architectural split coffee bean centered inside crisp geometric badge framing.',
  },
  {
    id: 'luxury-cafe-emblem',
    name: 'Luxury Café Emblem',
    styleTag: 'Luxury & Heritage',
    description: 'Concentric crest borders, diamond flourishes, and refined roastery insignia.',
  },
  {
    id: 'modern-monogram',
    name: 'Modern Monogram',
    styleTag: 'Modern & Corporate',
    description: 'Custom geometric initials monogram paired with an understated espresso crest.',
  },
  {
    id: 'botanical-cafe',
    name: 'Botanical Café',
    styleTag: 'Fresh & Organic',
    description: 'Artisan coffee cup cradled by graceful curving coffee-leaf botanical stems.',
  },
];

export const LOGO_SHAPE_OPTIONS = [
  { id: 'original', label: 'Original', description: 'Preserves natural aspect ratio without cropping' },
  { id: 'square', label: 'Square', description: 'Balanced 1:1 badge for sidebars & favicons' },
  { id: 'circular', label: 'Circular', description: 'Precision medallion avatar framing' },
  { id: 'horizontal', label: 'Horizontal', description: 'Badge paired with clean café wordmark' },
];

export const LOGO_TYPOGRAPHY_OPTIONS = [
  { id: 'display', label: 'Display Sans', fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif", letterSpacing: '0.02em' },
  { id: 'serif', label: 'Luxury Serif', fontFamily: "'Georgia', 'Playfair Display', 'Times New Roman', serif", letterSpacing: '0.06em' },
  { id: 'modern', label: 'Modern Geometric', fontFamily: "'Sora', 'DM Sans', system-ui, sans-serif", letterSpacing: '0.08em' },
  { id: 'mono', label: 'Roastery Mono', fontFamily: "'JetBrains Mono', 'Fira Code', monospace", letterSpacing: '0.1em' },
];

export const deriveCafeInitials = (name = '') => {
  const words = String(name || 'C').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'C';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
};

const getTypographyStyle = (typography = 'display') =>
  LOGO_TYPOGRAPHY_OPTIONS.find((item) => item.id === typography) || LOGO_TYPOGRAPHY_OPTIONS[0];

export function BuiltInLogoSvg({
  templateId = 'classic-coffee-cup',
  cafeName = 'Café',
  initials = '',
  backgroundColor = '#075B43',
  symbolColor = '#FFFFFF',
  textColor = '#FFFFFF',
  typography = 'display',
  shape = 'square',
  className = '',
  title = '',
}) {
  const safeInitials = String(initials || deriveCafeInitials(cafeName)).trim().toUpperCase().slice(0, 3) || 'C';
  const typo = getTypographyStyle(typography);
  const bgRx = shape === 'circular' ? 50 : shape === 'original' ? 16 : 22;

  return (
    <svg
      viewBox="0 0 100 100"
      role="img"
      aria-label={title || `${cafeName} logo`}
      className={`h-full w-full select-none ${className}`}
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect x="2" y="2" width="96" height="96" rx={bgRx} fill={backgroundColor} />

      {templateId === 'classic-coffee-cup' && (
        <g fill="none" stroke={symbolColor} strokeLinecap="round" strokeLinejoin="round">
          <circle cx="50" cy="50" r="40" strokeOpacity="0.24" strokeWidth="2" />
          {/* Steam paths */}
          <path d="M40 31c-2.2-3.2 2.2-5.8 0-9" strokeWidth="2.8" />
          <path d="M50 29c-2.4-3.6 2.4-6.4 0-10" strokeWidth="2.8" />
          <path d="M60 31c-2.2-3.2 2.2-5.8 0-9" strokeWidth="2.8" />
          {/* Cup body */}
          <path
            d="M30 40h34v14a17 17 0 0 1-34 0V40Z"
            fill={symbolColor}
            fillOpacity="0.16"
            strokeWidth="3.2"
          />
          {/* Handle */}
          <path d="M64 43h5.5a6.5 6.5 0 0 1 0 13H64" strokeWidth="3.2" />
          {/* Saucer */}
          <path d="M25 74h48" strokeWidth="3.4" />
          <path d="M33 78.5h32" strokeWidth="2.2" strokeOpacity="0.6" />
        </g>
      )}

      {templateId === 'modern-coffee-bean' && (
        <g fill="none" stroke={symbolColor} strokeLinecap="round" strokeLinejoin="round">
          {/* Geometric Corner Frame */}
          <path d="M22 30v-8h8M70 22h8v8M78 70v8h-8M30 78h-8v-8" strokeOpacity="0.45" strokeWidth="2.5" />
          {/* Sculpted Rotated Bean */}
          <g transform="rotate(-24 50 50)">
            <ellipse cx="50" cy="50" rx="19" ry="28" fill={symbolColor} fillOpacity="0.14" strokeWidth="3.5" />
            <path d="M49 23c-6.5 11 7.5 19 1 31-3.5 6.5-3.2 13.5 0 22" strokeWidth="3.2" />
          </g>
        </g>
      )}

      {templateId === 'luxury-cafe-emblem' && (
        <g fill="none" stroke={symbolColor} strokeLinecap="round" strokeLinejoin="round">
          <circle cx="50" cy="50" r="41" strokeWidth="2.2" strokeOpacity="0.85" />
          <circle cx="50" cy="50" r="35" strokeWidth="1.2" strokeOpacity="0.45" strokeDasharray="3 3" />
          {/* Cardinal Filigree Dots */}
          <circle cx="50" cy="11.5" r="1.8" fill={symbolColor} stroke="none" />
          <circle cx="50" cy="88.5" r="1.8" fill={symbolColor} stroke="none" />
          <circle cx="11.5" cy="50" r="1.8" fill={symbolColor} stroke="none" />
          <circle cx="88.5" cy="50" r="1.8" fill={symbolColor} stroke="none" />
          {/* Central Bean & Halo */}
          <path d="M45 31c-1.5-2.5 1.5-4.5 0-7" strokeWidth="2.2" />
          <path d="M55 31c-1.5-2.5 1.5-4.5 0-7" strokeWidth="2.2" />
          <path d="M37 38h26v10a13 13 0 0 1-26 0V38Z" strokeWidth="2.8" fill={symbolColor} fillOpacity="0.14" />
          <path d="M63 40h4.5a4.8 4.8 0 0 1 0 9.6H63" strokeWidth="2.6" />
          <text
            x="50"
            y="74.5"
            textAnchor="middle"
            fill={textColor}
            stroke="none"
            fontSize="11.5"
            fontWeight="800"
            style={{ fontFamily: typo.fontFamily, letterSpacing: '0.16em' }}
          >
            {safeInitials}
          </text>
        </g>
      )}

      {templateId === 'modern-monogram' && (
        <g fill="none" stroke={symbolColor} strokeLinecap="round" strokeLinejoin="round">
          <rect x="14" y="14" width="72" height="72" rx={shape === 'circular' ? 36 : 16} strokeWidth="2" strokeOpacity="0.55" />
          <rect x="20" y="20" width="60" height="60" rx={shape === 'circular' ? 30 : 12} strokeWidth="1.2" strokeOpacity="0.28" />
          {/* Subtle Espresso Crown Bean */}
          <g transform="translate(50 28) rotate(-20)">
            <ellipse cx="0" cy="0" rx="5.5" ry="3.8" fill={symbolColor} stroke="none" />
          </g>
          <text
            x="50"
            y="61"
            textAnchor="middle"
            fill={textColor}
            stroke="none"
            fontSize={safeInitials.length >= 3 ? '24' : '30'}
            fontWeight="800"
            style={{ fontFamily: typo.fontFamily, letterSpacing: typo.letterSpacing }}
          >
            {safeInitials}
          </text>
        </g>
      )}

      {templateId === 'botanical-cafe' && (
        <g fill="none" stroke={symbolColor} strokeLinecap="round" strokeLinejoin="round">
          {/* Botanical Organic Leaf Stem */}
          <path d="M27 72c6-18 14-31 28-44" strokeWidth="2.6" strokeOpacity="0.7" />
          <path d="M35 37c-9-1-13 5-10 12 7 1 12-5 10-12Z" fill={symbolColor} fillOpacity="0.24" strokeWidth="2.2" />
          <path d="M62 28c10-2 15 4 11 12-8 1-14-5-11-12Z" fill={symbolColor} fillOpacity="0.24" strokeWidth="2.2" />
          {/* Minimal Artisan Cup */}
          <path
            d="M36 46h26v13a13 13 0 0 1-26 0V46Z"
            fill={symbolColor}
            fillOpacity="0.16"
            strokeWidth="3"
          />
          <path d="M62 49h4.5a5 5 0 0 1 0 10H62" strokeWidth="2.8" />
          <path d="M31 76h38" strokeWidth="2.8" />
        </g>
      )}
    </svg>
  );
}
