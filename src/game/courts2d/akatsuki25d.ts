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
  paintAnimeCloud,
  paintChainLinkSpan,
  paintCompactCourtFlipBoard,
  paintSoftGlow,
} from './shared25d';

// Procedural 2.5D Anime Outdoor Sunset Court — Akatsuki Academy ('akatsuki').
// 100% Canvas 2D vector/gradient rendering: zero external images, zero ctx.shadowBlur, Zero-GC live pass.

interface TerraceSpectator {
  x: number;
  baseY: number;
  scale: number;
  shirt: string;
  shirtShade: string;
  hair: string;
  hairStyle: 0 | 1 | 2;
  phase: number;
  hasMegaphone: boolean;
  side: -1 | 1;
}

interface SunsetMote {
  x: number;
  y: number;
  rx: number;
  ry: number;
  angle: number;
  speedX: number;
  speedY: number;
  phase: number;
  alpha: number;
}

// Pre-allocated deterministic spectators on left & right raised concrete terraces (Zero-GC)
const AKATSUKI_SPECTATORS: readonly TerraceSpectator[] = [
  // Left upper tier
  { x: 34, baseY: 266, scale: 0.88, shirt: '#4B5B78', shirtShade: '#354158', hair: '#2E2326', hairStyle: 0, phase: 0.4, hasMegaphone: false, side: -1 },
  { x: 56, baseY: 271, scale: 0.88, shirt: '#8C4E56', shirtShade: '#69373E', hair: '#4B312A', hairStyle: 1, phase: 1.2, hasMegaphone: false, side: -1 },
  { x: 96, baseY: 277, scale: 0.86, shirt: '#586A60', shirtShade: '#3E4C44', hair: '#2B2428', hairStyle: 2, phase: 2.1, hasMegaphone: false, side: -1 },
  // Left front standing rail row
  { x: 48, baseY: 318, scale: 0.96, shirt: '#6C5E68', shirtShade: '#4E434B', hair: '#3B2825', hairStyle: 1, phase: 0.9, hasMegaphone: false, side: -1 },
  { x: 70, baseY: 320, scale: 0.96, shirt: '#3B4254', shirtShade: '#262C3B', hair: '#252126', hairStyle: 0, phase: 1.7, hasMegaphone: false, side: -1 },
  { x: 94, baseY: 322, scale: 0.95, shirt: '#5A768C', shirtShade: '#405669', hair: '#4E352B', hairStyle: 2, phase: 2.6, hasMegaphone: false, side: -1 },
  { x: 118, baseY: 324, scale: 0.94, shirt: '#3E5B88', shirtShade: '#2A4064', hair: '#2C2428', hairStyle: 0, phase: 3.4, hasMegaphone: false, side: -1 },
  { x: 140, baseY: 324, scale: 0.93, shirt: '#5C8299', shirtShade: '#426275', hair: '#3B2B26', hairStyle: 1, phase: 4.1, hasMegaphone: false, side: -1 },
  { x: 162, baseY: 324, scale: 0.92, shirt: '#EFE6DC', shirtShade: '#C7B8A8', hair: '#2E2528', hairStyle: 2, phase: 0.2, hasMegaphone: true, side: -1 },
  // Right upper tier
  { x: 1246, baseY: 266, scale: 0.88, shirt: '#526058', shirtShade: '#3A453F', hair: '#312628', hairStyle: 0, phase: 0.7, hasMegaphone: false, side: 1 },
  { x: 1222, baseY: 271, scale: 0.88, shirt: '#7A544A', shirtShade: '#5A3B34', hair: '#47302A', hairStyle: 1, phase: 1.9, hasMegaphone: false, side: 1 },
  { x: 1186, baseY: 277, scale: 0.86, shirt: '#DFD6CE', shirtShade: '#B6A89E', hair: '#2E2426', hairStyle: 2, phase: 2.8, hasMegaphone: false, side: 1 },
  // Right front standing rail row
  { x: 1232, baseY: 318, scale: 0.96, shirt: '#445276', shirtShade: '#2E3956', hair: '#2B2226', hairStyle: 0, phase: 1.4, hasMegaphone: false, side: 1 },
  { x: 1208, baseY: 320, scale: 0.96, shirt: '#6C5952', shirtShade: '#4F3F3A', hair: '#3F2A25', hairStyle: 1, phase: 2.3, hasMegaphone: false, side: 1 },
  { x: 1184, baseY: 322, scale: 0.95, shirt: '#5C7C8A', shirtShade: '#415A66', hair: '#2C2326', hairStyle: 2, phase: 3.1, hasMegaphone: false, side: 1 },
  { x: 1160, baseY: 324, scale: 0.94, shirt: '#8C6252', shirtShade: '#69463A', hair: '#4A3128', hairStyle: 1, phase: 3.9, hasMegaphone: false, side: 1 },
  { x: 1138, baseY: 324, scale: 0.93, shirt: '#49525E', shirtShade: '#323942', hair: '#252126', hairStyle: 0, phase: 4.8, hasMegaphone: false, side: 1 },
  { x: 1114, baseY: 324, scale: 0.92, shirt: '#7D4E4B', shirtShade: '#5D3634', hair: '#382826', hairStyle: 2, phase: 0.5, hasMegaphone: true, side: 1 },
];

// Pre-allocated warm golden sunset dust motes / light flecks (Zero-GC)
const SUNSET_MOTES: readonly SunsetMote[] = [
  { x: 185, y: 175, rx: 3.2, ry: 1.4, angle: -0.45, speedX: 7, speedY: 4, phase: 0.4, alpha: 0.48 },
  { x: 430, y: 278, rx: 2.6, ry: 1.1, angle: -0.35, speedX: 9, speedY: 5, phase: 1.5, alpha: 0.55 },
  { x: 560, y: 318, rx: 3.0, ry: 1.3, angle: -0.5, speedX: 6, speedY: 3.5, phase: 2.3, alpha: 0.46 },
  { x: 742, y: 295, rx: 2.8, ry: 1.2, angle: -0.4, speedX: 8, speedY: 4.2, phase: 3.2, alpha: 0.52 },
  { x: 842, y: 310, rx: 4.2, ry: 1.6, angle: -0.55, speedX: 10, speedY: 5.2, phase: 4.1, alpha: 0.58 },
  { x: 232, y: 576, rx: 4.6, ry: 1.8, angle: -0.48, speedX: 11, speedY: 3.2, phase: 1.1, alpha: 0.52 },
  { x: 520, y: 558, rx: 3.5, ry: 1.4, angle: -0.42, speedX: 8, speedY: 2.6, phase: 2.7, alpha: 0.44 },
  { x: 1072, y: 598, rx: 5.2, ry: 2.0, angle: -0.45, speedX: 12, speedY: 3.8, phase: 3.8, alpha: 0.58 },
  { x: 912, y: 522, rx: 3.2, ry: 1.3, angle: -0.38, speedX: 7, speedY: 2.4, phase: 5.0, alpha: 0.42 },
];

