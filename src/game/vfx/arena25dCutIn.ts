// Procedural Korean Webtoon / Manhwa Cut-in Illustration Renderer (Canvas 2D, zero shadowBlur).
// Uses cel-shading + soft gradient bounce, colored lineart in lit regions, sharp angular anime anatomy,
// windswept hair spikes, and intense glowing eyes with sweeping light streaks.

export type Arena25dAceId = 'nishikawa' | 'akira' | 'celeste';

export interface Arena25dAceProfile {
  readonly id: Arena25dAceId;
  readonly name: string;
  readonly number: number;
  readonly roleLabel: string;
  readonly teamName: string;
  readonly skillTitle: string;
  readonly skillSubtitle: string;
  readonly gender: 'male' | 'female';
  readonly peakSpeedKmh: number;
  readonly peakJumpM: number;
  readonly palette: {
    readonly bgDark: string;
    readonly bgMid: string;
    readonly energyCore: string;
    readonly energyMain: string;
    readonly energyDeep: string;
    readonly inkDark: string;
    readonly coloredLineLit: string;
    readonly skinBase: string;
    readonly skinWarm: string;
    readonly skinShadow: string;
    readonly skinDeepShadow: string;
    readonly hairBase: string;
    readonly hairShade: string;
    readonly hairHighlight: string;
    readonly hairRim: string;
    readonly eyeIris: string;
    readonly eyeGlow: string;
    readonly jerseyMain: string;
    readonly jerseyShade: string;
    readonly jerseyAccent: string;
  };
}

export const ARENA_25D_ACES: readonly Arena25dAceProfile[] = [
  {
    id: 'nishikawa',
    name: 'Nishikawa',
    number: 13,
    roleLabel: 'WS · S+',
    teamName: 'HINATAZAKA',
    skillTitle: 'THUNDER SOVEREIGN',
    skillSubtitle: 'SẤM SÉT ĐỈNH ĐIỂM',
    gender: 'male',
    peakSpeedKmh: 119.12,
    peakJumpM: 3.69,
    palette: {
      bgDark: '#12101F',
      bgMid: '#26213F',
      energyCore: '#FFFDF0',
      energyMain: '#FFD629',
      energyDeep: '#F57C00',
      inkDark: '#16111D',
      coloredLineLit: '#D97B1E',
      skinBase: '#FFE2CC',
      skinWarm: '#FFC4A3',
      skinShadow: '#D1937C',
      skinDeepShadow: '#8B5653',
      hairBase: '#F2C14E',
      hairShade: '#B67725',
      hairHighlight: '#FFF3B0',
      hairRim: '#FFFBEB',
      eyeIris: '#FFB703',
      eyeGlow: '#FFF176',
      jerseyMain: '#1E2333',
      jerseyShade: '#111522',
      jerseyAccent: '#FFD629',
    },
  },
  {
    id: 'akira',
    name: 'Akira',
    number: 1,
    roleLabel: 'WS · S+',
    teamName: 'HINATAZAKA',
    skillTitle: 'CRIMSON ECLIPSE',
    skillSubtitle: 'NHẬT THỰC ĐỎ THẪM',
    gender: 'female',
    peakSpeedKmh: 116.84,
    peakJumpM: 3.54,
    palette: {
      bgDark: '#170914',
      bgMid: '#3B1028',
      energyCore: '#FFF2F6',
      energyMain: '#FF2A5F',
      energyDeep: '#9B0A35',
      inkDark: '#190E1B',
      coloredLineLit: '#E03E6F',
      skinBase: '#FFE6DC',
      skinWarm: '#FFC8BC',
      skinShadow: '#C98A8E',
      skinDeepShadow: '#7D4759',
      hairBase: '#3E2B57',
      hairShade: '#211536',
      hairHighlight: '#9D7AD1',
      hairRim: '#FF7EA5',
      eyeIris: '#FF2A5F',
      eyeGlow: '#FF85A6',
      jerseyMain: '#1D1A2B',
      jerseyShade: '#110F1D',
      jerseyAccent: '#FF2A5F',
    },
  },
  {
    id: 'celeste',
    name: 'Celeste',
    number: 10,
    roleLabel: 'WS · S+',
    teamName: 'HINATAZAKA',
    skillTitle: 'ASTRAL OVERDRIVE',
    skillSubtitle: 'XUNG KÍCH TINH HÀ',
    gender: 'female',
    peakSpeedKmh: 121.45,
    peakJumpM: 3.76,
    palette: {
      bgDark: '#091426',
      bgMid: '#122E56',
      energyCore: '#F2FCFF',
      energyMain: '#38D9FF',
      energyDeep: '#0B63D6',
      inkDark: '#0E1729',
      coloredLineLit: '#22A8E8',
      skinBase: '#FFE8DE',
      skinWarm: '#F9CFC4',
      skinShadow: '#BA93A6',
      skinDeepShadow: '#6A5373',
      hairBase: '#DDE8F8',
      hairShade: '#7B94BE',
      hairHighlight: '#FFFFFF',
      hairRim: '#7EE8FF',
      eyeIris: '#00C8FF',
      eyeGlow: '#9BF2FF',
      jerseyMain: '#162847',
      jerseyShade: '#0C1830',
      jerseyAccent: '#38D9FF',
    },
  },
];

