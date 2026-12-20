import {
  DEFAULT_MATCH_BOARD_STATE,
  SUNLIT_GYM_LAYOUT,
  paintPerspectiveCourtLines,
  type MatchBoardState,
} from '../sunlitGym25d';
import {
  OUTLINE,
  drawSyncedAnalogClock25d,
  isLegacyBakedCrowdSuppressed,
  paintBalconyRailing,
  paintCompactCourtFlipBoard,
  paintSoftGlow,
} from './shared25d';

// Procedural 2.5D Winter Glass-Dome Arena renderer for 'shirayuki' (Shirayuki Academy).
// 100% Canvas 2D vector/gradient rendering: zero external images, zero ctx.shadowBlur, Zero-GC live pass.

const STEEL_OUTLINE = '#3D4D60';

interface WinterSpectator {
  x: number;
  seated: boolean;
  scale: number;
  coatColor: string;
  coatShadow: string;
  scarfColor: string;
  hairColor: string;
  phase: number;
  hasMegaphone: boolean;
  side: -1 | 1;
}

// Pre-allocated deterministic winter spectator roster on the 2nd-floor balcony (Zero-GC)
const SHIRAYUKI_SPECTATORS: readonly WinterSpectator[] = (() => {
  const spots: Array<{ x: number; seated: boolean; megaphone?: boolean }> = [
    // Far-left standing group
    { x: 64, seated: false },
    { x: 86, seated: false },
    { x: 108, seated: false },
    { x: 132, seated: false },
    { x: 158, seated: false, megaphone: true },
    // Mid-left balcony cluster
    { x: 236, seated: true },
    { x: 266, seated: false },
    { x: 294, seated: true },
    { x: 334, seated: false },
    { x: 366, seated: true },
    { x: 396, seated: false },
    { x: 424, seated: false },
    { x: 454, seated: true },
    { x: 488, seated: false },
    // Mid-right balcony cluster
    { x: 832, seated: true },
    { x: 866, seated: false },
    { x: 896, seated: true },
    { x: 926, seated: false },
    { x: 992, seated: false },
    { x: 1020, seated: true },
    { x: 1054, seated: false, megaphone: true },
    { x: 1090, seated: true },
    // Far-right standing group
    { x: 1162, seated: false },
    { x: 1184, seated: false },
    { x: 1208, seated: false },
    { x: 1232, seated: false },
  ];

  const coats: Array<[string, string, string]> = [
    ['#4D627A', '#37485C', '#D8E7F5'],
    ['#6F7E91', '#546273', '#C9464A'],
    ['#3B4960', '#2A3548', '#F2F6FA'],
    ['#8C535A', '#6B3D43', '#EDE7DC'],
    ['#5A6E6D', '#435453', '#D9B87A'],
    ['#867364', '#69584B', '#E3EEF8'],
    ['#466482', '#314A63', '#D9534F'],
    ['#585E70', '#404554', '#C5DCF0'],
  ];

  const hairs = ['#382B2B', '#4B3A32', '#2E3444', '#634E42', '#3D3538', '#52443C'];
  const list: WinterSpectator[] = [];

  for (let i = 0; i < spots.length; i++) {
    const sp = spots[i];
    const [coatColor, coatShadow, scarfColor] = coats[(i * 3 + (sp.seated ? 1 : 0)) % coats.length];
    list.push({
      x: sp.x,
      seated: sp.seated,
      scale: sp.seated ? 0.88 : 0.94 + (i % 3) * 0.03,
      coatColor,
      coatShadow,
      scarfColor,
      hairColor: hairs[(i * 5 + 2) % hairs.length],
      phase: i * 0.83,
      hasMegaphone: Boolean(sp.megaphone),
      side: sp.x < 640 ? 1 : -1,
    });
  }
  return list;
})();

const DOME_LAMP_XS = [174, 492, 788, 1106] as const;
const LED_BAR_XS = [258, 524, 756, 1022] as const;

/**
 * Helper: paint a tiered snow-laden evergreen pine tree.
 */
