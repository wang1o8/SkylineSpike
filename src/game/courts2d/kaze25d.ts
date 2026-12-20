import {
  DEFAULT_MATCH_BOARD_STATE,
  SUNLIT_GYM_LAYOUT,
  paintPerspectiveCourtLines,
  type MatchBoardState,
} from '../sunlitGym25d';
import {
  OUTLINE,
  isLegacyBakedCrowdSuppressed,
  paintAnimeCloud,
  paintBalconyRailing,
  paintChainLinkSpan,
  paintCompactCourtFlipBoard,
  paintSoftGlow,
} from './shared25d';

// Procedural 2.5D Anime Coastal Volleyball Court for Kaze Seaside Club ('kaze').
// 100% Canvas 2D vector/gradient rendering: zero external images, zero ctx.shadowBlur, Zero-GC live pass.

const FLAGPOLE_XS = [194, 282, 1002, 1088] as const;
const FLAGPOLE_TOP_Y = 186;
const OCEAN_HORIZON_Y = 325;

interface OceanGlint {
  x: number;
  y: number;
  w: number;
  speed: number;
  phase: number;
  star: boolean;
}

const OCEAN_GLINTS: readonly OceanGlint[] = [
  { x: 548, y: 332, w: 22, speed: 2.3, phase: 0.2, star: true },
  { x: 574, y: 336, w: 28, speed: 1.9, phase: 1.1, star: false },
  { x: 526, y: 342, w: 18, speed: 2.6, phase: 2.4, star: false },
  { x: 562, y: 346, w: 34, speed: 2.1, phase: 0.7, star: true },
  { x: 598, y: 350, w: 20, speed: 2.8, phase: 3.5, star: false },
  { x: 540, y: 356, w: 30, speed: 1.7, phase: 1.8, star: false },
  { x: 578, y: 362, w: 36, speed: 2.4, phase: 4.1, star: true },
  { x: 514, y: 368, w: 22, speed: 2.0, phase: 2.9, star: false },
  { x: 556, y: 374, w: 40, speed: 1.8, phase: 0.4, star: true },
  { x: 612, y: 378, w: 24, speed: 2.5, phase: 5.0, star: false },
  { x: 534, y: 386, w: 34, speed: 2.2, phase: 1.5, star: false },
  { x: 586, y: 392, w: 30, speed: 1.6, phase: 3.2, star: true },
  { x: 560, y: 402, w: 42, speed: 2.0, phase: 2.1, star: false },
  { x: 472, y: 352, w: 16, speed: 1.9, phase: 4.4, star: false },
  { x: 438, y: 366, w: 18, speed: 2.3, phase: 0.9, star: false },
  { x: 382, y: 358, w: 16, speed: 2.1, phase: 3.7, star: false },
  { x: 326, y: 372, w: 20, speed: 1.8, phase: 5.2, star: false },
  { x: 268, y: 382, w: 22, speed: 2.4, phase: 1.3, star: false },
  { x: 644, y: 348, w: 16, speed: 2.2, phase: 2.7, star: false },
  { x: 676, y: 364, w: 18, speed: 1.7, phase: 4.8, star: false },
  { x: 492, y: 398, w: 26, speed: 2.5, phase: 0.5, star: false },
  { x: 628, y: 406, w: 24, speed: 1.9, phase: 3.9, star: false },
  { x: 352, y: 408, w: 24, speed: 2.0, phase: 2.2, star: false },
  { x: 420, y: 416, w: 26, speed: 1.8, phase: 5.6, star: false },
] as const;

interface SeagullConfig {
  baseX: number;
  baseY: number;
  scale: number;
  speedX: number;
  flapSpeed: number;
  bobAmp: number;
  phase: number;
  facing: 1 | -1;
}

const SEAGULLS: readonly SeagullConfig[] = [
  {
    baseX: 366,
    baseY: 146,
    scale: 1.0,
    speedX: 14,
    flapSpeed: 3.2,
    bobAmp: 7,
    phase: 0.4,
    facing: 1,
  },
  {
    baseX: 932,
    baseY: 132,
    scale: 0.88,
    speedX: -12,
    flapSpeed: 2.9,
    bobAmp: 6,
    phase: 2.1,
    facing: -1,
  },
  {
    baseX: 486,
    baseY: 236,
    scale: 0.58,
    speedX: 9,
    flapSpeed: 3.6,
    bobAmp: 4.5,
    phase: 4.3,
    facing: 1,
  },
] as const;

interface CoastalSpectator {
  x: number;
  y: number;
  scale: number;
  shirt: string;
  shirtShade: string;
  hair: string;
  seated?: boolean;
  armsUp?: boolean;
  prop?: 'megaphone' | 'flag' | 'none';
}

const LEFT_DECK_SPECTATORS: readonly CoastalSpectator[] = [
  { x: 68, y: 334, scale: 0.86, shirt: '#4B5B6E', shirtShade: '#354354', hair: '#2F2729' },
  { x: 92, y: 334, scale: 0.82, shirt: '#6C7A8E', shirtShade: '#505D70', hair: '#4B342C' },
  { x: 112, y: 334, scale: 0.86, shirt: '#476A8F', shirtShade: '#324F6E', hair: '#2A2528' },
  { x: 134, y: 334, scale: 0.85, shirt: '#D7E7F5', shirtShade: '#ADC7DD', hair: '#3B2F2D' },
  {
    x: 158,
    y: 334,
    scale: 0.86,
    shirt: '#F5FAFE',
    shirtShade: '#C8D9E8',
    hair: '#32292B',
    armsUp: true,
    prop: 'megaphone',
  },
] as const;

const BLEACHER_SPECTATORS: readonly CoastalSpectator[] = [
  // Top deck under canopy
  { x: 834, y: 332, scale: 0.82, shirt: '#F4F8FC', shirtShade: '#C9D8E6', hair: '#31282B' },
  { x: 868, y: 332, scale: 0.84, shirt: '#4B6B82', shirtShade: '#364F62', hair: '#2C2629' },
  { x: 900, y: 332, scale: 0.82, shirt: '#F4F8FC', shirtShade: '#C9D8E6', hair: '#45302A' },
  {
    x: 930,
    y: 332,
    scale: 0.82,
    shirt: '#3C4F6B',
    shirtShade: '#2A394F',
    hair: '#292427',
    prop: 'flag',
  },
  // Middle steps
  { x: 766, y: 368, scale: 0.8, shirt: '#5E6E7F', shirtShade: '#445261', hair: '#362D2D', seated: true },
  { x: 814, y: 378, scale: 0.84, shirt: '#D8E3EC', shirtShade: '#B2C3D1', hair: '#3C2D29', seated: true },
  {
    x: 848,
    y: 364,
    scale: 0.86,
    shirt: '#F7FAFD',
    shirtShade: '#CBD9E6',
    hair: '#2E2628',
    armsUp: true,
  },
  { x: 882, y: 378, scale: 0.82, shirt: '#4B6C91', shirtShade: '#36506E', hair: '#3E2E2B', seated: true },
  { x: 912, y: 386, scale: 0.8, shirt: '#F4F8FC', shirtShade: '#CBD8E4', hair: '#2B2428', seated: true },
  { x: 938, y: 368, scale: 0.78, shirt: '#7E6466', shirtShade: '#604A4C', hair: '#3A2C2B', seated: true },
  { x: 960, y: 368, scale: 0.78, shirt: '#52657A', shirtShade: '#3C4B5C', hair: '#2E262A', seated: true },
  // Lower steps
  {
    x: 872,
    y: 406,
    scale: 0.82,
    shirt: '#F7FAFD',
    shirtShade: '#C8D8E6',
    hair: '#4A342C',
    armsUp: true,
  },
  { x: 896, y: 406, scale: 0.82, shirt: '#44628A', shirtShade: '#304766', hair: '#2D2629', seated: true },
  { x: 934, y: 410, scale: 0.8, shirt: '#6A7688', shirtShade: '#4F5A6A', hair: '#372B2B', seated: true },
  { x: 956, y: 410, scale: 0.8, shirt: '#8C6264', shirtShade: '#6D4A4C', hair: '#2E2528', seated: true },
] as const;

