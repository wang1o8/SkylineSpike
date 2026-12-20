import { CONFIG } from './config';
import { isLegacyBakedCrowdSuppressed } from './courts2d/shared25d';

// Procedural 2.5D school gymnasium renderer for 'gym_morning', 'gym_sunset', 'night_court', and 'sunny_arena'.
// 100% Canvas 2D vector/gradient rendering: zero external images, zero ctx.shadowBlur, Zero-GC live pass.

const OUTLINE = CONFIG.art.outlineColor; // '#3A2A2A'

export type SchoolGym25dVariant = 'gym_morning' | 'gym_sunset' | 'night_court' | 'sunny_arena';

export interface MatchBoardState {
  leftScore: number;
  rightScore: number;
  targetScore: number;
  leftSets: number;
  rightSets: number;
  elapsedSec: number;
  servingTeam: 'left' | 'right';
}

export const DEFAULT_MATCH_BOARD_STATE: Readonly<MatchBoardState> = {
  leftScore: 0,
  rightScore: 0,
  targetScore: CONFIG.rules.baseTargetScore,
  leftSets: 0,
  rightSets: 0,
  elapsedSec: 0,
  servingTeam: 'left',
};

export interface Net25dStyleOptions {
  shadowTint?: string;
  shadowShiftX?: number;
  shadowShiftY?: number;
  postPadTop?: string;
  postPadMid?: string;
  postPadDark?: string;
  postReflectTint?: string;
}

// Shared architectural layout constants aligned with CONFIG.canvas (1280x720) & CONFIG.court
export const SUNLIT_GYM_LAYOUT = {
  ceilingBeamBottomY: 110,
  windowTopY: 146,
  windowBottomY: 284,
  windowCount: 5,
  windowWidth: 178,
  windowGap: 18,
  balconyRailTopY: 296,
  balconyDeckY: 336,
  balconyTrimBottomY: 344,
  horizonY: 474,
  backLineY: 502,
  frontLineY: 636,
  // Perspective court width at backLineY so sidelines pass through exact CONFIG.court bounds at floorY=604
  backLeftX: 248,
  backRightX: 1032,
  // 2.5D net posts (interpolated net top hits exact CONFIG.court.netTopY at x = CONFIG.court.netX)
  netFrontX: CONFIG.court.netX - 18, // 622
  netBackX: CONFIG.court.netX + 34, // 674
  netFrontTopY: CONFIG.court.netTopY + 12, // 380
  netBackTopY: CONFIG.court.netTopY - 22, // 346
  netFrontBottomY: 486,
  netBackBottomY: 432,
} as const;

interface GymSpectator {
  x: number;
  seated: boolean;
  scale: number;
  shirtColor: string;
  shirtShadow: string;
  hairColor: string;
  hairStyle: 0 | 1 | 2;
  phase: number;
  hasFlag: boolean;
  flagColor: string;
  flagSide: -1 | 1;
}

// Pre-allocated deterministic 32-spectator roster spanning left & right balcony wings (Zero-GC)
const SUNLIT_SPECTATORS: readonly GymSpectator[] = (() => {
  const list: GymSpectator[] = [];
  const spots: Array<{ x: number; seated: boolean; flag?: boolean }> = [
    // Far left standing group
    { x: 70, seated: false },
    { x: 94, seated: false },
    { x: 116, seated: false },
    { x: 142, seated: false },
    { x: 168, seated: false, flag: true },
    // Mid-left seated & standing cluster under windows 1-2
    { x: 224, seated: true },
    { x: 246, seated: false },
    { x: 270, seated: true },
    { x: 294, seated: false },
    { x: 318, seated: true },
    { x: 344, seated: false },
    { x: 372, seated: true },
    { x: 398, seated: false },
    { x: 426, seated: false, flag: true },
    { x: 456, seated: false },
    { x: 488, seated: false },
    // Mid-right seated & standing cluster under windows 4-5
    { x: 792, seated: false },
    { x: 822, seated: false },
    { x: 850, seated: true },
    { x: 878, seated: false },
    { x: 906, seated: false, flag: true },
    { x: 936, seated: true },
    { x: 964, seated: false },
    { x: 992, seated: true },
    { x: 1020, seated: false },
    { x: 1046, seated: false, flag: true },
    { x: 1076, seated: true },
    { x: 1102, seated: false },
    // Far right standing group
    { x: 1146, seated: false },
    { x: 1168, seated: false },
    { x: 1192, seated: false },
    { x: 1216, seated: false },
  ];

  const outfits: Array<[string, string]> = [
    ['#546273', '#3E4957'],
    ['#EAE7E0', '#CEC9BE'],
    ['#4A709A', '#355478'],
    ['#D86455', '#B54A3D'],
    ['#687D6B', '#4E6151'],
    ['#363E52', '#262C3B'],
    ['#9C7E66', '#7D634E'],
    ['#E3EEF8', '#C3D6E8'],
  ];

  const hairs = ['#3A2A2A', '#4A362C', '#2E3446', '#6A4C3B', '#544642', '#2B2528'];

  for (let i = 0; i < spots.length; i++) {
    const sp = spots[i];
    const [shirtColor, shirtShadow] = outfits[(i * 3 + (sp.seated ? 1 : 0)) % outfits.length];
    const isLeft = sp.x < CONFIG.court.netX;
    list.push({
      x: sp.x,
      seated: sp.seated,
      scale: sp.seated ? 0.9 : 0.96 + (i % 3) * 0.04,
      shirtColor,
      shirtShadow,
      hairColor: hairs[(i * 5 + 1) % hairs.length],
      hairStyle: (i % 3) as 0 | 1 | 2,
      phase: i * 0.78,
      hasFlag: Boolean(sp.flag),
      flagColor: isLeft ? (i % 2 === 0 ? '#FFFDF7' : '#E35B4C') : i % 2 === 0 ? '#FFFDF7' : '#4C7BD9',
      flagSide: isLeft ? 1 : -1,
    });
  }
  return list;
})();

export function getWindowStartX(W: number): number {
  const totalW =
    SUNLIT_GYM_LAYOUT.windowCount * SUNLIT_GYM_LAYOUT.windowWidth +
    (SUNLIT_GYM_LAYOUT.windowCount - 1) * SUNLIT_GYM_LAYOUT.windowGap;
  return (W - totalW) * 0.5;
}

/**
 * Layer 0 (Offscreen Cached, Parallax):
 * Outdoor panorama visible through the 5 high windows for all 4 school-gym variants.
 */