export function getArena25dAce(id: Arena25dAceId): Arena25dAceProfile {
  return ARENA_25D_ACES.find((a) => a.id === id) ?? ARENA_25D_ACES[0];
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

/**
 * Draws a procedural Korean Webtoon / Manhwa Cut-in illustration in 1280x720 virtual space.
 * Supports two presentation modes:
 *  - 'banner': dramatic diagonal slash strip over the live 2.5D match (like an S+ ultimate trigger).
 *  - 'showcase': expanded cinematic hero panel for detailed art inspection.
 */
export function drawWebtoonCutIn(
  ctx: CanvasRenderingContext2D,
  ace: Arena25dAceProfile,
  progress: number,
  clockSec: number,
  mode: 'banner' | 'showcase',
  chromaticEnabled: boolean
): void {
  const p = clamp01(progress);
  if (mode === 'banner' && (p <= 0.001 || p >= 0.999)) return;

  const W = 1280;
  const H = 720;
  const pal = ace.palette;

  // Compute envelope for entry/hold/exit
  let enterT = 1;
  let exitT = 0;
  if (mode === 'banner') {
    enterT = easeOutCubic(clamp01(p / 0.18));
    exitT = p > 0.82 ? easeOutCubic(clamp01((p - 0.82) / 0.18)) : 0;
  } else {
    enterT = easeOutCubic(clamp01(p / 0.16));
    exitT = 0;
  }
  const alpha = mode === 'showcase' ? Math.max(0.95, enterT) : Math.max(0, enterT * (1 - exitT));
  if (alpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = alpha;

  // Subtle dark cinematic dim behind the cut-in banner
  if (mode === 'banner') {
    ctx.fillStyle = `rgba(8, 10, 18, ${(0.56 * alpha).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
  } else {
    ctx.fillStyle = 'rgba(7, 9, 16, 0.72)';
    ctx.fillRect(0, 0, W, H);
  }

  // Diagonal slash panel polygon
  const bandHalfH = mode === 'showcase' ? 250 : 158;
  const centerY = mode === 'showcase' ? H * 0.50 : H * 0.48;
  const skewY = mode === 'showcase' ? -58 : -78;
  const expand = 0.25 + 0.75 * enterT;
  const hh = bandHalfH * expand * (1 - exitT * 0.65);

  const tracePanel = () => {
    ctx.beginPath();
    ctx.moveTo(-40, centerY - hh - skewY);
    ctx.lineTo(W + 40, centerY - hh + skewY);
    ctx.lineTo(W + 40, centerY + hh + skewY);
    ctx.lineTo(-40, centerY + hh - skewY);
    ctx.closePath();
  };

  // Chromatic aberration edge ghost behind the panel border
  if (chromaticEnabled) {
    ctx.save();
    ctx.translate(-5, -2);
    tracePanel();
    ctx.strokeStyle = 'rgba(0, 232, 255, 0.68)';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(5, 2);
    tracePanel();
    ctx.strokeStyle = 'rgba(255, 42, 95, 0.68)';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.restore();
  }

  // Clipped Cut-in Interior
  ctx.save();
  tracePanel();
  ctx.clip();

  // 1. High-contrast Webtoon background gradient
  const bgGrad = ctx.createLinearGradient(0, centerY - hh - 80, W, centerY + hh + 80);
  bgGrad.addColorStop(0, pal.bgDark);
  bgGrad.addColorStop(0.42, pal.bgMid);
  bgGrad.addColorStop(0.75, pal.bgDark);
  bgGrad.addColorStop(1, '#090910');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Diagonal light slash beam across panel
  const beamGrad = ctx.createLinearGradient(220, 0, 1080, H);
  beamGrad.addColorStop(0, 'rgba(255,255,255,0)');
  beamGrad.addColorStop(0.45, pal.energyMain + '38');
  beamGrad.addColorStop(0.54, pal.energyCore + '44');
  beamGrad.addColorStop(0.68, pal.energyDeep + '24');
  beamGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = beamGrad;
  ctx.fillRect(0, 0, W, H);

  // 2. Dynamic directional Webtoon speed lines
  const speedPhase = (clockSec * 14) % 1;
  const lineCount = mode === 'showcase' ? 42 : 30;
  for (let i = 0; i < lineCount; i++) {
    const t = i / lineCount;
    const ly = centerY - hh - 90 + t * (hh * 2 + 180);
    const offsetX = (((i * 197 + speedPhase * 420) % 1500) - 220);
    const len = 180 + ((i * 73) % 280);
    const thick = i % 5 === 0 ? 3.5 : i % 3 === 0 ? 1.8 : 0.9;
    ctx.strokeStyle = i % 4 === 0 ? pal.energyMain + 'AA' : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = thick;
    ctx.beginPath();
    ctx.moveTo(offsetX, ly + 18);
    ctx.lineTo(offsetX + len, ly - 18);
    ctx.stroke();
  }

  // 3. Background Elemental Aura behind character (lightning / crimson slashes / astral rays)
  drawCutInBackgroundElement(ctx, ace, clockSec, centerY, mode);

  // 4. Webtoon Hero Portrait (close-up dynamic angle, slides smoothly from right-center)
  const slideX = mode === 'showcase' ? (1 - enterT) * 90 : (1 - enterT) * 140 - exitT * 120;
  const portraitX = mode === 'showcase' ? W * 0.62 + slideX : W * 0.60 + slideX;
  const portraitY = mode === 'showcase' ? centerY + 34 : centerY + 36;
  const portraitScale = mode === 'showcase' ? 1.24 : 0.96;

  ctx.save();
  ctx.translate(portraitX, portraitY);
  ctx.scale(portraitScale, portraitScale);
  drawWebtoonCharacterPortrait(ctx, ace, clockSec, chromaticEnabled);
  ctx.restore();

  // 5. Foreground crackling sparks & slash ribbons over portrait edge
  drawCutInForegroundEnergy(ctx, ace, clockSec, centerY, mode);

  // 6. Sharp Manhwa Action Typography on the left side
  const textSlide = (1 - enterT) * -110 - exitT * 90;
  ctx.save();
  ctx.translate(78 + textSlide, centerY - (mode === 'showcase' ? 28 : 16));
  ctx.rotate(-0.075);

  // Team & jersey pill-free crisp angular tag
  ctx.fillStyle = pal.energyMain;
  ctx.beginPath();
  ctx.moveTo(0, -64);
  ctx.lineTo(222, -64);
  ctx.lineTo(208, -36);
  ctx.lineTo(-10, -36);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = pal.inkDark;
  ctx.font = '900 17px "Inter", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`#${ace.number} ${ace.name.toUpperCase()} · ${ace.roleLabel}`, 8, -50);

  // Skill main display title with hard comic drop offset
  ctx.font = 'italic 900 54px "Anton", Impact, sans-serif';
  ctx.fillStyle = 'rgba(0,0,0,0.68)';
  ctx.fillText(ace.skillTitle, 5, 16);

  if (chromaticEnabled) {
    ctx.fillStyle = 'rgba(0, 232, 255, 0.55)';
    ctx.fillText(ace.skillTitle, -3, 10);
    ctx.fillStyle = 'rgba(255, 42, 95, 0.55)';
    ctx.fillText(ace.skillTitle, 3, 12);
  }

  const titleGrad = ctx.createLinearGradient(0, -24, 0, 38);
  titleGrad.addColorStop(0, '#FFFFFF');
  titleGrad.addColorStop(0.55, pal.energyCore);
  titleGrad.addColorStop(1, pal.energyMain);
  ctx.fillStyle = titleGrad;
  ctx.fillText(ace.skillTitle, 0, 11);

  // Vietnamese subtitle & velocity badge
  ctx.font = '800 16px "Inter", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.fillText(`${ace.skillSubtitle}  //  ${ace.peakSpeedKmh.toFixed(2)} KM/H`, 2, 50);

  // Accent slash underline
  ctx.fillStyle = pal.energyMain;
  ctx.fillRect(0, 64, 340, 4);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 64, 118, 4);

  ctx.restore();

  ctx.restore(); // end clip

  // 7. Crisp double outer border lines along the diagonal slash
  tracePanel();
  ctx.strokeStyle = pal.inkDark;
  ctx.lineWidth = 10;
  ctx.stroke();

  tracePanel();
  ctx.strokeStyle = pal.energyMain;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Bright inner razor highlight line
  ctx.beginPath();
  ctx.moveTo(-40, centerY - hh - skewY + 6);
  ctx.lineTo(W + 40, centerY - hh + skewY + 6);
  ctx.moveTo(-40, centerY + hh - skewY - 6);
  ctx.lineTo(W + 40, centerY + hh + skewY - 6);
  ctx.strokeStyle = pal.energyCore;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.beginPath();

  ctx.restore();
}

function drawCutInBackgroundElement(
  ctx: CanvasRenderingContext2D,
  ace: Arena25dAceProfile,
  clockSec: number,
  centerY: number,
  mode: 'banner' | 'showcase'
): void {
  const pal = ace.palette;
  const flicker = 0.82 + 0.18 * Math.sin(clockSec * 28);

  if (ace.id === 'nishikawa') {
    // Crackling jagged yellow lightning forks behind the ace
    for (let b = 0; b < 4; b++) {
      const startX = 480 + b * 175;
      const startY = centerY - 240;
      const seed = Math.floor(clockSec * 16) + b * 19;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      let cx = startX;
      let cy = startY;
      for (let s = 0; s < 6; s++) {
        cx += ((Math.sin(seed * 3.1 + s * 7.3) > 0 ? 1 : -1) * (24 + ((s * 17) % 28))) - 18;
        cy += 78;
        ctx.lineTo(cx, cy);
      }
      ctx.strokeStyle = pal.energyDeep;
      ctx.lineWidth = 11;
      ctx.lineJoin = 'miter';
      ctx.stroke();

      ctx.strokeStyle = pal.energyMain;
      ctx.lineWidth = 5.5;
      ctx.stroke();

      ctx.strokeStyle = pal.energyCore;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  } else if (ace.id === 'akira') {
    // Sweeping razor crimson eclipse arcs
    for (let i = 0; i < 3; i++) {
      const yOff = (i - 1) * 76 + Math.sin(clockSec * 8 + i) * 8;
      ctx.beginPath();
      ctx.moveTo(240, centerY + yOff + 85);
      ctx.quadraticCurveTo(720, centerY + yOff - 55, 1280, centerY + yOff - 125);
      ctx.strokeStyle = i === 1 ? pal.energyCore : pal.energyMain;
      ctx.lineWidth = i === 1 ? 6 : 12;
      ctx.stroke();
    }
  } else {
    // Astral radiant starlight cross & geometric shards
    const cx = mode === 'showcase' ? 800 : 760;
    const cy = centerY - 24;
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 + clockSec * 0.55;
      const rOuter = (i % 2 === 0 ? 310 : 185) * flicker;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(ang - 0.03) * rOuter, cy + Math.sin(ang - 0.03) * rOuter);
      ctx.lineTo(cx + Math.cos(ang + 0.03) * rOuter, cy + Math.sin(ang + 0.03) * rOuter);
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? pal.energyMain + '55' : pal.energyCore + '33';
      ctx.fill();
    }
  }
}

function drawCutInForegroundEnergy(
  ctx: CanvasRenderingContext2D,
  ace: Arena25dAceProfile,
  clockSec: number,
  centerY: number,
  mode: 'banner' | 'showcase'
): void {
  const pal = ace.palette;
  const sparkCount = mode === 'showcase' ? 18 : 12;
  for (let i = 0; i < sparkCount; i++) {
    const phase = ((clockSec * 1.9 + i * 0.13) % 1);
    const sx = 320 + phase * 920;
    const sy = centerY - 140 + ((i * 53) % 280) - phase * 65;
    const len = 18 + (i % 4) * 12;
    ctx.strokeStyle = i % 2 === 0 ? pal.energyCore : pal.energyMain;
    ctx.lineWidth = i % 3 === 0 ? 2.6 : 1.5;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - len, sy + len * 0.24);
    ctx.stroke();
  }
}