const RIGHT_DECK_SPECTATORS: readonly CoastalSpectator[] = [
  { x: 1020, y: 334, scale: 0.8, shirt: '#F4F8FC', shirtShade: '#C7D6E4', hair: '#2E272B' },
  {
    x: 1054,
    y: 334,
    scale: 0.86,
    shirt: '#8C6C5C',
    shirtShade: '#6E5244',
    hair: '#5A4A44',
    armsUp: true,
    prop: 'megaphone',
  },
  { x: 1164, y: 334, scale: 0.85, shirt: '#3B4D66', shirtShade: '#2A374A', hair: '#2D2629' },
  { x: 1188, y: 334, scale: 0.86, shirt: '#687C91', shirtShade: '#4E5F72', hair: '#382C2A' },
  { x: 1212, y: 334, scale: 0.84, shirt: '#A8947A', shirtShade: '#88745E', hair: '#45332B' },
  { x: 1236, y: 334, scale: 0.86, shirt: '#38485E', shirtShade: '#263242', hair: '#2B2428' },
] as const;

function drawSailboat(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Subtle water reflection
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.beginPath();
  ctx.moveTo(-12, 4);
  ctx.lineTo(13, 4);
  ctx.lineTo(5, 18);
  ctx.lineTo(-4, 18);
  ctx.closePath();
  ctx.fill();

  // Mast
  ctx.strokeStyle = '#6A8396';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -34);
  ctx.stroke();

  // Foresail (jib)
  ctx.fillStyle = '#F7FBFF';
  ctx.beginPath();
  ctx.moveTo(-1, -31);
  ctx.lineTo(-12, -3);
  ctx.lineTo(-1, -3);
  ctx.closePath();
  ctx.fill();

  // Mainsail (sunlit + shaded fold)
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(1, -34);
  ctx.quadraticCurveTo(11, -18, 12, -3);
  ctx.lineTo(1, -3);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(176, 206, 226, 0.45)';
  ctx.beginPath();
  ctx.moveTo(1, -34);
  ctx.lineTo(5, -3);
  ctx.lineTo(1, -3);
  ctx.closePath();
  ctx.fill();

  // Crisp hull
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#4B697E';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-13, -1);
  ctx.lineTo(13, -1);
  ctx.lineTo(9, 4);
  ctx.lineTo(-10, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#336285';
  ctx.fillRect(-10, 2, 19, 2);

  ctx.restore();
}

function drawLifebuoy(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Soft cast shadow on seawall
  ctx.fillStyle = 'rgba(42, 62, 76, 0.24)';
  ctx.beginPath();
  ctx.arc(3, 5, r + 1, 0, Math.PI * 2);
  ctx.fill();

  // Outer orange ring
  ctx.fillStyle = '#E85C3A';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Subtle sunlit highlight arc
  ctx.strokeStyle = 'rgba(255, 204, 174, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, r - 3.2, -Math.PI * 0.85, -Math.PI * 0.15);
  ctx.stroke();

  // 4 reflective white maritime stripes
  ctx.fillStyle = '#F9FBFC';
  const stripeAngles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
  for (let i = 0; i < stripeAngles.length; i++) {
    const a = stripeAngles[i];
    ctx.save();
    ctx.rotate(a);
    ctx.fillRect(r * 0.44, -3.2, r * 0.55, 6.4);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 0.9;
    ctx.strokeRect(r * 0.44, -3.2, r * 0.55, 6.4);
    ctx.restore();
  }

  // Inner cutout hole showing pale seawall/rail behind
  ctx.fillStyle = '#CFE0EA';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.46, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Grab rope loops
  ctx.strokeStyle = '#EDE4D2';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, r + 2.2, 0.35, 1.2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r + 2.2, 1.9, 2.75);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r + 2.2, 3.5, 4.35);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r + 2.2, 5.05, 5.9);
  ctx.stroke();

  ctx.restore();
}

