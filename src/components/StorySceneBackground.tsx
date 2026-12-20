import { useEffect, useState } from 'react';
import type { StorySceneBg } from '../game/story';

export const STORY_SCENE_IDS: readonly StorySceneBg[] = [
  'gym_morning',
  'gym_sunset',
  'rooftop',
  'clubroom',
  'night_court',
  'regional_arena',
  'championship_hall',
];

const SCENE_ID_SET = new Set<string>(STORY_SCENE_IDS);

export function normalizeSceneId(sceneId?: string | null): StorySceneBg {
  if (sceneId && SCENE_ID_SET.has(sceneId)) {
    return sceneId as StorySceneBg;
  }
  return 'gym_morning';
}

const OUTLINE = '#3A2A2A';

function GymWindowsAndSky({ sunset }: { sunset: boolean }) {
  const winW = 196;
  const winH = 148;
  const gap = 36;
  const startX = 78;
  const topY = 90;
  const indices = [0, 1, 2, 3, 4];

  return (
    <g>
      <defs>
        <linearGradient id={sunset ? 'skyGradSunset' : 'skyGradMorning'} x1="0" y1="0" x2="0" y2="1">
          {sunset ? (
            <>
              <stop offset="0%" stopColor="#3B3561" />
              <stop offset="48%" stopColor="#B8565E" />
              <stop offset="82%" stopColor="#F29E5A" />
              <stop offset="100%" stopColor="#FFD580" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#78BDE8" />
              <stop offset="55%" stopColor="#CDEBFD" />
              <stop offset="85%" stopColor="#FFF2CE" />
              <stop offset="100%" stopColor="#FFE1AE" />
            </>
          )}
        </linearGradient>
      </defs>

      {indices.map((i) => {
        const wx = startX + i * (winW + gap);
        return (
          <g key={i}>
            {/* Recessed sill shadow */}
            <rect
              x={wx - 6}
              y={topY - 6}
              width={winW + 12}
              height={winH + 12}
              fill={sunset ? '#A9856C' : '#C7B59F'}
            />
            {/* Outdoor sky & campus silhouette inside window */}
            <clipPath id={`winClip-${sunset ? 's' : 'm'}-${i}`}>
              <rect x={wx} y={topY} width={winW} height={winH} />
            </clipPath>
            <g clipPath={`url(#winClip-${sunset ? 's' : 'm'}-${i})`}>
              <rect
                x={wx}
                y={topY}
                width={winW}
                height={winH}
                fill={`url(#${sunset ? 'skyGradSunset' : 'skyGradMorning'})`}
              />
              {/* Cel cumulus clouds */}
              <g fill={sunset ? '#FFD2A6' : '#FFFDF7'} opacity={sunset ? 0.72 : 0.95}>
                <circle cx={wx + 52} cy={topY + 42} r="18" />
                <circle cx={wx + 76} cy={topY + 34} r="22" />
                <circle cx={wx + 104} cy={topY + 44} r="16" />
                <circle cx={wx + 150} cy={topY + 58} r="15" />
              </g>
              {/* Distant hills & campus trees */}
              <path
                d={`M ${wx} ${topY + 122} Q ${wx + 75} ${topY + 86} ${wx + winW} ${topY + 114} L ${wx + winW} ${topY + winH} L ${wx} ${topY + winH} Z`}
                fill={sunset ? '#735368' : '#9BB8D4'}
              />
              <circle cx={wx + 32} cy={topY + 146} r="28" fill={sunset ? '#594D54' : '#7AA882'} />
              <circle cx={wx + 95} cy={topY + 150} r="32" fill={sunset ? '#6A5B5F' : '#9BC799'} />
              <circle cx={wx + 162} cy={topY + 145} r="27" fill={sunset ? '#594D54' : '#7AA882'} />
              {/* Window glass sheen */}
              <polygon
                points={`${wx + 14},${topY} ${wx + 50},${topY} ${wx + 12},${topY + winH} ${wx},${topY + winH}`}
                fill="#FFFFFF"
                opacity="0.16"
              />
            </g>
            {/* Window frame & mullions */}
            <rect
              x={wx}
              y={topY}
              width={winW}
              height={winH}
              fill="none"
              stroke={sunset ? '#4A3936' : '#5E4D47'}
              strokeWidth="4"
            />
            <line
              x1={wx + winW / 2}
              y1={topY}
              x2={wx + winW / 2}
              y2={topY + winH}
              stroke={sunset ? '#4A3936' : '#5E4D47'}
              strokeWidth="2.4"
            />
            <line
              x1={wx}
              y1={topY + winH * 0.46}
              x2={wx + winW}
              y2={topY + winH * 0.46}
              stroke={sunset ? '#4A3936' : '#5E4D47'}
              strokeWidth="2.4"
            />
          </g>
        );
      })}
    </g>
  );
}

