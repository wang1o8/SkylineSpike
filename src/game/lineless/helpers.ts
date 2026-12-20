import { cutoutUniforms, resolveBaseCharacterId } from '../cutoutUniforms';
import { APPEARANCE_BY_ID } from '../../data/characters';
import { CONFIG } from '../config';
import type { LinelessCharacterProfile } from '../linelessProfiles';
import type {
  CharacterAppearance,
  CharacterData,
  OutfitKneePadCut,
  OutfitShoeCut,
  OutfitSockCut,
} from '../types';
import type {
  LinelessArmArgs,
  LinelessDelayedHair,
  LinelessFrontHairArgs,
  LinelessHairColors,
  LinelessHandMode,
  LinelessLegArgs,
  LinelessRimLight,
  LinelessSkinTones,
  LinelessTorsoArgs,
  LinelessUniformColors,
} from './types';

const MAX_COLOR_CACHE_ENTRIES = 512;
const SHADE_CACHE = new Map<string, string>();
const SKIN_CACHE = new Map<string, LinelessSkinTones>();

function setBoundedCache<K, V>(cache: Map<K, V>, key: K, value: V): void {
  if (cache.size >= MAX_COLOR_CACHE_ENTRIES) {
    cache.clear();
  }
  cache.set(key, value);
}