function drawCoastalSpectator(ctx: CanvasRenderingContext2D, sp: CoastalSpectator): void {
  ctx.save();
  ctx.translate(sp.x, sp.y);
  ctx.scale(sp.scale, sp.scale);

  const legTop = sp.seated ? -18 : -26;
  const torsoTop = sp.seated ? -42 : -50;
  const headY = torsoTop - 10;

  // Legs / skirt
  ctx.fillStyle = '#334257';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.3;
  if (sp.seated) {
    ctx.beginPath();
    ctx.roundRect(-7, legTop, 14, 15, 3);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillRect(-6, legTop, 5, 25);
    ctx.fillRect(1, legTop, 5, 25);
    ctx.strokeRect(-6, legTop, 5, 25);
    ctx.strokeRect(1, legTop, 5, 25);
  }

  // Torso
  ctx.fillStyle = sp.shirt;
  ctx.beginPath();
  ctx.roundRect(-8, torsoTop, 16, 25, 4);
  ctx.fill();
  ctx.stroke();

  // Right-side shading on shirt
  ctx.fillStyle = sp.shirtShade;
  ctx.beginPath();
  ctx.roundRect(1, torsoTop + 2, 6, 21, 2);
  ctx.fill();

  // Arms
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.3;
  ctx.fillStyle = sp.shirt;
  if (sp.armsUp) {
    ctx.beginPath();
    ctx.roundRect(-13, torsoTop - 11, 5, 16, 2);
    ctx.roundRect(8, torsoTop - 13, 5, 17, 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.roundRect(-11, torsoTop + 2, 4, 16, 2);
    ctx.roundRect(7, torsoTop + 2, 4, 16, 2);
    ctx.fill();
    ctx.stroke();
  }

  // Optional cheering prop
  if (sp.prop === 'megaphone') {
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(11, torsoTop - 12);
    ctx.lineTo(22, torsoTop - 20);
    ctx.lineTo(17, torsoTop - 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (sp.prop === 'flag') {
    ctx.strokeStyle = '#5B4C48';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(11, torsoTop + 8);
    ctx.lineTo(15, torsoTop - 14);
    ctx.stroke();

    ctx.fillStyle = '#E05248';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(15, torsoTop - 14);
    ctx.lineTo(28, torsoTop - 10);
    ctx.lineTo(14, torsoTop - 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Head
  ctx.fillStyle = '#F7DFC9';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(0, headY, 6.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair cap
  ctx.fillStyle = sp.hair;
  ctx.beginPath();
  ctx.arc(0, headY - 1.2, 7.2, Math.PI * 0.95, Math.PI * 2.08);
  ctx.lineTo(6.5, headY + 2);
  ctx.quadraticCurveTo(0, headY - 2, -6.5, headY + 2);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawFoliageCluster(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number
): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Deep shadow leaf mass
  ctx.fillStyle = '#3D7856';
  ctx.beginPath();
  ctx.arc(-rx * 0.38, ry * 0.14, rx * 0.44, 0, Math.PI * 2);
  ctx.arc(rx * 0.34, ry * 0.16, rx * 0.42, 0, Math.PI * 2);
  ctx.arc(0, -ry * 0.08, rx * 0.5, 0, Math.PI * 2);
  ctx.fill();

  // Mid sunlit green leaves
  ctx.fillStyle = '#5A9D68';
  ctx.beginPath();
  ctx.arc(-rx * 0.3, -ry * 0.04, rx * 0.38, 0, Math.PI * 2);
  ctx.arc(rx * 0.26, 0, rx * 0.36, 0, Math.PI * 2);
  ctx.arc(0, -ry * 0.22, rx * 0.42, 0, Math.PI * 2);
  ctx.fill();

  // Warm summer top highlight
  ctx.fillStyle = '#84C178';
  ctx.beginPath();
  ctx.arc(-rx * 0.16, -ry * 0.26, rx * 0.25, 0, Math.PI * 2);
  ctx.arc(rx * 0.18, -ry * 0.2, rx * 0.22, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawVolleyballCart(ctx: CanvasRenderingContext2D, cx: number, baseY: number): void {
  ctx.save();
  ctx.translate(cx, baseY);

  // Soft ground shadow
  ctx.fillStyle = 'rgba(84, 64, 42, 0.22)';
  ctx.beginPath();
  ctx.ellipse(2, 2, 24, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tubular aluminum frame legs & wheels
  ctx.strokeStyle = '#738798';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-16, -38);
  ctx.lineTo(-16, -3);
  ctx.moveTo(16, -38);
  ctx.lineTo(16, -3);
  ctx.moveTo(-16, -12);
  ctx.lineTo(16, -12);
  ctx.stroke();

  ctx.fillStyle = '#3A4652';
  ctx.beginPath();
  ctx.arc(-16, -2, 3, 0, Math.PI * 2);
  ctx.arc(16, -2, 3, 0, Math.PI * 2);
  ctx.fill();

  // Volleyballs peeking out of top
  const ballXs = [-9, 0, 9];
  for (let i = 0; i < ballXs.length; i++) {
    const bx = ballXs[i];
    const by = i === 1 ? -43 : -41;
    ctx.fillStyle = '#F7DC5B';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(bx, by, 7.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#3B78C4';
    ctx.beginPath();
    ctx.arc(bx, by, 7.2, -0.5, 0.85);
    ctx.lineTo(bx, by);
    ctx.closePath();
    ctx.fill();
  }

  // Royal-blue canvas ball hamper
  const basketGrad = ctx.createLinearGradient(-18, -38, 18, -14);
  basketGrad.addColorStop(0, '#5089CF');
  basketGrad.addColorStop(1, '#3362A3');
  ctx.fillStyle = basketGrad;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-18, -39, 36, 25, 3);
  ctx.fill();
  ctx.stroke();

  // Top rim strip
  ctx.fillStyle = '#2B538C';
  ctx.fillRect(-18, -39, 36, 4);

  ctx.restore();
}

function drawWaterCooler(ctx: CanvasRenderingContext2D, cx: number, baseY: number): void {
  ctx.save();
  ctx.translate(cx, baseY);

  // Ground shadow
  ctx.fillStyle = 'rgba(84, 64, 42, 0.22)';
  ctx.beginPath();
  ctx.ellipse(6, 2, 26, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Folding aluminum stand
  ctx.fillStyle = '#CED9E2';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.4;
  ctx.fillRect(-13, -30, 26, 4);
  ctx.strokeRect(-13, -30, 26, 4);

  ctx.strokeStyle = '#7E91A0';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-11, -26);
  ctx.lineTo(-11, -1);
  ctx.moveTo(11, -26);
  ctx.lineTo(11, -1);
  ctx.moveTo(-11, -10);
  ctx.lineTo(11, -10);
  ctx.stroke();

  // Cylindrical cobalt-blue water jug
  const jugGrad = ctx.createLinearGradient(-12, -62, 12, -30);
  jugGrad.addColorStop(0, '#629CE0');
  jugGrad.addColorStop(0.55, '#3E79BF');
  jugGrad.addColorStop(1, '#2D5A94');
  ctx.fillStyle = jugGrad;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-12, -59, 24, 29, 4);
  ctx.fill();
  ctx.stroke();

  // White snap lid
  ctx.fillStyle = '#F7FBFF';
  ctx.beginPath();
  ctx.roundRect(-13, -64, 26, 7, 3);
  ctx.fill();
  ctx.stroke();

  // Specular highlight stripe
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.fillRect(-8, -56, 4, 23);

  // Spigot nozzle
  ctx.fillStyle = '#F2F6FA';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.1;
  ctx.fillRect(-2.5, -38, 5, 5);
  ctx.strokeRect(-2.5, -38, 5, 5);

  // Small blue cup bucket on the right
  ctx.fillStyle = '#6FA7CE';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(15, -16);
  ctx.lineTo(27, -16);
  ctx.lineTo(25, -1);
  ctx.lineTo(17, -1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#B8DFF5';
  ctx.fillRect(15, -16, 12, 3);

  ctx.restore();
}

function drawFlagpole(ctx: CanvasRenderingContext2D, x: number, baseY: number): void {
  // Ground collar
  ctx.fillStyle = '#B5C5D1';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x - 5, baseY - 6, 10, 6, 1.5);
  ctx.fill();
  ctx.stroke();

  // Slender silver-white pole shaft
  const shaftGrad = ctx.createLinearGradient(x - 2.6, 0, x + 2.6, 0);
  shaftGrad.addColorStop(0, '#FFFFFF');
  shaftGrad.addColorStop(0.55, '#DCE7F0');
  shaftGrad.addColorStop(1, '#8FA5B5');
  ctx.fillStyle = shaftGrad;
  ctx.fillRect(x - 2.3, FLAGPOLE_TOP_Y, 4.6, baseY - FLAGPOLE_TOP_Y - 6);

  ctx.strokeStyle = 'rgba(58, 42, 42, 0.65)';
  ctx.lineWidth = 1.1;
  ctx.strokeRect(x - 2.3, FLAGPOLE_TOP_Y, 4.6, baseY - FLAGPOLE_TOP_Y - 6);

  // Finial sphere atop pole
  ctx.fillStyle = '#F5FAFD';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(x, FLAGPOLE_TOP_Y - 2, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawSponsorBoards(ctx: CanvasRenderingContext2D, horizonY: number): void {
  // Far-left angled navy & white coastal sponsor boards
  ctx.save();
  // Board 1 (far-left navy)
  ctx.fillStyle = '#3E6CA3';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-26, horizonY + 12);
  ctx.lineTo(54, horizonY - 12);
  ctx.lineTo(66, horizonY + 26);
  ctx.lineTo(-14, horizonY + 54);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-14, horizonY + 22);
  ctx.lineTo(44, horizonY + 4);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.font = 'bold 17px "Segoe UI", system-ui, sans-serif';
  ctx.save();
  ctx.translate(22, horizonY + 22);
  ctx.rotate(-0.29);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('KAZE', 0, 0);
  ctx.restore();

  // Board 2 (inner-left crisp white/ice-blue crest board)
  ctx.fillStyle = '#ECF6FB';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(64, horizonY - 14);
  ctx.lineTo(136, horizonY - 34);
  ctx.lineTo(148, horizonY + 4);
  ctx.lineTo(76, horizonY + 24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Coastal wave ribbon & emblem on left white board
  ctx.fillStyle = '#8BC7DD';
  ctx.beginPath();
  ctx.moveTo(72, horizonY + 12);
  ctx.quadraticCurveTo(106, horizonY - 14, 142, horizonY - 8);
  ctx.lineTo(146, horizonY + 3);
  ctx.lineTo(76, horizonY + 22);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#3B7EA1';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(106, horizonY - 8, 10, 0, Math.PI * 2);
  ctx.stroke();

  // Far-right angled white & navy coastal sponsor boards
  // Board 3 (inner-right crisp white/ice-blue board)
  ctx.fillStyle = '#ECF6FB';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(1144, horizonY - 34);
  ctx.lineTo(1216, horizonY - 14);
  ctx.lineTo(1204, horizonY + 24);
  ctx.lineTo(1132, horizonY + 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#8BC7DD';
  ctx.beginPath();
  ctx.moveTo(1134, horizonY - 4);
  ctx.quadraticCurveTo(1172, horizonY - 10, 1208, horizonY + 12);
  ctx.lineTo(1204, horizonY + 22);
  ctx.lineTo(1134, horizonY + 2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#2B5B78';
  ctx.font = 'bold 11.5px "Segoe UI", system-ui, sans-serif';
  ctx.save();
  ctx.translate(1174, horizonY - 6);
  ctx.rotate(0.28);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SEASIDE', 0, 0);
  ctx.restore();

  // Board 4 (far-right navy board)
  ctx.fillStyle = '#3E6CA3';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(1226, horizonY - 12);
  ctx.lineTo(1306, horizonY + 12);
  ctx.lineTo(1294, horizonY + 54);
  ctx.lineTo(1214, horizonY + 26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.font = 'bold 17px "Segoe UI", system-ui, sans-serif';
  ctx.save();
  ctx.translate(1258, horizonY + 22);
  ctx.rotate(0.29);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CLUB', 0, 0);
  ctx.restore();

  ctx.restore();
}

/**
 * Layer 1 (Offscreen Cached):
 * Brilliant summer coastal sky, sculpted cumulus clouds, distant green islands,
 * sparkling turquoise-to-deep-blue ocean expanse, whitecap waves, and crisp white sailboats.
 */
export function paintKazeFarSky(
  ctx: CanvasRenderingContext2D,
  W: number,
  _H: number,
  padX: number,
  padTop: number
): void {
  const fullW = W + padX * 2;

  // 1. Brilliant summer anime coastal sky gradient
  const skyGrad = ctx.createLinearGradient(0, -padTop, 0, OCEAN_HORIZON_Y);
  skyGrad.addColorStop(0, '#3689DF');
  skyGrad.addColorStop(0.28, '#4CA0EC');
  skyGrad.addColorStop(0.58, '#7AC2F6');
  skyGrad.addColorStop(0.84, '#B9E2FB');
  skyGrad.addColorStop(1, '#E6F6FE');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-padX, -padTop, fullW, OCEAN_HORIZON_Y + padTop + 4);

  // Subtle sunlit atmospheric bloom near ocean horizon
  paintSoftGlow(
    ctx,
    566,
    OCEAN_HORIZON_Y - 12,
    360,
    130,
    'rgba(255, 254, 240, 0.55)',
    'rgba(255, 254, 240, 0)'
  );

  // 2. Sculpted towering & floating anime summer cumulus clouds
  // High cirrus wisps
  ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
  ctx.beginPath();
  ctx.ellipse(270, 56, 90, 12, -0.1, 0, Math.PI * 2);
  ctx.ellipse(760, 74, 110, 10, 0.08, 0, Math.PI * 2);
  ctx.ellipse(1040, 48, 86, 11, -0.14, 0, Math.PI * 2);
  ctx.fill();

  // Left towering cumulus bank
  paintAnimeCloud(ctx, 152, 162, 1.55, 1.75, '#FFFFFF', '#C6DFF4');
  paintAnimeCloud(ctx, 118, 224, 1.9, 1.45, '#F9FDFF', '#B7D5EE');
  paintAnimeCloud(ctx, 214, 246, 1.35, 1.15, '#FFFFFF', '#C5DEF2');

  // Mid-left floating & horizon cumulus
  paintAnimeCloud(ctx, 336, 48, 1.15, 0.72, '#FFFFFF', '#C5DFF4');
  paintAnimeCloud(ctx, 434, 266, 1.45, 1.35, '#FFFFFF', '#C7E0F4');
  paintAnimeCloud(ctx, 372, 294, 1.5, 0.9, '#F7FCFF', '#BED9EE');
  paintAnimeCloud(ctx, 526, 298, 1.05, 0.65, '#FFFFFF', '#CCE3F5');

  // Right towering cumulus bank behind school & bleachers
  paintAnimeCloud(ctx, 948, 42, 1.1, 0.7, '#FFFFFF', '#C5DFF4');
  paintAnimeCloud(ctx, 1054, 158, 1.45, 1.7, '#FFFFFF', '#C1DCF2');
  paintAnimeCloud(ctx, 1086, 228, 1.65, 1.35, '#F9FDFF', '#B6D4ED');
  paintAnimeCloud(ctx, 834, 232, 1.4, 1.25, '#FFFFFF', '#C5DFF4');
  paintAnimeCloud(ctx, 764, 286, 1.3, 0.82, '#F7FCFF', '#C0DBEF');

  // 3. Distant green coastal islands along the horizon
  // Far-left lush green headland
  ctx.fillStyle = '#7FB2B2';
  ctx.beginPath();
  ctx.moveTo(86, OCEAN_HORIZON_Y + 2);
  ctx.quadraticCurveTo(174, 288, 232, 286);
  ctx.quadraticCurveTo(286, 284, 332, 308);
  ctx.quadraticCurveTo(352, 314, 366, OCEAN_HORIZON_Y + 2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#5F9986';
  ctx.beginPath();
  ctx.moveTo(118, OCEAN_HORIZON_Y + 2);
  ctx.quadraticCurveTo(192, 295, 246, 296);
  ctx.quadraticCurveTo(290, 297, 326, 314);
  ctx.lineTo(356, OCEAN_HORIZON_Y + 2);
  ctx.closePath();
  ctx.fill();

  // Warm sunlit hillside highlight on left island
  ctx.fillStyle = 'rgba(154, 198, 134, 0.55)';
  ctx.beginPath();
  ctx.moveTo(176, 302);
  ctx.quadraticCurveTo(222, 288, 266, 302);
  ctx.quadraticCurveTo(234, 312, 176, 302);
  ctx.fill();

  // Mid-left misty dome islet
  ctx.fillStyle = '#8BBDC9';
  ctx.beginPath();
  ctx.moveTo(426, OCEAN_HORIZON_Y + 2);
  ctx.quadraticCurveTo(458, 309, 492, OCEAN_HORIZON_Y + 2);
  ctx.closePath();
  ctx.fill();

  // Mid-right misty distant headland
  ctx.fillStyle = '#9BC6D4';
  ctx.beginPath();
  ctx.moveTo(698, OCEAN_HORIZON_Y + 2);
  ctx.quadraticCurveTo(748, 310, 816, OCEAN_HORIZON_Y + 2);
  ctx.closePath();
  ctx.fill();

  // 4. Sparkling turquoise-to-deep-blue ocean expanse (y = 325..474)
  const oceanGrad = ctx.createLinearGradient(0, OCEAN_HORIZON_Y, 0, 444);
  oceanGrad.addColorStop(0, '#3D90C7');
  oceanGrad.addColorStop(0.24, '#3699C9');
  oceanGrad.addColorStop(0.55, '#3CB2CD');
  oceanGrad.addColorStop(0.8, '#66CED5');
  oceanGrad.addColorStop(0.94, '#9FDED9');
  oceanGrad.addColorStop(1, '#DCE8D2');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(-padX, OCEAN_HORIZON_Y, fullW, 122);

  // Sandy beach strip peeking behind the seawall (y = 434..476)
  const beachGrad = ctx.createLinearGradient(0, 434, 0, 476);
  beachGrad.addColorStop(0, '#E9D9B8');
  beachGrad.addColorStop(1, '#DFC89E');
  ctx.fillStyle = beachGrad;
  ctx.fillRect(-padX, 434, fullW, 44);

  // Sun-path bright turquoise shimmer column across the water
  paintSoftGlow(
    ctx,
    566,
    364,
    140,
    58,
    'rgba(235, 254, 255, 0.56)',
    'rgba(140, 232, 245, 0)'
  );

  // Subtle horizontal ocean wave-bands & sunlit ripple strokes
  ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const wy = OCEAN_HORIZON_Y + 6 + t * 94;
    const spread = 24 + t * 72;
    const wx = 566 + Math.sin(i * 2.1) * 18 - spread * 0.5;
    ctx.fillRect(wx, wy, spread, 1.4 + t * 1.1);
  }

  // Breaking whitecap waves & turquoise troughs
  const drawWhitecap = (x1: number, x2: number, y: number, arch: number, thickness: number) => {
    ctx.strokeStyle = 'rgba(30, 128, 158, 0.32)';
    ctx.lineWidth = thickness + 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y + 2);
    ctx.quadraticCurveTo((x1 + x2) * 0.5, y - arch + 2, x2, y + 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(250, 254, 255, 0.82)';
    ctx.lineWidth = thickness;
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.quadraticCurveTo((x1 + x2) * 0.5, y - arch, x2, y);
    ctx.stroke();
  };

  drawWhitecap(208, 336, 392, 4, 2.2);
  drawWhitecap(310, 442, 386, 5, 2.8);
  drawWhitecap(248, 412, 412, 3.5, 2.4);
  drawWhitecap(444, 588, 404, 3, 2.0);
  drawWhitecap(598, 704, 396, 2.5, 1.8);
  drawWhitecap(214, 366, 426, 2.2, 2.6);
  drawWhitecap(412, 574, 428, 2.0, 2.4);

  // 5. Crisp white sailboats on the horizon
  drawSailboat(ctx, 258, 332, 0.42);
  drawSailboat(ctx, 402, 336, 1.0);
  drawSailboat(ctx, 682, 329, 0.52);
}

/**
 * Layer 2a (Offscreen Cached):
 * Left coastal observation deck & pergola canopy, right stepped wooden bleacher terrace
 * with shade canopy + concrete stairs + seaside Japanese school buildings,
 * white concrete seawall & pipe railing with 2 orange-and-white lifebuoys,
 * 4 slender flagpoles, green chain-link side fences, sponsor boards, water cooler,
 * volleyball cart, and sunlit golden-tan beach-sand court floor with regulation lines.
 */
export function paintKazeInterior(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  floorY: number,
  horizonY: number,
  padX: number,
  _padTop: number,
  padBottom: number
): void {
  const fullW = W + padX * 2;

  // =========================================================================
  // 1. FAR-RIGHT SEASIDE JAPANESE SCHOOL BUILDINGS (x = 964 .. W + padX)
  // =========================================================================
  // Distant tan classroom wing
  ctx.fillStyle = '#E5DFCE';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.4;
  ctx.fillRect(968, 256, 62, 80);
  ctx.strokeRect(968, 256, 62, 80);
  ctx.fillStyle = '#92B7C7';
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      ctx.fillRect(975 + col * 16, 268 + row * 24, 11, 14);
    }
  }

  // Mid-right 2-story pale-mint coastal school annex
  ctx.fillStyle = '#CFE6E8';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(1018, 232);
  ctx.lineTo(1062, 200);
  ctx.lineTo(1162, 200);
  ctx.lineTo(1162, 338);
  ctx.lineTo(1018, 338);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gabled roof trim
  ctx.fillStyle = '#7AA9BA';
  ctx.beginPath();
  ctx.moveTo(1012, 234);
  ctx.lineTo(1062, 196);
  ctx.lineTo(1166, 196);
  ctx.lineTo(1166, 204);
  ctx.lineTo(1064, 204);
  ctx.lineTo(1018, 238);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Annex windows
  ctx.fillStyle = '#7DA7BA';
  ctx.strokeStyle = '#536D7E';
  ctx.lineWidth = 1;
  for (let row = 0; row < 2; row++) {
    const wy = 234 + row * 34;
    ctx.fillRect(1036, wy, 12, 18);
    ctx.strokeRect(1036, wy, 12, 18);
    ctx.fillRect(1056, wy, 12, 18);
    ctx.strokeRect(1056, wy, 12, 18);
    ctx.fillRect(1090, wy, 48, 18);
    ctx.strokeRect(1090, wy, 48, 18);
  }

  // Coastal trees tucked between school buildings
  drawFoliageCluster(ctx, 1124, 286, 36, 30);
  drawFoliageCluster(ctx, 1004, 308, 24, 20);

  // Far-right 3-story sunlit Japanese main school building
  const schoolX = 1154;
  ctx.fillStyle = '#EEF3F5';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.8;
  ctx.fillRect(schoolX, 118, W + padX - schoolX, 224);
  ctx.strokeRect(schoolX, 118, W + padX - schoolX, 224);

  // Perspective sloped roof cornice & rooftop safety railing
  ctx.fillStyle = '#DCE6EB';
  ctx.beginPath();
  ctx.moveTo(schoolX - 6, 126);
  ctx.lineTo(W + padX, 74);
  ctx.lineTo(W + padX, 94);
  ctx.lineTo(schoolX - 6, 140);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rooftop pipe rail
  ctx.strokeStyle = '#738C9E';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(schoolX + 2, 118);
  ctx.lineTo(W + padX, 66);
  ctx.moveTo(schoolX + 2, 106);
  ctx.lineTo(W + padX, 54);
  for (let rx = schoolX + 6; rx < W + padX; rx += 18) {
    const t = (rx - schoolX) / 140;
    const ry = 118 - t * 52;
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx, ry - 12);
  }
  ctx.stroke();

  // Horizontal concrete floor bands & crisp blue-tinted classroom windows
  const floorTops = [156, 212, 268];
  for (let f = 0; f < floorTops.length; f++) {
    const fy = floorTops[f];
    ctx.fillStyle = '#C9D6DE';
    ctx.fillRect(schoolX, fy + 34, W + padX - schoolX, 7);

    // 2 classroom window bays visible
    for (let bay = 0; bay < 2; bay++) {
      const bx = schoolX + 16 + bay * 72;
      ctx.fillStyle = '#7AA6BA';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.3;
      ctx.fillRect(bx, fy, 56, 32);
      ctx.strokeRect(bx, fy, 56, 32);

      // Sunlit sky reflection diagonal on glass
      ctx.fillStyle = 'rgba(225, 245, 255, 0.42)';
      ctx.beginPath();
      ctx.moveTo(bx + 2, fy + 2);
      ctx.lineTo(bx + 28, fy + 2);
      ctx.lineTo(bx + 12, fy + 30);
      ctx.lineTo(bx + 2, fy + 30);
      ctx.closePath();
      ctx.fill();

      // White window mullions
      ctx.strokeStyle = '#E8F0F4';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(bx + 19, fy);
      ctx.lineTo(bx + 19, fy + 32);
      ctx.moveTo(bx + 38, fy);
      ctx.lineTo(bx + 38, fy + 32);
      ctx.moveTo(bx, fy + 16);
      ctx.lineTo(bx + 56, fy + 16);
      ctx.stroke();
    }
  }

  // Entrance awning canopy on right school wall
  ctx.fillStyle = '#8FB4C7';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.fillRect(1134, 258, 96, 11);
  ctx.strokeRect(1134, 258, 96, 11);

  // =========================================================================
  // 2. LEFT RAISED WHITE CONCRETE OBSERVATION DECK & PERGOLA CANOPY
  // =========================================================================
  // Lush coastal trees peeking behind far-left edge
  drawFoliageCluster(ctx, 4, 286, 38, 34);
  drawFoliageCluster(ctx, -28, 304, 34, 30);

  // Pergola shade canopy roof & columns (x = -padX .. 160)
  ctx.fillStyle = '#8397A8';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-padX, 206);
  ctx.lineTo(54, 198);
  ctx.lineTo(158, 222);
  ctx.lineTo(158, 232);
  ctx.lineTo(54, 212);
  ctx.lineTo(-padX, 218);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pergola sunlit fascia
  ctx.fillStyle = '#EBF2F6';
  ctx.beginPath();
  ctx.moveTo(-padX, 198);
  ctx.lineTo(54, 192);
  ctx.lineTo(160, 218);
  ctx.lineTo(160, 226);
  ctx.lineTo(54, 202);
  ctx.lineTo(-padX, 208);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pergola concrete columns
  const drawPergolaPillar = (px: number, topY: number, botY: number, w: number) => {
    ctx.fillStyle = '#E5EEF2';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.5;
    ctx.fillRect(px, topY, w, botY - topY);
    ctx.fillStyle = '#BAC9D4';
    ctx.fillRect(px + w * 0.58, topY, w * 0.42, botY - topY);
    ctx.strokeRect(px, topY, w, botY - topY);
  };
  drawPergolaPillar(44, 204, 336, 14);
  drawPergolaPillar(136, 226, 336, 10);

  // Spectators standing on left observation deck (behind railing)
  if (!isLegacyBakedCrowdSuppressed()) {
    for (let i = 0; i < LEFT_DECK_SPECTATORS.length; i++) {
      drawCoastalSpectator(ctx, LEFT_DECK_SPECTATORS[i]);
    }
  }

  // Left observation deck pipe railing
  paintBalconyRailing(ctx, -padX, 216, 306, 336, '#8FA5B5', '#FFFFFF', 11);

  // Left raised concrete observation deck wall
  ctx.fillStyle = '#E6EEF2';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.fillRect(-padX, 336, 220 + padX, 10);
  ctx.strokeRect(-padX, 336, 220 + padX, 10);

  const leftWallGrad = ctx.createLinearGradient(0, 346, 0, 444);
  leftWallGrad.addColorStop(0, '#D4E0E7');
  leftWallGrad.addColorStop(1, '#BAC8D1');
  ctx.fillStyle = leftWallGrad;
  ctx.fillRect(-padX, 346, 216 + padX, 98);
  ctx.strokeRect(-padX, 346, 216 + padX, 98);

  // Subtle concrete shadow under overhang
  ctx.fillStyle = 'rgba(72, 94, 112, 0.22)';
  ctx.fillRect(-padX, 346, 216 + padX, 6);

  // =========================================================================
  // 3. RIGHT RAISED SCHOOL PROMENADE, CONCRETE STAIRS & BLEACHER TERRACE
  // =========================================================================
  // Spectators on right promenade behind railing
  if (!isLegacyBakedCrowdSuppressed()) {
    for (let i = 0; i < RIGHT_DECK_SPECTATORS.length; i++) {
      drawCoastalSpectator(ctx, RIGHT_DECK_SPECTATORS[i]);
    }
  }

  // Right concrete promenade wall & railing (x = 1020 .. W + padX)
  paintBalconyRailing(ctx, 1020, W + padX, 306, 336, '#8FA5B5', '#FFFFFF', 11);

  ctx.fillStyle = '#E6EEF2';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.fillRect(1020, 336, W + padX - 1020, 10);
  ctx.strokeRect(1020, 336, W + padX - 1020, 10);

  const rightWallGrad = ctx.createLinearGradient(0, 346, 0, 444);
  rightWallGrad.addColorStop(0, '#D4E0E7');
  rightWallGrad.addColorStop(1, '#BAC8D1');
  ctx.fillStyle = rightWallGrad;
  ctx.fillRect(1020, 346, W + padX - 1020, 98);
  ctx.strokeRect(1020, 346, W + padX - 1020, 98);

  // Diagonal concrete staircase connecting right promenade to court promenade
  const stairSteps = 8;
  for (let s = 0; s < stairSteps; s++) {
    const t = s / stairSteps;
    const sx = 978 + t * 44;
    const sy = 338 + t * 88;
    const sw = 56;
    const sh = 11;

    ctx.fillStyle = '#E4ECF0';
    ctx.fillRect(sx, sy, sw, 4);
    ctx.fillStyle = '#B8C6D0';
    ctx.fillRect(sx, sy + 4, sw, sh - 4);
    ctx.strokeStyle = 'rgba(58, 42, 42, 0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(sx, sy, sw, sh);
  }

  // Staircase right cheek wall
  ctx.fillStyle = '#CEDBE2';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(1034, 338);
  ctx.lineTo(1082, 426);
  ctx.lineTo(1082, 444);
  ctx.lineTo(1022, 444);
  ctx.lineTo(1022, 346);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // White shade canopy over stepped wooden bleacher terrace (x = 788 .. 968)
  ctx.fillStyle = '#7E93A4';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.fillRect(796, 248, 166, 10);
  ctx.strokeRect(796, 248, 166, 10);

  ctx.fillStyle = '#EDF3F6';
  ctx.beginPath();
  ctx.moveTo(788, 248);
  ctx.lineTo(806, 236);
  ctx.lineTo(954, 236);
  ctx.lineTo(968, 248);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Canopy pillars
  drawPergolaPillar(796, 256, 336, 7);
  drawPergolaPillar(814, 256, 332, 6);
  drawPergolaPillar(938, 256, 332, 6);
  drawPergolaPillar(954, 256, 336, 7);

  // Upper bleacher back railing
  paintBalconyRailing(ctx, 796, 962, 312, 336, '#96ABB9', '#FFFFFF', 10);

  // Stepped wooden bleacher terrace (4 rising sunlit wood tiers)
  const tierCount = 4;
  for (let tier = 0; tier < tierCount; tier++) {
    const ty = 336 + tier * 22;
    const leftX = 774 - tier * 17;
    const rightX = 978 + tier * 10;

    // Warm sunlit honey-wood plank top
    ctx.fillStyle = '#D5A974';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(leftX + 10, ty);
    ctx.lineTo(rightX - 4, ty);
    ctx.lineTo(rightX, ty + 11);
    ctx.lineTo(leftX, ty + 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Plank seam line
    ctx.strokeStyle = 'rgba(122, 82, 46, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(leftX + 5, ty + 5.5);
    ctx.lineTo(rightX - 2, ty + 5.5);
    ctx.stroke();

    // Concrete riser face beneath plank
    ctx.fillStyle = '#CFDCE3';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.3;
    ctx.fillRect(leftX, ty + 11, rightX - leftX, 11);
    ctx.strokeRect(leftX, ty + 11, rightX - leftX, 11);

    // Shadow under bench overhang
    ctx.fillStyle = 'rgba(66, 86, 102, 0.22)';
    ctx.fillRect(leftX + 1, ty + 11, rightX - leftX - 2, 3.5);
  }

  // Left concrete cheek wall of bleacher terrace
  ctx.fillStyle = '#DCE5EA';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(774, 336);
  ctx.lineTo(720, 424);
  ctx.lineTo(720, 444);
  ctx.lineTo(744, 444);
  ctx.lineTo(792, 344);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Spectators seated & standing on wooden bleachers
  if (!isLegacyBakedCrowdSuppressed()) {
    for (let i = 0; i < BLEACHER_SPECTATORS.length; i++) {
      drawCoastalSpectator(ctx, BLEACHER_SPECTATORS[i]);
    }
  }

  // =========================================================================
  // 4. BACK CONCRETE PROMENADE, SEAWALL & COASTAL PIPE RAILING (y = 394..474)
  // =========================================================================
  // Center coastal beach-access concrete walkway (x = 546 .. 718)
  ctx.fillStyle = '#DCE4E7';
  ctx.fillRect(546, 424, 172, horizonY - 424);
  ctx.strokeStyle = 'rgba(92, 110, 124, 0.32)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(546, 448);
  ctx.lineTo(718, 448);
  ctx.moveTo(632, 424);
  ctx.lineTo(632, horizonY);
  ctx.stroke();

  // Draped coastal harbor chain & white bollards across the beach opening
  const bollardXs = [554, 606, 658, 704];
  ctx.strokeStyle = '#6D8292';
  ctx.lineWidth = 1.6;
  for (let b = 0; b < bollardXs.length - 1; b++) {
    const x1 = bollardXs[b];
    const x2 = bollardXs[b + 1];
    ctx.beginPath();
    ctx.moveTo(x1, 408);
    ctx.quadraticCurveTo((x1 + x2) * 0.5, 420, x2, 408);
    ctx.stroke();
  }
  for (let b = 0; b < bollardXs.length; b++) {
    const bx = bollardXs[b];
    ctx.fillStyle = '#EEF4F7';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.2;
    ctx.fillRect(bx - 3, 401, 6, 25);
    ctx.strokeRect(bx - 3, 401, 6, 25);
  }

  // White coastal pipe railings on left & right seawall spans (y = 394..428)
  paintBalconyRailing(ctx, -padX, 548, 396, 428, '#8BA2B2', '#FFFFFF', 12);
  paintBalconyRailing(ctx, 718, W + padX, 396, 428, '#8BA2B2', '#FFFFFF', 12);

  // Low white concrete seawall base (left & right of center opening)
  const drawSeawallSpan = (x1: number, x2: number) => {
    // Top sunlit coping stone
    ctx.fillStyle = '#F2F6F8';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.5;
    ctx.fillRect(x1, 426, x2 - x1, 7);
    ctx.strokeRect(x1, 426, x2 - x1, 7);

    // Main concrete vertical face
    const wallGrad = ctx.createLinearGradient(0, 433, 0, horizonY);
    wallGrad.addColorStop(0, '#C8D6DF');
    wallGrad.addColorStop(1, '#B3C3CE');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(x1, 433, x2 - x1, horizonY - 433);
    ctx.strokeRect(x1, 433, x2 - x1, horizonY - 433);

    // Shadow right under coping ledge
    ctx.fillStyle = 'rgba(62, 84, 102, 0.22)';
    ctx.fillRect(x1, 433, x2 - x1, 5);

    // Concrete expansion joints
    ctx.strokeStyle = 'rgba(72, 92, 108, 0.3)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (let jx = Math.ceil(x1 / 120) * 120; jx < x2; jx += 120) {
      ctx.moveTo(jx, 433);
      ctx.lineTo(jx, horizonY);
    }
    ctx.stroke();
  };

  drawSeawallSpan(-padX, 548);
  drawSeawallSpan(718, W + padX);

  // Concrete step-down lip at center walkway
  ctx.fillStyle = '#E6EEF2';
  ctx.fillRect(548, horizonY - 12, 170, 6);
  ctx.fillStyle = '#BCCBD4';
  ctx.fillRect(548, horizonY - 6, 170, 6);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.3;
  ctx.strokeRect(548, horizonY - 12, 170, 12);

  // 2 iconic orange-and-white maritime lifebuoy rings mounted on the seawall
  drawLifebuoy(ctx, 456, 414, 17);
  drawLifebuoy(ctx, 878, 414, 17);

  // =========================================================================
  // 5. SUNLIT GOLDEN-TAN BEACH-SAND COURT FLOOR (horizonY .. H + padBottom)
  // =========================================================================
  const sandGrad = ctx.createLinearGradient(0, horizonY, 0, H + padBottom);
  sandGrad.addColorStop(0, '#ECD6AB');
  sandGrad.addColorStop(0.28, '#E6CB9A');
  sandGrad.addColorStop(0.65, '#DCBC84');
  sandGrad.addColorStop(1, '#CCA66B');
  ctx.fillStyle = sandGrad;
  ctx.fillRect(-padX, horizonY, fullW, H - horizonY + padBottom);

  // Subtle sunlit sand highlights & organic beach-sand ripples
  ctx.fillStyle = 'rgba(255, 248, 228, 0.22)';
  for (let i = 0; i < 14; i++) {
    const sx = ((i * 197 + 60) % (W + 160)) - 80;
    const sy = horizonY + 18 + ((i * 53) % 210);
    const rx = 56 + (i % 4) * 28;
    const ry = 8 + (i % 3) * 4;
    ctx.beginPath();
    ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft darker sand grain depressions / footprint variation
  ctx.fillStyle = 'rgba(156, 114, 62, 0.13)';
  for (let i = 0; i < 18; i++) {
    const sx = ((i * 163 + 95) % (W + 120)) - 60;
    const sy = horizonY + 26 + ((i * 71) % 220);
    const rx = 42 + (i % 5) * 18;
    const ry = 6 + (i % 3) * 3;
    ctx.beginPath();
    ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine deterministic sand grain speckles
  ctx.fillStyle = 'rgba(146, 108, 60, 0.18)';
  for (let i = 0; i < 90; i++) {
    const gx = ((i * 131 + 29) % (W + 80)) - 40;
    const gy = horizonY + 12 + ((i * 47) % (H - horizonY + 20));
    const gw = 1.6 + (i % 3) * 0.9;
    ctx.fillRect(gx, gy, gw, 1.3);
  }

  // Soft cast shadows along the seawall base & court sides
  const wallShadowGrad = ctx.createLinearGradient(0, horizonY, 0, horizonY + 28);
  wallShadowGrad.addColorStop(0, 'rgba(122, 92, 56, 0.24)');
  wallShadowGrad.addColorStop(1, 'rgba(122, 92, 56, 0)');
  ctx.fillStyle = wallShadowGrad;
  ctx.fillRect(-padX, horizonY, fullW, 28);

  // Diagonal cast sunlight shadows on left & right court wings
  ctx.fillStyle = 'rgba(126, 94, 56, 0.14)';
  ctx.beginPath();
  ctx.moveTo(-padX, horizonY + 52);
  ctx.lineTo(156, horizonY + 4);
  ctx.lineTo(244, horizonY + 58);
  ctx.lineTo(-padX, horizonY + 132);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(W + padX, horizonY + 52);
  ctx.lineTo(1124, horizonY + 4);
  ctx.lineTo(1042, horizonY + 58);
  ctx.lineTo(W + padX, horizonY + 132);
  ctx.closePath();
  ctx.fill();

  // Diagonal flagpole shadows on sand
  ctx.strokeStyle = 'rgba(122, 92, 56, 0.18)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i < FLAGPOLE_XS.length; i++) {
    const fx = FLAGPOLE_XS[i];
    ctx.moveTo(fx, horizonY + 1);
    ctx.lineTo(fx - 38, horizonY + 56);
  }
  ctx.stroke();

  // =========================================================================
  // 6. 4 TALL SLENDER SILVER-WHITE FLAGPOLES (x = 194, 282, 1002, 1088)
  // =========================================================================
  for (let i = 0; i < FLAGPOLE_XS.length; i++) {
    drawFlagpole(ctx, FLAGPOLE_XS[i], horizonY + 2);
  }

  // =========================================================================
  // 7. GREEN CHAIN-LINK SIDE FENCES + BLUE/WHITE CLUB SPONSOR BOARDS
  // =========================================================================
  paintChainLinkSpan(
    ctx,
    -padX,
    144,
    350,
    horizonY,
    '#3E8564',
    'rgba(56, 126, 92, 0.45)',
    76
  );
  paintChainLinkSpan(
    ctx,
    1140,
    W + padX,
    350,
    horizonY,
    '#3E8564',
    'rgba(56, 126, 92, 0.45)',
    76
  );

  drawSponsorBoards(ctx, horizonY);

  // =========================================================================
  // 8. COURT-SIDE PROPS (VOLLEYBALL CART & BLUE WATER COOLER)
  // =========================================================================
  drawVolleyballCart(ctx, 516, horizonY + 3);
  drawWaterCooler(ctx, 762, horizonY + 3);

  // =========================================================================
  // 9. REGULATION PERSPECTIVE COURT LINES (EXACT CONFIG.court ALIGNMENT)
  // =========================================================================
  paintPerspectiveCourtLines(ctx, floorY, 'rgba(255, 250, 236, 0.16)');
}

/**
 * Layer 2b (Offscreen Cached):
 * Bright sunlit coastal atmospheric sheen over the ocean horizon and soft summer light rays.
 */
export function paintKazeBeams(
  ctx: CanvasRenderingContext2D,
  W: number,
  floorY: number
): void {
  ctx.save();

  // Warm sunlit coastal horizon bloom over the ocean bay
  paintSoftGlow(
    ctx,
    566,
    OCEAN_HORIZON_Y + 14,
    420,
    170,
    'rgba(255, 253, 236, 0.22)',
    'rgba(255, 253, 236, 0)'
  );

  // Soft diagonal summer sunbeams slanting across the coastal air
  const beamConfigs = [
    { x0: 290, x1: 455, shift: 165, alpha: 0.085 },
    { x0: 540, x1: 720, shift: 145, alpha: 0.1 },
    { x0: 820, x1: 960, shift: 125, alpha: 0.07 },
  ] as const;

  for (let i = 0; i < beamConfigs.length; i++) {
    const b = beamConfigs[i];
    const grad = ctx.createLinearGradient(b.x0, 0, b.x0 + b.shift, floorY);
    grad.addColorStop(0, `rgba(255, 254, 240, ${b.alpha})`);
    grad.addColorStop(0.55, `rgba(255, 252, 232, ${b.alpha * 0.52})`);
    grad.addColorStop(1, 'rgba(255, 250, 224, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(b.x0, 0);
    ctx.lineTo(b.x1, 0);
    ctx.lineTo(b.x1 + b.shift, floorY);
    ctx.lineTo(b.x0 + b.shift, floorY);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle sunlit sheen across the center sand court
  paintSoftGlow(
    ctx,
    W * 0.5,
    floorY - 30,
    380,
    85,
    'rgba(255, 250, 228, 0.11)',
    'rgba(255, 250, 228, 0)'
  );

  ctx.restore();
}

function drawSeagull(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  flap: number,
  facing: 1 | -1
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * facing, scale);

  const wingLift = flap * 11;

  // Back wing
  ctx.fillStyle = '#D6E6F2';
  ctx.strokeStyle = '#536A7B';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(0, -1);
  ctx.quadraticCurveTo(10, -14 + wingLift * 0.65, 22, -10 + wingLift);
  ctx.quadraticCurveTo(11, -3 + wingLift * 0.35, 4, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Body & tail
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(-12, 2);
  ctx.quadraticCurveTo(0, -3, 12, 1);
  ctx.quadraticCurveTo(2, 6, -12, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Front sweeping wing
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(-2, 0);
  ctx.quadraticCurveTo(-13, -15 - wingLift * 0.7, -25, -11 - wingLift);
  ctx.quadraticCurveTo(-14, -2 - wingLift * 0.3, -4, 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Dark wingtip accents
  ctx.fillStyle = '#4B5F70';
  ctx.beginPath();
  ctx.moveTo(-20, -10 - wingLift * 0.85);
  ctx.lineTo(-25, -11 - wingLift);
  ctx.lineTo(-21, -7 - wingLift * 0.72);
  ctx.closePath();
  ctx.fill();

  // Tiny warm beak
  ctx.fillStyle = '#E09B4B';
  ctx.beginPath();
  ctx.moveTo(11, 0.5);
  ctx.lineTo(15, 2);
  ctx.lineTo(11, 2.5);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawFlutteringFlag(
  ctx: CanvasRenderingContext2D,
  poleX: number,
  topY: number,
  animTime: number,
  phase: number,
  boost: number
): void {
  const flagW = 44;
  const flagH = 26;
  const waveAmp = 3.2 + boost * 2.2;
  const w1 = Math.sin(animTime * 4.4 + phase) * waveAmp;
  const w2 = Math.sin(animTime * 4.4 + phase - 1.35) * (waveAmp * 1.25);

  ctx.save();
  ctx.translate(poleX + 2.2, topY + 2);

  // Main sunlit white flag body
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#536A7B';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(flagW * 0.34, w1 - 2.5, flagW * 0.68, w2 + 3.5, flagW, w2 * 0.85 + 2);
  ctx.lineTo(flagW - 2, flagH + w2 * 0.85 + 1);
  ctx.bezierCurveTo(
    flagW * 0.66,
    flagH + w2 + 3.5,
    flagW * 0.32,
    flagH + w1 - 2.5,
    0,
    flagH
  );
  ctx.closePath();
  ctx.fill();

  // Cool coastal breeze fold shadow
  ctx.fillStyle = 'rgba(176, 206, 228, 0.42)';
  ctx.beginPath();
  ctx.moveTo(flagW * 0.35, w1 * 0.5 + 1);
  ctx.quadraticCurveTo(flagW * 0.54, flagH * 0.5 + w2 * 0.5, flagW * 0.42, flagH + w1 * 0.5 - 1);
  ctx.lineTo(flagW * 0.62, flagH + w2 * 0.6);
  ctx.quadraticCurveTo(flagW * 0.72, flagH * 0.45 + w2 * 0.6, flagW * 0.56, w2 * 0.45 + 2);
  ctx.closePath();
  ctx.fill();

  // Crisp outline
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(flagW * 0.34, w1 - 2.5, flagW * 0.68, w2 + 3.5, flagW, w2 * 0.85 + 2);
  ctx.lineTo(flagW - 2, flagH + w2 * 0.85 + 1);
  ctx.bezierCurveTo(
    flagW * 0.66,
    flagH + w2 + 3.5,
    flagW * 0.32,
    flagH + w1 - 2.5,
    0,
    flagH
  );
  ctx.closePath();
  ctx.stroke();

  ctx.restore();
}

/**
 * Layer 3 (Per-Frame Live Pass, Zero-GC):
 * Sparkling animated ocean water glints, 3 gently gliding white seagulls in the sky,
 * 4 animated fluttering white flags atop the 4 poles, and compact live match flipboard.
 */
export function drawKazeLiveLayer(
  ctx: CanvasRenderingContext2D,
  W: number,
  animTime: number,
  cheerTimer: number,
  board: Readonly<MatchBoardState> = DEFAULT_MATCH_BOARD_STATE
): void {
  const safeTime = Number.isFinite(animTime) ? animTime : 0;
  const cheerBoost = Number.isFinite(cheerTimer) && cheerTimer > 0 ? Math.min(1, cheerTimer) : 0;

  ctx.save();

  // 1. Sparkling animated ocean water glints
  for (let i = 0; i < OCEAN_GLINTS.length; i++) {
    const g = OCEAN_GLINTS[i];
    const pulse = 0.5 + 0.5 * Math.sin(safeTime * g.speed + g.phase);
    const alpha = 0.16 + pulse * 0.68;
    const len = g.w * (0.65 + pulse * 0.45);

    ctx.fillStyle = `rgba(255, 255, 248, ${alpha.toFixed(3)})`;
    ctx.fillRect(g.x - len * 0.5, g.y, len, 1.8);

    if (g.star && pulse > 0.68) {
      const s = 3.2 + (pulse - 0.68) * 9;
      ctx.fillStyle = `rgba(255, 255, 252, ${Math.min(0.92, alpha + 0.18).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(g.x, g.y - s);
      ctx.lineTo(g.x + 1.3, g.y - 1.3);
      ctx.lineTo(g.x + s * 1.4, g.y);
      ctx.lineTo(g.x + 1.3, g.y + 1.3);
      ctx.lineTo(g.x, g.y + s);
      ctx.lineTo(g.x - 1.3, g.y + 1.3);
      ctx.lineTo(g.x - s * 1.4, g.y);
      ctx.lineTo(g.x - 1.3, g.y - 1.3);
      ctx.closePath();
      ctx.fill();
    }
  }

  // 2. 3 gently gliding white seagulls in the coastal sky
  const wrapSpan = W + 160;
  for (let i = 0; i < SEAGULLS.length; i++) {
    const sg = SEAGULLS[i];
    const rawX = sg.baseX + safeTime * sg.speedX;
    const gx = (((rawX + 80) % wrapSpan) + wrapSpan) % wrapSpan - 80;
    const gy = sg.baseY + Math.sin(safeTime * 1.15 + sg.phase) * sg.bobAmp;
    const flap = Math.sin(safeTime * sg.flapSpeed + sg.phase);
    drawSeagull(ctx, gx, gy, sg.scale, flap, sg.facing);
  }

  // 3. 4 animated fluttering white flags atop the 4 flagpoles
  for (let i = 0; i < FLAGPOLE_XS.length; i++) {
    drawFlutteringFlag(
      ctx,
      FLAGPOLE_XS[i],
      FLAGPOLE_TOP_Y,
      safeTime,
      i * 1.15,
      cheerBoost
    );
  }

  ctx.restore();

  // 4. Compact coastal-teal live match flipboard (cleanly placed at x = 804, y = horizonY)
  paintCompactCourtFlipBoard(
    ctx,
    804,
    SUNLIT_GYM_LAYOUT.horizonY,
    board,
    '#2796A8',
    '#1A6D7D'
  );
}