function GymInteriorScene({ sunset }: { sunset: boolean }) {
  const horizonY = 472;
  const floorBottom = 720;

  return (
    <svg
      viewBox="0 0 1280 720"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={sunset ? 'gymWallS' : 'gymWallM'} x1="0" y1="0" x2="0" y2="1">
          {sunset ? (
            <>
              <stop offset="0%" stopColor="#BA8B74" />
              <stop offset="55%" stopColor="#DDA884" />
              <stop offset="100%" stopColor="#C48964" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#E8DDCC" />
              <stop offset="55%" stopColor="#F5EFE4" />
              <stop offset="100%" stopColor="#E5D7C0" />
            </>
          )}
        </linearGradient>

        <linearGradient id={sunset ? 'gymFloorS' : 'gymFloorM'} x1="0" y1="0" x2="0" y2="1">
          {sunset ? (
            <>
              <stop offset="0%" stopColor="#B86F3F" />
              <stop offset="30%" stopColor="#CF844E" />
              <stop offset="68%" stopColor="#B46C3B" />
              <stop offset="100%" stopColor="#884B28" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#D49E62" />
              <stop offset="28%" stopColor="#E0AC6E" />
              <stop offset="65%" stopColor="#CFA063" />
              <stop offset="100%" stopColor="#AE7D44" />
            </>
          )}
        </linearGradient>

        <linearGradient id={sunset ? 'beamS' : 'beamM'} x1="0" y1="0" x2="0.4" y2="1">
          {sunset ? (
            <>
              <stop offset="0%" stopColor="#FF9E4A" stopOpacity="0.34" />
              <stop offset="55%" stopColor="#FFB866" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#FFD28A" stopOpacity="0" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#FFF6CE" stopOpacity="0.3" />
              <stop offset="55%" stopColor="#FFF0BE" stopOpacity="0.13" />
              <stop offset="100%" stopColor="#FFECB2" stopOpacity="0" />
            </>
          )}
        </linearGradient>
      </defs>

      {/* Upper gym wall */}
      <rect x="0" y="0" width="1280" height={horizonY} fill={`url(#${sunset ? 'gymWallS' : 'gymWallM'})`} />

      {/* Acoustic wall seams */}
      <g stroke="rgba(110, 82, 58, 0.16)" strokeWidth="1.2">
        {[128, 256, 384, 512, 640, 768, 896, 1024, 1152].map((x) => (
          <line key={x} x1={x} y1="42" x2={x} y2={horizonY} />
        ))}
      </g>

      {/* Ceiling beams & steel roof trusses */}
      <rect x="0" y="0" width="1280" height="38" fill="#4B3E3B" />
      <rect x="0" y="34" width="1280" height="8" fill="#685652" />
      <line x1="0" y1="42" x2="1280" y2="42" stroke={OUTLINE} strokeWidth="2.2" />
      <g fill="none" stroke="rgba(74, 59, 54, 0.36)" strokeWidth="3">
        {[0, 160, 320, 480, 640, 800, 960, 1120].map((x) => (
          <polyline key={x} points={`${x},42 ${x + 80},82 ${x + 160},42`} />
        ))}
      </g>

      {/* Hanging gym lamps */}
      {[160, 480, 800, 1120].map((x) => (
        <g key={x}>
          <rect x={x - 24} y="42" width="48" height="7" fill="#6D5B54" stroke={OUTLINE} strokeWidth="1.6" />
          <rect x={x - 19} y="49" width="38" height="4" fill={sunset ? '#FFD29E' : '#FFF9E2'} />
        </g>
      ))}

      {/* Clerestory gym windows + outdoor campus sky */}
      <GymWindowsAndSky sunset={sunset} />

      {/* Club Championship Banners & Vintage Gym Clock */}
      <g stroke={OUTLINE} strokeWidth="2">
        <polygon points="488,266 532,266 532,336 510,322 488,336" fill="#E85D4A" />
        <rect x="506" y="272" width="8" height="42" fill="#FFD447" stroke="none" />
        <rect x="492" y="270" width="36" height="5" fill="#FFFDF8" stroke="none" />

        <polygon points="748,266 792,266 792,336 770,322 748,336" fill="#3B568F" />
        <rect x="766" y="272" width="8" height="42" fill="#9BB6EC" stroke="none" />
        <rect x="752" y="270" width="36" height="5" fill="#FFFDF8" stroke="none" />
      </g>
      <g transform="translate(640, 290)">
        <circle cx="0" cy="0" r="17" fill="#FFFDF8" stroke={OUTLINE} strokeWidth="2.6" />
        <line x1="0" y1="0" x2={sunset ? 8 : -5} y2={sunset ? 5 : -8} stroke={OUTLINE} strokeWidth="2.2" />
        <line x1="0" y1="0" x2={sunset ? -3 : 7} y2={sunset ? -10 : 3} stroke={OUTLINE} strokeWidth="2" />
        <circle cx="0" cy="0" r="2.2" fill="#E85D4A" />
      </g>

      {/* Upper recessed gallery band */}
      <rect x="72" y="266" width="386" height="44" fill={sunset ? '#B79379' : '#D8C7B1'} stroke="rgba(58,42,42,0.35)" strokeWidth="2" />
      <rect x="822" y="266" width="386" height="44" fill={sunset ? '#B79379' : '#D8C7B1'} stroke="rgba(58,42,42,0.35)" strokeWidth="2" />

      {/* Lower Cedar Wainscoting & Wall Pads */}
      <rect x="0" y="314" width="1280" height={horizonY - 314} fill={sunset ? '#B6855E' : '#D7B992'} />
      <rect x="0" y="317" width="1280" height="14" fill="rgba(92, 62, 38, 0.18)" />
      <g stroke="rgba(110, 72, 40, 0.22)" strokeWidth="1.4">
        {Array.from({ length: 53 }, (_, idx) => idx * 24).map((x) => (
          <line key={x} x1={x} y1="314" x2={x} y2={horizonY} />
        ))}
      </g>
      <rect x="0" y="308" width="1280" height="9" fill={sunset ? '#7D5435' : '#9C714A'} />
      <line x1="0" y1="317" x2="1280" y2="317" stroke={OUTLINE} strokeWidth="2" />

      {/* Sage-Teal Wall Safety Mats */}
      {[34, 1094].map((px) => (
        <g key={px}>
          <rect x={px} y="362" width="152" height={horizonY - 362} fill={sunset ? '#435D58' : '#4B6D62'} stroke={OUTLINE} strokeWidth="2" />
          <rect x={px + 6} y="368" width="140" height="12" fill={sunset ? '#55736C' : '#62877A'} />
          <line x1={px + 76} y1="362" x2={px + 76} y2={horizonY} stroke="rgba(58,42,42,0.35)" strokeWidth="1.5" />
        </g>
      ))}

      {/* Team Benches & Rolling Ball Cart */}
      {[
        { bx: 242, accent: '#FF8F74' },
        { bx: 860, accent: '#6B88C9' },
      ].map(({ bx, accent }) => (
        <g key={bx}>
          <rect x={bx + 12} y={horizonY - 12} width="10" height="12" fill="#8F5B32" />
          <rect x={bx + 156} y={horizonY - 12} width="10" height="12" fill="#8F5B32" />
          <rect x={bx} y={horizonY - 22} width="178" height="10" fill="#B87B49" stroke={OUTLINE} strokeWidth="1.8" />
          <rect x={bx + 28} y={horizonY - 24} width="24" height="15" fill={accent} stroke={OUTLINE} strokeWidth="1.8" />
          <rect x={bx + 130} y={horizonY - 34} width="8" height="12" fill="#FFFDF8" stroke={OUTLINE} strokeWidth="1.6" />
          <rect x={bx + 142} y={horizonY - 34} width="8" height="12" fill="#5BB5E6" stroke={OUTLINE} strokeWidth="1.6" />
        </g>
      ))}
      <g transform={`translate(454, ${horizonY - 34})`} stroke={OUTLINE} strokeWidth="2">
        <path d="M3.5,0 A7.5,7.5 0 0,1 18.5,0 Z" fill="#F6C431" />
        <path d="M18.5,-1 A7.5,7.5 0 0,1 33.5,-1 Z" fill="#FFFDF5" />
        <rect x="0" y="0" width="38" height="22" fill="#3B568F" />
        <line x1="4" y1="22" x2="10" y2="34" />
        <line x1="34" y1="22" x2="28" y2="34" />
      </g>

      {/* Polished Hardwood Floor */}
      <rect x="0" y={horizonY} width="1280" height={floorBottom - horizonY} fill={`url(#${sunset ? 'gymFloorS' : 'gymFloorM'})`} />
      <g stroke="rgba(102, 62, 30, 0.25)" strokeWidth="1.2">
        {[486, 502, 520, 540, 563, 589, 618, 650, 685].map((y, idx) => (
          <g key={y}>
            {idx % 2 === 0 && (
              <rect x="0" y={y} width="1280" height="18" fill="rgba(255, 238, 198, 0.07)" stroke="none" />
            )}
            <line x1="0" y1={y} x2="1280" y2={y} />
          </g>
        ))}
      </g>

      {/* Sunlight Floor Reflection Pools */}
      {[0, 1, 2, 3, 4].map((i) => (
        <ellipse
          key={i}
          cx={78 + i * 232 + 170}
          cy={horizonY + 94}
          rx="102"
          ry="24"
          fill={sunset ? 'rgba(255, 196, 130, 0.16)' : 'rgba(255, 248, 222, 0.15)'}
        />
      ))}

      {/* Dark baseboard */}
      <rect x="0" y={horizonY - 6} width="1280" height="7" fill="#6B482C" />
      <line x1="0" y1={horizonY + 1} x2="1280" y2={horizonY + 1} stroke={OUTLINE} strokeWidth="2" />

      {/* Volleyball Court Boundary & Attack Lines (2.5D Perspective) */}
      <polygon
        points="154,496 1126,496 1170,644 110,644"
        fill={sunset ? 'rgba(255, 196, 130, 0.12)' : 'rgba(255, 232, 185, 0.16)'}
        stroke="#FFFDF8"
        strokeWidth="4.2"
        strokeLinejoin="round"
      />
      <line x1="640" y1="496" x2="640" y2="644" stroke="#FFFDF8" strokeWidth="4" />
      <line x1="472" y1="496" x2="454" y2="644" stroke="#FFFDF8" strokeWidth="3" />
      <line x1="808" y1="496" x2="826" y2="644" stroke="#FFFDF8" strokeWidth="3" />

      {/* Sunset elongated cast shadows from net pole & cart onto hardwood floor */}
      {sunset && (
        <g fill="rgba(54, 24, 16, 0.25)">
          <polygon points="636,568 646,568 890,636 862,642" />
          <polygon points="456,472 492,472 572,504 522,504" />
          <ellipse cx="640" cy="568" rx="18" ry="5" />
        </g>
      )}

      {/* Background Volleyball Net & Support Post */}
      <g>
        <ellipse cx="640" cy="568" rx="16" ry="5" fill="rgba(58, 42, 42, 0.22)" />
        {/* Net pole */}
        <rect x="634" y="346" width="12" height="224" rx="4" fill="#4B5568" stroke={OUTLINE} strokeWidth="2.4" />
        <rect x="632" y="492" width="16" height="80" rx="5" fill="#384664" stroke={OUTLINE} strokeWidth="2.4" />
        {/* Tensioned net mesh across court center */}
        <polygon points="462,360 818,360 824,462 456,462" fill="rgba(42, 34, 38, 0.28)" stroke={OUTLINE} strokeWidth="2" />
        <g stroke="rgba(255, 252, 245, 0.55)" strokeWidth="1.2">
          {[378, 396, 414, 432, 450].map((y) => (
            <line key={y} x1="459" y1={y} x2="821" y2={y} />
          ))}
          {[500, 546, 592, 640, 688, 734, 780].map((x) => (
            <line key={x} x1={x} y1="360" x2={x} y2="462" />
          ))}
        </g>
        {/* Top white tape & red/white antennas */}
        <rect x="458" y="352" width="364" height="10" rx="3" fill="#FFFDF8" stroke={OUTLINE} strokeWidth="2.2" />
        {[462, 814].map((ax) => (
          <g key={ax}>
            {[0, 1, 2, 3, 4].map((seg) => (
              <rect
                key={seg}
                x={ax}
                y={316 + seg * 7.2}
                width="4"
                height="7.2"
                fill={seg % 2 === 0 ? '#E84A4A' : '#FFFFFF'}
              />
            ))}
            <rect x={ax} y="316" width="4" height="36" fill="none" stroke={OUTLINE} strokeWidth="1.4" />
          </g>
        ))}
      </g>

      {/* Diagonal Sunbeams */}
      {[0, 1, 2, 3, 4].map((i) => {
        const wx = 78 + i * 232;
        const shift = sunset ? 280 : 145;
        return (
          <polygon
            key={i}
            points={`${wx},238 ${wx + 196},238 ${wx + 196 + shift},625 ${wx + shift - 40},625`}
            fill={`url(#${sunset ? 'beamS' : 'beamM'})`}
          />
        );
      })}

      {/* Floating Sunlit Dust Motes */}
      <g fill={sunset ? '#FFDCA8' : '#FFFBE6'}>
        {[
          [190, 290, 2.2, 0.55],
          [265, 360, 1.8, 0.4],
          [420, 315, 2.5, 0.5],
          [540, 410, 1.6, 0.42],
          [710, 285, 2.4, 0.52],
          [845, 370, 2.0, 0.45],
          [970, 325, 2.6, 0.58],
          [1090, 420, 1.9, 0.4],
        ].map(([cx, cy, r, op], idx) => (
          <circle key={idx} cx={cx} cy={cy} r={r} opacity={op} />
        ))}
      </g>
    </svg>
  );
}

