import {
  DEFAULT_MATCH_BOARD_STATE,
  SUNLIT_GYM_LAYOUT,
  paintPerspectiveCourtLines,
  type MatchBoardState,
} from '../sunlitGym25d';
import {
  OUTLINE,
  drawElevatedDigitalBoard25d,
  isLegacyBakedCrowdSuppressed,
  paintBalconyRailing,
  paintSoftGlow,
  paintTrafficCone,
} from './shared25d';

// Procedural 2.5D anime outdoor night stadium renderer for Hoshizora Academy ('hoshizora').
// 100% Canvas 2D vector/gradient rendering: zero external images, zero ctx.shadowBlur, Zero-GC live pass.

interface StarDot {
  x: number;
  y: number;
  r: number;
  alpha: number;
  color: string;
}

interface SparkleStar {
  x: number;
  y: number;
  size: number;
  color: string;
  phase: number;
  speed: number;
}

interface ConstellationNode {
  x: number;
  y: number;
  size: number;
  phase: number;
}

interface BleacherSpectator {
  x: number;
  y: number;
  scale: number;
  seated: boolean;
  shirt: string;
  shirtShade: string;
  hair: string;
  hairStyle: 0 | 1 | 2;
  phase: number;
  wing: 'left' | 'center' | 'right';
}

interface ShootingStarSpec {
  startX: number;
  startY: number;
  dx: number;
  dy: number;
  period: number;
  offset: number;
  duration: number;
  tailLen: number;
}