export function clampNumber(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

export function lerpNumber(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function parseHex(hex: string): [number, number, number] {
  const clean = (hex || '#3A2A2A').replace('#', '').trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 58,
      parseInt(clean[1] + clean[1], 16) || 42,
      parseInt(clean[2] + clean[2], 16) || 42,
    ];
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [
    Number.isFinite(r) ? r : 58,
    Number.isFinite(g) ? g : 42,
    Number.isFinite(b) ? b : 42,
  ];
}

export function toHex(
  r: number,
  g: number,
  b: number,
  minCh: number = 14,
  maxCh: number = 252
): string {
  const ch = (n: number) =>
    Math.max(minCh, Math.min(maxCh, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${ch(r)}${ch(g)}${ch(b)}`;
}

export function mixHex(hexA: string, hexB: string, t: number): string {
  const clamped = clampNumber(t, 0, 1);
  const key = `mix|${hexA}|${hexB}|${clamped.toFixed(2)}`;
  const cached = SHADE_CACHE.get(key);
  if (cached) return cached;
  const [r1, g1, b1] = parseHex(hexA);
  const [r2, g2, b2] = parseHex(hexB);
  const out = toHex(
    r1 + (r2 - r1) * clamped,
    g1 + (g2 - g1) * clamped,
    b1 + (b2 - b1) * clamped,
    14,
    252
  );
  setBoundedCache(SHADE_CACHE, key, out);
  return out;
}

export function hexShade(hex: string, factor: number = 0.82, warm: number = 4): string {
  const key = `shade|${hex}|${factor.toFixed(2)}|${warm}`;
  const cached = SHADE_CACHE.get(key);
  if (cached) return cached;
  const [r, g, b] = parseHex(hex);
  const out = toHex(
    r * factor + warm * 0.35,
    g * (factor - 0.025),
    b * factor + warm,
    14,
    248
  );
  setBoundedCache(SHADE_CACHE, key, out);
  return out;
}

/**
 * 2-tier garment cel shading in the fabric's own hue (darker + more saturated, never muddy gray).
 */
export function deriveGarmentShade(hex: string, tier: 1 | 2 = 1): string {
  const key = `garment|${hex}|${tier}`;
  const cached = SHADE_CACHE.get(key);
  if (cached) return cached;

  const [r, g, b] = parseHex(hex);
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  const sat = maxC > 0 ? (maxC - minC) / maxC : 0;

  let outR: number;
  let outG: number;
  let outB: number;

  if (lum > 215 && sat < 0.14) {
    if (tier === 1) {
      outR = r * 0.87;
      outG = g * 0.9;
      outB = Math.min(244, b * 0.96 + 5);
    } else {
      outR = r * 0.76;
      outG = g * 0.81;
      outB = Math.min(236, b * 0.92 + 8);
    }
  } else {
    const darkFactor = tier === 1 ? 0.82 : 0.69;
    const satBoost = tier === 1 ? 1.22 : 1.32;
    const dr = (r - lum) * satBoost;
    const dg = (g - lum) * satBoost;
    const db = (b - lum) * satBoost;
    const targetLum = lum * darkFactor;
    outR = targetLum + dr + (r >= b ? 4 : -2);
    outG = targetLum + dg - 2;
    outB = targetLum + db + (b >= r ? 6 : 2);
  }

  const out = toHex(outR, outG, outB, 18, 244);
  setBoundedCache(SHADE_CACHE, key, out);
  return out;
}

export function deriveAngelRingHighlight(hairBaseHex: string, hairLightHex?: string): string {
  const key = `angel|${hairBaseHex}|${hairLightHex ?? ''}`;
  const cached = SHADE_CACHE.get(key);
  if (cached) return cached;

  const [br, bg, bb] = parseHex(hairBaseHex);
  const [lr, lg, lb] = hairLightHex ? parseHex(hairLightHex) : [br, bg, bb];
  const mixR = br * 0.45 + lr * 0.55;
  const mixG = bg * 0.45 + lg * 0.55;
  const mixB = bb * 0.45 + lb * 0.55;

  const out = toHex(
    mixR + (248 - mixR) * 0.33,
    mixG + (242 - mixG) * 0.31,
    mixB + (228 - mixB) * 0.28,
    65,
    244
  );
  setBoundedCache(SHADE_CACHE, key, out);
  return out;
}

export function deriveWarmSkinTones(skinHex: string): LinelessSkinTones {
  const cached = SKIN_CACHE.get(skinHex);
  if (cached) return cached;

  const [rawR, rawG, rawB] = parseHex(skinHex);
  const r = Math.min(254, rawR * 1.03 + 4);
  const g = Math.min(244, rawG * 1.01 + 2);
  const b = Math.min(232, rawB * 0.99);

  const base = toHex(r, g, b, 60, 254);
  const light = toHex(
    r + (255 - r) * 0.42,
    g + (250 - g) * 0.36,
    b + (240 - b) * 0.28,
    70,
    255
  );
  const backBase = toHex(
    r * CONFIG.animation.farSkinMulR + 12,
    g * CONFIG.animation.farSkinMulG + 5,
    b * CONFIG.animation.farSkinMulB + 1,
    46,
    228
  );
  const backShade = toHex(
    r * (CONFIG.animation.farSkinMulR - 0.1) + 10,
    g * (CONFIG.animation.farSkinMulG - 0.11) + 3,
    b * (CONFIG.animation.farSkinMulB - 0.11) - 1,
    38,
    206
  );
  const shade = toHex(r * 0.91 + 9, g * 0.81 - 1, b * 0.72 - 5, 48, 238);
  const deepShade = toHex(r * 0.84 + 10, g * 0.7 - 3, b * 0.6 - 7, 42, 222);
  const ink = toHex(r * 0.6 + 16, g * 0.43 + 5, b * 0.36 + 3, 52, 152);

  const tones: LinelessSkinTones = {
    light,
    base,
    backBase,
    backShade,
    shade,
    deepShade,
    ink,
  };
  setBoundedCache(SKIN_CACHE, skinHex, tones);
  return tones;
}

/**
 * Resolves live hair palette: uses character's PNG-verified profile colors by default,
 * while honoring runtime palette/appearance overrides (e.g. createPaletteTunedCharacter)
 * and NPC characters without a static APPEARANCE_BY_ID entry.
 */
export function resolveHairPalette(
  app: CharacterAppearance,
  profile: LinelessCharacterProfile,
  data?: CharacterData
): LinelessHairColors {
  const defaultApp = APPEARANCE_BY_ID[profile.id];
  const baseInput = app.palette.hairBase || data?.hairBase || profile.hairBase;
  const shadeInput = app.palette.hairShade || data?.hairShadow || profile.hairShade;
  const lightInput = app.palette.hairLight || data?.hairHighlight || profile.hairLight;

  let base = profile.hairBase;
  let shade = profile.hairShade;
  let light = profile.hairLight;

  if (!defaultApp) {
    base = baseInput;
    shade = shadeInput;
    light = lightInput;
  } else {
    const baseOverridden =
      baseInput.toUpperCase() !== defaultApp.palette.hairBase.toUpperCase();
    const shadeOverridden =
      shadeInput.toUpperCase() !== defaultApp.palette.hairShade.toUpperCase();
    const lightOverridden =
      lightInput.toUpperCase() !== defaultApp.palette.hairLight.toUpperCase();

    if (baseOverridden) {
      base = baseInput;
      shade = shadeOverridden ? shadeInput : hexShade(base, 0.66, 4);
      light = lightOverridden ? lightInput : mixHex(base, '#FFF8EE', 0.42);
    } else {
      shade = shadeOverridden ? shadeInput : profile.hairShade;
      light = lightOverridden ? lightInput : profile.hairLight;
    }
  }

  return {
    base,
    shade,
    deepShade: hexShade(shade, 0.78, 3),
    light,
    angelRing: deriveAngelRingHighlight(base, light),
  };
}

/**
 * Resolves uniform colors from live CharacterData + CharacterAppearance overrides.
 */
export function resolveUniformColors(
  data: CharacterData,
  app: CharacterAppearance,
  profile: LinelessCharacterProfile
): LinelessUniformColors {
  const defaultApp = APPEARANCE_BY_ID[profile.id];
  const accentOverridden =
    defaultApp !== undefined &&
    Boolean(app.palette.accent) &&
    app.palette.accent.toUpperCase() !== defaultApp.palette.accent.toUpperCase();

  const baseId = resolveBaseCharacterId(data.id);
  const kit = cutoutUniforms[baseId];
  const jerseyBase = kit?.[0] || data.jerseyBase || '#F4F4F6';
  const jerseyAccent = accentOverridden
    ? app.palette.accent
    : kit?.[1] || data.jerseyAccent || app.palette.accent || profile.accessoryColor;
  const shortsBase = kit?.[2] || data.shortsBase || '#1E2438';
  const accessoryColor = data.accessoryColor || profile.accessoryColor || jerseyAccent;

  return {
    jerseyBase,
    jerseyShade1: deriveGarmentShade(jerseyBase, 1),
    jerseyShade2: deriveGarmentShade(jerseyBase, 2),
    jerseyAccent,
    accentShade1: deriveGarmentShade(jerseyAccent, 1),
    accentShade2: deriveGarmentShade(jerseyAccent, 2),
    shortsBase,
    shortsShade1: deriveGarmentShade(shortsBase, 1),
    shortsShade2: deriveGarmentShade(shortsBase, 2),
    accessoryColor,
  };
}

// ============================================================================
// Head & Hair Primitives (Head-Local Space: x in [-8.5, +9.0], y in [-9.6, +10.6])
// ============================================================================

export interface LinelessProfileHeadOptions {
  bangsShadow?: boolean;
  bangsShadowAlpha?: number;
  drawFaceRim?: boolean;
  cheekTintColor?: string;
  cheekTintAlpha?: number;
  hairColors?: LinelessHairColors;
  skipCraniumCap?: boolean;
}

/**
 * Draws the pure lineless profile cranium & face in head-local space.
 * When `isBackTurn === true`, suppresses the protruding profile nose/lips and bangs shadow,
 * keeping skin restricted to the narrow lower jaw/nape (`x <= +3.5`) and filling the upper
 * cranium with `hairColors.base` when available so `drawBackHair(coverFace = true)` overlays
 * cleanly with zero nose or skin-crescent poke-through.
 */
export function drawLinelessProfileCraniumAndFace(
  ctx: CanvasRenderingContext2D,
  args: Pick<LinelessFrontHairArgs, 'skinTones' | 'isBackTurn' | 'rim' | 'isGhost'> & {
    hairColors?: LinelessHairColors;
  },
  opts?: LinelessProfileHeadOptions
): void {
  const { skinTones, isBackTurn, rim } = args;

  if (isBackTurn) {
    const resolvedHair = opts?.hairColors ?? args.hairColors;

    // Narrow lower jaw / nape skin transition (y >= +1.4, x <= +3.6) so zero skin pokes out right
    ctx.fillStyle = skinTones.shade;
    ctx.beginPath();
    ctx.ellipse(-1.8, 5.6, 5.4, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = skinTones.base;
    ctx.beginPath();
    ctx.ellipse(-1.6, 5.0, 4.8, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();

    if (resolvedHair) {
      // Hair-toned upper rear cranium dome
      ctx.fillStyle = resolvedHair.base;
      ctx.beginPath();
      ctx.ellipse(-0.4, -2.5, 9.0, 9.4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = resolvedHair.shade;
      ctx.beginPath();
      ctx.ellipse(-1.4, -1.8, 7.8, 8.2, 0, Math.PI * 0.55, Math.PI * 1.45);
      ctx.fill();
    } else {
      // Narrow tucked cranium fallback (strictly x <= +2.8) when hairColors is omitted
      ctx.fillStyle = skinTones.shade;
      ctx.beginPath();
      ctx.ellipse(-2.4, -0.5, 5.2, 7.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  // True Side-Profile Anime Head Silhouette modeled after The Spike Cross (smooth Bezier nose/lips/chin + tucked ear)
  const resolvedHair = opts?.hairColors ?? args.hairColors;

  // 1. Optional subtle rear cranium backing (skipped when individual SVG hair defines the full crown silhouette!)
  if (resolvedHair && !opts?.skipCraniumCap) {
    ctx.fillStyle = resolvedHair.base;
    ctx.beginPath();
    ctx.ellipse(-1.6, -3.2, 8.2, 7.6, -0.06, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Smooth true side-profile anime face modeled after The Spike Cross (graceful forehead, petite nose, soft chin)
  ctx.fillStyle = skinTones.base;
  ctx.beginPath();
  ctx.moveTo(-5.8, -4.8);
  // Smooth rear jawline flowing cleanly into slender neck
  ctx.bezierCurveTo(-7.2, 0.8, -5.6, 6.4, -2.0, 8.8);
  // Graceful rounded anime chin (never pointy or blocky)
  ctx.bezierCurveTo(1.2, 9.9, 4.4, 9.4, 5.7, 7.6);
  // Delicate upper/lower lip indentation
  ctx.bezierCurveTo(6.4, 6.7, 6.2, 5.6, 6.8, 4.6);
  ctx.bezierCurveTo(7.1, 3.8, 6.7, 2.9, 7.2, 2.2);
  // Petite anime nose tip & soft concave bridge
  ctx.bezierCurveTo(8.7, 1.5, 8.7, 0.7, 7.4, -0.4);
  ctx.bezierCurveTo(6.8, -1.4, 6.9, -3.2, 6.3, -5.2);
  // Forehead tucked cleanly under hair crown
  ctx.bezierCurveTo(5.3, -7.2, 1.4, -7.8, -2.6, -7.2);
  ctx.quadraticCurveTo(-4.8, -6.6, -5.8, -4.8);
  ctx.closePath();
  ctx.fill();

  // 3. Soft tucked ear on side-profile jawline
  ctx.fillStyle = skinTones.base;
  ctx.beginPath();
  ctx.ellipse(-3.6, 2.5, 1.7, 2.4, -0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = skinTones.shade;
  ctx.beginPath();
  ctx.ellipse(-3.5, 2.7, 0.8, 1.3, -0.16, 0, Math.PI * 2);
  ctx.fill();

  // 4. Soft subtle under-chin shadow (never thick/blocky)
  ctx.save();
  ctx.globalAlpha *= 0.65;
  ctx.fillStyle = skinTones.shade;
  ctx.beginPath();
  ctx.moveTo(-4.2, 5.4);
  ctx.bezierCurveTo(-1.8, 8.7, 2.2, 9.5, 5.1, 7.9);
  ctx.bezierCurveTo(2.2, 8.0, -0.8, 7.1, -3.0, 4.9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 5. Soft bangs cast shadow across upper forehead/eye band (alpha-safe)
  if (opts?.bangsShadow !== false) {
    ctx.save();
    ctx.globalAlpha *= opts?.bangsShadowAlpha ?? 0.3;
    ctx.fillStyle = skinTones.shade;
    ctx.beginPath();
    ctx.moveTo(-3.0, -4.6);
    ctx.quadraticCurveTo(2.0, -1.2, 6.8, -1.1);
    ctx.lineTo(6.3, -4.8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  if (opts?.cheekTintColor) {
    ctx.save();
    ctx.globalAlpha *= opts.cheekTintAlpha ?? 0.14;
    ctx.fillStyle = opts.cheekTintColor;
    ctx.beginPath();
    ctx.ellipse(3.3, 3.0, 1.5, 0.7, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 6. Ultra-subtle nose-bridge catchlight
  if (opts?.drawFaceRim !== false && rim) {
    ctx.save();
    ctx.globalAlpha *= clampNumber(rim.alpha * 0.45, 0.08, 0.32);
    ctx.strokeStyle = rim.color;
    ctx.lineWidth = 0.65;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(7.1, -1.2);
    ctx.quadraticCurveTo(8.6, 1.0, 7.1, 2.2);
    ctx.stroke();
    ctx.restore();
  }
}

export interface HairHighlightRibbonOptions {
  cx: number;
  cy: number;
  rx: number;
  ry?: number;
  startAngle: number;
  endAngle: number;
  thickness?: number;
  color: string;
  alpha?: number;
  segments?: number;
}

/**
 * Draws a sleek tapered anime hair sheen crescent (pure vector fill, zero strokes).
 */
export function drawHairHighlightRibbon(
  ctx: CanvasRenderingContext2D,
  opts: HairHighlightRibbonOptions
): void {
  const {
    cx,
    cy,
    rx,
    ry = rx,
    startAngle,
    endAngle,
    thickness = 1.8,
    color,
    alpha = 0.92,
    segments = 1,
  } = opts;

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = color;

  const segCount = Math.max(1, Math.round(segments));
  const totalSpan = endAngle - startAngle;
  const gap = segCount > 1 ? totalSpan * 0.08 : 0;
  const segSpan = (totalSpan - gap * (segCount - 1)) / segCount;

  for (let s = 0; s < segCount; s++) {
    const a0 = startAngle + s * (segSpan + gap);
    const a1 = a0 + segSpan;
    const steps = 10;

    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = lerpNumber(a0, a1, t);
      const bulge = Math.sin(t * Math.PI);
      const rOutX = rx + thickness * 0.5 * bulge;
      const rOutY = ry + thickness * 0.5 * bulge;
      const px = cx + Math.cos(a) * rOutX;
      const py = cy + Math.sin(a) * rOutY;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    for (let i = steps; i >= 0; i--) {
      const t = i / steps;
      const a = lerpNumber(a0, a1, t);
      const bulge = Math.sin(t * Math.PI);
      const rInX = rx - thickness * 0.5 * bulge;
      const rInY = ry - thickness * 0.5 * bulge;
      const px = cx + Math.cos(a) * rInX;
      const py = cy + Math.sin(a) * rInY;
      ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

export interface TaperedLockOptions {
  x0: number;
  y0: number;
  tipX: number;
  tipY: number;
  baseWidth: number;
  bendX?: number;
  bendY?: number;
  fill: string;
  shadeFill?: string;
}

/**
 * Draws a sculpted tapered hair lock (bangs strand, side lock, ahoge, wolf-cut feather)
 * with optional 2-tone cel shadow split along one side.
 */
export function drawTaperedLock(
  ctx: CanvasRenderingContext2D,
  opts: TaperedLockOptions
): void {
  const {
    x0,
    y0,
    tipX,
    tipY,
    baseWidth,
    bendX = 0,
    bendY = 0,
    fill,
    shadeFill,
  } = opts;

  const dx = tipX - x0;
  const dy = tipY - y0;
  const len = Math.max(0.001, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;
  const half = baseWidth * 0.5;

  const midX = (x0 + tipX) * 0.5 + bendX;
  const midY = (y0 + tipY) * 0.5 + bendY;

  const p0Lx = x0 + nx * half;
  const p0Ly = y0 + ny * half;
  const p0Rx = x0 - nx * half;
  const p0Ry = y0 - ny * half;

  const ctrlLx = midX + nx * half * 0.65;
  const ctrlLy = midY + ny * half * 0.65;
  const ctrlRx = midX - nx * half * 0.65;
  const ctrlRy = midY - ny * half * 0.65;

  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(p0Lx, p0Ly);
  ctx.quadraticCurveTo(ctrlLx, ctrlLy, tipX, tipY);
  ctx.quadraticCurveTo(ctrlRx, ctrlRy, p0Rx, p0Ry);
  ctx.closePath();
  ctx.fill();

  if (shadeFill) {
    ctx.fillStyle = shadeFill;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(midX, midY, tipX, tipY);
    ctx.quadraticCurveTo(ctrlRx, ctrlRy, p0Rx, p0Ry);
    ctx.closePath();
    ctx.fill();
  }
}

export interface SpringTailOptions {
  anchorX: number;
  anchorY: number;
  baseAngle: number;
  delayedHair: LinelessDelayedHair;
  swayScale?: number;
  curlScale?: number;
  length: number;
  rootWidth: number;
  midWidth: number;
  tipSpread?: number;
  style?: 'tapered' | 'wave' | 'twin_fork' | 'braid';
  baseColor: string;
  shadeColor: string;
  lightColor?: string;
  tieColor?: string;
  tieRadius?: number;
  rim?: LinelessRimLight | null;
}

/**
 * Draws a spring-driven ponytail, twintail, wavy lock, or braid anchored in head-local space.
 */
export function drawSpringTail(
  ctx: CanvasRenderingContext2D,
  opts: SpringTailOptions
): void {
  const {
    anchorX,
    anchorY,
    baseAngle,
    delayedHair,
    swayScale = 0.6,
    curlScale = 6.5,
    length,
    rootWidth,
    midWidth,
    tipSpread = 2.6,
    style = 'tapered',
    baseColor,
    shadeColor,
    lightColor,
    tieColor,
    tieRadius = 2.2,
    rim,
  } = opts;

  const rot = baseAngle + delayedHair.c1 * swayScale;
  const driftX = delayedHair.c2 * curlScale;
  const rw = rootWidth * 0.5;
  const mw = midWidth * 0.5;

  ctx.save();
  ctx.translate(anchorX, anchorY);
  ctx.rotate(rot);

  if (style === 'braid') {
    const links = Math.max(4, Math.round(length / 5.5));
    const stepY = length / links;
    for (let i = 0; i < links; i++) {
      const t = i / links;
      const w = lerpNumber(rw * 1.15, Math.max(1.3, rw * 0.45), t);
      const cy = i * stepY + stepY * 0.45;
      const cx = driftX * t * t;
      ctx.fillStyle = i % 2 === 0 ? baseColor : shadeColor;
      ctx.beginPath();
      ctx.ellipse(cx - w * 0.25, cy, w * 0.85, stepY * 0.65, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = i % 2 === 0 ? shadeColor : baseColor;
      ctx.beginPath();
      ctx.ellipse(cx + w * 0.25, cy + stepY * 0.22, w * 0.85, stepY * 0.65, 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
    // Tapered tassel tip below braid tie
    const tipBaseY = length - 1.5;
    const tipBaseX = driftX;
    ctx.fillStyle = baseColor;
    ctx.beginPath();
    ctx.moveTo(tipBaseX - 1.5, tipBaseY);
    ctx.lineTo(tipBaseX + driftX * 0.25, tipBaseY + 6.5);
    ctx.lineTo(tipBaseX + 1.5, tipBaseY);
    ctx.closePath();
    ctx.fill();
    if (tieColor) {
      ctx.fillStyle = tieColor;
      ctx.beginPath();
      ctx.ellipse(tipBaseX, tipBaseY, tieRadius * 0.85, tieRadius * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === 'wave') {
    const waveOffset = Math.max(2.2, mw * 0.36);
    ctx.fillStyle = baseColor;
    ctx.beginPath();
    ctx.moveTo(-rw, 0);
    ctx.bezierCurveTo(
      -mw - waveOffset,
      length * 0.28,
      -mw * 0.7 + waveOffset + driftX * 0.5,
      length * 0.62,
      -tipSpread * 0.3 + driftX,
      length
    );
    ctx.bezierCurveTo(
      mw * 0.9 + waveOffset + driftX * 0.5,
      length * 0.66,
      mw - waveOffset * 0.5,
      length * 0.3,
      rw,
      0
    );
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = shadeColor;
    ctx.beginPath();
    ctx.moveTo(0, 1.0);
    ctx.quadraticCurveTo(
      mw * 0.55 + driftX * 0.4,
      length * 0.55,
      -tipSpread * 0.3 + driftX,
      length
    );
    ctx.bezierCurveTo(
      mw * 0.9 + waveOffset + driftX * 0.5,
      length * 0.66,
      mw - waveOffset * 0.5,
      length * 0.3,
      rw,
      0
    );
    ctx.closePath();
    ctx.fill();
  } else if (style === 'twin_fork') {
    ctx.fillStyle = baseColor;
    ctx.beginPath();
    ctx.moveTo(-rw, 0);
    ctx.bezierCurveTo(-mw * 1.1, length * 0.32, -mw * 0.9 + driftX * 0.6, length * 0.7, -tipSpread + driftX, length);
    ctx.lineTo(-0.3 + driftX * 0.85, length * 0.78);
    ctx.lineTo(tipSpread * 0.9 + driftX, length * 0.92);
    ctx.bezierCurveTo(mw * 0.9 + driftX * 0.5, length * 0.58, mw * 0.95, length * 0.28, rw, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = shadeColor;
    ctx.beginPath();
    ctx.moveTo(-0.2, 0.8);
    ctx.quadraticCurveTo(mw * 0.35 + driftX * 0.45, length * 0.5, -0.3 + driftX * 0.85, length * 0.78);
    ctx.lineTo(tipSpread * 0.9 + driftX, length * 0.92);
    ctx.bezierCurveTo(mw * 0.9 + driftX * 0.5, length * 0.58, mw * 0.95, length * 0.28, rw, 0);
    ctx.closePath();
    ctx.fill();
  } else {
    // Smooth tapered ponytail
    ctx.fillStyle = baseColor;
    ctx.beginPath();
    ctx.moveTo(-rw, 0);
    ctx.bezierCurveTo(-mw, length * 0.28, -mw * 0.75 + driftX * 0.6, length * 0.7, driftX, length);
    ctx.bezierCurveTo(mw * 0.78 + driftX * 0.5, length * 0.68, mw * 0.92, length * 0.28, rw, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = shadeColor;
    ctx.beginPath();
    ctx.moveTo(0, 1.0);
    ctx.quadraticCurveTo(mw * 0.45 + driftX * 0.45, length * 0.55, driftX, length);
    ctx.bezierCurveTo(mw * 0.78 + driftX * 0.5, length * 0.68, mw * 0.92, length * 0.28, rw, 0);
    ctx.closePath();
    ctx.fill();
  }

  if (lightColor && style !== 'braid') {
    drawHairHighlightRibbon(ctx, {
      cx: -mw * 0.1,
      cy: length * 0.34,
      rx: mw * 0.55,
      ry: length * 0.16,
      startAngle: Math.PI * 0.12,
      endAngle: Math.PI * 0.88,
      thickness: 1.4,
      color: lightColor,
      alpha: 0.78,
    });
  }

  if (tieColor && style !== 'braid') {
    ctx.fillStyle = tieColor;
    ctx.beginPath();
    ctx.ellipse(0, 0, tieRadius, tieRadius * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (rim) {
    ctx.save();
    ctx.globalAlpha *= clampNumber(rim.alpha + 0.15, 0.2, 0.85);
    ctx.strokeStyle = rim.color;
    ctx.lineWidth = 1.05;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-rw * 0.9, 1.5);
    ctx.quadraticCurveTo(-mw * 0.85, length * 0.35, -mw * 0.5 + driftX * 0.5, length * 0.7);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

export interface HairRimOptions {
  cx: number;
  cy: number;
  rx: number;
  ry?: number;
  startAngle: number;
  endAngle: number;
  rim: LinelessRimLight | null;
  lineWidth?: number;
  alphaBoost?: number;
}

/**
 * Draws a subtle court-tinted rim accent along hair crest (kept soft so it never creates a harsh pale halo on dark hair).
 */
export function drawHairRim(ctx: CanvasRenderingContext2D, opts: HairRimOptions): void {
  if (!opts.rim) return;
  ctx.save();
  ctx.globalAlpha *= clampNumber(opts.rim.alpha * 0.38, 0.08, 0.24);
  ctx.strokeStyle = opts.rim.color;
  ctx.lineWidth = Math.min(0.75, (opts.lineWidth ?? 1.0) * 0.55);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(
    opts.cx,
    opts.cy,
    opts.rx * 0.94,
    (opts.ry ?? opts.rx) * 0.94,
    0,
    opts.startAngle,
    opts.endAngle
  );
  ctx.stroke();
  ctx.restore();
}

// ============================================================================
// High-Craft Multi-Layered Anime Hair Primitives (The Spike Side-Profile Craft)
// ============================================================================

export function drawLushCrownCap(
  ctx: CanvasRenderingContext2D,
  hairColors: LinelessHairColors,
  opts?: { volume?: number; liftY?: number; isMale?: boolean }
): void {
  const vol = clampNumber(opts?.volume ?? 1.0, 0.92, 1.16);
  const liftY = opts?.liftY ?? 0;
  const topY = (opts?.isMale ? -11.4 : -12.2) * vol + liftY;

  // Sculpted open-face crown & rear-skull cap (NEVER an ellipse covering the face!)
  ctx.fillStyle = hairColors.base;
  ctx.beginPath();
  ctx.moveTo(6.6, -4.6 + liftY);
  ctx.bezierCurveTo(6.4, topY + 2.2, 2.2, topY, -2.2, topY + 0.4);
  ctx.bezierCurveTo(-8.4, topY + 1.4, -11.2, -5.2 + liftY, -9.8, 1.8 + liftY);
  ctx.bezierCurveTo(-9.0, 5.4 + liftY, -6.8, 7.6 + liftY, -4.8, 6.2 + liftY);
  ctx.bezierCurveTo(-5.6, 3.6 + liftY, -5.8, 0.4 + liftY, -4.2, -1.8 + liftY);
  ctx.quadraticCurveTo(-1.2, -4.4 + liftY, 6.6, -4.6 + liftY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = hairColors.shade;
  ctx.beginPath();
  ctx.moveTo(-2.4, topY + 0.8);
  ctx.bezierCurveTo(-8.2, topY + 1.8, -11.0, -5.0 + liftY, -9.6, 1.8 + liftY);
  ctx.bezierCurveTo(-8.8, 5.2 + liftY, -6.6, 7.2 + liftY, -4.8, 6.0 + liftY);
  ctx.bezierCurveTo(-6.2, 2.2 + liftY, -6.4, -3.2 + liftY, -2.4, topY + 0.8);
  ctx.closePath();
  ctx.fill();

  drawHairHighlightRibbon(ctx, {
    cx: -0.6,
    cy: -4.4 + liftY,
    rx: 7.2 * vol,
    ry: 5.6 * vol,
    startAngle: -Math.PI * 0.78,
    endAngle: -Math.PI * 0.24,
    thickness: 1.9,
    color: hairColors.light,
    alpha: 0.72,
  });
}

export function drawLayeredAnimeBangs(
  ctx: CanvasRenderingContext2D,
  hairColors: LinelessHairColors,
  bangsKind: LinelessCharacterProfile['bangsKind'],
  opts?: { sideLockLen?: number; volume?: number; isMale?: boolean }
): void {
  const sideLen = clampNumber(opts?.sideLockLen ?? 15, 7, 24);
  const vol = opts?.volume ?? 1.0;
  const isMale = Boolean(opts?.isMale || bangsKind === 'spiky_male');

  drawLushCrownCap(ctx, hairColors, { volume: vol, isMale });

  const drawStrand = (
    sx: number,
    sy: number,
    cx1: number,
    cy1: number,
    tx: number,
    ty: number,
    cx2: number,
    cy2: number,
    ex: number,
    ey: number,
    color: string
  ) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(cx1, cy1, tx, ty);
    ctx.quadraticCurveTo(cx2, cy2, ex, ey);
    ctx.closePath();
    ctx.fill();
  };

  if (bangsKind === 'spiky_male' || bangsKind === 'spiky_sport') {
    drawStrand(-5, -9, -12, -13, -15.2, -9.2, -10, -6.5, -5.5, -3.5, hairColors.shade);
    drawStrand(-4, -10, -9, -15.5, -13.4, -13.5, -8.5, -9.2, -3.5, -5.5, hairColors.base);
    drawStrand(-1, -11, 2, -15.2, 6.2, -11.4, 3.8, -8.2, 0.8, -5.8, hairColors.base);
    drawStrand(0.5, -9.5, 6.2, -8.2, 9.8, -3.2, 6.4, -3.4, 2.2, -4.4, hairColors.shade);
    drawStrand(-0.5, -9.8, 5.2, -7.2, 8.6, -0.6, 5.0, -2.0, 1.4, -4.0, hairColors.base);
    drawStrand(-2.4, -8.8, 2.2, -5.4, 5.4, 1.2, 2.2, -0.4, -1.6, -2.8, hairColors.base);
    drawStrand(-4.8, -4.5, -2.0, 1.0, -0.6, sideLen * 0.56, -4.0, sideLen * 0.36, -6.4, 1.2, hairColors.shade);
    drawStrand(-3.6, -5.5, -0.8, 0.5, 0.8, sideLen * 0.52, -2.4, sideLen * 0.28, -5.0, 0.5, hairColors.base);
  } else if (bangsKind === 'blunt_hime') {
    ctx.fillStyle = hairColors.shade;
    ctx.beginPath();
    ctx.moveTo(-2.5, -9.2);
    ctx.quadraticCurveTo(4.2, -8.8, 8.6, -2.6);
    ctx.lineTo(7.4, -0.2);
    ctx.quadraticCurveTo(3.2, -1.0, -1.5, -1.4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = hairColors.base;
    ctx.beginPath();
    ctx.moveTo(-3.2, -9.8);
    ctx.quadraticCurveTo(3.8, -9.2, 8.4, -3.2);
    ctx.lineTo(7.2, -0.8);
    ctx.quadraticCurveTo(3.4, -1.5, 0.4, -1.2);
    ctx.lineTo(-2.2, -2.4);
    ctx.closePath();
    ctx.fill();

    drawStrand(-4.2, -5.2, -0.8, 3.0, 0.4, sideLen * 0.85, -3.6, sideLen * 0.65, -6.2, 2.5, hairColors.shade);
    drawStrand(-2.8, -5.8, 0.4, 2.5, 1.8, sideLen * 0.82, -1.8, sideLen * 0.58, -4.6, 1.8, hairColors.base);
  } else if (bangsKind === 'curtain' || bangsKind === 'split_part') {
    drawStrand(-0.5, -10.0, 6.2, -7.8, 9.2, -1.2, 6.2, -2.0, 2.0, -4.8, hairColors.shade);
    drawStrand(-1.2, -10.2, 5.0, -7.2, 8.4, 1.0, 5.4, -0.8, 1.2, -4.5, hairColors.base);
    drawStrand(-2.8, -9.0, 2.6, -5.2, 5.6, 2.2, 2.6, 0.4, -1.8, -3.6, hairColors.base);
    drawStrand(-4.8, -5.0, -1.6, 2.4, -0.2, sideLen * 0.78, -4.2, sideLen * 0.58, -6.8, 2.4, hairColors.shade);
    drawStrand(-3.4, -5.6, -0.2, 2.2, 1.4, sideLen * 0.75, -2.2, sideLen * 0.54, -5.2, 1.8, hairColors.base);
  } else {
    drawStrand(0.0, -9.8, 6.4, -7.6, 9.4, -1.6, 6.2, -2.2, 2.2, -4.6, hairColors.shade);
    drawStrand(-0.8, -10.2, 5.4, -7.0, 8.5, 0.4, 5.4, -1.2, 1.4, -4.4, hairColors.base);
    drawStrand(-2.4, -9.4, 3.2, -5.8, 6.2, 1.6, 3.2, -0.2, -1.2, -3.8, hairColors.base);
    drawStrand(-3.8, -8.2, 0.8, -4.0, 3.4, 2.0, 0.6, 0.2, -2.8, -3.2, hairColors.shade);
    drawStrand(-5.0, -4.8, -1.8, 2.2, -0.6, sideLen * 0.76, -4.4, sideLen * 0.54, -7.0, 2.2, hairColors.shade);
    drawStrand(-3.6, -5.6, -0.4, 2.0, 1.0, sideLen * 0.72, -2.4, sideLen * 0.5, -5.4, 1.6, hairColors.base);
  }

  drawStrand(-7.6, -1.2, -9.6, 4.0, -8.4, 9.2, -5.8, 6.2, -4.8, 1.8, hairColors.shade);
}

export function drawLushBackHairSilhouette(
  ctx: CanvasRenderingContext2D,
  hairColors: LinelessHairColors,
  backHairKind: LinelessCharacterProfile['backHairKind'],
  backHairLen: number,
  volume: number,
  delayedHair: LinelessDelayedHair,
  accentColor?: string
): void {
  const len = clampNumber(backHairLen * 0.82, 10, 38);
  const w = 9.8 * clampNumber(volume, 0.88, 1.32);
  const sway = delayedHair.c1 * 0.45;

  ctx.save();
  ctx.rotate(sway * 0.35);

  if (backHairKind === 'ponytail_high' || backHairKind === 'ponytail_low') {
    const isHigh = backHairKind === 'ponytail_high';
    const anchorY = isHigh ? -6.2 : 1.2;
    ctx.fillStyle = hairColors.shade;
    ctx.beginPath();
    ctx.ellipse(-2.0, -2.2, 9.6, 9.4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(-9.2, anchorY);
    ctx.rotate((isHigh ? -0.32 : 0.14) + sway * 0.8);
    ctx.fillStyle = hairColors.shade;
    ctx.beginPath();
    ctx.moveTo(0, -2.5);
    ctx.bezierCurveTo(-w * 1.05, len * 0.2, -w * 0.9, len * 0.72, -4.2, len * 1.04);
    ctx.quadraticCurveTo(-0.5, len * 0.82, 1.8, len * 0.94);
    ctx.quadraticCurveTo(4.2, len * 0.52, 2.2, 2.0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = hairColors.base;
    ctx.beginPath();
    ctx.moveTo(0.2, -2.2);
    ctx.bezierCurveTo(-w * 0.82, len * 0.16, -w * 0.65, len * 0.62, -2.2, len * 0.92);
    ctx.quadraticCurveTo(1.8, len * 0.64, 2.0, 1.4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = accentColor || hairColors.light;
    ctx.beginPath();
    ctx.ellipse(0.4, -0.2, 2.2, 2.8, 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (backHairKind === 'twintails') {
    ctx.fillStyle = hairColors.shade;
    ctx.beginPath();
    ctx.ellipse(-1.8, -2.2, 9.4, 9.2, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const side of [-1, 1] as const) {
      ctx.save();
      ctx.translate(side * 7.8 - 1.8, -4.6);
      ctx.rotate(side * 0.26 + sway * 0.7);
      ctx.fillStyle = side === -1 ? hairColors.base : hairColors.shade;
      ctx.beginPath();
      ctx.moveTo(-2.4, 0);
      ctx.bezierCurveTo(-6.2 * side, len * 0.34, -6.6 * side, len * 0.76, -2.4 * side, len);
      ctx.quadraticCurveTo(0.8 * side, len * 0.82, 2.6 * side, len * 0.9);
      ctx.quadraticCurveTo(3.8 * side, len * 0.45, 2.2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (backHairKind === 'long_straight' || backHairKind === 'side_braid') {
    const isBraid = backHairKind === 'side_braid';
    ctx.fillStyle = hairColors.shade;
    ctx.beginPath();
    ctx.moveTo(-9.8, -5.2);
    ctx.bezierCurveTo(-w * 1.2, len * 0.32, -w * 1.0, len * 0.76, isBraid ? -4.8 : -7.4, len);
    ctx.lineTo(isBraid ? -1.2 : -1.8, len * 0.88);
    ctx.lineTo(isBraid ? 1.8 : 2.4, len * 1.02);
    ctx.lineTo(isBraid ? 4.4 : 6.0, len * 0.86);
    ctx.bezierCurveTo(6.8, len * 0.45, 6.2, 2, 4.6, -5.2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = hairColors.base;
    ctx.beginPath();
    ctx.moveTo(-9.2, -5.4);
    ctx.bezierCurveTo(-w * 1.0, len * 0.28, -w * 0.82, len * 0.68, isBraid ? -4.0 : -5.8, len * 0.92);
    ctx.lineTo(isBraid ? 1.2 : 1.8, len * 0.84);
    ctx.quadraticCurveTo(4.2, len * 0.42, 3.6, -4.6);
    ctx.closePath();
    ctx.fill();
  } else if (backHairKind === 'high_bun') {
    ctx.fillStyle = hairColors.shade;
    ctx.beginPath();
    ctx.ellipse(-1.8, -2.2, 9.4, 9.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(-8.4, -8.8);
    ctx.fillStyle = hairColors.base;
    ctx.beginPath();
    ctx.arc(0, 0, 5.6 * clampNumber(volume, 0.9, 1.2), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hairColors.shade;
    ctx.beginPath();
    ctx.arc(-0.8, 1.4, 4.4 * clampNumber(volume, 0.9, 1.2), 0.15, Math.PI * 1.15);
    ctx.fill();
    ctx.restore();
  } else if (backHairKind === 'spiky_male') {
    ctx.fillStyle = hairColors.shade;
    ctx.beginPath();
    ctx.arc(-2.0, -2.6, 9.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hairColors.base;
    ctx.beginPath();
    ctx.moveTo(-8.8, -5.5);
    ctx.lineTo(-14.6, -2.2);
    ctx.lineTo(-10.4, 0.4);
    ctx.lineTo(-14.2, 3.8);
    ctx.lineTo(-9.0, 5.4);
    ctx.lineTo(-11.2, 8.6);
    ctx.lineTo(-4.8, 7.6);
    ctx.lineTo(-1.0, 6.2);
    ctx.closePath();
    ctx.fill();
  } else {
    const bobLen = Math.max(11, len);
    ctx.fillStyle = hairColors.shade;
    ctx.beginPath();
    ctx.moveTo(-9.6, -4.6);
    ctx.bezierCurveTo(-11.8 * volume, bobLen * 0.42, -10.4 * volume, bobLen * 0.88, -5.6, bobLen);
    ctx.lineTo(-1.4, bobLen * 0.86);
    ctx.lineTo(2.2, bobLen * 0.96);
    ctx.quadraticCurveTo(6.2, bobLen * 0.42, 5.0, -4.6);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = hairColors.base;
    ctx.beginPath();
    ctx.moveTo(-9.0, -4.8);
    ctx.bezierCurveTo(-10.6 * volume, bobLen * 0.36, -9.2 * volume, bobLen * 0.78, -4.4, bobLen * 0.9);
    ctx.quadraticCurveTo(1.2, bobLen * 0.82, 3.8, bobLen * 0.42);
    ctx.quadraticCurveTo(4.6, 0, 4.0, -4.4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// ============================================================================
// Torso & Bottoms Primitives (Hip-Anchored Spine-Rotated Space)
// ============================================================================

export interface TorsoTraceOptions {
  topOffsetY?: number;
  bottomY?: number;
  shoulderInset?: number;
}

/**
 * Traces the dynamic curved ribcage -> flexed waist -> hip hem contour.
 */
export function traceLinelessTorsoPath(
  ctx: CanvasRenderingContext2D,
  args: Pick<
    LinelessTorsoArgs,
    'torsoLen' | 'twistPx' | 'bend' | 'waistX' | 'hem' | 'hipHalf' | 'waistHalf' | 'shL' | 'shR'
  >,
  opts?: TorsoTraceOptions
): void {
  const { torsoLen, bend, waistX, hem, hipHalf, waistHalf, shL, shR } = args;
  const topY = -torsoLen + (opts?.topOffsetY ?? 0);
  const botY = opts?.bottomY ?? hem;
  const inset = opts?.shoulderInset ?? 0;
  const leftSh = shL + inset;
  const rightSh = shR - inset;

  ctx.beginPath();
  ctx.moveTo(leftSh, topY + 1.45);
  ctx.quadraticCurveTo(-3.1, topY - 1.15, 0.2, topY - 0.6);
  ctx.quadraticCurveTo(5.6, topY - 0.75, rightSh, topY + 1.5);
  ctx.bezierCurveTo(
    rightSh + 1.8,
    -25,
    rightSh + 1.45,
    -21,
    waistHalf + waistX + 0.35,
    -14
  );
  ctx.quadraticCurveTo(
    waistHalf + waistX - 0.8,
    -10,
    waistHalf + waistX + 1.25,
    -7.2
  );
  ctx.lineTo(waistHalf + waistX + 0.55, -6.7);
  ctx.quadraticCurveTo(hipHalf + 1.4, -3.2, hipHalf + 0.1, botY - bend);
  ctx.bezierCurveTo(
    4,
    botY + 1.8,
    -3.5,
    botY - 0.9,
    -hipHalf - 0.5,
    botY + 1 + bend
  );
  ctx.quadraticCurveTo(-hipHalf - 1, -3.3, -waistHalf + waistX - 0.4, -7.7);
  ctx.lineTo(-waistHalf + waistX - 1.2, -8.1);
  ctx.bezierCurveTo(
    -waistHalf + waistX + 1.7,
    -15,
    leftSh - 1,
    -21,
    leftSh,
    topY + 1.45
  );
  ctx.closePath();
}

export interface LinelessNeckOptions {
  neckWidth?: number;
  chokerColor?: string;
  chokerTrimColor?: string;
}

/**
 * Draws the pure lineless neck + under-chin cel shadow (and optional choker band).
 */
export function drawLinelessNeckBase(
  ctx: CanvasRenderingContext2D,
  args: Pick<LinelessTorsoArgs, 'app' | 'data' | 'torsoLen' | 'neckLen' | 'twistPx' | 'skinTones'>,
  opts?: LinelessNeckOptions
): void {
  const { app, data, torsoLen, neckLen, twistPx, skinTones } = args;
  const isMaleBuild = app.bodyType === 'male' || resolveBaseCharacterId(data.id) === 'nishikawa';
  const isSlimBuild = app.bodyType === 'slim';
  const neckW = opts?.neckWidth ?? (isMaleBuild ? 5.1 : isSlimBuild ? 4.2 : 4.5);
  const nx = twistPx * 0.15;
  const topY = -torsoLen - neckLen - 2.4;
  const botY = -torsoLen + 2.4;

  // Slender tapered athletic neck connecting chin seamlessly into collar/trapezius
  ctx.fillStyle = skinTones.base;
  ctx.beginPath();
  ctx.moveTo(nx - neckW * 0.46, topY);
  ctx.lineTo(nx + neckW * 0.46, topY);
  ctx.quadraticCurveTo(nx + neckW * 0.54, (topY + botY) * 0.5, nx + neckW * 0.62, botY);
  ctx.lineTo(nx - neckW * 0.62, botY);
  ctx.quadraticCurveTo(nx - neckW * 0.54, (topY + botY) * 0.5, nx - neckW * 0.46, topY);
  ctx.closePath();
  ctx.fill();

  // Soft under-chin shadow wedge (never a dark horizontal stripe cutting across the neck!)
  ctx.save();
  ctx.globalAlpha *= 0.58;
  ctx.fillStyle = skinTones.shade;
  ctx.beginPath();
  ctx.moveTo(nx - neckW * 0.46, topY);
  ctx.lineTo(nx + neckW * 0.46, topY);
  ctx.quadraticCurveTo(nx + neckW * 0.1, topY + 3.2, nx - neckW * 0.44, topY + 2.2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  if (opts?.chokerColor) {
    ctx.fillStyle = opts.chokerColor;
    ctx.beginPath();
    ctx.roundRect(-neckW * 0.52 + nx, -torsoLen - 2.2, neckW * 1.04, 1.65, 0.7);
    ctx.fill();
    if (opts.chokerTrimColor) {
      ctx.fillStyle = opts.chokerTrimColor;
      ctx.beginPath();
      ctx.arc(nx + 0.5, -torsoLen - 1.35, 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export interface LinelessTorsoBaseOptions {
  baseColor?: string;
  shade1Color?: string;
  shade2Color?: string;
  skipNeck?: boolean;
  neckOpts?: LinelessNeckOptions;
  bottomY?: number;
  topOffsetY?: number;
  drawRim?: boolean;
  drawInsideClip?: (ctx: CanvasRenderingContext2D) => void;
}

/**
 * Pure lineless jersey torso base:
 * 1. Draws neck + under-chin shadow
 * 2. Fills & clips curved ribcage/waist jersey silhouette
 * 3. Applies 2-tier cel shading + subtle rib/waist fold planes (zero dark ink outline!)
 * 4. Calls optional `drawInsideClip(ctx)` for bespoke stripes, raglan seams, diagonal slashes, etc.
 * 5. Draws court-tinted rim highlight along the sunlit leading rib edge
 */
export function drawLinelessTorsoBase(
  ctx: CanvasRenderingContext2D,
  args: LinelessTorsoArgs,
  opts?: LinelessTorsoBaseOptions
): void {
  const { shL, shR, waistHalf, waistX, torsoLen, jerseyBase, rim } = args;
  const fillBase = opts?.baseColor ?? jerseyBase;
  const shade1 = opts?.shade1Color ?? deriveGarmentShade(fillBase, 1);
  const shade2 = opts?.shade2Color ?? deriveGarmentShade(fillBase, 2);

  if (!opts?.skipNeck) {
    drawLinelessNeckBase(ctx, args, opts?.neckOpts);
  }

  ctx.save();
  traceLinelessTorsoPath(ctx, args, {
    topOffsetY: opts?.topOffsetY,
    bottomY: opts?.bottomY,
  });
  ctx.fillStyle = fillBase;
  ctx.fill();
  ctx.clip();

  // Far-side 2-tier cel shadow separating chest & back/side plane
  ctx.fillStyle = shade1;
  ctx.beginPath();
  ctx.moveTo(-16, -torsoLen - 2);
  ctx.lineTo(shL + 5, -torsoLen + 3);
  ctx.bezierCurveTo(-6, -24, -3, -18, -0.5 + waistX, -16);
  ctx.lineTo(-3.4, -16.5);
  ctx.quadraticCurveTo(-4, -11, 2, -8);
  ctx.lineTo(-4, -9.4);
  ctx.lineTo(-1, 4);
  ctx.lineTo(-16, 4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = shade2;
  ctx.beginPath();
  ctx.moveTo(shL - 1, -torsoLen + 5);
  ctx.quadraticCurveTo(-4, -22, -6.4 + waistX, -10);
  ctx.lineTo(-11, 4);
  ctx.lineTo(-16, 4);
  ctx.lineTo(-16, -torsoLen);
  ctx.closePath();
  ctx.fill();

  // Bespoke clipped uniform details (stripes, slashes, collars, lapels, crests)
  if (opts?.drawInsideClip) {
    opts.drawInsideClip(ctx);
  }

  // Subtle fabric tension cel folds across lower ribs & leading hip (alpha-safe)
  ctx.save();
  ctx.globalAlpha *= 0.18;
  ctx.fillStyle = shade2;
  ctx.beginPath();
  ctx.moveTo(12, -21);
  ctx.quadraticCurveTo(7, -15, -1, -15);
  ctx.lineTo(7, -16);
  ctx.lineTo(3, -13);
  ctx.lineTo(12, -16);
  ctx.moveTo(-10, -9);
  ctx.quadraticCurveTo(-3, -5, 5, -8);
  ctx.lineTo(-4, -5.25);
  ctx.lineTo(-1, -4.4);
  ctx.lineTo(-10, -5.9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.restore();

  // Leading-edge court rim highlight
  if (opts?.drawRim !== false && rim) {
    ctx.save();
    ctx.globalAlpha *= clampNumber(rim.alpha + 0.34, 0.25, 0.92);
    ctx.strokeStyle = rim.color;
    ctx.lineWidth = 1.3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(shR - 0.35, -torsoLen + 1.4);
    ctx.quadraticCurveTo(shR + 0.4, -24, waistHalf + waistX, -15);
    ctx.stroke();
    ctx.restore();
  }
}

export interface PleatedSkortOptions {
  baseColor?: string;
  shadeColor?: string;
  deepShadeColor?: string;
  hemTrimColor?: string;
  waistbandColor?: string;
  pleatCount?: number;
  length?: number;
}

/**
 * Draws a pure lineless pleated athletic skort in torso space (zero dark ink outline strokes).
 */
export function drawPleatedSkortBase(
  ctx: CanvasRenderingContext2D,
  args: Pick<LinelessTorsoArgs, 'hipHalf' | 'skirtSway' | 'shortsBase' | 'jerseyAccent'>,
  opts?: PleatedSkortOptions
): void {
  const { hipHalf, skirtSway, shortsBase, jerseyAccent } = args;
  const swayPx = clampNumber(skirtSway * 9.5, -5.4, 5.4);
  const topW = hipHalf - 0.45;
  const botW = hipHalf + 2.85;
  const skortH = opts?.length ?? 10.2;
  const baseColor = opts?.baseColor ?? shortsBase;
  const shadeColor = opts?.shadeColor ?? deriveGarmentShade(baseColor, 1);
  const deepShadeColor = opts?.deepShadeColor ?? deriveGarmentShade(baseColor, 2);
  const pleatCount = opts?.pleatCount ?? 5;

  // Main skort body
  ctx.fillStyle = baseColor;
  ctx.beginPath();
  ctx.moveTo(-topW, -1.6);
  ctx.lineTo(topW, -1.6);
  ctx.lineTo(botW + swayPx * 0.7, skortH);
  ctx.lineTo(-botW + swayPx * 0.4, skortH);
  ctx.closePath();
  ctx.fill();

  // Alternating pleat shadow panels (pure cel fill, no ink stroke)
  for (let i = 0; i < pleatCount; i++) {
    const t0 = i / pleatCount;
    const t1 = (i + 0.52) / pleatCount;
    const topX0 = lerpNumber(-topW, topW, t0);
    const topX1 = lerpNumber(-topW, topW, t1);
    const botX0 = lerpNumber(-botW + swayPx * 0.4, botW + swayPx * 0.7, t0);
    const botX1 = lerpNumber(-botW + swayPx * 0.4, botW + swayPx * 0.7, t1);

    ctx.fillStyle = i === 0 ? deepShadeColor : shadeColor;
    ctx.beginPath();
    ctx.moveTo(topX0, -1.2);
    ctx.lineTo(topX1, -1.2);
    ctx.lineTo(botX1, skortH);
    ctx.lineTo(botX0, skortH);
    ctx.closePath();
    ctx.fill();
  }

  // Optional crisp hem accent band
  if (opts?.hemTrimColor) {
    ctx.fillStyle = opts.hemTrimColor;
    ctx.beginPath();
    ctx.moveTo(-botW + swayPx * 0.4 + 0.25, skortH - 1.5);
    ctx.lineTo(botW + swayPx * 0.7 - 0.25, skortH - 1.5);
    ctx.lineTo(botW + swayPx * 0.7, skortH);
    ctx.lineTo(-botW + swayPx * 0.4, skortH);
    ctx.closePath();
    ctx.fill();
  }

  // Optional waistband
  if (opts?.waistbandColor || jerseyAccent) {
    ctx.fillStyle = opts?.waistbandColor ?? deepShadeColor;
    ctx.beginPath();
    ctx.roundRect(-topW, -2.3, topW * 2, 1.9, 0.6);
    ctx.fill();
  }
}

export interface AthleticShortsBaseOptions {
  baseColor?: string;
  shadeColor?: string;
  waistbandColor?: string;
  trimColor?: string;
  drawstringColor?: string;
}

/**
 * Draws the pure lineless hip-bridging shorts waistband & pelvis bridge in torso space.
 */
export function drawAthleticShortsBase(
  ctx: CanvasRenderingContext2D,
  args: Pick<LinelessTorsoArgs, 'hipHalf' | 'shortsBase'>,
  opts?: AthleticShortsBaseOptions
): void {
  const { hipHalf, shortsBase } = args;
  const baseColor = opts?.baseColor ?? shortsBase;
  const shadeColor = opts?.shadeColor ?? deriveGarmentShade(baseColor, 2);

  ctx.fillStyle = baseColor;
  ctx.beginPath();
  ctx.moveTo(-hipHalf + 0.6, -3.1);
  ctx.quadraticCurveTo(-hipHalf - 0.8, 0.8, -hipHalf + 0.5, 5.3);
  ctx.quadraticCurveTo(-3.6, 4.6, 0, 5.9);
  ctx.quadraticCurveTo(4.2, 4.1, hipHalf - 0.6, 5.2);
  ctx.quadraticCurveTo(hipHalf + 0.55, 2, hipHalf - 0.7, -3.0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = shadeColor;
  ctx.beginPath();
  ctx.moveTo(-hipHalf, 0.1);
  ctx.quadraticCurveTo(-2.5, 2.9, hipHalf, 0.2);
  ctx.lineTo(1.2, 3.9);
  ctx.lineTo(-hipHalf, 1.6);
  ctx.closePath();
  ctx.fill();

  if (opts?.waistbandColor) {
    ctx.fillStyle = opts.waistbandColor;
    ctx.beginPath();
    ctx.roundRect(-hipHalf + 0.5, -3.2, (hipHalf - 0.5) * 2, 2.1, 0.7);
    ctx.fill();
  }

  if (opts?.trimColor) {
    ctx.fillStyle = opts.trimColor;
    ctx.beginPath();
    ctx.roundRect(-hipHalf + 0.5, -1.35, (hipHalf - 0.5) * 2, 0.75, 0.3);
    ctx.fill();
  }

  if (opts?.drawstringColor) {
    ctx.strokeStyle = opts.drawstringColor;
    ctx.lineWidth = 0.75;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0.2, -1.6);
    ctx.quadraticCurveTo(-0.5, 1.0, -0.9, 2.5);
    ctx.moveTo(0.6, -1.6);
    ctx.quadraticCurveTo(1.1, 0.8, 1.4, 2.2);
    ctx.stroke();
  }
}

export interface JerseyNumberOptions {
  fillColor?: string;
  outlineColor?: string | null;
  shadowColor?: string | null;
  offsetX?: number;
  offsetY?: number;
  frontScale?: number;
  backScale?: number;
  fontSize?: number;
}

/**
 * Draws the jersey number in torso space:
 * - Un-mirrors via `ctx.scale(facing * ..., 1)` so numbers never render backwards.
 * - Automatically centers & enlarges on the back when `isBackTurn === true`.
 */
export function drawJerseyNumber(
  ctx: CanvasRenderingContext2D,
  args: Pick<
    LinelessTorsoArgs,
    'app' | 'data' | 'torsoLen' | 'twistPx' | 'facing' | 'isBackTurn' | 'jerseyNumber' | 'jerseyAccent'
  >,
  opts?: JerseyNumberOptions
): void {
  const { app, data, torsoLen, twistPx, facing, isBackTurn, jerseyNumber, jerseyAccent } = args;
  const isMaleBuild = app.bodyType === 'male' || resolveBaseCharacterId(data.id) === 'nishikawa';
  const numText = String(jerseyNumber ?? app.number ?? data.jerseyNumber);
  const defaultPx = isBackTurn ? (isMaleBuild ? 11.2 : 10.6) : isMaleBuild ? 9.5 : 9.0;
  const baseId = resolveBaseCharacterId(data.id);
  const kit = cutoutUniforms[baseId];
  const chestPrint = kit && !isBackTurn && baseId !== 'cn_nghiem' && baseId !== 'nc_nhan';
  // Leave room between the side seam and the raised near arm.
  const fontPx = chestPrint ? (numText.length > 1 ? 6.5 : 7.4) : opts?.fontSize ?? defaultPx;
  const numX = isBackTurn
    ? -twistPx * 0.15
    : (chestPrint ? (numText.length > 1 ? 4.6 : 5.7) : opts?.offsetX ?? 1.2) + twistPx * 0.22;
  const numY = isBackTurn
    ? -torsoLen + 14.5
    : -torsoLen + 13.2 + (chestPrint ? -3 : opts?.offsetY ?? 0);
  const scaleX = facing * (isBackTurn ? (opts?.backScale ?? 0.96) : (opts?.frontScale ?? 0.87));

  ctx.save();
  ctx.font = `900 ${fontPx}px "Be Vietnam Pro", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.translate(numX, numY);
  ctx.scale(scaleX, 1);

  if (opts?.shadowColor) {
    ctx.fillStyle = opts.shadowColor;
    if (typeof ctx.fillText === 'function') {
      ctx.fillText(numText, 0.55, 0.65);
    }
  }
  if (opts?.outlineColor) {
    ctx.strokeStyle = opts.outlineColor;
    ctx.lineWidth = isBackTurn ? 1.1 : 0.72;
    if (typeof ctx.strokeText === 'function') {
      ctx.strokeText(numText, 0, 0);
    }
  }

  ctx.fillStyle = kit?.[3] ?? opts?.fillColor ?? jerseyAccent;
  if (typeof ctx.fillText === 'function') {
    ctx.fillText(numText, 0, 0);
  }
  ctx.restore();
}

// ============================================================================
// Arm & Hand Primitives (Shoulder-Anchored Space)
// ============================================================================

export interface ArmMetrics {
  shHalf: number;
  elbHalf: number;
  foreTopHalf: number;
  wristHalf: number;
  upperArmLen: number;
  foreArmLen: number;
}

export interface LinelessArmBaseOptions {
  forearmSleeveColor?: string;
  forearmSleeveShadeColor?: string;
  drawUpperSleeve?: (ctx: CanvasRenderingContext2D, m: ArmMetrics) => void;
  drawForearmOverlay?: (ctx: CanvasRenderingContext2D, m: ArmMetrics) => void;
  drawWristAccessory?: (ctx: CanvasRenderingContext2D, m: ArmMetrics) => void;
  drawHandOverride?: (ctx: CanvasRenderingContext2D, m: ArmMetrics) => void;
}

/**
 * Draws a pure lineless articulated hand in wrist-local space (zero dark ink outline).
 */
export function drawLinelessHand(
  ctx: CanvasRenderingContext2D,
  handMode: LinelessHandMode,
  skinFill: string,
  skinShade: string
): void {
  ctx.save();
  ctx.scale(1.14, 1.1);
  ctx.fillStyle = skinFill;

  switch (handMode) {
    case 'fist': {
      ctx.beginPath();
      ctx.ellipse(0.1, 1.7, 2.05, 1.95, 0.08, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = skinShade;
      ctx.beginPath();
      ctx.ellipse(-0.35, 1.95, 1.25, 1.3, 0.08, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = skinFill;
      ctx.beginPath();
      ctx.ellipse(1.1, 1.2, 0.85, 0.65, -0.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'flat_strike':
    case 'open_spread':
    case 'cupped_set':
    case 'relaxed':
    default: {
      const spread =
        handMode === 'open_spread' ? 1.15 : handMode === 'cupped_set' ? 0.7 : 0.23;
      ctx.beginPath();
      ctx.moveTo(-1.46, -0.4);
      ctx.quadraticCurveTo(-2.15, 1.0, -1.75, 2.9);
      for (let i = 0; i < 4; i++) {
        const x = -1.72 + i * 0.87;
        const end = x + 0.42 + (i - 1.5) * spread;
        const length =
          (i === 0 ? 4.7 : i === 2 ? 6.25 : 5.65) * (handMode === 'relaxed' ? 0.89 : 1);
        ctx.lineTo(end - 0.32, length - 0.3);
        ctx.quadraticCurveTo(end, length + 0.36, end + 0.32, length - 0.3);
        ctx.lineTo(x + 0.88, 2.9);
      }
      ctx.lineTo(2.65, 2.68);
      ctx.quadraticCurveTo(3.65, 2.74, 3.05, 1.96);
      ctx.lineTo(1.42, -0.4);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = skinShade;
      ctx.beginPath();
      ctx.moveTo(-1.46, -0.4);
      ctx.quadraticCurveTo(-2.1, 1.0, -1.7, 2.8);
      ctx.lineTo(-0.35, 3.0);
      ctx.lineTo(-0.3, -0.2);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

/**
 * Helper for clean lineless short/mid jersey sleeve caps in shoulder-local space.
 */
export function drawLinelessSleeveCap(
  ctx: CanvasRenderingContext2D,
  m: ArmMetrics,
  opts: {
    length: number;
    baseColor: string;
    shadeColor?: string;
    trimColor?: string;
    trimHeight?: number;
    cuffFlare?: number;
  }
): void {
  const cuffW = m.shHalf + (opts.cuffFlare ?? 0.5);
  const len = opts.length;
  const shade = opts.shadeColor ?? deriveGarmentShade(opts.baseColor, 1);

  ctx.fillStyle = opts.baseColor;
  ctx.beginPath();
  ctx.arc(0, 0, cuffW, Math.PI, 0, false);
  ctx.lineTo(cuffW - 0.2, len);
  ctx.lineTo(-cuffW + 0.2, len);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(-cuffW, 0);
  ctx.lineTo(-0.4, -1.6);
  ctx.lineTo(-0.7, len);
  ctx.lineTo(-cuffW + 0.2, len);
  ctx.closePath();
  ctx.fill();

  if (opts.trimColor) {
    const th = opts.trimHeight ?? 1.45;
    ctx.fillStyle = opts.trimColor;
    ctx.beginPath();
    ctx.moveTo(-cuffW + 0.2, len - th);
    ctx.lineTo(cuffW - 0.2, len - th);
    ctx.lineTo(cuffW - 0.2, len);
    ctx.lineTo(-cuffW + 0.2, len);
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * Draws a pure lineless arm (deltoid cap -> upper arm -> optional sleeve -> elbow -> forearm -> hand).
 * Zero dark ink outline strokes, zero `fillRect`.
 */
export function drawLinelessArmBase(
  ctx: CanvasRenderingContext2D,
  args: LinelessArmArgs,
  opts?: LinelessArmBaseOptions
): void {
  const {
    app,
    data,
    upperArmLen,
    foreArmLen,
    elbowBend,
    handRot,
    handMode,
    isBack,
    skinTones,
    rim,
  } = args;

  const isMaleArm = app.bodyType === 'male' || resolveBaseCharacterId(data.id) === 'nishikawa';
  const shHalf = isMaleArm ? 3.72 : 3.18;
  const elbHalf = isMaleArm ? 2.5 : 2.17;
  const foreTopHalf = isMaleArm ? 2.56 : 2.18;
  const wristHalf = isMaleArm ? 1.55 : 1.36;
  const metrics: ArmMetrics = {
    shHalf,
    elbHalf,
    foreTopHalf,
    wristHalf,
    upperArmLen,
    foreArmLen,
  };

  const skinFill = isBack ? skinTones.backBase : skinTones.base;
  const skinShadow = isBack ? skinTones.backShade : skinTones.shade;

  // 1. Upper arm + shoulder deltoid cap
  ctx.fillStyle = skinFill;
  ctx.beginPath();
  ctx.arc(0, 0, shHalf, Math.PI, 0, false);
  ctx.bezierCurveTo(
    shHalf + 0.5,
    upperArmLen * 0.28,
    elbHalf + 0.3,
    upperArmLen * 0.72,
    elbHalf,
    upperArmLen
  );
  ctx.arc(0, upperArmLen, elbHalf, 0, Math.PI, false);
  ctx.bezierCurveTo(
    -elbHalf - 0.25,
    upperArmLen * 0.72,
    -shHalf - 0.45,
    upperArmLen * 0.28,
    -shHalf,
    0
  );
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = skinShadow;
  ctx.beginPath();
  ctx.moveTo(-shHalf, 0);
  ctx.bezierCurveTo(
    -shHalf - 0.45,
    upperArmLen * 0.28,
    -elbHalf - 0.25,
    upperArmLen * 0.72,
    -elbHalf,
    upperArmLen
  );
  ctx.lineTo(-elbHalf + 1.25, upperArmLen);
  ctx.lineTo(-0.7, 0);
  ctx.closePath();
  ctx.fill();

  if (!isBack) {
    ctx.fillStyle = skinTones.light;
    ctx.beginPath();
    ctx.moveTo(shHalf - 1.2, 1.4);
    ctx.quadraticCurveTo(shHalf + 0.5, 7, elbHalf - 0.65, upperArmLen - 2);
    ctx.quadraticCurveTo(0.9, 8, shHalf - 1.2, 1.4);
    ctx.closePath();
    ctx.fill();
  }

  if (opts?.drawUpperSleeve) {
    opts.drawUpperSleeve(ctx, metrics);
  }

  // 2. Forearm (translate to elbow, rotate -elbowBend)
  ctx.save();
  ctx.translate(0, upperArmLen);
  ctx.rotate(-clampNumber(elbowBend, 0, (145 * Math.PI) / 180));

  const foreFill = opts?.forearmSleeveColor ?? skinFill;
  const foreShade = opts?.forearmSleeveShadeColor ?? skinShadow;

  ctx.fillStyle = foreFill;
  ctx.beginPath();
  ctx.moveTo(-foreTopHalf, 0);
  ctx.quadraticCurveTo(-foreTopHalf - 1.35, foreArmLen * 0.29, -wristHalf, foreArmLen);
  ctx.lineTo(wristHalf, foreArmLen);
  ctx.quadraticCurveTo(foreTopHalf + 1.15, foreArmLen * 0.29, foreTopHalf, 0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = foreShade;
  ctx.beginPath();
  ctx.moveTo(-foreTopHalf, 0);
  ctx.quadraticCurveTo(-foreTopHalf - 1.35, foreArmLen * 0.29, -wristHalf, foreArmLen);
  ctx.lineTo(-wristHalf + 0.85, foreArmLen);
  ctx.lineTo(-0.6, 0);
  ctx.closePath();
  ctx.fill();

  if (opts?.drawForearmOverlay) {
    opts.drawForearmOverlay(ctx, metrics);
  }

  if (opts?.drawWristAccessory) {
    opts.drawWristAccessory(ctx, metrics);
  }

  // Leading-edge court rim highlight
  if (!isBack && rim) {
    ctx.save();
    ctx.globalAlpha *= clampNumber(rim.alpha + 0.28, 0.22, 0.88);
    ctx.strokeStyle = rim.color;
    ctx.lineWidth = 1.15;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(foreTopHalf - 0.25, 1.5);
    ctx.lineTo(wristHalf - 0.12, foreArmLen - 1.5);
    ctx.stroke();
    ctx.restore();
  }

  // 3. Hand at wrist
  ctx.save();
  ctx.translate(0, foreArmLen);
  if (handRot !== 0) {
    ctx.rotate(handRot);
  }
  if (opts?.drawHandOverride) {
    opts.drawHandOverride(ctx, metrics);
  } else {
    drawLinelessHand(ctx, handMode, skinFill, skinShadow);
  }
  ctx.restore();

  ctx.restore();
}

// ============================================================================
// Leg, Knee Pad, Sock & Shoe Primitives (Hip-Anchored Leg-IK Space)
// ============================================================================

export function withLegKneeSpace(
  ctx: CanvasRenderingContext2D,
  args: Pick<LinelessLegArgs, 'legWidth' | 'thighLen' | 'ik'>,
  fn: () => void
): void {
  ctx.save();
  ctx.scale(1 / args.legWidth, 1);
  ctx.translate(0, args.thighLen);
  ctx.rotate(args.ik.kneeBend);
  ctx.scale(args.legWidth, 1);
  fn();
  ctx.restore();
}

export function withLegFootSpace(
  ctx: CanvasRenderingContext2D,
  args: Pick<LinelessLegArgs, 'legWidth' | 'shinLen' | 'ik' | 'footPitch'>,
  fn: () => void
): void {
  ctx.save();
  ctx.scale(1 / args.legWidth, 1);
  ctx.translate(0, args.shinLen);
  ctx.rotate(args.ik.hipFlex - args.ik.kneeBend + args.footPitch);
  fn();
  ctx.restore();
}

/**
 * Draws the sculpted pure lineless thigh + knee joint cap in hip-rotated thigh space.
 */
export function drawLinelessThigh(
  ctx: CanvasRenderingContext2D,
  args: Pick<LinelessLegArgs, 'thighLen' | 'isBack' | 'skinTones'>
): void {
  const { thighLen, isBack, skinTones } = args;
  const skinFill = isBack ? skinTones.backBase : skinTones.base;
  const skinShadow = isBack ? skinTones.backShade : skinTones.shade;
  const thighTopHalf = 6.1;
  const kneeHalf = 3.66;

  ctx.fillStyle = skinFill;
  ctx.beginPath();
  ctx.moveTo(-thighTopHalf, 0);
  ctx.bezierCurveTo(-7.6, 10, -4.25, 18, -kneeHalf, thighLen);
  ctx.quadraticCurveTo(0, thighLen + 1.8, kneeHalf, thighLen);
  ctx.bezierCurveTo(4.1, 19, 8.4, 15, thighTopHalf, 0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = skinShadow;
  ctx.beginPath();
  ctx.moveTo(-thighTopHalf, 0);
  ctx.bezierCurveTo(-7.6, 10, -4.25, 18, -kneeHalf, thighLen);
  ctx.lineTo(-kneeHalf + 2.2, thighLen);
  ctx.quadraticCurveTo(-1.1, thighLen * 0.42, -1.0, 0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = skinTones.deepShade;
  ctx.beginPath();
  ctx.moveTo(-thighTopHalf, 0);
  ctx.lineTo(thighTopHalf * 0.4, 0);
  ctx.quadraticCurveTo(-1.2, thighLen * 0.22, -thighTopHalf + 0.6, thighLen * 0.3);
  ctx.closePath();
  ctx.fill();

  if (!isBack) {
    ctx.fillStyle = skinTones.light;
    ctx.beginPath();
    ctx.moveTo(thighTopHalf - 1.6, 3.5);
    ctx.quadraticCurveTo(thighTopHalf + 0.4, thighLen * 0.45, kneeHalf - 0.4, thighLen - 2);
    ctx.lineTo(kneeHalf - 1.6, thighLen - 2);
    ctx.quadraticCurveTo(thighTopHalf - 1.0, thighLen * 0.45, thighTopHalf - 2.4, 3.5);
    ctx.closePath();
    ctx.fill();
  }

  // Seamless rounded knee cap fill
  ctx.fillStyle = skinFill;
  ctx.beginPath();
  ctx.arc(0, thighLen, kneeHalf, 0, Math.PI * 2);
  ctx.fill();
}

export interface ThighShortsCuffOptions {
  baseColor?: string;
  shadeColor?: string;
  trimColor?: string;
  sideStripeColor?: string;
  length?: number;
  style?: 'athletic_fitted' | 'compression_mid' | 'basketball_loose';
}

/**
 * Draws shorts cuff over the thigh in hip-rotated thigh space (pure lineless fills).
 */
export function drawLinelessThighCuff(
  ctx: CanvasRenderingContext2D,
  args: Pick<LinelessLegArgs, 'thighLen' | 'isBack' | 'shortsBase' | 'jerseyAccent'>,
  opts?: ThighShortsCuffOptions
): void {
  const { thighLen, isBack, shortsBase, jerseyAccent } = args;
  const rawBase = opts?.baseColor ?? shortsBase;
  const fill = isBack
    ? deriveGarmentShade(rawBase, CONFIG.animation.farGarmentDarkTier)
    : rawBase;
  const shade = opts?.shadeColor ?? deriveGarmentShade(rawBase, 2);
  const style = opts?.style ?? 'athletic_fitted';

  if (style === 'basketball_loose') {
    const cuffLen = opts?.length ?? thighLen * 0.48;
    const topL = -6.95;
    const topR = 6.95;
    const botL = -5.36;
    const botR = 5.51;

    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(topL, -1.2);
    ctx.lineTo(topR, -1.2);
    ctx.lineTo(botR, cuffLen);
    ctx.lineTo(botL, cuffLen);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.moveTo(topL, -1.2);
    ctx.lineTo(-1.2, -1.2);
    ctx.lineTo(-1.6, cuffLen);
    ctx.lineTo(botL, cuffLen);
    ctx.closePath();
    ctx.fill();

    if (opts?.sideStripeColor) {
      ctx.fillStyle = isBack ? deriveGarmentShade(opts.sideStripeColor, 1) : opts.sideStripeColor;
      ctx.beginPath();
      ctx.moveTo(-1.45, -1.2);
      ctx.lineTo(1.45, -1.2);
      ctx.lineTo(1.55, cuffLen);
      ctx.lineTo(-1.35, cuffLen);
      ctx.closePath();
      ctx.fill();
    }

    if (opts?.trimColor) {
      ctx.fillStyle = isBack ? deriveGarmentShade(opts.trimColor, 1) : opts.trimColor;
      ctx.beginPath();
      ctx.moveTo(botL, cuffLen - 1.5);
      ctx.lineTo(botR, cuffLen - 1.5);
      ctx.lineTo(botR, cuffLen);
      ctx.lineTo(botL, cuffLen);
      ctx.closePath();
      ctx.fill();
    }
    return;
  }

  const length = opts?.length ?? (style === 'compression_mid' ? thighLen - 2.0 : 10.6);
  const botR = length > 15 ? 4.15 : 6.75;
  const botL = length > 15 ? -4.0 : -6.55;

  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(-6.3, -0.2);
  ctx.quadraticCurveTo(-1, -5, 6.2, -0.4);
  ctx.quadraticCurveTo(7.8, length * 0.45, botR, length - 0.75);
  ctx.quadraticCurveTo(1, length - 1.8, botL, length + 0.25);
  ctx.quadraticCurveTo(-7.1, length * 0.55, -6.3, -0.2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(-6.3, -0.2);
  ctx.quadraticCurveTo(-7.0, length * 0.55, botL, length + 0.25);
  ctx.lineTo(botL + 2.2, length - 0.3);
  ctx.quadraticCurveTo(-3.2, length * 0.48, -1.5, -1.5);
  ctx.closePath();
  ctx.fill();

  const trim = opts?.trimColor ?? jerseyAccent;
  if (trim) {
    ctx.fillStyle = isBack ? deriveGarmentShade(trim, 1) : trim;
    ctx.beginPath();
    ctx.moveTo(botL + 0.1, length - 1.45);
    ctx.quadraticCurveTo(1, length - 2.9, botR - 0.05, length - 2.05);
    ctx.lineTo(botR, length - 0.75);
    ctx.quadraticCurveTo(1, length - 1.8, botL, length + 0.25);
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * Draws the sculpted pure lineless shin / calf in knee-rotated space.
 */
export function drawLinelessShin(
  ctx: CanvasRenderingContext2D,
  args: Pick<LinelessLegArgs, 'shinLen' | 'isBack' | 'skinTones' | 'rim' | 'isReflection'>
): void {
  const { shinLen, isBack, skinTones, rim, isReflection } = args;
  const skinFill = isBack ? skinTones.backBase : skinTones.base;
  const skinShadow = isBack ? skinTones.backShade : skinTones.shade;
  const calfTopHalf = 3.5;
  const calfBellyBack = 5.95;
  const calfBellyFront = 4.25;
  const ankleHalf = 1.9;

  ctx.fillStyle = skinFill;
  ctx.beginPath();
  ctx.moveTo(-calfTopHalf, -0.5);
  ctx.bezierCurveTo(
    -calfBellyBack,
    shinLen * 0.24,
    -calfBellyBack * 0.7,
    shinLen * 0.56,
    -ankleHalf,
    shinLen
  );
  ctx.lineTo(ankleHalf, shinLen);
  ctx.bezierCurveTo(
    calfBellyFront * 0.88,
    shinLen * 0.55,
    calfBellyFront,
    shinLen * 0.25,
    calfTopHalf,
    -0.5
  );
  ctx.closePath();
  ctx.fill();

  if (!isBack) {
    ctx.fillStyle = skinTones.light;
    ctx.beginPath();
    ctx.moveTo(2.9, 2);
    ctx.quadraticCurveTo(4.1, 7.8, 2.7, 17.5);
    ctx.quadraticCurveTo(1.25, 12, 2.9, 2);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = skinShadow;
  ctx.beginPath();
  ctx.moveTo(-calfTopHalf, -0.5);
  ctx.bezierCurveTo(
    -calfBellyBack,
    shinLen * 0.24,
    -calfBellyBack * 0.7,
    shinLen * 0.56,
    -ankleHalf,
    shinLen
  );
  ctx.lineTo(-ankleHalf + 1.25, shinLen);
  ctx.bezierCurveTo(-1.4, shinLen * 0.54, -1.5, shinLen * 0.25, -1.1, -0.5);
  ctx.closePath();
  ctx.fill();

  if (!isBack && !isReflection && rim) {
    ctx.save();
    ctx.globalAlpha *= clampNumber(rim.alpha + 0.18, 0.2, 0.82);
    ctx.strokeStyle = rim.color;
    ctx.lineWidth = 0.95;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(calfTopHalf - 0.35, 2.2);
    ctx.lineTo(ankleHalf - 0.15, shinLen - 2);
    ctx.stroke();
    ctx.restore();
  }
}

export interface LinelessSockOptions {
  style?: OutfitSockCut | 'none';
  baseColor?: string;
  shadeColor?: string;
  bands?: Array<{ offsetY: number; height: number; color: string }>;
  cuffFoldColor?: string;
}

/**
 * Draws pure lineless athletic socks in knee-rotated shin space (zero `fillRect`, zero dark outline).
 */
export function drawLinelessSock(
  ctx: CanvasRenderingContext2D,
  args: Pick<LinelessLegArgs, 'app' | 'shinLen' | 'isBack' | 'jerseyBase' | 'jerseyAccent'>,
  opts?: LinelessSockOptions
): void {
  const style = opts?.style ?? args.app.outfit.socks;
  if (style === 'none') return;

  const { shinLen, isBack, jerseyBase, jerseyAccent } = args;
  const sockRatio =
    style === 'knee_high' || style === 'striped_high'
      ? 0.82
      : style === 'crew'
        ? 0.52
        : 0.28;
  const sockTopY = shinLen * (1 - sockRatio);
  const topW =
    style === 'knee_high' || style === 'striped_high'
      ? 4.25
      : style === 'crew'
        ? 3.98
        : 2.95;
  const ankleHalf = 1.9;

  const rawBase = opts?.baseColor ?? '#FBF9F5';
  const fill = isBack
    ? deriveGarmentShade(rawBase, CONFIG.animation.farGarmentDarkTier)
    : rawBase;
  const shade = opts?.shadeColor ?? deriveGarmentShade(rawBase, isBack ? 2 : 1);

  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(-topW, sockTopY);
  ctx.quadraticCurveTo(-topW * 0.96, (sockTopY + shinLen) * 0.52, -ankleHalf - 0.2, shinLen);
  ctx.lineTo(ankleHalf + 0.2, shinLen);
  ctx.quadraticCurveTo(topW * 0.92, (sockTopY + shinLen) * 0.52, topW, sockTopY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(-topW, sockTopY);
  ctx.quadraticCurveTo(-topW * 0.96, (sockTopY + shinLen) * 0.52, -ankleHalf - 0.2, shinLen);
  ctx.lineTo(-ankleHalf + 1.1, shinLen);
  ctx.lineTo(-topW + 1.7, sockTopY);
  ctx.closePath();
  ctx.fill();

  const defaultBands: Array<{ offsetY: number; height: number; color: string }> =
    style === 'striped_high'
      ? [
          { offsetY: 1.0, height: 1.5, color: jerseyAccent },
          { offsetY: 3.1, height: 1.5, color: jerseyBase },
          { offsetY: 5.2, height: 1.1, color: jerseyAccent },
        ]
      : style === 'ankle'
        ? [{ offsetY: 0.8, height: 1.2, color: jerseyAccent }]
        : [
            { offsetY: 1.0, height: 1.5, color: jerseyAccent },
            { offsetY: 3.1, height: 1.0, color: jerseyBase },
          ];

  const bands = opts?.bands ?? defaultBands;
  for (const band of bands) {
    const y0 = sockTopY + band.offsetY;
    const y1 = Math.min(shinLen - 0.5, y0 + band.height);
    if (y1 <= y0) continue;
    const t0 = clampNumber((y0 - sockTopY) / Math.max(1, shinLen - sockTopY), 0, 1);
    const t1 = clampNumber((y1 - sockTopY) / Math.max(1, shinLen - sockTopY), 0, 1);
    const w0 = lerpNumber(topW, ankleHalf + 0.2, t0);
    const w1 = lerpNumber(topW, ankleHalf + 0.2, t1);
    ctx.fillStyle = isBack ? deriveGarmentShade(band.color, 2) : band.color;
    ctx.beginPath();
    ctx.moveTo(-w0 + 0.1, y0);
    ctx.lineTo(w0 - 0.1, y0);
    ctx.lineTo(w1 - 0.1, y1);
    ctx.lineTo(-w1 + 0.1, y1);
    ctx.closePath();
    ctx.fill();
  }

  if (opts?.cuffFoldColor) {
    ctx.fillStyle = isBack ? deriveGarmentShade(opts.cuffFoldColor, 2) : opts.cuffFoldColor;
    ctx.beginPath();
    ctx.roundRect(-topW - 0.2, sockTopY - 0.6, (topW + 0.2) * 2, 1.5, 0.5);
    ctx.fill();
  }
}

export interface LinelessKneePadOptions {
  style?: OutfitKneePadCut;
  baseColor?: string;
  shadeColor?: string;
  highlightColor?: string;
  trimColor?: string;
}

/**
 * Draws pure lineless knee pads in knee-rotated space (`compact`, `padded_pro`, `sleeve_guard`, `none`).
 */
export function drawLinelessKneePad(
  ctx: CanvasRenderingContext2D,
  args: Pick<LinelessLegArgs, 'app' | 'ik' | 'isBack' | 'jerseyBase' | 'jerseyAccent'>,
  opts?: LinelessKneePadOptions
): void {
  const style = opts?.style ?? args.app.outfit.kneePads;
  if (style === 'none') return;

  const { ik, isBack } = args;
  const rawBase = opts?.baseColor ?? '#343850';
  const fill = isBack
    ? deriveGarmentShade(rawBase, CONFIG.animation.farGarmentDarkTier)
    : rawBase;
  const shade = opts?.shadeColor ?? deriveGarmentShade(rawBase, 2);
  const highlight = opts?.highlightColor ?? mixHex(fill, '#FFFFFF', 0.25);

  ctx.save();
  ctx.rotate(-ik.kneeBend * 0.45);

  if (style === 'sleeve_guard') {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(-3.9, -6.2);
    ctx.quadraticCurveTo(0.2, -7.0, 4.0, -6.2);
    ctx.quadraticCurveTo(4.7, 0, 3.8, 6.2);
    ctx.quadraticCurveTo(0.2, 7.0, -3.9, 6.2);
    ctx.quadraticCurveTo(-3.4, 0, -3.9, -6.2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.moveTo(-3.9, -6.2);
    ctx.quadraticCurveTo(-3.4, 0, -3.9, 6.2);
    ctx.lineTo(-0.8, 6.4);
    ctx.lineTo(-0.8, -6.4);
    ctx.closePath();
    ctx.fill();

    if (opts?.trimColor) {
      ctx.fillStyle = isBack ? deriveGarmentShade(opts.trimColor, 1) : opts.trimColor;
      ctx.beginPath();
      ctx.roundRect(-3.8, -5.8, 7.6, 1.35, 0.4);
      ctx.fill();
    }
  } else {
    const scaleY = style === 'padded_pro' ? 1.15 : 0.92;
    const scaleX = style === 'padded_pro' ? 1.08 : 0.95;
    ctx.scale(scaleX, scaleY);

    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(-4.25, -4.4);
    ctx.quadraticCurveTo(0.2, -5.65, 4.1, -4.8);
    ctx.quadraticCurveTo(5.45, -0.7, 4.0, 4.4);
    ctx.quadraticCurveTo(1.0, 5.45, -4.38, 4.4);
    ctx.quadraticCurveTo(-3.74, 0, -4.25, -4.4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.moveTo(-4.25, -4.4);
    ctx.quadraticCurveTo(-3.74, 0, -4.38, 4.4);
    ctx.lineTo(-0.6, 4.8);
    ctx.quadraticCurveTo(-1.1, 0, -0.8, -4.9);
    ctx.closePath();
    ctx.fill();

    // Sculpted kneecap cushion highlight
    ctx.fillStyle = highlight;
    ctx.beginPath();
    ctx.ellipse(1.6, -0.8, 1.5, 2.3, 0.08, 0, Math.PI * 2);
    ctx.fill();

    if (opts?.trimColor) {
      ctx.fillStyle = isBack ? deriveGarmentShade(opts.trimColor, 1) : opts.trimColor;
      ctx.beginPath();
      ctx.roundRect(-2.6, -4.3, 5.4, 1.15, 0.4);
      ctx.fill();
    }
  }

  ctx.restore();
}

export interface LinelessShoeOptions {
  style?: OutfitShoeCut;
  upperColor?: string;
  shadeColor?: string;
  wingColor?: string;
  soleColor?: string;
  toeCapColor?: string;
  laceColor?: string;
  heelTabColor?: string;
}

/**
 * Draws a pure lineless floor-aligned court sneaker in foot space (`y = 0` ankle, sole at `y ≈ 4.3`).
 * Zero `fillRect`, zero dark silhouette outlines.
 */
export function drawLinelessShoe(
  ctx: CanvasRenderingContext2D,
  args: Pick<LinelessLegArgs, 'app' | 'isBack' | 'jerseyAccent' | 'rim' | 'isReflection'>,
  opts?: LinelessShoeOptions
): void {
  const { app, isBack, jerseyAccent, rim, isReflection } = args;
  const style = opts?.style ?? app.outfit.shoes;

  const rawUpper = opts?.upperColor ?? '#FFFFFF';
  const upperFill = isBack
    ? deriveGarmentShade(rawUpper, CONFIG.animation.farGarmentDarkTier)
    : rawUpper;
  const shadeFill = opts?.shadeColor ?? deriveGarmentShade(rawUpper, 2);
  const rawWing = opts?.wingColor ?? jerseyAccent;
  const wingFill = isBack ? deriveGarmentShade(rawWing, 1) : rawWing;
  const rawSole = opts?.soleColor ?? mixHex(jerseyAccent, '#FFE599', 0.4);
  const soleFill = isBack ? deriveGarmentShade(rawSole, 2) : rawSole;

  const collarTopY = style === 'high_ankle' ? -4.2 : -2.5;
  const toeLen = style === 'speed_runner' ? 9.1 : 8.5;

  // 1. Main shoe upper body
  ctx.fillStyle = upperFill;
  ctx.beginPath();
  ctx.moveTo(-2.9, -1.0);
  ctx.lineTo(-2.7, collarTopY);
  ctx.quadraticCurveTo(0.1, collarTopY + 1.2, 2.5, collarTopY - 0.1);
  ctx.lineTo(4.65, -0.58);
  ctx.quadraticCurveTo(toeLen, 0.15, toeLen + 0.1, 2.9);
  ctx.lineTo(toeLen - 0.4, 4.1);
  ctx.lineTo(-3.2, 4.1);
  ctx.quadraticCurveTo(-3.7, 1.8, -2.9, -1.0);
  ctx.closePath();
  ctx.fill();

  // 2. Heel cel shade
  ctx.fillStyle = shadeFill;
  ctx.beginPath();
  ctx.moveTo(-2.9, -0.8);
  ctx.lineTo(0.7, -0.6);
  ctx.lineTo(0.1, 3.1);
  ctx.lineTo(-3.1, 3.1);
  ctx.closePath();
  ctx.fill();

  // 3. Signature side wing / chevron graphic
  ctx.fillStyle = wingFill;
  ctx.beginPath();
  if (style === 'speed_runner') {
    ctx.moveTo(-1.8, 1.8);
    ctx.lineTo(3.6, 0.2);
    ctx.lineTo(4.8, 1.1);
    ctx.lineTo(0.8, 2.95);
    ctx.closePath();
  } else {
    ctx.moveTo(-0.3, 0.2);
    ctx.lineTo(3.3, 0.6);
    ctx.lineTo(1.7, 3.0);
    ctx.lineTo(-1.3, 3.0);
    ctx.closePath();
  }
  ctx.fill();

  // 4. Optional toe cap overlay
  if (opts?.toeCapColor) {
    ctx.fillStyle = isBack ? deriveGarmentShade(opts.toeCapColor, 2) : opts.toeCapColor;
    ctx.beginPath();
    ctx.moveTo(toeLen - 2.9, 0.2);
    ctx.quadraticCurveTo(toeLen, 0.4, toeLen + 0.1, 2.9);
    ctx.lineTo(toeLen - 2.4, 3.1);
    ctx.closePath();
    ctx.fill();
  }

  // 5. Optional heel pull tab / ankle strap
  if (opts?.heelTabColor) {
    ctx.fillStyle = isBack ? deriveGarmentShade(opts.heelTabColor, 2) : opts.heelTabColor;
    ctx.beginPath();
    ctx.roundRect(-3.1, collarTopY - 0.4, 2.2, 1.4, 0.4);
    ctx.fill();
  }

  // 6. Vector outsole (zero fillRect!)
  ctx.fillStyle = soleFill;
  ctx.beginPath();
  ctx.moveTo(-3.2, 3.0);
  ctx.lineTo(toeLen - 0.25, 3.0);
  ctx.quadraticCurveTo(toeLen + 0.15, 3.7, toeLen - 0.4, 4.35);
  ctx.lineTo(-3.2, 4.35);
  ctx.quadraticCurveTo(-3.45, 3.7, -3.2, 3.0);
  ctx.closePath();
  ctx.fill();

  // 7. Crisp lace ticks & front sheen
  if (opts?.laceColor !== 'none') {
    ctx.strokeStyle = opts?.laceColor ?? (isBack ? shadeFill : '#CBD5E1');
    ctx.lineWidth = 0.65;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(1.4, -1.25);
    ctx.lineTo(3.0, -1.65);
    ctx.moveTo(2.4, -0.45);
    ctx.lineTo(3.95, -0.85);
    ctx.stroke();
  }

  if (!isBack && !isReflection) {
    ctx.fillStyle = '#FFFDF5';
    ctx.beginPath();
    ctx.ellipse(6.0, 1.25, 1.35, 0.55, 0.16, 0, Math.PI * 2);
    ctx.fill();

    if (rim) {
      ctx.save();
      ctx.globalAlpha *= clampNumber(rim.alpha + 0.15, 0.2, 0.8);
      ctx.strokeStyle = rim.color;
      ctx.lineWidth = 0.85;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(4.65, -0.5);
      ctx.quadraticCurveTo(toeLen - 0.3, 0.2, toeLen, 2.7);
      ctx.stroke();
      ctx.restore();
    }
  }
}

export interface LinelessLegBaseOptions {
  thighCuff?: ThighShortsCuffOptions | null;
  sock?: LinelessSockOptions;
  kneePad?: LinelessKneePadOptions;
  shoe?: LinelessShoeOptions;
  drawThighOverlay?: (ctx: CanvasRenderingContext2D) => void;
  drawShinOverlay?: (ctx: CanvasRenderingContext2D) => void;
}

/**
 * Convenience composite rendering a complete pure lineless IK-aligned leg:
 * thigh -> optional thigh shorts cuff -> knee-rotated shin + sock + knee pad -> floor-aligned shoe.
 */
export function drawLinelessLegBase(
  ctx: CanvasRenderingContext2D,
  args: LinelessLegArgs,
  opts?: LinelessLegBaseOptions
): void {
  drawLinelessThigh(ctx, args);

  if (opts?.thighCuff !== null) {
    const defaultStyle =
      args.app.outfit.bottom === 'compression_mid'
        ? 'compression_mid'
        : args.app.bodyType === 'male'
          ? 'basketball_loose'
          : 'athletic_fitted';
    drawLinelessThighCuff(ctx, args, {
      style: defaultStyle,
      ...opts?.thighCuff,
    });
  }

  if (opts?.drawThighOverlay) {
    opts.drawThighOverlay(ctx);
  }

  withLegKneeSpace(ctx, args, () => {
    drawLinelessShin(ctx, args);
    drawLinelessSock(ctx, args, opts?.sock);
    if (opts?.drawShinOverlay) {
      opts.drawShinOverlay(ctx);
    }
    drawLinelessKneePad(ctx, args, opts?.kneePad);

    withLegFootSpace(ctx, args, () => {
      drawLinelessShoe(ctx, args, opts?.shoe);
    });
  });
}