function RooftopScene() {
  return (
    <svg
      viewBox="0 0 1280 720"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="rooftopSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4696D8" />
          <stop offset="52%" stopColor="#8FD0F5" />
          <stop offset="86%" stopColor="#DCF2FF" />
          <stop offset="100%" stopColor="#FFF7E2" />
        </linearGradient>
        <pattern id="b40Mesh" width="22" height="22" patternUnits="userSpaceOnUse">
          <path
            d="M 0 11 L 11 0 L 22 11 L 11 22 Z"
            fill="none"
            stroke="rgba(72, 92, 114, 0.46)"
            strokeWidth="1.5"
          />
        </pattern>
      </defs>

      {/* Clear Blue School Sky */}
      <rect x="0" y="0" width="1280" height="530" fill="url(#rooftopSky)" />

      {/* Stylized Cel-Shaded Cumulus Clouds */}
      {[
        { x: 220, y: 120, s: 1.15 },
        { x: 640, y: 95, s: 1.35 },
        { x: 1030, y: 140, s: 1.05 },
      ].map((c, idx) => (
        <g key={idx} transform={`translate(${c.x}, ${c.y}) scale(${c.s})`}>
          <circle cx="-36" cy="8" r="24" fill="#FFFDF7" />
          <circle cx="-4" cy="-8" r="32" fill="#FFFDF7" />
          <circle cx="30" cy="4" r="26" fill="#FFFDF7" />
          <circle cx="56" cy="14" r="18" fill="#FFFDF7" />
          <rect x="-54" y="10" width="122" height="15" rx="7" fill="rgba(182, 212, 236, 0.45)" />
        </g>
      ))}

      {/* Distant Coastal Hills & Horizon Skyline */}
      <path
        d="M 0 385 Q 260 310 540 362 T 1040 348 Q 1180 330 1280 360 L 1280 510 L 0 510 Z"
        fill="#95B4D2"
      />
      <g fill="#B9C8D9" opacity="0.85">
        <rect x="110" y="348" width="58" height="90" />
        <rect x="180" y="362" width="44" height="76" />
        <rect x="410" y="352" width="66" height="86" />
        <rect x="780" y="344" width="54" height="94" />
        <rect x="850" y="358" width="76" height="80" />
        <rect x="1080" y="350" width="62" height="88" />
      </g>

      {/* Campus Tree Tops Below Rooftop */}
      <g fill="#7AA882">
        {Array.from({ length: 18 }, (_, i) => i * 76).map((x) => (
          <circle key={x} cx={x} cy="438" r={36 + (x % 14)} />
        ))}
      </g>

      {/* B40 Chain-Link Rooftop Fence */}
      <rect x="0" y="210" width="1280" height="240" fill="url(#b40Mesh)" />
      <line x1="0" y1="210" x2="1280" y2="210" stroke="#5E7085" strokeWidth="5" />
      <line x1="0" y1="212" x2="1280" y2="212" stroke={OUTLINE} strokeWidth="1.5" />
      {[60, 260, 460, 660, 860, 1060, 1220].map((px) => (
        <rect
          key={px}
          x={px - 4}
          y="206"
          width="8"
          height="244"
          fill="#6B7E94"
          stroke={OUTLINE}
          strokeWidth="1.6"
        />
      ))}

      {/* Concrete Parapet & Steps */}
      <rect x="0" y="446" width="1280" height="16" fill="#E9E7E1" stroke={OUTLINE} strokeWidth="2.2" />
      <rect x="0" y="462" width="1280" height="70" fill="#CFCBC3" stroke={OUTLINE} strokeWidth="2.2" />
      <rect x="0" y="462" width="1280" height="10" fill="rgba(58, 42, 42, 0.14)" />

      {/* Left Stairwell Access House */}
      <g>
        <rect x="0" y="238" width="174" height="296" fill="#E3DDD2" stroke={OUTLINE} strokeWidth="2.4" />
        <rect x="0" y="226" width="184" height="16" fill="#B8B0A4" stroke={OUTLINE} strokeWidth="2.2" />
        <rect x="52" y="316" width="88" height="218" fill="#5D738C" stroke={OUTLINE} strokeWidth="2.2" />
        <rect x="64" y="330" width="64" height="62" fill="#A9D8F0" stroke={OUTLINE} strokeWidth="1.8" />
        <rect x="122" y="418" width="10" height="18" rx="3" fill="#FFFDF8" stroke={OUTLINE} strokeWidth="1.5" />
      </g>

      {/* Rooftop Floor & Lunch Bench */}
      <rect x="0" y="532" width="1280" height="188" fill="#B8B4AC" />
      <g stroke="rgba(72, 68, 62, 0.25)" strokeWidth="1.5">
        <line x1="0" y1="532" x2="1280" y2="532" stroke={OUTLINE} strokeWidth="2.4" />
        <line x1="0" y1="590" x2="1280" y2="590" />
        <line x1="0" y1="654" x2="1280" y2="654" />
        {[220, 520, 820, 1120].map((x) => (
          <line key={x} x1={x} y1="532" x2={x - 35} y2="720" />
        ))}
      </g>
      <g transform="translate(880, 494)">
        <rect x="14" y="26" width="10" height="18" fill="#6D5B54" stroke={OUTLINE} strokeWidth="1.8" />
        <rect x="166" y="26" width="10" height="18" fill="#6D5B54" stroke={OUTLINE} strokeWidth="1.8" />
        <rect x="0" y="14" width="190" height="14" rx="3" fill="#B87B49" stroke={OUTLINE} strokeWidth="2" />
        <rect x="142" y="-4" width="10" height="18" rx="2" fill="#5BB5E6" stroke={OUTLINE} strokeWidth="1.8" />
      </g>
    </svg>
  );
}

