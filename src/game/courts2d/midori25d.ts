import { CONFIG } from '../config';
import {
  DEFAULT_MATCH_BOARD_STATE,
  SUNLIT_GYM_LAYOUT,
  paintPerspectiveCourtLines,
  type MatchBoardState,
} from '../sunlitGym25d';
import {
  OUTLINE,
  drawSyncedAnalogClock25d,
  paintAnimeCloud,
  paintCompactCourtFlipBoard,
  paintPerspectivePlankGrid,
  paintPerspectiveVerticalPlanks,
  paintSoftGlow,
} from './shared25d';

// Procedural 2.5D Victorian Botanical Conservatory renderer for 'midori' (Midori Conservatory).
// 100% Canvas 2D vector/gradient rendering: zero external images, zero ctx.shadowBlur, finite geometry.

const STEEL_DARK = '#2E4C3D';
const STEEL_MID = '#4A745E';
const STEEL_LIT = '#6E9A82';
const STEEL_PALE = '#95BCA5';

const WOOD_DARK = '#744A28';
const WOOD_MID = '#A87444';
const WOOD_LIT = '#D9A773';

const PLASTER_TOP = '#EAE2CE';
const PLASTER_MID = '#DDD3BA';
const PLASTER_LOW = '#CBBFA4';

// Structural column X coordinates along the back conservatory wall (symmetric around W/2 = 640)
const BACK_LEFT_CORNER = 176;
const BACK_RIGHT_CORNER = 1104;
const CENTER_WALL_LEFT = 532;
const CENTER_WALL_RIGHT = 756;

interface HangingBasketSpec {
  x: number;
  anchorY: number;
  chainLen: number;
  scale: number;
  phase: number;
  speed: number;
}

// 4 iconic Victorian hanging woven fern baskets suspended from the vaulted conservatory arches
const HANGING_BASKETS: readonly HangingBasketSpec[] = [
  { x: 242, anchorY: 16, chainLen: 126, scale: 1.08, phase: 0.2, speed: 1.05 },
  { x: 326, anchorY: 74, chainLen: 118, scale: 0.72, phase: 1.7, speed: 1.25 },
  { x: 954, anchorY: 74, chainLen: 118, scale: 0.72, phase: 3.1, speed: 1.22 },
  { x: 1038, anchorY: 16, chainLen: 126, scale: 1.08, phase: 4.5, speed: 1.02 },
];

interface DustMoteSpec {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
}

const CONSERVATORY_MOTES: readonly DustMoteSpec[] = [
  { x: 210, y: 182, r: 1.8, phase: 0.4, speed: 0.75 },
  { x: 318, y: 248, r: 1.5, phase: 1.3, speed: 0.62 },
  { x: 422, y: 168, r: 2.0, phase: 2.1, speed: 0.84 },
  { x: 512, y: 274, r: 1.4, phase: 2.9, speed: 0.71 },
  { x: 608, y: 204, r: 1.7, phase: 3.6, speed: 0.68 },
  { x: 716, y: 252, r: 1.5, phase: 4.2, speed: 0.79 },
  { x: 834, y: 186, r: 1.9, phase: 5.0, speed: 0.66 },
  { x: 938, y: 266, r: 1.6, phase: 5.8, speed: 0.74 },
  { x: 1044, y: 214, r: 1.8, phase: 0.9, speed: 0.69 },
  { x: 368, y: 392, r: 1.5, phase: 2.4, speed: 0.82 },
  { x: 874, y: 404, r: 1.6, phase: 4.7, speed: 0.77 },
];

/**
 * Layer 1 (Offscreen Cached):
 * Bright morning sky, soft white anime clouds, warm sun glow, and misty green hills / forest canopy
 * visible through the vaulted glass dome, 2nd-floor arched windows, and 1st-floor botanical glass bays.
 */