/**
 * Draws a high-craft Korean Webtoon / Manhwa close-up athletic portrait centered at (0,0).
 * Features: sharp angular jaw, athletic collarbone & sleek sleeveless/collared jersey,
 * Cel-shading + soft gradient skin/hair blend, colored lineart on lit edges,
 * windswept hair locks, and signature glowing eyes with streaming light trails.
 */
function drawWebtoonCharacterPortrait(
  ctx: CanvasRenderingContext2D,
  ace: Arena25dAceProfile,
  clockSec: number,
  chromaticEnabled: boolean
): void {
  const pal = ace.palette;
  const breathY = Math.sin(clockSec * 5.2) * 2.5;
  const windSwing = Math.sin(clockSec * 11.5) * 6;
  const isMale = ace.gender === 'male';

  ctx.save();
  ctx.translate(0, breathY);

  // --- 1. Back Hair Volume (swept dramatically backward) ---
  ctx.beginPath();
  if (ace.id === 'nishikawa') {
    ctx.moveTo(-98, -72);
    ctx.lineTo(-148, -118 + windSwing * 0.4);
    ctx.lineTo(-108, -28);
    ctx.lineTo(-152, 8 + windSwing * 0.6);
    ctx.lineTo(-92, 54);
    ctx.lineTo(118, 42);
    ctx.lineTo(156 + windSwing * 0.7, -24);
    ctx.lineTo(126, -78);
    ctx.lineTo(148 + windSwing * 0.5, -138);
    ctx.lineTo(66, -158);
    ctx.lineTo(-36, -156);
    ctx.closePath();
  } else {
    // Flowing layered wolf-cut / astral back locks
    ctx.moveTo(-104, -84);
    ctx.quadraticCurveTo(-155, -24, -142 + windSwing * 0.5, 86);
    ctx.lineTo(-104, 152);
    ctx.lineTo(132, 146);
    ctx.quadraticCurveTo(186 + windSwing, 44, 152, -72);
    ctx.quadraticCurveTo(124, -158, 12, -162);
    ctx.quadraticCurveTo(-78, -154, -104, -84);
    ctx.closePath();
  }
  const backHairGrad = ctx.createLinearGradient(-120, -150, 140, 120);
  backHairGrad.addColorStop(0, pal.hairBase);
  backHairGrad.addColorStop(0.55, pal.hairShade);
  backHairGrad.addColorStop(1, pal.inkDark);
  ctx.fillStyle = backHairGrad;
  ctx.fill();
  ctx.strokeStyle = pal.inkDark;
  ctx.lineWidth = 3;
  ctx.stroke();

  // --- 2. Athletic Shoulders & Jersey ---
  ctx.beginPath();
  ctx.moveTo(-185, 195);
  ctx.quadraticCurveTo(-154, 118, -76, 98);
  ctx.lineTo(82, 98);
  ctx.quadraticCurveTo(164, 116, 196, 195);
  ctx.closePath();
  const jerseyGrad = ctx.createLinearGradient(-160, 96, 150, 195);
  jerseyGrad.addColorStop(0, pal.jerseyMain);
  jerseyGrad.addColorStop(0.65, pal.jerseyShade);
  jerseyGrad.addColorStop(1, '#090B12');
  ctx.fillStyle = jerseyGrad;
  ctx.fill();

  // Sharp cel-shaded shoulder rim light (top-left spotlight)
  ctx.beginPath();
  ctx.moveTo(-162, 160);
  ctx.quadraticCurveTo(-132, 116, -74, 102);
  ctx.lineTo(-42, 108);
  ctx.quadraticCurveTo(-106, 124, -138, 166);
  ctx.closePath();
  ctx.fillStyle = pal.energyMain + '44';
  ctx.fill();

  // Sleek jersey V-collar / asymmetric accent trim
  ctx.beginPath();
  ctx.moveTo(-54, 100);
  ctx.lineTo(-4, 162);
  ctx.lineTo(54, 100);
  ctx.lineTo(74, 106);
  ctx.lineTo(-4, 180);
  ctx.lineTo(-74, 106);
  ctx.closePath();
  ctx.fillStyle = pal.jerseyAccent;
  ctx.fill();

  // Jersey chest number hint
  ctx.font = 'italic 900 32px "Anton", Impact, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.textAlign = 'center';
  ctx.fillText(String(ace.number), -68, 174);

  // --- 3. Sculpted Neck & Clavicle (Cel + Soft Gradient) ---
  ctx.beginPath();
  ctx.moveTo(-42, 42);
  ctx.lineTo(-48, 116);
  ctx.quadraticCurveTo(-2, 146, 48, 116);
  ctx.lineTo(42, 42);
  ctx.closePath();
  const neckGrad = ctx.createLinearGradient(-44, 48, 46, 130);
  neckGrad.addColorStop(0, pal.skinBase);
  neckGrad.addColorStop(0.58, pal.skinWarm);
  neckGrad.addColorStop(1, pal.skinShadow);
  ctx.fillStyle = neckGrad;
  ctx.fill();

  // Hard cel-shaded chin cast shadow onto neck
  ctx.beginPath();
  ctx.moveTo(-42, 44);
  ctx.lineTo(42, 44);
  ctx.lineTo(40, 84);
  ctx.quadraticCurveTo(4, 102, -38, 76);
  ctx.closePath();
  ctx.fillStyle = pal.skinDeepShadow + 'C8';
  ctx.fill();

  // Athletic sternocleidomastoid muscle & collarbone ink lines
  ctx.strokeStyle = pal.skinDeepShadow;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-26, 76);
  ctx.lineTo(-8, 122);
  ctx.moveTo(28, 78);
  ctx.lineTo(10, 122);
  ctx.moveTo(-62, 118);
  ctx.quadraticCurveTo(-26, 128, -10, 126);
  ctx.moveTo(62, 118);
  ctx.quadraticCurveTo(26, 128, 10, 126);
  ctx.stroke();

  // --- 4. Ear (right/back side of 3/4 view) ---
  ctx.beginPath();
  ctx.moveTo(76, -24);
  ctx.quadraticCurveTo(104, -30, 100, 4);
  ctx.quadraticCurveTo(96, 30, 72, 26);
  ctx.closePath();
  ctx.fillStyle = pal.skinShadow;
  ctx.fill();
  ctx.strokeStyle = pal.inkDark;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // --- 5. Angular Korean Webtoon Face Silhouette (3/4 dynamic turned slightly left) ---
  const traceFace = () => {
    ctx.beginPath();
    ctx.moveTo(-76, -86);
    ctx.lineTo(-82, -16);
    ctx.lineTo(-78, 14);
    ctx.lineTo(isMale ? -24 : -20, isMale ? 68 : 64);
    ctx.quadraticCurveTo(isMale ? -8 : -6, isMale ? 74 : 70, isMale ? 12 : 10, isMale ? 66 : 62);
    ctx.lineTo(68, 22);
    ctx.lineTo(80, -34);
    ctx.lineTo(74, -92);
    ctx.closePath();
  };

  traceFace();
  const faceGrad = ctx.createLinearGradient(-86, -82, 82, 68);
  faceGrad.addColorStop(0, pal.skinBase);
  faceGrad.addColorStop(0.55, pal.skinWarm);
  faceGrad.addColorStop(1, pal.skinShadow);
  ctx.fillStyle = faceGrad;
  ctx.fill();

  // Clip face for crisp cel-shaded shadow planes + soft blush/rim light
  ctx.save();
  traceFace();
  ctx.clip();

  // Dramatic hard cel-shadow on the right cheek & upper forehead under bangs
  ctx.beginPath();
  ctx.moveTo(26, -94);
  ctx.lineTo(92, -94);
  ctx.lineTo(92, 78);
  ctx.lineTo(2, 78);
  ctx.lineTo(38, 24);
  ctx.lineTo(44, -22);
  ctx.closePath();
  ctx.fillStyle = pal.skinShadow + 'B8';
  ctx.fill();

  // Upper eye-socket brow overhang shadow (signature manhwa intensity)
  ctx.beginPath();
  ctx.moveTo(-88, -94);
  ctx.lineTo(86, -94);
  ctx.lineTo(86, -34);
  ctx.quadraticCurveTo(-8, -42, -88, -28);
  ctx.closePath();
  ctx.fillStyle = pal.skinDeepShadow + '55';
  ctx.fill();

  // Soft golden/elemental rim highlight along left cheekbone & jaw
  const rimGrad = ctx.createLinearGradient(-88, -10, -48, 30);
  rimGrad.addColorStop(0, pal.energyCore + 'C0');
  rimGrad.addColorStop(0.5, pal.energyMain + '55');
  rimGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = rimGrad;
  ctx.fillRect(-90, -40, 48, 120);

  ctx.restore(); // end face clip

  // Colored lineart on lit left jaw + crisp dark ink on shaded right jaw
  ctx.beginPath();
  ctx.moveTo(-78, -20);
  ctx.lineTo(-78, 14);
  ctx.lineTo(isMale ? -24 : -20, isMale ? 68 : 64);
  ctx.strokeStyle = pal.coloredLineLit;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(isMale ? -24 : -20, isMale ? 68 : 64);
  ctx.quadraticCurveTo(isMale ? -8 : -6, isMale ? 74 : 70, isMale ? 12 : 10, isMale ? 66 : 62);
  ctx.lineTo(68, 22);
  ctx.lineTo(80, -34);
  ctx.strokeStyle = pal.inkDark;
  ctx.lineWidth = 3.0;
  ctx.stroke();

  // --- 6. Nose & Intense Gritted / Fierce Athletic Expression ---
  // Sharp nose ridge shadow wedge
  ctx.beginPath();
  ctx.moveTo(-26, -14);
  ctx.lineTo(-34, 14);
  ctx.lineTo(-22, 16);
  ctx.closePath();
  ctx.fillStyle = pal.skinShadow;
  ctx.fill();

  ctx.strokeStyle = pal.inkDark;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(-26, -12);
  ctx.lineTo(-33, 13);
  ctx.lineTo(-26, 15);
  ctx.stroke();

  // Determined competitive smirk / grit mouth
  ctx.beginPath();
  ctx.moveTo(-38, 36);
  ctx.quadraticCurveTo(-18, 31, 6, 39);
  ctx.quadraticCurveTo(-12, 46, -34, 42);
  ctx.closePath();
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = pal.inkDark;
  ctx.lineWidth = 2.1;
  ctx.stroke();

  // Lower lip cast shadow tick
  ctx.beginPath();
  ctx.moveTo(-24, 48);
  ctx.lineTo(-10, 48);
  ctx.strokeStyle = pal.skinDeepShadow;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // --- 7. Sharp Webtoon Eyes + Iconic Glowing Eye Light Streaks ---
  drawWebtoonEye(ctx, -46, -18, 0.88, pal, clockSec, true);
  drawWebtoonEye(ctx, 18, -16, 1.0, pal, clockSec, false);

  // Sweeping glowing eye light trails (iconic S+ zone state)
  drawEyeLightStreaks(ctx, -46, -18, 18, -16, pal, clockSec, chromaticEnabled);

  // Sharp angled eyebrows
  ctx.fillStyle = pal.hairShade;
  // Left brow
  ctx.beginPath();
  ctx.moveTo(-72, -38);
  ctx.lineTo(-22, -28);
  ctx.lineTo(-26, -36);
  ctx.lineTo(-70, -45);
  ctx.closePath();
  ctx.fill();
  // Right brow
  ctx.beginPath();
  ctx.moveTo(-6, -27);
  ctx.lineTo(54, -42);
  ctx.lineTo(50, -50);
  ctx.lineTo(-8, -35);
  ctx.closePath();
  ctx.fill();

  // --- 8. Layered Sharp Front Hair & Bangs (Cel + Soft Highlight + Colored Lineart) ---
  drawWebtoonFrontHair(ctx, ace, windSwing);

  ctx.restore();
}