function ClubroomScene() {
  return (
    <svg
      viewBox="0 0 1280 720"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="clubWall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#EAE0CF" />
          <stop offset="100%" stopColor="#D9C9B2" />
        </linearGradient>
        <linearGradient id="clubFloor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#BA8552" />
          <stop offset="100%" stopColor="#8E5F34" />
        </linearGradient>
      </defs>

      {/* Plaster Wall & Floor */}
      <rect x="0" y="0" width="1280" height="512" fill="url(#clubWall)" />
      <rect x="0" y="512" width="1280" height="208" fill="url(#clubFloor)" />
      <rect x="0" y="502" width="1280" height="12" fill="#8C5D36" stroke={OUTLINE} strokeWidth="2" />

      {/* Soft Window on Left */}
      <g>
        <rect x="64" y="96" width="230" height="240" fill="#CFEBFD" stroke="#7A5B47" strokeWidth="6" />
        <polygon points="84,96 154,96 94,336 64,336" fill="#FFFFFF" opacity="0.28" />
        <line x1="179" y1="96" x2="179" y2="336" stroke="#7A5B47" strokeWidth="3.5" />
        <line x1="64" y1="216" x2="294" y2="216" stroke="#7A5B47" strokeWidth="3.5" />
        <rect x="52" y="336" width="254" height="14" rx="2" fill="#9C714A" stroke={OUTLINE} strokeWidth="2" />
        {/* Soft sunlight shaft */}
        <polygon points="64,336 294,336 470,620 120,620" fill="rgba(255, 248, 218, 0.18)" />
      </g>

      {/* Metal Club Lockers (Right Wall) */}
      <g>
        {[910, 995, 1080, 1165].map((lx, idx) => (
          <g key={lx}>
            <rect x={lx} y="128" width="84" height="374" fill={idx % 2 === 0 ? '#7E90A8' : '#73859E'} stroke={OUTLINE} strokeWidth="2.2" />
            <g stroke="#4B596D" strokeWidth="2.5">
              <line x1={lx + 20} y1="158" x2={lx + 64} y2="158" />
              <line x1={lx + 20} y1="168" x2={lx + 64} y2="168" />
              <line x1={lx + 20} y1="178" x2={lx + 64} y2="178" />
            </g>
            <rect x={lx + 26} y="202" width="32" height="12" rx="2" fill="#FFFDF8" stroke={OUTLINE} strokeWidth="1.2" />
            <rect x={lx + 68} y="294" width="6" height="22" rx="2" fill="#465264" />
          </g>
        ))}
      </g>

      {/* Tactical Magnetic Whiteboard */}
      <g transform="translate(362, 112)">
        <rect x="0" y="0" width="470" height="260" rx="6" fill="#F8FBFF" stroke="#5C677A" strokeWidth="8" />
        <rect x="0" y="0" width="470" height="260" rx="6" fill="none" stroke={OUTLINE} strokeWidth="2" />
        {/* Volleyball Court Tactics Diagram */}
        <rect x="52" y="34" width="366" height="176" fill="#FFF5E2" stroke="#4D5B70" strokeWidth="2.5" />
        <line x1="235" y1="34" x2="235" y2="210" stroke="#E85D4A" strokeWidth="3.5" />
        <line x1="174" y1="34" x2="174" y2="210" stroke="#4D5B70" strokeWidth="1.8" strokeDasharray="6 5" />
        <line x1="296" y1="34" x2="296" y2="210" stroke="#4D5B70" strokeWidth="1.8" strokeDasharray="6 5" />
        {/* Tactical paths */}
        <path d="M 92 150 Q 150 96 204 82" fill="none" stroke="#3B568F" strokeWidth="3" strokeDasharray="6 4" />
        <path d="M 204 82 Q 230 120 220 156" fill="none" stroke="#E85D4A" strokeWidth="3.2" />
        <circle cx="92" cy="150" r="10" fill="#E85D4A" />
        <circle cx="204" cy="82" r="10" fill="#3B568F" />
        <circle cx="144" cy="166" r="10" fill="#2E9E76" />
        <path d="M 320 96 L 340 116 M 340 96 L 320 116" stroke="#4D5B70" strokeWidth="3" />
        <path d="M 355 154 L 375 174 M 375 154 L 355 174" stroke="#4D5B70" strokeWidth="3" />
        {/* Marker tray */}
        <rect x="140" y="256" width="190" height="12" rx="3" fill="#6E7C91" stroke={OUTLINE} strokeWidth="1.8" />
        <rect x="165" y="251" width="28" height="6" rx="2" fill="#E85D4A" />
        <rect x="205" y="251" width="28" height="6" rx="2" fill="#3B568F" />
      </g>

      {/* Ball Storage Rack on Left */}
      <g transform="translate(88, 376)" stroke={OUTLINE} strokeWidth="2">
        <rect x="0" y="0" width="166" height="128" fill="none" stroke="#4E5B6E" strokeWidth="5" />
        <line x1="0" y1="64" x2="166" y2="64" stroke="#4E5B6E" strokeWidth="4" />
        {[34, 82, 130].map((bx, i) => (
          <g key={bx}>
            <circle cx={bx} cy="48" r="17" fill={i % 2 === 0 ? '#F6C431' : '#FFFDF5'} />
            <circle cx={bx} cy="112" r="17" fill={i === 1 ? '#3B568F' : '#F6C431'} />
          </g>
        ))}
      </g>

      {/* Wooden Club Meeting Table */}
      <g>
        <rect x="380" y="454" width="440" height="22" rx="4" fill="#B87B49" stroke={OUTLINE} strokeWidth="2.4" />
        <rect x="414" y="476" width="18" height="72" fill="#8C5932" stroke={OUTLINE} strokeWidth="2" />
        <rect x="768" y="476" width="18" height="72" fill="#8C5932" stroke={OUTLINE} strokeWidth="2" />
        {/* Tactical clipboard / notebook */}
        <rect x="520" y="446" width="88" height="10" rx="2" fill="#FFFDF8" stroke={OUTLINE} strokeWidth="1.6" />
        <rect x="642" y="432" width="14" height="22" rx="3" fill="#3B568F" stroke={OUTLINE} strokeWidth="1.6" />
      </g>
    </svg>
  );
}

