import { CONFIG } from './config';
import { isLegacyBakedCrowdSuppressed } from './courts2d/shared25d';
import {
  DEFAULT_MATCH_BOARD_STATE,
  type MatchBoardState,
  SUNLIT_GYM_LAYOUT,
  getWindowStartX,
  paintExitSign,
  paintGymBench,
  paintPerspectiveCourtLines,
  paintTrafficCone,
  paintVolleyballCart,
} from './sunlitGym25d';

// Procedural 2.5D stadium renderers for 'regional_arena' and 'championship_hall'.
// 100% Canvas 2D vector/gradient rendering: zero external images, zero ctx.shadowBlur, Zero-GC live pass.

const OUTLINE = CONFIG.art.outlineColor; // '#3A2A2A'

interface ArenaSpectator {
  x: number;
  y: number;
  tier: 'upper' | 'lower';
  scale: number;
  shirt: string;
  shade: string;
  hair: string;
  phase: number;
  prop: 'none' | 'flag' | 'towel' | 'glow';
  propColor: string;
  side: -1 | 1;
}

const REGIONAL_SPECTATORS: readonly ArenaSpectator[] = (() => {
  const list: ArenaSpectator[] = [];
  const shirts: Array<[string, string]> = [
    ['#E05A47', '#B84132'],
    ['#4873B8', '#33558C'],
    ['#EAE6DC', '#C9C3B4'],
    ['#5B7E6C', '#415D4F'],
    ['#75638D', '#56476B'],
    ['#D18B47', '#A86B30'],
    ['#394457', '#272E3D'],
  ];
  const hairs = ['#3A2A2A', '#533A2E', '#2A3042', '#6C4C3A', '#453B38'];

  // 3 bleacher banks + side alcoves (34 deterministic spectators, Zero-GC)
  const xs = [
    // Left side alcove standing
    66, 92, 118, 146,
    // Left bank (2 rows interleaved)
    214, 240, 266, 294, 320, 348, 376, 404, 434, 464,
    // Center bank
    522, 550, 578, 608, 638, 668, 698, 728, 756,
    // Right bank
    816, 844, 872, 900, 928, 958, 986, 1016, 1044, 1072,
    // Right side alcove standing
    1140, 1168, 1196, 1220,
  ];
  for (let i = 0; i < xs.length; i++) {
    const x = xs[i];
    const row = i % 2;
    const isAlcove = x < 175 || x > 1110;
    const y = isAlcove ? 304 : row === 0 ? 298 : 268;
    const [shirt, shade] = shirts[(i * 3) % shirts.length];
    const isLeft = x < CONFIG.court.netX;
    const prop: ArenaSpectator['prop'] =
      i % 6 === 1 ? 'flag' : i % 7 === 3 ? 'towel' : 'none';
    list.push({
      x,
      y,
      tier: row === 0 || isAlcove ? 'lower' : 'upper',
      scale: isAlcove ? 0.94 : row === 0 ? 0.88 : 0.78,
      shirt,
      shade,
      hair: hairs[(i * 5 + 2) % hairs.length],
      phase: i * 0.71,
      prop,
      propColor: isLeft ? '#E25845' : '#4C79D4',
      side: isLeft ? 1 : -1,
    });
  }
  return list;
})();

const CHAMPIONSHIP_SPECTATORS: readonly ArenaSpectator[] = (() => {
  const list: ArenaSpectator[] = [];
  const shirts: Array<[string, string]> = [
    ['#E85D4A', '#BD4334'],
    ['#3F72C4', '#2C5394'],
    ['#F2EFE9', '#CFC9BD'],
    ['#2E3A54', '#1D2538'],
    ['#E09C42', '#B5792A'],
    ['#5E8275', '#426056'],
  ];
  const hairs = ['#3A2A2A', '#4D362B', '#272E42', '#684B3B', '#48403D'];
  const glowColors = ['#FFD447', '#66D9FF', '#FF6B8B'];

  // Upper bowl tier (y ~ 282-316) + lower coliseum stands (y ~ 368-420)
  const upperXs = [
    58, 84, 110, 138, 178, 206, 234, 262, 290, 318, 346, 374, 402, 430, 458,
    822, 850, 878, 906, 934, 962, 990, 1018, 1046, 1074, 1102, 1142, 1170, 1196, 1222,
  ];
  for (let i = 0; i < upperXs.length; i++) {
    const x = upperXs[i];
    const [shirt, shade] = shirts[(i * 3) % shirts.length];
    const isLeft = x < CONFIG.court.netX;
    list.push({
      x,
      y: 314 - (i % 2) * 14,
      tier: 'upper',
      scale: 0.78,
      shirt,
      shade,
      hair: hairs[(i * 5) % hairs.length],
      phase: i * 0.64,
      prop: i % 4 === 0 ? 'glow' : i % 5 === 2 ? 'flag' : 'none',
      propColor: i % 4 === 0 ? glowColors[i % glowColors.length] : isLeft ? '#FF7557' : '#58A6FF',
      side: isLeft ? 1 : -1,
    });
  }

  // Lower bowl tiers across 3 major banks (excluding stair aisles)
  const lowerXs = [
    228, 254, 280, 308, 336, 364, 392, 420, 448,
    508, 536, 564, 594, 624, 654, 684, 714, 742, 770,
    832, 860, 888, 916, 944, 972, 1000, 1028, 1054,
  ];
  for (let i = 0; i < lowerXs.length; i++) {
    const x = lowerXs[i];
    const row = i % 2;
    const [shirt, shade] = shirts[(i * 5 + 1) % shirts.length];
    const isLeft = x < CONFIG.court.netX;
    list.push({
      x,
      y: row === 0 ? 416 : 386,
      tier: 'lower',
      scale: row === 0 ? 0.88 : 0.78,
      shirt,
      shade,
      hair: hairs[(i * 3 + 1) % hairs.length],
      phase: i * 0.82 + 1.1,
      prop: i % 3 === 0 ? 'glow' : i % 6 === 2 ? 'towel' : 'none',
      propColor: i % 3 === 0 ? glowColors[(i + 1) % glowColors.length] : isLeft ? '#FFD447' : '#63C5FF',
      side: isLeft ? 1 : -1,
    });
  }

  return list;
})();

const FLASH_SPOTS: ReadonlyArray<{ x: number; y: number; phase: number }> = [
  { x: 224, y: 274, phase: 0.2 },
  { x: 358, y: 296, phase: 1.7 },
  { x: 542, y: 372, phase: 2.9 },
  { x: 736, y: 368, phase: 0.9 },
  { x: 922, y: 288, phase: 2.3 },
  { x: 1054, y: 278, phase: 3.4 },
];

