// Reusable procedural Canvas 2D VFX shape library, color interpolation, and lifetime curve evaluators.
// Zero per-frame object/array allocations; every silhouette uses crisp Bezier curves or geometric polygons.

import type { VfxCurveKind } from './types';

export type VfxShapeLayer = 'glow' | 'body' | 'core' | 'highlight';

export interface VfxLifecycleSample {
  alpha: number;
  scaleMult: number;
  phase: 'spawn' | 'anticipation' | 'peak' | 'decay' | 'despawn';
}

// Pre-allocated RGB lookup cache (quantized to 16 buckets per color pair) to avoid string churn in hot loops
const COLOR_LERP_CACHE = new Map<string, string>();
const MAX_COLOR_CACHE = 512;

function parseHexChannel(hex: string, offset: number, fallback: number): number {
  const code = hex.slice(offset, offset + 2);
  const v = parseInt(code, 16);
  return Number.isFinite(v) ? v : fallback;
}

function toHex2(n: number): string {
  const c = Math.max(0, Math.min(255, Math.round(n)));
  return c < 16 ? `0${c.toString(16)}` : c.toString(16);
}

/**
 * Interpolates two #RRGGBB colors with quantized caching so render loops allocate near-zero strings.
 */
export function lerpHexColor(hexA: string, hexB: string, t: number): string {
  const clamped = t <= 0 ? 0 : t >= 1 ? 1 : t;
  if (clamped === 0 || hexA === hexB) return hexA;
  if (clamped === 1) return hexB;

  const bucket = Math.round(clamped * 16);
  if (bucket === 0) return hexA;
  if (bucket === 16) return hexB;

  const key = `${hexA}|${hexB}|${bucket}`;
  const cached = COLOR_LERP_CACHE.get(key);
  if (cached) return cached;

  const aValid = hexA.length === 7 && hexA[0] === '#';
  const bValid = hexB.length === 7 && hexB[0] === '#';
  if (!aValid || !bValid) {
    return clamped < 0.5 ? hexA : hexB;
  }

  const r1 = parseHexChannel(hexA, 1, 255);
  const g1 = parseHexChannel(hexA, 3, 255);
  const b1 = parseHexChannel(hexA, 5, 255);
  const r2 = parseHexChannel(hexB, 1, 255);
  const g2 = parseHexChannel(hexB, 3, 255);
  const b2 = parseHexChannel(hexB, 5, 255);

  const frac = bucket / 16;
  const out = `#${toHex2(r1 + (r2 - r1) * frac)}${toHex2(g1 + (g2 - g1) * frac)}${toHex2(b1 + (b2 - b1) * frac)}`;

  if (COLOR_LERP_CACHE.size < MAX_COLOR_CACHE) {
    COLOR_LERP_CACHE.set(key, out);
  }
  return out;
}

const ALPHA_COLOR_CACHE = new Map<string, string>();

/**
 * Converts a #RRGGBB color to quantized rgba() string with Map caching to eliminate per-frame allocations.
 */
export function hexWithAlpha(hex: string, alpha: number): string {
  const clamped = alpha <= 0 ? 0 : alpha >= 1 ? 1 : alpha;
  const bucket = Math.round(clamped * 20);
  const key = `${hex}|${bucket}`;
  const cached = ALPHA_COLOR_CACHE.get(key);
  if (cached) return cached;

  const aVal = (bucket / 20).toFixed(2);
  let out: string;
  if (hex.length === 7 && hex[0] === '#') {
    const r = parseHexChannel(hex, 1, 255);
    const g = parseHexChannel(hex, 3, 255);
    const b = parseHexChannel(hex, 5, 255);
    out = `rgba(${r},${g},${b},${aVal})`;
  } else {
    out = `rgba(255,248,224,${aVal})`;
  }

  if (ALPHA_COLOR_CACHE.size < MAX_COLOR_CACHE) {
    ALPHA_COLOR_CACHE.set(key, out);
  }
  return out;
}

/**
 * Evaluates a normalized lifetime curve across SPAWN -> ANTICIPATION -> PEAK -> DECAY -> DESPAWN.
 * Eliminates harsh linear pop-in / pop-out artifacts.
 */