function drawWebtoonEye(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scaleX: number,
  pal: Arena25dAceProfile['palette'],
  clockSec: number,
  isFarEye: boolean
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scaleX, 1);

  // Sclera (slightly shaded cool gray at top for fierce gaze)
  const traceEye = () => {
    ctx.beginPath();
    ctx.moveTo(-24, -4);
    ctx.quadraticCurveTo(-4, -15, 24, -8);
    ctx.lineTo(20, 6);
    ctx.quadraticCurveTo(-2, 12, -20, 5);
    ctx.closePath();
  };
  traceEye();
  const scleraGrad = ctx.createLinearGradient(0, -14, 0, 10);
  scleraGrad.addColorStop(0, '#D4D7E6');
  scleraGrad.addColorStop(0.45, '#FFFFFF');
  scleraGrad.addColorStop(1, '#F6F7FB');
  ctx.fillStyle = scleraGrad;
  ctx.fill();

  // Clip iris inside sclera
  ctx.save();
  traceEye();
  ctx.clip();

  const irisX = isFarEye ? -3 : -4;
  const irisR = 11.5;
  const irisGrad = ctx.createRadialGradient(irisX, 2, 1.5, irisX, -2, irisR);
  irisGrad.addColorStop(0, '#FFFFFF');
  irisGrad.addColorStop(0.32, pal.eyeGlow);
  irisGrad.addColorStop(0.7, pal.eyeIris);
  irisGrad.addColorStop(1, pal.inkDark);
  ctx.fillStyle = irisGrad;
  ctx.beginPath();
  ctx.arc(irisX, 0, irisR, 0, Math.PI * 2);
  ctx.fill();

  // Focused razor-sharp pupil
  ctx.fillStyle = pal.inkDark;
  ctx.beginPath();
  ctx.arc(irisX, 0, 3.6, 0, Math.PI * 2);
  ctx.fill();

  // Luminous iris inner ring pulse
  const pulse = 0.72 + 0.28 * Math.sin(clockSec * 18);
  ctx.strokeStyle = pal.energyCore;
  ctx.globalAlpha = pulse;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(irisX, 0, 6.2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Dual crisp specular highlights
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(irisX - 4.2, -3.6, 2.5, 0, Math.PI * 2);
  ctx.arc(irisX + 4.0, 3.4, 1.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore(); // end sclera clip

  // Bold upper lash line (angled athletic manhwa stroke)
  ctx.beginPath();
  ctx.moveTo(-27, -2);
  ctx.quadraticCurveTo(-5, -17, 27, -9);
  ctx.lineTo(24, -4);
  ctx.quadraticCurveTo(-4, -11, -24, -1);
  ctx.closePath();
  ctx.fillStyle = pal.inkDark;
  ctx.fill();

  // Subtle lower lid & double eyelid crease
  ctx.strokeStyle = pal.inkDark;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-16, 7);
  ctx.quadraticCurveTo(0, 11, 16, 6);
  ctx.stroke();

  ctx.strokeStyle = pal.skinDeepShadow;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-18, -14);
  ctx.quadraticCurveTo(0, -21, 20, -15);
  ctx.stroke();

  ctx.restore();
}