// Deterministic pseudo-random helper so starfields & stardust never flicker across frames
function seeded(i: number, salt: number): number {
  const s = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

// Iconic Big Dipper constellation on upper-left sky
const BIG_DIPPER: readonly ConstellationNode[] = [
  { x: 318, y: 129, size: 7.2, phase: 0.2 }, // Alkaid
  { x: 370, y: 110, size: 7.6, phase: 1.1 }, // Mizar
  { x: 407, y: 126, size: 6.8, phase: 2.0 }, // Alioth
  { x: 452, y: 143, size: 6.6, phase: 2.9 }, // Megrez
  { x: 466, y: 184, size: 7.4, phase: 3.8 }, // Phecda
  { x: 526, y: 180, size: 8.2, phase: 4.7 }, // Merak
  { x: 532, y: 128, size: 8.6, phase: 5.5 }, // Dubhe
];

// Pre-allocated background starfield (Zero-GC)
const SKY_STARS: readonly StarDot[] = (() => {
  const palette = ['#FFFFFF', '#D6EAFF', '#FFF3CE', '#B8D4FF', '#E5D6FF'];
  const list: StarDot[] = [];
  for (let i = 0; i < 230; i++) {
    const x = -80 + seeded(i, 1) * 1440;
    const y = -70 + seeded(i, 2) * 355;
    const r = 0.55 + Math.pow(seeded(i, 3), 2.3) * 1.9;
    const alpha = 0.35 + seeded(i, 4) * 0.62;
    const color = palette[Math.floor(seeded(i, 5) * palette.length)];
    list.push({ x, y, r, alpha, color });
  }
  return list;
})();

// Pre-allocated sweeping Milky Way stardust band (diagonal from lower-left-center up to upper-right)
const MILKY_WAY_DUST: readonly StarDot[] = (() => {
  const palette = ['#FFFFFF', '#C6E4FF', '#9BC8FF', '#E4D8FF', '#FFF4D4'];
  const list: StarDot[] = [];
  for (let i = 0; i < 340; i++) {
    const t = seeded(i, 11);
    const spineX = 270 + t * 720;
    const spineY = 274 - t * 310 + Math.sin(t * Math.PI * 2.1) * 14;
    // Gaussian-like spread perpendicular to the band
    const spread = (seeded(i, 12) + seeded(i, 13) - 1) * (24 + Math.sin(t * Math.PI) * 34);
    const x = spineX + spread * 0.65;
    const y = spineY + spread * 0.85;
    const r = 0.45 + Math.pow(seeded(i, 14), 2.4) * 1.55;
    const alpha = 0.25 + seeded(i, 15) * 0.65;
    const color = palette[Math.floor(seeded(i, 16) * palette.length)];
    list.push({ x, y, r, alpha, color });
  }
  return list;
})();

// Prominent 4-point anime sky sparkles that gently twinkle in the live pass
const SKY_SPARKLES: readonly SparkleStar[] = [
  { x: 141, y: 84, size: 7.4, color: '#E8F4FF', phase: 0.4, speed: 2.2 },
  { x: 256, y: 72, size: 5.5, color: '#FFF6D8', phase: 1.5, speed: 1.8 },
  { x: 642, y: 82, size: 6.2, color: '#D8ECFF', phase: 2.3, speed: 2.5 },
  { x: 742, y: 120, size: 5.8, color: '#FFF4CF', phase: 3.1, speed: 2.0 },
  { x: 966, y: 66, size: 6.4, color: '#E2F0FF', phase: 0.9, speed: 2.3 },
  { x: 1152, y: 84, size: 7.6, color: '#E8F4FF', phase: 4.1, speed: 2.1 },
  { x: 1026, y: 142, size: 5.2, color: '#FFF4D2', phase: 5.0, speed: 1.9 },
  { x: 608, y: 176, size: 5.0, color: '#D6EAFF', phase: 2.8, speed: 2.6 },
];

const SHOOTING_STARS: readonly ShootingStarSpec[] = [
  { startX: 1072, startY: 54, dx: -118, dy: 66, period: 7.4, offset: 0.8, duration: 1.15, tailLen: 74 },
  { startX: 356, startY: 22, dx: 76, dy: 38, period: 11.2, offset: 4.1, duration: 0.95, tailLen: 56 },
  { startX: 724, startY: 18, dx: -94, dy: 48, period: 14.6, offset: 8.6, duration: 1.05, tailLen: 64 },
];

// Pre-allocated 34 bleacher spectators across left wing, center deck, and right wing (Zero-GC)
const BLEACHER_SPECTATORS: readonly BleacherSpectator[] = (() => {
  const spots: Array<{ x: number; y: number; seated: boolean; wing: 'left' | 'center' | 'right' }> = [
    // Left wing bleachers
    { x: 22, y: 320, seated: false, wing: 'left' },
    { x: 46, y: 318, seated: false, wing: 'left' },
    { x: 70, y: 320, seated: false, wing: 'left' },
    { x: 94, y: 319, seated: false, wing: 'left' },
    { x: 118, y: 321, seated: false, wing: 'left' },
    { x: 140, y: 320, seated: false, wing: 'left' },
    { x: 164, y: 322, seated: false, wing: 'left' },
    { x: 192, y: 324, seated: true, wing: 'left' },
    { x: 218, y: 322, seated: false, wing: 'left' },
    { x: 242, y: 326, seated: true, wing: 'left' },
    { x: 266, y: 324, seated: false, wing: 'left' },
    // Center elevated bleacher deck
    { x: 422, y: 317, seated: false, wing: 'center' },
    { x: 452, y: 317, seated: false, wing: 'center' },
    { x: 482, y: 321, seated: true, wing: 'center' },
    { x: 512, y: 317, seated: false, wing: 'center' },
    { x: 544, y: 317, seated: false, wing: 'center' },
    { x: 572, y: 321, seated: true, wing: 'center' },
    { x: 602, y: 318, seated: false, wing: 'center' },
    { x: 690, y: 319, seated: false, wing: 'center' },
    { x: 718, y: 321, seated: true, wing: 'center' },
    { x: 748, y: 318, seated: false, wing: 'center' },
    { x: 778, y: 317, seated: false, wing: 'center' },
    { x: 808, y: 317, seated: false, wing: 'center' },
    { x: 838, y: 320, seated: true, wing: 'center' },
    { x: 866, y: 317, seated: false, wing: 'center' },
    // Right wing bleachers
    { x: 1022, y: 324, seated: true, wing: 'right' },
    { x: 1052, y: 322, seated: false, wing: 'right' },
    { x: 1084, y: 323, seated: false, wing: 'right' },
    { x: 1114, y: 325, seated: true, wing: 'right' },
    { x: 1142, y: 321, seated: false, wing: 'right' },
    { x: 1168, y: 320, seated: false, wing: 'right' },
    { x: 1194, y: 319, seated: false, wing: 'right' },
    { x: 1222, y: 319, seated: false, wing: 'right' },
    { x: 1250, y: 318, seated: false, wing: 'right' },
  ];

  const shirts: Array<[string, string]> = [
    ['#3A4E7A', '#263454'],
    ['#D8E0EE', '#A9B6CC'],
    ['#5B4B7A', '#3D3157'],
    ['#2D5F78', '#1E4154'],
    ['#7C4B52', '#573238'],
    ['#3D5A4C', '#293E34'],
    ['#C89862', '#996F42'],
    ['#485266', '#2F3645'],
  ];
  const hairs = ['#232638', '#3B2D2A', '#563D32', '#1C2233', '#6E503E'];

  return spots.map((s, idx) => {
    const [shirt, shirtShade] = shirts[idx % shirts.length];
    return {
      x: s.x,
      y: s.y,
      scale: s.wing === 'center' ? 0.88 : 0.96,
      seated: s.seated,
      shirt,
      shirtShade,
      hair: hairs[(idx * 3) % hairs.length],
      hairStyle: (idx % 3) as 0 | 1 | 2,
      phase: idx * 0.71,
      wing: s.wing,
    };
  });
})();

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  color: string,
  alpha: number = 1
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function paintCrescentMoon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  R: number
): void {
  // Expansive soft lunar atmosphere halo
  paintSoftGlow(ctx, cx, cy, R * 3.1, R * 2.8, 'rgba(182, 206, 255, 0.22)', 'rgba(182, 206, 255, 0)');
  paintSoftGlow(ctx, cx + 10, cy + 8, R * 1.75, R * 1.75, 'rgba(255, 244, 198, 0.28)', 'rgba(255, 244, 198, 0)');

  // Exact circle-circle intersection for a crisp lower-right crescent (concave shadow at upper-left)
  const ix = cx - R * 0.31;
  const iy = cy - R * 0.27;
  const r = R * 0.84;
  const d = Math.hypot(ix - cx, iy - cy);
  const a = (R * R - r * r + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, R * R - a * a));
  const ux = (ix - cx) / d;
  const uy = (iy - cy) / d;
  const mx = cx + a * ux;
  const my = cy + a * uy;

  const p1x = mx + h * -uy;
  const p1y = my + h * ux;
  const p2x = mx - h * -uy;
  const p2y = my - h * ux;

  const outerStart = Math.atan2(p1y - cy, p1x - cx);
  const outerEnd = Math.atan2(p2y - cy, p2x - cx);
  const innerStart = Math.atan2(p2y - iy, p2x - ix);
  const innerEnd = Math.atan2(p1y - iy, p1x - ix);

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, outerStart, outerEnd, false);
  ctx.arc(ix, iy, r, innerStart, innerEnd, true);
  ctx.closePath();

  const moonGrad = ctx.createLinearGradient(cx + R * 0.8, cy - R * 0.6, cx - R * 0.6, cy + R * 0.9);
  moonGrad.addColorStop(0, '#FFFDF2');
  moonGrad.addColorStop(0.45, '#F8E9B8');
  moonGrad.addColorStop(0.82, '#E4CA8D');
  moonGrad.addColorStop(1, '#CEB072');
  ctx.fillStyle = moonGrad;
  ctx.fill();

  // Clip subtle anime lunar craters & maria texture inside the crescent
  ctx.clip();
  const craters: Array<[number, number, number, number, number]> = [
    [cx + 34, cy - 8, 12, 9, 0.22],
    [cx + 38, cy + 16, 15, 11, 0.2],
    [cx + 18, cy + 36, 13, 8, 0.24],
    [cx + 42, cy - 26, 8, 6, 0.16],
    [cx - 4, cy + 44, 11, 6, 0.18],
    [cx + 26, cy + 26, 6, 5, 0.22],
    [cx + 46, cy + 4, 7, 5, 0.18],
  ];
  for (let i = 0; i < craters.length; i++) {
    const [mx0, my0, rx, ry, alpha] = craters[i];
    ctx.fillStyle = `rgba(164, 134, 82, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(mx0, my0, rx, ry, -0.35, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bright luminous outer limb rim highlight
  ctx.strokeStyle = 'rgba(255, 255, 245, 0.72)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(cx, cy, R - 1, outerStart, outerEnd, false);
  ctx.stroke();

  ctx.restore();
}

function paintPineTree(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  height: number,
  width: number,
  color: string,
  rimColor: string
): void {
  const tiers = 5;
  ctx.save();
  ctx.fillStyle = color;
  for (let t = 0; t < tiers; t++) {
    const frac = t / tiers;
    const tipY = baseY - height + frac * height * 0.56;
    const tierH = height * (0.32 + frac * 0.12);
    const halfW = width * (0.28 + frac * 0.42);
    ctx.beginPath();
    ctx.moveTo(cx, tipY);
    ctx.lineTo(cx - halfW, tipY + tierH);
    ctx.lineTo(cx - halfW * 0.35, tipY + tierH * 0.84);
    ctx.lineTo(cx + halfW * 0.35, tipY + tierH * 0.84);
    ctx.lineTo(cx + halfW, tipY + tierH);
    ctx.closePath();
    ctx.fill();

    // Subtle moonlit edge highlight
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx, tipY);
    ctx.lineTo(cx + halfW * 0.86, tipY + tierH * 0.88);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Far Sky Layer (cached static offscreen):
 * Deep midnight-indigo starry sky, sweeping diagonal Milky Way stardust band,
 * glowing Big Dipper constellation, large cream-gold crescent moon with crater texture,
 * night clouds, misty mountain ridges, dark pine trees, and silhouetted campus buildings.
 */
export function paintHoshizoraFarSky(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  padX: number,
  padTop: number
): void {
  // 1. Deep midnight-indigo starry sky gradient
  const skyGrad = ctx.createLinearGradient(0, -padTop, 0, H * 0.54);
  skyGrad.addColorStop(0, '#091026');
  skyGrad.addColorStop(0.28, '#101D40');
  skyGrad.addColorStop(0.62, '#1A2E5E');
  skyGrad.addColorStop(0.86, '#274178');
  skyGrad.addColorStop(1, '#315088');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-padX, -padTop, W + padX * 2, H + padTop);

  // 2. Sweeping diagonal Milky Way cosmic cloud band
  ctx.save();
  ctx.translate(615, 134);
  ctx.rotate(-0.42);
  paintSoftGlow(ctx, 0, 0, 440, 82, 'rgba(104, 166, 255, 0.22)', 'rgba(104, 166, 255, 0)');
  paintSoftGlow(ctx, -110, 12, 260, 56, 'rgba(148, 194, 255, 0.16)', 'rgba(148, 194, 255, 0)');
  paintSoftGlow(ctx, 135, -10, 290, 62, 'rgba(182, 166, 255, 0.14)', 'rgba(182, 166, 255, 0)');
  paintSoftGlow(ctx, 10, -4, 340, 26, 'rgba(218, 238, 255, 0.15)', 'rgba(218, 238, 255, 0)');
  ctx.restore();

  // 3. Background starfield
  for (let i = 0; i < SKY_STARS.length; i++) {
    const s = SKY_STARS[i];
    ctx.globalAlpha = s.alpha;
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Sparkling Milky Way stardust specks
  for (let i = 0; i < MILKY_WAY_DUST.length; i++) {
    const d = MILKY_WAY_DUST[i];
    ctx.globalAlpha = d.alpha;
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 5. Static base 4-point sky sparkles
  for (let i = 0; i < SKY_SPARKLES.length; i++) {
    const sp = SKY_SPARKLES[i];
    paintSoftGlow(ctx, sp.x, sp.y, sp.size * 2.2, sp.size * 2.2, 'rgba(210, 234, 255, 0.34)', 'rgba(210, 234, 255, 0)');
    drawFourPointStar(ctx, sp.x, sp.y, sp.size, sp.size * 0.22, sp.color, 0.9);
  }

  // 6. Glowing Big Dipper Constellation (upper-left)
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const traceDipper = () => {
    ctx.beginPath();
    ctx.moveTo(BIG_DIPPER[0].x, BIG_DIPPER[0].y);
    for (let i = 1; i < BIG_DIPPER.length; i++) {
      ctx.lineTo(BIG_DIPPER[i].x, BIG_DIPPER[i].y);
    }
    // Close the bowl (Dubhe -> Megrez)
    ctx.lineTo(BIG_DIPPER[3].x, BIG_DIPPER[3].y);
  };
  traceDipper();
  ctx.strokeStyle = 'rgba(116, 188, 255, 0.34)';
  ctx.lineWidth = 5.2;
  ctx.stroke();

  traceDipper();
  ctx.strokeStyle = 'rgba(218, 240, 255, 0.92)';
  ctx.lineWidth = 1.65;
  ctx.stroke();
  ctx.restore();

  for (let i = 0; i < BIG_DIPPER.length; i++) {
    const n = BIG_DIPPER[i];
    paintSoftGlow(ctx, n.x, n.y, n.size * 2.6, n.size * 2.6, 'rgba(182, 224, 255, 0.42)', 'rgba(182, 224, 255, 0)');
    paintSoftGlow(ctx, n.x, n.y, n.size * 1.4, n.size * 1.4, 'rgba(255, 244, 188, 0.65)', 'rgba(255, 244, 188, 0)');
    drawFourPointStar(ctx, n.x, n.y, n.size * 1.15, n.size * 0.25, '#FFF8D6', 0.96);
  }

  // 7. Large luminous cream-gold crescent moon (upper-right)
  paintCrescentMoon(ctx, 844, 132, 56);

  // 8. Soft nocturnal horizon clouds flanking the towers
  const paintNightCloud = (cx: number, cy: number, rx: number, ry: number) => {
    paintSoftGlow(ctx, cx, cy, rx, ry, 'rgba(62, 94, 146, 0.38)', 'rgba(28, 46, 86, 0)');
    paintSoftGlow(ctx, cx + rx * 0.28, cy + ry * 0.14, rx * 0.72, ry * 0.76, 'rgba(46, 72, 118, 0.34)', 'rgba(22, 36, 70, 0)');
  };
  paintNightCloud(88, 178, 130, 42);
  paintNightCloud(210, 212, 118, 34);
  paintNightCloud(1176, 174, 136, 44);
  paintNightCloud(1022, 214, 128, 34);

  // 9. Distant misty mountain ridges
  ctx.save();
  const farMtnGrad = ctx.createLinearGradient(0, 220, 0, 325);
  farMtnGrad.addColorStop(0, '#22365E');
  farMtnGrad.addColorStop(1, '#14223F');
  ctx.fillStyle = farMtnGrad;
  ctx.beginPath();
  ctx.moveTo(-padX, 340);
  ctx.lineTo(-padX, 268);
  ctx.lineTo(130, 256);
  ctx.lineTo(286, 224);
  ctx.lineTo(426, 262);
  ctx.lineTo(526, 242);
  ctx.lineTo(648, 268);
  ctx.lineTo(758, 252);
  ctx.lineTo(892, 266);
  ctx.lineTo(1042, 232);
  ctx.lineTo(1182, 254);
  ctx.lineTo(W + padX, 244);
  ctx.lineTo(W + padX, 340);
  ctx.closePath();
  ctx.fill();

  // Subtle moonlight mountain ridge mist
  paintSoftGlow(ctx, 640, 294, 620, 56, 'rgba(104, 146, 206, 0.20)', 'rgba(104, 146, 206, 0)');

  // Nearer darker foothill ridge
  ctx.fillStyle = '#121E36';
  ctx.beginPath();
  ctx.moveTo(-padX, 345);
  ctx.lineTo(-padX, 286);
  ctx.lineTo(190, 266);
  ctx.lineTo(354, 282);
  ctx.lineTo(574, 268);
  ctx.lineTo(768, 282);
  ctx.lineTo(956, 264);
  ctx.lineTo(1158, 280);
  ctx.lineTo(W + padX, 270);
  ctx.lineTo(W + padX, 345);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 10. Silhouetted campus buildings on the horizon
  ctx.save();
  // Mid-left academic building
  ctx.fillStyle = '#1F2C45';
  ctx.strokeStyle = '#0F182B';
  ctx.lineWidth = 1.4;
  ctx.fillRect(292, 256, 112, 66);
  ctx.strokeRect(292, 256, 112, 66);
  ctx.fillStyle = '#2A3B59';
  ctx.fillRect(290, 252, 116, 6);
  // Subtle classroom window rows
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 6; col++) {
      ctx.fillStyle = col === 4 && row === 0 ? 'rgba(218, 206, 152, 0.45)' : 'rgba(116, 144, 186, 0.28)';
      ctx.fillRect(302 + col * 15, 266 + row * 14, 10, 8);
    }
  }

  // Right campus annex + main school building
  ctx.fillStyle = '#1A263D';
  ctx.fillRect(1148, 212, 102, 108);
  ctx.strokeRect(1148, 212, 102, 108);
  ctx.fillStyle = 'rgba(226, 208, 148, 0.56)';
  ctx.fillRect(1184, 238, 8, 10);
  ctx.fillStyle = 'rgba(128, 154, 194, 0.24)';
  ctx.fillRect(1166, 238, 8, 10);
  ctx.fillRect(1204, 238, 8, 10);

  // Main right school hall with pitched roofline
  ctx.fillStyle = '#253552';
  ctx.beginPath();
  ctx.moveTo(936, 258);
  ctx.lineTo(962, 240);
  ctx.lineTo(1118, 240);
  ctx.lineTo(1142, 258);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#1E2C46';
  ctx.fillRect(944, 258, 190, 64);
  ctx.strokeRect(944, 258, 190, 64);
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 8; col++) {
      ctx.fillStyle = row === 0 && col === 2 ? 'rgba(224, 212, 158, 0.36)' : 'rgba(124, 154, 198, 0.25)';
      ctx.fillRect(956 + col * 21, 266 + row * 15, 14, 9);
    }
  }
  ctx.restore();

  // 11. Distant dark pine trees & foliage clusters framing left & right
  paintPineTree(ctx, 32, 314, 134, 62, '#0E1B2F', 'rgba(84, 126, 178, 0.28)');
  paintPineTree(ctx, 106, 316, 108, 50, '#122238', 'rgba(84, 126, 178, 0.24)');
  paintPineTree(ctx, 156, 318, 84, 42, '#0F1D32', 'rgba(84, 126, 178, 0.2)');
  paintPineTree(ctx, 916, 318, 86, 40, '#101F34', 'rgba(84, 126, 178, 0.24)');
  paintPineTree(ctx, 1228, 316, 114, 54, '#0E1B2F', 'rgba(84, 126, 178, 0.24)');
  paintPineTree(ctx, 1272, 318, 96, 48, '#122238', 'rgba(84, 126, 178, 0.2)');
}

function paintFloodlightTower(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  tiltSign: 1 | -1
): void {
  const headY = 166;
  ctx.save();

  // Soft atmospheric halo around lamp array
  paintSoftGlow(ctx, x + tiltSign * 4, headY, 114, 88, 'rgba(202, 232, 255, 0.34)', 'rgba(140, 190, 255, 0)');
  paintSoftGlow(ctx, x + tiltSign * 4, headY, 58, 44, 'rgba(245, 252, 255, 0.56)', 'rgba(210, 236, 255, 0)');

  // Tall tapered steel pole
  const poleGrad = ctx.createLinearGradient(x - 8, headY, x + 8, headY);
  poleGrad.addColorStop(0, '#4E5D76');
  poleGrad.addColorStop(0.45, '#8FA2BE');
  poleGrad.addColorStop(1, '#374459');
  ctx.fillStyle = poleGrad;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x - 4.5, headY + 18);
  ctx.lineTo(x + 4.5, headY + 18);
  ctx.lineTo(x + 7.5, baseY);
  ctx.lineTo(x - 7.5, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Steel mounting Y-brackets under lamp housing
  ctx.strokeStyle = '#6A7C98';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(x - 18, headY + 20);
  ctx.lineTo(x, headY + 36);
  ctx.lineTo(x + 18, headY + 20);
  ctx.stroke();

  // Slightly angled 12-lamp rectangular LED floodlight housing
  ctx.translate(x, headY);
  ctx.rotate(tiltSign * 0.085);

  const hw = 74;
  const hh = 46;
  ctx.fillStyle = '#3B485E';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(-hw * 0.5, -hh * 0.5, hw, hh, 4);
  ctx.fill();
  ctx.stroke();

  // Inner metallic bezel
  ctx.fillStyle = '#566782';
  ctx.fillRect(-hw * 0.5 + 3, -hh * 0.5 + 3, hw - 6, hh - 6);

  // 12-lamp (4 cols x 3 rows) bright glowing LED array
  const cols = 4;
  const rows = 3;
  const cellW = (hw - 12) / cols;
  const cellH = (hh - 10) / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lx = -hw * 0.5 + 6 + c * cellW + cellW * 0.5;
      const ly = -hh * 0.5 + 5 + r * cellH + cellH * 0.5;
      ctx.fillStyle = '#DCEFFF';
      ctx.beginPath();
      ctx.ellipse(lx, ly, cellW * 0.38, cellH * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(lx, ly, cellW * 0.26, cellH * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function paintStarryBanner(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  w: number,
  h: number,
  topColor: string,
  botColor: string,
  accentGold: string
): void {
  const half = w * 0.5;
  const tipH = 14;
  ctx.save();

  // Soft cast shadow on concrete wall
  ctx.fillStyle = 'rgba(18, 22, 36, 0.34)';
  ctx.beginPath();
  ctx.moveTo(cx - half + 3, topY + 2);
  ctx.lineTo(cx + half + 3, topY + 2);
  ctx.lineTo(cx + half + 3, topY + h - tipH + 2);
  ctx.lineTo(cx + 3, topY + h + 3);
  ctx.lineTo(cx - half + 3, topY + h - tipH + 2);
  ctx.closePath();
  ctx.fill();

  // Banner fabric fill
  const grad = ctx.createLinearGradient(cx, topY, cx, topY + h);
  grad.addColorStop(0, topColor);
  grad.addColorStop(1, botColor);
  ctx.fillStyle = grad;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - half, topY);
  ctx.lineTo(cx + half, topY);
  ctx.lineTo(cx + half, topY + h - tipH);
  ctx.lineTo(cx, topY + h);
  ctx.lineTo(cx - half, topY + h - tipH);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gold inner trim border
  ctx.strokeStyle = accentGold;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(cx - half + 3.5, topY + 3.5);
  ctx.lineTo(cx + half - 3.5, topY + 3.5);
  ctx.lineTo(cx + half - 3.5, topY + h - tipH - 2);
  ctx.lineTo(cx, topY + h - 4.5);
  ctx.lineTo(cx - half + 3.5, topY + h - tipH - 2);
  ctx.closePath();
  ctx.stroke();

  // Club Saturn/orbit ring + gold star emblem
  const ey = topY + h * 0.44;
  ctx.strokeStyle = 'rgba(255, 232, 148, 0.85)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(cx, ey, w * 0.34, w * 0.13, -0.35, 0, Math.PI * 2);
  ctx.stroke();

  drawFourPointStar(ctx, cx, ey, w * 0.24, w * 0.08, '#FFE68A', 0.96);
  drawFourPointStar(ctx, cx - w * 0.2, topY + h * 0.22, 3.2, 1.1, '#FFF3BE', 0.82);
  drawFourPointStar(ctx, cx + w * 0.2, topY + h * 0.68, 2.8, 1.0, '#FFF3BE', 0.82);

  ctx.restore();
}

function paintUtilityDoor(
  ctx: CanvasRenderingContext2D,
  x: number,
  horizonY: number,
  w: number,
  h: number
): void {
  const topY = horizonY - h;
  ctx.save();
  // Door frame
  ctx.fillStyle = '#39464E';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.fillRect(x - 2, topY - 2, w + 4, h + 2);
  ctx.strokeRect(x - 2, topY - 2, w + 4, h + 2);

  // Muted sage-green double utility doors
  const doorGrad = ctx.createLinearGradient(x, topY, x, horizonY);
  doorGrad.addColorStop(0, '#5B7C7B');
  doorGrad.addColorStop(1, '#446262');
  ctx.fillStyle = doorGrad;
  ctx.fillRect(x, topY, w, h);

  // Center split seam
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.5, topY);
  ctx.lineTo(x + w * 0.5, horizonY);
  ctx.stroke();

  // Recessed door windows & handles
  const half = w * 0.5;
  ctx.fillStyle = '#33484E';
  ctx.fillRect(x + 4, topY + 10, half - 8, 12);
  ctx.fillRect(x + half + 4, topY + 10, half - 8, 12);
  ctx.fillStyle = '#B8C4CC';
  ctx.fillRect(x + half - 5, topY + h * 0.54, 2.5, 9);
  ctx.fillRect(x + half + 2.5, topY + h * 0.54, 2.5, 9);
  ctx.restore();
}

function paintSecurityGate(
  ctx: CanvasRenderingContext2D,
  x: number,
  topY: number,
  w: number,
  h: number
): void {
  ctx.save();
  // Dark recessed corridor interior
  ctx.fillStyle = '#252C3C';
  ctx.fillRect(x, topY, w, h);

  // Steel double-door mesh frame
  ctx.strokeStyle = '#627084';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x + 2, topY + 4, w - 4, h - 4);
  ctx.beginPath();
  ctx.moveTo(x + w * 0.5, topY + 4);
  ctx.lineTo(x + w * 0.5, topY + h);
  ctx.moveTo(x + 2, topY + h * 0.45);
  ctx.lineTo(x + w - 2, topY + h * 0.45);
  ctx.stroke();

  // Subtle vertical bars
  ctx.strokeStyle = 'rgba(130, 146, 170, 0.46)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = x + 9; gx < x + w - 4; gx += 8) {
    ctx.moveTo(gx, topY + 5);
    ctx.lineTo(gx, topY + h - 1);
  }
  ctx.stroke();
  ctx.restore();
}

function paintVolleyballIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number
): void {
  ctx.fillStyle = '#F2DA68';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#3876B8';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.72, -0.5, 1.4);
  ctx.fill();
}

function paintHazardTapeSegment(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 2) return;
  const angle = Math.atan2(dy, dx);

  ctx.save();
  ctx.translate(x1, y1);
  ctx.rotate(angle);
  ctx.fillStyle = '#F0C838';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1;
  ctx.fillRect(0, -2.5, len, 5);
  ctx.strokeRect(0, -2.5, len, 5);

  // Diagonal black hazard stripes
  ctx.fillStyle = '#25262E';
  for (let s = 4; s < len - 4; s += 11) {
    ctx.beginPath();
    ctx.moveTo(s, -2.4);
    ctx.lineTo(s + 5, -2.4);
    ctx.lineTo(s + 2.5, 2.4);
    ctx.lineTo(s - 2.5, 2.4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function paintTrashBin(ctx: CanvasRenderingContext2D, cx: number, baseY: number): void {
  ctx.save();
  ctx.fillStyle = 'rgba(18, 22, 34, 0.34)';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 2, 15, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#4B6488';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - 11, baseY - 28);
  ctx.lineTo(cx + 11, baseY - 28);
  ctx.lineTo(cx + 9, baseY);
  ctx.lineTo(cx - 9, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#6A84AA';
  ctx.beginPath();
  ctx.roundRect(cx - 13, baseY - 33, 26, 7, 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/**
 * Interior Layer (cached static offscreen):
 * Twin 12-lamp stadium floodlight towers, 3-wing concrete outdoor stadium bleachers with
 * steel pipe railings, green utility doors, draped starry purple & royal-blue club banners,
 * back court equipment rack, ball cart & score table, orange cones with yellow-black hazard tape,
 * deep cobalt-blue outdoor court floor with floodlight sheen reflections, and regulation court lines.
 */
export function paintHoshizoraInterior(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  floorY: number,
  horizonY: number,
  padX: number,
  _padTop: number,
  padBottom: number
): void {
  // 1. Twin 12-lamp stadium floodlight towers rising behind left & right bleachers
  paintFloodlightTower(ctx, 198, 316, 1);
  paintFloodlightTower(ctx, 1082, 316, -1);

  // 2. Back recessed concrete wall behind center & flanking walkways (y = 330..horizonY)
  const backWallGrad = ctx.createLinearGradient(0, 336, 0, horizonY);
  backWallGrad.addColorStop(0, '#3D4456');
  backWallGrad.addColorStop(0.55, '#555B6C');
  backWallGrad.addColorStop(1, '#484E5E');
  ctx.fillStyle = backWallGrad;
  ctx.fillRect(-padX, 340, W + padX * 2, horizonY - 340);

  // 3. Center Elevated Concrete Bleacher Deck (x = 376..904)
  ctx.save();
  // Stepped bleacher seating tiers
  const tierColors = ['#4A5468', '#58647A', '#66738A', '#74829A'];
  for (let t = 0; t < 4; t++) {
    const ty = 290 + t * 14;
    const inset = (3 - t) * 7;
    ctx.fillStyle = tierColors[t];
    ctx.fillRect(384 + inset, ty, 512 - inset * 2, 15);
    ctx.strokeStyle = 'rgba(34, 40, 56, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(384 + inset, ty);
    ctx.lineTo(896 - inset, ty);
    ctx.stroke();
  }

  // Center stair aisle
  ctx.fillStyle = '#535F74';
  ctx.fillRect(618, 290, 44, 56);
  ctx.strokeStyle = 'rgba(34, 40, 56, 0.45)';
  for (let s = 0; s < 6; s++) {
    ctx.beginPath();
    ctx.moveTo(618, 296 + s * 8.5);
    ctx.lineTo(662, 296 + s * 8.5);
    ctx.stroke();
  }

  // Angled concrete side wing walls of center bleacher
  ctx.fillStyle = '#6D7A90';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  // Left cheek wall
  ctx.beginPath();
  ctx.moveTo(376, 286);
  ctx.lineTo(392, 286);
  ctx.lineTo(418, 344);
  ctx.lineTo(376, 344);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Right cheek wall
  ctx.beginPath();
  ctx.moveTo(904, 286);
  ctx.lineTo(888, 286);
  ctx.lineTo(862, 344);
  ctx.lineTo(904, 344);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Center deck concrete front fascia beam
  const fasciaGrad = ctx.createLinearGradient(0, 342, 0, 366);
  fasciaGrad.addColorStop(0, '#808DA3');
  fasciaGrad.addColorStop(0.5, '#68758A');
  fasciaGrad.addColorStop(1, '#4A5468');
  ctx.fillStyle = fasciaGrad;
  ctx.fillRect(398, 342, 484, 22);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(398, 342, 484, 22);

  // Under-bleacher overhang shadow on center concrete wall
  const underGrad = ctx.createLinearGradient(0, 364, 0, 396);
  underGrad.addColorStop(0, 'rgba(22, 26, 40, 0.56)');
  underGrad.addColorStop(1, 'rgba(22, 26, 40, 0)');
  ctx.fillStyle = underGrad;
  ctx.fillRect(398, 364, 484, 32);

  // Concrete structural columns framing center underside
  ctx.fillStyle = '#606C80';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.fillRect(398, 364, 18, horizonY - 364);
  ctx.strokeRect(398, 364, 18, horizonY - 364);
  ctx.fillRect(864, 364, 18, horizonY - 364);
  ctx.strokeRect(864, 364, 18, horizonY - 364);

  // Subtle concrete panel joints on center back wall
  ctx.strokeStyle = 'rgba(34, 40, 56, 0.28)';
  ctx.lineWidth = 1.1;
  for (let cx = 472; cx <= 812; cx += 68) {
    ctx.beginPath();
    ctx.moveTo(cx, 364);
    ctx.lineTo(cx, horizonY);
    ctx.stroke();
  }
  ctx.restore();

  // 4. Flanking Steel Security Gates & Connecting Walkways (left: 314..398, right: 882..966)
  paintSecurityGate(ctx, 322, 368, 70, horizonY - 368);
  paintSecurityGate(ctx, 888, 368, 70, horizonY - 368);
  paintBalconyRailing(ctx, 314, 398, 336, 358, '#66758C', '#9CB0CA', 12);
  paintBalconyRailing(ctx, 882, 966, 336, 358, '#66758C', '#9CB0CA', 12);

  // 5. Left Concrete Bleacher Wing (-padX .. 318)
  ctx.save();
  for (let t = 0; t < 4; t++) {
    const tyL = 282 + t * 15;
    const tyR = 294 + t * 13;
    ctx.fillStyle = tierColors[t];
    ctx.beginPath();
    ctx.moveTo(-padX, tyL);
    ctx.lineTo(304 - (3 - t) * 4, tyR);
    ctx.lineTo(304 - (3 - t) * 4, tyR + 14);
    ctx.lineTo(-padX, tyL + 16);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(34, 40, 56, 0.5)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // Left wing concrete underside wall
  const wingWallGrad = ctx.createLinearGradient(0, 362, 0, horizonY);
  wingWallGrad.addColorStop(0, '#5A5C6A');
  wingWallGrad.addColorStop(0.6, '#6B6A74');
  wingWallGrad.addColorStop(1, '#555562');
  ctx.fillStyle = wingWallGrad;
  ctx.beginPath();
  ctx.moveTo(-padX, 368);
  ctx.lineTo(318, 358);
  ctx.lineTo(318, horizonY);
  ctx.lineTo(-padX, horizonY);
  ctx.closePath();
  ctx.fill();

  // Overhang shadow under left fascia
  ctx.fillStyle = 'rgba(20, 24, 38, 0.42)';
  ctx.beginPath();
  ctx.moveTo(-padX, 368);
  ctx.lineTo(318, 358);
  ctx.lineTo(318, 376);
  ctx.lineTo(-padX, 388);
  ctx.closePath();
  ctx.fill();

  // Left concrete fascia beam
  ctx.fillStyle = fasciaGrad;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-padX, 348);
  ctx.lineTo(320, 342);
  ctx.lineTo(320, 360);
  ctx.lineTo(-padX, 370);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Concrete wall seams & vent louver on left wing
  ctx.strokeStyle = 'rgba(36, 40, 54, 0.3)';
  ctx.lineWidth = 1.1;
  for (let wx = 40; wx <= 220; wx += 60) {
    ctx.beginPath();
    ctx.moveTo(wx, 366);
    ctx.lineTo(wx, horizonY);
    ctx.stroke();
  }
  ctx.fillStyle = '#3F4554';
  ctx.strokeStyle = OUTLINE;
  ctx.fillRect(130, 434, 38, 16);
  ctx.strokeRect(130, 434, 38, 16);
  ctx.strokeStyle = '#6C7588';
  for (let ly = 438; ly <= 447; ly += 3) {
    ctx.beginPath();
    ctx.moveTo(133, ly);
    ctx.lineTo(165, ly);
    ctx.stroke();
  }
  ctx.restore();

  // Left sage-green utility door
  paintUtilityDoor(ctx, 244, horizonY, 44, 68);

  // 6. Right Concrete Bleacher Wing (962 .. W + padX)
  ctx.save();
  for (let t = 0; t < 4; t++) {
    const tyR = 282 + t * 15;
    const tyL = 294 + t * 13;
    ctx.fillStyle = tierColors[t];
    ctx.beginPath();
    ctx.moveTo(W + padX, tyR);
    ctx.lineTo(976 + (3 - t) * 4, tyL);
    ctx.lineTo(976 + (3 - t) * 4, tyL + 14);
    ctx.lineTo(W + padX, tyR + 16);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(34, 40, 56, 0.5)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // Right wing concrete underside wall
  ctx.fillStyle = wingWallGrad;
  ctx.beginPath();
  ctx.moveTo(962, 358);
  ctx.lineTo(W + padX, 368);
  ctx.lineTo(W + padX, horizonY);
  ctx.lineTo(962, horizonY);
  ctx.closePath();
  ctx.fill();

  // Overhang shadow under right fascia
  ctx.fillStyle = 'rgba(20, 24, 38, 0.42)';
  ctx.beginPath();
  ctx.moveTo(962, 358);
  ctx.lineTo(W + padX, 368);
  ctx.lineTo(W + padX, 388);
  ctx.lineTo(962, 376);
  ctx.closePath();
  ctx.fill();

  // Right concrete fascia beam
  ctx.fillStyle = fasciaGrad;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(960, 342);
  ctx.lineTo(W + padX, 348);
  ctx.lineTo(W + padX, 370);
  ctx.lineTo(960, 360);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Concrete wall seams & vent louver on right wing
  ctx.strokeStyle = 'rgba(36, 40, 54, 0.3)';
  ctx.lineWidth = 1.1;
  for (let wx = 1060; wx <= 1240; wx += 60) {
    ctx.beginPath();
    ctx.moveTo(wx, 366);
    ctx.lineTo(wx, horizonY);
    ctx.stroke();
  }
  ctx.fillStyle = '#3F4554';
  ctx.strokeStyle = OUTLINE;
  ctx.fillRect(1112, 434, 38, 16);
  ctx.strokeRect(1112, 434, 38, 16);
  ctx.strokeStyle = '#6C7588';
  for (let ly = 438; ly <= 447; ly += 3) {
    ctx.beginPath();
    ctx.moveTo(1115, ly);
    ctx.lineTo(1147, ly);
    ctx.stroke();
  }
  ctx.restore();

  // Right sage-green utility door
  paintUtilityDoor(ctx, 992, horizonY, 44, 68);

  // 7. Draped Purple & Royal-Blue Starry Club Banners + Team Pennants
  paintStarryBanner(ctx, 74, 364, 42, 86, '#6E3B6E', '#482452', '#E8C56E');
  paintStarryBanner(ctx, 488, 350, 28, 58, '#3B5194', '#26366B', '#E8C56E');
  paintStarryBanner(ctx, 822, 350, 28, 58, '#3B5194', '#26366B', '#E8C56E');
  paintStarryBanner(ctx, 1206, 364, 42, 86, '#35529C', '#223670', '#E8C56E');

  // Left white/mint team pennant
  ctx.save();
  ctx.fillStyle = '#D5E0E6';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.4;
  ctx.fillRect(178, 360, 56, 32);
  ctx.strokeRect(178, 360, 56, 32);
  ctx.fillStyle = '#4B7D6A';
  ctx.beginPath();
  ctx.arc(192, 376, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3A4A5A';
  ctx.fillRect(204, 370, 24, 3);
  ctx.fillRect(204, 377, 19, 2.5);
  ctx.fillRect(204, 383, 22, 2.5);

  // Center horizontal starry club banner
  ctx.fillStyle = '#2B4C66';
  ctx.fillRect(524, 352, 74, 28);
  ctx.strokeRect(524, 352, 74, 28);
  ctx.strokeStyle = '#7AA8C8';
  ctx.lineWidth = 1;
  ctx.strokeRect(527, 355, 68, 22);
  ctx.fillStyle = '#D6E8F8';
  ctx.fillRect(536, 362, 50, 3);
  ctx.fillRect(542, 369, 38, 2.5);

  // Right warm amber team pennant
  ctx.fillStyle = '#C99562';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.4;
  ctx.fillRect(1046, 360, 56, 32);
  ctx.strokeRect(1046, 360, 56, 32);
  ctx.strokeStyle = '#FFF0CC';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(1054, 382);
  ctx.quadraticCurveTo(1074, 364, 1094, 372);
  ctx.stroke();
  drawFourPointStar(ctx, 1086, 371, 4.5, 1.4, '#FFF2C6', 0.92);
  ctx.restore();

  // Wall-mount bracket behind the live digital scoreboard at (742, 396)
  ctx.save();
  ctx.fillStyle = '#2A3346';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.4;
  ctx.fillRect(722, 420, 8, 26);
  ctx.strokeRect(722, 420, 8, 26);
  ctx.fillRect(754, 420, 8, 26);
  ctx.strokeRect(754, 420, 8, 26);
  ctx.restore();

  // 8. Back Court Props (strictly clear of benches at x = 264..386 & 894..1016)
  ctx.save();
  // Strategy whiteboard on stand (left center back)
  ctx.fillStyle = '#CFD8E4';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.4;
  ctx.fillRect(422, 412, 36, 26);
  ctx.strokeRect(422, 412, 36, 26);
  ctx.strokeStyle = '#6E7C92';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(428, 438);
  ctx.lineTo(426, horizonY);
  ctx.moveTo(452, 438);
  ctx.lineTo(454, horizonY);
  ctx.stroke();

  // Folding utility tables behind scorer's area
  ctx.fillStyle = '#807062';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.4;
  ctx.fillRect(468, 442, 118, 8);
  ctx.strokeRect(468, 442, 118, 8);
  ctx.strokeStyle = '#4B5568';
  ctx.lineWidth = 2;
  for (const lx of [474, 522, 532, 580]) {
    ctx.beginPath();
    ctx.moveTo(lx, 450);
    ctx.lineTo(lx, horizonY);
    ctx.stroke();
  }

  // Red fire extinguisher near right concrete column
  ctx.fillStyle = '#B83430';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.roundRect(852, 444, 10, 24, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#2B303A';
  ctx.fillRect(855, 439, 4, 5);
  ctx.restore();

  // 9. Deep Cobalt-Blue Outdoor Court Floor & Apron (horizonY .. H + padBottom)
  const apronGrad = ctx.createLinearGradient(0, horizonY, 0, H + padBottom);
  apronGrad.addColorStop(0, '#2A4E76');
  apronGrad.addColorStop(0.45, '#214066');
  apronGrad.addColorStop(1, '#172E4E');
  ctx.fillStyle = apronGrad;
  ctx.fillRect(-padX, horizonY, W + padX * 2, H - horizonY + padBottom);

  // Subtle concrete curb & wall-floor junction shadow
  ctx.fillStyle = '#4C5668';
  ctx.fillRect(-padX, horizonY - 4, W + padX * 2, 6);
  const curbShadow = ctx.createLinearGradient(0, horizonY, 0, horizonY + 26);
  curbShadow.addColorStop(0, 'rgba(14, 22, 40, 0.44)');
  curbShadow.addColorStop(1, 'rgba(14, 22, 40, 0)');
  ctx.fillStyle = curbShadow;
  ctx.fillRect(-padX, horizonY, W + padX * 2, 26);

  // Inner playing court acrylic trapezoid (brighter cobalt-cerulean matching regulation bounds)
  const { backLineY, frontLineY, backLeftX, backRightX } = SUNLIT_GYM_LAYOUT;
  const frontLeftX = 114;
  const frontRightX = 1166;
  const courtGrad = ctx.createLinearGradient(0, backLineY, 0, frontLineY);
  courtGrad.addColorStop(0, '#3C709E');
  courtGrad.addColorStop(0.52, '#2E5D8A');
  courtGrad.addColorStop(1, '#244C74');
  ctx.fillStyle = courtGrad;
  ctx.beginPath();
  ctx.moveTo(backLeftX, backLineY);
  ctx.lineTo(backRightX, backLineY);
  ctx.lineTo(frontRightX, frontLineY);
  ctx.lineTo(frontLeftX, frontLineY);
  ctx.closePath();
  ctx.fill();

  // Cool floodlight sheen reflections across the court surface
  paintSoftGlow(ctx, 430, 566, 210, 56, 'rgba(198, 232, 255, 0.24)', 'rgba(170, 214, 255, 0)');
  paintSoftGlow(ctx, 850, 566, 210, 56, 'rgba(198, 232, 255, 0.24)', 'rgba(170, 214, 255, 0)');
  paintSoftGlow(ctx, 640, 558, 130, 38, 'rgba(216, 240, 255, 0.14)', 'rgba(180, 220, 255, 0)');

  // Subtle vertical specular reflection streaks from the twin floodlights
  ctx.save();
  const streakGradL = ctx.createLinearGradient(420, 505, 420, 634);
  streakGradL.addColorStop(0, 'rgba(210, 238, 255, 0.04)');
  streakGradL.addColorStop(0.55, 'rgba(210, 238, 255, 0.13)');
  streakGradL.addColorStop(1, 'rgba(210, 238, 255, 0)');
  ctx.fillStyle = streakGradL;
  ctx.fillRect(388, 505, 58, 130);

  const streakGradR = ctx.createLinearGradient(860, 505, 860, 634);
  streakGradR.addColorStop(0, 'rgba(210, 238, 255, 0.04)');
  streakGradR.addColorStop(0.55, 'rgba(210, 238, 255, 0.13)');
  streakGradR.addColorStop(1, 'rgba(210, 238, 255, 0)');
  ctx.fillStyle = streakGradR;
  ctx.fillRect(834, 505, 58, 130);
  ctx.restore();

  // 10. Back Court Scorer's Table, Blue Ball Cart & Multi-Tier Ball Equipment Rack (at horizonY)
  ctx.save();
  // Draped scorer's table (centered behind net)
  ctx.fillStyle = 'rgba(14, 22, 38, 0.34)';
  ctx.fillRect(584, horizonY - 2, 148, 8);
  ctx.fillStyle = '#C8D4E4';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.fillRect(586, horizonY - 30, 144, 30);
  ctx.strokeRect(586, horizonY - 30, 144, 30);
  ctx.fillStyle = '#DCE6F2';
  ctx.fillRect(584, horizonY - 34, 148, 6);
  ctx.strokeRect(584, horizonY - 34, 148, 6);
  // Small tabletop score unit
  ctx.fillStyle = '#2B3448';
  ctx.fillRect(678, horizonY - 46, 24, 12);
  ctx.strokeRect(678, horizonY - 46, 24, 12);

  // Compact blue rolling ball cart (x = 502..536)
  ctx.fillStyle = '#33629A';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.4;
  ctx.fillRect(504, horizonY - 32, 32, 24);
  ctx.strokeRect(504, horizonY - 32, 32, 24);
  ctx.strokeStyle = '#6E7C94';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(508, horizonY - 8);
  ctx.lineTo(508, horizonY + 2);
  ctx.moveTo(532, horizonY - 8);
  ctx.lineTo(532, horizonY + 2);
  ctx.stroke();
  paintVolleyballIcon(ctx, 513, horizonY - 35, 5.2);
  paintVolleyballIcon(ctx, 526, horizonY - 35, 5.2);

  // Multi-tier steel volleyball equipment rack (x = 776..832)
  ctx.strokeStyle = '#8FA0BA';
  ctx.lineWidth = 2.2;
  ctx.strokeRect(778, horizonY - 42, 52, 42);
  ctx.beginPath();
  ctx.moveTo(778, horizonY - 28);
  ctx.lineTo(830, horizonY - 28);
  ctx.moveTo(778, horizonY - 14);
  ctx.lineTo(830, horizonY - 14);
  ctx.stroke();
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      paintVolleyballIcon(ctx, 788 + col * 16, horizonY - 35 + row * 14, 5.4);
    }
  }
  ctx.restore();

  // 11. Far-Left & Far-Right Trash Bins + Orange Traffic Cones linked with Yellow-Black Hazard Tape
  paintTrashBin(ctx, 26, 512);
  paintTrashBin(ctx, 1254, 512);

  // Left apron receding cones & hazard tape
  const leftCones: Array<[number, number, number]> = [
    [244, 484, 0.72],
    [186, 504, 0.86],
    [122, 530, 1.0],
    [52, 560, 1.16],
  ];
  for (let i = 0; i < leftCones.length - 1; i++) {
    const [x1, y1, s1] = leftCones[i];
    const [x2, y2, s2] = leftCones[i + 1];
    paintHazardTapeSegment(ctx, x1, y1 - 15 * s1, x2, y2 - 15 * s2);
  }
  for (let i = 0; i < leftCones.length; i++) {
    const [cx, cy, sc] = leftCones[i];
    paintTrafficCone(ctx, cx, cy, sc);
  }

  // Right apron receding cones & hazard tape
  const rightCones: Array<[number, number, number]> = [
    [1036, 484, 0.72],
    [1094, 504, 0.86],
    [1158, 530, 1.0],
    [1228, 560, 1.16],
  ];
  for (let i = 0; i < rightCones.length - 1; i++) {
    const [x1, y1, s1] = rightCones[i];
    const [x2, y2, s2] = rightCones[i + 1];
    paintHazardTapeSegment(ctx, x1, y1 - 15 * s1, x2, y2 - 15 * s2);
  }
  for (let i = 0; i < rightCones.length; i++) {
    const [cx, cy, sc] = rightCones[i];
    paintTrafficCone(ctx, cx, cy, sc);
  }

  // 12. Regulation 2.5D Perspective Court Lines (exact physics alignment)
  paintPerspectiveCourtLines(ctx, floorY, 'rgba(180, 216, 255, 0.16)');
}

/**
 * Floodlight Volumetric Beams Layer (cached static offscreen):
 * Crisp cool-white floodlight cones fanning inward from both 12-lamp stadium towers onto the court.
 */
export function paintHoshizoraBeams(
  ctx: CanvasRenderingContext2D,
  _W: number,
  floorY: number
): void {
  ctx.save();

  const paintTowerBeam = (originX: number, originY: number, dir: 1 | -1) => {
    const targetX = originX + dir * 355;
    const beamGrad = ctx.createLinearGradient(originX, originY, targetX, floorY + 20);
    beamGrad.addColorStop(0, 'rgba(220, 240, 255, 0.26)');
    beamGrad.addColorStop(0.32, 'rgba(190, 224, 255, 0.14)');
    beamGrad.addColorStop(0.7, 'rgba(165, 210, 255, 0.06)');
    beamGrad.addColorStop(1, 'rgba(150, 200, 255, 0)');

    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(originX - dir * 32, originY + 14);
    ctx.lineTo(originX + dir * 36, originY - 12);
    ctx.lineTo(originX + dir * 560, floorY + 26);
    ctx.lineTo(originX + dir * 48, floorY + 26);
    ctx.closePath();
    ctx.fill();

    // Tighter inner bright core shaft
    const coreGrad = ctx.createLinearGradient(originX, originY, targetX - dir * 40, floorY - 20);
    coreGrad.addColorStop(0, 'rgba(240, 250, 255, 0.22)');
    coreGrad.addColorStop(0.45, 'rgba(205, 232, 255, 0.09)');
    coreGrad.addColorStop(1, 'rgba(180, 220, 255, 0)');

    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.moveTo(originX - dir * 16, originY + 10);
    ctx.lineTo(originX + dir * 22, originY - 6);
    ctx.lineTo(originX + dir * 440, floorY + 8);
    ctx.lineTo(originX + dir * 165, floorY + 8);
    ctx.closePath();
    ctx.fill();
  };

  paintTowerBeam(198, 170, 1);
  paintTowerBeam(1082, 170, -1);

  ctx.restore();
}

function drawBleacherSpectator(
  ctx: CanvasRenderingContext2D,
  s: BleacherSpectator,
  animTime: number,
  cheerAmp: number
): void {
  const sway = Math.sin(animTime * 2.1 + s.phase) * 1.1;
  const bounce =
    cheerAmp > 0.01
      ? Math.abs(Math.sin(animTime * 8.4 + s.phase)) * 4.5 * cheerAmp
      : Math.sin(animTime * 1.6 + s.phase) * 0.4;

  ctx.save();
  ctx.translate(s.x + sway, s.y - bounce);
  ctx.scale(s.scale, s.scale);

  const torsoH = s.seated ? 16 : 22;
  // Arms raised when cheering
  if (cheerAmp > 0.15) {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, -12);
    ctx.lineTo(-10, -24 - cheerAmp * 4);
    ctx.moveTo(6, -12);
    ctx.lineTo(10, -24 - cheerAmp * 4);
    ctx.stroke();

    ctx.strokeStyle = s.shirt;
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }

  // Torso jacket
  ctx.fillStyle = s.shirt;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-7.5, -16, 15, torsoH, 4);
  ctx.fill();
  ctx.stroke();

  // Jacket side shadow
  ctx.fillStyle = s.shirtShade;
  ctx.fillRect(2, -14, 4.5, torsoH - 3);

  // Head
  ctx.fillStyle = '#F2D8C4';
  ctx.beginPath();
  ctx.arc(0, -22, 5.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair cap
  ctx.fillStyle = s.hair;
  ctx.beginPath();
  ctx.arc(0, -23.4, 5.6, Math.PI * 0.92, Math.PI * 2.08);
  ctx.closePath();
  ctx.fill();
  if (s.hairStyle === 1) {
    ctx.fillRect(-5.6, -23, 2.5, 7);
    ctx.fillRect(3.1, -23, 2.5, 7);
  }

  ctx.restore();
}

/**
 * Live Layer (60Hz, Zero-GC):
 * Animated shooting stars streaking across the upper night sky, gentle Big Dipper & sky twinkle,
 * cheering anime spectators behind the 3-wing concrete stadium pipe railings, and the elevated
 * digital scoreboard mounted cleanly on the back concrete wall.
 */
export function drawHoshizoraLiveLayer(
  ctx: CanvasRenderingContext2D,
  W: number,
  animTime: number,
  cheerTimer: number,
  board: Readonly<MatchBoardState> = DEFAULT_MATCH_BOARD_STATE
): void {
  const safeTime = Number.isFinite(animTime) ? animTime : 0;
  const cheerAmp = Number.isFinite(cheerTimer) && cheerTimer > 0 ? Math.min(1, cheerTimer / 1.2) : 0;

  // 1. Animated Shooting Stars streaking across the upper night sky
  ctx.save();
  for (let i = 0; i < SHOOTING_STARS.length; i++) {
    const st = SHOOTING_STARS[i];
    const cycle = ((safeTime + st.offset) % st.period + st.period) % st.period;
    if (cycle > st.duration) continue;

    const p = cycle / st.duration;
    const alpha = Math.sin(p * Math.PI);
    const headX = st.startX + st.dx * p;
    const headY = st.startY + st.dy * p;
    const dist = Math.hypot(st.dx, st.dy);
    const ux = st.dx / dist;
    const uy = st.dy / dist;
    const curTail = st.tailLen * (0.45 + 0.55 * Math.sin(p * Math.PI));
    const tailX = headX - ux * curTail;
    const tailY = headY - uy * curTail;

    const trailGrad = ctx.createLinearGradient(headX, headY, tailX, tailY);
    trailGrad.addColorStop(0, `rgba(255, 255, 255, ${(0.95 * alpha).toFixed(3)})`);
    trailGrad.addColorStop(0.28, `rgba(176, 224, 255, ${(0.62 * alpha).toFixed(3)})`);
    trailGrad.addColorStop(1, 'rgba(130, 190, 255, 0)');

    ctx.strokeStyle = trailGrad;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(headX, headY);
    ctx.lineTo(tailX, tailY);
    ctx.stroke();

    drawFourPointStar(ctx, headX, headY, 4.8 * alpha, 1.3 * alpha, '#FFFFFF', alpha);
  }
  ctx.restore();

  // 2. Gentle Constellation & Sky Sparkle Twinkle
  for (let i = 0; i < BIG_DIPPER.length; i++) {
    const n = BIG_DIPPER[i];
    const pulse = 0.5 + 0.5 * Math.sin(safeTime * 2.4 + n.phase);
    const r = n.size * (0.95 + pulse * 0.48);
    drawFourPointStar(ctx, n.x, n.y, r, r * 0.22, '#FFFCE6', 0.35 + pulse * 0.55);
  }
  for (let i = 0; i < SKY_SPARKLES.length; i++) {
    const sp = SKY_SPARKLES[i];
    const pulse = 0.5 + 0.5 * Math.sin(safeTime * sp.speed + sp.phase);
    const r = sp.size * (0.85 + pulse * 0.52);
    drawFourPointStar(ctx, sp.x, sp.y, r, r * 0.22, sp.color, 0.25 + pulse * 0.55);
  }

  // 3. Cheering Anime Spectators on the 3-wing bleachers behind steel pipe railings
  if (!isLegacyBakedCrowdSuppressed()) {
    for (let i = 0; i < BLEACHER_SPECTATORS.length; i++) {
      drawBleacherSpectator(ctx, BLEACHER_SPECTATORS[i], safeTime, cheerAmp);
    }
  }

  // Foreground steel pipe railings drawn over spectators' lower bodies
  paintBalconyRailing(ctx, -40, 320, 324, 346, '#6A7990', '#A4B8D4', 12);
  paintBalconyRailing(ctx, 396, 884, 322, 344, '#6A7990', '#A4B8D4', 12);
  paintBalconyRailing(ctx, 960, W + 40, 324, 346, '#6A7990', '#A4B8D4', 12);

  // 4. Elevated Digital Scoreboard mounted cleanly on back concrete wall (clear of benches)
  drawElevatedDigitalBoard25d(ctx, 742, 396, 134, 48, board, '#FFE885', '#172042', 'HOSHIZORA');
}
