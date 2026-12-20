import {
  BALL_SKIN_PALETTES,
  SHOE_TRAIL_PALETTES,
  type ShopItemConfig,
} from '../../game/gacha.config';
import type { BallSkinId, ShoeCosmeticId } from '../../game/types';

export function ShopItemSvgIcon({
  kind,
  accentColor,
  ballSkinId,
  shoeId,
}: {
  kind: ShopItemConfig['iconKind'] | 'crystal_splus';
  accentColor: string;
  ballSkinId?: BallSkinId;
  shoeId?: ShoeCosmeticId;
}) {
  if (kind === 'ticket_ss') {
    return (
      <svg viewBox="0 0 40 40" className="h-10 w-10 shrink-0" aria-hidden="true">
        <g transform="rotate(-10 20 20)">
          <rect x="4" y="10" width="32" height="20" fill="#E11D48" stroke="#14101A" strokeWidth="2.2" />
          <circle cx="4" cy="20" r="3" fill="#FFFFFF" />
          <circle cx="36" cy="20" r="3" fill="#FFFFFF" />
          <rect x="8.5" y="13.5" width="23" height="13" fill="#14101A" stroke="#FFD400" strokeWidth="1.5" />
          <text
            x="20"
            y="23.5"
            textAnchor="middle"
            fontFamily="Anton, Plus Jakarta Sans, sans-serif"
            fontWeight="900"
            fontSize="10.5"
            fill="#FFD400"
          >
            SS
          </text>
        </g>
      </svg>
    );
  }

  if (kind === 'ticket_gold' || kind === 'ticket_ribbon') {
    const primary = kind === 'ticket_gold' ? '#FFD400' : '#F2503C';
    const trim = kind === 'ticket_gold' ? '#FFF8D6' : '#FFE4E0';
    return (
      <svg viewBox="0 0 40 40" className="h-10 w-10 shrink-0" aria-hidden="true">
        <g transform="rotate(-10 20 20)">
          <rect x="4" y="10" width="32" height="20" fill={primary} stroke="#14101A" strokeWidth="2.2" />
          <circle cx="4" cy="20" r="3" fill="#FFFFFF" />
          <circle cx="36" cy="20" r="3" fill="#FFFFFF" />
          <rect x="9" y="13.5" width="22" height="13" fill="none" stroke={trim} strokeWidth="1.4" strokeDasharray="2 2" />
          <polygon points="20,14.5 21.7,18.2 25.8,18.6 22.7,21.2 23.6,25.2 20,23.1 16.4,25.2 17.3,21.2 14.2,18.6 18.3,18.2" fill="#14101A" />
        </g>
      </svg>
    );
  }

  if (
    kind === 'crystal_c' ||
    kind === 'crystal_b' ||
    kind === 'crystal_a' ||
    kind === 'crystal_s' ||
    kind === 'crystal_splus'
  ) {
    const tierLabel =
      kind === 'crystal_splus'
        ? 'S+'
        : kind === 'crystal_s'
          ? 'S'
          : kind === 'crystal_a'
            ? 'A'
            : kind === 'crystal_b'
              ? 'B'
              : 'C';
    return (
      <svg viewBox="0 0 40 40" className="h-10 w-10 shrink-0" aria-hidden="true">
        <polygon
          points="20,3 33,12 30,30 20,37 10,30 7,12"
          fill={accentColor}
          stroke="#14101A"
          strokeWidth="2.2"
        />
        <polygon points="20,3 33,12 20,19 7,12" fill="#FFFFFF" opacity="0.32" />
        <polygon points="20,19 33,12 30,30 20,37" fill="#000000" opacity="0.16" />
        <text
          x="20"
          y="25"
          textAnchor="middle"
          fontFamily="Anton, Plus Jakarta Sans, sans-serif"
          fontWeight="900"
          fontSize="11"
          fill="#FFFFFF"
        >
          {tierLabel}
        </text>
      </svg>
    );
  }

  if (kind === 'tactic_book') {
    return (
      <svg viewBox="0 0 40 40" className="h-10 w-10 shrink-0" aria-hidden="true">
        <rect x="8" y="5" width="24" height="30" fill="#14101A" stroke="#14101A" strokeWidth="2" />
        <rect x="11" y="5" width="3" height="30" fill="#FFD400" />
        <rect x="17" y="10" width="11" height="8" fill="none" stroke="#22D3EE" strokeWidth="1.5" />
        <line x1="22.5" y1="10" x2="22.5" y2="18" stroke="#F2503C" strokeWidth="1.5" />
        <circle cx="19.5" cy="14" r="1.4" fill="#FFD400" />
        <circle cx="25.5" cy="14" r="1.4" fill="#22D3EE" />
        <line x1="17" y1="24" x2="28" y2="24" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
        <line x1="17" y1="28" x2="25" y2="28" stroke="#22D3EE" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }

  if (kind === 'headband') {
    return (
      <svg viewBox="0 0 40 40" className="h-10 w-10 shrink-0" aria-hidden="true">
        <path d="M7 22 C10 10, 30 10, 33 22 C28 26, 12 26, 7 22 Z" fill="#F2503C" stroke="#14101A" strokeWidth="2.2" />
        <path d="M10 19 C15 14, 25 14, 30 19" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
        <path d="M29 22 L36 28 L32 30 L27 24" fill="#F2503C" stroke="#14101A" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M31 21 L37 23 L35 26" fill="#FFD400" stroke="#14101A" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    );
  }

  if (kind === 'energy_drink') {
    return (
      <svg viewBox="0 0 40 40" className="h-10 w-10 shrink-0" aria-hidden="true">
        <rect x="12" y="7" width="16" height="27" fill="#1E6FE8" stroke="#14101A" strokeWidth="2.2" />
        <rect x="13.5" y="4.5" width="13" height="4" fill="#EAF4FB" stroke="#14101A" strokeWidth="1.8" />
        <polygon points="21,12 15.5,21 20,21 18.5,29 24.5,19 20,19" fill="#FFD400" stroke="#14101A" strokeWidth="1.2" strokeLinejoin="round" />
      </svg>
    );
  }

  if (kind === 'ball_skin') {
    const pal = BALL_SKIN_PALETTES[ballSkinId ?? 'default'];
    return (
      <svg viewBox="0 0 40 40" className="h-10 w-10 shrink-0" aria-hidden="true">
        <circle cx="20" cy="20" r="15" fill={pal.base} stroke="#14101A" strokeWidth="2.2" />
        <clipPath id={`ball_${ballSkinId ?? 'def'}`}>
          <circle cx="20" cy="20" r="14" />
        </clipPath>
        <g clipPath={`url(#ball_${ballSkinId ?? 'def'})`}>
          <circle cx="11" cy="14" r="14" fill={pal.panelA} />
          <circle cx="30" cy="28" r="14" fill={pal.panelB} />
          <path d="M5 22 Q20 14 35 23" fill="none" stroke="#14101A" strokeWidth="1.8" />
          <path d="M14 5 Q24 20 15 35" fill="none" stroke="#14101A" strokeWidth="1.8" />
        </g>
        <circle cx="20" cy="20" r="15" fill="none" stroke="#14101A" strokeWidth="2.2" />
      </svg>
    );
  }

  if (kind === 'shoes') {
    const pal = SHOE_TRAIL_PALETTES[shoeId ?? 'default'];
    return (
      <svg viewBox="0 0 40 40" className="h-10 w-10 shrink-0" aria-hidden="true">
        <path
          d="M7 25 L11 13 L18 16 L24 20 L33 21 C35 21.5 36 24 35 27 L7 27 Z"
          fill={pal.primaryColor}
          stroke="#14101A"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <rect x="7" y="26.5" width="28" height="4" fill="#FFFFFF" stroke="#14101A" strokeWidth="1.8" />
        <path d="M13 18 L20 22" stroke={pal.secondaryColor} strokeWidth="2.2" strokeLinecap="round" />
        <path d="M4 21 L9 18 M3 25 L8 24" stroke={pal.primaryColor} strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  if (kind === 'vfx_pack') {
    return (
      <svg viewBox="0 0 40 40" className="h-10 w-10 shrink-0" aria-hidden="true">
        <circle cx="20" cy="20" r="15" fill="#14101A" stroke="#14101A" strokeWidth="2.2" />
        <circle cx="20" cy="20" r="11.5" fill="none" stroke={accentColor} strokeWidth="2.2" strokeDasharray="5 3" />
        <polygon
          points="20,5 23,16.5 34,20 23,23.5 20,35 17,23.5 6,20 17,16.5"
          fill={accentColor}
          stroke="#FFFFFF"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <circle cx="20" cy="20" r="3.4" fill="#FFFFFF" />
      </svg>
    );
  }

  // mystery_box
  return (
    <svg viewBox="0 0 40 40" className="h-10 w-10 shrink-0" aria-hidden="true">
      <rect x="7" y="15" width="26" height="19" fill="#1E6FE8" stroke="#14101A" strokeWidth="2.2" />
      <rect x="5" y="11" width="30" height="6" fill="#FFD400" stroke="#14101A" strokeWidth="2.2" />
      <rect x="18" y="11" width="4" height="23" fill="#FFD400" stroke="#14101A" strokeWidth="1.6" />
      <path d="M20 11 C15 5, 10 9, 16 11 M20 11 C25 5, 30 9, 24 11" fill="#FFD400" stroke="#14101A" strokeWidth="1.8" />
    </svg>
  );
}