export function evaluateLifecycleEnvelope(
  ageNorm: number,
  curve: VfxCurveKind,
  out?: VfxLifecycleSample
): VfxLifecycleSample {
  const t = ageNorm <= 0 ? 0 : ageNorm >= 1 ? 1 : ageNorm;
  const target: VfxLifecycleSample = out ?? { alpha: 1, scaleMult: 1, phase: 'peak' };

  if (t >= 0.999) {
    target.alpha = 0;
    target.scaleMult = curve === 'snap_out' ? 1.08 : 0.72;
    target.phase = 'despawn';
    return target;
  }

  if (curve === 'pulse') {
    // Rapid ramp up to 0.22, bright hold, smooth bell taper
    if (t < 0.14) {
      const k = t / 0.14;
      target.alpha = k * k;
      target.scaleMult = 0.68 + k * 0.42;
      target.phase = t < 0.06 ? 'spawn' : 'anticipation';
    } else if (t < 0.36) {
      const k = (t - 0.14) / 0.22;
      target.alpha = 1;
      target.scaleMult = 1.1 - k * 0.08;
      target.phase = 'peak';
    } else {
      const k = (t - 0.36) / 0.64;
      const ease = 1 - k;
      target.alpha = ease * ease;
      target.scaleMult = 1.02 - k * 0.28;
      target.phase = 'decay';
    }
    return target;
  }

  if (curve === 'snap_out') {
    // Instant anime impact snap (peak immediately at 0..0.24, crisp tail decay)
    if (t < 0.06) {
      const k = t / 0.06;
      target.alpha = 0.72 + k * 0.28;
      target.scaleMult = 0.78 + k * 0.34;
      target.phase = 'spawn';
    } else if (t < 0.28) {
      target.alpha = 1;
      target.scaleMult = 1.12 - ((t - 0.06) / 0.22) * 0.1;
      target.phase = 'peak';
    } else {
      const k = (t - 0.28) / 0.72;
      target.alpha = Math.pow(1 - k, 1.55);
      target.scaleMult = 1.02 + k * 0.08;
      target.phase = 'decay';
    }
    return target;
  }

  if (curve === 'anticipate') {
    // Windup convergence: slight dip before peaking cleanly near 0.62, then taper
    if (t < 0.18) {
      const k = t / 0.18;
      target.alpha = k * 0.85;
      target.scaleMult = 0.65 + k * 0.2;
      target.phase = 'anticipation';
    } else if (t < 0.62) {
      const k = (t - 0.18) / 0.44;
      target.alpha = 0.85 + Math.sin(k * Math.PI) * 0.15;
      target.scaleMult = 0.85 + k * 0.25;
      target.phase = 'peak';
    } else {
      const k = (t - 0.62) / 0.38;
      target.alpha = (1 - k) * (1 - k);
      target.scaleMult = 1.1 - k * 0.38;
      target.phase = 'decay';
    }
    return target;
  }

  // Smooth default 'linear' (non-abrupt fade-in + eased out)
  if (t < 0.1) {
    const k = t / 0.1;
    target.alpha = k;
    target.scaleMult = 0.82 + k * 0.18;
    target.phase = 'spawn';
  } else {
    const k = (t - 0.1) / 0.9;
    target.alpha = Math.pow(1 - k, 1.35);
    target.scaleMult = 1.0;
    target.phase = t < 0.35 ? 'peak' : 'decay';
  }
  return target;
}

/**
 * Deterministic hash in [0, 1) from integer index & seed. Zero heap allocations.
 */