function NightCourtScene() {
  return (
    <svg
      viewBox="0 0 1280 720"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="nightSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#091024" />
          <stop offset="55%" stopColor="#152344" />
          <stop offset="100%" stopColor="#243B68" />
        </linearGradient>
        <radialGradient id="floodHalo" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#FFF7D6" stopOpacity="0.95" />
          <stop offset="28%" stopColor="#D8ECFF" stopOpacity="0.45" />
          <stop offset="68%" stopColor="#7AB8FF" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#7AB8FF" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="nightCone" x1="0.5" y1="0" x2="0.5" y2="1">
          <stop offset="0%" stopColor="#E6F2FF" stopOpacity="0.26" />
          <stop offset="100%" stopColor="#8AC4FF" stopOpacity="0" />
        </linearGradient>
        <pattern id="nightFence" width="22" height="22" patternUnits="userSpaceOnUse">
          <path d="M 0 11 L 11 0 L 22 11 L 11 22 Z" fill="none" stroke="rgba(120, 148, 186, 0.25)" strokeWidth="1.3" />
        </pattern>
      </defs>

      {/* Deep Indigo Night Sky & Subtle Stars */}
      <rect x="0" y="0" width="1280" height="476" fill="url(#nightSky)" />
      <g fill="#FFF7DA">
        {[
          [140, 62, 1.5],
          [320, 44, 1.2],
          [490, 92, 1.8],
          [640, 38, 1.4],
          [790, 78, 1.6],
          [940, 52, 1.2],
          [1120, 88, 1.7],
        ].map(([cx, cy, r], i) => (
          <circle key={i} cx={cx} cy={cy} r={r} opacity="0.65" />
        ))}
      </g>

      {/* Distant Dark Campus & Tree Line */}
      <path d="M 0 430 Q 320 380 640 412 T 1280 400 L 1280 476 L 0 476 Z" fill="#111B33" />
      <rect x="0" y="346" width="1280" height="130" fill="url(#nightFence)" />
      <line x1="0" y1="346" x2="1280" y2="346" stroke="#2D3E60" strokeWidth="4" />

      {/* Floodlight Cones */}
      <polygon points="220,104 490,560 40,560" fill="url(#nightCone)" />
      <polygon points="1060,104 1240,560 790,560" fill="url(#nightCone)" />

      {/* Left & Right High-Mast Floodlight Towers */}
      {[220, 1060].map((tx) => (
        <g key={tx}>
          <rect x={tx - 6} y="102" width="12" height="378" fill="#2A3854" stroke="#0C1324" strokeWidth="2" />
          <rect x={tx - 44} y="84" width="88" height="24" rx="4" fill="#38496B" stroke="#0C1324" strokeWidth="2" />
          <circle cx={tx} cy="96" r="150" fill="url(#floodHalo)" />
          {[-26, 0, 26].map((dx) => (
            <rect key={dx} x={tx + dx - 10} y="90" width="20" height="12" rx="2" fill="#FFFDF2" />
          ))}
        </g>
      ))}

      {/* Night Court Surface with Light Reflections */}
      <rect x="0" y="476" width="1280" height="244" fill="#1C2942" />
      <ellipse cx="290" cy="575" rx="220" ry="52" fill="rgba(194, 224, 255, 0.14)" />
      <ellipse cx="990" cy="575" rx="220" ry="52" fill="rgba(194, 224, 255, 0.14)" />

      {/* Illuminated Court Lines & Net */}
      <polygon
        points="154,500 1126,500 1170,646 110,646"
        fill="rgba(56, 84, 134, 0.35)"
        stroke="#E8F1FC"
        strokeWidth="3.8"
      />
      <line x1="640" y1="500" x2="640" y2="646" stroke="#E8F1FC" strokeWidth="3.5" />
      <line x1="472" y1="500" x2="454" y2="646" stroke="#E8F1FC" strokeWidth="2.6" />
      <line x1="808" y1="500" x2="826" y2="646" stroke="#E8F1FC" strokeWidth="2.6" />

      <g>
        <rect x="634" y="348" width="12" height="222" rx="4" fill="#3B4B6B" stroke="#0C1324" strokeWidth="2" />
        <polygon points="466,362 814,362 820,462 460,462" fill="rgba(220, 236, 255, 0.14)" stroke="#9FB6D4" strokeWidth="1.8" />
        <rect x="462" y="354" width="356" height="9" rx="3" fill="#EEF4FC" stroke="#0C1324" strokeWidth="1.8" />
      </g>
    </svg>
  );
}