export function paintMidoriFarSky(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  padX: number,
  padTop: number
): void {
  const skyGrad = ctx.createLinearGradient(0, -padTop, 0, H * 0.72);
  skyGrad.addColorStop(0, '#6FB9E8');
  skyGrad.addColorStop(0.28, '#A6DAF4');
  skyGrad.addColorStop(0.58, '#D7F1F6');
  skyGrad.addColorStop(0.84, '#EEF9E6');
  skyGrad.addColorStop(1, '#E2F1D6');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-padX, -padTop, W + padX * 2, H + padTop);

  // Warm morning sun halo on the upper-left glass roof
  paintSoftGlow(ctx, 130, 62, 340, 210, 'rgba(255, 252, 224, 0.88)', 'rgba(255, 248, 210, 0)');
  paintSoftGlow(ctx, 260, 128, 280, 150, 'rgba(255, 249, 214, 0.42)', 'rgba(255, 249, 214, 0)');

  // Soft anime clouds across the vaulted roof & upper arches
  paintAnimeCloud(ctx, 185, 68, 1.35, 0.72, '#FFFFFF', '#DDF0FA');
  paintAnimeCloud(ctx, 430, 88, 1.15, 0.62, '#FFFFFF', '#D6ECFA');
  paintAnimeCloud(ctx, 685, 62, 1.48, 0.76, '#FFFFFF', '#D5EBFA');
  paintAnimeCloud(ctx, 940, 92, 1.25, 0.65, '#FFFFFF', '#D6ECFA');
  paintAnimeCloud(ctx, 1145, 70, 1.18, 0.64, '#FFFFFF', '#D8EEFA');
  paintAnimeCloud(ctx, 560, 174, 1.1, 0.52, 'rgba(255, 255, 255, 0.9)', 'rgba(218, 240, 248, 0.75)');
  paintAnimeCloud(ctx, 845, 186, 1.05, 0.5, 'rgba(255, 255, 255, 0.88)', 'rgba(218, 240, 248, 0.72)');

  // Distant misty sage hills behind the 2nd-floor arches
  const farHillGrad = ctx.createLinearGradient(0, 210, 0, 340);
  farHillGrad.addColorStop(0, '#9FC8AE');
  farHillGrad.addColorStop(1, '#84B497');
  ctx.fillStyle = farHillGrad;
  ctx.beginPath();
  ctx.moveTo(-padX, 345);
  ctx.quadraticCurveTo(120, 244, 290, 266);
  ctx.quadraticCurveTo(470, 224, 650, 260);
  ctx.quadraticCurveTo(845, 220, 1020, 258);
  ctx.quadraticCurveTo(1170, 232, W + padX, 272);
  ctx.lineTo(W + padX, 360);
  ctx.lineTo(-padX, 360);
  ctx.closePath();
  ctx.fill();

  // Midground lush sunlit forest canopy visible through 2nd-floor arches
  const midCanopyGrad = ctx.createLinearGradient(0, 235, 0, 340);
  midCanopyGrad.addColorStop(0, '#88C27E');
  midCanopyGrad.addColorStop(0.55, '#68A46B');
  midCanopyGrad.addColorStop(1, '#4E8658');
  ctx.fillStyle = midCanopyGrad;
  ctx.beginPath();
  ctx.moveTo(-padX, 345);
  for (let x = -padX; x <= W + padX + 48; x += 48) {
    const wave =
      Math.sin(x * 0.014) * 18 +
      Math.cos(x * 0.031) * 11 +
      Math.sin(x * 0.006 + 1.2) * 14;
    ctx.lineTo(x, 278 + wave);
  }
  ctx.lineTo(W + padX, 360);
  ctx.lineTo(-padX, 360);
  ctx.closePath();
  ctx.fill();

  // Sunlit foliage crown puffs along the 2nd-floor treeline
  for (let i = 0; i < 24; i++) {
    const cx = -30 + i * 58 + Math.sin(i * 2.1) * 14;
    const cy = 278 + Math.cos(i * 1.7) * 12;
    const r = 24 + (i % 3) * 9;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(156, 208, 126, 0.56)' : 'rgba(124, 184, 110, 0.52)';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Morning mist veil over the 2nd-floor treeline
  const mist2 = ctx.createLinearGradient(0, 250, 0, 336);
  mist2.addColorStop(0, 'rgba(242, 252, 238, 0.12)');
  mist2.addColorStop(1, 'rgba(242, 252, 238, 0.52)');
  ctx.fillStyle = mist2;
  ctx.fillRect(-padX, 250, W + padX * 2, 92);

  // Exterior botanical garden visible through 1st-floor sunlit window bays (y = 342..468)
  const gardenGrad = ctx.createLinearGradient(0, 342, 0, 468);
  gardenGrad.addColorStop(0, '#C7E8C2');
  gardenGrad.addColorStop(0.42, '#8CC482');
  gardenGrad.addColorStop(1, '#588F5B');
  ctx.fillStyle = gardenGrad;
  ctx.fillRect(-padX, 342, W + padX * 2, 134);

  // Soft sunlit garden shrubs and pink/white hydrangea blossoms outside the 1st-floor glass
  for (let i = 0; i < 26; i++) {
    const gx = 160 + i * 38 + Math.sin(i * 1.9) * 8;
    const gy = 394 + Math.cos(i * 2.3) * 16;
    const gr = 18 + (i % 3) * 6;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(130, 188, 114, 0.65)' : 'rgba(84, 144, 88, 0.58)';
    ctx.beginPath();
    ctx.arc(gx, gy, gr, 0, Math.PI * 2);
    ctx.fill();

    if (i % 3 === 0) {
      ctx.fillStyle = 'rgba(248, 198, 212, 0.68)';
      ctx.beginPath();
      ctx.arc(gx + 6, gy + 5, 7.5, 0, Math.PI * 2);
      ctx.arc(gx - 5, gy + 8, 5.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (i % 4 === 1) {
      ctx.fillStyle = 'rgba(255, 252, 240, 0.68)';
      ctx.beginPath();
      ctx.arc(gx - 4, gy + 4, 6.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Soft misty morning bloom across exterior garden
  const mist1 = ctx.createLinearGradient(0, 344, 0, 444);
  mist1.addColorStop(0, 'rgba(255, 254, 242, 0.45)');
  mist1.addColorStop(0.6, 'rgba(244, 252, 238, 0.18)');
  mist1.addColorStop(1, 'rgba(235, 248, 230, 0.08)');
  ctx.fillStyle = mist1;
  ctx.fillRect(-padX, 344, W + padX * 2, 108);
}

/**
 * Helper: Draw a Victorian arched conservatory double-window bay with radial fanlight mullions
 * and delicate iron scrollwork rings in the spandrels.
 */
function paintVictorianDoubleArchBay(
  ctx: CanvasRenderingContext2D,
  x1: number,
  x2: number,
  topY: number,
  botY: number,
  sunTintAlpha: number
): void {
  const bayW = x2 - x1;
  const midX = (x1 + x2) * 0.5;
  const archW = bayW * 0.5;
  const archR = archW * 0.48;
  const springY = topY + archR + 8;

  // Clear interior pane so FarSky shines cleanly, then add subtle sunlit glass reflection tint
  ctx.clearRect(x1 + 3, topY + 2, bayW - 6, botY - topY - 4);

  const glassGrad = ctx.createLinearGradient(x1, topY, x2, botY);
  glassGrad.addColorStop(0, `rgba(255, 252, 230, ${sunTintAlpha})`);
  glassGrad.addColorStop(0.5, 'rgba(225, 246, 250, 0.08)');
  glassGrad.addColorStop(1, 'rgba(205, 236, 242, 0.14)');
  ctx.fillStyle = glassGrad;
  ctx.fillRect(x1 + 3, topY + 2, bayW - 6, botY - topY - 4);

  // Diagonal anime glass sheen streaks
  ctx.save();
  ctx.beginPath();
  ctx.rect(x1 + 3, topY + 2, bayW - 6, botY - topY - 4);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 250, 0.18)';
  ctx.beginPath();
  ctx.moveTo(x1 + bayW * 0.14, topY);
  ctx.lineTo(x1 + bayW * 0.28, topY);
  ctx.lineTo(x1 + bayW * 0.06, botY);
  ctx.lineTo(x1 - bayW * 0.06, botY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 250, 0.12)';
  ctx.beginPath();
  ctx.moveTo(x1 + bayW * 0.62, topY);
  ctx.lineTo(x1 + bayW * 0.72, topY);
  ctx.lineTo(x1 + bayW * 0.48, botY);
  ctx.lineTo(x1 + bayW * 0.38, botY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Horizontal glazing transoms
  const t1Y = springY;
  const t2Y = springY + (botY - springY) * 0.46;
  ctx.strokeStyle = STEEL_MID;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(x1, t1Y);
  ctx.lineTo(x2, t1Y);
  ctx.moveTo(x1, t2Y);
  ctx.lineTo(x2, t2Y);
  ctx.stroke();

  // Draw each of the 2 semi-circular arches in this bay
  for (let a = 0; a < 2; a++) {
    const ax1 = a === 0 ? x1 : midX;
    const ax2 = a === 0 ? midX : x2;
    const acx = (ax1 + ax2) * 0.5;
    const rOuter = (ax2 - ax1) * 0.47;
    const rInner = rOuter * 0.54;

    // Vertical sub-mullions below springY
    ctx.strokeStyle = STEEL_MID;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(acx, springY);
    ctx.lineTo(acx, botY);
    ctx.moveTo(ax1 + (ax2 - ax1) * 0.25, springY);
    ctx.lineTo(ax1 + (ax2 - ax1) * 0.25, botY);
    ctx.moveTo(ax1 + (ax2 - ax1) * 0.75, springY);
    ctx.lineTo(ax1 + (ax2 - ax1) * 0.75, botY);
    ctx.stroke();

    // Radial fanlight spokes
    ctx.strokeStyle = STEEL_MID;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let s = 1; s <= 5; s++) {
      const ang = Math.PI + (s / 6) * Math.PI;
      ctx.moveTo(acx + Math.cos(ang) * rInner, springY + Math.sin(ang) * rInner);
      ctx.lineTo(acx + Math.cos(ang) * rOuter, springY + Math.sin(ang) * rOuter);
    }
    ctx.stroke();

    // Inner & outer concentric arch ribs
    ctx.strokeStyle = STEEL_DARK;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(acx, springY, rOuter, Math.PI, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = STEEL_LIT;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(acx, springY, rOuter - 1, Math.PI, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = STEEL_MID;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(acx, springY, rInner, Math.PI, Math.PI * 2);
    ctx.stroke();
  }

  // Ornamental Victorian iron rings in arch spandrels
  ctx.strokeStyle = STEEL_DARK;
  ctx.lineWidth = 1.6;
  const ringY = topY + 12;
  const ringXs = [x1 + 11, midX, x2 - 11];
  for (let i = 0; i < ringXs.length; i++) {
    ctx.beginPath();
    ctx.arc(ringXs[i], ringY, 6.2, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Center mullion dividing the two arches
  ctx.fillStyle = STEEL_MID;
  ctx.fillRect(midX - 2.5, topY, 5, botY - topY);
  ctx.fillStyle = STEEL_LIT;
  ctx.fillRect(midX - 1.5, topY, 1.5, botY - topY);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.0;
  ctx.strokeRect(midX - 2.5, topY, 5, botY - topY);
}

/**
 * Helper: Draw trailing conservatory ivy vines along columns & cornice beams.
 */
function paintIvyCluster(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spreadX: number,
  dropY: number,
  seed: number
): void {
  const leafCount = Math.max(10, Math.round((spreadX + dropY) * 0.24));
  for (let i = 0; i < leafCount; i++) {
    const t = i / leafCount;
    const wave = Math.sin(seed * 3.1 + i * 1.7);
    const lx = cx + (wave * 0.5 + Math.cos(seed + i * 2.3) * 0.5) * spreadX * (1 - t * 0.35);
    const ly = cy + t * dropY + Math.sin(i * 2.9 + seed) * 7;
    const rx = 5.5 + (i % 3) * 2.4;
    const ry = 3.6 + ((i + 1) % 3) * 1.6;
    const rot = wave * 0.9;

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.fillStyle =
      i % 4 === 0
        ? '#96CE6E'
        : i % 3 === 0
          ? '#73B25C'
          : i % 2 === 0
            ? '#57924C'
            : '#3F723D';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Helper: Draw a lush tropical palm / fern plant rising from a pot or planter.
 */
function paintTropicalPlant(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  scale: number,
  frondCount: number,
  seed: number
): void {
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(scale, scale);

  for (let i = 0; i < frondCount; i++) {
    const t = frondCount <= 1 ? 0.5 : i / (frondCount - 1);
    const angle = -Math.PI * 0.88 + t * Math.PI * 0.76 + Math.sin(seed + i * 1.7) * 0.08;
    const len = 34 + (i % 3) * 12 + Math.sin(seed + i) * 5;
    const bend = (t - 0.5) * 24;
    const tipX = Math.cos(angle) * len;
    const tipY = Math.sin(angle) * len;
    const ctrlX = tipX * 0.52 + bend * 0.25;
    const ctrlY = tipY * 0.72 - 8;

    ctx.fillStyle =
      i % 3 === 0 ? '#79BA62' : i % 2 === 0 ? '#55944D' : '#3C723C';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.0;

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(ctrlX - 6, ctrlY - 3, tipX, tipY);
    ctx.quadraticCurveTo(ctrlX + 6, ctrlY + 4, 0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Helper: Draw a white masonry botanical planter box overflowing with ferns, palms & flowers.
 */
function paintBotanicalPlanter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  seed: number
): void {
  // Lush foliage overflowing the top edge
  const bushCount = Math.max(4, Math.floor(w / 28));
  for (let i = 0; i < bushCount; i++) {
    const bx = x + 14 + (i / Math.max(1, bushCount - 1)) * (w - 28);
    const by = y - 3 - (i % 2) * 5;
    const br = 14 + (i % 3) * 5;

    ctx.fillStyle = i % 2 === 0 ? '#4B8648' : '#65A457';
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#89C46C';
    ctx.beginPath();
    ctx.arc(bx - 3, by - 4, br * 0.58, 0, Math.PI * 2);
    ctx.fill();

    if ((i + seed) % 3 === 0) {
      paintTropicalPlant(ctx, bx, y + 2, 0.72, 5, seed + i * 2.1);
    }

    // Pink, peach & white conservatory flowers
    if ((i + seed) % 2 === 0) {
      ctx.fillStyle = (i + seed) % 4 === 0 ? '#F497B6' : '#FFF8EE';
      ctx.beginPath();
      ctx.arc(bx + 4, by - 3, 3.2, 0, Math.PI * 2);
      ctx.arc(bx - 4, by + 1, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // White masonry planter body
  const boxGrad = ctx.createLinearGradient(x, y, x, y + h);
  boxGrad.addColorStop(0, '#EEEAE0');
  boxGrad.addColorStop(0.35, '#DDD7C9');
  boxGrad.addColorStop(1, '#BFB8A8');
  ctx.fillStyle = boxGrad;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);

  // Planter top stone lip
  ctx.fillStyle = '#F7F4EC';
  ctx.fillRect(x - 3, y - 3, w + 6, 5.5);
  ctx.strokeRect(x - 3, y - 3, w + 6, 5.5);

  // Subtle vertical masonry panel grooves
  ctx.strokeStyle = 'rgba(58, 42, 42, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = x + 36; gx < x + w - 20; gx += 36) {
    ctx.moveTo(gx, y + 4);
    ctx.lineTo(gx, y + h - 2);
  }
  ctx.stroke();
}

/**
 * Helper: Draw a terracotta pot with a lush indoor conservatory palm/fern.
 */
function paintPottedConservatoryPlant(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  scale: number,
  seed: number
): void {
  paintTropicalPlant(ctx, cx, baseY - 22 * scale, scale * 1.05, 7, seed);

  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(scale, scale);

  // Ground shadow
  ctx.fillStyle = 'rgba(42, 30, 20, 0.24)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 16, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Terracotta pot body
  const potGrad = ctx.createLinearGradient(-12, -22, 12, 0);
  potGrad.addColorStop(0, '#B87652');
  potGrad.addColorStop(0.55, '#965A3A');
  potGrad.addColorStop(1, '#714027');
  ctx.fillStyle = potGrad;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-13, -22);
  ctx.lineTo(13, -22);
  ctx.lineTo(9.5, 0);
  ctx.lineTo(-9.5, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pot rim
  ctx.fillStyle = '#C68560';
  ctx.fillRect(-15, -26, 30, 5);
  ctx.strokeRect(-15, -26, 30, 5);

  ctx.restore();
}

/**
 * Helper: Draw the full-span curved Victorian green-steel vaulted glass ceiling (y = -padTop..148).
 */
function paintVaultedGlassCeiling(
  ctx: CanvasRenderingContext2D,
  W: number,
  padX: number,
  padTop: number,
  columnXs: readonly number[]
): void {
  const corniceY = 148;
  const cx = W * 0.5;

  // Translucent sunlit glass vault tint (warm gold on left, crisp sky cyan on center/right)
  const vaultTint = ctx.createLinearGradient(-padX, -padTop, W + padX, corniceY);
  vaultTint.addColorStop(0, 'rgba(255, 248, 212, 0.26)');
  vaultTint.addColorStop(0.32, 'rgba(255, 252, 232, 0.12)');
  vaultTint.addColorStop(0.68, 'rgba(218, 244, 250, 0.10)');
  vaultTint.addColorStop(1, 'rgba(192, 230, 238, 0.18)');
  ctx.fillStyle = vaultTint;
  ctx.fillRect(-padX, -padTop, W + padX * 2, corniceY + padTop);

  // Horizontal curved perspective purlin glazing bars across the dome
  const purlinYs = [-24, 16, 52, 86, 118];
  for (let p = 0; p < purlinYs.length; p++) {
    const py = purlinYs[p];
    const sideDrop = 46 - p * 7;
    ctx.strokeStyle = STEEL_MID;
    ctx.lineWidth = p === 1 ? 3.2 : 1.7;
    ctx.beginPath();
    ctx.moveTo(-padX, py + sideDrop);
    ctx.quadraticCurveTo(cx, py - 10, W + padX, py + sideDrop);
    ctx.stroke();

    ctx.strokeStyle = STEEL_PALE;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-padX, py + sideDrop - 1.2);
    ctx.quadraticCurveTo(cx, py - 11.2, W + padX, py + sideDrop - 1.2);
    ctx.stroke();
  }

  // Fine secondary perspective curved glazing bars radiating toward the vaulted roof ridge
  ctx.strokeStyle = 'rgba(74, 116, 94, 0.58)';
  ctx.lineWidth = 1.4;
  for (let i = -10; i <= 10; i++) {
    const baseX = cx + i * 64;
    const topX = cx + i * 98;
    const ctrlX = cx + i * 76;
    ctx.beginPath();
    ctx.moveTo(baseX, corniceY);
    ctx.quadraticCurveTo(ctrlX, 58, topX, -padTop);
    ctx.stroke();
  }

  // Main upper horizontal lattice truss beam spanning the vault (y = 28..50)
  const drawLatticeTruss = (yTop: number, yBot: number, xStart: number, xEnd: number, step: number) => {
    ctx.strokeStyle = STEEL_DARK;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    for (let x = xStart; x < xEnd; x += step) {
      const nx = Math.min(xEnd, x + step);
      ctx.moveTo(x, yTop);
      ctx.lineTo(nx, yBot);
      ctx.moveTo(nx, yTop);
      ctx.lineTo(x, yBot);
      ctx.moveTo(x, yTop);
      ctx.lineTo(x, yBot);
    }
    ctx.stroke();

    // Top and bottom chords
    ctx.fillStyle = STEEL_MID;
    ctx.fillRect(xStart, yTop - 3, xEnd - xStart, 5);
    ctx.fillRect(xStart, yBot - 2, xEnd - xStart, 5);
    ctx.fillStyle = STEEL_LIT;
    ctx.fillRect(xStart, yTop - 3, xEnd - xStart, 1.8);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.1;
    ctx.strokeRect(xStart, yTop - 3, xEnd - xStart, 5);
    ctx.strokeRect(xStart, yBot - 2, xEnd - xStart, 5);
  };

  drawLatticeTruss(34, 52, BACK_LEFT_CORNER - 48, BACK_RIGHT_CORNER + 48, 28);

  // Major curved Victorian arched steel ribs rising from each main column
  for (let i = 0; i < columnXs.length; i++) {
    const colX = columnXs[i];
    const offset = colX - cx;
    const topX = cx + offset * 1.42;
    const ctrlX = cx + offset * 1.12;

    // Dark outer steel arch rib
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 13.5;
    ctx.beginPath();
    ctx.moveTo(colX, corniceY + 4);
    ctx.quadraticCurveTo(ctrlX, 54, topX, -padTop - 8);
    ctx.stroke();

    ctx.strokeStyle = STEEL_DARK;
    ctx.lineWidth = 10.5;
    ctx.beginPath();
    ctx.moveTo(colX, corniceY + 4);
    ctx.quadraticCurveTo(ctrlX, 54, topX, -padTop - 8);
    ctx.stroke();

    ctx.strokeStyle = STEEL_MID;
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.moveTo(colX - 1.2, corniceY + 4);
    ctx.quadraticCurveTo(ctrlX - 1.2, 54, topX - 1.2, -padTop - 8);
    ctx.stroke();

    ctx.strokeStyle = STEEL_LIT;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(colX - 2.6, corniceY + 4);
    ctx.quadraticCurveTo(ctrlX - 2.6, 54, topX - 2.6, -padTop - 8);
    ctx.stroke();
  }

  // Side vaulted curved eaves ribs (left & right perspective wings)
  for (const side of [-1, 1] as const) {
    const cornerX = side < 0 ? BACK_LEFT_CORNER : BACK_RIGHT_CORNER;
    const edgeX = side < 0 ? -padX : W + padX;

    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(cornerX, corniceY);
    ctx.lineTo(edgeX, corniceY - 48);
    ctx.stroke();

    ctx.strokeStyle = STEEL_MID;
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.moveTo(cornerX, corniceY);
    ctx.lineTo(edgeX, corniceY - 48);
    ctx.stroke();

    ctx.strokeStyle = STEEL_LIT;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cornerX, corniceY - 2);
    ctx.lineTo(edgeX, corniceY - 50);
    ctx.stroke();

    // Diagonal curved side-roof ribs
    for (let s = 1; s <= 2; s++) {
      const t = s / 2.6;
      const sx = cornerX + (edgeX - cornerX) * t;
      const sy = corniceY - 48 * t;
      ctx.strokeStyle = STEEL_DARK;
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx - side * 42, sy - 64, sx - side * 124, -padTop - 6);
      ctx.stroke();

      ctx.strokeStyle = STEEL_LIT;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx - side * 42, sy - 64, sx - side * 124, -padTop - 6);
      ctx.stroke();
    }
  }

  // Main back cornice lattice beam (y = 136..152)
  drawLatticeTruss(138, 152, BACK_LEFT_CORNER, BACK_RIGHT_CORNER, 22);
}

/**
 * Helper: Draw the 2nd-floor balcony railing, deck, green-steel fascia beam, and ornamental corbels.
 */
function paintConservatoryBalcony(
  ctx: CanvasRenderingContext2D,
  W: number,
  padX: number,
  columnXs: readonly number[]
): void {
  const railTopY = SUNLIT_GYM_LAYOUT.balconyRailTopY; // 296
  const deckY = SUNLIT_GYM_LAYOUT.balconyDeckY; // 336
  const trimBotY = SUNLIT_GYM_LAYOUT.balconyTrimBottomY; // 344

  // Potted decorative palms standing behind the left & right balcony corners
  paintPottedConservatoryPlant(ctx, BACK_LEFT_CORNER + 24, deckY, 0.96, 11);
  paintPottedConservatoryPlant(ctx, BACK_RIGHT_CORNER - 24, deckY, 0.96, 23);

  // Subtle warm wooden bench seats & silhouette depth behind the back railing
  ctx.fillStyle = 'rgba(116, 74, 40, 0.42)';
  ctx.fillRect(BACK_LEFT_CORNER, deckY - 12, BACK_RIGHT_CORNER - BACK_LEFT_CORNER, 12);

  // Back balcony vertical wooden balusters
  ctx.strokeStyle = WOOD_MID;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let x = BACK_LEFT_CORNER + 4; x <= BACK_RIGHT_CORNER - 4; x += 10) {
    ctx.moveTo(x, railTopY + 3);
    ctx.lineTo(x, deckY - 2);
  }
  ctx.stroke();

  // Perspective side wing railings (left & right)
  for (const side of [-1, 1] as const) {
    const cornerX = side < 0 ? BACK_LEFT_CORNER : BACK_RIGHT_CORNER;
    const edgeX = side < 0 ? -padX : W + padX;
    const edgeRailY = railTopY - 8;
    const edgeDeckY = deckY - 4;

    // Vertical balusters along angled side balcony
    const steps = 18;
    ctx.strokeStyle = WOOD_MID;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const bx = cornerX + (edgeX - cornerX) * t;
      const byTop = railTopY + (edgeRailY - railTopY) * t;
      const byBot = deckY + (edgeDeckY - deckY) * t;
      ctx.moveTo(bx, byTop + 2);
      ctx.lineTo(bx, byBot);
    }
    ctx.stroke();

    // Angled side wood handrail
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    ctx.moveTo(cornerX, railTopY + 1);
    ctx.lineTo(edgeX, edgeRailY + 1);
    ctx.stroke();

    ctx.strokeStyle = WOOD_MID;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(cornerX, railTopY + 1);
    ctx.lineTo(edgeX, edgeRailY + 1);
    ctx.stroke();

    ctx.strokeStyle = WOOD_LIT;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cornerX, railTopY - 0.5);
    ctx.lineTo(edgeX, edgeRailY - 0.5);
    ctx.stroke();

    // Angled green-steel structural fascia beneath side balcony
    ctx.fillStyle = STEEL_MID;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cornerX, deckY - 2);
    ctx.lineTo(edgeX, edgeDeckY - 2);
    ctx.lineTo(edgeX, edgeDeckY + 12);
    ctx.lineTo(cornerX, trimBotY + 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Back warm wood handrail (y = 296..303)
  ctx.fillStyle = WOOD_MID;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.fillRect(BACK_LEFT_CORNER, railTopY - 2, BACK_RIGHT_CORNER - BACK_LEFT_CORNER, 7);
  ctx.strokeRect(BACK_LEFT_CORNER, railTopY - 2, BACK_RIGHT_CORNER - BACK_LEFT_CORNER, 7);

  ctx.fillStyle = WOOD_LIT;
  ctx.fillRect(BACK_LEFT_CORNER + 1, railTopY - 1, BACK_RIGHT_CORNER - BACK_LEFT_CORNER - 2, 2.2);

  // Back balcony wooden base molding
  ctx.fillStyle = WOOD_DARK;
  ctx.fillRect(BACK_LEFT_CORNER, deckY - 4, BACK_RIGHT_CORNER - BACK_LEFT_CORNER, 5);

  // Full-width Victorian green-steel structural fascia beam (y = 336..348)
  const fasciaGrad = ctx.createLinearGradient(0, deckY, 0, trimBotY + 6);
  fasciaGrad.addColorStop(0, STEEL_LIT);
  fasciaGrad.addColorStop(0.35, STEEL_MID);
  fasciaGrad.addColorStop(1, STEEL_DARK);
  ctx.fillStyle = fasciaGrad;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.fillRect(BACK_LEFT_CORNER, deckY, BACK_RIGHT_CORNER - BACK_LEFT_CORNER, trimBotY - deckY + 5);
  ctx.strokeRect(BACK_LEFT_CORNER, deckY, BACK_RIGHT_CORNER - BACK_LEFT_CORNER, trimBotY - deckY + 5);

  // Ornamental curved Victorian green-steel corbel brackets beneath the balcony at each column
  for (let i = 0; i < columnXs.length; i++) {
    const cx = columnXs[i];
    for (const dir of [-1, 1] as const) {
      if (i === 0 && dir === -1) continue;
      if (i === columnXs.length - 1 && dir === 1) continue;

      ctx.strokeStyle = STEEL_DARK;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(cx + dir * 6, trimBotY + 24);
      ctx.quadraticCurveTo(cx + dir * 10, trimBotY + 6, cx + dir * 24, trimBotY + 4);
      ctx.stroke();

      ctx.strokeStyle = STEEL_LIT;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx + dir * 6, trimBotY + 22);
      ctx.quadraticCurveTo(cx + dir * 10, trimBotY + 5, cx + dir * 23, trimBotY + 4);
      ctx.stroke();
    }
  }
}

/**
 * Layer 2a (Offscreen Cached):
 * Full 2-story Victorian green-steel botanical conservatory interior, arched windows,
 * wood balcony, sunlit 1st-floor botanical planters, golden hardwood surround,
 * vivid emerald-green inner court with 4 bright sunlit specular pools, and regulation court lines.
 */
export function paintMidoriInterior(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  floorY: number,
  horizonY: number,
  padX: number,
  padTop: number,
  padBottom: number
): void {
  const columnXs = [
    BACK_LEFT_CORNER,
    364,
    CENTER_WALL_LEFT,
    CENTER_WALL_RIGHT,
    916,
    BACK_RIGHT_CORNER,
  ] as const;

  const win2TopY = 152;
  const win2BotY = SUNLIT_GYM_LAYOUT.balconyRailTopY + 38; // extends cleanly behind balusters down to deck
  const floor1TopY = SUNLIT_GYM_LAYOUT.balconyTrimBottomY + 4; // 348

  // 1. Vaulted green-steel glass dome ceiling (y = -padTop..152)
  paintVaultedGlassCeiling(ctx, W, padX, padTop, columnXs);

  // 2. 2nd-floor continuous arched conservatory windows across all 5 back bays
  for (let b = 0; b < columnXs.length - 1; b++) {
    const x1 = columnXs[b];
    const x2 = columnXs[b + 1];
    const sunAlpha = b <= 1 ? 0.22 : b === 2 ? 0.14 : 0.08;
    paintVictorianDoubleArchBay(ctx, x1, x2, win2TopY, win2BotY, sunAlpha);
  }

  // 2nd-floor angled side conservatory arched windows (left & right perspective wings)
  for (const side of [-1, 1] as const) {
    const xNear = side < 0 ? -padX : W + padX;
    const xFar = side < 0 ? BACK_LEFT_CORNER : BACK_RIGHT_CORNER;
    const xMid = (xNear + xFar) * 0.5;
    const leftX = Math.min(xNear, xFar);
    const rightX = Math.max(xNear, xFar);
    paintVictorianDoubleArchBay(
      ctx,
      leftX,
      rightX,
      win2TopY - 12,
      win2BotY - 2,
      side < 0 ? 0.28 : 0.10
    );

    // Intermediate side-wall green-steel pilaster
    ctx.fillStyle = STEEL_MID;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.4;
    ctx.fillRect(xMid - 4, win2TopY - 24, 8, win2BotY - win2TopY + 26);
    ctx.strokeRect(xMid - 4, win2TopY - 24, 8, win2BotY - win2TopY + 26);
  }

  // 3. 1st-floor architectural walls & botanical window bays (y = 348..horizonY)
  // Left & right 1st-floor sunlit botanical window bays (transparent glass over exterior garden)
  const drawFirstFloorWindowBay = (x1: number, x2: number, sunAlpha: number) => {
    const winTop = floor1TopY + 4;
    const winBot = horizonY - 34; // sits cleanly behind the white masonry planters
    const span = x2 - x1;
    ctx.clearRect(x1 + 3, winTop, span - 6, winBot - winTop);

    const gGrad = ctx.createLinearGradient(x1, winTop, x1, winBot);
    gGrad.addColorStop(0, `rgba(255, 254, 238, ${sunAlpha + 0.14})`);
    gGrad.addColorStop(0.55, 'rgba(232, 248, 236, 0.12)');
    gGrad.addColorStop(1, 'rgba(198, 228, 206, 0.16)');
    ctx.fillStyle = gGrad;
    ctx.fillRect(x1 + 3, winTop, span - 6, winBot - winTop);

    // Green-steel window grid mullions
    const panes = Math.max(4, Math.round(span / 42));
    ctx.strokeStyle = STEEL_MID;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    for (let p = 1; p < panes; p++) {
      const px = x1 + (span * p) / panes;
      ctx.moveTo(px, winTop);
      ctx.lineTo(px, winBot);
    }
    const midY = winTop + (winBot - winTop) * 0.48;
    ctx.moveTo(x1, midY);
    ctx.lineTo(x2, midY);
    ctx.stroke();

    // Soft glowing conservatory soffit downlights along the top of the 1st-floor windows
    for (let p = 0; p < panes; p += 2) {
      const lx = x1 + ((p + 0.5) * span) / panes;
      paintSoftGlow(ctx, lx, winTop + 14, 26, 20, 'rgba(255, 254, 232, 0.62)', 'rgba(255, 254, 232, 0)');
    }

    // Green-steel top & bottom window sill trim
    ctx.fillStyle = STEEL_DARK;
    ctx.fillRect(x1, winTop - 2, span, 4);
  };

  drawFirstFloorWindowBay(BACK_LEFT_CORNER, CENTER_WALL_LEFT, 0.22);
  drawFirstFloorWindowBay(CENTER_WALL_RIGHT, BACK_RIGHT_CORNER, 0.14);

  // Center warm cream plaster wall bay (x = 532..756, hosts live analog clock at x = 728, y = 378)
  const centerWallGrad = ctx.createLinearGradient(0, floor1TopY, 0, horizonY);
  centerWallGrad.addColorStop(0, PLASTER_TOP);
  centerWallGrad.addColorStop(0.58, PLASTER_MID);
  centerWallGrad.addColorStop(1, PLASTER_LOW);
  ctx.fillStyle = centerWallGrad;
  ctx.fillRect(CENTER_WALL_LEFT, floor1TopY, CENTER_WALL_RIGHT - CENTER_WALL_LEFT, horizonY - floor1TopY);

  // Warm wood wainscoting dado along the lower center wall (y = 434..horizonY)
  const dadoY = 434;
  const dadoGrad = ctx.createLinearGradient(0, dadoY, 0, horizonY);
  dadoGrad.addColorStop(0, '#B17D4D');
  dadoGrad.addColorStop(1, '#8C5C36');
  ctx.fillStyle = dadoGrad;
  ctx.fillRect(CENTER_WALL_LEFT, dadoY, CENTER_WALL_RIGHT - CENTER_WALL_LEFT, horizonY - dadoY);

  // Wainscoting cap rail & vertical seams
  ctx.fillStyle = WOOD_LIT;
  ctx.fillRect(CENTER_WALL_LEFT, dadoY - 3, CENTER_WALL_RIGHT - CENTER_WALL_LEFT, 4);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(CENTER_WALL_LEFT, dadoY - 3, CENTER_WALL_RIGHT - CENTER_WALL_LEFT, 4);

  ctx.strokeStyle = 'rgba(58, 42, 42, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let wx = CENTER_WALL_LEFT + 18; wx < CENTER_WALL_RIGHT - 8; wx += 18) {
    ctx.moveTo(wx, dadoY + 2);
    ctx.lineTo(wx, horizonY);
  }
  ctx.stroke();

  // Angled left & right 1st-floor side plaster walls receding in perspective
  for (const side of [-1, 1] as const) {
    const cornerX = side < 0 ? BACK_LEFT_CORNER : BACK_RIGHT_CORNER;
    const edgeX = side < 0 ? -padX : W + padX;

    const sideWallGrad = ctx.createLinearGradient(cornerX, floor1TopY, edgeX, horizonY + 40);
    sideWallGrad.addColorStop(0, side < 0 ? '#E5DCC5' : '#D4C9AF');
    sideWallGrad.addColorStop(1, side < 0 ? '#CEBF9F' : '#B9AD92');
    ctx.fillStyle = sideWallGrad;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cornerX, floor1TopY);
    ctx.lineTo(edgeX, floor1TopY - 8);
    ctx.lineTo(edgeX, horizonY + 62);
    ctx.lineTo(cornerX, horizonY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle sunlit window-light trapezoid cast on the right side wall
    if (side > 0) {
      ctx.fillStyle = 'rgba(255, 248, 214, 0.26)';
      ctx.beginPath();
      ctx.moveTo(cornerX + 26, floor1TopY + 14);
      ctx.lineTo(edgeX, floor1TopY + 28);
      ctx.lineTo(edgeX, horizonY + 12);
      ctx.lineTo(cornerX + 18, horizonY - 12);
      ctx.closePath();
      ctx.fill();
    }
  }

  // 4. Full-height Victorian green-steel structural columns (2nd floor + 1st floor)
  for (let i = 0; i < columnXs.length; i++) {
    const cx = columnXs[i];
    const colW = i === 0 || i === columnXs.length - 1 ? 16 : 14;
    const colGrad = ctx.createLinearGradient(cx - colW * 0.5, 0, cx + colW * 0.5, 0);
    colGrad.addColorStop(0, STEEL_LIT);
    colGrad.addColorStop(0.45, STEEL_MID);
    colGrad.addColorStop(1, STEEL_DARK);
    ctx.fillStyle = colGrad;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.5;
    ctx.fillRect(cx - colW * 0.5, 146, colW, horizonY - 146);
    ctx.strokeRect(cx - colW * 0.5, 146, colW, horizonY - 146);

    // Decorative column capital collar at cornice & balcony
    ctx.fillStyle = STEEL_LIT;
    ctx.fillRect(cx - colW * 0.68, 146, colW * 1.36, 8);
    ctx.strokeRect(cx - colW * 0.68, 146, colW * 1.36, 8);
  }

  // 5. Full-width warm wood balcony railing & green-steel fascia (y = 296..348)
  paintConservatoryBalcony(ctx, W, padX, columnXs);

  // 6. Trailing lush green ivy vines draping along the pillars, roof ribs & balcony cornice
  paintIvyCluster(ctx, 186, 152, 32, 92, 1.1);
  paintIvyCluster(ctx, 364, 154, 40, 118, 2.4);
  paintIvyCluster(ctx, 532, 134, 44, 142, 3.7);
  paintIvyCluster(ctx, 756, 136, 44, 138, 4.9);
  paintIvyCluster(ctx, 916, 154, 38, 112, 6.2);
  paintIvyCluster(ctx, 1094, 152, 32, 94, 7.5);
  // Ivy draping gently over the balcony fascia beam
  paintIvyCluster(ctx, 514, 336, 44, 34, 8.3);
  paintIvyCluster(ctx, 774, 336, 44, 34, 9.1);
  paintIvyCluster(ctx, 74, 330, 48, 38, 10.2);
  paintIvyCluster(ctx, 1206, 330, 48, 38, 11.4);

  // 7. Glossy warm golden hardwood surround + vivid emerald-green inner court (y = horizonY..H + padBottom)
  const floorGrad = ctx.createLinearGradient(0, horizonY, 0, H + padBottom);
  floorGrad.addColorStop(0, '#D49A52');
  floorGrad.addColorStop(0.28, '#E4B168');
  floorGrad.addColorStop(0.68, '#DC9F50');
  floorGrad.addColorStop(1, '#BE7F36');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(-padX, horizonY, W + padX * 2, H - horizonY + padBottom);

  // Perspective hardwood planks on the golden surround
  paintPerspectivePlankGrid(
    ctx,
    W,
    H,
    horizonY,
    padX,
    padBottom,
    'rgba(120, 72, 26, 0.24)',
    'rgba(255, 240, 198, 0.14)',
    15
  );
  paintPerspectiveVerticalPlanks(
    ctx,
    W,
    H,
    horizonY,
    padBottom,
    'rgba(120, 72, 26, 0.17)',
    12
  );

  // Subtle warm baseboard shadow along back & side walls
  const wallShadow = ctx.createLinearGradient(0, horizonY, 0, horizonY + 34);
  wallShadow.addColorStop(0, 'rgba(68, 44, 20, 0.28)');
  wallShadow.addColorStop(1, 'rgba(68, 44, 20, 0)');
  ctx.fillStyle = wallShadow;
  ctx.fillRect(-padX, horizonY, W + padX * 2, 34);

  // Vivid emerald-green inner volleyball court rectangle (exact perspective trapezoid aligned to CONFIG.court)
  const { leftBoundX, rightBoundX } = CONFIG.court;
  const { backLineY, frontLineY, backLeftX, backRightX } = SUNLIT_GYM_LAYOUT;
  const tFloor = (floorY - backLineY) / (frontLineY - backLineY);
  const frontLeftX = backLeftX + (leftBoundX - backLeftX) / tFloor;
  const frontRightX = backRightX + (rightBoundX - backRightX) / tFloor;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(backLeftX, backLineY);
  ctx.lineTo(backRightX, backLineY);
  ctx.lineTo(frontRightX, frontLineY);
  ctx.lineTo(frontLeftX, frontLineY);
  ctx.closePath();
  ctx.clip();

  const courtGreenGrad = ctx.createLinearGradient(0, backLineY, 0, frontLineY);
  courtGreenGrad.addColorStop(0, '#72BE82');
  courtGreenGrad.addColorStop(0.38, '#5EB072');
  courtGreenGrad.addColorStop(0.76, '#50A165');
  courtGreenGrad.addColorStop(1, '#449259');
  ctx.fillStyle = courtGreenGrad;
  ctx.fillRect(frontLeftX - 4, backLineY - 2, frontRightX - frontLeftX + 8, frontLineY - backLineY + 4);

  // Subtle glossy sport-court perspective sheen bands across the emerald court
  ctx.fillStyle = 'rgba(220, 255, 224, 0.08)';
  for (let b = 0; b < 5; b++) {
    const by0 = backLineY + ((frontLineY - backLineY) * b) / 5;
    if (b % 2 === 0) {
      ctx.fillRect(frontLeftX - 4, by0, frontRightX - frontLeftX + 8, (frontLineY - backLineY) / 5);
    }
  }

  // 4 bright sunlit specular pools across the emerald court (matching midori.png!)
  paintSoftGlow(ctx, 372, 560, 128, 36, 'rgba(244, 255, 206, 0.56)', 'rgba(244, 255, 206, 0)');
  paintSoftGlow(ctx, 548, 566, 112, 34, 'rgba(244, 255, 206, 0.48)', 'rgba(244, 255, 206, 0)');
  paintSoftGlow(ctx, 742, 566, 112, 34, 'rgba(244, 255, 206, 0.46)', 'rgba(244, 255, 206, 0)');
  paintSoftGlow(ctx, 914, 560, 126, 36, 'rgba(244, 255, 206, 0.54)', 'rgba(244, 255, 206, 0)');

  ctx.restore();

  // Warm sunlit floor bounce reflections on the golden hardwood outside the green court
  paintSoftGlow(ctx, 180, 588, 190, 44, 'rgba(255, 246, 198, 0.34)', 'rgba(255, 246, 198, 0)');
  paintSoftGlow(ctx, 1100, 588, 190, 44, 'rgba(255, 244, 196, 0.28)', 'rgba(255, 244, 196, 0)');
  paintSoftGlow(ctx, 640, 668, 360, 46, 'rgba(255, 242, 194, 0.24)', 'rgba(255, 242, 194, 0)');

  // 8. White masonry botanical planters & potted tropical palms along the 1st-floor wall & side wings
  paintBotanicalPlanter(ctx, BACK_LEFT_CORNER + 12, horizonY - 36, 168, 36, 1);
  paintBotanicalPlanter(ctx, 372, horizonY - 36, 152, 36, 4);
  paintBotanicalPlanter(ctx, CENTER_WALL_RIGHT + 8, horizonY - 36, 152, 36, 7);
  paintBotanicalPlanter(ctx, 924, horizonY - 36, 168, 36, 10);

  // Lush potted plants flanking the center warm plaster wall & side wings (clear of sidelines benches & flip board)
  paintPottedConservatoryPlant(ctx, CENTER_WALL_LEFT + 28, horizonY + 2, 0.94, 15);
  paintPottedConservatoryPlant(ctx, CENTER_WALL_RIGHT - 28, horizonY + 2, 0.94, 19);

  // Foreground perspective side-wall planters & tall palms framing left & right edges
  paintPottedConservatoryPlant(ctx, 148, horizonY + 14, 1.18, 27);
  paintPottedConservatoryPlant(ctx, 1132, horizonY + 14, 1.18, 31);
  paintBotanicalPlanter(ctx, 42, horizonY + 8, 92, 34, 14);
  paintBotanicalPlanter(ctx, 1146, horizonY + 8, 92, 34, 17);
  paintPottedConservatoryPlant(ctx, 26, horizonY + 56, 1.42, 35);
  paintPottedConservatoryPlant(ctx, 1254, horizonY + 56, 1.42, 39);

  // 9. Regulation perspective volleyball court lines (100% physics aligned with CONFIG.court)
  paintPerspectiveCourtLines(ctx, floorY, 'rgba(255, 252, 232, 0.16)');
}

/**
 * Layer 2b (Offscreen Cached):
 * Warm golden morning sunbeams streaming diagonally through the vaulted glass dome
 * and 1st-floor botanical conservatory windows.
 */
export function paintMidoriBeams(
  ctx: CanvasRenderingContext2D,
  W: number,
  floorY: number
): void {
  const beamEndY = floorY + 52;
  const shafts = [
    { x: 64, w: 164, shift: 248, topY: 18, alpha: 0.19 },
    { x: 256, w: 158, shift: 232, topY: 56, alpha: 0.17 },
    { x: 468, w: 148, shift: 214, topY: 82, alpha: 0.14 },
    { x: 696, w: 148, shift: 204, topY: 86, alpha: 0.12 },
    { x: 904, w: 156, shift: 196, topY: 64, alpha: 0.13 },
  ] as const;

  for (let i = 0; i < shafts.length; i++) {
    const s = shafts[i];
    const grad = ctx.createLinearGradient(s.x, s.topY, s.x + s.shift + s.w * 0.5, beamEndY);
    grad.addColorStop(0, `rgba(255, 252, 214, ${s.alpha})`);
    grad.addColorStop(0.45, `rgba(255, 248, 202, ${s.alpha * 0.58})`);
    grad.addColorStop(0.82, `rgba(255, 245, 198, ${s.alpha * 0.22})`);
    grad.addColorStop(1, 'rgba(255, 245, 198, 0)');
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(s.x, s.topY);
    ctx.lineTo(s.x + s.w, s.topY);
    ctx.lineTo(s.x + s.w + s.shift + 34, beamEndY);
    ctx.lineTo(s.x + s.shift - 18, beamEndY);
    ctx.closePath();
    ctx.fill();
  }

  // Soft sunlit shimmer shafts streaming down through the 1st-floor botanical windows
  const lowWindows = [232, 316, 424, 816, 944, 1034];
  for (let i = 0; i < lowWindows.length; i++) {
    const wx = lowWindows[i];
    const g = ctx.createLinearGradient(wx, 356, wx + 46, 512);
    g.addColorStop(0, 'rgba(255, 254, 228, 0.22)');
    g.addColorStop(0.65, 'rgba(255, 252, 218, 0.08)');
    g.addColorStop(1, 'rgba(255, 252, 218, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(wx - 22, 356);
    ctx.lineTo(wx + 22, 356);
    ctx.lineTo(wx + 66, 512);
    ctx.lineTo(wx + 12, 512);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle warm atmospheric corner glow on upper-left roof glass
  paintSoftGlow(ctx, W * 0.14, 96, 260, 140, 'rgba(255, 250, 212, 0.18)', 'rgba(255, 250, 212, 0)');
}

/**
 * Helper: Draw one gently swaying Victorian hanging woven fern basket.
 */
function drawHangingFernBasket(
  ctx: CanvasRenderingContext2D,
  spec: HangingBasketSpec,
  swayAngle: number
): void {
  const { x, anchorY, chainLen, scale } = spec;

  ctx.save();
  ctx.translate(x, anchorY);
  ctx.rotate(swayAngle);

  // Main suspension rod & 3-point hanging chains
  const potY = chainLen;
  ctx.strokeStyle = STEEL_DARK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, potY - 26 * scale);
  ctx.moveTo(0, potY - 26 * scale);
  ctx.lineTo(-16 * scale, potY);
  ctx.moveTo(0, potY - 26 * scale);
  ctx.lineTo(16 * scale, potY);
  ctx.moveTo(0, potY - 26 * scale);
  ctx.lineTo(0, potY);
  ctx.stroke();

  ctx.translate(0, potY);
  ctx.scale(scale, scale);

  // Back arching fern fronds
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const ang = -Math.PI * 0.96 + t * Math.PI * 0.92;
    const len = 32 + (i % 3) * 9;
    const tx = Math.cos(ang) * len;
    const ty = Math.sin(ang) * len + 10;
    const cx = tx * 0.55;
    const cy = ty * 0.45 - 14;

    ctx.fillStyle = i % 2 === 0 ? '#508D4A' : '#6DAE5A';
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.quadraticCurveTo(cx - 5, cy - 3, tx, ty);
    ctx.quadraticCurveTo(cx + 5, cy + 4, 0, 2);
    ctx.closePath();
    ctx.fill();
  }

  // Woven terracotta/wicker half-sphere basket
  const basketGrad = ctx.createLinearGradient(-18, 0, 18, 20);
  basketGrad.addColorStop(0, '#C78A56');
  basketGrad.addColorStop(0.55, '#9F6638');
  basketGrad.addColorStop(1, '#754624');
  ctx.fillStyle = basketGrad;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-18, 0);
  ctx.quadraticCurveTo(-16, 22, 0, 23);
  ctx.quadraticCurveTo(16, 22, 18, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Woven basket texture lines
  ctx.strokeStyle = 'rgba(58, 42, 42, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-16, 7);
  ctx.quadraticCurveTo(0, 12, 16, 7);
  ctx.moveTo(-12, 14);
  ctx.quadraticCurveTo(0, 18, 12, 14);
  ctx.stroke();

  // Cascading foreground fern fronds & trailing ivy tendrils
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    const spread = (t - 0.5) * 46;
    const drop = 16 + Math.abs(t - 0.5) * 28 + (i % 2) * 8;
    ctx.fillStyle = i % 2 === 0 ? '#7FC064' : '#5D9B50';
    ctx.beginPath();
    ctx.moveTo(spread * 0.35, -3);
    ctx.quadraticCurveTo(spread * 0.95, drop * 0.35, spread * 1.15, drop);
    ctx.quadraticCurveTo(spread * 0.65, drop * 0.55, spread * 0.15, 2);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Layer 3 (Per-Frame Live Pass, Zero-GC):
 * Gently swaying hanging woven fern baskets, sunlit conservatory pollen motes,
 * synchronized analog wall clock on the center warm plaster wall, and emerald flip scoreboard.
 */
export function drawMidoriLiveLayer(
  ctx: CanvasRenderingContext2D,
  W: number,
  animTime: number,
  cheerTimer: number,
  board: Readonly<MatchBoardState> = DEFAULT_MATCH_BOARD_STATE
): void {
  const safeTime = Number.isFinite(animTime) ? animTime : 0;
  const safeCheer = Number.isFinite(cheerTimer) ? Math.max(0, Math.min(2, cheerTimer)) : 0;
  const swayBoost = 1 + safeCheer * 0.4;

  // 1. Gently swaying hanging woven fern baskets
  for (let i = 0; i < HANGING_BASKETS.length; i++) {
    const spec = HANGING_BASKETS[i];
    const sway = Math.sin(safeTime * spec.speed + spec.phase) * 0.028 * swayBoost;
    drawHangingFernBasket(ctx, spec, sway);
  }

  // 2. Drifting sunlit conservatory pollen / dust motes
  for (let i = 0; i < CONSERVATORY_MOTES.length; i++) {
    const m = CONSERVATORY_MOTES[i];
    const mx = m.x + Math.sin(safeTime * m.speed + m.phase) * 14;
    const my = m.y + Math.cos(safeTime * (m.speed * 0.8) + m.phase) * 9;
    const alpha = 0.28 + 0.24 * Math.sin(safeTime * 1.4 + m.phase);
    ctx.fillStyle = `rgba(255, 253, 224, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(mx, my, m.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Synchronized analog wall clock on the center warm plaster wall
  drawSyncedAnalogClock25d(ctx, W * 0.5 + 88, 378, 17, board.elapsedSec, '#FFFDF6', '#4A6E58');

  // 4. Compact emerald court flip scoreboard (cleanly clear of sidelines benches)
  paintCompactCourtFlipBoard(ctx, 804, SUNLIT_GYM_LAYOUT.horizonY, board, '#2E7D5B', '#1F5C42');
}