export function paintSunlitGymFarSky(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  padX: number,
  padTop: number,
  variant: SchoolGym25dVariant = 'gym_morning'
): void {
  const isSunset = variant === 'gym_sunset';
  const isNight = variant === 'night_court';
  const isSunny = variant === 'sunny_arena';

  const skyGrad = ctx.createLinearGradient(0, -padTop, 0, 290);
  if (isSunset) {
    skyGrad.addColorStop(0, '#72566D');
    skyGrad.addColorStop(0.36, '#BA6E55');
    skyGrad.addColorStop(0.68, '#EC8E4A');
    skyGrad.addColorStop(0.9, '#FFC168');
    skyGrad.addColorStop(1, '#FFE194');
  } else if (isNight) {
    skyGrad.addColorStop(0, '#091024');
    skyGrad.addColorStop(0.48, '#13244C');
    skyGrad.addColorStop(0.84, '#1F3A72');
    skyGrad.addColorStop(1, '#294B8A');
  } else {
    skyGrad.addColorStop(0, '#6FBDF0');
    skyGrad.addColorStop(0.45, '#A9DDFB');
    skyGrad.addColorStop(0.76, '#E2F4FF');
    skyGrad.addColorStop(0.94, '#FFF8E7');
    skyGrad.addColorStop(1, '#FFF1D2');
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-padX, -padTop, W + padX * 2, H + padTop);

  if (isSunset) {
    const sunGlow = ctx.createRadialGradient(465, 224, 14, 465, 224, 145);
    sunGlow.addColorStop(0, 'rgba(255, 250, 214, 0.96)');
    sunGlow.addColorStop(0.4, 'rgba(255, 198, 96, 0.60)');
    sunGlow.addColorStop(1, 'rgba(255, 140, 68, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(465, 224, 145, 0, Math.PI * 2);
    ctx.fill();
  }

  if (isNight) {
    // Scatter crisp night stars visible through all 5 windows
    ctx.fillStyle = '#EAF6FF';
    for (let i = 0; i < 42; i++) {
      const sx = -40 + ((i * 137) % (W + 80));
      const sy = 148 + ((i * 53) % 92);
      const r = i % 5 === 0 ? 1.8 : 1.05;
      ctx.globalAlpha = 0.45 + (i % 4) * 0.14;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Bright glowing crescent moon framed cleanly inside window #4 (x ~ 926, y ~ 184)
    const moonX = 928;
    const moonY = 186;
    const moonHalo = ctx.createRadialGradient(moonX, moonY, 6, moonX, moonY, 44);
    moonHalo.addColorStop(0, 'rgba(255, 248, 214, 0.42)');
    moonHalo.addColorStop(0.55, 'rgba(255, 240, 180, 0.12)');
    moonHalo.addColorStop(1, 'rgba(30, 56, 110, 0)');
    ctx.fillStyle = moonHalo;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 44, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFF9D8';
    ctx.beginPath();
    ctx.arc(moonX, moonY, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#182D5C';
    ctx.beginPath();
    ctx.arc(moonX + 6.5, moonY - 4.5, 13.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const cloudShadow = isSunset ? 'rgba(222, 132, 92, 0.55)' : 'rgba(180, 218, 245, 0.62)';
    const cloudLight = isSunset ? '#FFE6BD' : '#FFFDF9';

    const drawCumulus = (cx: number, cy: number, s: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(s, s);
      ctx.fillStyle = cloudShadow;
      ctx.beginPath();
      ctx.arc(-28, 12, 18, 0, Math.PI * 2);
      ctx.arc(0, 10, 24, 0, Math.PI * 2);
      ctx.arc(28, 12, 18, 0, Math.PI * 2);
      ctx.roundRect(-42, 10, 84, 15, 7);
      ctx.fill();

      ctx.fillStyle = cloudLight;
      ctx.beginPath();
      ctx.arc(-30, 8, 16, 0, Math.PI * 2);
      ctx.arc(-10, -4, 22, 0, Math.PI * 2);
      ctx.arc(16, -2, 20, 0, Math.PI * 2);
      ctx.arc(34, 9, 14, 0, Math.PI * 2);
      ctx.roundRect(-42, 4, 84, 15, 7);
      ctx.fill();
      ctx.restore();
    };

    drawCumulus(265, 192, 1.05);
    drawCumulus(495, 178, 1.12);
    drawCumulus(715, 196, 0.94);
    drawCumulus(865, 184, 1.08);
    drawCumulus(1080, 178, 1.15);
  }

  // Distant mountain / coastal hills
  ctx.fillStyle = isNight ? '#162749' : isSunset ? '#B37E66' : '#B7D4E3';
  ctx.beginPath();
  ctx.moveTo(-padX, 280);
  ctx.quadraticCurveTo(180, 232, 420, 256);
  ctx.quadraticCurveTo(680, 222, 920, 254);
  ctx.quadraticCurveTo(1160, 230, W + padX, 260);
  ctx.lineTo(W + padX, H);
  ctx.lineTo(-padX, H);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = isNight ? '#12203E' : isSunset ? '#9A6957' : '#9EC2D4';
  ctx.beginPath();
  ctx.moveTo(-padX, 290);
  ctx.quadraticCurveTo(260, 248, 540, 266);
  ctx.quadraticCurveTo(840, 238, 1100, 268);
  ctx.quadraticCurveTo(1260, 254, W + padX, 274);
  ctx.lineTo(W + padX, H);
  ctx.lineTo(-padX, H);
  ctx.closePath();
  ctx.fill();

  const drawJapaneseHouse = (
    hx: number,
    hy: number,
    hw: number,
    hh: number,
    roofH: number,
    roofTint: string
  ) => {
    ctx.fillStyle = isNight ? '#21314F' : isSunset ? '#A98772' : '#ECE6D8';
    ctx.fillRect(hx, hy, hw, hh);
    ctx.fillStyle = isNight ? '#17233B' : isSunset ? '#8E6D5A' : '#DDD5C4';
    ctx.fillRect(hx + hw * 0.64, hy, hw * 0.36, hh);

    const cols = Math.max(2, Math.floor((hw - 16) / 22));
    for (let c = 0; c < cols; c++) {
      const wx = hx + 10 + c * 20;
      const lit = isNight && (c + Math.floor(hx)) % 2 === 0;
      ctx.fillStyle = lit
        ? '#FFE188'
        : isNight
          ? '#162138'
          : isSunset
            ? '#D8A26A'
            : '#B7CCD8';
      ctx.fillRect(wx, hy + 8, 12, 10);
      ctx.fillStyle = isNight && (c + 1) % 2 === 0
        ? '#FFD36E'
        : isNight
          ? '#162138'
          : isSunset
            ? '#BA8454'
            : '#B7CCD8';
      ctx.fillRect(wx, hy + 23, 12, 10);
    }

    ctx.fillStyle = roofTint;
    ctx.beginPath();
    ctx.moveTo(hx - 10, hy + 2);
    ctx.lineTo(hx + hw * 0.28, hy - roofH);
    ctx.lineTo(hx + hw * 0.72, hy - roofH);
    ctx.lineTo(hx + hw + 10, hy + 2);
    ctx.closePath();
    ctx.fill();

    if (!isNight) {
      ctx.fillStyle = isSunset ? 'rgba(255, 224, 168, 0.28)' : 'rgba(255, 250, 236, 0.35)';
      ctx.beginPath();
      ctx.moveTo(hx - 6, hy);
      ctx.lineTo(hx + hw * 0.28, hy - roofH);
      ctx.lineTo(hx + hw * 0.56, hy - roofH);
      ctx.lineTo(hx + hw * 0.44, hy);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = isNight ? 'rgba(10, 14, 24, 0.38)' : 'rgba(102, 86, 72, 0.28)';
    ctx.fillRect(hx, hy + 1, hw, 4);
  };

  if (isSunny) {
    // 3-story sunlit tan schoolhouse seen through window #1-#2
    const sx = 204;
    const sy = 206;
    ctx.fillStyle = '#E6DEC8';
    ctx.fillRect(sx, sy, 134, 72);
    ctx.fillStyle = '#D5CCB4';
    ctx.fillRect(sx + 98, sy, 36, 72);
    ctx.fillStyle = '#9EA8B4';
    ctx.fillRect(sx - 4, sy - 5, 142, 6);
    ctx.fillStyle = '#A8CBE0';
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 6; c++) {
        ctx.fillRect(sx + 8 + c * 20, sy + 7 + r * 20, 14, 12);
      }
    }

    // Colorful red/yellow playground slide & blue swing set seen through window #2
    ctx.strokeStyle = '#506478';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    // Slide tower & yellow chute
    ctx.moveTo(396, 268);
    ctx.lineTo(396, 226);
    ctx.moveTo(416, 268);
    ctx.lineTo(416, 226);
    ctx.stroke();
    ctx.fillStyle = '#DF4F44';
    ctx.fillRect(393, 214, 26, 14);
    ctx.fillStyle = '#F6C945';
    ctx.beginPath();
    ctx.moveTo(416, 232);
    ctx.lineTo(446, 264);
    ctx.lineTo(440, 268);
    ctx.lineTo(414, 238);
    ctx.closePath();
    ctx.fill();

    // Swing frame
    ctx.strokeStyle = '#3B6CB8';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(466, 268);
    ctx.lineTo(476, 226);
    ctx.lineTo(526, 226);
    ctx.lineTo(536, 268);
    ctx.stroke();
    ctx.strokeStyle = '#5B6270';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(492, 226);
    ctx.lineTo(492, 256);
    ctx.moveTo(510, 226);
    ctx.lineTo(510, 256);
    ctx.stroke();

    drawJapaneseHouse(612, 234, 138, 52, 24, '#C9B192');
    drawJapaneseHouse(978, 244, 118, 42, 18, '#C4BCB0');
  } else {
    drawJapaneseHouse(
      218,
      238,
      114,
      48,
      22,
      isNight ? '#32425E' : isSunset ? '#755348' : '#BFB2A0'
    );
    drawJapaneseHouse(
      612,
      234,
      138,
      52,
      24,
      isNight ? '#2B3A54' : isSunset ? '#6F4C3F' : '#C9B192'
    );
    drawJapaneseHouse(
      978,
      244,
      118,
      42,
      18,
      isNight ? '#303F5A' : isSunset ? '#735045' : '#C4BCB0'
    );
  }

  // Sunset utility poles & silhouettes matching the sunset reference illustration
  if (isSunset) {
    ctx.strokeStyle = 'rgba(72, 48, 44, 0.55)';
    ctx.lineWidth = 2.2;
    const poleXs = [212, 344, 594, 838, 1086];
    for (let i = 0; i < poleXs.length; i++) {
      const px = poleXs[i];
      ctx.beginPath();
      ctx.moveTo(px, 286);
      ctx.lineTo(px, 198);
      ctx.moveTo(px - 10, 206);
      ctx.lineTo(px + 10, 206);
      ctx.stroke();
    }
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = 'rgba(72, 48, 44, 0.42)';
    ctx.beginPath();
    for (let i = 0; i < poleXs.length - 1; i++) {
      const x0 = poleXs[i];
      const x1 = poleXs[i + 1];
      ctx.moveTo(x0, 206);
      ctx.quadraticCurveTo((x0 + x1) * 0.5, 222, x1, 206);
    }
    ctx.stroke();
  }

  const drawCanopyRow = (
    yBase: number,
    step: number,
    rMin: number,
    rVar: number,
    color: string,
    offset: number
  ) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let x = -padX + offset; x <= W + padX; x += step) {
      const r = rMin + ((Math.abs(Math.floor(x * 13)) % 17) / 17) * rVar;
      const yJitter = ((Math.abs(Math.floor(x * 7)) % 9) - 4) * 1.6;
      ctx.moveTo(x + r, yBase + yJitter);
      ctx.arc(x, yBase + yJitter, r, Math.PI, 0);
    }
    ctx.lineTo(W + padX, H);
    ctx.lineTo(-padX, H);
    ctx.closePath();
    ctx.fill();
  };

  if (isNight) {
    drawCanopyRow(272, 46, 26, 16, '#1B3A42', 0);
    drawCanopyRow(278, 38, 20, 14, '#244C52', 18);
    drawCanopyRow(285, 34, 15, 11, '#2D5E62', 9);
  } else if (isSunset) {
    drawCanopyRow(272, 46, 26, 16, '#716F3F', 0);
    drawCanopyRow(278, 38, 20, 14, '#928B49', 18);
    drawCanopyRow(285, 34, 15, 11, '#B3A85A', 9);
  } else {
    drawCanopyRow(272, 46, 26, 16, '#7EB871', 0);
    drawCanopyRow(278, 38, 20, 14, '#9FD284', 18);
    drawCanopyRow(285, 34, 15, 11, '#BFE59A', 9);
  }
}

/**
 * Layer 1 (Offscreen Cached):
 * Full 2.5D Japanese gymnasium interior architecture shared across the 4 school-gym variants.
 */
export function paintSunlitGymInterior(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  floorY: number,
  horizonY: number,
  padX: number,
  padTop: number,
  padBottom: number,
  variant: SchoolGym25dVariant = 'gym_morning'
): void {
  const { ceilingBeamBottomY, balconyDeckY, balconyTrimBottomY } = SUNLIT_GYM_LAYOUT;

  paintCeilingTrussesAndLamps(ctx, W, ceilingBeamBottomY, padX, padTop, variant);
  paintUpperWallAndWindows(ctx, W, ceilingBeamBottomY, balconyDeckY, padX, variant);
  paintBalconyStructure(ctx, W, balconyDeckY, balconyTrimBottomY, padX, variant);
  paintWoodWainscotingAndProps(ctx, W, balconyTrimBottomY, horizonY, padX, variant);
  paintHardwoodFloorAndCourt(ctx, W, H, floorY, horizonY, padX, padBottom, variant);
}

function paintCeilingTrussesAndLamps(
  ctx: CanvasRenderingContext2D,
  W: number,
  beamBottomY: number,
  padX: number,
  padTop: number,
  variant: SchoolGym25dVariant
): void {
  const isNight = variant === 'night_court';
  const isSunset = variant === 'gym_sunset';
  const vpX = W * 0.5;
  const vpY = 390;
  const ceilingBackY = beamBottomY - 8;

  const ceilGrad = ctx.createLinearGradient(0, -padTop, 0, ceilingBackY);
  if (isNight) {
    ceilGrad.addColorStop(0, '#363C47');
    ceilGrad.addColorStop(0.55, '#474F5E');
    ceilGrad.addColorStop(1, '#5D6575');
  } else if (isSunset) {
    ceilGrad.addColorStop(0, '#594F4C');
    ceilGrad.addColorStop(0.55, '#726560');
    ceilGrad.addColorStop(1, '#94857C');
  } else {
    ceilGrad.addColorStop(0, '#5E5B57');
    ceilGrad.addColorStop(0.55, '#726E69');
    ceilGrad.addColorStop(1, '#8F8A82');
  }
  ctx.fillStyle = ceilGrad;
  ctx.fillRect(-padX, -padTop, W + padX * 2, ceilingBackY + padTop + 4);

  ctx.save();
  ctx.beginPath();
  ctx.rect(-padX, -padTop, W + padX * 2, ceilingBackY + padTop);
  ctx.clip();

  // Perspective corrugated steel ribs converging toward vanishing point
  ctx.strokeStyle = isNight ? 'rgba(20, 26, 38, 0.30)' : 'rgba(58, 42, 42, 0.22)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let bx = -padX - 180; bx <= W + padX + 180; bx += 34) {
    const dx = bx - vpX;
    const dy = ceilingBackY - vpY;
    const scaleTop = (-padTop - vpY) / dy;
    const tx = vpX + dx * scaleTop;
    ctx.moveTo(tx, -padTop);
    ctx.lineTo(bx, ceilingBackY);
  }
  ctx.stroke();

  // Horizontal steel roof purlins getting closer together toward the far wall
  const purlinYs = [-95, -42, 4, 34, 58, 76, 90];
  for (let i = 0; i < purlinYs.length; i++) {
    const py = purlinYs[i];
    const thickness = Math.max(2, 6 - i * 0.65);
    ctx.fillStyle = isNight ? '#778191' : '#9D978E';
    ctx.fillRect(-padX, py, W + padX * 2, thickness);
    ctx.fillStyle = 'rgba(58, 42, 42, 0.34)';
    ctx.fillRect(-padX, py + thickness, W + padX * 2, 1.5);
  }

  const trussBottomXs = [
    -210, -68, 74, 216, 358, 500, 640, 780, 922, 1064, 1206, 1348, 1490,
  ];
  const projectTopX = (bx: number, targetY: number): number => {
    const scale = (targetY - vpY) / (ceilingBackY - vpY);
    return vpX + (bx - vpX) * scale;
  };

  // Subtle diagonal X-bracing tension cables between ceiling bays
  ctx.strokeStyle = isNight ? 'rgba(34, 42, 58, 0.34)' : 'rgba(72, 66, 60, 0.28)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i < trussBottomXs.length - 1; i++) {
    const bx0 = trussBottomXs[i];
    const bx1 = trussBottomXs[i + 1];
    ctx.moveTo(projectTopX(bx0, 12), 12);
    ctx.lineTo(projectTopX(bx1, 64), 64);
    ctx.moveTo(projectTopX(bx1, 12), 12);
    ctx.lineTo(projectTopX(bx0, 64), 64);
  }
  ctx.stroke();

  // 3D open-web perspective steel lattice trusses
  for (let i = 0; i < trussBottomXs.length; i++) {
    const bx = trussBottomXs[i];
    const distFromCenter = bx - vpX;

    if (Math.abs(distFromCenter) < 4) {
      ctx.fillStyle = isNight ? '#96A0B0' : '#B8B2A8';
      ctx.fillRect(vpX - 6, -padTop, 12, ceilingBackY + padTop);
      ctx.fillStyle = isNight ? '#B8C2D2' : '#D5CFC5';
      ctx.fillRect(vpX - 4, -padTop, 4, ceilingBackY + padTop);
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(vpX - 6, -padTop, 12, ceilingBackY + padTop);
      continue;
    }

    const sideSign = Math.sign(distFromCenter);
    const depthOffset = Math.min(48, 12 + Math.abs(distFromCenter) * 0.088);
    const topY = -padTop;
    const tx = projectTopX(bx, topY);
    const bxInner = bx - sideSign * (depthOffset * 0.56);
    const txInner = tx - sideSign * (depthOffset * 1.55);

    ctx.fillStyle = isNight ? 'rgba(24, 30, 44, 0.34)' : 'rgba(52, 44, 38, 0.28)';
    ctx.beginPath();
    ctx.moveTo(tx, topY);
    ctx.lineTo(bx, ceilingBackY);
    ctx.lineTo(bxInner, ceilingBackY);
    ctx.lineTo(txInner, topY);
    ctx.closePath();
    ctx.fill();

    const steps = 12;
    const strokeWebPath = () => {
      ctx.beginPath();
      for (let s = 0; s < steps; s++) {
        const t0 = Math.pow(s / steps, 0.86);
        const t1 = Math.pow((s + 1) / steps, 0.86);
        const oy0 = topY + (ceilingBackY - topY) * t0;
        const oy1 = topY + (ceilingBackY - topY) * t1;
        const ox0 = tx + (bx - tx) * t0;
        const ox1 = tx + (bx - tx) * t1;
        const ix0 = txInner + (bxInner - txInner) * t0;
        const ix1 = txInner + (bxInner - txInner) * t1;
        if (s % 2 === 0) {
          ctx.moveTo(ox0, oy0);
          ctx.lineTo(ix1, oy1);
        } else {
          ctx.moveTo(ix0, oy0);
          ctx.lineTo(ox1, oy1);
        }
        ctx.moveTo(ox1, oy1);
        ctx.lineTo(ix1, oy1);
      }
      ctx.stroke();
    };

    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4.2;
    strokeWebPath();
    ctx.strokeStyle = isNight ? '#96A0B0' : '#B9B3A8';
    ctx.lineWidth = 2.2;
    strokeWebPath();

    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.moveTo(txInner, topY);
    ctx.lineTo(bxInner, ceilingBackY);
    ctx.stroke();
    ctx.strokeStyle = isNight ? '#757E8F' : '#928C83';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(txInner, topY);
    ctx.lineTo(bxInner, ceilingBackY);
    ctx.stroke();

    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 8.4;
    ctx.beginPath();
    ctx.moveTo(tx, topY);
    ctx.lineTo(bx, ceilingBackY);
    ctx.stroke();

    ctx.strokeStyle = isNight ? '#AEB7C7' : '#D0CAC0';
    ctx.lineWidth = 5.4;
    ctx.beginPath();
    ctx.moveTo(tx, topY);
    ctx.lineTo(bx, ceilingBackY);
    ctx.stroke();

    ctx.strokeStyle = isNight ? '#D0D8E6' : '#EAE4DA';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(tx - sideSign * 1.4, topY);
    ctx.lineTo(bx - sideSign * 0.9, ceilingBackY);
    ctx.stroke();
  }

  // Hanging industrial dome lamps with concentric soft halos (zero shadowBlur)
  const lampXs = [174, 492, 788, 1106];
  for (let i = 0; i < lampXs.length; i++) {
    const lx = lampXs[i];
    const ly = 54;

    const halo = ctx.createRadialGradient(lx, ly + 8, 4, lx, ly + 8, isNight ? 84 : 66);
    halo.addColorStop(0, isNight ? 'rgba(255, 250, 212, 0.72)' : 'rgba(255, 250, 224, 0.42)');
    halo.addColorStop(0.45, isNight ? 'rgba(255, 238, 185, 0.28)' : 'rgba(255, 242, 198, 0.14)');
    halo.addColorStop(1, 'rgba(255, 242, 198, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(lx, ly + 8, isNight ? 84 : 66, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#4B4843';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(lx, ly - 32);
    ctx.lineTo(lx, ly - 6);
    ctx.stroke();

    ctx.fillStyle = isNight ? '#4C5566' : '#75716A';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(lx - 13, ly + 6);
    ctx.quadraticCurveTo(lx - 11, ly - 8, lx, ly - 9);
    ctx.quadraticCurveTo(lx + 11, ly - 8, lx + 13, ly + 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFFDF0';
    ctx.beginPath();
    ctx.ellipse(lx, ly + 6.5, 11.5, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(58, 42, 42, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.restore();

  // Horizontal concrete/steel fascia header beam
  ctx.fillStyle = isNight ? '#768092' : '#A6A094';
  ctx.fillRect(-padX, ceilingBackY, W + padX * 2, beamBottomY - ceilingBackY);
  ctx.fillStyle = isNight ? '#96A0B2' : '#C4BEB2';
  ctx.fillRect(-padX, ceilingBackY, W + padX * 2, 2.5);
  ctx.fillStyle = isNight ? '#586070' : '#7D776D';
  ctx.fillRect(-padX, beamBottomY - 3, W + padX * 2, 3);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-padX, ceilingBackY);
  ctx.lineTo(W + padX, ceilingBackY);
  ctx.moveTo(-padX, beamBottomY);
  ctx.lineTo(W + padX, beamBottomY);
  ctx.stroke();
}

function paintUpperWallAndWindows(
  ctx: CanvasRenderingContext2D,
  W: number,
  wallTopY: number,
  balconyDeckY: number,
  padX: number,
  variant: SchoolGym25dVariant
): void {
  const { windowTopY, windowBottomY, windowCount, windowWidth, windowGap } = SUNLIT_GYM_LAYOUT;
  const wallH = balconyDeckY - wallTopY;
  const isNight = variant === 'night_court';
  const isSunset = variant === 'gym_sunset';
  const isSunny = variant === 'sunny_arena';

  const wallGrad = ctx.createLinearGradient(0, wallTopY, 0, balconyDeckY);
  if (isNight) {
    wallGrad.addColorStop(0, '#8A919E');
    wallGrad.addColorStop(0.18, '#9BA2B0');
    wallGrad.addColorStop(0.75, '#8F96A4');
    wallGrad.addColorStop(1, '#79818F');
  } else if (isSunset) {
    wallGrad.addColorStop(0, '#CCB8A2');
    wallGrad.addColorStop(0.16, '#E0CBB3');
    wallGrad.addColorStop(0.75, '#D7BF9E');
    wallGrad.addColorStop(1, '#C4A88B');
  } else {
    wallGrad.addColorStop(0, '#CBC2B0');
    wallGrad.addColorStop(0.14, '#DDD5C3');
    wallGrad.addColorStop(0.75, '#D8CFBD');
    wallGrad.addColorStop(1, '#C5BBA8');
  }
  ctx.fillStyle = wallGrad;
  ctx.fillRect(-padX, wallTopY, W + padX * 2, wallH);

  const soffitShadow = ctx.createLinearGradient(0, wallTopY, 0, wallTopY + 26);
  soffitShadow.addColorStop(0, 'rgba(72, 60, 48, 0.24)');
  soffitShadow.addColorStop(1, 'rgba(72, 60, 48, 0)');
  ctx.fillStyle = soffitShadow;
  ctx.fillRect(-padX, wallTopY, W + padX * 2, 26);

  ctx.strokeStyle = isNight ? 'rgba(64, 72, 92, 0.32)' : 'rgba(128, 118, 102, 0.34)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let px = -padX + 42; px < W + padX; px += 98) {
    ctx.moveTo(px, wallTopY);
    ctx.lineTo(px, balconyDeckY);
  }
  ctx.stroke();

  // Signature crimson-red zigzag trim stripe along upper wall in 'sunny_arena'
  if (isSunny) {
    ctx.save();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 6.5;
    ctx.lineJoin = 'miter';
    ctx.beginPath();
    let up = false;
    for (let zx = -padX - 30; zx <= W + padX + 60; zx += 56) {
      const zy = up ? wallTopY + 11 : wallTopY + 27;
      if (zx === -padX - 30) ctx.moveTo(zx, zy);
      else ctx.lineTo(zx, zy);
      up = !up;
    }
    ctx.stroke();

    ctx.strokeStyle = '#C93A34';
    ctx.lineWidth = 4.2;
    ctx.stroke();
    ctx.restore();
  }

  const leftShade = ctx.createLinearGradient(0, 0, 140, 0);
  leftShade.addColorStop(0, isNight ? 'rgba(20, 26, 40, 0.34)' : 'rgba(92, 80, 66, 0.20)');
  leftShade.addColorStop(1, 'rgba(92, 80, 66, 0)');
  ctx.fillStyle = leftShade;
  ctx.fillRect(-padX, wallTopY, padX + 140, wallH);

  const rightShade = ctx.createLinearGradient(W, 0, W - 140, 0);
  rightShade.addColorStop(0, isNight ? 'rgba(20, 26, 40, 0.34)' : 'rgba(92, 80, 66, 0.20)');
  rightShade.addColorStop(1, 'rgba(92, 80, 66, 0)');
  ctx.fillStyle = rightShade;
  ctx.fillRect(W - 140, wallTopY, padX + 140, wallH);

  const startX = getWindowStartX(W);
  const windowH = windowBottomY - windowTopY;

  for (let i = 0; i < windowCount; i++) {
    const wx = startX + i * (windowWidth + windowGap);
    const cx = wx + windowWidth * 0.5;

    // Fluorescent ceiling box directly above each window (stronger glow at night)
    const fx = cx - 26;
    const fy = wallTopY + 1;
    const fw = 52;
    const fh = 11;

    const flGlow = ctx.createRadialGradient(cx, fy + fh + 2, 4, cx, fy + fh + 8, isNight ? 84 : 56);
    flGlow.addColorStop(0, isNight ? 'rgba(255, 252, 224, 0.78)' : 'rgba(255, 253, 236, 0.42)');
    flGlow.addColorStop(0.55, isNight ? 'rgba(255, 245, 200, 0.24)' : 'rgba(255, 248, 215, 0.12)');
    flGlow.addColorStop(1, 'rgba(255, 248, 215, 0)');
    ctx.fillStyle = flGlow;
    ctx.beginPath();
    ctx.arc(cx, fy + fh + 6, isNight ? 84 : 56, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isNight ? '#5C6473' : '#7E7A72';
    ctx.fillRect(fx, fy, fw, fh);
    ctx.fillStyle = '#FFFDF4';
    ctx.fillRect(fx + 3, fy + 4, fw - 6, fh - 5);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(fx, fy, fw, fh);

    // Transparent cutout exposing Layer 0 parallax sky & campus panorama
    ctx.clearRect(wx, windowTopY, windowWidth, windowH);

    // Subtle glass specular diagonal sheen
    ctx.save();
    ctx.beginPath();
    ctx.rect(wx, windowTopY, windowWidth, windowH);
    ctx.clip();
    ctx.fillStyle = isSunset ? 'rgba(255, 228, 178, 0.16)' : 'rgba(255, 255, 250, 0.14)';
    ctx.beginPath();
    ctx.moveTo(wx + 18, windowTopY);
    ctx.lineTo(wx + 48, windowTopY);
    ctx.lineTo(wx - 12, windowBottomY);
    ctx.lineTo(wx - 42, windowBottomY);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(wx + 112, windowTopY);
    ctx.lineTo(wx + 132, windowTopY);
    ctx.lineTo(wx + 72, windowBottomY);
    ctx.lineTo(wx + 52, windowBottomY);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = isNight ? '#444C5C' : '#56605A';
    ctx.lineWidth = 5;
    ctx.strokeRect(wx + 1.5, windowTopY + 1.5, windowWidth - 3, windowH - 3);

    const midX = wx + windowWidth * 0.5;
    const midY = windowTopY + windowH * 0.52;

    // 2x2 Mullions (4 panes per window)
    ctx.fillStyle = isNight ? '#596170' : '#7C857D';
    ctx.fillRect(midX - 2.5, windowTopY + 2, 5, windowH - 4);
    ctx.fillStyle = isNight ? '#7F8896' : '#A8B0A7';
    ctx.fillRect(midX - 1.5, windowTopY + 2, 1.8, windowH - 4);

    ctx.fillStyle = isNight ? '#596170' : '#7C857D';
    ctx.fillRect(wx + 2, midY - 2.5, windowWidth - 4, 5);
    ctx.fillStyle = isNight ? '#7F8896' : '#A8B0A7';
    ctx.fillRect(wx + 2, midY - 2, windowWidth - 4, 1.8);

    // Pleated crimson-red curtain valance across top inside edge of each window in 'sunny_arena'
    if (isSunny) {
      const valH = 14;
      ctx.fillStyle = '#B83C34';
      ctx.fillRect(wx + 3, windowTopY + 3, windowWidth - 6, valH);
      ctx.fillStyle = '#8F2923';
      for (let px = wx + 8; px < wx + windowWidth - 10; px += 12) {
        ctx.fillRect(px, windowTopY + 3, 4.5, valH);
      }
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(wx + 3, windowTopY + 3, windowWidth - 6, valH);
    }

    ctx.strokeStyle = isNight ? '#565E6E' : '#778078';
    ctx.lineWidth = 4.5;
    ctx.strokeRect(wx - 2.5, windowTopY - 2.5, windowWidth + 5, windowH + 5);

    ctx.fillStyle = isNight ? '#828A99' : '#B8B3A6';
    ctx.fillRect(wx - 5, windowBottomY + 2, windowWidth + 10, 4);

    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(wx - 4.5, windowTopY - 4.5, windowWidth + 9, windowH + 10);
    ctx.strokeRect(wx + 2, windowTopY + 2, windowWidth - 4, windowH - 4);
  }
}

function paintBalconyStructure(
  ctx: CanvasRenderingContext2D,
  W: number,
  balconyDeckY: number,
  balconyTrimBottomY: number,
  padX: number,
  variant: SchoolGym25dVariant
): void {
  const isNight = variant === 'night_court';
  ctx.fillStyle = isNight ? '#7F8694' : '#B4AA98';
  ctx.fillRect(-padX, balconyDeckY - 12, W + padX * 2, 12);
  ctx.strokeStyle = 'rgba(72, 58, 44, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-padX, balconyDeckY - 12);
  ctx.lineTo(W + padX, balconyDeckY - 12);
  ctx.stroke();

  const fasciaGrad = ctx.createLinearGradient(0, balconyDeckY, 0, balconyTrimBottomY);
  if (isNight) {
    fasciaGrad.addColorStop(0, '#7B5530');
    fasciaGrad.addColorStop(0.55, '#664525');
    fasciaGrad.addColorStop(1, '#4E341A');
  } else {
    fasciaGrad.addColorStop(0, '#A5713E');
    fasciaGrad.addColorStop(0.55, '#8B5B2E');
    fasciaGrad.addColorStop(1, '#6E4622');
  }
  ctx.fillStyle = fasciaGrad;
  ctx.fillRect(-padX, balconyDeckY, W + padX * 2, balconyTrimBottomY - balconyDeckY);

  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-padX, balconyDeckY);
  ctx.lineTo(W + padX, balconyDeckY);
  ctx.moveTo(-padX, balconyTrimBottomY);
  ctx.lineTo(W + padX, balconyTrimBottomY);
  ctx.stroke();
}

function paintWoodWainscotingAndProps(
  ctx: CanvasRenderingContext2D,
  W: number,
  topY: number,
  horizonY: number,
  padX: number,
  variant: SchoolGym25dVariant
): void {
  const isNight = variant === 'night_court';
  const isSunset = variant === 'gym_sunset';
  const isSunny = variant === 'sunny_arena';
  const wallH = horizonY - topY;

  const woodGrad = ctx.createLinearGradient(0, topY, 0, horizonY);
  if (isNight) {
    woodGrad.addColorStop(0, '#966535');
    woodGrad.addColorStop(0.24, '#A4723D');
    woodGrad.addColorStop(0.76, '#936232');
    woodGrad.addColorStop(1, '#7D5128');
  } else if (isSunset) {
    woodGrad.addColorStop(0, '#B9783E');
    woodGrad.addColorStop(0.24, '#C88547');
    woodGrad.addColorStop(0.76, '#B8763C');
    woodGrad.addColorStop(1, '#A46530');
  } else {
    woodGrad.addColorStop(0, '#C28748');
    woodGrad.addColorStop(0.24, '#CF9454');
    woodGrad.addColorStop(0.76, '#BF8345');
    woodGrad.addColorStop(1, '#AD7238');
  }
  ctx.fillStyle = woodGrad;
  ctx.fillRect(-padX, topY, W + padX * 2, wallH);

  const plankW = 18;
  for (let px = -padX; px < W + padX; px += plankW) {
    const hash = Math.abs(Math.floor(px * 31) % 7);
    if (hash === 0 || hash === 3) {
      ctx.fillStyle = 'rgba(255, 232, 186, 0.08)';
      ctx.fillRect(px, topY, plankW, wallH);
    } else if (hash === 2 || hash === 5) {
      ctx.fillStyle = 'rgba(92, 52, 20, 0.07)';
      ctx.fillRect(px, topY, plankW, wallH);
    }
  }
  ctx.strokeStyle = 'rgba(112, 68, 28, 0.36)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let px = -padX; px < W + padX; px += plankW) {
    ctx.moveTo(px, topY);
    ctx.lineTo(px, horizonY);
  }
  ctx.stroke();

  const overhangGrad = ctx.createLinearGradient(0, topY, 0, topY + 18);
  overhangGrad.addColorStop(0, 'rgba(66, 38, 16, 0.34)');
  overhangGrad.addColorStop(1, 'rgba(66, 38, 16, 0)');
  ctx.fillStyle = overhangGrad;
  ctx.fillRect(-padX, topY, W + padX * 2, 18);

  ctx.fillStyle = '#84542A';
  ctx.fillRect(-padX, horizonY - 6, W + padX * 2, 6);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-padX, horizonY);
  ctx.lineTo(W + padX, horizonY);
  ctx.stroke();

  // 4 Double Gym Doors (crimson red for sunny_arena, muted sage-green otherwise)
  const doorPositions = [-12, 152, 1002, 1166];
  const doorW = 124;
  const doorH = 92;
  const doorY = horizonY - doorH;

  for (let i = 0; i < doorPositions.length; i++) {
    const dx = doorPositions[i];

    ctx.fillStyle = 'rgba(64, 38, 18, 0.22)';
    ctx.fillRect(dx + 4, doorY + 4, doorW, doorH);

    ctx.fillStyle = isSunny ? '#7D302A' : isNight ? '#3E554B' : '#4B695B';
    ctx.fillRect(dx, doorY, doorW, doorH);

    const leafGrad = ctx.createLinearGradient(0, doorY + 5, 0, horizonY);
    if (isSunny) {
      leafGrad.addColorStop(0, '#B04D44');
      leafGrad.addColorStop(0.5, '#9B3F37');
      leafGrad.addColorStop(1, '#84342D');
    } else if (isNight) {
      leafGrad.addColorStop(0, '#5F846F');
      leafGrad.addColorStop(0.5, '#4F725E');
      leafGrad.addColorStop(1, '#41614E');
    } else {
      leafGrad.addColorStop(0, '#78A58B');
      leafGrad.addColorStop(0.5, '#679379');
      leafGrad.addColorStop(1, '#588269');
    }
    ctx.fillStyle = leafGrad;
    ctx.fillRect(dx + 5, doorY + 5, doorW - 10, doorH - 6);

    ctx.fillStyle = isSunny ? 'rgba(255, 224, 212, 0.14)' : 'rgba(222, 246, 232, 0.16)';
    ctx.fillRect(dx + 7, doorY + 7, (doorW - 16) * 0.5, 4);
    ctx.fillRect(dx + doorW * 0.5 + 1, doorY + 7, (doorW - 16) * 0.5, 4);

    const midX = dx + doorW * 0.5;
    ctx.strokeStyle = isSunny ? '#6A2722' : '#3C5447';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(midX, doorY + 5);
    ctx.lineTo(midX, horizonY - 1);
    ctx.stroke();

    const handleY = doorY + doorH * 0.48;
    for (const hx of [midX - 9, midX + 5]) {
      ctx.fillStyle = '#BCC8C0';
      ctx.fillRect(hx, handleY, 4, 15);
      ctx.fillStyle = '#E8F2EC';
      ctx.fillRect(hx + 0.8, handleY + 1, 1.5, 13);
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(hx, handleY, 4, 15);
    }

    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(dx, doorY, doorW, doorH);
    ctx.lineWidth = 1.1;
    ctx.strokeRect(dx + 5, doorY + 5, doorW - 10, doorH - 6);

    // Glowing green [EXIT] signs above the two inner double doors in sunny_arena
    if (isSunny && (i === 1 || i === 2)) {
      paintExitSign(ctx, midX, doorY - 12);
    }
  }

  // Cones on sunset / night / sunny variants per reference illustrations
  if (isSunset || isNight || isSunny) {
    paintTrafficCone(ctx, 298, horizonY, 0.96);
  }
  if (isNight || isSunny) {
    paintTrafficCone(ctx, 742, horizonY, 0.96);
  }

  paintGymBench(ctx, 326, horizonY, 152, '#E87363', '#C95445', isSunset || isSunny);
  paintGymBench(ctx, 846, horizonY, 152, '#537BD1', '#3B5EA8', false);
  paintVolleyballCart(ctx, 504, horizonY - 34);
}