function RegionalArenaScene() {
  return (
    <svg
      viewBox="0 0 1280 720"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="regCeiling" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1B2A47" />
          <stop offset="55%" stopColor="#2A446E" />
          <stop offset="100%" stopColor="#3B5D8E" />
        </linearGradient>
        <linearGradient id="regFloor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#C9965E" />
          <stop offset="40%" stopColor="#D7A46B" />
          <stop offset="100%" stopColor="#A67442" />
        </linearGradient>
      </defs>

      {/* Vaulted Ceiling & Structural Steel */}
      <rect x="0" y="0" width="1280" height="456" fill="url(#regCeiling)" />
      <g stroke="rgba(169, 216, 240, 0.18)" strokeWidth="3">
        {[160, 320, 480, 640, 800, 960, 1120].map((x) => (
          <line key={x} x1={x} y1="0" x2={x} y2="112" />
        ))}
        <line x1="0" y1="68" x2="1280" y2="68" />
      </g>

      {/* Overhead High-Bay Arena Lights */}
      {[210, 425, 640, 855, 1070].map((lx) => (
        <g key={lx}>
          <polygon points={`${lx - 18},54 ${lx + 18},54 ${lx + 28},72 ${lx - 28},72`} fill="#4B5D7A" stroke="#182238" strokeWidth="1.8" />
          <ellipse cx={lx} cy="74" rx="24" ry="5" fill="#FFF7D8" />
          <polygon points={`${lx - 24},74 ${lx + 24},74 ${lx + 92},290 ${lx - 92},290`} fill="rgba(255, 246, 210, 0.08)" />
        </g>
      ))}

      {/* Blurred Electronic Scoreboard on Far Center Wall */}
      <g transform="translate(500, 116)">
        <rect x="0" y="0" width="280" height="84" rx="8" fill="#121B30" stroke="#4D6894" strokeWidth="3" />
        <text x="58" y="30" fill="#7CE0F9" fontSize="13" fontWeight="800" textAnchor="middle" opacity="0.8">HINATA</text>
        <text x="222" y="30" fill="#F07862" fontSize="13" fontWeight="800" textAnchor="middle" opacity="0.8">GUEST</text>
        <text x="140" y="64" fill="#FFD447" fontSize="30" fontWeight="900" textAnchor="middle" opacity="0.85">21 : 19</text>
      </g>

      {/* Left & Right Tiered Bleacher Stands */}
      {[
        { pts: '0,210 370,278 370,456 0,456', rows: [260, 305, 350, 395] },
        { pts: '1280,210 910,278 910,456 1280,456', rows: [260, 305, 350, 395] },
      ].map((stand, side) => (
        <g key={side}>
          <polygon points={stand.pts} fill="#2B3E60" stroke="#18243B" strokeWidth="2.5" />
          {stand.rows.map((ry, rIdx) => (
            <g key={ry}>
              <line
                x1={side === 0 ? 0 : 910}
                y1={ry}
                x2={side === 0 ? 370 : 1280}
                y2={ry + (side === 0 ? 18 : -18)}
                stroke="rgba(255,255,255,0.14)"
                strokeWidth="2"
              />
              {/* Subtle spectator silhouettes */}
              {[0, 1, 2, 3, 4, 5, 6].map((s) => {
                const sx = side === 0 ? 34 + s * 48 : 936 + s * 48;
                const sy = ry - 6 + (rIdx % 2) * 2;
                return (
                  <g key={s} opacity="0.58">
                    <circle cx={sx} cy={sy - 6} r="5" fill="#E8C6AF" />
                    <rect x={sx - 6} y={sy} width="12" height="12" rx="3" fill={s % 2 === 0 ? '#5B84C4' : '#E8735E'} />
                  </g>
                );
              })}
            </g>
          ))}
        </g>
      ))}

      {/* Main Arena Hardwood Floor + Parallel Background Courts */}
      <rect x="0" y="456" width="1280" height="264" fill="url(#regFloor)" />
      <line x1="0" y1="456" x2="1280" y2="456" stroke={OUTLINE} strokeWidth="2.2" />

      {/* Parallel Distant Left & Right Courts */}
      {[
        { x: 145, nx: 255 },
        { x: 925, nx: 1025 },
      ].map((c, idx) => (
        <g key={idx} opacity="0.72">
          <polygon
            points={`${c.x},468 ${c.x + 210},468 ${c.x + 240},522 ${c.x - 15},522`}
            fill="rgba(255,232,185,0.15)"
            stroke="#FFFDF8"
            strokeWidth="2.2"
          />
          <rect x={c.nx - 62} y="410" width="124" height="32" fill="rgba(35,44,68,0.28)" stroke={OUTLINE} strokeWidth="1.5" />
          <rect x={c.nx - 63} y="406" width="126" height="5" fill="#FFFDF8" />
        </g>
      ))}

      {/* Main Center Foreground Court */}
      <polygon
        points="290,486 990,486 1065,650 215,650"
        fill="rgba(255, 236, 198, 0.18)"
        stroke="#FFFDF8"
        strokeWidth="4.2"
      />
      <line x1="640" y1="486" x2="640" y2="650" stroke="#FFFDF8" strokeWidth="3.8" />
      <line x1="510" y1="486" x2="490" y2="650" stroke="#FFFDF8" strokeWidth="2.8" />
      <line x1="770" y1="486" x2="790" y2="650" stroke="#FFFDF8" strokeWidth="2.8" />

      {/* Main Court Net */}
      <g>
        <rect x="634" y="344" width="12" height="222" rx="4" fill="#4B5568" stroke={OUTLINE} strokeWidth="2.2" />
        <polygon points="484,358 796,358 802,456 478,456" fill="rgba(42,34,38,0.26)" stroke={OUTLINE} strokeWidth="1.8" />
        <rect x="480" y="350" width="320" height="9" rx="3" fill="#FFFDF8" stroke={OUTLINE} strokeWidth="2" />
      </g>
    </svg>
  );
}