// Shared diagonal hanging club banner using ctx.transform
function drawHangingBanner(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  skewY: number,
  primary: string,
  accent: string,
  isLeft: boolean
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.transform(1, skewY, 0, 1, 0, 0);

  // Suspension cords
  ctx.strokeStyle = '#334154';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(8, -16);
  ctx.lineTo(8, 0);
  ctx.moveTo(w - 8, -16);
  ctx.lineTo(w - 8, 0);
  ctx.stroke();

  // Banner body with pointed lower ribbon tail
  ctx.fillStyle = '#F7F9FC';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, 0);
  ctx.lineTo(w, h);
  ctx.lineTo(w * 0.5, h - 10);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Top color bar + emblem
  ctx.fillStyle = primary;
  ctx.fillRect(3, 3, w - 6, 12);
  ctx.fillStyle = accent;
  ctx.fillRect(3, h - 18, w - 6, 7);

  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.45, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = isLeft ? '#FFD447' : '#FFFDF8';
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.45, 5.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawArenaSpectatorUnit(
  ctx: CanvasRenderingContext2D,
  sp: ArenaSpectator,
  animTime: number,
  cheerTimer: number,
  isDarkBowl: boolean
): void {
  const cheering = cheerTimer > 0;
  const speed = cheering ? 12.0 : 2.3;
  const amp = cheering ? 4.2 : 0.85;
  const s = sp.scale;
  const bob = Math.abs(Math.sin(animTime * speed + sp.phase)) * amp;
  const torsoTop = sp.y - 22 * s - bob;

  // Seated legs / lower shadow
  ctx.fillStyle = isDarkBowl ? '#1E273B' : '#3E4859';
  ctx.fillRect(sp.x - 5 * s, torsoTop + 17 * s, 10 * s, 8 * s);

  // Torso cel-shaded
  ctx.fillStyle = sp.shirt;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.roundRect(sp.x - 7.5 * s, torsoTop, 15 * s, 19 * s, 4.5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = sp.shade;
  ctx.fillRect(sp.x + 2 * s, torsoTop + 2 * s, 4.5 * s, 15.5 * s);

  // Head + hair
  const headY = torsoTop - 6.6 * s;
  ctx.fillStyle = '#F7D7BE';
  ctx.beginPath();
  ctx.arc(sp.x, headY, 5.6 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = sp.hair;
  ctx.beginPath();
  ctx.arc(sp.x, headY - 1.1 * s, 6.0 * s, Math.PI * 0.94, Math.PI * 0.06, false);
  ctx.closePath();
  ctx.fill();

  // Animated arms / cheering props
  if (sp.prop !== 'none' || (cheering && Math.floor(sp.phase * 10) % 2 === 0)) {
    const wave =
      Math.sin(animTime * (cheering ? 14.5 : 3.4) + sp.phase) * (cheering ? 0.44 : 0.16);
    ctx.save();
    ctx.translate(sp.x + sp.side * 6.5 * s, torsoTop + 4 * s);
    ctx.rotate(wave + sp.side * 0.24);

    ctx.strokeStyle = sp.shirt;
    ctx.lineWidth = 3.0 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -13 * s);
    ctx.stroke();

    if (sp.prop === 'flag') {
      ctx.strokeStyle = '#5E4D45';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -11 * s);
      ctx.lineTo(0, -24 * s);
      ctx.stroke();
      ctx.fillStyle = sp.propColor;
      ctx.beginPath();
      ctx.moveTo(0, -24 * s);
      ctx.lineTo(sp.side * 12 * s, -20 * s);
      ctx.lineTo(0, -16 * s);
      ctx.closePath();
      ctx.fill();
    } else if (sp.prop === 'towel') {
      ctx.fillStyle = sp.propColor;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 0.9;
      ctx.fillRect(-7 * s, -17 * s, 14 * s, 6 * s);
      ctx.strokeRect(-7 * s, -17 * s, 14 * s, 6 * s);
    } else if (sp.prop === 'glow') {
      ctx.fillStyle = sp.propColor;
      ctx.beginPath();
      ctx.roundRect(-2 * s, -22 * s, 4 * s, 11 * s, 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

// ============================================================================
// 1. REGIONAL ARENA (NHÀ THI ĐẤU KHU VỰC)
// ============================================================================

/**
 * Layer 0 (Offscreen Cached):
 * Bright crisp regional sky, soft cel clouds & lush green park trees behind the 2 skylights + 5 clerestory windows.
 */
export function paintRegionalArenaFarSky(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  padX: number,
  padTop: number
): void {
  const skyGrad = ctx.createLinearGradient(0, -padTop, 0, H);
  skyGrad.addColorStop(0, '#59ADE6');
  skyGrad.addColorStop(0.45, '#9BD6FA');
  skyGrad.addColorStop(0.84, '#DFF3FF');
  skyGrad.addColorStop(1, '#F2FAFF');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-padX, -padTop, W + padX * 2, H + padTop);

  // Soft cel cumulus clouds across upper skylight level and clerestory window level
  const drawCloud = (cx: number, cy: number, s: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    ctx.fillStyle = 'rgba(182, 220, 246, 0.55)';
    ctx.beginPath();
    ctx.roundRect(-48, 8, 98, 12, 6);
    ctx.fill();
    ctx.fillStyle = '#FFFDF9';
    ctx.beginPath();
    ctx.arc(-26, 4, 18, 0, Math.PI * 2);
    ctx.arc(-2, -6, 25, 0, Math.PI * 2);
    ctx.arc(24, 2, 20, 0, Math.PI * 2);
    ctx.arc(44, 8, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawCloud(250, 46, 0.9);
  drawCloud(1010, 44, 0.95);
  drawCloud(170, 148, 0.95);
  drawCloud(470, 134, 1.1);
  drawCloud(810, 140, 1.0);
  drawCloud(1120, 144, 0.95);

  // Subtle metropolitan horizon & green park trees outside the clerestory windows
  ctx.fillStyle = '#B8D4E6';
  for (let bx = -120; bx < W + 160; bx += 130) {
    const bh = 38 + ((bx * 7) % 32);
    ctx.fillRect(bx, 224 - bh, 82, bh + 20);
  }
  ctx.fillStyle = '#6BA858';
  for (let x = -80; x <= W + 80; x += 62) {
    const r = 34 + ((x * 11) % 16);
    ctx.beginPath();
    ctx.arc(x, 232, r, Math.PI, 0);
    ctx.fill();
  }
  ctx.fillStyle = '#8CC972';
  for (let x = -50; x <= W + 80; x += 58) {
    const r = 24 + ((x * 7) % 14);
    ctx.beginPath();
    ctx.arc(x, 228, r, Math.PI, 0);
    ctx.fill();
  }
}

/**
 * Layer 1 & 2 (Offscreen Cached):
 * Full 2.5D Regional Arena: bright curved steel roof + 2 skylights + 5 clerestory windows (7 clearRect),
 * diagonal club banners, 3 stepped orange bleacher banks + 4 stairs, lower wood bleachers,
 * blue barriers, scorer table, benches, cones, ball cart, and maple court.
 */
export function paintRegionalArenaInterior(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  floorY: number,
  horizonY: number,
  padX: number,
  padTop: number,
  padBottom: number
): void {
  const startX = getWindowStartX(W);
  const { windowCount, windowWidth, windowGap } = SUNLIT_GYM_LAYOUT;

  // 1. Bright steel concrete interior upper wall
  const upperWall = ctx.createLinearGradient(0, 0, 0, 340);
  upperWall.addColorStop(0, '#727D8C');
  upperWall.addColorStop(0.45, '#96A0AE');
  upperWall.addColorStop(1, '#7D8796');
  ctx.fillStyle = upperWall;
  ctx.fillRect(-padX, -padTop, W + padX * 2, 340 + padTop);

  // Subtle architectural concrete column pilasters between windows
  ctx.fillStyle = '#8D97A5';
  for (let i = 0; i <= windowCount; i++) {
    const px = startX - 18 + i * (windowWidth + windowGap);
    ctx.fillRect(px, 98, 18, 220);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(px, 98, 18, 220);
  }

  // 2. Curved steel roof ceiling vault + 2 skylights (clearRect #1 & #2)
  const roofGrad = ctx.createLinearGradient(0, -padTop, 0, 108);
  roofGrad.addColorStop(0, '#3D4858');
  roofGrad.addColorStop(0.65, '#556275');
  roofGrad.addColorStop(1, '#68768A');
  ctx.fillStyle = roofGrad;
  ctx.fillRect(-padX, -padTop, W + padX * 2, 108 + padTop);

  // Two symmetric roof skylights revealing bright daylight clouds
  const skylights: ReadonlyArray<[number, number, number, number]> = [
    [194, 16, 178, 56],
    [908, 16, 178, 56],
  ];
  for (let i = 0; i < skylights.length; i++) {
    const [sx, sy, sw, sh] = skylights[i];
    ctx.fillStyle = '#4A5668';
    ctx.fillRect(sx - 6, sy - 6, sw + 12, sh + 12);
    ctx.clearRect(sx, sy, sw, sh);
    ctx.strokeStyle = '#384354';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(sx, sy, sw, sh);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(sx + sw * 0.33, sy);
    ctx.lineTo(sx + sw * 0.33, sy + sh);
    ctx.moveTo(sx + sw * 0.67, sy);
    ctx.lineTo(sx + sw * 0.67, sy + sh);
    ctx.moveTo(sx, sy + sh * 0.5);
    ctx.lineTo(sx + sw, sy + sh * 0.5);
    ctx.stroke();
  }

  // Steel curved roof trusses & lattice struts
  ctx.strokeStyle = '#3A4556';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  for (let x = -280; x <= W + 280; x += 140) {
    ctx.moveTo(x, 10);
    ctx.lineTo(x + 70, 92);
    ctx.lineTo(x + 140, 10);
  }
  ctx.stroke();
  ctx.fillStyle = '#475366';
  ctx.fillRect(-padX, 88, W + padX * 2, 14);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  ctx.strokeRect(-padX, 88, W + padX * 2, 14);

  // 4 hanging arena lamps + truss light bars
  const lampXs = [175, 485, 795, 1105];
  for (const lx of lampXs) {
    ctx.fillStyle = '#313B4A';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(lx, 76, 13, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFCE6';
    ctx.beginPath();
    ctx.ellipse(lx, 77, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. 5 Clerestory Windows (clearRect #3 - #7)
  const winTop = 114;
  const winH = 98;
  for (let i = 0; i < windowCount; i++) {
    const wx = startX + i * (windowWidth + windowGap);
    ctx.fillStyle = '#535F70';
    ctx.fillRect(wx - 5, winTop - 5, windowWidth + 10, winH + 10);
    ctx.clearRect(wx, winTop, windowWidth, winH);

    // Subtle glass sheen
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.beginPath();
    ctx.moveTo(wx + 14, winTop);
    ctx.lineTo(wx + 42, winTop);
    ctx.lineTo(wx + 10, winTop + winH);
    ctx.lineTo(wx, winTop + winH);
    ctx.closePath();
    ctx.fill();

    // Window frame & panes
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(wx, winTop, windowWidth, winH);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let c = 1; c < 4; c++) {
      const mx = wx + (windowWidth * c) / 4;
      ctx.moveTo(mx, winTop);
      ctx.lineTo(mx, winTop + winH);
    }
    ctx.moveTo(wx, winTop + winH * 0.48);
    ctx.lineTo(wx + windowWidth, winTop + winH * 0.48);
    ctx.stroke();
  }

  // Diagonal hanging club banners flanking upper court
  drawHangingBanner(ctx, 326, 76, 50, 74, 0.16, '#D9493E', '#FFD447', true);
  drawHangingBanner(ctx, 904, 84, 50, 74, -0.16, '#3D68BD', '#DCEBFF', false);

  // 4. Stepped upper bleacher deck (3 orange-seat banks + 4 concrete staircases + side alcoves)
  // Upper deck back wall & side wing alcoves with [EXIT] doors
  ctx.fillStyle = '#737E8C';
  ctx.fillRect(-padX, 224, W + padX * 2, 92);

  // Side alcove doors + green EXIT signs
  for (const dx of [76, W - 122]) {
    ctx.fillStyle = '#4B5768';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.6;
    ctx.fillRect(dx, 252, 46, 54);
    ctx.strokeRect(dx, 252, 46, 54);
    paintExitSign(ctx, dx + 23, 240);
  }

  // 3 stepped orange bleacher banks
  const banks: ReadonlyArray<[number, number]> = [
    [194, 290],
    [504, 272],
    [796, 290],
  ];
  for (const [bx, bw] of banks) {
    for (let row = 0; row < 4; row++) {
      const ry = 232 + row * 18;
      ctx.fillStyle = row % 2 === 0 ? '#8E98A6' : '#7C8796';
      ctx.fillRect(bx, ry, bw, 18);
      // Orange plastic stadium seats
      ctx.fillStyle = row % 2 === 0 ? '#DE8E48' : '#C87836';
      for (let sx = bx + 8; sx < bx + bw - 18; sx += 22) {
        ctx.fillRect(sx, ry + 3, 16, 12);
        ctx.strokeStyle = 'rgba(58, 42, 42, 0.45)';
        ctx.lineWidth = 0.9;
        ctx.strokeRect(sx, ry + 3, 16, 12);
      }
    }
  }

  // 4 concrete bleacher stairways
  for (const sx of [166, 484, 776, 1086]) {
    ctx.fillStyle = '#9EA8B5';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.3;
    ctx.fillRect(sx, 232, 22, 74);
    ctx.strokeRect(sx, 232, 22, 74);
    ctx.strokeStyle = '#5B6573';
    for (let sy = 240; sy < 304; sy += 9) {
      ctx.beginPath();
      ctx.moveTo(sx + 2, sy);
      ctx.lineTo(sx + 20, sy);
      ctx.stroke();
    }
  }

  // Concrete balcony fascia beam separating upper stands from court floor wall
  ctx.fillStyle = '#AEB7C4';
  ctx.fillRect(-padX, 306, W + padX * 2, 34);
  ctx.fillStyle = '#8F99A8';
  ctx.fillRect(-padX, 330, W + padX * 2, 10);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-padX, 306);
  ctx.lineTo(W + padX, 306);
  ctx.moveTo(-padX, 340);
  ctx.lineTo(W + padX, 340);
  ctx.stroke();

  // 5. Lower slate-blue-gray wall, fire cabinet, steel exit doors & 3-tier pull-out wood bleachers
  const lowerWall = ctx.createLinearGradient(0, 340, 0, horizonY);
  lowerWall.addColorStop(0, '#445266');
  lowerWall.addColorStop(0.55, '#53647B');
  lowerWall.addColorStop(1, '#3D4B5E');
  ctx.fillStyle = lowerWall;
  ctx.fillRect(-padX, 340, W + padX * 2, horizonY - 340);

  // Far left red fire-hydrant cabinet
  ctx.fillStyle = '#9EA7B3';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.4;
  ctx.fillRect(58, 396, 30, 44);
  ctx.strokeRect(58, 396, 30, 44);
  ctx.fillStyle = '#D9493E';
  ctx.fillRect(64, 404, 18, 12);

  // 2 dark steel double exit doors on lower wings
  for (const dx of [146, W - 266]) {
    ctx.fillStyle = '#6A7585';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.6;
    ctx.fillRect(dx, 384, 120, 88);
    ctx.strokeRect(dx, 384, 120, 88);
    ctx.strokeStyle = '#3B4554';
    ctx.beginPath();
    ctx.moveTo(dx + 60, 384);
    ctx.lineTo(dx + 60, 472);
    ctx.stroke();
    paintExitSign(ctx, dx + 60, 372);
  }

  // Center 3-tier warm wood pull-out bleachers behind scorer table (x = 342..938)
  const woodX = 342;
  const woodW = 596;
  for (let tier = 0; tier < 5; tier++) {
    const ty = 352 + tier * 21;
    ctx.fillStyle = tier % 2 === 0 ? '#D49A56' : '#BE8342';
    ctx.fillRect(woodX, ty, woodW, 20);
    ctx.strokeStyle = '#7D5122';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(woodX, ty, woodW, 20);
  }
  // Dark gray stairs cutting through pull-out bleachers
  for (const sx of [332, 530, 728, 926]) {
    ctx.fillStyle = '#475364';
    ctx.fillRect(sx, 352, 22, 108);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(sx, 352, 22, 108);
  }

  // Blue sideline perimeter padded barriers (#4A76B8)
  const drawBarrier = (bx: number, bw: number) => {
    ctx.fillStyle = '#4973B8';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(bx, horizonY - 38, bw, 36, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#6893D6';
    ctx.fillRect(bx + 4, horizonY - 35, bw - 8, 5);
  };
  drawBarrier(252, 240);
  drawBarrier(788, 240);

  // Angled blue barriers along far left and right edges
  ctx.fillStyle = '#4169AC';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, horizonY - 22);
  ctx.lineTo(106, horizonY - 36);
  ctx.lineTo(106, horizonY);
  ctx.lineTo(0, horizonY + 26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(W, horizonY - 22);
  ctx.lineTo(W - 106, horizonY - 36);
  ctx.lineTo(W - 106, horizonY);
  ctx.lineTo(W, horizonY + 26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Official white-skirted center scorer/judge table
  ctx.fillStyle = '#EAECEF';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.fillRect(548, horizonY - 40, 184, 40);
  ctx.strokeRect(548, horizonY - 40, 184, 40);
  ctx.fillStyle = '#C6CED8';
  ctx.fillRect(548, horizonY - 40, 184, 7);
  ctx.fillStyle = '#2B3545';
  ctx.fillRect(618, horizonY - 52, 44, 12);
  ctx.fillStyle = '#F26B5B';
  ctx.fillRect(625, horizonY - 48, 8, 5);
  ctx.fillStyle = '#6EC8FF';
  ctx.fillRect(646, horizonY - 48, 8, 5);

  // Team benches, cones & ball cart
  paintTrafficCone(ctx, 304, horizonY, 0.96);
  paintTrafficCone(ctx, 818, horizonY, 0.96);
  paintGymBench(ctx, 326, horizonY, 152, '#E87363', '#C95445', true);
  paintGymBench(ctx, 846, horizonY, 152, '#537BD1', '#3B5EA8', true);
  paintVolleyballCart(ctx, 500, horizonY - 34);

  // 6. Maple Hardwood Court Floor + perspective lines + 4 spotlight ovals
  const totalSpan = H - horizonY + padBottom;
  const vpX = W * 0.5;
  const vpY = 232;

  const floorGrad = ctx.createLinearGradient(0, horizonY, 0, H + padBottom);
  floorGrad.addColorStop(0, '#B97B3E');
  floorGrad.addColorStop(0.24, '#D69850');
  floorGrad.addColorStop(0.56, '#E2A75E');
  floorGrad.addColorStop(0.86, '#C88640');
  floorGrad.addColorStop(1, '#AD6E30');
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
      ctx.fillStyle = 'rgba(255, 232, 180, 0.08)';
      ctx.fillRect(-padX, y0, W + padX * 2, y1 - y0);
    }
    ctx.strokeStyle = 'rgba(128, 72, 26, 0.25)';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(-padX, y0);
    ctx.lineTo(W + padX, y0);
    ctx.stroke();

    const step = 78 + r * 6;
    const offset = -padX + ((r * 47) % step);
    const scale0 = (y0 - vpY) / (horizonY - vpY);
    const scale1 = (y1 - vpY) / (horizonY - vpY);
    ctx.beginPath();
    for (let sx = offset; sx < W + padX; sx += step) {
      ctx.moveTo(vpX + (sx - vpX) * scale0, y0);
      ctx.lineTo(vpX + (sx - vpX) * scale1, y1);
    }
    ctx.stroke();
  }

  // 4 stadium floor spotlight pools
  for (const sx of [356, 546, 734, 924]) {
    ctx.save();
    ctx.translate(sx, 558);
    ctx.scale(1, 0.27);
    const sheen = ctx.createRadialGradient(0, 0, 12, 0, 0, 134);
    sheen.addColorStop(0, 'rgba(255, 250, 224, 0.50)');
    sheen.addColorStop(0.45, 'rgba(255, 240, 192, 0.22)');
    sheen.addColorStop(1, 'rgba(255, 236, 175, 0)');
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.arc(0, 0, 134, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  paintPerspectiveCourtLines(ctx, floorY, 'rgba(255, 236, 188, 0.08)');
}

/**
 * Layer 2b (Offscreen Cached): Crisp overhead stadium spotlight cones + clerestory daylight rays.
 */
export function paintRegionalArenaBeams(
  ctx: CanvasRenderingContext2D,
  W: number,
  floorY: number
): void {
  const beamEndY = floorY + 52;
  for (const lx of [175, 485, 795, 1105]) {
    const spread = (lx - W * 0.5) * 0.12;
    const cone = ctx.createLinearGradient(lx, 80, lx + spread, beamEndY);
    cone.addColorStop(0, 'rgba(255, 252, 232, 0.24)');
    cone.addColorStop(0.45, 'rgba(232, 244, 255, 0.11)');
    cone.addColorStop(1, 'rgba(220, 240, 255, 0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(lx - 18, 80);
    ctx.lineTo(lx + 18, 80);
    ctx.lineTo(lx + spread + 132, beamEndY);
    ctx.lineTo(lx + spread - 132, beamEndY);
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * Live Layer 2 (60Hz, Zero-GC):
 * Balcony spectators cheering on regional stands, metallic railing, Red/Blue 'T' fascia banners,
 * and live LED Scoreboard showing zero-padded scores, set score ('1:0'), and serving dots.
 */
export function drawRegionalArenaLiveLayer(
  ctx: CanvasRenderingContext2D,
  W: number,
  animTime: number,
  cheerTimer: number,
  board: Readonly<MatchBoardState> = DEFAULT_MATCH_BOARD_STATE
): void {
  ctx.save();

  // 1. Spectators across upper bleacher banks & side alcoves
  if (!isLegacyBakedCrowdSuppressed()) {
    for (let i = 0; i < REGIONAL_SPECTATORS.length; i++) {
      drawArenaSpectatorUnit(ctx, REGIONAL_SPECTATORS[i], animTime, cheerTimer, false);
    }
  }

  // 2. Front metallic balcony railing (y = 282..306)
  const railTop = 280;
  const railBot = 306;
  ctx.strokeStyle = '#687484';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  for (let rx = -240; rx <= W + 240; rx += 12) {
    ctx.moveTo(rx, railTop + 3);
    ctx.lineTo(rx, railBot);
  }
  ctx.stroke();

  ctx.fillStyle = '#9BA5B4';
  ctx.fillRect(-240, railTop, W + 480, 4.5);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.3;
  ctx.strokeRect(-240, railTop, W + 480, 4.5);

  // 3. Center LED Scoreboard + Red/Blue 'T' Banners on balcony fascia
  const cx = W * 0.5;
  const fasciaY = 308;
  const boardW = 148;
  const boardH = 31;

  // Flanking Red / Blue 'T' Banners
  const drawTBanner = (bx: number, main: string, shade: string) => {
    ctx.fillStyle = main;
    ctx.fillRect(bx, fasciaY, 34, boardH);
    ctx.fillStyle = shade;
    ctx.fillRect(bx + 21, fasciaY, 13, boardH);
    ctx.fillStyle = '#FFFDF7';
    ctx.fillRect(bx + 4, fasciaY + 4, 26, 4.5);
    ctx.fillRect(bx + 14.5, fasciaY + 4, 5, boardH - 8);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(bx, fasciaY, 34, boardH);
  };
  drawTBanner(cx - boardW * 0.5 - 42, '#D9493E', '#B3352B');
  drawTBanner(cx + boardW * 0.5 + 8, '#3D68BD', '#2B4E96');

  // Center LED Scoreboard housing
  const bx = cx - boardW * 0.5;
  ctx.fillStyle = '#252D3B';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(bx, fasciaY, boardW, boardH, 4);
  ctx.fill();
  ctx.stroke();

  // Left & right red/blue LED score tiles
  ctx.fillStyle = '#C93A2E';
  ctx.fillRect(bx + 5, fasciaY + 4, 40, boardH - 8);
  ctx.fillStyle = '#2A5DB3';
  ctx.fillRect(bx + boardW - 45, fasciaY + 4, 40, boardH - 8);
  ctx.fillStyle = '#141A24';
  ctx.fillRect(bx + 49, fasciaY + 4, 50, boardH - 8);

  // Serving team glowing indicator dot
  ctx.fillStyle = '#FFE066';
  ctx.beginPath();
  if (board.servingTeam === 'left') {
    ctx.arc(bx + 10, fasciaY + 9, 2.2, 0, Math.PI * 2);
  } else {
    ctx.arc(bx + boardW - 10, fasciaY + 9, 2.2, 0, Math.PI * 2);
  }
  ctx.fill();

  // Zero-padded LED score digits & center set score 'leftSets:rightSets'
  const leftStr = String(Math.max(0, Math.min(99, board.leftScore))).padStart(2, '0');
  const rightStr = String(Math.max(0, Math.min(99, board.rightScore))).padStart(2, '0');
  const setStr = `${Math.max(0, board.leftSets)}:${Math.max(0, board.rightSets)}`;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 16px "Courier New", monospace';
  ctx.fillStyle = '#FFFDF5';
  ctx.fillText(leftStr, bx + 25, fasciaY + boardH * 0.54);
  ctx.fillText(rightStr, bx + boardW - 25, fasciaY + boardH * 0.54);

  ctx.font = 'bold 13px "Courier New", monospace';
  ctx.fillStyle = '#FFD447';
  ctx.fillText(setStr, cx, fasciaY + boardH * 0.54);

  ctx.restore();
}

// ============================================================================
// 2. CHAMPIONSHIP HALL (CHUNG KẾT QUỐC GIA)
// ============================================================================

/**
 * Layer 0 (Offscreen Cached):
 * Deep navy National Finals Coliseum dome & subtle overhead stadium arch glow.
 */
export function paintChampionshipFarSky(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  padX: number,
  padTop: number
): void {
  const skyGrad = ctx.createLinearGradient(0, -padTop, 0, H);
  skyGrad.addColorStop(0, '#0B1224');
  skyGrad.addColorStop(0.5, '#152345');
  skyGrad.addColorStop(1, '#1E315E');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-padX, -padTop, W + padX * 2, H + padTop);

  const domeGlow = ctx.createRadialGradient(W * 0.5, 160, 20, W * 0.5, 160, 460);
  domeGlow.addColorStop(0, 'rgba(110, 162, 255, 0.16)');
  domeGlow.addColorStop(1, 'rgba(15, 24, 48, 0)');
  ctx.fillStyle = domeGlow;
  ctx.fillRect(-padX, -padTop, W + padX * 2, H + padTop);
}

/**
 * Layer 1 & 2 (Offscreen Cached):
 * Coliseum navy steel gantry + 10 overhead spotlights + 2 PA speaker clusters,
 * 2 gold trophy championship banners, 2 perforated LED dot-matrix wall panels,
 * 2-tier upper & lower navy bleachers, corner security guards, continuous LED sponsor ribbon boards,
 * white VIP scorer table, benches/ball cart, and two-tone navy+terracotta Taraflex court.
 */
export function paintChampionshipInterior(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  floorY: number,
  horizonY: number,
  padX: number,
  padTop: number,
  padBottom: number
): void {
  // 1. Deep navy coliseum wall backdrop
  const wallGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  wallGrad.addColorStop(0, '#101A33');
  wallGrad.addColorStop(0.52, '#1A284C');
  wallGrad.addColorStop(1, '#141F3D');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(-padX, -padTop, W + padX * 2, horizonY + padTop);

  // 2. Giant perforated LED dot-matrix wall panels flanking center Jumbotron
  const drawDotMatrixPanel = (px: number, py: number, pw: number, ph: number) => {
    ctx.fillStyle = '#182A52';
    ctx.strokeStyle = '#334B7E';
    ctx.lineWidth = 2;
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeRect(px, py, pw, ph);

    // Subtle grid seams
    ctx.strokeStyle = 'rgba(120, 170, 255, 0.18)';
    ctx.lineWidth = 1;
    for (let x = px + pw / 4; x < px + pw; x += pw / 4) {
      ctx.beginPath();
      ctx.moveTo(x, py);
      ctx.lineTo(x, py + ph);
      ctx.stroke();
    }
    for (let y = py + ph / 3; y < py + ph; y += ph / 3) {
      ctx.beginPath();
      ctx.moveTo(px, y);
      ctx.lineTo(px + pw, y);
      ctx.stroke();
    }

    // Warm gold & cyan bokeh dot-matrix lights
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 8; c++) {
        const dx = px + 18 + c * ((pw - 36) / 7);
        const dy = py + 15 + r * ((ph - 30) / 4);
        const idx = r * 8 + c;
        ctx.fillStyle =
          idx % 5 === 0 ? '#FFD447' : idx % 3 === 0 ? '#FF8F6B' : '#6ED4FF';
        ctx.globalAlpha = 0.45 + (idx % 4) * 0.14;
        ctx.beginPath();
        ctx.arc(dx, dy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  };
  drawDotMatrixPanel(180, 126, 286, 114);
  drawDotMatrixPanel(W - 466, 126, 286, 114);

  // 3. Structural coliseum roof steel gantry, 10 spotlights & 2 PA speaker clusters
  ctx.fillStyle = '#0B1224';
  ctx.fillRect(-padX, -padTop, W + padX * 2, 92 + padTop);
  ctx.strokeStyle = '#394D78';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = -240; x <= W + 240; x += 120) {
    ctx.moveTo(x, 8);
    ctx.lineTo(x + 60, 88);
    ctx.lineTo(x + 120, 8);
  }
  ctx.stroke();

  // Horizontal steel lighting truss bar
  ctx.fillStyle = '#253559';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.fillRect(-padX, 82, W + padX * 2, 12);
  ctx.strokeRect(-padX, 82, W + padX * 2, 12);

  // 10 overhead spotlights across the main gantry
  for (let i = 0; i < 10; i++) {
    const sx = 120 + i * 115;
    ctx.fillStyle = '#1D2945';
    ctx.beginPath();
    ctx.roundRect(sx - 10, 94, 20, 10, 3);
    ctx.fill();
    ctx.fillStyle = i % 3 === 1 ? '#FFF4B8' : '#EBF7FF';
    ctx.beginPath();
    ctx.ellipse(sx, 105, 8, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2 angled PA speaker clusters hanging from gantry
  for (const [sx, dir] of [
    [310, 1],
    [W - 310, -1],
  ] as const) {
    ctx.save();
    ctx.translate(sx, 88);
    ctx.rotate(dir * 0.22);
    ctx.fillStyle = '#172033';
    ctx.strokeStyle = '#3F5582';
    ctx.lineWidth = 1.6;
    ctx.fillRect(-16, 0, 32, 40);
    ctx.strokeRect(-16, 0, 32, 40);
    ctx.strokeStyle = '#556B96';
    ctx.beginPath();
    ctx.moveTo(-12, 13);
    ctx.lineTo(12, 13);
    ctx.moveTo(-12, 26);
    ctx.lineTo(12, 26);
    ctx.stroke();
    ctx.restore();
  }

  // 2 gold-trimmed Championship Trophy vertical banners flanking Jumbotron
  const drawChampBanner = (bx: number) => {
    ctx.save();
    ctx.fillStyle = '#192F66';
    ctx.strokeStyle = '#D9B44A';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(bx, 94);
    ctx.lineTo(bx + 54, 94);
    ctx.lineTo(bx + 54, 174);
    ctx.lineTo(bx + 27, 160);
    ctx.lineTo(bx, 174);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gold championship trophy cup emblem
    const tx = bx + 27;
    const ty = 120;
    ctx.fillStyle = '#FFD447';
    ctx.beginPath();
    ctx.arc(tx, ty, 10, 0, Math.PI);
    ctx.lineTo(tx - 10, ty);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(tx - 2.5, ty + 9, 5, 6);
    ctx.fillRect(tx - 7, ty + 14, 14, 3);
    ctx.restore();
  };
  drawChampBanner(388);
  drawChampBanner(W - 442);

  // Two national/league flags flanking the Jumbotron
  ctx.fillStyle = '#F7F9FC';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.4;
  ctx.fillRect(496, 130, 48, 30);
  ctx.strokeRect(496, 130, 48, 30);
  ctx.fillStyle = '#D93829';
  ctx.beginPath();
  ctx.arc(520, 145, 7.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1E3C7A';
  ctx.fillRect(W - 544, 130, 48, 30);
  ctx.strokeRect(W - 544, 130, 48, 30);
  ctx.fillStyle = '#FFD447';
  ctx.beginPath();
  ctx.arc(W - 520, 145, 7.5, 0, Math.PI * 2);
  ctx.fill();

  // 4. Upper bleacher deck + left/right alcove exits + fascia beam
  ctx.fillStyle = '#1F2F52';
  ctx.fillRect(-padX, 252, W + padX * 2, 74);

  for (const dx of [64, W - 110]) {
    ctx.fillStyle = '#2C3D63';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.5;
    ctx.fillRect(dx, 268, 46, 54);
    ctx.strokeRect(dx, 268, 46, 54);
    paintExitSign(ctx, dx + 23, 256);
  }

  // Fascia separating upper & lower bowls
  ctx.fillStyle = '#2F416B';
  ctx.fillRect(-padX, 322, W + padX * 2, 28);
  ctx.strokeStyle = '#536A9E';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(-padX, 322, W + padX * 2, 28);

  // 5. Lower coliseum stands + exit doors + corner hi-vis security guards
  ctx.fillStyle = '#182442';
  ctx.fillRect(-padX, 350, W + padX * 2, horizonY - 350);

  // Dark stadium seats across lower 3 banks
  for (const [bx, bw] of [
    [198, 266],
    [486, 308],
    [816, 266],
  ] as const) {
    for (let row = 0; row < 4; row++) {
      const ry = 362 + row * 19;
      ctx.fillStyle = row % 2 === 0 ? '#273A64' : '#1E2D50';
      ctx.fillRect(bx, ry, bw, 18);
    }
  }

  for (const dx of [72, W - 152]) {
    ctx.fillStyle = '#33466E';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.5;
    ctx.fillRect(dx, 382, 80, 62);
    ctx.strokeRect(dx, 382, 80, 62);
  }

  // Corner security guards in hi-vis green vests
  const drawGuard = (gx: number) => {
    ctx.fillStyle = '#1D2538';
    ctx.fillRect(gx - 5, 424, 10, 18);
    ctx.fillStyle = '#A6E22E';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.2;
    ctx.fillRect(gx - 6, 408, 12, 16);
    ctx.strokeRect(gx - 6, 408, 12, 16);
    ctx.fillStyle = '#F2CBAF';
    ctx.beginPath();
    ctx.arc(gx, 402, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1C263B';
    ctx.beginPath();
    ctx.arc(gx, 400, 5.2, Math.PI, 0);
    ctx.fill();
  };
  if (!isLegacyBakedCrowdSuppressed()) {
    drawGuard(164);
    drawGuard(W - 164);
  }

  // 6. Continuous colorful LED sponsor ribbon boards along back & side court edges
  const ribbonColors = ['#D94B38', '#2E6BC6', '#E5A93B', '#288A7A', '#D94B38', '#2E6BC6'];
  const segW = 160;
  for (let i = 0; i < 6; i++) {
    const rx = 160 + i * segW;
    ctx.fillStyle = ribbonColors[i % ribbonColors.length];
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.4;
    ctx.fillRect(rx, horizonY - 36, segW, 34);
    ctx.strokeRect(rx, horizonY - 36, segW, 34);

    // Clean graphic badge stripe inside each LED board
    ctx.fillStyle = '#FFFDF8';
    ctx.beginPath();
    ctx.arc(rx + 24, horizonY - 19, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillRect(rx + 40, horizonY - 25, segW - 56, 5);
    ctx.fillRect(rx + 40, horizonY - 16, segW - 76, 4);
  }

  // Angled LED side ribbon boards on far left & right edges
  for (const isLeft of [true, false]) {
    ctx.fillStyle = isLeft ? '#2E6BC6' : '#D94B38';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    if (isLeft) {
      ctx.moveTo(0, horizonY - 16);
      ctx.lineTo(132, horizonY - 36);
      ctx.lineTo(132, horizonY);
      ctx.lineTo(0, horizonY + 34);
    } else {
      ctx.moveTo(W, horizonY - 16);
      ctx.lineTo(W - 132, horizonY - 36);
      ctx.lineTo(W - 132, horizonY);
      ctx.lineTo(W, horizonY + 34);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // White VIP official scorer table + benches + ball cart
  ctx.fillStyle = '#F2F4F8';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.fillRect(540, horizonY - 40, 200, 40);
  ctx.strokeRect(540, horizonY - 40, 200, 40);
  ctx.fillStyle = '#D5DCE6';
  ctx.fillRect(540, horizonY - 40, 200, 7);

  paintGymBench(ctx, 324, horizonY, 154, '#E87363', '#C95445', true);
  paintGymBench(ctx, 846, horizonY, 154, '#537BD1', '#3B5EA8', true);
  paintVolleyballCart(ctx, 494, horizonY - 34);

  // 7. Two-Tone Taraflex Court Floor: Royal Navy Outer Apron + Terracotta Orange Inner Court
  const totalSpan = H - horizonY + padBottom;
  const navyApron = ctx.createLinearGradient(0, horizonY, 0, H + padBottom);
  navyApron.addColorStop(0, '#1B3B78');
  navyApron.addColorStop(0.4, '#244E99');
  navyApron.addColorStop(0.8, '#1A3973');
  navyApron.addColorStop(1, '#122752');
  ctx.fillStyle = navyApron;
  ctx.fillRect(-padX, horizonY, W + padX * 2, totalSpan);

  // Subtle floor sheen reflection below LED ribbon boards
  const apronReflect = ctx.createLinearGradient(0, horizonY, 0, horizonY + 54);
  apronReflect.addColorStop(0, 'rgba(130, 195, 255, 0.24)');
  apronReflect.addColorStop(1, 'rgba(30, 70, 150, 0)');
  ctx.fillStyle = apronReflect;
  ctx.fillRect(-padX, horizonY, W + padX * 2, 54);

  // Exact perspective Terracotta Orange playing surface + crisp white Taraflex boundary lines
  const terraGrad = ctx.createLinearGradient(0, SUNLIT_GYM_LAYOUT.backLineY, 0, SUNLIT_GYM_LAYOUT.frontLineY);
  terraGrad.addColorStop(0, '#D46B37');
  terraGrad.addColorStop(0.45, '#E37A45');
  terraGrad.addColorStop(1, '#C95F2C');
  paintPerspectiveCourtLines(ctx, floorY, terraGrad as unknown as string);

  // 4 stadium spotlight oval pools over the terracotta court
  for (const sx of [356, 546, 734, 924]) {
    ctx.save();
    ctx.translate(sx, 558);
    ctx.scale(1, 0.27);
    const sheen = ctx.createRadialGradient(0, 0, 14, 0, 0, 136);
    sheen.addColorStop(0, 'rgba(255, 245, 214, 0.42)');
    sheen.addColorStop(0.5, 'rgba(255, 218, 150, 0.16)');
    sheen.addColorStop(1, 'rgba(255, 190, 120, 0)');
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.arc(0, 0, 136, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Layer 2b (Offscreen Cached): Golden & cool-white crisscrossing coliseum spotlight cones.
 */
export function paintChampionshipBeams(
  ctx: CanvasRenderingContext2D,
  W: number,
  floorY: number
): void {
  const beamEndY = floorY + 56;
  const spots = [
    { topX: 210, botX: 430, rgb: '255, 232, 165' },
    { topX: 470, botX: 640, rgb: '220, 240, 255' },
    { topX: W - 470, botX: 640, rgb: '220, 240, 255' },
    { topX: W - 210, botX: W - 430, rgb: '255, 232, 165' },
  ];
  for (let i = 0; i < spots.length; i++) {
    const s = spots[i];
    const grad = ctx.createLinearGradient(s.topX, 96, s.botX, beamEndY);
    grad.addColorStop(0, `rgba(${s.rgb}, 0.26)`);
    grad.addColorStop(0.55, `rgba(${s.rgb}, 0.11)`);
    grad.addColorStop(1, `rgba(${s.rgb}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(s.topX - 20, 96);
    ctx.lineTo(s.topX + 20, 96);
    ctx.lineTo(s.botX + 124, beamEndY);
    ctx.lineTo(s.botX - 124, beamEndY);
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * Live Layer 2 (60Hz, Zero-GC):
 * 2-tier cheering spectators with glow-sticks, broadcast cameras, lower fascia Red/Blue 'T' banners,
 * camera strobe flashes on big plays, and central suspended Jumbotron with live clock, scores & sets.
 */
export function drawChampionshipLiveLayer(
  ctx: CanvasRenderingContext2D,
  W: number,
  animTime: number,
  cheerTimer: number,
  board: Readonly<MatchBoardState> = DEFAULT_MATCH_BOARD_STATE
): void {
  ctx.save();
  const cx = W * 0.5;

  // 1. Cheering 2-tier crowd
  if (!isLegacyBakedCrowdSuppressed()) {
    for (let i = 0; i < CHAMPIONSHIP_SPECTATORS.length; i++) {
      drawArenaSpectatorUnit(ctx, CHAMPIONSHIP_SPECTATORS[i], animTime, cheerTimer, true);
    }
  }

  // 2. Broadcast camera tripods flanking upper center balcony
  for (const camX of [576, 704]) {
    ctx.strokeStyle = '#6E7D96';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(camX, 294);
    ctx.lineTo(camX - 7, 314);
    ctx.moveTo(camX, 294);
    ctx.lineTo(camX + 7, 314);
    ctx.stroke();
    ctx.fillStyle = '#182030';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.3;
    ctx.fillRect(camX - 9, 282, 18, 12);
    ctx.strokeRect(camX - 9, 282, 18, 12);
  }

  // 3. Balcony safety railing across upper tier
  ctx.strokeStyle = '#7387AD';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  for (let rx = -240; rx <= W + 240; rx += 12) {
    ctx.moveTo(rx, 298);
    ctx.lineTo(rx, 322);
  }
  ctx.stroke();
  ctx.fillStyle = '#B8C4DB';
  ctx.fillRect(-240, 296, W + 480, 4);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(-240, 296, W + 480, 4);

  // 4. Lower fascia Red/Blue 'T' banners + mini LED strip
  const fy = 322;
  const fh = 28;
  const drawTBanner = (bx: number, main: string, shade: string) => {
    ctx.fillStyle = main;
    ctx.fillRect(bx, fy, 34, fh);
    ctx.fillStyle = shade;
    ctx.fillRect(bx + 21, fy, 13, fh);
    ctx.fillStyle = '#FFFDF7';
    ctx.fillRect(bx + 4, fy + 4, 26, 4.5);
    ctx.fillRect(bx + 14.5, fy + 4, 5, fh - 8);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.3;
    ctx.strokeRect(bx, fy, 34, fh);
  };
  drawTBanner(cx - 102, '#D9493E', '#B3352B');
  drawTBanner(cx + 68, '#3D68BD', '#2B4E96');

  ctx.fillStyle = '#12192B';
  ctx.strokeStyle = '#D9B44A';
  ctx.lineWidth = 1.4;
  ctx.fillRect(cx - 60, fy + 2, 120, fh - 4);
  ctx.strokeRect(cx - 60, fy + 2, 120, fh - 4);
  ctx.fillStyle = '#E0483B';
  ctx.fillRect(cx - 52, fy + 7, 16, 14);
  ctx.fillStyle = '#2E64BF';
  ctx.fillRect(cx + 36, fy + 7, 16, 14);
  ctx.fillStyle = '#FFD447';
  ctx.fillRect(cx - 18, fy + 9, 12, 10);
  ctx.fillRect(cx + 6, fy + 9, 12, 10);

  // 5. Suspended Central Jumbotron (MM:SS clock, HOME/AWAY scores, serving dots, SETS x - y)
  const jw = 186;
  const jh = 84;
  const jx = cx - jw * 0.5;
  const jy = 112;

  // Suspension steel struts from truss
  ctx.strokeStyle = '#2B3B5E';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(cx - 60, 94);
  ctx.lineTo(cx - 60, jy);
  ctx.moveTo(cx + 60, 94);
  ctx.lineTo(cx + 60, jy);
  ctx.stroke();

  // Outer Jumbotron housing
  ctx.fillStyle = '#101729';
  ctx.strokeStyle = '#D9B44A';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(jx, jy, jw, jh, 6);
  ctx.fill();
  ctx.stroke();

  // Top HOME / AWAY header strips
  ctx.fillStyle = '#C93A2E';
  ctx.fillRect(jx + 6, jy + 6, 56, 14);
  ctx.fillStyle = '#2A5DB3';
  ctx.fillRect(jx + jw - 62, jy + 6, 56, 14);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 9px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#FFFDF8';
  ctx.fillText('HOME', jx + 34, jy + 13);
  ctx.fillText('AWAY', jx + jw - 34, jy + 13);

  // Serving team indicator dots
  ctx.fillStyle = '#FFD447';
  ctx.beginPath();
  if (board.servingTeam === 'left') {
    ctx.arc(jx + 12, jy + 13, 2.3, 0, Math.PI * 2);
  } else {
    ctx.arc(jx + jw - 12, jy + 13, 2.3, 0, Math.PI * 2);
  }
  ctx.fill();

  // Elapsed clock MM:SS in amber LED
  const totalSec = Math.max(0, Math.floor(board.elapsedSec));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const clockStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  ctx.fillStyle = '#18223D';
  ctx.fillRect(cx - 28, jy + 6, 56, 16);
  ctx.font = 'bold 12px "Courier New", monospace';
  ctx.fillStyle = '#FFD447';
  ctx.fillText(clockStr, cx, jy + 14.5);

  // Main scores
  const leftStr = String(Math.max(0, Math.min(99, board.leftScore))).padStart(2, '0');
  const rightStr = String(Math.max(0, Math.min(99, board.rightScore))).padStart(2, '0');
  ctx.font = 'bold 24px "Courier New", monospace';
  ctx.fillStyle = '#FFFDF5';
  ctx.fillText(leftStr, jx + 36, jy + 44);
  ctx.fillText(rightStr, jx + jw - 36, jy + 44);

  ctx.font = 'bold 16px "Courier New", monospace';
  ctx.fillStyle = '#9DB8E6';
  ctx.fillText('-', cx, jy + 44);

  // Bottom SETS x - y bar
  ctx.fillStyle = '#192647';
  ctx.fillRect(jx + 24, jy + jh - 20, jw - 48, 14);
  ctx.font = 'bold 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#FFE484';
  ctx.fillText(
    `SETS ${Math.max(0, board.leftSets)} - ${Math.max(0, board.rightSets)}`,
    cx,
    jy + jh - 12.5
  );

  // 6. Camera strobe flashes in crowd when cheering! (Zero-GC, using pre-allocated FLASH_SPOTS)
  if (cheerTimer > 0) {
    for (let i = 0; i < FLASH_SPOTS.length; i++) {
      const f = FLASH_SPOTS[i];
      const pulse = Math.sin(animTime * 19 + f.phase);
      if (pulse > 0.55) {
        const intensity = (pulse - 0.55) * 2.1;
        ctx.fillStyle = `rgba(255, 253, 240, ${(intensity * 0.82).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, 4 + intensity * 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  ctx.restore();
}