export function paintExitSign(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  const w = 22;
  const h = 11;
  ctx.fillStyle = '#2B7A4B';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.2;
  ctx.fillRect(cx - w * 0.5, cy - h * 0.5, w, h);
  ctx.strokeRect(cx - w * 0.5, cy - h * 0.5, w, h);
  ctx.fillStyle = '#F7FFF9';
  ctx.fillRect(cx - 6, cy - 2.5, 6, 5);
  ctx.fillRect(cx + 2, cy - 1.5, 4.5, 3);
}

export function paintTrafficCone(
  ctx: CanvasRenderingContext2D,
  x: number,
  horizonY: number,
  scale: number = 1
): void {
  ctx.save();
  ctx.translate(x, horizonY);
  ctx.scale(scale, scale);

  ctx.fillStyle = 'rgba(72, 42, 18, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 3, 12, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#BA3B2E';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(-10, -2, 20, 5, 1.5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#E05442';
  ctx.beginPath();
  ctx.moveTo(-7, -2);
  ctx.lineTo(-2.5, -24);
  ctx.lineTo(2.5, -24);
  ctx.lineTo(7, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#F7E7DA';
  ctx.beginPath();
  ctx.moveTo(-4.8, -11);
  ctx.lineTo(4.8, -11);
  ctx.lineTo(3.9, -15.5);
  ctx.lineTo(-3.9, -15.5);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

export function paintGymBench(
  ctx: CanvasRenderingContext2D,
  bx: number,
  horizonY: number,
  bw: number,
  towelColor: string,
  towelShadow: string,
  withDuffelBag: boolean = false
): void {
  const seatY = horizonY - 18;

  ctx.fillStyle = 'rgba(72, 42, 18, 0.28)';
  ctx.beginPath();
  ctx.ellipse(bx + bw * 0.5, horizonY + 4, bw * 0.52, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#8F5B2D';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.4;
  ctx.fillRect(bx + 12, seatY + 7, 8, 16);
  ctx.strokeRect(bx + 12, seatY + 7, 8, 16);
  ctx.fillRect(bx + bw - 20, seatY + 7, 8, 16);
  ctx.strokeRect(bx + bw - 20, seatY + 7, 8, 16);

  ctx.fillStyle = '#9D6635';
  ctx.fillRect(bx + 20, seatY + 13, bw - 40, 4);
  ctx.strokeRect(bx + 20, seatY + 13, bw - 40, 4);

  ctx.fillStyle = '#D59B58';
  ctx.beginPath();
  ctx.moveTo(bx + 4, seatY);
  ctx.lineTo(bx + bw - 4, seatY);
  ctx.lineTo(bx + bw, seatY + 5);
  ctx.lineTo(bx, seatY + 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#AE7239';
  ctx.fillRect(bx, seatY + 5, bw, 5);
  ctx.strokeRect(bx, seatY + 5, bw, 5);

  const tx = bx + 24;
  ctx.fillStyle = towelColor;
  ctx.beginPath();
  ctx.roundRect(tx, seatY - 3, 24, 9, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = towelShadow;
  ctx.fillRect(tx + 2, seatY + 4, 20, 6);
  ctx.strokeRect(tx + 2, seatY + 4, 20, 6);

  if (withDuffelBag) {
    const bagX = bx + 64;
    ctx.fillStyle = '#404854';
    ctx.beginPath();
    ctx.roundRect(bagX, seatY - 12, 30, 14, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#6A7586';
    ctx.fillRect(bagX + 4, seatY - 9, 22, 3);
    ctx.strokeStyle = '#2B313B';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(bagX + 15, seatY - 12, 5.5, Math.PI, 0);
    ctx.stroke();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.4;
  }

  const drawBottle = (x: number, body: string, cap: string) => {
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.roundRect(x, seatY - 12, 7.5, 13, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = cap;
    ctx.fillRect(x + 1.5, seatY - 15, 4.5, 3.5);
    ctx.strokeRect(x + 1.5, seatY - 15, 4.5, 3.5);
  };
  drawBottle(bx + bw - 42, '#F7F5EE', '#7E8A96');
  drawBottle(bx + bw - 30, '#4A96D9', '#2E6299');
}

export function paintVolleyballCart(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.translate(x, y);

  ctx.fillStyle = 'rgba(72, 42, 18, 0.26)';
  ctx.beginPath();
  ctx.ellipse(17, 38, 20, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#535C68';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(3, 2);
  ctx.lineTo(3, 35);
  ctx.moveTo(31, 2);
  ctx.lineTo(31, 35);
  ctx.moveTo(4, 22);
  ctx.lineTo(30, 32);
  ctx.moveTo(30, 22);
  ctx.lineTo(4, 32);
  ctx.stroke();

  ctx.fillStyle = '#333840';
  for (const wx of [3, 11, 23, 31]) {
    ctx.beginPath();
    ctx.arc(wx, 36.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const drawMiniBall = (bx: number, by: number, tint: string) => {
    ctx.fillStyle = tint;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(bx, by, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(58, 92, 168, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(bx - 1.5, by, 5, -0.7, 0.9);
    ctx.stroke();
  };
  drawMiniBall(17, 1, '#FFFDF5');
  drawMiniBall(10, 3, '#F6C945');
  drawMiniBall(24, 3, '#F6C945');

  ctx.fillStyle = '#4B75C7';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(1, 3, 32, 22, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#385DA8';
  ctx.fillRect(2, 16, 30, 8);
  ctx.strokeStyle = '#6E96E0';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(3, 5);
  ctx.lineTo(31, 5);
  ctx.stroke();

  ctx.restore();
}

function paintHardwoodFloorAndCourt(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  floorY: number,
  horizonY: number,
  padX: number,
  padBottom: number,
  variant: SchoolGym25dVariant
): void {
  const isNight = variant === 'night_court';
  const isSunset = variant === 'gym_sunset';
  const isSunny = variant === 'sunny_arena';
  const totalSpan = H - horizonY + padBottom;
  const vpX = W * 0.5;
  const vpY = 232;

  const floorGrad = ctx.createLinearGradient(0, horizonY, 0, H + padBottom);
  if (isSunset) {
    floorGrad.addColorStop(0, '#A96A32');
    floorGrad.addColorStop(0.18, '#C68240');
    floorGrad.addColorStop(0.52, '#DC974E');
    floorGrad.addColorStop(0.84, '#C67F3C');
    floorGrad.addColorStop(1, '#AE6C30');
  } else if (isNight) {
    floorGrad.addColorStop(0, '#9E6834');
    floorGrad.addColorStop(0.18, '#B87B3E');
    floorGrad.addColorStop(0.52, '#CC8E4A');
    floorGrad.addColorStop(0.84, '#B5773A');
    floorGrad.addColorStop(1, '#9E642E');
  } else {
    floorGrad.addColorStop(0, '#B5783A');
    floorGrad.addColorStop(0.18, '#CF8F49');
    floorGrad.addColorStop(0.52, '#E0A257');
    floorGrad.addColorStop(0.84, '#CC8841');
    floorGrad.addColorStop(1, '#B87635');
  }
  ctx.fillStyle = floorGrad;
  ctx.fillRect(-padX, horizonY, W + padX * 2, totalSpan);

  ctx.save();
  ctx.beginPath();
  ctx.rect(-padX, horizonY, W + padX * 2, totalSpan);
  ctx.clip();

  const rows = 15;
  for (let r = 0; r < rows; r++) {
    const t0 = r / rows;
    const t1 = (r + 1) / rows;
    const y0 = horizonY + Math.pow(t0, 1.24) * totalSpan;
    const y1 = horizonY + Math.pow(t1, 1.24) * totalSpan;

    if (r % 2 === 0) {
      ctx.fillStyle = 'rgba(255, 224, 168, 0.085)';
      ctx.fillRect(-padX, y0, W + padX * 2, y1 - y0);
    } else if (r % 3 === 1) {
      ctx.fillStyle = 'rgba(128, 70, 22, 0.055)';
      ctx.fillRect(-padX, y0, W + padX * 2, y1 - y0);
    }

    ctx.strokeStyle = 'rgba(130, 74, 28, 0.27)';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(-padX, y0);
    ctx.lineTo(W + padX, y0);
    ctx.stroke();

    const step = 74 + r * 7;
    const offset = -padX + ((r * 53) % step);
    const scale0 = (y0 - vpY) / (horizonY - vpY);
    const scale1 = (y1 - vpY) / (horizonY - vpY);

    let boardIdx = 0;
    for (let sx = offset; sx < W + padX; sx += step) {
      const hash = (r * 13 + boardIdx * 7) % 5;
      if (hash === 0 || hash === 3) {
        const x0L = vpX + (sx - vpX) * scale0;
        const x0R = vpX + (sx + step - vpX) * scale0;
        const x1L = vpX + (sx - vpX) * scale1;
        const x1R = vpX + (sx + step - vpX) * scale1;
        ctx.fillStyle =
          hash === 0 ? 'rgba(255, 232, 178, 0.095)' : 'rgba(136, 74, 24, 0.065)';
        ctx.beginPath();
        ctx.moveTo(x0L, y0);
        ctx.lineTo(x0R, y0);
        ctx.lineTo(x1R, y1);
        ctx.lineTo(x1L, y1);
        ctx.closePath();
        ctx.fill();
      }
      boardIdx++;
    }

    ctx.strokeStyle = 'rgba(120, 68, 24, 0.24)';
    ctx.beginPath();
    for (let sx = offset; sx < W + padX; sx += step) {
      ctx.moveTo(vpX + (sx - vpX) * scale0, y0);
      ctx.lineTo(vpX + (sx - vpX) * scale1, y1);
    }
    ctx.stroke();
  }

  // Long perspective wood strips converging toward vanishing point
  ctx.strokeStyle = 'rgba(126, 72, 26, 0.23)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  const bottomY = H + padBottom;
  const bottomScale = (bottomY - vpY) / (horizonY - vpY);
  for (let hx = -padX - 60; hx <= W + padX + 60; hx += 44) {
    ctx.moveTo(hx, horizonY);
    ctx.lineTo(vpX + (hx - vpX) * bottomScale, bottomY);
  }
  ctx.stroke();

  // Architectural bounce & door/bench/cart floor reflections
  const wallBounce = ctx.createLinearGradient(0, horizonY, 0, horizonY + 62);
  wallBounce.addColorStop(0, 'rgba(92, 54, 22, 0.24)');
  wallBounce.addColorStop(0.35, 'rgba(164, 108, 48, 0.09)');
  wallBounce.addColorStop(1, 'rgba(164, 108, 48, 0)');
  ctx.fillStyle = wallBounce;
  ctx.fillRect(-padX, horizonY, W + padX * 2, 62);

  const doorPositions = [-12, 152, 1002, 1166];
  const doorTint = isSunny ? '156, 62, 54' : '80, 134, 104';
  for (let i = 0; i < doorPositions.length; i++) {
    const dx = doorPositions[i];
    const reflGrad = ctx.createLinearGradient(0, horizonY, 0, horizonY + 96);
    reflGrad.addColorStop(0, `rgba(${doorTint}, 0.26)`);
    reflGrad.addColorStop(0.55, `rgba(${doorTint}, 0.10)`);
    reflGrad.addColorStop(1, `rgba(${doorTint}, 0)`);
    ctx.fillStyle = reflGrad;
    ctx.fillRect(dx + 4, horizonY, 116, 96);
  }

  for (const bx of [328, 848]) {
    const bRefl = ctx.createLinearGradient(0, horizonY, 0, horizonY + 38);
    bRefl.addColorStop(0, 'rgba(104, 62, 26, 0.18)');
    bRefl.addColorStop(1, 'rgba(104, 62, 26, 0)');
    ctx.fillStyle = bRefl;
    ctx.fillRect(bx, horizonY, 148, 38);
  }
  const cartRefl = ctx.createLinearGradient(0, horizonY, 0, horizonY + 36);
  cartRefl.addColorStop(0, 'rgba(58, 96, 174, 0.18)');
  cartRefl.addColorStop(1, 'rgba(58, 96, 174, 0)');
  ctx.fillStyle = cartRefl;
  ctx.fillRect(506, horizonY, 32, 36);

  // Soft oval ceiling-lamp specular highlights on glossy hardwood floor
  const lampReflXs = [356, 546, 734, 924];
  const sheenColor = isSunset ? '255, 224, 158' : isNight ? '255, 246, 198' : '255, 250, 220';
  const sheenMid = isSunset ? '255, 194, 118' : isNight ? '255, 232, 162' : '255, 240, 188';
  for (let i = 0; i < lampReflXs.length; i++) {
    ctx.save();
    ctx.translate(lampReflXs[i], 556);
    ctx.scale(1, 0.27);
    const outerSheen = ctx.createRadialGradient(0, 0, 10, 0, 0, 132);
    outerSheen.addColorStop(0, `rgba(${sheenColor}, ${isNight ? 0.60 : 0.52})`);
    outerSheen.addColorStop(0.42, `rgba(${sheenMid}, ${isNight ? 0.28 : 0.24})`);
    outerSheen.addColorStop(1, `rgba(${sheenMid}, 0)`);
    ctx.fillStyle = outerSheen;
    ctx.beginPath();
    ctx.arc(0, 0, 132, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();

  paintPerspectiveCourtLines(
    ctx,
    floorY,
    isNight ? 'rgba(255, 234, 178, 0.07)' : 'rgba(255, 236, 188, 0.10)'
  );
}

export function paintPerspectiveCourtLines(
  ctx: CanvasRenderingContext2D,
  floorY: number,
  courtTint: string = 'rgba(255, 236, 188, 0.10)'
): void {
  const { leftBoundX, rightBoundX, netX, attackLineOffset } = CONFIG.court;
  const { backLineY, frontLineY, backLeftX, backRightX } = SUNLIT_GYM_LAYOUT;

  const tFloor = (floorY - backLineY) / (frontLineY - backLineY);
  const frontLeftX = backLeftX + (leftBoundX - backLeftX) / tFloor;
  const frontRightX = backRightX + (rightBoundX - backRightX) / tFloor;

  const halfFloor = netX - leftBoundX;
  const scaleBack = (netX - backLeftX) / halfFloor;
  const scaleFront = (netX - frontLeftX) / halfFloor;

  const leftAtkBackX = netX - attackLineOffset * scaleBack;
  const leftAtkFrontX = netX - attackLineOffset * scaleFront;
  const rightAtkBackX = netX + attackLineOffset * scaleBack;
  const rightAtkFrontX = netX + attackLineOffset * scaleFront;

  ctx.fillStyle = courtTint;
  ctx.beginPath();
  ctx.moveTo(backLeftX, backLineY);
  ctx.lineTo(backRightX, backLineY);
  ctx.lineTo(frontRightX, frontLineY);
  ctx.lineTo(frontLeftX, frontLineY);
  ctx.closePath();
  ctx.fill();

  ctx.save();
  ctx.strokeStyle = 'rgba(255, 253, 245, 0.94)';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'butt';

  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(backLeftX, backLineY);
  ctx.lineTo(backRightX, backLineY);
  ctx.stroke();

  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(backLeftX, backLineY);
  ctx.lineTo(frontLeftX, frontLineY);
  ctx.moveTo(backRightX, backLineY);
  ctx.lineTo(frontRightX, frontLineY);
  ctx.moveTo(netX, backLineY);
  ctx.lineTo(netX, frontLineY);
  ctx.moveTo(leftAtkBackX, backLineY);
  ctx.lineTo(leftAtkFrontX, frontLineY);
  ctx.moveTo(rightAtkBackX, backLineY);
  ctx.lineTo(rightAtkFrontX, frontLineY);
  ctx.stroke();

  ctx.lineWidth = 4.8;
  ctx.beginPath();
  ctx.moveTo(frontLeftX - 1.5, frontLineY);
  ctx.lineTo(frontRightX + 1.5, frontLineY);
  ctx.stroke();

  const drawDashedExt = (x1: number, y1: number, x2: number, y2: number, lw: number) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 1) return;
    const ux = dx / len;
    const uy = dy / len;
    ctx.lineWidth = lw;
    ctx.beginPath();
    for (let d = 0; d < 3; d++) {
      const start = 7 + d * 12;
      const end = start + 6.5;
      ctx.moveTo(x1 + ux * start, y1 + uy * start);
      ctx.lineTo(x1 + ux * end, y1 + uy * end);
    }
    ctx.stroke();
  };

  drawDashedExt(
    leftAtkFrontX,
    frontLineY,
    leftAtkFrontX + (leftAtkFrontX - leftAtkBackX),
    frontLineY + (frontLineY - backLineY),
    4.0
  );
  drawDashedExt(
    rightAtkFrontX,
    frontLineY,
    rightAtkFrontX + (rightAtkFrontX - rightAtkBackX),
    frontLineY + (frontLineY - backLineY),
    4.0
  );
  drawDashedExt(
    leftAtkBackX,
    backLineY,
    leftAtkBackX - (leftAtkFrontX - leftAtkBackX),
    backLineY - (frontLineY - backLineY),
    2.8
  );
  drawDashedExt(
    rightAtkBackX,
    backLineY,
    rightAtkBackX - (rightAtkFrontX - rightAtkBackX),
    backLineY - (frontLineY - backLineY),
    2.8
  );

  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(frontLeftX - 24, frontLineY);
  ctx.lineTo(frontLeftX - 12, frontLineY);
  ctx.moveTo(frontRightX + 12, frontLineY);
  ctx.lineTo(frontRightX + 24, frontLineY);
  ctx.stroke();

  ctx.restore();
}

/**
 * Layer 2b (Offscreen Cached):
 * Diagonal sunlight shafts (morning/sunset/sunny) or overhead fluorescent floodlight cones (night_court).
 */
export function paintSunlitGymSunBeams(
  ctx: CanvasRenderingContext2D,
  W: number,
  floorY: number,
  variant: SchoolGym25dVariant = 'gym_morning'
): void {
  const { windowTopY, windowBottomY, windowCount, windowWidth, windowGap } = SUNLIT_GYM_LAYOUT;
  const startX = getWindowStartX(W);
  const beamEndY = floorY + 56;

  if (variant === 'night_court') {
    for (let i = 0; i < windowCount; i++) {
      const wx = startX + i * (windowWidth + windowGap);
      const cx = wx + windowWidth * 0.5;
      const topY = 120;
      const spreadX = (cx - W * 0.5) * 0.08;

      const coneGrad = ctx.createLinearGradient(cx, topY, cx + spreadX, beamEndY - 30);
      coneGrad.addColorStop(0, 'rgba(255, 250, 224, 0.24)');
      coneGrad.addColorStop(0.35, 'rgba(232, 240, 255, 0.14)');
      coneGrad.addColorStop(0.75, 'rgba(210, 232, 255, 0.05)');
      coneGrad.addColorStop(1, 'rgba(200, 226, 255, 0)');
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(cx - 24, topY);
      ctx.lineTo(cx + 24, topY);
      ctx.lineTo(cx + spreadX + 128, beamEndY - 12);
      ctx.lineTo(cx + spreadX - 128, beamEndY - 12);
      ctx.closePath();
      ctx.fill();
    }
    return;
  }

  const isSunset = variant === 'gym_sunset';
  const slantShift = isSunset ? 255 : 205;

  for (let i = 0; i < windowCount; i++) {
    const wx = startX + i * (windowWidth + windowGap);

    const beamGrad = ctx.createLinearGradient(
      wx + 20,
      windowTopY + 30,
      wx + slantShift + 80,
      beamEndY
    );
    if (isSunset) {
      beamGrad.addColorStop(0, 'rgba(255, 204, 128, 0.26)');
      beamGrad.addColorStop(0.35, 'rgba(255, 162, 82, 0.18)');
      beamGrad.addColorStop(0.74, 'rgba(255, 128, 56, 0.09)');
      beamGrad.addColorStop(1, 'rgba(255, 110, 44, 0)');
    } else {
      beamGrad.addColorStop(0, 'rgba(255, 251, 228, 0.24)');
      beamGrad.addColorStop(0.32, 'rgba(255, 246, 208, 0.18)');
      beamGrad.addColorStop(0.72, 'rgba(255, 238, 184, 0.09)');
      beamGrad.addColorStop(1, 'rgba(255, 235, 172, 0)');
    }
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(wx + 2, windowBottomY - 26);
    ctx.lineTo(wx + windowWidth - 2, windowTopY + 24);
    ctx.lineTo(wx + windowWidth + slantShift + 24, beamEndY);
    ctx.lineTo(wx + slantShift - 36, beamEndY);
    ctx.closePath();
    ctx.fill();

    const coreGrad = ctx.createLinearGradient(
      wx + 40,
      windowBottomY,
      wx + slantShift + 50,
      beamEndY - 30
    );
    if (isSunset) {
      coreGrad.addColorStop(0, 'rgba(255, 228, 162, 0.18)');
      coreGrad.addColorStop(0.55, 'rgba(255, 178, 96, 0.08)');
      coreGrad.addColorStop(1, 'rgba(255, 138, 68, 0)');
    } else {
      coreGrad.addColorStop(0, 'rgba(255, 253, 236, 0.17)');
      coreGrad.addColorStop(0.55, 'rgba(255, 246, 206, 0.08)');
      coreGrad.addColorStop(1, 'rgba(255, 242, 194, 0)');
    }
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.moveTo(wx + 32, windowBottomY - 12);
    ctx.lineTo(wx + windowWidth - 24, windowBottomY - 24);
    ctx.lineTo(wx + windowWidth + slantShift - 20, beamEndY - 14);
    ctx.lineTo(wx + slantShift + 12, beamEndY - 14);
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * Live Layer 2 (60Hz, Zero-GC):
 * 32 cheering anime spectators behind the vertical-bar metallic railing,
 * plus the centered round analog wall clock and flanking Red / Blue 'T' team banners.
 */
export function drawSunlitGymSpectatorsAndRailing(
  ctx: CanvasRenderingContext2D,
  W: number,
  animTime: number,
  cheerTimer: number,
  variant: SchoolGym25dVariant = 'gym_morning'
): void {
  const { balconyRailTopY, balconyDeckY } = SUNLIT_GYM_LAYOUT;
  const cheering = cheerTimer > 0;
  const bobSpeed = cheering ? 12.2 : 2.3;
  const bobAmp = cheering ? 4.2 : 0.9;

  ctx.save();

  if (!isLegacyBakedCrowdSuppressed()) {
    for (let i = 0; i < SUNLIT_SPECTATORS.length; i++) {
    const sp = SUNLIT_SPECTATORS[i];
    const s = sp.scale;
    const bob = Math.abs(Math.sin(animTime * bobSpeed + sp.phase)) * bobAmp;
    const baseFeetY = balconyDeckY - 1;
    const torsoTopY = (sp.seated ? balconyDeckY - 34 : balconyDeckY - 47) - bob;

    ctx.fillStyle = sp.seated ? '#485060' : '#3C4556';
    ctx.fillRect(sp.x - 5.2 * s, torsoTopY + 19 * s, 4.3 * s, baseFeetY - (torsoTopY + 19 * s));
    ctx.fillRect(sp.x + 1.0 * s, torsoTopY + 19 * s, 4.3 * s, baseFeetY - (torsoTopY + 19 * s));

    ctx.fillStyle = sp.shirtColor;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.roundRect(sp.x - 7.8 * s, torsoTopY, 15.6 * s, 21 * s, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = sp.shirtShadow;
    ctx.fillRect(sp.x + 2.4 * s, torsoTopY + 2 * s, 4.8 * s, 17.5 * s);
    ctx.fillStyle = '#FFFDF8';
    ctx.beginPath();
    ctx.moveTo(sp.x - 2.6 * s, torsoTopY + 0.5);
    ctx.lineTo(sp.x + 2.6 * s, torsoTopY + 0.5);
    ctx.lineTo(sp.x, torsoTopY + 4.8 * s);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#EBC5A8';
    ctx.fillRect(sp.x - 2.1 * s, torsoTopY - 3.2 * s, 4.2 * s, 3.8 * s);

    const headY = torsoTopY - 7.2 * s;
    ctx.fillStyle = '#F9DAC2';
    ctx.beginPath();
    ctx.arc(sp.x, headY, 5.9 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.arc(sp.x - 2.0 * s, headY + 0.6 * s, 0.85 * s, 0, Math.PI * 2);
    ctx.arc(sp.x + 2.0 * s, headY + 0.6 * s, 0.85 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = sp.hairColor;
    ctx.beginPath();
    ctx.arc(sp.x, headY - 1.2 * s, 6.4 * s, Math.PI * 0.96, Math.PI * 0.04, false);
    if (sp.hairStyle === 1) {
      ctx.lineTo(sp.x + 6.5 * s, headY + 5.8 * s);
      ctx.lineTo(sp.x + 3.8 * s, headY + 4.8 * s);
      ctx.lineTo(sp.x + 3.8 * s, headY - 1.2 * s);
      ctx.lineTo(sp.x - 3.8 * s, headY - 1.2 * s);
      ctx.lineTo(sp.x - 3.8 * s, headY + 4.8 * s);
      ctx.lineTo(sp.x - 6.5 * s, headY + 5.8 * s);
    } else if (sp.hairStyle === 2) {
      ctx.lineTo(sp.x + 6.7 * s, headY + 7.8 * s);
      ctx.lineTo(sp.x + 4.2 * s, headY + 7.8 * s);
      ctx.lineTo(sp.x + 3.4 * s, headY - 1.0 * s);
      ctx.lineTo(sp.x - 3.4 * s, headY - 1.0 * s);
      ctx.lineTo(sp.x - 4.2 * s, headY + 6.8 * s);
      ctx.lineTo(sp.x - 6.5 * s, headY + 6.8 * s);
    } else {
      ctx.lineTo(sp.x + 5.6 * s, headY + 0.4 * s);
      ctx.lineTo(sp.x + 1.8 * s, headY - 2.2 * s);
      ctx.lineTo(sp.x - 0.5 * s, headY + 0.2 * s);
      ctx.lineTo(sp.x - 2.8 * s, headY - 2.0 * s);
      ctx.lineTo(sp.x - 5.6 * s, headY + 0.4 * s);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 250, 232, 0.24)';
    ctx.beginPath();
    ctx.ellipse(sp.x - 1.2 * s, headY - 4.4 * s, 3.0 * s, 1.1 * s, -0.15, 0, Math.PI * 2);
    ctx.fill();

    if (sp.hasFlag || (cheering && i % 3 === 0)) {
      const wave =
        Math.sin(animTime * (cheering ? 14.5 : 3.6) + sp.phase) * (cheering ? 0.42 : 0.16);
      const shoulderX = sp.x + sp.flagSide * 6.8 * s;
      const shoulderY = torsoTopY + 4 * s;

      ctx.save();
      ctx.translate(shoulderX, shoulderY);
      ctx.rotate(wave + sp.flagSide * 0.22);

      ctx.strokeStyle = sp.shirtColor;
      ctx.lineWidth = 3.2 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -13 * s);
      ctx.stroke();

      if (sp.hasFlag) {
        ctx.strokeStyle = '#5C4B42';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, -11 * s);
        ctx.lineTo(0, -26 * s);
        ctx.stroke();

        ctx.fillStyle = sp.flagColor;
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, -26 * s);
        ctx.lineTo(sp.flagSide * 14 * s, -21.2 * s);
        ctx.lineTo(0, -16.5 * s);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
    }
  }

  // Subtle evening shading over balcony deck on night_court
  if (variant === 'night_court') {
    ctx.fillStyle = 'rgba(18, 28, 52, 0.16)';
    ctx.fillRect(-380, balconyRailTopY - 26, W + 760, balconyDeckY - balconyRailTopY + 26);
  }

  const railH = balconyDeckY - balconyRailTopY;
  const railPad = 380;
  ctx.strokeStyle = variant === 'night_court' ? '#5B6270' : '#6E7278';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  for (let rx = -railPad; rx <= W + railPad; rx += 10) {
    ctx.moveTo(rx, balconyRailTopY + 3);
    ctx.lineTo(rx, balconyDeckY);
  }
  ctx.stroke();

  ctx.strokeStyle = 'rgba(218, 224, 232, 0.42)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let rx = -railPad; rx <= W + railPad; rx += 10) {
    ctx.moveTo(rx - 0.8, balconyRailTopY + 3);
    ctx.lineTo(rx - 0.8, balconyDeckY);
  }
  ctx.stroke();

  ctx.fillStyle = variant === 'night_court' ? '#79808E' : '#8F9399';
  ctx.fillRect(-railPad, balconyRailTopY, W + railPad * 2, 4.5);
  ctx.fillStyle = variant === 'night_court' ? '#B2B8C4' : '#C9CDD4';
  ctx.fillRect(-railPad, balconyRailTopY + 0.7, W + railPad * 2, 1.5);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-railPad, balconyRailTopY);
  ctx.lineTo(W + railPad, balconyRailTopY);
  ctx.moveTo(-railPad, balconyRailTopY + 4.5);
  ctx.lineTo(W + railPad, balconyRailTopY + 4.5);
  ctx.stroke();

  const centerX = W * 0.5;

  const drawTeamTBanner = (bx: number, mainCol: string, shadeCol: string) => {
    const bw = 40;
    const bh = railH - 1;
    const by = balconyRailTopY + 1;

    ctx.fillStyle = mainCol;
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = shadeCol;
    ctx.fillRect(bx + bw * 0.62, by, bw * 0.38, bh);

    ctx.fillStyle = '#FFFDF7';
    ctx.fillRect(bx + 4, by + 5, bw - 8, 5.5);
    ctx.fillRect(bx + bw * 0.5 - 3, by + 5, 6, bh - 8);

    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, by, bw, bh);
  };

  drawTeamTBanner(centerX - 108, '#D9493E', '#BA362D');
  drawTeamTBanner(centerX + 68, '#3D68BD', '#2D529B');

  const clockY = balconyRailTopY + railH * 0.52;
  const clockR = 16.5;

  ctx.fillStyle = '#5F4E45';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(centerX, clockY, clockR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFFDF6';
  ctx.beginPath();
  ctx.arc(centerX, clockY, clockR - 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(58, 42, 42, 0.45)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.strokeStyle = '#4A3C36';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (let t = 0; t < 12; t++) {
    const a = (t / 12) * Math.PI * 2;
    const r0 = t % 3 === 0 ? clockR - 6.8 : clockR - 5.4;
    const r1 = clockR - 3.6;
    ctx.moveTo(centerX + Math.cos(a) * r0, clockY + Math.sin(a) * r0);
    ctx.lineTo(centerX + Math.cos(a) * r1, clockY + Math.sin(a) * r1);
  }
  ctx.stroke();

  const baseAngleOffset = variant === 'gym_sunset' ? 0.35 : variant === 'night_court' ? 0.92 : 0;
  const minAngle = -Math.PI * 0.12 + baseAngleOffset + animTime * 0.002;
  const hourAngle = -Math.PI * 0.82 + baseAngleOffset * 0.45;
  ctx.strokeStyle = OUTLINE;
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(centerX, clockY);
  ctx.lineTo(centerX + Math.cos(hourAngle) * 6.8, clockY + Math.sin(hourAngle) * 6.8);
  ctx.stroke();

  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(centerX, clockY);
  ctx.lineTo(centerX + Math.cos(minAngle) * 10.2, clockY + Math.sin(minAngle) * 10.2);
  ctx.stroke();

  ctx.fillStyle = OUTLINE;
  ctx.beginPath();
  ctx.arc(centerX, clockY, 1.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Live Layer 2 (60Hz, Zero-GC):
 * 2.5D wheeled standing mechanical flip scoreboard for 'sunny_arena' showing live scores & sets.
 */
export function drawStandingFlipScoreboard25d(
  ctx: CanvasRenderingContext2D,
  x: number,
  horizonY: number,
  board: Readonly<MatchBoardState> = DEFAULT_MATCH_BOARD_STATE
): void {
  const standW = 62;
  const topY = horizonY - 68;
  const left = x - standW * 0.5;
  const right = x + standW * 0.5;

  ctx.save();

  ctx.fillStyle = 'rgba(72, 42, 18, 0.26)';
  ctx.beginPath();
  ctx.ellipse(x, horizonY + 3.5, 34, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(left + 4, topY + 4);
  ctx.lineTo(left + 4, horizonY);
  ctx.moveTo(right - 4, topY + 4);
  ctx.lineTo(right - 4, horizonY);
  ctx.moveTo(left + 4, horizonY - 12);
  ctx.lineTo(right - 4, horizonY - 12);
  ctx.stroke();

  ctx.strokeStyle = '#9BA4B0';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(left + 4, topY + 4);
  ctx.lineTo(left + 4, horizonY);
  ctx.moveTo(right - 4, topY + 4);
  ctx.lineTo(right - 4, horizonY);
  ctx.moveTo(left + 4, horizonY - 12);
  ctx.lineTo(right - 4, horizonY - 12);
  ctx.stroke();

  ctx.fillStyle = '#363C47';
  for (const wx of [left + 4, left + 12, right - 12, right - 4]) {
    ctx.beginPath();
    ctx.arc(wx, horizonY + 1.5, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#3F6346';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(left, topY, standW, 44, 3);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#2E4934';
  ctx.fillRect(left + 3, topY + 3, standW - 6, 11);
  ctx.fillStyle = '#DDE8D8';
  ctx.fillRect(left + 7, topY + 7.5, 16, 2);
  ctx.fillRect(right - 23, topY + 7.5, 16, 2);

  ctx.fillStyle = '#D5DCE4';
  for (const rx of [left + 12, left + 20, right - 20, right - 12]) {
    ctx.beginPath();
    ctx.arc(rx, topY + 17.5, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  const cardW = 19;
  const cardH = 22;
  const cardY = topY + 18;
  const leftCardX = left + 5;
  const rightCardX = right - 5 - cardW;

  const drawCard = (cx: number, scoreVal: number, isServing: boolean) => {
    ctx.fillStyle = '#FFFDF4';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(cx, cardY, cardW, cardH, 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(58, 42, 42, 0.25)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(cx + 1, cardY + cardH * 0.5);
    ctx.lineTo(cx + cardW - 1, cardY + cardH * 0.5);
    ctx.stroke();

    if (isServing) {
      ctx.fillStyle = '#E0483B';
      ctx.fillRect(cx + 2, cardY + 2, 3.2, 3.2);
    }

    ctx.fillStyle = '#262C36';
    ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(Math.max(0, Math.min(99, scoreVal))), cx + cardW * 0.5, cardY + cardH * 0.54);
  };

  drawCard(leftCardX, board.leftScore, board.servingTeam === 'left');
  drawCard(rightCardX, board.rightScore, board.servingTeam === 'right');

  const setW = 10;
  const setX = x - setW * 0.5;
  ctx.fillStyle = '#F6C945';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1;
  ctx.fillRect(setX, cardY + 4, setW, 13);
  ctx.strokeRect(setX, cardY + 4, setW, 13);
  ctx.fillStyle = '#262C36';
  ctx.font = 'bold 9px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${board.leftSets}-${board.rightSets}`, x, cardY + 11);

  ctx.restore();
}

/**
 * Live Layer 3 (60Hz, Zero-GC):
 * True 2.5D perspective volleyball net preserving exact physics at (netX, netTopY).
 */
export function drawSunlitGymNet25d(
  ctx: CanvasRenderingContext2D,
  flexOffset: number,
  options?: Net25dStyleOptions
): void {
  const {
    backLineY,
    frontLineY,
    netFrontX,
    netBackX,
    netFrontTopY,
    netBackTopY,
    netFrontBottomY,
    netBackBottomY,
  } = SUNLIT_GYM_LAYOUT;

  const frontBaseY = frontLineY + 6;
  const backBaseY = backLineY + 2;
  const clampedFlex = Math.max(-28, Math.min(28, flexOffset));

  const shadowTint = options?.shadowTint ?? 'rgba(72, 42, 18, 0.20)';
  const shadowShiftX = options?.shadowShiftX ?? 42;
  const shadowShiftY = options?.shadowShiftY ?? 24;
  const postPadTop = options?.postPadTop ?? '#4E6FB0';
  const postPadMid = options?.postPadMid ?? '#3A5894';
  const postPadDark = options?.postPadDark ?? '#1E3056';
  const postReflectTint = options?.postReflectTint ?? '38, 60, 108';

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const postRefl = ctx.createLinearGradient(0, frontBaseY, 0, frontBaseY + 38);
  postRefl.addColorStop(0, `rgba(${postReflectTint}, 0.24)`);
  postRefl.addColorStop(0.55, `rgba(${postReflectTint}, 0.08)`);
  postRefl.addColorStop(1, `rgba(${postReflectTint}, 0)`);
  ctx.fillStyle = postRefl;
  ctx.fillRect(netFrontX - 8, frontBaseY, 16, 38);

  ctx.fillStyle = shadowTint;
  ctx.beginPath();
  ctx.moveTo(netFrontX - 4, frontBaseY);
  ctx.lineTo(netBackX - 2, backBaseY);
  ctx.lineTo(netBackX + Math.round(shadowShiftX * 0.67), backBaseY + Math.round(shadowShiftY * 0.55));
  ctx.lineTo(netFrontX + shadowShiftX, frontBaseY + shadowShiftY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(58, 36, 18, 0.30)';
  ctx.beginPath();
  ctx.ellipse(netBackX + 2, backBaseY + 1, 10, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(netFrontX + 3, frontBaseY + 2, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  drawStripedAntenna(ctx, netBackX - 3, netBackTopY + 3, 40, 2.8);

  ctx.fillStyle = '#A7B0BC';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(netBackX - 3.5, netBackTopY - 4, 7, backBaseY - netBackTopY + 4, 2.5);
  ctx.fill();
  ctx.stroke();

  const backPadTopY = netBackBottomY - 22;
  const backPadGrad = ctx.createLinearGradient(netBackX - 6, 0, netBackX + 6, 0);
  backPadGrad.addColorStop(0, postPadTop);
  backPadGrad.addColorStop(0.45, postPadMid);
  backPadGrad.addColorStop(1, postPadDark);
  ctx.fillStyle = backPadGrad;
  ctx.beginPath();
  ctx.roundRect(netBackX - 5.5, backPadTopY, 11, backBaseY - backPadTopY + 2, 4);
  ctx.fill();
  ctx.stroke();

  const frontMidY = (netFrontTopY + netFrontBottomY) * 0.5;
  const backMidY = (netBackTopY + netBackBottomY) * 0.5;
  const netSpanX = netBackX - netFrontX;
  const netTopSpanY = netBackTopY - netFrontTopY;
  const netBotSpanY = netBackBottomY - netFrontBottomY;

  ctx.fillStyle = 'rgba(42, 34, 34, 0.14)';
  ctx.beginPath();
  ctx.moveTo(netFrontX + 3, netFrontTopY + 6);
  ctx.lineTo(netBackX - 2, netBackTopY + 4);
  ctx.quadraticCurveTo(netBackX - 2 + clampedFlex * 0.72, backMidY, netBackX - 2, netBackBottomY);
  ctx.lineTo(netFrontX + 3, netFrontBottomY);
  ctx.quadraticCurveTo(netFrontX + 3 + clampedFlex, frontMidY, netFrontX + 3, netFrontTopY + 6);
  ctx.closePath();
  ctx.fill();

  const meshRows = 9;
  ctx.strokeStyle = 'rgba(255, 253, 246, 0.78)';
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  for (let r = 1; r < meshRows; r++) {
    const v = r / meshRows;
    const flexV = Math.sin(v * Math.PI);
    const fy = netFrontTopY + 7 + v * (netFrontBottomY - netFrontTopY - 7);
    const by = netBackTopY + 5 + v * (netBackBottomY - netBackTopY - 5);
    const midX = (netFrontX + 3 + netBackX - 2) * 0.5 + clampedFlex * flexV * 0.9;
    const midY = (fy + by) * 0.5;
    ctx.moveTo(netFrontX + 3 + clampedFlex * flexV * 0.35, fy);
    ctx.quadraticCurveTo(midX, midY, netBackX - 2 + clampedFlex * flexV * 0.25, by);
  }
  ctx.stroke();

  const meshCols = 11;
  ctx.strokeStyle = 'rgba(255, 253, 246, 0.72)';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  for (let c = 1; c < meshCols; c++) {
    const raw = c / meshCols;
    const u = Math.pow(raw, 0.86);
    const x = netFrontX + 3 + u * (netSpanX - 5);
    const ty = netFrontTopY + 6 + u * (netTopSpanY - 2);
    const by = netFrontBottomY + u * netBotSpanY;
    const colFlex = clampedFlex * (0.45 + 0.55 * Math.sin(u * Math.PI));
    ctx.moveTo(x, ty);
    ctx.quadraticCurveTo(x + colFlex, (ty + by) * 0.5, x, by);
  }
  ctx.stroke();

  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(netFrontX + 2, netFrontBottomY);
  ctx.lineTo(netBackX - 2, netBackBottomY);
  ctx.stroke();
  ctx.strokeStyle = '#F7F4EA';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(netFrontX + 2, netFrontBottomY);
  ctx.lineTo(netBackX - 2, netBackBottomY);
  ctx.stroke();

  const tapeFlex = clampedFlex * 0.16;
  ctx.fillStyle = '#FFFDF7';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(netFrontX + 1, netFrontTopY);
  ctx.quadraticCurveTo(
    (netFrontX + netBackX) * 0.5 + tapeFlex,
    (netFrontTopY + netBackTopY) * 0.5,
    netBackX - 1,
    netBackTopY
  );
  ctx.lineTo(netBackX - 1, netBackTopY + 6.5);
  ctx.quadraticCurveTo(
    (netFrontX + netBackX) * 0.5 + tapeFlex,
    (netFrontTopY + netBackTopY) * 0.5 + 8,
    netFrontX + 1,
    netFrontTopY + 9.5
  );
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  drawStripedAntenna(ctx, netFrontX + 6, netFrontTopY + 4, 52, 3.6);

  const steelGrad = ctx.createLinearGradient(netFrontX - 5, 0, netFrontX + 5, 0);
  steelGrad.addColorStop(0, '#D4DCE5');
  steelGrad.addColorStop(0.45, '#A9B3C0');
  steelGrad.addColorStop(1, '#75808E');
  ctx.fillStyle = steelGrad;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(netFrontX - 5, netFrontTopY - 5, 10, frontBaseY - netFrontTopY + 5, 3);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#6C7684';
  ctx.beginPath();
  ctx.roundRect(netFrontX - 6.5, netFrontTopY - 2, 13, 8, 2);
  ctx.fill();
  ctx.stroke();

  const frontPadTopY = netFrontBottomY - 26;
  const padGrad = ctx.createLinearGradient(netFrontX - 9, 0, netFrontX + 9, 0);
  padGrad.addColorStop(0, postPadTop);
  padGrad.addColorStop(0.35, postPadMid);
  padGrad.addColorStop(0.78, postPadDark);
  padGrad.addColorStop(1, '#1A2847');
  ctx.fillStyle = padGrad;
  ctx.beginPath();
  ctx.roundRect(netFrontX - 9, frontPadTopY, 18, frontBaseY - frontPadTopY + 2, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(176, 206, 255, 0.28)';
  ctx.beginPath();
  ctx.roundRect(netFrontX - 6, frontPadTopY + 4, 3.6, frontBaseY - frontPadTopY - 8, 2);
  ctx.fill();

  ctx.fillStyle = postPadDark;
  ctx.fillRect(netFrontX - 9, frontPadTopY + 18, 18, 4);
  ctx.fillRect(netFrontX - 9, frontBaseY - 24, 18, 4);

  const winchY = frontPadTopY + 72;
  ctx.fillStyle = '#B8C2CE';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(netFrontX - 11.5, winchY - 8, 15, 16, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#7E8998';
  ctx.beginPath();
  ctx.arc(netFrontX - 4, winchY, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(netFrontX + 2, winchY + 2);
  ctx.lineTo(netFrontX + 8, winchY + 14);
  ctx.lineTo(netFrontX + 15, winchY + 14);
  ctx.stroke();

  ctx.strokeStyle = '#D2DAE4';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(netFrontX + 2, winchY + 2);
  ctx.lineTo(netFrontX + 8, winchY + 14);
  ctx.lineTo(netFrontX + 15, winchY + 14);
  ctx.stroke();

  ctx.restore();
}

export function drawStripedAntenna(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bottomY: number,
  height: number,
  width: number
): void {
  const topY = bottomY - height;
  const segments = 6;
  const segH = height / segments;
  for (let i = 0; i < segments; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#E34B42' : '#FFFDF8';
    ctx.fillRect(cx - width * 0.5, topY + i * segH, width, segH + 0.3);
  }
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.1;
  ctx.strokeRect(cx - width * 0.5, topY, width, height);
}