function paintPowerPylon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  topY: number
): void {
  const h = baseY - topY;
  ctx.save();
  ctx.strokeStyle = 'rgba(116, 68, 62, 0.78)';
  ctx.lineWidth = 1.6;
  ctx.lineJoin = 'round';

  // Main tapered A-frame legs
  ctx.beginPath();
  ctx.moveTo(cx - 17, baseY);
  ctx.lineTo(cx - 4.5, topY + h * 0.22);
  ctx.lineTo(cx, topY);
  ctx.lineTo(cx + 4.5, topY + h * 0.22);
  ctx.lineTo(cx + 17, baseY);
  ctx.stroke();

  // Horizontal & X-lattice bracing
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  const levels = 6;
  for (let i = 1; i < levels; i++) {
    const t0 = i / levels;
    const t1 = (i + 1) / levels;
    const y0 = topY + h * t0;
    const y1 = topY + h * t1;
    const w0 = 3.5 + t0 * 13.5;
    const w1 = 3.5 + t1 * 13.5;
    ctx.moveTo(cx - w0, y0);
    ctx.lineTo(cx + w0, y0);
    ctx.moveTo(cx - w0, y0);
    ctx.lineTo(cx + w1, y1);
    ctx.moveTo(cx + w0, y0);
    ctx.lineTo(cx - w1, y1);
  }
  ctx.stroke();

  // Three horizontal insulator cross-arms
  const arms = [
    { y: topY + h * 0.16, halfW: 19 },
    { y: topY + h * 0.30, halfW: 26 },
    { y: topY + h * 0.45, halfW: 23 },
  ];
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (const arm of arms) {
    ctx.moveTo(cx - arm.halfW, arm.y);
    ctx.lineTo(cx + arm.halfW, arm.y);
    ctx.moveTo(cx - arm.halfW * 0.72, arm.y);
    ctx.lineTo(cx - 5, arm.y - 6);
    ctx.moveTo(cx + arm.halfW * 0.72, arm.y);
    ctx.lineTo(cx + 5, arm.y - 6);
    // Vertical ceramic insulator pendants
    ctx.moveTo(cx - arm.halfW, arm.y);
    ctx.lineTo(cx - arm.halfW, arm.y + 5);
    ctx.moveTo(cx + arm.halfW, arm.y);
    ctx.lineTo(cx + arm.halfW, arm.y + 5);
  }
  ctx.stroke();
  ctx.restore();
}

function paintUtilityPole(ctx: CanvasRenderingContext2D, x: number, topY: number, baseY: number): void {
  ctx.save();
  ctx.fillStyle = '#87574E';
  ctx.fillRect(x - 2.2, topY, 4.4, baseY - topY);
  ctx.fillStyle = '#E5A274';
  ctx.fillRect(x - 2.2, topY, 1.3, baseY - topY);

  // Two cross-arms with small insulators
  for (const ay of [topY + 11, topY + 23]) {
    ctx.fillStyle = '#7A4C46';
    ctx.fillRect(x - 16, ay, 32, 2.8);
    for (const ix of [x - 13, x - 7, x + 7, x + 13]) {
      ctx.fillRect(ix - 1, ay - 3, 2, 3);
    }
  }
  ctx.restore();
}