function drawEyeLightStreaks(
  ctx: CanvasRenderingContext2D,
  lx: number,
  ly: number,
  rx: number,
  ry: number,
  pal: Arena25dAceProfile['palette'],
  clockSec: number,
  chromaticEnabled: boolean
): void {
  const pulse = 0.85 + 0.15 * Math.sin(clockSec * 22);
  const drawSingleStreak = (ex: number, ey: number, length: number) => {
    // Wide soft radial flare (no shadowBlur!)
    const flare = ctx.createRadialGradient(ex, ey, 1, ex, ey, 34 * pulse);
    flare.addColorStop(0, pal.energyCore);
    flare.addColorStop(0.28, pal.eyeGlow + 'CC');
    flare.addColorStop(0.65, pal.energyMain + '38');
    flare.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = flare;
    ctx.beginPath();
    ctx.arc(ex, ey, 34 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Sweeping wind-blown light ribbon trailing right-upward
    const traceRibbon = (dx: number, dy: number, width: number) => {
      ctx.beginPath();
      ctx.moveTo(ex - 14 + dx, ey + 2 + dy);
      ctx.quadraticCurveTo(
        ex + length * 0.45 + dx,
        ey - 16 + dy,
        ex + length + dx,
        ey - 44 + dy
      );
      ctx.quadraticCurveTo(
        ex + length * 0.45 + dx,
        ey - 16 + width + dy,
        ex - 14 + dx,
        ey + 2 + width * 0.5 + dy
      );
      ctx.closePath();
    };

    if (chromaticEnabled) {
      traceRibbon(-3, -2, 11);
      ctx.fillStyle = 'rgba(0, 232, 255, 0.42)';
      ctx.fill();
      traceRibbon(3, 2, 11);
      ctx.fillStyle = 'rgba(255, 42, 95, 0.42)';
      ctx.fill();
    }

    const trailGrad = ctx.createLinearGradient(ex - 10, ey, ex + length, ey - 44);
    trailGrad.addColorStop(0, pal.energyCore);
    trailGrad.addColorStop(0.32, pal.energyMain);
    trailGrad.addColorStop(1, 'rgba(255,255,255,0)');
    traceRibbon(0, 0, 12 * pulse);
    ctx.fillStyle = trailGrad;
    ctx.fill();

    // Thin razor core streak
    traceRibbon(0, -1, 4.2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    // Crisp 4-point star glint at iris center
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(ex, ey - 18 * pulse);
    ctx.lineTo(ex + 2.8, ey - 2.8);
    ctx.lineTo(ex + 22 * pulse, ey);
    ctx.lineTo(ex + 2.8, ey + 2.8);
    ctx.lineTo(ex, ey + 16 * pulse);
    ctx.lineTo(ex - 2.8, ey + 2.8);
    ctx.lineTo(ex - 20 * pulse, ey);
    ctx.lineTo(ex - 2.8, ey - 2.8);
    ctx.closePath();
    ctx.fill();
  };

  drawSingleStreak(lx - 2, ly, 168);
  drawSingleStreak(rx - 4, ry, 235);
}

function drawWebtoonFrontHair(
  ctx: CanvasRenderingContext2D,
  ace: Arena25dAceProfile,
  windSwing: number
): void {
  const pal = ace.palette;

  const traceFront = () => {
    ctx.beginPath();
    if (ace.id === 'nishikawa') {
      // Sharp spiked golden crown & athletic bangs
      ctx.moveTo(-108, -68);
      ctx.lineTo(-124, -124 + windSwing * 0.35);
      ctx.lineTo(-74, -148);
      ctx.lineTo(-42, -184 + windSwing * 0.4);
      ctx.lineTo(6, -158);
      ctx.lineTo(54, -188 + windSwing * 0.5);
      ctx.lineTo(86, -144);
      ctx.lineTo(138 + windSwing * 0.6, -126);
      ctx.lineTo(116, -54);
      ctx.lineTo(134 + windSwing * 0.7, 12);
      ctx.lineTo(86, 18);
      ctx.lineTo(78, -56);
      // Spiky forehead bangs dipping between eyes
      ctx.lineTo(52, -16);
      ctx.lineTo(44, -64);
      ctx.lineTo(12, -22);
      ctx.lineTo(2, -74);
      ctx.lineTo(-22, -6);
      ctx.lineTo(-34, -70);
      ctx.lineTo(-64, -22);
      ctx.lineTo(-76, -66);
      ctx.lineTo(-96, -14);
      ctx.closePath();
    } else {
      // Sweeping layered anime wolf-cut / starlight bangs
      ctx.moveTo(-106, -58);
      ctx.quadraticCurveTo(-116, -146, -24, -168);
      ctx.quadraticCurveTo(72, -182, 124 + windSwing * 0.4, -112);
      ctx.quadraticCurveTo(146 + windSwing * 0.6, -26, 122, 66);
      ctx.lineTo(88, 92);
      ctx.quadraticCurveTo(98, 12, 80, -64);
      ctx.lineTo(58, -14);
      ctx.lineTo(46, -68);
      ctx.lineTo(10, -24);
      ctx.lineTo(0, -78);
      ctx.lineTo(-24, -8);
      ctx.lineTo(-38, -74);
      ctx.lineTo(-70, -18);
      ctx.lineTo(-88, 42);
      ctx.lineTo(-106, 20);
      ctx.closePath();
    }
  };

  traceFront();
  const hairGrad = ctx.createLinearGradient(-105, -172, 118, 40);
  hairGrad.addColorStop(0, pal.hairHighlight);
  hairGrad.addColorStop(0.32, pal.hairBase);
  hairGrad.addColorStop(0.76, pal.hairShade);
  hairGrad.addColorStop(1, pal.inkDark);
  ctx.fillStyle = hairGrad;
  ctx.fill();

  // Clip hair for cel-shaded shadow band + sleek anime angel-ring specular ribbon
  ctx.save();
  traceFront();
  ctx.clip();

  // Right-side deep cel shadow
  ctx.beginPath();
  ctx.moveTo(22, -190);
  ctx.lineTo(160, -190);
  ctx.lineTo(160, 120);
  ctx.lineTo(42, 120);
  ctx.lineTo(56, -42);
  ctx.closePath();
  ctx.fillStyle = pal.hairShade + 'AA';
  ctx.fill();

  // Crisp jagged Webtoon hair specular highlight ribbon
  ctx.beginPath();
  ctx.moveTo(-98, -104);
  ctx.lineTo(-68, -118);
  ctx.lineTo(-48, -96);
  ctx.lineTo(-14, -122);
  ctx.lineTo(12, -102);
  ctx.lineTo(48, -120);
  ctx.lineTo(84, -92);
  ctx.lineTo(74, -78);
  ctx.lineTo(44, -102);
  ctx.lineTo(10, -86);
  ctx.lineTo(-18, -104);
  ctx.lineTo(-50, -82);
  ctx.lineTo(-72, -98);
  ctx.lineTo(-98, -88);
  ctx.closePath();
  ctx.fillStyle = pal.hairRim + 'D8';
  ctx.fill();

  ctx.restore(); // end hair clip

  // Re-trace for mixed lineart: crisp dark ink overall + colored rim highlight on top-left crown
  traceFront();
  ctx.strokeStyle = pal.inkDark;
  ctx.lineWidth = 2.8;
  ctx.lineJoin = 'miter';
  ctx.stroke();

  // Colored lineart along lit upper-left hair edge
  ctx.beginPath();
  ctx.moveTo(-108, -68);
  ctx.quadraticCurveTo(-112, -142, -32, -168);
  ctx.lineTo(26, -164);
  ctx.strokeStyle = pal.coloredLineLit;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Clear path cleanly
  ctx.beginPath();
}
