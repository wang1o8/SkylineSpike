import type { RankTierDef } from '../game/ranked';

interface RankCrestProps {
  tier: RankTierDef;
  className?: string;
}

// Procedural cel-shaded anime SVG shield crest for each of the 7 Online Ranked tiers.
// Zero external images; adheres to the locked #3A2A2A line-art + 2-tone cel style.
export function RankCrest({ tier, className = 'h-10 w-10' }: RankCrestProps) {
  const isHighTier =
    tier.id === 'diamond' || tier.id === 'master' || tier.id === 'starlight';
  const isTopTier = tier.id === 'starlight';

  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      role="img"
      aria-label={`Huy hiệu hạng ${tier.name}`}
    >
      {/* Side wings for Diamond / Master / Starlight */}
      {isHighTier && (
        <g stroke="#3A2A2A" strokeWidth="2.4" strokeLinejoin="round">
          <path
            d="M12 24 L3 17 L7 29 L4 35 L15 35 Z"
            fill={tier.accentColor}
          />
          <path
            d="M52 24 L61 17 L57 29 L60 35 L49 35 Z"
            fill={tier.accentColor}
          />
        </g>
      )}

      {/* Main cel-shaded shield base */}
      <path
        d="M32 6 L52 14 L50 37 C49 47 41 54 32 58 C23 54 15 47 14 37 L12 14 Z"
        fill={tier.bgColor}
        stroke="#3A2A2A"
        strokeWidth="3"
        strokeLinejoin="round"
      />

      {/* Inner metallic rim */}
      <path
        d="M32 11 L47 17 L45.5 36 C44.6 44 38.6 49.5 32 52.8 C25.4 49.5 19.4 44 18.5 36 L17 17 Z"
        fill={tier.accentColor}
        stroke={tier.rimColor}
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* 2-tone cel right-half shadow */}
      <path
        d="M32 11 L47 17 L45.5 36 C44.6 44 38.6 49.5 32 52.8 Z"
        fill={tier.rimColor}
        opacity="0.34"
      />

      {/* Crisp anime diagonal highlight */}
      <path
        d="M21 19 L27 16 L22 37 L19.5 33 Z"
        fill="#FFF7E9"
        opacity="0.55"
      />

      {/* Center emblem: volleyball seam or starlight gem */}
      {isTopTier ? (
        <polygon
          points="32,18 36,27 45,28 38,34 40,44 32,39 24,44 26,34 19,28 28,27"
          fill="#FFF7E9"
          stroke="#3A2A2A"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      ) : (
        <g>
          <circle
            cx="32"
            cy="32"
            r="9.5"
            fill="#FFF7E9"
            stroke="#3A2A2A"
            strokeWidth="2.4"
          />
          <path
            d="M23.5 30 Q32 25 40.5 31"
            fill="none"
            stroke={tier.bgColor}
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M28 23 Q34 32 28 41"
            fill="none"
            stroke={tier.rimColor}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
      )}
    </svg>
  );
}