function paintSnowyPine(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  height: number,
  halfW: number,
  depthAlpha: number = 1
): void {
  ctx.save();
  ctx.globalAlpha = depthAlpha;

  // Trunk
  ctx.fillStyle = '#4A5966';
  ctx.fillRect(cx - Math.max(2, halfW * 0.1), baseY - height * 0.22, Math.max(4, halfW * 0.2), height * 0.24);

  const tiers = 5;
  for (let t = 0; t < tiers; t++) {
    const frac = t / (tiers - 1); // 0 = bottom, 1 = top
    const tierBotY = baseY - height * (0.14 + frac * 0.68);
    const tierTopY = tierBotY - height * (0.28 - frac * 0.07);
    const w = halfW * (1 - frac * 0.68);

    // Dark evergreen boughs
    ctx.fillStyle = t % 2 === 0 ? '#4B676E' : '#58757C';
    ctx.beginPath();
    ctx.moveTo(cx, tierTopY);
    ctx.lineTo(cx + w, tierBotY + 3);
    ctx.quadraticCurveTo(cx + w * 0.48, tierBotY + 7, cx, tierBotY + 2);
    ctx.quadraticCurveTo(cx - w * 0.48, tierBotY + 7, cx - w, tierBotY + 3);
    ctx.closePath();
    ctx.fill();

    // Right shaded foliage facet
    ctx.fillStyle = 'rgba(42, 62, 70, 0.34)';
    ctx.beginPath();
    ctx.moveTo(cx, tierTopY);
    ctx.lineTo(cx + w, tierBotY + 3);
    ctx.quadraticCurveTo(cx + w * 0.48, tierBotY + 7, cx, tierBotY + 2);
    ctx.closePath();
    ctx.fill();

    // Soft sculpted snow pillow resting on top of each bough tier
    const snowDrop = (tierBotY - tierTopY) * 0.56;
    ctx.fillStyle = '#E6F2FC';
    ctx.beginPath();
    ctx.moveTo(cx, tierTopY - 1);
    ctx.lineTo(cx + w * 0.86, tierTopY + snowDrop + 2);
    ctx.quadraticCurveTo(cx + w * 0.52, tierTopY + snowDrop + 7, cx + w * 0.22, tierTopY + snowDrop + 1);
    ctx.quadraticCurveTo(cx, tierTopY + snowDrop + 6, cx - w * 0.24, tierTopY + snowDrop + 1);
    ctx.quadraticCurveTo(cx - w * 0.56, tierTopY + snowDrop + 6, cx - w * 0.86, tierTopY + snowDrop + 2);
    ctx.closePath();
    ctx.fill();

    // Crisp sunlit snow highlight on upper-left ridge
    ctx.fillStyle = '#F8FCFF';
    ctx.beginPath();
    ctx.moveTo(cx, tierTopY - 1);
    ctx.lineTo(cx + w * 0.36, tierTopY + snowDrop * 0.66);
    ctx.quadraticCurveTo(cx - w * 0.08, tierTopY + snowDrop * 0.88, cx - w * 0.78, tierTopY + snowDrop + 1);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Helper: paint a faceted snow-capped alpine mountain peak.
 */
function paintAlpinePeak(
  ctx: CanvasRenderingContext2D,
  peakX: number,
  peakY: number,
  leftBaseX: number,
  rightBaseX: number,
  baseY: number,
  litColor: string,
  midColor: string,
  shadeColor: string
): void {
  // Base snow body
  ctx.fillStyle = midColor;
  ctx.beginPath();
  ctx.moveTo(leftBaseX, baseY);
  ctx.lineTo(peakX - (peakX - leftBaseX) * 0.44, peakY + (baseY - peakY) * 0.42);
  ctx.lineTo(peakX, peakY);
  ctx.lineTo(peakX + (rightBaseX - peakX) * 0.46, peakY + (baseY - peakY) * 0.38);
  ctx.lineTo(rightBaseX, baseY);
  ctx.closePath();
  ctx.fill();

  // Sunlit left snow facet
  ctx.fillStyle = litColor;
  ctx.beginPath();
  ctx.moveTo(peakX, peakY);
  ctx.lineTo(peakX - (peakX - leftBaseX) * 0.44, peakY + (baseY - peakY) * 0.42);
  ctx.lineTo(leftBaseX, baseY);
  ctx.lineTo(peakX + (rightBaseX - peakX) * 0.08, baseY);
  ctx.lineTo(peakX - (peakX - leftBaseX) * 0.06, peakY + (baseY - peakY) * 0.56);
  ctx.closePath();
  ctx.fill();

  // Glacial-blue shaded right ridge facet
  ctx.fillStyle = shadeColor;
  ctx.beginPath();
  ctx.moveTo(peakX, peakY);
  ctx.lineTo(peakX + (rightBaseX - peakX) * 0.46, peakY + (baseY - peakY) * 0.38);
  ctx.lineTo(rightBaseX, baseY);
  ctx.lineTo(peakX + (rightBaseX - peakX) * 0.06, baseY);
  ctx.lineTo(peakX - (peakX - leftBaseX) * 0.06, peakY + (baseY - peakY) * 0.56);
  ctx.closePath();
  ctx.fill();

  // Secondary sunlit spur on the shaded flank
  ctx.fillStyle = 'rgba(240, 249, 255, 0.55)';
  ctx.beginPath();
  ctx.moveTo(peakX + (rightBaseX - peakX) * 0.24, peakY + (baseY - peakY) * 0.32);
  ctx.lineTo(peakX + (rightBaseX - peakX) * 0.46, peakY + (baseY - peakY) * 0.38);
  ctx.lineTo(peakX + (rightBaseX - peakX) * 0.62, baseY);
  ctx.lineTo(peakX + (rightBaseX - peakX) * 0.36, baseY);
  ctx.closePath();
  ctx.fill();
}

/**
 * Layer 0 (Offscreen Cached, Parallax):
 * Crisp pale winter sky, snow-capped alpine mountain panorama, and tiered snow-laden evergreen pines.
 */
export function paintShirayukiFarSky(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  padX: number,
  padTop: number
): void {
  // Crisp pale winter sky gradient
  const skyGrad = ctx.createLinearGradient(0, -padTop, 0, 320);
  skyGrad.addColorStop(0, '#B1C9E1');
  skyGrad.addColorStop(0.32, '#C8DCEF');
  skyGrad.addColorStop(0.68, '#E1EEF9');
  skyGrad.addColorStop(0.92, '#F2F8FD');
  skyGrad.addColorStop(1, '#E7F1FA');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-padX, -padTop, W + padX * 2, H + padTop);

  // Soft diffused winter sky glow near upper center
  paintSoftGlow(ctx, W * 0.5, 96, 460, 145, 'rgba(255, 255, 255, 0.55)', 'rgba(235, 246, 255, 0)');

  // Faint winter cloud bands
  ctx.fillStyle = 'rgba(252, 254, 255, 0.48)';
  const cloudBands = [
    { x: 210, y: 128, rx: 140, ry: 22 },
    { x: 640, y: 108, rx: 220, ry: 26 },
    { x: 1060, y: 132, rx: 155, ry: 22 },
  ];
  for (let i = 0; i < cloudBands.length; i++) {
    const c = cloudBands[i];
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, c.rx, c.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Far distant misty alpine silhouette range
  ctx.fillStyle = '#C4D7E9';
  ctx.beginPath();
  ctx.moveTo(-padX, 305);
  ctx.lineTo(70, 232);
  ctx.lineTo(185, 256);
  ctx.lineTo(310, 224);
  ctx.lineTo(445, 244);
  ctx.lineTo(585, 236);
  ctx.lineTo(710, 248);
  ctx.lineTo(845, 226);
  ctx.lineTo(985, 242);
  ctx.lineTo(1145, 222);
  ctx.lineTo(W + padX, 250);
  ctx.lineTo(W + padX, 315);
  ctx.lineTo(-padX, 315);
  ctx.closePath();
  ctx.fill();

  // Midground majestic snow-capped alpine mountain range
  paintAlpinePeak(ctx, 110, 212, -padX - 40, 285, 306, '#F4FAFF', '#DFECF7', '#A5C0D9');
  paintAlpinePeak(ctx, 438, 198, 252, 616, 306, '#F8FCFF', '#E5F1FA', '#9EBAD6');
  paintAlpinePeak(ctx, 646, 228, 495, 792, 306, '#F4FAFF', '#E2EEF9', '#ACC4DC');
  paintAlpinePeak(ctx, 844, 202, 678, 1034, 306, '#F8FCFF', '#E4F0FA', '#9DBAD6');
  paintAlpinePeak(ctx, 1152, 208, 968, W + padX + 40, 306, '#F4FAFF', '#DFECF7', '#A4BFD8');

  // Secondary sunlit alpine ridge accents
  paintAlpinePeak(ctx, 354, 228, 226, 468, 306, '#F5FAFF', '#E3EFF9', '#AEC6DD');
  paintAlpinePeak(ctx, 948, 230, 822, 1084, 306, '#F5FAFF', '#E3EFF9', '#AEC6DD');

  // Misty winter foothill haze
  const mistGrad = ctx.createLinearGradient(0, 244, 0, 306);
  mistGrad.addColorStop(0, 'rgba(232, 243, 252, 0)');
  mistGrad.addColorStop(0.65, 'rgba(234, 244, 253, 0.52)');
  mistGrad.addColorStop(1, 'rgba(240, 247, 254, 0.85)');
  ctx.fillStyle = mistGrad;
  ctx.fillRect(-padX, 244, W + padX * 2, 66);

  // Distant winter treeline silhouette along foothills
  ctx.fillStyle = '#9BB4C9';
  ctx.beginPath();
  ctx.moveTo(-padX, 304);
  for (let x = -padX; x <= W + padX; x += 26) {
    const h = 10 + ((Math.abs(Math.floor(x * 13)) % 11) * 1.4);
    ctx.lineTo(x + 13, 294 - h);
    ctx.lineTo(x + 26, 296);
  }
  ctx.lineTo(W + padX, 320);
  ctx.lineTo(-padX, 320);
  ctx.closePath();
  ctx.fill();

  // Tiered snow-laden evergreen pine trees (left, center-flanks & right)
  // Distant flank pines
  paintSnowyPine(ctx, 294, 296, 62, 24, 0.72);
  paintSnowyPine(ctx, 396, 298, 46, 18, 0.58);
  paintSnowyPine(ctx, 916, 296, 56, 22, 0.68);
  paintSnowyPine(ctx, 1006, 298, 52, 20, 0.65);

  // Midground & foreground hero pines on left & right
  paintSnowyPine(ctx, -18, 292, 126, 48, 0.92);
  paintSnowyPine(ctx, 34, 292, 118, 44, 0.96);
  paintSnowyPine(ctx, 90, 294, 86, 32, 0.82);
  paintSnowyPine(ctx, 226, 295, 112, 42, 0.95);

  paintSnowyPine(ctx, 1102, 295, 114, 43, 0.95);
  paintSnowyPine(ctx, 1192, 294, 84, 32, 0.84);
  paintSnowyPine(ctx, 1244, 292, 118, 44, 0.96);
  paintSnowyPine(ctx, 1296, 292, 126, 48, 0.92);

  // Soft snow-covered ground plane below horizon behind lower windows
  const groundGrad = ctx.createLinearGradient(0, 292, 0, 480);
  groundGrad.addColorStop(0, '#EBF4FC');
  groundGrad.addColorStop(1, '#CFE0EF');
  ctx.fillStyle = groundGrad;
  ctx.fillRect(-padX, 292, W + padX * 2, 196);

  // Subtle outdoor falling snowflakes across the sky
  ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
  for (let i = 0; i < 64; i++) {
    const sx = -padX + ((i * 97 + 31) % (W + padX * 2));
    const sy = 40 + ((i * 53 + 17) % 246);
    const r = i % 4 === 0 ? 2.1 : 1.3;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Helper: paint a sculpted snowdrift pillow along a horizontal span.
 */
function paintSnowdrift(
  ctx: CanvasRenderingContext2D,
  x1: number,
  x2: number,
  baseY: number,
  maxH: number,
  bumps: number,
  seed: number
): void {
  const span = x2 - x1;
  if (span <= 2) return;

  // Soft blue-grey underside shadow
  ctx.fillStyle = '#C0D5E8';
  ctx.beginPath();
  ctx.moveTo(x1, baseY + 2);
  for (let i = 0; i <= bumps; i++) {
    const t = i / bumps;
    const px = x1 + span * t;
    const edgeFade = Math.sin(t * Math.PI);
    const wave = 0.58 + 0.42 * Math.sin(i * 2.1 + seed);
    const py = baseY - maxH * edgeFade * wave;
    if (i === 0) {
      ctx.lineTo(px, py + 2);
    } else {
      const prevT = (i - 0.5) / bumps;
      const cx = x1 + span * prevT;
      const cFade = Math.sin(prevT * Math.PI);
      const cy = baseY - maxH * 1.15 * cFade * (0.65 + 0.35 * Math.cos(i * 1.7 + seed));
      ctx.quadraticCurveTo(cx, cy + 1.5, px, py + 2);
    }
  }
  ctx.lineTo(x2, baseY + 2);
  ctx.closePath();
  ctx.fill();

  // Crisp bright white snow top
  ctx.fillStyle = '#F7FBFF';
  ctx.beginPath();
  ctx.moveTo(x1 + 2, baseY);
  for (let i = 0; i <= bumps; i++) {
    const t = i / bumps;
    const px = x1 + span * t;
    const edgeFade = Math.sin(t * Math.PI);
    const wave = 0.58 + 0.42 * Math.sin(i * 2.1 + seed);
    const py = baseY - maxH * edgeFade * wave;
    if (i === 0) {
      ctx.lineTo(px + 2, py);
    } else {
      const prevT = (i - 0.5) / bumps;
      const cx = x1 + span * prevT;
      const cFade = Math.sin(prevT * Math.PI);
      const cy = baseY - maxH * 1.15 * cFade * (0.65 + 0.35 * Math.cos(i * 1.7 + seed));
      ctx.quadraticCurveTo(cx, cy, px, py);
    }
  }
  ctx.lineTo(x2 - 2, baseY);
  ctx.closePath();
  ctx.fill();
}

/**
 * Helper: paint a vivid crimson camellia flower with layered petals and golden stamen.
 */
function paintCamelliaBloom(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number
): void {
  // Deep crimson outer petals
  ctx.fillStyle = '#B8262E';
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2 - 0.3;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * r * 0.52, cy + Math.sin(a) * r * 0.52, r * 0.56, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bright crimson inner petals
  ctx.fillStyle = '#E24542';
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2 + 0.3;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * r * 0.34, cy + Math.sin(a) * r * 0.34, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft petal highlight
  ctx.fillStyle = '#F67E76';
  ctx.beginPath();
  ctx.arc(cx - r * 0.16, cy - r * 0.16, r * 0.24, 0, Math.PI * 2);
  ctx.fill();

  // Golden yellow stamen center
  ctx.fillStyle = '#F8D862';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.24, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Helper: paint a snow-dusted camellia bush cluster behind the 1st-floor frosted glass.
 */
function paintCamelliaShrubCluster(
  ctx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  flipX: number
): void {
  const mounds = [
    { dx: 0, dy: -28, rx: 42, ry: 30 },
    { dx: 44 * flipX, dy: -20, rx: 32, ry: 24 },
    { dx: -44 * flipX, dy: -16, rx: 30, ry: 22 },
    { dx: 84 * flipX, dy: -14, rx: 28, ry: 18 },
    { dx: 132 * flipX, dy: -10, rx: 26, ry: 15 },
  ];

  // Deep foliage base
  ctx.fillStyle = '#2B4A3C';
  for (let i = 0; i < mounds.length; i++) {
    const m = mounds[i];
    ctx.beginPath();
    ctx.ellipse(baseX + m.dx, baseY + m.dy, m.rx, m.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mid-tone evergreen leaf clusters
  ctx.fillStyle = '#3E6954';
  for (let i = 0; i < mounds.length; i++) {
    const m = mounds[i];
    ctx.beginPath();
    ctx.ellipse(baseX + m.dx - 4 * flipX, baseY + m.dy - 5, m.rx * 0.78, m.ry * 0.74, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Snow dust caps on top of foliage mounds
  ctx.fillStyle = 'rgba(244, 250, 255, 0.88)';
  for (let i = 0; i < mounds.length; i++) {
    const m = mounds[i];
    ctx.beginPath();
    ctx.ellipse(baseX + m.dx, baseY + m.dy - m.ry * 0.62, m.rx * 0.64, m.ry * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Vivid crimson camellia flowers
  const flowers = [
    { dx: -24 * flipX, dy: -36, r: 7.2 },
    { dx: 4 * flipX, dy: -42, r: 7.8 },
    { dx: 24 * flipX, dy: -26, r: 6.8 },
    { dx: -10 * flipX, dy: -18, r: 6.5 },
    { dx: 48 * flipX, dy: -30, r: 6.8 },
    { dx: 66 * flipX, dy: -16, r: 6.2 },
    { dx: 92 * flipX, dy: -20, r: 6.2 },
    { dx: 132 * flipX, dy: -14, r: 5.8 },
    { dx: -48 * flipX, dy: -20, r: 6.0 },
  ];
  for (let i = 0; i < flowers.length; i++) {
    const f = flowers[i];
    paintCamelliaBloom(ctx, baseX + f.dx, baseY + f.dy, f.r);
  }
}

/**
 * Layer 1 (Offscreen Cached):
 * Grand snow-covered steel-and-glass dome arena with 1-point perspective trusses,
 * curved vaulted glass ribs, panoramic arched bays, ice-silver balcony with snow ledge,
 * frosted 1st-floor glass corridor with crimson camellias, and mirror-glossy icy-blue court.
 */
export function paintShirayukiInterior(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  floorY: number,
  horizonY: number,
  padX: number,
  padTop: number,
  padBottom: number
): void {
  const balconyRailTopY = 294;
  const balconyDeckY = 334;
  const balconyBottomY = 348;

  // Keep the entire vaulted glass dome & 2nd-floor panoramic window zone transparent so FarSky shows through
  ctx.clearRect(-padX, -padTop, W + padX * 2, balconyRailTopY + padTop + 4);

  paintVaultedGlassDomeAndBays(ctx, W, balconyRailTopY, padX, padTop);
  paintCeilingTrussesAndLights(ctx, W, padX, padTop);
  paintIceBalconyAndSnowLedge(ctx, W, balconyRailTopY, balconyDeckY, balconyBottomY, padX);
  paintFirstFloorFrostedCorridorAndProps(ctx, W, balconyBottomY, horizonY, padX);
  paintGlossyIceCourtFloor(ctx, W, H, floorY, horizonY, padX, padBottom);
}

function paintVaultedGlassDomeAndBays(
  ctx: CanvasRenderingContext2D,
  W: number,
  balconyTopY: number,
  padX: number,
  padTop: number
): void {
  const fasciaY = 110;

  // Subtle cool glass reflection tint across the panoramic dome panes
  const glassTint = ctx.createLinearGradient(0, -padTop, 0, balconyTopY);
  glassTint.addColorStop(0, 'rgba(182, 210, 236, 0.24)');
  glassTint.addColorStop(0.38, 'rgba(216, 234, 250, 0.14)');
  glassTint.addColorStop(0.72, 'rgba(232, 244, 255, 0.08)');
  glassTint.addColorStop(1, 'rgba(208, 228, 246, 0.16)');
  ctx.fillStyle = glassTint;
  ctx.fillRect(-padX, -padTop, W + padX * 2, balconyTopY + padTop);

  // Scalloped snowdrifts resting on the exterior curved glass roof panes along the upper bays
  const bayEdges = [166, 356, 544, 736, 924, 1114];
  for (let b = 0; b < bayEdges.length - 1; b++) {
    const x0 = bayEdges[b];
    const x1 = bayEdges[b + 1];
    const midX = (x0 + x1) * 0.5;
    const snowH = b === 2 ? 42 : 48;

    // Exterior snow drift shadow through glass
    ctx.fillStyle = 'rgba(196, 218, 238, 0.54)';
    ctx.beginPath();
    ctx.moveTo(x0, fasciaY + 2);
    ctx.lineTo(x1, fasciaY + 2);
    ctx.lineTo(x1, fasciaY + snowH * 0.72);
    ctx.quadraticCurveTo(midX + (x1 - x0) * 0.24, fasciaY + snowH * 1.15, midX, fasciaY + snowH * 0.85);
    ctx.quadraticCurveTo(midX - (x1 - x0) * 0.24, fasciaY + snowH * 1.18, x0, fasciaY + snowH * 0.74);
    ctx.closePath();
    ctx.fill();

    // Bright frosted white snow upper layer
    ctx.fillStyle = 'rgba(246, 251, 255, 0.74)';
    ctx.beginPath();
    ctx.moveTo(x0, fasciaY + 2);
    ctx.lineTo(x1, fasciaY + 2);
    ctx.lineTo(x1, fasciaY + snowH * 0.48);
    ctx.quadraticCurveTo(midX + (x1 - x0) * 0.22, fasciaY + snowH * 0.88, midX, fasciaY + snowH * 0.62);
    ctx.quadraticCurveTo(midX - (x1 - x0) * 0.22, fasciaY + snowH * 0.9, x0, fasciaY + snowH * 0.5);
    ctx.closePath();
    ctx.fill();
  }

  // Curved side-dome snowdrifts on far-left & far-right glass vaults
  for (const side of [-1, 1] as const) {
    const outerX = side < 0 ? -padX : W + padX;
    const innerX = side < 0 ? 166 : 1114;
    ctx.fillStyle = 'rgba(235, 245, 254, 0.52)';
    ctx.beginPath();
    ctx.moveTo(outerX, fasciaY + 2);
    ctx.lineTo(innerX, fasciaY + 2);
    ctx.quadraticCurveTo(innerX + side * 90, fasciaY + 62, outerX, fasciaY + 116);
    ctx.closePath();
    ctx.fill();
  }

  // Horizontal arched dome purlin bars spanning the panoramic glass
  ctx.strokeStyle = '#6E859E';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  // Upper curved transom bar
  ctx.moveTo(-padX, 184);
  ctx.quadraticCurveTo(W * 0.5, 134, W + padX, 184);
  // Mid panoramic horizontal transom bar
  ctx.moveTo(-padX, 242);
  ctx.quadraticCurveTo(W * 0.5, 206, W + padX, 242);
  ctx.stroke();

  ctx.strokeStyle = '#C7D8E8';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-padX, 182.5);
  ctx.quadraticCurveTo(W * 0.5, 132.5, W + padX, 182.5);
  ctx.moveTo(-padX, 240.5);
  ctx.quadraticCurveTo(W * 0.5, 204.5, W + padX, 240.5);
  ctx.stroke();

  // Curved side-dome secondary ribs on left & right wings
  const sideRibOffsets = [52, 110];
  for (let i = 0; i < sideRibOffsets.length; i++) {
    const off = sideRibOffsets[i];
    for (const side of [-1, 1] as const) {
      const botX = side < 0 ? off : W - off;
      const topX = side < 0 ? off + 72 : W - (off + 72);
      const ctrlX = side < 0 ? off + 18 : W - (off + 18);

      ctx.strokeStyle = STEEL_OUTLINE;
      ctx.lineWidth = 7.5;
      ctx.beginPath();
      ctx.moveTo(botX, balconyTopY);
      ctx.quadraticCurveTo(ctrlX, 172, topX, fasciaY);
      ctx.stroke();

      ctx.strokeStyle = '#90A7BF';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(botX, balconyTopY);
      ctx.quadraticCurveTo(ctrlX, 172, topX, fasciaY);
      ctx.stroke();

      ctx.strokeStyle = '#D2E1EF';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(botX - side * 1.4, balconyTopY);
      ctx.quadraticCurveTo(ctrlX - side * 1.4, 172, topX - side * 1.4, fasciaY);
      ctx.stroke();
    }
  }

  // Secondary vertical center mullions inside each of the 5 panoramic bays
  for (let b = 0; b < bayEdges.length - 1; b++) {
    const midX = (bayEdges[b] + bayEdges[b + 1]) * 0.5;
    const lean = (midX - W * 0.5) * 0.08;
    ctx.strokeStyle = '#6D839C';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(midX, balconyTopY);
    ctx.quadraticCurveTo(midX - lean * 0.4, 195, midX - lean, fasciaY);
    ctx.stroke();

    ctx.strokeStyle = '#C4D6E7';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(midX - 1, balconyTopY);
    ctx.quadraticCurveTo(midX - lean * 0.4 - 1, 195, midX - lean - 1, fasciaY);
    ctx.stroke();
  }

  // 6 Primary Ice-Steel Curved Vaulted Dome Arch Ribs framing the 5 panoramic winter bays
  for (let i = 0; i < bayEdges.length; i++) {
    const bx = bayEdges[i];
    const distFromCenter = bx - W * 0.5;
    const topX = bx - distFromCenter * 0.12;
    const ctrlX = bx - distFromCenter * 0.03;

    // Outer structural outline
    ctx.strokeStyle = STEEL_OUTLINE;
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.moveTo(bx, balconyTopY + 2);
    ctx.quadraticCurveTo(ctrlX, 192, topX, fasciaY - 2);
    ctx.stroke();

    // Steel rib core
    ctx.strokeStyle = '#8FA6BE';
    ctx.lineWidth = 11.5;
    ctx.beginPath();
    ctx.moveTo(bx, balconyTopY + 2);
    ctx.quadraticCurveTo(ctrlX, 192, topX, fasciaY - 2);
    ctx.stroke();

    // Inner bright bevel
    ctx.strokeStyle = '#C6D7E8';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(bx - 2.6, balconyTopY + 2);
    ctx.quadraticCurveTo(ctrlX - 2.6, 192, topX - 2.6, fasciaY - 2);
    ctx.stroke();

    // Shadow bevel
    ctx.strokeStyle = '#627891';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(bx + 3.2, balconyTopY + 2);
    ctx.quadraticCurveTo(ctrlX + 3.2, 192, topX + 3.2, fasciaY - 2);
    ctx.stroke();
  }

  // Heavy lower window sill beam directly behind the balcony railing
  ctx.fillStyle = '#9CB1C6';
  ctx.fillRect(-padX, balconyTopY - 8, W + padX * 2, 10);
  ctx.fillStyle = '#DCE8F4';
  ctx.fillRect(-padX, balconyTopY - 8, W + padX * 2, 2.5);
  ctx.strokeStyle = STEEL_OUTLINE;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-padX, balconyTopY - 8);
  ctx.lineTo(W + padX, balconyTopY - 8);
  ctx.stroke();
}

function paintCeilingTrussesAndLights(
  ctx: CanvasRenderingContext2D,
  W: number,
  padX: number,
  padTop: number
): void {
  const vpX = W * 0.5;
  const vpY = 400;
  const fasciaTopY = 102;
  const fasciaBotY = 114;

  ctx.save();
  ctx.beginPath();
  ctx.rect(-padX, -padTop, W + padX * 2, fasciaTopY + padTop + 2);
  ctx.clip();

  // Translucent skylight tint & drifting snow streaks on the overhead glass roof
  const roofTint = ctx.createLinearGradient(0, -padTop, 0, fasciaTopY);
  roofTint.addColorStop(0, 'rgba(130, 162, 194, 0.34)');
  roofTint.addColorStop(0.55, 'rgba(176, 204, 232, 0.22)');
  roofTint.addColorStop(1, 'rgba(218, 236, 250, 0.16)');
  ctx.fillStyle = roofTint;
  ctx.fillRect(-padX, -padTop, W + padX * 2, fasciaTopY + padTop);

  // Soft snow patches resting on top of the skylight glass panels
  ctx.fillStyle = 'rgba(244, 250, 255, 0.42)';
  const snowPatches = [
    { x: 180, y: 24, rx: 110, ry: 18 },
    { x: 470, y: 42, rx: 125, ry: 20 },
    { x: 810, y: 38, rx: 120, ry: 19 },
    { x: 1100, y: 22, rx: 110, ry: 18 },
    { x: 640, y: 66, rx: 140, ry: 14 },
  ];
  for (let i = 0; i < snowPatches.length; i++) {
    const sp = snowPatches[i];
    ctx.beginPath();
    ctx.ellipse(sp.x, sp.y, sp.rx, sp.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Horizontal perspective roof purlins (spaced tighter toward back fascia)
  const purlinYs = [-padTop + 14, 10, 36, 62, 84];
  for (let i = 0; i < purlinYs.length; i++) {
    const py = purlinYs[i];
    ctx.strokeStyle = STEEL_OUTLINE;
    ctx.lineWidth = 4.2 - i * 0.45;
    ctx.beginPath();
    ctx.moveTo(-padX, py);
    ctx.lineTo(W + padX, py);
    ctx.stroke();

    ctx.strokeStyle = '#A8BDD2';
    ctx.lineWidth = 2.1 - i * 0.2;
    ctx.beginPath();
    ctx.moveTo(-padX, py - 0.6);
    ctx.lineTo(W + padX, py - 0.6);
    ctx.stroke();
  }

  // Secondary perspective glass glazing bars converging toward vanishing point
  ctx.strokeStyle = 'rgba(84, 108, 134, 0.48)';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  for (let bx = -padX - 120; bx <= W + padX + 120; bx += 78) {
    const dx = bx - vpX;
    const dy = fasciaTopY - vpY;
    const scaleTop = (-padTop - vpY) / dy;
    const tx = vpX + dx * scaleTop;
    ctx.moveTo(tx, -padTop);
    ctx.lineTo(bx, fasciaTopY);
  }
  ctx.stroke();

  // 5 Deep 1-Point Perspective Space-Frame Ice-Steel Trusses
  const trussBackXs = [92, 368, 640, 912, 1188];
  const trussTopY = -padTop - 8;
  for (let i = 0; i < trussBackXs.length; i++) {
    const bx = trussBackXs[i];
    const dx = bx - vpX;
    const dy = fasciaTopY - vpY;
    const scaleTop = (trussTopY - vpY) / dy;
    const tx = vpX + dx * scaleTop;
    const sideSign = dx === 0 ? 1 : Math.sign(dx);

    const offTop = 18;
    const offBot = 9;
    const bx2 = bx - sideSign * offBot;
    const tx2 = tx - sideSign * offTop;

    // Truss diagonal web lattice
    ctx.strokeStyle = '#627992';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    const segs = 6;
    for (let s = 0; s < segs; s++) {
      const t0 = s / segs;
      const t1 = (s + 1) / segs;
      const x1a = tx + (bx - tx) * t0;
      const y1a = trussTopY + (fasciaTopY - trussTopY) * t0;
      const x2a = tx2 + (bx2 - tx2) * t0;
      const y2a = trussTopY + (fasciaTopY - trussTopY) * t0;
      const x1b = tx + (bx - tx) * t1;
      const y1b = trussTopY + (fasciaTopY - trussTopY) * t1;
      const x2b = tx2 + (bx2 - tx2) * t1;
      const y2b = trussTopY + (fasciaTopY - trussTopY) * t1;

      ctx.moveTo(x1a, y1a);
      ctx.lineTo(x2b, y2b);
      ctx.moveTo(x2a, y2a);
      ctx.lineTo(x1b, y1b);
    }
    ctx.stroke();

    // Inner truss chord
    ctx.strokeStyle = STEEL_OUTLINE;
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.moveTo(tx2, trussTopY);
    ctx.lineTo(bx2, fasciaTopY);
    ctx.stroke();
    ctx.strokeStyle = '#9BB1C7';
    ctx.lineWidth = 3.6;
    ctx.stroke();

    // Main outer truss chord
    ctx.strokeStyle = STEEL_OUTLINE;
    ctx.lineWidth = 8.4;
    ctx.beginPath();
    ctx.moveTo(tx, trussTopY);
    ctx.lineTo(bx, fasciaTopY);
    ctx.stroke();

    ctx.strokeStyle = '#B5C8DC';
    ctx.lineWidth = 5.4;
    ctx.beginPath();
    ctx.moveTo(tx, trussTopY);
    ctx.lineTo(bx, fasciaTopY);
    ctx.stroke();

    ctx.strokeStyle = '#E0ECF7';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(tx - sideSign * 1.4, trussTopY);
    ctx.lineTo(bx - sideSign * 1.0, fasciaTopY);
    ctx.stroke();
  }

  // 4 Hanging Ice-Steel Dome Lights with crisp cool-white glow
  for (let i = 0; i < DOME_LAMP_XS.length; i++) {
    const lx = DOME_LAMP_XS[i];
    const ly = 50;

    paintSoftGlow(ctx, lx, ly + 8, 62, 46, 'rgba(240, 250, 255, 0.56)', 'rgba(210, 236, 255, 0)');

    // Suspension rod
    ctx.strokeStyle = STEEL_OUTLINE;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(lx, ly - 32);
    ctx.lineTo(lx, ly - 8);
    ctx.stroke();

    // Metal dome shade
    ctx.fillStyle = '#6D8198';
    ctx.strokeStyle = STEEL_OUTLINE;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(lx - 14, ly + 6);
    ctx.quadraticCurveTo(lx - 11, ly - 9, lx, ly - 10);
    ctx.quadraticCurveTo(lx + 11, ly - 9, lx + 14, ly + 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Highlight on hood
    ctx.fillStyle = '#B4C7DB';
    ctx.beginPath();
    ctx.ellipse(lx - 4, ly - 2, 4, 2.2, -0.4, 0, Math.PI * 2);
    ctx.fill();

    // Glowing cool-white diffuser lens
    ctx.fillStyle = '#F7FDFF';
    ctx.beginPath();
    ctx.ellipse(lx, ly + 6.5, 12.2, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(61, 77, 96, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.restore();

  // Full-width horizontal ice-steel fascia header beam
  const beamGrad = ctx.createLinearGradient(0, fasciaTopY, 0, fasciaBotY);
  beamGrad.addColorStop(0, '#C2D4E6');
  beamGrad.addColorStop(0.35, '#8FA5BD');
  beamGrad.addColorStop(1, '#687E96');
  ctx.fillStyle = beamGrad;
  ctx.fillRect(-padX, fasciaTopY, W + padX * 2, fasciaBotY - fasciaTopY);

  ctx.strokeStyle = STEEL_OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-padX, fasciaTopY);
  ctx.lineTo(W + padX, fasciaTopY);
  ctx.moveTo(-padX, fasciaBotY);
  ctx.lineTo(W + padX, fasciaBotY);
  ctx.stroke();

  // 4 Suspended Horizontal LED Bar Fixtures along the fascia beam
  for (let i = 0; i < LED_BAR_XS.length; i++) {
    const bx = LED_BAR_XS[i];
    const barW = 52;
    const barY = fasciaBotY + 2;

    paintSoftGlow(ctx, bx, barY + 5, 48, 24, 'rgba(235, 248, 255, 0.52)', 'rgba(205, 232, 255, 0)');

    // Housing
    ctx.fillStyle = '#7388A0';
    ctx.strokeStyle = STEEL_OUTLINE;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(bx - barW * 0.5, barY, barW, 8.5, 2);
    ctx.fill();
    ctx.stroke();

    // Bright icy-white LED diffuser strip
    ctx.fillStyle = '#F6FCFF';
    ctx.fillRect(bx - barW * 0.5 + 3, barY + 3.5, barW - 6, 4);
  }
}

function paintIceBalconyAndSnowLedge(
  ctx: CanvasRenderingContext2D,
  W: number,
  railTopY: number,
  deckY: number,
  bottomY: number,
  padX: number
): void {
  // Subtle wooden spectator seating bench behind the left & right balcony sections
  ctx.fillStyle = '#9D836E';
  ctx.fillRect(190, deckY - 12, 330, 8);
  ctx.fillRect(760, deckY - 12, 330, 8);
  ctx.fillStyle = '#7C6554';
  ctx.fillRect(190, deckY - 6, 330, 6);
  ctx.fillRect(760, deckY - 6, 330, 6);

  // Full-width ice-silver balcony railing (y = 294..336)
  paintBalconyRailing(ctx, -padX, W + padX, railTopY + 2, deckY, '#6F849C', '#DCE8F5', 12);

  // Balcony concrete deck & fascia slab
  const deckGrad = ctx.createLinearGradient(0, deckY, 0, bottomY);
  deckGrad.addColorStop(0, '#DCE7F2');
  deckGrad.addColorStop(0.28, '#B8C8D9');
  deckGrad.addColorStop(0.78, '#95A9BF');
  deckGrad.addColorStop(1, '#798EA6');
  ctx.fillStyle = deckGrad;
  ctx.fillRect(-padX, deckY, W + padX * 2, bottomY - deckY);

  ctx.strokeStyle = STEEL_OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-padX, deckY);
  ctx.lineTo(W + padX, deckY);
  ctx.moveTo(-padX, bottomY);
  ctx.lineTo(W + padX, bottomY);
  ctx.stroke();

  // Sculpted white snowdrifts piled along the concrete balcony ledge
  paintSnowdrift(ctx, -padX, 240, deckY + 4, 11, 8, 0.7);
  paintSnowdrift(ctx, 210, 560, deckY + 4, 9.5, 10, 2.1);
  paintSnowdrift(ctx, 540, 740, deckY + 4, 8.5, 6, 3.4);
  paintSnowdrift(ctx, 720, 1070, deckY + 4, 9.5, 10, 4.8);
  paintSnowdrift(ctx, 1040, W + padX, deckY + 4, 11, 8, 6.2);
}

function paintFirstFloorFrostedCorridorAndProps(
  ctx: CanvasRenderingContext2D,
  W: number,
  topY: number,
  horizonY: number,
  padX: number
): void {
  const leftCornerX = 152;
  const rightCornerX = W - 152; // 1128
  const glassTopY = topY + 6;
  const glassBotY = horizonY - 34;

  // Base icy-concrete lower wall backing
  const wallGrad = ctx.createLinearGradient(0, topY, 0, horizonY);
  wallGrad.addColorStop(0, '#9FB2C6');
  wallGrad.addColorStop(0.25, '#C4D4E4');
  wallGrad.addColorStop(0.76, '#B2C4D6');
  wallGrad.addColorStop(1, '#92A8BF');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(-padX, topY, W + padX * 2, horizonY - topY);

  // Under-balcony soffit shadow
  const soffitShadow = ctx.createLinearGradient(0, topY, 0, topY + 18);
  soffitShadow.addColorStop(0, 'rgba(56, 74, 96, 0.34)');
  soffitShadow.addColorStop(1, 'rgba(56, 74, 96, 0)');
  ctx.fillStyle = soffitShadow;
  ctx.fillRect(-padX, topY, W + padX * 2, 18);

  // Back wall frosted glass corridor panel background
  const frostGrad = ctx.createLinearGradient(0, glassTopY, 0, glassBotY);
  frostGrad.addColorStop(0, '#C7D8E8');
  frostGrad.addColorStop(0.45, '#DFECF7');
  frostGrad.addColorStop(0.85, '#EDF5FC');
  frostGrad.addColorStop(1, '#D1E1F0');
  ctx.fillStyle = frostGrad;
  ctx.fillRect(leftCornerX, glassTopY, rightCornerX - leftCornerX, glassBotY - glassTopY);

  // Exterior snowy garden mist & camellia bushes visible through left & right frosted glass bays
  ctx.save();
  ctx.beginPath();
  ctx.rect(leftCornerX, glassTopY, rightCornerX - leftCornerX, glassBotY - glassTopY);
  ctx.clip();

  // Snowdrifts piled outside the lower glass corridor
  paintSnowdrift(ctx, leftCornerX - 10, leftCornerX + 340, glassBotY + 2, 22, 7, 1.3);
  paintSnowdrift(ctx, leftCornerX + 310, rightCornerX - 310, glassBotY + 2, 16, 8, 2.9);
  paintSnowdrift(ctx, rightCornerX - 340, rightCornerX + 10, glassBotY + 2, 22, 7, 4.5);

  // Lush dark-green camellia shrubs with vivid crimson-red camellia blooms on left & right
  paintCamelliaShrubCluster(ctx, leftCornerX + 44, glassBotY + 2, 1);
  paintCamelliaShrubCluster(ctx, rightCornerX - 44, glassBotY + 2, -1);

  // Soft frosted glass veil & diagonal specular streaks over the corridor windows
  ctx.fillStyle = 'rgba(232, 243, 252, 0.24)';
  ctx.fillRect(leftCornerX, glassTopY, rightCornerX - leftCornerX, glassBotY - glassTopY);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  for (let gx = leftCornerX + 26; gx < rightCornerX; gx += 122) {
    ctx.beginPath();
    ctx.moveTo(gx, glassTopY);
    ctx.lineTo(gx + 34, glassTopY);
    ctx.lineTo(gx - 8, glassBotY);
    ctx.lineTo(gx - 42, glassBotY);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle snow flakes drifting outside the glass corridor
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  for (let i = 0; i < 34; i++) {
    const sx = leftCornerX + 16 + ((i * 73) % (rightCornerX - leftCornerX - 32));
    const sy = glassTopY + 10 + ((i * 29) % (glassBotY - glassTopY - 22));
    ctx.beginPath();
    ctx.arc(sx, sy, i % 3 === 0 ? 1.8 : 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Aluminum ice-silver mullions across the back frosted glass corridor
  const paneCount = 10;
  const backSpan = rightCornerX - leftCornerX;
  const paneW = backSpan / paneCount;

  ctx.strokeStyle = STEEL_OUTLINE;
  ctx.lineWidth = 2.0;
  ctx.strokeRect(leftCornerX, glassTopY, backSpan, glassBotY - glassTopY);

  for (let i = 1; i < paneCount; i++) {
    const mx = leftCornerX + i * paneW;
    ctx.fillStyle = '#8FA4BA';
    ctx.fillRect(mx - 3, glassTopY, 6, glassBotY - glassTopY);
    ctx.fillStyle = '#D7E5F2';
    ctx.fillRect(mx - 1.5, glassTopY, 1.8, glassBotY - glassTopY);
    ctx.strokeStyle = STEEL_OUTLINE;
    ctx.lineWidth = 1.1;
    ctx.strokeRect(mx - 3, glassTopY, 6, glassBotY - glassTopY);
  }

  // Angled 2.5D left & right side frosted glass walls converging into perspective
  for (const side of [-1, 1] as const) {
    const nearX = side < 0 ? -padX : W + padX;
    const farX = side < 0 ? leftCornerX : rightCornerX;
    const farTop = glassTopY;
    const farBot = glassBotY;
    const nearTop = glassTopY + 10;
    const nearBot = horizonY + 10;

    // Angled side frosted glass polygon
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(nearX, nearTop);
    ctx.lineTo(farX, farTop);
    ctx.lineTo(farX, farBot);
    ctx.lineTo(nearX, nearBot);
    ctx.closePath();
    ctx.clip();

    const sideFrost = ctx.createLinearGradient(nearX, nearTop, farX, farBot);
    sideFrost.addColorStop(0, '#BDD0E3');
    sideFrost.addColorStop(0.55, '#DCE9F5');
    sideFrost.addColorStop(1, '#CBDCEB');
    ctx.fillStyle = sideFrost;
    ctx.fillRect(Math.min(nearX, farX), topY, Math.abs(farX - nearX), horizonY - topY + 24);

    // Side camellia foliage peeking through near corner
    paintCamelliaShrubCluster(ctx, farX - side * 28, farBot + 14, -side);

    // Frost glaze
    ctx.fillStyle = 'rgba(236, 245, 253, 0.28)';
    ctx.fillRect(Math.min(nearX, farX), topY, Math.abs(farX - nearX), horizonY - topY + 24);

    // Side perspective vertical mullions
    const sideDivs = 3;
    for (let d = 1; d < sideDivs; d++) {
      const t = d / sideDivs;
      const mx = nearX + (farX - nearX) * t;
      ctx.fillStyle = '#899EB5';
      ctx.fillRect(mx - 3, topY, 6, horizonY - topY + 24);
      ctx.strokeStyle = STEEL_OUTLINE;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(mx - 3, topY, 6, horizonY - topY + 24);
    }
    ctx.restore();

    // Side wall frame outline
    ctx.strokeStyle = STEEL_OUTLINE;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(nearX, nearTop);
    ctx.lineTo(farX, farTop);
    ctx.lineTo(farX, farBot);
    ctx.lineTo(nearX, nearBot);
    ctx.stroke();

    // Sloped lower concrete baseboard on side wall
    ctx.fillStyle = '#A8BCCE';
    ctx.beginPath();
    ctx.moveTo(nearX, nearBot);
    ctx.lineTo(farX, farBot);
    ctx.lineTo(farX, horizonY);
    ctx.lineTo(nearX, horizonY + 42);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = STEEL_OUTLINE;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  // Structural corner columns separating back & side glass walls
  for (const cx of [leftCornerX, rightCornerX]) {
    ctx.fillStyle = '#92A8BF';
    ctx.fillRect(cx - 5, topY, 10, horizonY - topY);
    ctx.fillStyle = '#D1E0EE';
    ctx.fillRect(cx - 3, topY, 3, horizonY - topY);
    ctx.strokeStyle = STEEL_OUTLINE;
    ctx.lineWidth = 1.3;
    ctx.strokeRect(cx - 5, topY, 10, horizonY - topY);
  }

  // Clean horizontal baseboard trim along back wall
  ctx.fillStyle = '#8FA4BA';
  ctx.fillRect(leftCornerX, horizonY - 8, rightCornerX - leftCornerX, 8);
  ctx.strokeStyle = STEEL_OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(leftCornerX, horizonY);
  ctx.lineTo(rightCornerX, horizonY);
  ctx.stroke();

  // Snow-dusted rectangular stone planter boxes on left (x=136..250) & right (x=1030..1144),
  // kept cleanly outside sidelines() bench zones (264..386 & 894..1016)
  const drawPlanterPair = (startX: number) => {
    const boxW = 54;
    const boxH = 22;
    const gap = 5;
    const boxY = horizonY - boxH + 4;

    for (let i = 0; i < 2; i++) {
      const bx = startX + i * (boxW + gap);

      // Soft contact shadow
      ctx.fillStyle = 'rgba(54, 74, 98, 0.24)';
      ctx.beginPath();
      ctx.ellipse(bx + boxW * 0.5, boxY + boxH + 2, boxW * 0.54, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Dark winter foliage peeking out of planter
      ctx.fillStyle = '#385C4B';
      ctx.beginPath();
      ctx.ellipse(bx + boxW * 0.3, boxY - 2, 16, 9, 0, 0, Math.PI * 2);
      ctx.ellipse(bx + boxW * 0.72, boxY - 2, 17, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Snow pillow piled across planter foliage
      paintSnowdrift(ctx, bx - 2, bx + boxW + 2, boxY + 2, 11, 4, startX + i * 2.3);

      // Stone planter body
      ctx.fillStyle = '#9AAABA';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.4;
      ctx.fillRect(bx, boxY, boxW, boxH);
      ctx.strokeRect(bx, boxY, boxW, boxH);

      // Top rim highlight
      ctx.fillStyle = '#C7D5E2';
      ctx.fillRect(bx - 1.5, boxY, boxW + 3, 4.5);
      ctx.strokeRect(bx - 1.5, boxY, boxW + 3, 4.5);
    }
  };

  drawPlanterPair(136);
  drawPlanterPair(1030);

  // Royal-blue volleyball cart tucked cleanly at x = 516 (between left bench & center net)
  paintVolleyballCart(ctx, 516, horizonY + 4);
}

function paintVolleyballCart(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number
): void {
  const w = 34;
  const h = 40;
  const topY = baseY - h;
  const left = cx - w * 0.5;

  // Floor shadow
  ctx.fillStyle = 'rgba(46, 68, 96, 0.26)';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 2, 20, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Steel folding frame legs & casters
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(left + 4, topY + 20);
  ctx.lineTo(left + 4, baseY - 2);
  ctx.moveTo(left + w - 4, topY + 20);
  ctx.lineTo(left + w - 4, baseY - 2);
  ctx.moveTo(left + 4, topY + 26);
  ctx.lineTo(left + w - 4, baseY - 6);
  ctx.moveTo(left + w - 4, topY + 26);
  ctx.lineTo(left + 4, baseY - 6);
  ctx.stroke();

  ctx.strokeStyle = '#BAC8D6';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Casters
  ctx.fillStyle = '#3B4654';
  ctx.beginPath();
  ctx.arc(left + 4, baseY, 2.6, 0, Math.PI * 2);
  ctx.arc(left + w - 4, baseY, 2.6, 0, Math.PI * 2);
  ctx.fill();

  // Yellow & white volleyballs peeking out of top
  const ballXs = [cx - 7, cx + 7, cx];
  const ballYs = [topY + 2, topY + 2, topY - 1];
  for (let i = 0; i < ballXs.length; i++) {
    ctx.fillStyle = i === 2 ? '#FFFDF5' : '#F4D458';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(ballXs[i], ballYs[i], 6.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Blue accent panel stripe
    ctx.strokeStyle = '#3B6CB5';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(ballXs[i], ballYs[i], 4.5, 0.2, 1.9);
    ctx.stroke();
  }

  // Royal-blue canvas hopper basket
  ctx.fillStyle = '#3E68A8';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(left, topY + 2, w, 24, 3);
  ctx.fill();
  ctx.stroke();

  // Hopper shading & rim highlight
  ctx.fillStyle = '#2D518A';
  ctx.fillRect(left + w * 0.62, topY + 3, w * 0.35, 22);
  ctx.fillStyle = '#6B94D2';
  ctx.fillRect(left + 2, topY + 3, w - 4, 3.5);
}

function paintGlossyIceCourtFloor(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  floorY: number,
  horizonY: number,
  padX: number,
  padBottom: number
): void {
  const floorH = H - horizonY + padBottom;

  // Mirror-glossy icy-blue court base gradient
  const floorGrad = ctx.createLinearGradient(0, horizonY, 0, H + padBottom);
  floorGrad.addColorStop(0, '#82ABD4');
  floorGrad.addColorStop(0.22, '#9DC3E8');
  floorGrad.addColorStop(0.5, '#B4D5F3');
  floorGrad.addColorStop(0.76, '#92BAE0');
  floorGrad.addColorStop(1, '#719BC7');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(-padX, horizonY, W + padX * 2, floorH);

  // Broad bright mirror-reflection bands from the overhead vaulted glass dome
  paintSoftGlow(ctx, W * 0.5, horizonY + floorH * 0.42, 460, 125, 'rgba(242, 251, 255, 0.44)', 'rgba(205, 230, 252, 0)');
  paintSoftGlow(ctx, W * 0.28, horizonY + floorH * 0.46, 220, 88, 'rgba(235, 248, 255, 0.34)', 'rgba(205, 230, 252, 0)');
  paintSoftGlow(ctx, W * 0.72, horizonY + floorH * 0.46, 220, 88, 'rgba(235, 248, 255, 0.34)', 'rgba(205, 230, 252, 0)');

  // Perspective specular glass-bay reflection streaks radiating across the glossy ice floor
  ctx.save();
  ctx.beginPath();
  ctx.rect(-padX, horizonY, W + padX * 2, floorH);
  ctx.clip();

  const reflectTopXs = [190, 390, 640, 890, 1090];
  for (let i = 0; i < reflectTopXs.length; i++) {
    const tx = reflectTopXs[i];
    const bx = W * 0.5 + (tx - W * 0.5) * 1.52;
    const topHalfW = 54;
    const botHalfW = 92;

    const rGrad = ctx.createLinearGradient(0, horizonY, 0, H + padBottom);
    rGrad.addColorStop(0, 'rgba(232, 246, 255, 0.22)');
    rGrad.addColorStop(0.55, 'rgba(244, 252, 255, 0.14)');
    rGrad.addColorStop(1, 'rgba(220, 240, 255, 0.02)');
    ctx.fillStyle = rGrad;

    ctx.beginPath();
    ctx.moveTo(tx - topHalfW, horizonY);
    ctx.lineTo(tx + topHalfW, horizonY);
    ctx.lineTo(bx + botHalfW, H + padBottom);
    ctx.lineTo(bx - botHalfW, H + padBottom);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle reflected crimson camellia tint near far-left & far-right court flanks
  paintSoftGlow(ctx, 184, horizonY + 26, 74, 24, 'rgba(218, 92, 98, 0.12)', 'rgba(218, 92, 98, 0)');
  paintSoftGlow(ctx, W - 184, horizonY + 26, 74, 24, 'rgba(218, 92, 98, 0.12)', 'rgba(218, 92, 98, 0)');

  // Subtle horizontal polish sheen lines
  ctx.strokeStyle = 'rgba(240, 250, 255, 0.14)';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  for (let r = 1; r <= 7; r++) {
    const t = r / 8;
    const y = horizonY + Math.pow(t, 1.25) * floorH;
    ctx.moveTo(-padX, y);
    ctx.lineTo(W + padX, y);
  }
  ctx.stroke();

  // Wall-to-floor ambient occlusion band
  const aoGrad = ctx.createLinearGradient(0, horizonY, 0, horizonY + 22);
  aoGrad.addColorStop(0, 'rgba(64, 92, 126, 0.28)');
  aoGrad.addColorStop(1, 'rgba(64, 92, 126, 0)');
  ctx.fillStyle = aoGrad;
  ctx.fillRect(-padX, horizonY, W + padX * 2, 22);

  // Sculpted snowdrifts tucked cleanly along far-left & far-right court corners (outside court sidelines)
  paintSnowdrift(ctx, -padX, 174, horizonY + 26, 22, 6, 1.1);
  paintSnowdrift(ctx, -padX, 118, horizonY + 46, 18, 5, 2.4);
  paintSnowdrift(ctx, W - 174, W + padX, horizonY + 26, 22, 6, 3.7);
  paintSnowdrift(ctx, W - 118, W + padX, horizonY + 46, 18, 5, 5.1);

  // Small gentle snowdrift along the back wall near center-right (kept clear of flipboard at x=804)
  paintSnowdrift(ctx, 706, 774, horizonY + 8, 12, 4, 4.2);

  ctx.restore();

  // Regulation 2.5D perspective court sidelines & attack lines matching CONFIG.court physics 100%
  paintPerspectiveCourtLines(ctx, floorY, 'rgba(235, 248, 255, 0.18)');
}

/**
 * Layer 2 (Offscreen Cached):
 * Cool icy-white overhead light shafts pouring from the ceiling dome lamps & LED bars onto the glossy floor.
 */
export function paintShirayukiBeams(
  ctx: CanvasRenderingContext2D,
  W: number,
  floorY: number
): void {
  ctx.save();

  // 4 Primary light shafts from hanging ceiling dome fixtures
  for (let i = 0; i < DOME_LAMP_XS.length; i++) {
    const lx = DOME_LAMP_XS[i];
    const spreadX = (lx - W * 0.5) * 0.14;
    const floorX = lx + spreadX;

    const beamGrad = ctx.createLinearGradient(lx, 56, floorX, floorY + 20);
    beamGrad.addColorStop(0, 'rgba(244, 252, 255, 0.22)');
    beamGrad.addColorStop(0.35, 'rgba(230, 246, 255, 0.11)');
    beamGrad.addColorStop(0.78, 'rgba(218, 240, 255, 0.05)');
    beamGrad.addColorStop(1, 'rgba(218, 240, 255, 0)');

    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(lx - 18, 56);
    ctx.lineTo(lx + 18, 56);
    ctx.lineTo(floorX + 128, floorY + 22);
    ctx.lineTo(floorX - 128, floorY + 22);
    ctx.closePath();
    ctx.fill();

    // Soft icy specular pool on the glossy floor
    paintSoftGlow(ctx, floorX, floorY - 12, 132, 34, 'rgba(242, 251, 255, 0.18)', 'rgba(220, 242, 255, 0)');
  }

  // 4 Softer cool-white wash shafts from the horizontal fascia LED bars
  for (let i = 0; i < LED_BAR_XS.length; i++) {
    const bx = LED_BAR_XS[i];
    const barGrad = ctx.createLinearGradient(bx, 120, bx, floorY - 20);
    barGrad.addColorStop(0, 'rgba(238, 250, 255, 0.15)');
    barGrad.addColorStop(0.5, 'rgba(224, 244, 255, 0.06)');
    barGrad.addColorStop(1, 'rgba(224, 244, 255, 0)');

    ctx.fillStyle = barGrad;
    ctx.beginPath();
    ctx.moveTo(bx - 28, 120);
    ctx.lineTo(bx + 28, 120);
    ctx.lineTo(bx + 92, floorY - 20);
    ctx.lineTo(bx - 92, floorY - 20);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Layer 3 (Per-Frame Live Pass, Zero-GC):
 * Subtle ceiling light shimmer, cheering winter balcony spectators, drifting snow sparkles,
 * synced analog clock centered on the balcony railing, and compact court flipboard.
 */
export function drawShirayukiLiveLayer(
  ctx: CanvasRenderingContext2D,
  W: number,
  animTime: number,
  cheerTimer: number,
  board: Readonly<MatchBoardState> = DEFAULT_MATCH_BOARD_STATE
): void {
  const safeTime = Number.isFinite(animTime) ? animTime : 0;
  const safeCheer = Number.isFinite(cheerTimer) ? Math.max(0, cheerTimer) : 0;
  const cheerAmp = Math.min(1, safeCheer * 1.4);

  // 1. Subtle shimmer on ceiling dome lights & horizontal LED bars (zero shadowBlur)
  for (let i = 0; i < DOME_LAMP_XS.length; i++) {
    const lx = DOME_LAMP_XS[i];
    const pulse = 0.24 + 0.09 * Math.sin(safeTime * 2.1 + i * 1.4);
    paintSoftGlow(ctx, lx, 56, 38, 22, `rgba(245, 252, 255, ${pulse.toFixed(3)})`, 'rgba(220, 242, 255, 0)');
  }
  for (let i = 0; i < LED_BAR_XS.length; i++) {
    const bx = LED_BAR_XS[i];
    const pulse = 0.18 + 0.07 * Math.sin(safeTime * 1.8 + i * 1.1 + 0.6);
    paintSoftGlow(ctx, bx, 121, 36, 14, `rgba(240, 250, 255, ${pulse.toFixed(3)})`, 'rgba(215, 238, 255, 0)');
  }

  // 2. Bundled-up winter spectators on the 2nd-floor balcony (leaving center clock zone clear)
  const deckY = 334;
  if (!isLegacyBakedCrowdSuppressed()) {
    for (let i = 0; i < SHIRAYUKI_SPECTATORS.length; i++) {
    const sp = SHIRAYUKI_SPECTATORS[i];
    const bobSpeed = cheerAmp > 0.05 ? 9.5 : 2.1;
    const bobMag = cheerAmp > 0.05 ? 3.2 * cheerAmp : 0.65;
    const bob = Math.sin(safeTime * bobSpeed + sp.phase) * bobMag;
    const baseY = (sp.seated ? deckY - 6 : deckY - 2) - Math.abs(bob);
    const s = sp.scale;

    ctx.save();
    ctx.translate(sp.x, baseY);
    ctx.scale(s, s);

    // Winter coat torso
    ctx.fillStyle = sp.coatColor;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(-7.5, -24, 15, 22, 4);
    ctx.fill();
    ctx.stroke();

    // Coat shading
    ctx.fillStyle = sp.coatShadow;
    ctx.fillRect(1, -23, 6, 20);

    // Cozy scarf
    ctx.fillStyle = sp.scarfColor;
    ctx.fillRect(-6.5, -25, 13, 4.5);

    // Cheering raised arm / megaphone
    if (sp.hasMegaphone || cheerAmp > 0.25) {
      const armLift = sp.hasMegaphone ? -12 - cheerAmp * 6 : -6 - cheerAmp * 10;
      ctx.strokeStyle = sp.coatColor;
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sp.side * 6, -18);
      ctx.lineTo(sp.side * 10, -24 + armLift * 0.5);
      ctx.stroke();

      if (sp.hasMegaphone) {
        ctx.fillStyle = '#F7FBFF';
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(sp.side * 9, -29 + armLift * 0.4);
        ctx.lineTo(sp.side * 16, -34 + armLift * 0.4);
        ctx.lineTo(sp.side * 15, -24 + armLift * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // Head
    ctx.fillStyle = '#FCE6D8';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(0, -31.5, 5.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hair cap
    ctx.fillStyle = sp.hairColor;
    ctx.beginPath();
    ctx.arc(0, -32.6, 6.0, Math.PI * 0.95, Math.PI * 2.05);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
    }
  }

  // Crisp front balcony handrail bar over spectator lower torsos so they sit naturally behind the railing
  ctx.fillStyle = '#6F849C';
  ctx.fillRect(0, 294, W, 4.2);
  ctx.fillStyle = '#DCE8F5';
  ctx.fillRect(0, 294, W, 1.4);

  // 3. Subtle drifting winter snow glints in the upper dome air (Zero-GC)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  for (let i = 0; i < 18; i++) {
    const sx = ((i * 83 + safeTime * (12 + (i % 4) * 4)) % (W + 40)) - 20;
    const sy = 128 + ((i * 41 + safeTime * (14 + (i % 3) * 5)) % 156);
    const r = i % 3 === 0 ? 1.9 : 1.2;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Synced analog clock centered cleanly on the 2nd-floor balcony railing
  drawSyncedAnalogClock25d(ctx, W * 0.5, 316, 16, board.elapsedSec, '#F6FBFF', '#3E6598');

  // 5. Compact court flipboard tucked cleanly at x = 804, y = horizonY (clear of benches)
  paintCompactCourtFlipBoard(ctx, 804, SUNLIT_GYM_LAYOUT.horizonY, board, '#4B74A6', '#355784');
}