function ChampionshipHallScene() {
  return (
    <svg
      viewBox="0 0 1280 720"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="champDome" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#12162E" />
          <stop offset="52%" stopColor="#2B2145" />
          <stop offset="100%" stopColor="#522B4A" />
        </linearGradient>
        <linearGradient id="champSpot" x1="0.5" y1="0" x2="0.5" y2="1">
          <stop offset="0%" stopColor="#FFF7D6" stopOpacity="0.34" />
          <stop offset="65%" stopColor="#FFE19C" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#FFD447" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="champFloor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#263E6E" />
          <stop offset="100%" stopColor="#18274A" />
        </linearGradient>
      </defs>

      {/* Grand Arena Dome */}
      <rect x="0" y="0" width="1280" height="468" fill="url(#champDome)" />

      {/* Arched Steel Dome Ribs */}
      <g fill="none" stroke="rgba(255, 212, 71, 0.18)" strokeWidth="3">
        <path d="M 60 220 Q 640 -20 1220 220" />
        <path d="M 140 250 Q 640 30 1140 250" />
        <path d="M 240 278 Q 640 90 1040 278" />
      </g>

      {/* Hanging Championship Pennants */}
      {[340, 440, 840, 940].map((bx, i) => (
        <polygon
          key={bx}
          points={`${bx},56 ${bx + 36},56 ${bx + 36},134 ${bx + 18},118 ${bx},134`}
          fill={i < 2 ? '#C93B4E' : '#3557A6'}
          stroke="#FFD447"
          strokeWidth="1.8"
        />
      ))}

      {/* Grand Multi-Tiered Stadium Bowl */}
      <path d="M 0 185 Q 640 230 1280 185 L 1280 468 L 0 468 Z" fill="#1D223B" stroke="#0F1324" strokeWidth="2.5" />
      {[232, 282, 336, 392].map((ty, idx) => (
        <g key={ty}>
          <path d={`M 0 ${ty} Q 640 ${ty + 34} 1280 ${ty}`} fill="none" stroke="rgba(255, 255, 255, 0.14)" strokeWidth="2" />
          {/* Crowd silhouettes */}
          {Array.from({ length: 28 }, (_, cIdx) => cIdx * 46 + 18).map((cx) => (
            <circle
              key={cx}
              cx={cx}
              cy={ty + Math.sin((cx / 1280) * Math.PI) * 28 - 8}
              r={4.2}
              fill={cx % 3 === 0 ? '#FFD447' : idx % 2 === 0 ? '#A9D8F0' : '#F07862'}
              opacity="0.45"
            />
          ))}
        </g>
      ))}
      {/* Glowing Arena Ribbon Board */}
      <path d="M 0 318 Q 640 352 1280 318 L 1280 330 Q 640 364 0 330 Z" fill="#FFD447" opacity="0.22" />

      {/* Center Championship Scoreboard Cube */}
      <g transform="translate(530, 62)">
        <rect x="0" y="0" width="220" height="72" rx="8" fill="#131930" stroke="#FFD447" strokeWidth="2.5" />
        <text x="110" y="24" fill="#FFD447" fontSize="11" fontWeight="900" textAnchor="middle">CHAMPIONSHIP FINALS</text>
        <text x="110" y="54" fill="#FFFDF8" fontSize="24" fontWeight="900" textAnchor="middle">24 : 24</text>
      </g>

      {/* Glossy Championship Teraflex Apron + Maple Show Court */}
      <rect x="0" y="468" width="1280" height="252" fill="url(#champFloor)" />
      <polygon
        points="210,488 1070,488 1150,656 130,656"
        fill="#D6995A"
        stroke="#FFFDF8"
        strokeWidth="4.8"
      />
      {/* Court Wood Sheen & Lines */}
      <ellipse cx="640" cy="576" rx="340" ry="54" fill="rgba(255, 244, 210, 0.2)" />
      <line x1="640" y1="488" x2="640" y2="656" stroke="#FFFDF8" strokeWidth="4.2" />
      <line x1="480" y1="488" x2="458" y2="656" stroke="#FFFDF8" strokeWidth="3.2" />
      <line x1="800" y1="488" x2="822" y2="656" stroke="#FFFDF8" strokeWidth="3.2" />

      {/* Center Net */}
      <g>
        <rect x="633" y="340" width="14" height="232" rx="4" fill="#3B496B" stroke={OUTLINE} strokeWidth="2.4" />
        <polygon points="468,354 812,354 820,458 460,458" fill="rgba(26,24,42,0.34)" stroke={OUTLINE} strokeWidth="2" />
        <rect x="464" y="346" width="352" height="10" rx="3" fill="#FFFDF8" stroke={OUTLINE} strokeWidth="2.2" />
      </g>

      {/* Dramatic Overhead Spotlights */}
      <polygon points="340,0 440,0 710,630 220,630" fill="url(#champSpot)" />
      <polygon points="840,0 940,0 1060,630 570,630" fill="url(#champSpot)" />
    </svg>
  );
}