export function seededUnit(seed: number, index: number): number {
  const s = Math.sin((seed * 17.31 + index * 31.73) * 12.9898) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Draws a tapered Bezier energy arc with razor-sharp pointed tips.
 */
export function drawEnergyArc(
  ctx: CanvasRenderingContext2D,
  radius: number,
  sweepRad: number,
  thickness: number,
  layer: VfxShapeLayer,
  color: string,
  outlineColor: string
): void {
  const half = Math.max(0.25, sweepRad * 0.5);
  const w =
    layer === 'glow'
      ? thickness * 1.65
      : layer === 'body'
        ? thickness
        : layer === 'core'
          ? thickness * 0.48
          : thickness * 0.24;

  const rOuter = radius + w * 0.55;
  const rInner = Math.max(2, radius - w * 0.45);
  const ctrlMid = radius + w * 0.95;
  const ctrlInner = Math.max(2, radius - w * 0.65);

  const sx = Math.cos(-half) * radius;
  const sy = Math.sin(-half) * radius;
  const ex = Math.cos(half) * radius;
  const ey = Math.sin(half) * radius;

  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.quadraticCurveTo(ctrlMid, 0, ex, ey);
  ctx.quadraticCurveTo(ctrlInner, 0, sx, sy);
  ctx.closePath();

  if (layer === 'body') {
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = Math.max(1.1, thickness * 0.14);
    ctx.stroke();
  } else {
    // Keep parameter referenced consistently
    void rOuter;
    void rInner;
    ctx.fillStyle = color;
    ctx.fill();
  }
}

/**
 * Draws a dramatic anime crescent slash silhouette with pointed horns and cel shadow edge.
 */
export function drawCrescentSlash(
  ctx: CanvasRenderingContext2D,
  radius: number,
  sweepRad: number,
  thickness: number,
  layer: VfxShapeLayer,
  color: string,
  outlineColor: string
): void {
  const half = Math.max(0.45, Math.min(2.3, sweepRad * 0.5));
  const w =
    layer === 'glow'
      ? thickness * 1.65
      : layer === 'body'
        ? thickness
        : layer === 'core'
          ? thickness * 0.52
          : thickness * 0.22;

  const tipX = Math.cos(-half) * radius;
  const tipY = Math.sin(-half) * radius;
  const tailX = Math.cos(half) * radius;
  const tailY = Math.sin(half) * radius;

  const outerMidX = radius + w * 0.92;
  const innerMidX = Math.max(3, radius - w * 0.55);

  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.bezierCurveTo(
    Math.cos(-half * 0.45) * (radius + w * 0.65),
    Math.sin(-half * 0.45) * (radius + w * 0.65),
    outerMidX,
    radius * 0.14,
    tailX,
    tailY
  );
  ctx.bezierCurveTo(
    innerMidX,
    radius * 0.08,
    Math.cos(-half * 0.45) * Math.max(2, radius - w * 0.18),
    Math.sin(-half * 0.45) * Math.max(2, radius - w * 0.18),
    tipX,
    tipY
  );
  ctx.closePath();

  ctx.fillStyle = color;
  ctx.fill();
  if (layer === 'body') {
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
}

/**
 * Draws a crisp multi-point anime impact star with optional primary-axis elongation.
 */
export function drawSharpImpactStar(
  ctx: CanvasRenderingContext2D,
  outerR: number,
  points: number,
  asymmetry: number,
  layer: VfxShapeLayer,
  color: string,
  outlineColor: string
): void {
  const spikeCount = Math.max(4, Math.min(8, points));
  const scale =
    layer === 'glow' ? 1.44 : layer === 'body' ? 1.0 : layer === 'core' ? 0.58 : 0.34;
  const rBase = outerR * scale;
  const rInner = rBase * 0.22;
  const step = Math.PI / spikeCount;

  ctx.beginPath();
  for (let i = 0; i < spikeCount * 2; i++) {
    const a = i * step;
    const isOuter = i % 2 === 0;
    let r = isOuter ? rBase : rInner;
    if (isOuter && i % 4 === 0) {
      r *= 1 + asymmetry * 0.45;
    } else if (isOuter) {
      r *= 1 - asymmetry * 0.15;
    }
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();

  ctx.fillStyle = color;
  ctx.fill();
  if (layer === 'body') {
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
}

/**
 * Draws a directionally stretched, irregularly jagged anime shockwave contour (supports anisotropic 3D tilt via stretchY).
 */
export function drawIrregularShockwave(
  ctx: CanvasRenderingContext2D,
  radius: number,
  stretchX: number,
  stretchY: number,
  seed: number,
  roughness: number,
  thickness: number,
  layer: VfxShapeLayer,
  color: string,
  outlineColor: string
): void {
  const segs = 20;
  const r = Math.max(4, radius);
  const jaggedAmp = roughness * r;
  // Preserve crispness along compressed perspective axis when drawing 3D anisotropic shockwaves (stretchY ~ 0.35)
  const minorJitterScale = Math.min(1, Math.max(0.28, stretchY));

  ctx.beginPath();
  for (let i = 0; i <= segs; i++) {
    const idx = i % segs;
    const a = (idx / segs) * Math.PI * 2;
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    const jitter = (seededUnit(seed, idx) - 0.5) * 2 * jaggedAmp;
    const spike = idx % 3 === 0 ? jaggedAmp * 0.48 : 0;
    const delta = jitter + spike;
    const radX = Math.max(3, r + delta) * stretchX;
    const radY = Math.max(2, r + delta * minorJitterScale) * stretchY;
    const px = cosA * radX;
    const py = sinA * radY;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();

  ctx.lineJoin = 'round';
  if (layer === 'glow') {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(3, thickness * 2.1);
    ctx.stroke();
  } else if (layer === 'body') {
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = Math.max(2, thickness + 2.2);
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.4, thickness);
    ctx.stroke();
  } else if (layer === 'core') {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.1, thickness * 0.48);
    ctx.stroke();
  } else {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(0.9, thickness * 0.24);
    ctx.stroke();
  }
}

/**
 * Draws a crisp angular lightning/kinetic spark bolt oriented along +X from (-len*0.4..len*0.6).
 */
export function drawLightningBranch(
  ctx: CanvasRenderingContext2D,
  length: number,
  width: number,
  seed: number,
  segments: number,
  layer: VfxShapeLayer,
  color: string,
  outlineColor: string
): void {
  const segs = Math.max(3, Math.min(7, segments));
  const halfLen = length * 0.5;
  const wScale = layer === 'glow' ? 2.1 : layer === 'body' ? 1.0 : layer === 'core' ? 0.52 : 0.25;

  ctx.beginPath();
  ctx.moveTo(-halfLen, 0);
  for (let i = 1; i < segs; i++) {
    const frac = i / segs;
    const dir = i % 2 === 0 ? 1 : -1;
    const offset = dir * width * (0.45 + seededUnit(seed, i) * 0.65);
    ctx.lineTo(-halfLen + frac * length, offset);
  }
  ctx.lineTo(halfLen, 0);

  ctx.lineCap = 'round';
  ctx.lineJoin = 'miter';
  if (layer === 'body') {
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = Math.max(2.2, width * 0.36 + 1.8);
    ctx.stroke();
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.0, width * 0.26 * wScale);
  ctx.stroke();
}

/**
 * Draws a sinuous Bezier flame tongue / energy plume tapering to a sharp tip along +X.
 */
export function drawFlameTongue(
  ctx: CanvasRenderingContext2D,
  length: number,
  width: number,
  bend: number,
  layer: VfxShapeLayer,
  color: string,
  outlineColor: string
): void {
  const scale = layer === 'glow' ? 1.38 : layer === 'body' ? 1.0 : layer === 'core' ? 0.64 : 0.34;
  const len = length * (layer === 'core' ? 0.78 : scale);
  const hw = width * 0.5 * scale;
  const tipBend = bend * hw * 1.4;

  ctx.beginPath();
  ctx.moveTo(-len * 0.3, 0);
  ctx.bezierCurveTo(-len * 0.1, -hw * 1.25, len * 0.35, -hw * 0.8 + tipBend * 0.5, len * 0.75, tipBend);
  ctx.bezierCurveTo(len * 0.32, hw * 0.82 + tipBend * 0.45, -len * 0.1, hw * 1.22, -len * 0.3, 0);
  ctx.closePath();

  ctx.fillStyle = color;
  ctx.fill();
  if (layer === 'body') {
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
}

/**
 * Draws a sharp faceted ice crystal / emerald shard diamond along +X.
 */
export function drawIceShard(
  ctx: CanvasRenderingContext2D,
  length: number,
  width: number,
  facetBias: number,
  layer: VfxShapeLayer,
  color: string,
  outlineColor: string
): void {
  const scale = layer === 'glow' ? 1.36 : layer === 'body' ? 1.0 : layer === 'core' ? 0.58 : 0.3;
  const fwd = length * 0.62 * scale;
  const back = length * 0.38 * scale;
  const hw = width * 0.5 * scale;
  const shoulder = (facetBias - 0.5) * lenOffset(length, scale);

  ctx.beginPath();
  ctx.moveTo(fwd, 0);
  ctx.lineTo(shoulder + fwd * 0.12, -hw);
  ctx.lineTo(-back, -hw * 0.35);
  ctx.lineTo(-back * 1.15, 0);
  ctx.lineTo(-back, hw * 0.35);
  ctx.lineTo(shoulder - fwd * 0.08, hw);
  ctx.closePath();

  ctx.fillStyle = color;
  ctx.fill();
  if (layer === 'body') {
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
}

function lenOffset(length: number, scale: number): number {
  return length * 0.12 * scale;
}

/**
 * Draws a flowing S-curve anime wind / light ribbon oriented along +X.
 */
export function drawWindRibbon(
  ctx: CanvasRenderingContext2D,
  length: number,
  width: number,
  wavePhase: number,
  amp: number,
  layer: VfxShapeLayer,
  color: string
): void {
  const half = length * 0.5;
  const hw =
    width * (layer === 'glow' ? 0.92 : layer === 'body' ? 0.52 : layer === 'core' ? 0.26 : 0.14);
  const w1 = Math.sin(wavePhase) * amp;
  const w2 = -Math.sin(wavePhase + 1.1) * amp;

  ctx.beginPath();
  ctx.moveTo(-half, w1 * 0.25);
  ctx.bezierCurveTo(-half * 0.3, w1 - hw, half * 0.3, w2 - hw, half, w2 * 0.2);
  ctx.bezierCurveTo(half * 0.3, w2 + hw, -half * 0.3, w1 + hw, -half, w1 * 0.25);
  ctx.closePath();

  ctx.fillStyle = color;
  ctx.fill();
}

/**
 * Draws an energy ring with perspective squashY and clean stroke weighting.
 */
export function drawEnergyRing(
  ctx: CanvasRenderingContext2D,
  radius: number,
  squashY: number,
  thickness: number,
  layer: VfxShapeLayer,
  color: string,
  outlineColor: string
): void {
  const rx = Math.max(2, radius);
  const ry = Math.max(2, radius * squashY);

  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);

  if (layer === 'glow') {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2.5, thickness * 2.2);
    ctx.stroke();
  } else if (layer === 'body') {
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = Math.max(2.0, thickness + 2.0);
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.2, thickness);
    ctx.stroke();
  } else if (layer === 'core') {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.0, thickness * 0.45);
    ctx.stroke();
  } else {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(0.8, thickness * 0.22);
    ctx.stroke();
  }
}

/**
 * Draws a sleek tapered directional streak aligned with velocity (+X).
 */
export function drawDirectionalStreak(
  ctx: CanvasRenderingContext2D,
  length: number,
  thickness: number,
  layer: VfxShapeLayer,
  color: string
): void {
  const len = length * (layer === 'glow' ? 1.25 : layer === 'body' ? 1.0 : layer === 'core' ? 0.72 : 0.45);
  const hw = thickness * (layer === 'glow' ? 0.95 : layer === 'body' ? 0.5 : layer === 'core' ? 0.28 : 0.14);

  ctx.beginPath();
  ctx.moveTo(len * 0.55, 0);
  ctx.quadraticCurveTo(len * 0.1, -hw, -len * 0.45, 0);
  ctx.quadraticCurveTo(len * 0.1, hw, len * 0.55, 0);
  ctx.closePath();

  ctx.fillStyle = color;
  ctx.fill();
}

/**
 * Draws a crisp polygonal fragment / debris shard determined by seed (zero random jitter).
 */
export function drawFragmentParticle(
  ctx: CanvasRenderingContext2D,
  size: number,
  aspect: number,
  seed: number,
  layer: VfxShapeLayer,
  color: string,
  outlineColor: string
): void {
  const scale = layer === 'glow' ? 1.38 : layer === 'body' ? 1.0 : layer === 'core' ? 0.55 : 0.28;
  const r = size * scale;
  const sides = seed % 2 === 0 ? 4 : 5;

  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 + (seededUnit(seed, i) - 0.5) * 0.35;
    const rad = r * (0.68 + seededUnit(seed + 7, i) * 0.55);
    const px = Math.cos(a) * rad * aspect;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();

  ctx.fillStyle = color;
  ctx.fill();
  if (layer === 'body') {
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }
}

/**
 * Draws an angular hexagonal/octagonal barrier plate for defensive block skills.
 */
export function drawDefensivePlate(
  ctx: CanvasRenderingContext2D,
  radius: number,
  sides: number,
  thickness: number,
  layer: VfxShapeLayer,
  color: string,
  outlineColor: string
): void {
  const n = Math.max(5, Math.min(8, sides));
  const r = Math.max(4, radius);
  const safeOutline = outlineColor && outlineColor.startsWith('#') ? outlineColor : '#3A2A2A';

  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI * 0.5;
    const px = Math.cos(a) * r * 0.88;
    const py = Math.sin(a) * r * 1.08;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();

  if (layer === 'glow') {
    // Crisp colored rim halo only (never solid white fill)
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2.0, thickness * 1.15);
    ctx.stroke();
  } else if (layer === 'body') {
    // Rule 2: Primary color fill capped at <= 0.55 alpha + 2px colorDeep outer contour
    const prevAlpha = ctx.globalAlpha;
    ctx.globalAlpha = Math.min(0.55, prevAlpha * 0.45);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.globalAlpha = prevAlpha;

    ctx.strokeStyle = safeOutline;
    ctx.lineWidth = Math.max(2.0, thickness + 2.0);
    ctx.stroke();

    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.4, thickness * 0.78);
    ctx.stroke();
  } else if (layer === 'core') {
    // Small inner hex wireframe accent only (no solid white fill)
    ctx.beginPath();
    const innerR = r * 0.42;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI * 0.5;
      const px = Math.cos(a) * innerR * 0.88;
      const py = Math.sin(a) * innerR * 1.08;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.2, thickness * 0.4);
    ctx.stroke();
  } else {
    // Thin specular edge highlight stroke only
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.0, thickness * 0.25);
    ctx.stroke();
  }
}