function paintSunsetBuilding(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  cols: number,
  rows: number,
  sunOnRight: boolean
): void {
  ctx.save();
  // Main concrete facade
  const bodyGrad = ctx.createLinearGradient(x, y, x + w, y + h);
  if (sunOnRight) {
    bodyGrad.addColorStop(0, '#966A5E');
    bodyGrad.addColorStop(0.65, '#B27F69');
    bodyGrad.addColorStop(1, '#CC9472');
  } else {
    bodyGrad.addColorStop(0, '#CC9472');
    bodyGrad.addColorStop(0.35, '#B07D68');
    bodyGrad.addColorStop(1, '#92675B');
  }
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(x, y, w, h);

  // Roof parapet & bright golden-hour rim
  ctx.fillStyle = '#E6B283';
  ctx.fillRect(x - 2, y, w + 4, 6);
  ctx.fillStyle = '#FFE0A3';
  ctx.fillRect(x - 2, y, w + 4, 1.8);
  ctx.strokeStyle = 'rgba(58, 42, 42, 0.72)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x, y, w, h);

  // Rooftop safety rail
  ctx.strokeStyle = 'rgba(84, 52, 48, 0.65)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 2, y - 6);
  ctx.lineTo(x + w - 2, y - 6);
  for (let rx = x + 4; rx <= x + w - 4; rx += 12) {
    ctx.moveTo(rx, y);
    ctx.lineTo(rx, y - 6);
  }
  ctx.stroke();

  // Horizontal floor ledges & classroom windows
  const padX = 12;
  const padTop = 15;
  const usableW = w - padX * 2;
  const usableH = h - padTop - 10;
  const colW = usableW / cols;
  const rowH = usableH / rows;

  for (let r = 0; r < rows; r++) {
    const wy = y + padTop + r * rowH;
    // Concrete cornice band
    ctx.fillStyle = 'rgba(248, 198, 146, 0.36)';
    ctx.fillRect(x + 2, wy - 4, w - 4, 2.2);

    for (let c = 0; c < cols; c++) {
      const wx = x + padX + c * colW + 3;
      const ww = Math.max(8, colW - 8);
      const wh = Math.max(10, rowH - 12);

      // Recessed window shadow
      ctx.fillStyle = '#6B4947';
      ctx.fillRect(wx, wy, ww, wh);

      // Warm sunset sky reflection inside glass
      const glassGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
      glassGrad.addColorStop(0, 'rgba(244, 174, 114, 0.44)');
      glassGrad.addColorStop(1, 'rgba(116, 74, 72, 0.32)');
      ctx.fillStyle = glassGrad;
      ctx.fillRect(wx + 1.5, wy + 1.5, ww - 3, wh - 3);

      // Window mullions
      ctx.strokeStyle = 'rgba(66, 44, 44, 0.65)';
      ctx.lineWidth = 1;
      ctx.strokeRect(wx, wy, ww, wh);
      ctx.beginPath();
      ctx.moveTo(wx + ww * 0.5, wy);
      ctx.lineTo(wx + ww * 0.5, wy + wh);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function paintSunsetTreeCluster(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Shadowed foliage base
  ctx.fillStyle = '#5F553E';
  ctx.beginPath();
  ctx.arc(-22, 8, 18, 0, Math.PI * 2);
  ctx.arc(0, 2, 23, 0, Math.PI * 2);
  ctx.arc(24, 9, 17, 0, Math.PI * 2);
  ctx.fill();

  // Mid olive-bronze foliage
  ctx.fillStyle = '#7E6C47';
  ctx.beginPath();
  ctx.arc(-18, 2, 15, 0, Math.PI * 2);
  ctx.arc(2, -4, 19, 0, Math.PI * 2);
  ctx.arc(20, 3, 14, 0, Math.PI * 2);
  ctx.fill();

  // Golden sunset rim-lit leaf tops
  ctx.fillStyle = '#C99658';
  ctx.beginPath();
  ctx.arc(-12, -5, 9, 0, Math.PI * 2);
  ctx.arc(4, -12, 12, 0, Math.PI * 2);
  ctx.arc(17, -4, 8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Layer 1 (Cached): Fiery sunset sky, backlit anime clouds, huge glowing sun disc,
 * layered twilight mountains, steel power pylon & catenary lines, Japanese sunset town & school clock tower.
 */
export function paintAkatsukiFarSky(
  ctx: CanvasRenderingContext2D,
  W: number,
  _H: number,
  padX: number,
  padTop: number
): void {
  const skyBottomY = 474;

  // 1. Fiery sunset orange-to-coral-to-gold sky gradient
  const skyGrad = ctx.createLinearGradient(0, -padTop, 0, skyBottomY);
  skyGrad.addColorStop(0, '#9E4137');
  skyGrad.addColorStop(0.18, '#C8593E');
  skyGrad.addColorStop(0.38, '#E47B44');
  skyGrad.addColorStop(0.60, '#F5A552');
  skyGrad.addColorStop(0.80, '#FCD076');
  skyGrad.addColorStop(1, '#FDE5A0');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-padX, -padTop, W + padX * 2, skyBottomY + padTop + 12);

  // 2. Warm radial sunset glow behind the sun
  const sunX = W * 0.5;
  const sunY = 294;
  paintSoftGlow(ctx, sunX, sunY, 360, 220, 'rgba(255, 240, 178, 0.52)', 'rgba(255, 168, 86, 0)');
  paintSoftGlow(ctx, sunX, sunY, 195, 155, 'rgba(255, 248, 206, 0.72)', 'rgba(255, 210, 118, 0)');

  // 3. Richly shaded warm sunset anime clouds
  // Upper-left dramatic cloud banks
  paintAnimeCloud(ctx, 118, 88, 2.35, 1.15, '#EA8C54', '#AE4B41');
  paintAnimeCloud(ctx, 275, 128, 1.75, 0.85, '#F5AD64', '#BF5A46');
  paintAnimeCloud(ctx, 196, 178, 1.35, 0.56, '#FBC473', '#D46E4B');
  // Upper-right dramatic cloud banks
  paintAnimeCloud(ctx, 1148, 84, 2.4, 1.18, '#E88A52', '#AB4940');
  paintAnimeCloud(ctx, 982, 126, 1.8, 0.82, '#F6B166', '#C15C47');
  paintAnimeCloud(ctx, 1086, 184, 1.45, 0.62, '#FCC876', '#D6704C');
  // Mid-sky golden backlit wisps flanking the sun
  paintAnimeCloud(ctx, 412, 196, 0.95, 0.34, '#FDE092', '#E58A52');
  paintAnimeCloud(ctx, 848, 206, 1.12, 0.36, '#FDE092', '#E48952');
  paintAnimeCloud(ctx, 315, 248, 0.85, 0.28, '#FDE59D', '#E89358');
  paintAnimeCloud(ctx, 926, 250, 0.92, 0.30, '#FDE59D', '#E79156');

  // 4. Huge glowing golden-yellow sun disc centered above the valley dip
  const sunR = 74;
  const sunDiscGrad = ctx.createRadialGradient(sunX, sunY - 12, 8, sunX, sunY, sunR);
  sunDiscGrad.addColorStop(0, '#FFFBE0');
  sunDiscGrad.addColorStop(0.58, '#FFEC9E');
  sunDiscGrad.addColorStop(0.88, '#FCD272');
  sunDiscGrad.addColorStop(1, 'rgba(252, 196, 98, 0.92)');
  ctx.fillStyle = sunDiscGrad;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();

  // Subtle horizontal golden heat-haze ribbons across lower sun disc
  ctx.fillStyle = 'rgba(246, 168, 90, 0.22)';
  ctx.fillRect(sunX - sunR, sunY + 12, sunR * 2, 4);
  ctx.fillRect(sunX - sunR * 0.9, sunY + 24, sunR * 1.8, 5);

  // 5. Layered twilight purple-orange mountain silhouettes
  // Far misty mountain ridge
  ctx.fillStyle = '#CE815D';
  ctx.beginPath();
  ctx.moveTo(-padX, 410);
  ctx.lineTo(140, 318);
  ctx.lineTo(295, 344);
  ctx.lineTo(445, 294);
  ctx.lineTo(568, 326);
  ctx.lineTo(640, 348);
  ctx.lineTo(736, 318);
  ctx.lineTo(845, 328);
  ctx.lineTo(975, 298);
  ctx.lineTo(1140, 336);
  ctx.lineTo(W + padX, 312);
  ctx.lineTo(W + padX, 456);
  ctx.lineTo(-padX, 456);
  ctx.closePath();
  ctx.fill();

  // Mid twilight rose-violet-orange mountain range with golden sunlit rim
  const midMtnGrad = ctx.createLinearGradient(0, 296, 0, 420);
  midMtnGrad.addColorStop(0, '#B56653');
  midMtnGrad.addColorStop(0.55, '#995751');
  midMtnGrad.addColorStop(1, '#7D4C4E');
  ctx.fillStyle = midMtnGrad;
  ctx.beginPath();
  ctx.moveTo(-padX, 368);
  ctx.lineTo(120, 336);
  ctx.lineTo(248, 304);
  ctx.lineTo(356, 334);
  ctx.lineTo(458, 308);
  ctx.lineTo(560, 348);
  ctx.lineTo(646, 358);
  ctx.lineTo(768, 326);
  ctx.lineTo(892, 342);
  ctx.lineTo(1055, 318);
  ctx.lineTo(W + padX, 344);
  ctx.lineTo(W + padX, 458);
  ctx.lineTo(-padX, 458);
  ctx.closePath();
  ctx.fill();

  // Golden rim-light along mountain crest facing the sun
  ctx.strokeStyle = 'rgba(255, 212, 134, 0.52)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(248, 304);
  ctx.lineTo(356, 334);
  ctx.lineTo(458, 308);
  ctx.lineTo(560, 348);
  ctx.lineTo(646, 358);
  ctx.lineTo(768, 326);
  ctx.lineTo(892, 342);
  ctx.stroke();

  // Warm atmospheric valley haze at mountain base
  const valleyHaze = ctx.createLinearGradient(0, 336, 0, 405);
  valleyHaze.addColorStop(0, 'rgba(255, 206, 134, 0.34)');
  valleyHaze.addColorStop(1, 'rgba(255, 196, 126, 0)');
  ctx.fillStyle = valleyHaze;
  ctx.fillRect(-padX, 336, W + padX * 2, 70);

  // 6. Distant steel power transmission tower & swooping catenary power lines
  paintPowerPylon(ctx, 315, 350, 244);

  // Swooping power lines spanning left terrace -> pylon -> utility poles -> right school
  ctx.strokeStyle = 'rgba(98, 58, 54, 0.56)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  // Left to pylon
  ctx.moveTo(158, 302);
  ctx.quadraticCurveTo(234, 318, 294, 268);
  ctx.moveTo(158, 316);
  ctx.quadraticCurveTo(234, 334, 292, 286);
  // Pylon across valley to left utility pole (x=528)
  ctx.moveTo(338, 268);
  ctx.quadraticCurveTo(432, 324, 522, 342);
  ctx.moveTo(338, 286);
  ctx.quadraticCurveTo(432, 338, 522, 352);
  // Left utility pole to right utility pole (x=778)
  ctx.moveTo(536, 342);
  ctx.quadraticCurveTo(656, 366, 770, 342);
  ctx.moveTo(536, 352);
  ctx.quadraticCurveTo(656, 376, 770, 352);
  // Right utility pole to right school
  ctx.moveTo(786, 342);
  ctx.quadraticCurveTo(852, 356, 920, 340);
  ctx.stroke();

  // 7. Distant Japanese sunset town silhouette along horizon valley
  ctx.fillStyle = '#A86F5E';
  const farTownBlocks: ReadonlyArray<readonly [number, number, number, number]> = [
    [418, 364, 34, 62],
    [454, 372, 28, 54],
    [486, 368, 42, 58],
    [532, 376, 32, 50],
    [568, 372, 36, 54],
    [608, 378, 28, 48],
    [642, 375, 34, 51],
    [680, 370, 40, 56],
    [724, 364, 36, 62],
    [764, 372, 34, 54],
    [800, 366, 26, 60],
  ];
  for (const [bx, by, bw, bh] of farTownBlocks) {
    ctx.fillRect(bx, by, bw, bh);
  }

  // Mid-ground pitched Japanese tiled roofs (kawara) & residential houses
  const houses: ReadonlyArray<{ x: number; y: number; w: number; h: number; roofColor: string; wallColor: string }> = [
    { x: 428, y: 396, w: 66, h: 52, roofColor: '#9C5C4C', wallColor: '#C99A7B' },
    { x: 500, y: 404, w: 54, h: 44, roofColor: '#8B534A', wallColor: '#BA8B71' },
    { x: 562, y: 392, w: 64, h: 56, roofColor: '#A85F4B', wallColor: '#D4A582' },
    { x: 632, y: 406, w: 58, h: 42, roofColor: '#84504A', wallColor: '#B88A71' },
    { x: 706, y: 394, w: 72, h: 54, roofColor: '#9E5B4A', wallColor: '#CE9E7E' },
    { x: 782, y: 402, w: 46, h: 46, roofColor: '#89534B', wallColor: '#BA8B72' },
  ];
  for (const house of houses) {
    // House wall
    ctx.fillStyle = house.wallColor;
    ctx.fillRect(house.x + 4, house.y + 14, house.w - 8, house.h - 14);
    ctx.strokeStyle = 'rgba(58, 42, 42, 0.55)';
    ctx.lineWidth = 1.1;
    ctx.strokeRect(house.x + 4, house.y + 14, house.w - 8, house.h - 14);

    // Pitched kawara tiled roof
    ctx.fillStyle = house.roofColor;
    ctx.beginPath();
    ctx.moveTo(house.x - 2, house.y + 16);
    ctx.lineTo(house.x + house.w * 0.5, house.y);
    ctx.lineTo(house.x + house.w + 2, house.y + 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sunlit ridge highlight
    ctx.strokeStyle = 'rgba(255, 220, 160, 0.55)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(house.x + house.w * 0.25, house.y + 7);
    ctx.lineTo(house.x + house.w * 0.5, house.y + 1);
    ctx.lineTo(house.x + house.w * 0.75, house.y + 7);
    ctx.stroke();

    // Small warm house windows
    ctx.fillStyle = '#6E4B49';
    ctx.fillRect(house.x + 12, house.y + 22, 12, 11);
    ctx.fillRect(house.x + house.w - 24, house.y + 22, 12, 11);
  }

  // Two mid-ground Japanese utility poles flanking the town center
  paintUtilityPole(ctx, 528, 326, 446);
  paintUtilityPole(ctx, 778, 328, 446);

  // 8. Left concrete school/apartment building (x = 248..422)
  // Rooftop stair penthouse
  ctx.fillStyle = '#AE7C68';
  ctx.strokeStyle = 'rgba(58, 42, 42, 0.7)';
  ctx.lineWidth = 1.2;
  ctx.fillRect(324, 304, 34, 22);
  ctx.strokeRect(324, 304, 34, 22);
  paintSunsetBuilding(ctx, 248, 326, 174, 128, 3, 3, true);

  // 9. Right concrete school building + rooftop water tank + clock tower (clock center at 928, 298)
  paintSunsetBuilding(ctx, 822, 330, 218, 126, 4, 3, false);

  // Rooftop cylindrical water tank to the right of clock tower
  ctx.save();
  ctx.fillStyle = '#9D7B72';
  ctx.strokeStyle = 'rgba(58, 42, 42, 0.72)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.roundRect(964, 298, 26, 30, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#D9AA88';
  ctx.fillRect(966, 302, 7, 24);
  ctx.strokeStyle = 'rgba(58, 42, 42, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(964, 310);
  ctx.lineTo(990, 310);
  ctx.moveTo(964, 320);
  ctx.lineTo(990, 320);
  ctx.stroke();
  ctx.restore();

  // Rooftop TV antenna mast to the left of clock tower
  ctx.save();
  ctx.strokeStyle = '#6E4946';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(898, 330);
  ctx.lineTo(898, 256);
  ctx.moveTo(884, 262);
  ctx.lineTo(912, 262);
  ctx.moveTo(888, 270);
  ctx.lineTo(908, 270);
  ctx.moveTo(890, 278);
  ctx.lineTo(906, 278);
  ctx.stroke();
  ctx.restore();

  // Iconic square school clock tower housing (centered around x = 928, y = 298)
  ctx.save();
  const ctX = 898;
  const ctY = 272;
  const ctW = 60;
  const ctH = 58;
  // Left sunlit bevel
  ctx.fillStyle = '#E5B488';
  ctx.fillRect(ctX - 10, ctY + 2, 10, ctH - 2);
  // Main front face
  const ctGrad = ctx.createLinearGradient(ctX, ctY, ctX + ctW, ctY + ctH);
  ctGrad.addColorStop(0, '#D49E7A');
  ctGrad.addColorStop(1, '#A47565');
  ctx.fillStyle = ctGrad;
  ctx.fillRect(ctX, ctY, ctW, ctH);
  // Top sunlit roof slab
  ctx.fillStyle = '#F7CA95';
  ctx.fillRect(ctX - 12, ctY - 3, ctW + 14, 5);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(ctX, ctY, ctW, ctH);
  ctx.strokeRect(ctX - 10, ctY + 2, 10, ctH - 2);
  // Lightning rod spire atop clock tower
  ctx.strokeStyle = '#6E4946';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(935, ctY - 3);
  ctx.lineTo(935, ctY - 32);
  ctx.stroke();
  ctx.restore();

  // 10. Sunset-lit leafy trees peeking just behind the perimeter fence
  paintSunsetTreeCluster(ctx, 314, 424, 1.15);
  paintSunsetTreeCluster(ctx, 488, 434, 0.85);
  paintSunsetTreeCluster(ctx, 976, 426, 1.2);
}

function paintLockerDoor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  skewY: number
): void {
  ctx.save();
  // Recessed outer concrete frame
  ctx.fillStyle = '#524342';
  ctx.beginPath();
  ctx.moveTo(x - 3, y - 3);
  ctx.lineTo(x + w + 3, y + skewY - 3);
  ctx.lineTo(x + w + 3, y + skewY + h);
  ctx.lineTo(x - 3, y + h);
  ctx.closePath();
  ctx.fill();

  // Sage-green steel double utility door
  const doorGrad = ctx.createLinearGradient(x, y, x + w, y + h);
  doorGrad.addColorStop(0, '#859A84');
  doorGrad.addColorStop(0.55, '#6C816E');
  doorGrad.addColorStop(1, '#586B5C');
  ctx.fillStyle = doorGrad;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y + skewY);
  ctx.lineTo(x + w, y + skewY + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Center double-door seam
  const midX = x + w * 0.5;
  const midSkew = skewY * 0.5;
  ctx.beginPath();
  ctx.moveTo(midX, y + midSkew);
  ctx.lineTo(midX, y + midSkew + h);
  ctx.stroke();

  // Recessed upper door panels
  ctx.strokeStyle = 'rgba(46, 56, 48, 0.65)';
  ctx.lineWidth = 1.1;
  for (const side of [0, 1]) {
    const px = side === 0 ? x + 5 : midX + 5;
    const pw = w * 0.5 - 10;
    const py0 = y + (side === 0 ? 8 : midSkew + 8);
    const pSkew = skewY * 0.42;
    ctx.beginPath();
    ctx.moveTo(px, py0);
    ctx.lineTo(px + pw, py0 + pSkew);
    ctx.lineTo(px + pw, py0 + pSkew + h * 0.42);
    ctx.lineTo(px, py0 + h * 0.42);
    ctx.closePath();
    ctx.stroke();
  }

  // Twin vertical metal door handles
  ctx.fillStyle = '#C9BBA8';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1;
  ctx.fillRect(midX - 6, y + midSkew + h * 0.48, 3.2, 13);
  ctx.strokeRect(midX - 6, y + midSkew + h * 0.48, 3.2, 13);
  ctx.fillRect(midX + 2.8, y + midSkew + h * 0.48, 3.2, 13);
  ctx.strokeRect(midX + 2.8, y + midSkew + h * 0.48, 3.2, 13);

  // Small rectangular concrete room plaque above door
  ctx.fillStyle = '#D9C3AC';
  ctx.beginPath();
  ctx.moveTo(x + w * 0.25, y - 16 + skewY * 0.25);
  ctx.lineTo(x + w * 0.75, y - 16 + skewY * 0.75);
  ctx.lineTo(x + w * 0.75, y - 7 + skewY * 0.75);
  ctx.lineTo(x + w * 0.25, y - 7 + skewY * 0.25);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function paintConcreteTerraceWing(
  ctx: CanvasRenderingContext2D,
  side: -1 | 1,
  W: number,
  horizonY: number,
  padX: number
): void {
  // Mirror-transform so we author the left wing cleanly and flip for the right wing
  ctx.save();
  if (side === 1) {
    ctx.translate(W, 0);
    ctx.scale(-1, 1);
  }

  const outerX = -padX;
  const cornerX = 118;
  const stairBottomX = 118;
  const stairTopX = 228;
  const upperDeckY = 342;
  const fasciaBottomY = 374;

  // 1. Stepped upper concrete bleachers & benches receding outward
  const benchTiers = [
    { topY: 244, botY: 266, endX: 112 },
    { topY: 270, botY: 294, endX: 146 },
    { topY: 298, botY: 326, endX: 184 },
  ];
  for (const tier of benchTiers) {
    // Concrete riser
    ctx.fillStyle = '#B89780';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(outerX, tier.topY - 12);
    ctx.lineTo(tier.endX, tier.topY);
    ctx.lineTo(tier.endX, tier.botY);
    ctx.lineTo(outerX, tier.botY - 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Wooden bleacher seat plank
    ctx.fillStyle = '#9D6C52';
    ctx.beginPath();
    ctx.moveTo(outerX, tier.topY - 12);
    ctx.lineTo(tier.endX, tier.topY);
    ctx.lineTo(tier.endX, tier.topY + 6);
    ctx.lineTo(outerX, tier.topY - 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // PA Speaker pole on back bleacher rail
  ctx.fillStyle = '#6E5A58';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.4;
  ctx.fillRect(80, 174, 4.5, 86);
  ctx.strokeRect(80, 174, 4.5, 86);
  ctx.fillStyle = '#9A857E';
  ctx.beginPath();
  ctx.moveTo(84, 174);
  ctx.lineTo(95, 170);
  ctx.lineTo(95, 192);
  ctx.lineTo(84, 188);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sloped upper-back steel pipe guardrail
  ctx.strokeStyle = '#524445';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(outerX, 204);
  ctx.lineTo(116, 228);
  ctx.lineTo(228, 314);
  ctx.moveTo(outerX, 222);
  ctx.lineTo(116, 245);
  ctx.lineTo(228, 326);
  ctx.stroke();

  // Vertical spindles along sloped back rail
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  for (let x = 0; x <= 116; x += 12) {
    const t = (x - outerX) / (116 - outerX);
    const ry = 204 + t * 24;
    ctx.moveTo(x, ry);
    ctx.lineTo(x, ry + 36);
  }
  for (let x = 124; x <= 224; x += 12) {
    const t = (x - 116) / (228 - 116);
    const ry = 228 + t * 86;
    ctx.moveTo(x, ry);
    ctx.lineTo(x, ry + 26);
  }
  ctx.stroke();

  // 2. Lower concrete under-terrace wall (angled perspective side wall + back wall)
  const lowerWallGrad = ctx.createLinearGradient(outerX, 370, cornerX, 496);
  lowerWallGrad.addColorStop(0, '#967666');
  lowerWallGrad.addColorStop(0.55, '#B6937E');
  lowerWallGrad.addColorStop(1, '#C7A28A');
  ctx.fillStyle = lowerWallGrad;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(outerX, 376);
  ctx.lineTo(cornerX, fasciaBottomY);
  ctx.lineTo(cornerX, horizonY - 2);
  ctx.lineTo(outerX, 514);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Concrete expansion joint seams & subtle cast shadow under deck
  ctx.fillStyle = 'rgba(66, 42, 42, 0.28)';
  ctx.beginPath();
  ctx.moveTo(outerX, 376);
  ctx.lineTo(cornerX, fasciaBottomY);
  ctx.lineTo(cornerX, fasciaBottomY + 14);
  ctx.lineTo(outerX, 392);
  ctx.closePath();
  ctx.fill();

  // Concrete baseboard plinth
  ctx.fillStyle = '#7C6056';
  ctx.beginPath();
  ctx.moveTo(outerX, 504);
  ctx.lineTo(cornerX, horizonY - 8);
  ctx.lineTo(cornerX, horizonY - 2);
  ctx.lineTo(outerX, 514);
  ctx.closePath();
  ctx.fill();

  // Sage-green double locker/utility door inset into the lower wall
  paintLockerDoor(ctx, 26, 404, 54, 88, -11);

  // 3. Back concrete recessed wall under staircase
  ctx.fillStyle = '#8F6E61';
  ctx.beginPath();
  ctx.moveTo(cornerX, fasciaBottomY);
  ctx.lineTo(stairTopX + 8, fasciaBottomY);
  ctx.lineTo(stairTopX + 8, horizonY - 2);
  ctx.lineTo(cornerX, horizonY - 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 4. Concrete terrace front fascia beam (y = 342..374)
  const fasciaGrad = ctx.createLinearGradient(0, upperDeckY, 0, fasciaBottomY);
  fasciaGrad.addColorStop(0, '#DFBA98');
  fasciaGrad.addColorStop(0.35, '#C8A187');
  fasciaGrad.addColorStop(1, '#A4806D');
  ctx.fillStyle = fasciaGrad;
  ctx.beginPath();
  ctx.moveTo(outerX, upperDeckY + 4);
  ctx.lineTo(stairTopX + 8, upperDeckY);
  ctx.lineTo(stairTopX + 8, fasciaBottomY);
  ctx.lineTo(outerX, fasciaBottomY + 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Warm golden sunset highlight along top coping edge of fascia
  ctx.fillStyle = '#F7D2A3';
  ctx.fillRect(outerX, upperDeckY, stairTopX + 8 - outerX, 4);

  // 5. Concrete staircase leading down from upper terrace (228, 342) to court level (118, 472)
  const stepCount = 12;
  const stairW = 46;
  ctx.save();
  // Staircase solid side stringer wall
  ctx.fillStyle = '#A88673';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(stairTopX, upperDeckY);
  ctx.lineTo(stairTopX + 18, upperDeckY);
  ctx.lineTo(stairBottomX + stairW + 12, horizonY - 2);
  ctx.lineTo(stairBottomX, horizonY - 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Individual concrete treads & shadowed risers
  for (let i = 0; i < stepCount; i++) {
    const t0 = i / stepCount;
    const t1 = (i + 1) / stepCount;
    const sx = stairTopX - t0 * (stairTopX - stairBottomX);
    const sy0 = upperDeckY + t0 * (horizonY - 2 - upperDeckY);
    const sy1 = upperDeckY + t1 * (horizonY - 2 - upperDeckY);
    const sw = stairW * (0.68 + t0 * 0.56);

    // Sunlit tread top
    ctx.fillStyle = '#C9A58B';
    ctx.fillRect(sx - 6, sy0, sw, (sy1 - sy0) * 0.42);
    // Shadowed riser face
    ctx.fillStyle = '#7E6157';
    ctx.fillRect(sx - 6, sy0 + (sy1 - sy0) * 0.42, sw, (sy1 - sy0) * 0.58);
    ctx.strokeStyle = 'rgba(58, 42, 42, 0.72)';
    ctx.lineWidth = 1;
    ctx.strokeRect(sx - 6, sy0, sw, sy1 - sy0);
  }

  // Outer angled concrete stair stringer cheek
  ctx.fillStyle = '#B8947E';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(stairTopX + 26, upperDeckY + 2);
  ctx.lineTo(stairTopX + 36, upperDeckY + 2);
  ctx.lineTo(stairBottomX + stairW + 14, horizonY - 2);
  ctx.lineTo(stairBottomX + stairW + 2, horizonY - 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sloped steel pipe stair handrails (inner & outer)
  const drawSlopedRail = (x0: number, y0: number, x1: number, y1: number) => {
    ctx.strokeStyle = '#524244';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(x0, y0 - 28);
    ctx.lineTo(x1, y1 - 28);
    ctx.moveTo(x0, y0 - 15);
    ctx.lineTo(x1, y1 - 15);
    ctx.stroke();

    ctx.strokeStyle = '#C9A894';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0, y0 - 29);
    ctx.lineTo(x1, y1 - 29);
    ctx.stroke();

    // Vertical balusters
    ctx.strokeStyle = '#524244';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let k = 0; k <= 7; k++) {
      const f = k / 7;
      const bx = x0 + (x1 - x0) * f;
      const by = y0 + (y1 - y0) * f;
      ctx.moveTo(bx, by - 28);
      ctx.lineTo(bx, by);
    }
    ctx.stroke();
  };
  drawSlopedRail(stairTopX - 2, upperDeckY, stairBottomX - 4, horizonY - 2);
  drawSlopedRail(stairTopX + 32, upperDeckY + 2, stairBottomX + stairW + 10, horizonY - 2);
  ctx.restore();

  // 6. Front horizontal terrace steel pipe railing along the concrete fascia
  ctx.strokeStyle = '#4F4042';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let x = outerX + 6; x <= stairTopX - 6; x += 11) {
    ctx.moveTo(x, upperDeckY - 34);
    ctx.lineTo(x, upperDeckY);
  }
  ctx.stroke();

  // Top & mid rail bars with warm sunset highlight
  ctx.fillStyle = '#5A494B';
  ctx.fillRect(outerX, upperDeckY - 36, stairTopX - outerX, 4.5);
  ctx.fillStyle = '#D9B195';
  ctx.fillRect(outerX, upperDeckY - 36, stairTopX - outerX, 1.5);
  ctx.fillStyle = '#5A494B';
  ctx.fillRect(outerX, upperDeckY - 19, stairTopX - outerX, 2.8);

  // Upper landing short return railing above stair entrance
  ctx.strokeStyle = '#4F4042';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let x = stairTopX + 2; x <= stairTopX + 54; x += 10) {
    ctx.moveTo(x, upperDeckY - 34);
    ctx.lineTo(x, upperDeckY);
  }
  ctx.stroke();
  ctx.fillStyle = '#5A494B';
  ctx.fillRect(stairTopX, upperDeckY - 36, 56, 4.5);
  ctx.fillStyle = '#D9B195';
  ctx.fillRect(stairTopX, upperDeckY - 36, 56, 1.5);

  ctx.restore();
}

function paintFloodlightTower(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  sunOnRight: boolean
): void {
  const headY = 188;
  const poleTopY = 204;

  ctx.save();
  // Grounded shadow beneath pedestal
  ctx.fillStyle = 'rgba(66, 30, 32, 0.34)';
  ctx.beginPath();
  ctx.ellipse(cx + (sunOnRight ? -10 : 10), baseY + 3, 20, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Concrete & steel anchor base plate
  ctx.fillStyle = '#736566';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - 12, baseY + 2);
  ctx.lineTo(cx - 9, baseY - 8);
  ctx.lineTo(cx + 9, baseY - 8);
  ctx.lineTo(cx + 12, baseY + 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tapered galvanized steel mast
  const poleGrad = ctx.createLinearGradient(cx - 5, 0, cx + 5, 0);
  if (sunOnRight) {
    poleGrad.addColorStop(0, '#5E5154');
    poleGrad.addColorStop(0.55, '#8A7876');
    poleGrad.addColorStop(1, '#E3B690');
  } else {
    poleGrad.addColorStop(0, '#E3B690');
    poleGrad.addColorStop(0.45, '#8A7876');
    poleGrad.addColorStop(1, '#5E5154');
  }
  ctx.fillStyle = poleGrad;
  ctx.beginPath();
  ctx.moveTo(cx - 5.2, baseY - 8);
  ctx.lineTo(cx - 3.2, poleTopY);
  ctx.lineTo(cx + 3.2, poleTopY);
  ctx.lineTo(cx + 5.2, baseY - 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Upper V-support struts beneath lamp bank
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(cx, poleTopY + 12);
  ctx.lineTo(cx - 18, headY + 14);
  ctx.moveTo(cx, poleTopY + 12);
  ctx.lineTo(cx + 18, headY + 14);
  ctx.stroke();
  ctx.strokeStyle = '#9D8984';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // 6-lamp stadium floodlight head frame (3 columns × 2 rows, subtly angled toward court)
  const bankW = 66;
  const bankH = 34;
  const tilt = sunOnRight ? 0.08 : -0.08;
  ctx.save();
  ctx.translate(cx, headY);
  ctx.rotate(tilt);

  // Outer steel rack frame
  ctx.fillStyle = '#52484C';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-bankW * 0.5, -bankH * 0.5, bankW, bankH, 3);
  ctx.fill();
  ctx.stroke();

  // 6 detailed lamp housings with metallic hoods & sunset glass glint
  const lampW = 18;
  const lampH = 13;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const lx = -bankW * 0.5 + 4 + col * 20;
      const ly = -bankH * 0.5 + 3 + row * 15;

      // Lamp casing
      ctx.fillStyle = '#776D70';
      ctx.fillRect(lx, ly, lampW, lampH);
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(lx, ly, lampW, lampH);

      // Recessed reflector lens
      const lensGrad = ctx.createLinearGradient(lx, ly, lx + lampW, ly + lampH);
      lensGrad.addColorStop(0, '#F5DEC0');
      lensGrad.addColorStop(0.45, '#B6A89E');
      lensGrad.addColorStop(1, '#6C6468');
      ctx.fillStyle = lensGrad;
      ctx.fillRect(lx + 2, ly + 2, lampW - 4, lampH - 4);

      // Bright bulb filament dot
      ctx.fillStyle = '#FFF3D4';
      ctx.beginPath();
      ctx.arc(lx + lampW * 0.5, ly + lampH * 0.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  ctx.restore();
}

function paintVolleyballCart(ctx: CanvasRenderingContext2D, cx: number, baseY: number): void {
  ctx.save();
  // Ground shadow
  ctx.fillStyle = 'rgba(66, 30, 32, 0.30)';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 3, 21, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Steel cart legs & caster wheels
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(cx - 14, baseY - 22);
  ctx.lineTo(cx - 14, baseY);
  ctx.moveTo(cx + 14, baseY - 22);
  ctx.lineTo(cx + 14, baseY);
  ctx.moveTo(cx - 14, baseY - 12);
  ctx.lineTo(cx + 14, baseY - 12);
  ctx.stroke();

  ctx.fillStyle = '#383A44';
  for (const wx of [cx - 14, cx + 14]) {
    ctx.beginPath();
    ctx.arc(wx, baseY + 1, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Volleyballs peeking out of the top of the basket
  const balls: ReadonlyArray<readonly [number, number]> = [
    [cx - 8, baseY - 38],
    [cx + 7, baseY - 37],
    [cx - 1, baseY - 34],
  ];
  for (const [bx, by] of balls) {
    ctx.fillStyle = '#F6D66B';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(bx, by, 7.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Blue stripe panel
    ctx.strokeStyle = '#3A66A8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(bx, by, 5, -0.8, 0.9);
    ctx.stroke();
  }

  // Blue canvas hammock basket
  const bagGrad = ctx.createLinearGradient(cx - 17, baseY - 36, cx + 17, baseY - 14);
  bagGrad.addColorStop(0, '#4E7BB8');
  bagGrad.addColorStop(1, '#34588A');
  ctx.fillStyle = bagGrad;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(cx - 17, baseY - 36, 34, 22, 3);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function paintSortingTrashBins(ctx: CanvasRenderingContext2D, x: number, baseY: number): void {
  ctx.save();
  ctx.fillStyle = 'rgba(66, 30, 32, 0.28)';
  ctx.beginPath();
  ctx.ellipse(x + 17, baseY + 3, 22, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const drawBin = (bx: number, bodyColor: string, shadeColor: string, lidColor: string) => {
    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(bx + 2, baseY);
    ctx.lineTo(bx, baseY - 24);
    ctx.lineTo(bx + 16, baseY - 24);
    ctx.lineTo(bx + 14, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = shadeColor;
    ctx.fillRect(bx + 10, baseY - 23, 4.5, 22);

    ctx.fillStyle = lidColor;
    ctx.beginPath();
    ctx.roundRect(bx - 1, baseY - 29, 18, 6, 2);
    ctx.fill();
    ctx.stroke();
  };

  drawBin(x, '#C8B8A6', '#A69686', '#B3A290');
  drawBin(x + 19, '#6C8486', '#506668', '#5B7476');
  ctx.restore();
}

/**
 * Layer 2 (Cached): Continuous back concrete curb & chain-link perimeter fence,
 * symmetric left/right concrete spectator terraces with staircases & green locker doors,
 * twin 6-lamp stadium floodlight towers, court-side props, terracotta-orange outdoor floor
 * with long diagonal sunset shadows, glowing central sun reflection, and regulation perspective court lines.
 */
export function paintAkatsukiInterior(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  floorY: number,
  horizonY: number,
  padX: number,
  _padTop: number,
  padBottom: number
): void {
  const fenceLeft = 222;
  const fenceRight = W - 222;
  const fenceTopY = 358;
  const curbTopY = 446;

  // 1. Continuous dark-steel chain-link perimeter fence along back curb
  paintChainLinkSpan(
    ctx,
    fenceLeft,
    fenceRight,
    fenceTopY,
    curbTopY + 2,
    '#6B5858',
    'rgba(74, 52, 52, 0.44)',
    84
  );

  // Classic Japanese outdoor court angled top fence overhang (y = 344..358)
  ctx.save();
  ctx.strokeStyle = '#5E4B4C';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(fenceLeft, fenceTopY - 12);
  ctx.lineTo(fenceRight, fenceTopY - 12);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(244, 194, 146, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(fenceLeft, fenceTopY - 13);
  ctx.lineTo(fenceRight, fenceTopY - 13);
  ctx.stroke();

  // Angled overhang brackets aligned with fence posts
  const postCount = Math.max(2, Math.round((fenceRight - fenceLeft) / 84));
  ctx.strokeStyle = '#5E4B4C';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let i = 0; i <= postCount; i++) {
    const px = fenceLeft + ((fenceRight - fenceLeft) * i) / postCount;
    ctx.moveTo(px, fenceTopY);
    ctx.lineTo(px + (px < W * 0.5 ? 5 : -5), fenceTopY - 12);
  }
  ctx.stroke();
  ctx.restore();

  // 2. Back concrete perimeter curb (y = 446..474)
  const curbGrad = ctx.createLinearGradient(0, curbTopY, 0, horizonY);
  curbGrad.addColorStop(0, '#C7A28A');
  curbGrad.addColorStop(0.28, '#9D7B6C');
  curbGrad.addColorStop(1, '#7D5F56');
  ctx.fillStyle = curbGrad;
  ctx.fillRect(fenceLeft - 14, curbTopY, fenceRight - fenceLeft + 28, horizonY - curbTopY);

  // Sunlit top coping lip on curb
  ctx.fillStyle = '#E6BC96';
  ctx.fillRect(fenceLeft - 14, curbTopY, fenceRight - fenceLeft + 28, 4);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(fenceLeft - 14, curbTopY, fenceRight - fenceLeft + 28, horizonY - curbTopY);

  // 3. Warm terracotta-orange outdoor court floor (y = horizonY..H + padBottom)
  const floorH = H - horizonY + padBottom;
  const floorGrad = ctx.createLinearGradient(0, horizonY, 0, H + padBottom);
  floorGrad.addColorStop(0, '#B95E3E');
  floorGrad.addColorStop(0.26, '#CE6E47');
  floorGrad.addColorStop(0.58, '#C86642');
  floorGrad.addColorStop(0.84, '#B05437');
  floorGrad.addColorStop(1, '#94432C');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(-padX, horizonY, W + padX * 2, floorH);

  // Subtle outdoor clay/asphalt surface expansion bands & fine texture
  ctx.strokeStyle = 'rgba(116, 48, 34, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let r = 1; r <= 7; r++) {
    const t = r / 8;
    const y = horizonY + Math.pow(t, 1.25) * floorH;
    ctx.moveTo(-padX, y);
    ctx.lineTo(W + padX, y);
  }
  ctx.stroke();

  // Small metal storm drain grate inset near right back apron (matching reference)
  ctx.save();
  ctx.fillStyle = 'rgba(84, 42, 34, 0.42)';
  ctx.beginPath();
  ctx.moveTo(792, 488);
  ctx.lineTo(844, 488);
  ctx.lineTo(850, 497);
  ctx.lineTo(796, 497);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(58, 32, 28, 0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();
  for (let gx = 800; gx <= 840; gx += 6) {
    ctx.beginPath();
    ctx.moveTo(gx, 488);
    ctx.lineTo(gx + 3, 497);
    ctx.stroke();
  }
  ctx.restore();

  // 4. Glowing central golden sunset reflection path on the terracotta court
  const reflGrad = ctx.createLinearGradient(0, horizonY, 0, H + padBottom);
  reflGrad.addColorStop(0, 'rgba(255, 224, 146, 0.48)');
  reflGrad.addColorStop(0.32, 'rgba(255, 206, 124, 0.34)');
  reflGrad.addColorStop(0.72, 'rgba(255, 178, 96, 0.16)');
  reflGrad.addColorStop(1, 'rgba(255, 160, 82, 0)');
  ctx.fillStyle = reflGrad;
  ctx.beginPath();
  ctx.moveTo(W * 0.5 - 125, horizonY);
  ctx.lineTo(W * 0.5 + 125, horizonY);
  ctx.lineTo(W * 0.5 + 285, H + padBottom);
  ctx.lineTo(W * 0.5 - 285, H + padBottom);
  ctx.closePath();
  ctx.fill();

  paintSoftGlow(ctx, W * 0.5, horizonY + 86, 220, 74, 'rgba(255, 236, 168, 0.32)', 'rgba(255, 188, 102, 0)');

  // 5. Crisp long diagonal sunset shadows cast from left/right terraces, staircases & back fence
  ctx.save();
  // Left terrace & staircase long diagonal shadow
  ctx.fillStyle = 'rgba(84, 34, 36, 0.32)';
  ctx.beginPath();
  ctx.moveTo(-padX, 514);
  ctx.lineTo(122, horizonY - 2);
  ctx.lineTo(256, horizonY - 2);
  ctx.lineTo(-padX, 594);
  ctx.closePath();
  ctx.fill();

  // Right terrace & staircase long diagonal shadow
  ctx.beginPath();
  ctx.moveTo(W + padX, 514);
  ctx.lineTo(W - 122, horizonY - 2);
  ctx.lineTo(W - 256, horizonY - 2);
  ctx.lineTo(W + padX, 594);
  ctx.closePath();
  ctx.fill();

  // Continuous back curb contact shadow
  const curbShadowGrad = ctx.createLinearGradient(0, horizonY, 0, horizonY + 26);
  curbShadowGrad.addColorStop(0, 'rgba(78, 32, 34, 0.34)');
  curbShadowGrad.addColorStop(1, 'rgba(78, 32, 34, 0)');
  ctx.fillStyle = curbShadowGrad;
  ctx.fillRect(fenceLeft - 14, horizonY, fenceRight - fenceLeft + 28, 26);

  // Diagonal radiating fence-post & railing shadows cast from central setting sun (x = 640)
  ctx.strokeStyle = 'rgba(78, 32, 34, 0.24)';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  for (let i = 0; i <= postCount; i++) {
    const px = fenceLeft + ((fenceRight - fenceLeft) * i) / postCount;
    const dx = (px - W * 0.5) * 0.42;
    ctx.moveTo(px, horizonY);
    ctx.lineTo(px + dx, horizonY + 62);
  }
  ctx.stroke();

  // Long diagonal floodlight pole shadows
  ctx.strokeStyle = 'rgba(72, 28, 32, 0.28)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(248, 468);
  ctx.lineTo(74, 548);
  ctx.moveTo(1032, 468);
  ctx.lineTo(1206, 548);
  ctx.stroke();
  ctx.restore();

  // 6. Symmetric flanking raised concrete spectator terraces (left & right)
  paintConcreteTerraceWing(ctx, -1, W, horizonY, padX);
  paintConcreteTerraceWing(ctx, 1, W, horizonY, padX);

  // 7. Twin tall 6-lamp stadium floodlight towers (x = 248 & x = 1032)
  paintFloodlightTower(ctx, 248, 468, true);
  paintFloodlightTower(ctx, 1032, 468, false);

  // 8. Court-side props tucked cleanly outside sidelines() bench zones (264..386 and 894..1016)
  paintVolleyballCart(ctx, 522, horizonY - 1);
  paintSortingTrashBins(ctx, 1060, horizonY - 1);

  // 9. Exact regulation perspective court lines synced with CONFIG.court physics
  paintPerspectiveCourtLines(ctx, floorY, 'rgba(255, 224, 178, 0.14)');
}

/**
 * Layer 3 (Cached): Warm golden sunset radial bloom around the horizon sun
 * plus soft diagonal golden-hour light shafts across the court.
 */
export function paintAkatsukiBeams(
  ctx: CanvasRenderingContext2D,
  W: number,
  floorY: number
): void {
  ctx.save();
  const sunX = W * 0.5;
  const sunY = 294;

  // Broad atmospheric sunset bloom around horizon sun
  paintSoftGlow(ctx, sunX, sunY, 340, 210, 'rgba(255, 232, 162, 0.22)', 'rgba(255, 166, 84, 0)');
  paintSoftGlow(ctx, sunX, sunY + 12, 155, 115, 'rgba(255, 248, 210, 0.26)', 'rgba(255, 212, 126, 0)');

  // Soft diagonal sunset glow shafts radiating down-left and down-right onto the court
  const shafts: ReadonlyArray<readonly [number, number, number, number, number]> = [
    [sunX - 18, sunY + 16, sunX - 380, floorY + 56, 0.10],
    [sunX - 6, sunY + 18, sunX - 150, floorY + 72, 0.12],
    [sunX + 6, sunY + 18, sunX + 150, floorY + 72, 0.12],
    [sunX + 18, sunY + 16, sunX + 380, floorY + 56, 0.10],
  ];

  for (const [x0, y0, x1, y1, alpha] of shafts) {
    const beamGrad = ctx.createLinearGradient(x0, y0, x1, y1);
    beamGrad.addColorStop(0, `rgba(255, 232, 158, ${alpha})`);
    beamGrad.addColorStop(0.55, `rgba(255, 192, 112, ${alpha * 0.55})`);
    beamGrad.addColorStop(1, 'rgba(255, 168, 86, 0)');

    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(x0 - 22, y0);
    ctx.lineTo(x0 + 22, y0);
    ctx.lineTo(x1 + 92, y1);
    ctx.lineTo(x1 - 92, y1);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle warm golden horizon rim wash across lower bleachers
  const rimGrad = ctx.createLinearGradient(0, 310, 0, floorY + 40);
  rimGrad.addColorStop(0, 'rgba(255, 198, 118, 0.08)');
  rimGrad.addColorStop(0.5, 'rgba(255, 174, 94, 0.04)');
  rimGrad.addColorStop(1, 'rgba(255, 152, 74, 0)');
  ctx.fillStyle = rimGrad;
  ctx.fillRect(0, 310, W, floorY - 270);

  ctx.restore();
}

function drawTerraceSpectator(
  ctx: CanvasRenderingContext2D,
  spec: TerraceSpectator,
  animTime: number,
  cheerBoost: number
): void {
  const bob = Math.sin(animTime * (2.6 + cheerBoost * 4.5) + spec.phase) * (1.2 + cheerBoost * 3.4);
  const y = spec.baseY - Math.max(0, bob);
  const s = spec.scale;

  ctx.save();
  ctx.translate(spec.x, y);
  ctx.scale(s, s);

  // Torso
  ctx.fillStyle = spec.shirt;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.roundRect(-7, -20, 14, 20, 4);
  ctx.fill();
  ctx.stroke();

  // Sunset side shade on torso
  ctx.fillStyle = spec.shirtShade;
  ctx.fillRect(spec.side < 0 ? -6.5 : 1.5, -18, 5, 17);

  // Cheering arm & paper megaphone for rally leaders
  if (spec.hasMegaphone) {
    const wave = Math.sin(animTime * (4.2 + cheerBoost * 6) + spec.phase) * 0.24;
    ctx.save();
    ctx.translate(spec.side < 0 ? 5 : -5, -16);
    ctx.rotate((spec.side < 0 ? -0.65 : 0.65) + wave);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -14);
    ctx.stroke();
    ctx.strokeStyle = spec.shirt;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // White paper megaphone cone
    ctx.fillStyle = '#FFF3DF';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(spec.side < 0 ? 11 : -11, -22);
    ctx.lineTo(spec.side < 0 ? 13 : -13, -13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Head (warm sunset-tinted skin)
  ctx.fillStyle = '#F2C7A8';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(0, -27, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Anime hair silhouette
  ctx.fillStyle = spec.hair;
  ctx.beginPath();
  ctx.arc(0, -28.5, 6.5, Math.PI * 0.95, Math.PI * 2.05);
  if (spec.hairStyle === 1) {
    ctx.lineTo(6.6, -22);
    ctx.lineTo(4.2, -25);
    ctx.lineTo(-4.2, -25);
    ctx.lineTo(-6.6, -22);
  } else if (spec.hairStyle === 2) {
    ctx.lineTo(5.8, -25);
    ctx.lineTo(-5.8, -25);
  }
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

/**
 * Layer 4 (60Hz, Zero-GC): Synced analog clock on right school clock tower (x=928, y=298, r=13),
 * subtle sun reflection shimmer & floating sunset light motes, terrace spectators,
 * and compact standing flip scoreboard at (804, horizonY).
 */
export function drawAkatsukiLiveLayer(
  ctx: CanvasRenderingContext2D,
  W: number,
  animTime: number,
  cheerTimer: number,
  board: Readonly<MatchBoardState> = DEFAULT_MATCH_BOARD_STATE
): void {
  const safeTime = Number.isFinite(animTime) ? animTime : 0;
  const safeCheer = Number.isFinite(cheerTimer) ? Math.max(0, Math.min(1, cheerTimer)) : 0;
  const horizonY = SUNLIT_GYM_LAYOUT.horizonY;

  // 1. Live synced analog clock on the right school clock tower
  drawSyncedAnalogClock25d(ctx, 928, 298, 13, board.elapsedSec, '#FFF4DF', '#523C3A');

  // 2. Subtle animated golden sun reflection shimmer on the terracotta court
  const shimmerPulse = 0.5 + 0.5 * Math.sin(safeTime * 1.45);
  ctx.save();
  paintSoftGlow(
    ctx,
    W * 0.5,
    horizonY + 92 + Math.sin(safeTime * 0.9) * 4,
    180 + shimmerPulse * 24,
    44 + shimmerPulse * 8,
    `rgba(255, 240, 178, ${(0.11 + shimmerPulse * 0.07).toFixed(3)})`,
    'rgba(255, 190, 108, 0)'
  );
  ctx.restore();

  // 3. Terrace spectators cheering gently behind the left & right concrete terrace railings
  if (!isLegacyBakedCrowdSuppressed()) {
    for (let i = 0; i < AKATSUKI_SPECTATORS.length; i++) {
      drawTerraceSpectator(ctx, AKATSUKI_SPECTATORS[i], safeTime, safeCheer);
    }
  }

  // 4. Drifting golden-hour dust motes / light flecks
  ctx.save();
  for (let i = 0; i < SUNSET_MOTES.length; i++) {
    const m = SUNSET_MOTES[i];
    const mx = ((m.x + safeTime * m.speedX) % (W + 40)) - 20;
    const my = m.y + Math.sin(safeTime * 0.9 + m.phase) * 10 + ((safeTime * m.speedY) % 28);
    const twinkle = 0.55 + 0.45 * Math.sin(safeTime * 2.1 + m.phase);
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(m.angle);
    ctx.fillStyle = `rgba(255, 232, 162, ${(m.alpha * twinkle).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, m.rx, m.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // 5. Compact standing court flip scoreboard (x = 804, cleanly clear of benches & net)
  paintCompactCourtFlipBoard(ctx, 804, horizonY, board, '#593338', '#3D2227');
}