function renderSceneArtwork(sceneId: StorySceneBg) {
  switch (sceneId) {
    case 'gym_sunset':
      return <GymInteriorScene sunset={true} />;
    case 'rooftop':
      return <RooftopScene />;
    case 'clubroom':
      return <ClubroomScene />;
    case 'night_court':
      return <NightCourtScene />;
    case 'regional_arena':
      return <RegionalArenaScene />;
    case 'championship_hall':
      return <ChampionshipHallScene />;
    case 'gym_morning':
    default:
      return <GymInteriorScene sunset={false} />;
  }
}

interface StorySceneBackgroundProps {
  sceneId?: string;
}

/**
 * Layered procedural anime SVG/CSS backdrop renderer for all 7 Visual Novel scenes.
 * Supports smooth 500ms cross-fade when `sceneId` changes across lines and keeps
 * a subtle readability vignette/blur so portraits and dialogue text remain crisp.
 */
export function StorySceneBackground({ sceneId }: StorySceneBackgroundProps) {
  const targetScene = normalizeSceneId(sceneId);
  const [activeScene, setActiveScene] = useState<StorySceneBg>(targetScene);
  const [prevScene, setPrevScene] = useState<StorySceneBg | null>(null);
  const [fadingIn, setFadingIn] = useState(true);

  useEffect(() => {
    if (targetScene === activeScene) return;
    setPrevScene(activeScene);
    setActiveScene(targetScene);
    setFadingIn(false);

    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setFadingIn(true);
      });
    });
    const clearTimer = window.setTimeout(() => {
      setPrevScene(null);
    }, 540);

    return () => {
      window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
      window.clearTimeout(clearTimer);
    };
  }, [targetScene, activeScene]);

  return (
    <div
      data-scene-bg={activeScene}
      className="pointer-events-none absolute inset-0 overflow-hidden"
      aria-hidden="true"
    >
      {prevScene && (
        <div key={`prev-${prevScene}`} className="absolute inset-0 h-full w-full">
          {renderSceneArtwork(prevScene)}
        </div>
      )}
      <div
        key={`active-${activeScene}`}
        className={`absolute inset-0 h-full w-full transition-opacity duration-500 ease-out ${
          fadingIn ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {renderSceneArtwork(activeScene)}
      </div>

      {/* Subtle blur + top/bottom vignette scrim so foreground portraits & dialogue stay high-contrast */}
      <div
        className="absolute inset-0 backdrop-blur-[1px]"
        style={{
          background:
            'linear-gradient(180deg, rgba(14, 20, 36, 0.36) 0%, rgba(14, 20, 36, 0.08) 42%, rgba(14, 20, 36, 0.24) 72%, rgba(12, 18, 32, 0.62) 100%)',
        }}
      />
    </div>
  );
}
