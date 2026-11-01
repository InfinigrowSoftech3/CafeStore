import { memo } from 'react';

/**
 * INFINIDINE Official Brand Logo Component
 * Combines an interlocking infinity curve + hospitality cloche crest
 * with balanced geometric typography.
 */
function InfinidineLogo({
  variant = 'dark', // 'dark' (on light bg), 'light' (on dark bg)
  size = 'md', // 'sm', 'md', 'lg'
  showTagline = false,
  className = '',
}) {
  const isLight = variant === 'light';

  const sizeConfig = {
    sm: { symbol: 26, text: 'text-base', sub: 'text-[9px]', gap: 'gap-2' },
    md: { symbol: 32, text: 'text-xl', sub: 'text-[10px]', gap: 'gap-2.5' },
    lg: { symbol: 42, text: 'text-2xl', sub: 'text-xs', gap: 'gap-3' },
  }[size] || { symbol: 32, text: 'text-xl', sub: 'text-[10px]', gap: 'gap-2.5' };

  return (
    <div className={`inline-flex items-center ${sizeConfig.gap} ${className}`}>
      {/* Brand Icon SVG */}
      <svg
        width={sizeConfig.symbol}
        height={sizeConfig.symbol}
        viewBox="0 0 44 44"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="flex-shrink-0 transition-transform duration-200 group-hover:scale-105"
        aria-hidden="true"
      >
        <rect
          width="44"
          height="44"
          rx="10"
          className={isLight ? 'fill-[#132F27]' : 'fill-[#193C32]'}
        />
        {/* Subtle geometric cloche & infinity ribbon in Copper and Warm Ivory */}
        <path
          d="M13 26C13 22 17 17 22 17C27 17 31 22 31 26C31 28 29.5 29 27.5 29C24.5 29 24 26.5 22 26.5C20 26.5 19.5 29 16.5 29C14.5 29 13 28 13 26Z"
          stroke={isLight ? '#F5F2E9' : '#F5F2E9'}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="22" cy="13.5" r="2.2" fill="#C47B51" />
        <path
          d="M10 32H34"
          stroke="#C47B51"
          strokeWidth="2"
          strokeLinecap="round"
        />
        {/* Precision infinity node dots */}
        <circle cx="16.5" cy="24" r="1.2" fill="#A7B6A6" />
        <circle cx="27.5" cy="24" r="1.2" fill="#A7B6A6" />
      </svg>

      {/* Typography */}
      <div className="flex flex-col leading-none">
        <span
          className={`font-sora font-extrabold tracking-tight ${sizeConfig.text} ${
            isLight ? 'text-[#F5F2E9]' : 'text-[#193C32]'
          }`}
        >
          INFINI<span className="text-[#C47B51]">DINE</span>
        </span>
        {showTagline && (
          <span
            className={`font-inter font-semibold uppercase tracking-widest mt-1 ${sizeConfig.sub} ${
              isLight ? 'text-[#A7B6A6]' : 'text-[#69726E]'
            }`}
          >
            Hospitality OS
          </span>
        )}
      </div>
    </div>
  );
}

export default memo(InfinidineLogo);
