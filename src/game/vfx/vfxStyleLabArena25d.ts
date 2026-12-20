// Arena 2.5D Cinematic VFX Style Renderer + 4 Missing Scenario Renderers for VFX Style Lab.
// Aesthetic: Korean Webtoon / Manhwa Cinematic Impact FX (high-contrast multi-pass energy cores,
// dark atmospheric echo trails, Cyan-Red RGB chromatic aberration splits, 2.5D flat-perspective
// court shockwaves, air refraction distortion lenses, and stark B&W impact frames).
// Strictly ZERO ctx.shadowBlur, ZERO external images, 100% Canvas 2D vector & radial gradients.

import { hexWithAlpha } from '../vfxShapes.ts';
import { PREVIEW_WORLD_FLOOR_Y } from './vfxPreviewDirector.ts';
import type { StyleRenderContext, VfxStyleId } from './vfxStyleLab.ts';

const TAU = Math.PI * 2;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function clamp01(v: number): number {
  return clamp(v, 0, 1);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function pseudoRand(seed: number, idx: number): number {
  let h = (seed ^ Math.imul(idx + 1, 374761393)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Shared Arena 2.5D multi-pass jagged lightning bolt (dark echo + RGB chromatic split +
 * outer energy sheath + mid glow + white-hot core + optional rebound bounce fork).
 */
function drawArena25dLightningBolt(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  alpha: number,
  primary: string,
  secondary: string,
  highlight: string,
  sc: number,
  lw: number,
  clockSec: number,
  withBounce: boolean
): void {
  if (alpha <= 0.01) return;
  const seed = Math.floor(clockSec * 24);
  const buildPts = (sx: number, sy: number, ex: number, ey: number, jitterScale: number) => {
    const pts: Array<{ x: number; y: number }> = [{ x: sx, y: sy }];
    const steps = 7;
    for (let i = 1; i < steps; i++) {
      const f = i / steps;
      const bx = lerp(sx, ex, f);
      const by = lerp(sy, ey, f);
      const jag = ((i % 2 === 0 ? 1 : -1) * (10 + ((i * 29 + seed * 13) % 14))) * jitterScale * sc;
      pts.push({ x: bx + jag, y: by - jag * 0.25 });
    }
    pts.push({ x: ex, y: ey });
    return pts;
  };

  const mainPts = buildPts(x0, y0, x1, y1, 1.0);
  const strokePoly = (
    pts: Array<{ x: number; y: number }>,
    dx: number,
    dy: number,
    color: string,
    width: number
  ) => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x + dx, pts[0].y + dy);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x + dx, pts[i].y + dy);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = 'miter';
    ctx.lineCap = 'round';
    ctx.stroke();
  };

  ctx.save();
  ctx.globalAlpha *= clamp01(alpha);

  // 1. Dark atmospheric echo shadow offset behind bolt (signature Manhwa contrast)
  strokePoly(mainPts, -14 * sc, 5 * sc, 'rgba(18, 12, 10, 0.45)', 11.5 * lw);

  // 2. Cyan-Red Chromatic Aberration RGB Split
  strokePoly(mainPts, -3.5 * sc, -1.5 * sc, 'rgba(0, 232, 255, 0.72)', 7.6 * lw);
  strokePoly(mainPts, 3.5 * sc, 1.5 * sc, 'rgba(255, 42, 95, 0.72)', 7.6 * lw);

  // 3. Multi-pass hot energy bolt (outer aura -> main energy -> white-hot core)
  strokePoly(mainPts, 0, 0, hexWithAlpha(primary, 0.68), 13.5 * lw);
  strokePoly(mainPts, 0, 0, secondary, 7.2 * lw);
  strokePoly(mainPts, 0, 0, highlight, 3.0 * lw);

  // 4. Secondary ricochet fork bouncing off the court
  if (withBounce) {
    const bouncePts = [
      { x: x1, y: y1 },
      { x: x1 + 28 * sc, y: y1 - 24 * sc },
      { x: x1 + 54 * sc, y: y1 - 40 * sc },
    ];
    strokePoly(bouncePts, 0, 0, secondary, 4.6 * lw);
    strokePoly(bouncePts, 0, 0, highlight, 1.9 * lw);
  }

  ctx.restore();
}

/**
 * Shared Arena 2.5D flattened-perspective court floor shockwave (ellipse ratio 0.34,
 * bright core glow pool, Cyan/Red chromatic split ring, bold white-hot ring & radial sparks).
 */
function drawArena25dFloorShockwave(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  progress: number,
  primary: string,
  secondary: string,
  highlight: string,
  sc: number,
  lw: number,
  density: number
): void {
  const p = clamp01(progress);
  const expand = easeOutCubic(p);
  const fade = Math.max(0, 1 - p * p);
  if (fade <= 0.01) return;

  const rx = (22 + expand * 102) * sc;
  const ry = rx * 0.34;

  ctx.save();
  ctx.globalAlpha *= fade;

  // Flat radial glow pool on court surface
  const poolGrad = ctx.createRadialGradient(cx, cy, 3 * sc, cx, cy, rx * 0.9);
  poolGrad.addColorStop(0, hexWithAlpha(highlight, 0.92));
  poolGrad.addColorStop(0.45, hexWithAlpha(secondary, 0.52));
  poolGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, 0.34);
  ctx.fillStyle = poolGrad;
  ctx.beginPath();
  ctx.arc(0, 0, rx * 0.9, 0, TAU);
  ctx.fill();
  ctx.restore();

  // Chromatic outer ring split (Cyan left / Crimson right)
  ctx.strokeStyle = 'rgba(0, 232, 255, 0.58)';
  ctx.lineWidth = Math.max(1.5, 9 * (1 - p * 0.6) * lw);
  ctx.beginPath();
  ctx.ellipse(cx - 3.5 * sc, cy, rx + 3 * sc, ry + 1.2 * sc, 0, 0, TAU);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 42, 95, 0.58)';
  ctx.beginPath();
  ctx.ellipse(cx + 3.5 * sc, cy, rx + 3 * sc, ry + 1.2 * sc, 0, 0, TAU);
  ctx.stroke();

  // Outer energy ring + bold white-hot compression ring + inner core ellipse
  ctx.strokeStyle = primary;
  ctx.lineWidth = Math.max(2, 12.5 * (1 - p * 0.55) * lw);
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 1.05, ry * 1.05, 0, 0, TAU);
  ctx.stroke();

  ctx.strokeStyle = highlight;
  ctx.lineWidth = Math.max(1.5, 7.5 * (1 - p * 0.55) * lw);
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
  ctx.stroke();

  ctx.strokeStyle = secondary;
  ctx.lineWidth = Math.max(1.2, 3.0 * (1 - p * 0.5) * lw);
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.62, ry * 0.62, 0, 0, TAU);
  ctx.stroke();

  // Radial upward sparks & court dust shards
  const sparkCount = Math.round(12 * density);
  for (let i = 0; i < sparkCount; i++) {
    const ang = (i / Math.max(1, sparkCount)) * TAU + 0.2;
    const dist = (14 + expand * (62 + (i % 3) * 20)) * sc;
    const sx = cx + Math.cos(ang) * dist;
    const sy = cy + Math.sin(ang) * dist * 0.34 - (1 - p) * (10 + (i % 4) * 9) * sc;
    ctx.strokeStyle = i % 2 === 0 ? highlight : secondary;
    ctx.lineWidth = 1.9 * lw;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - Math.cos(ang) * 11 * sc, sy - Math.sin(ang) * 4 * sc + 5 * sc);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Shared Arena 2.5D refractive air-lens distortion arcs around high-energy impact zones.
 */
function drawArena25dAirRefraction(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  strength: number,
  highlight: string,
  sc: number,
  lw: number
): void {
  const s = clamp01(strength);
  if (s <= 0.02) return;
  ctx.save();
  ctx.globalAlpha *= s * 0.78;

  for (let i = 0; i < 3; i++) {
    const r = (30 + i * 28 + (1 - s) * 44) * sc;
    ctx.strokeStyle = i === 0 ? 'rgba(255, 255, 255, 0.85)' : hexWithAlpha(highlight, 0.45);
    ctx.lineWidth = Math.max(1.2, (3.2 - i * 0.7) * lw);
    ctx.beginPath();
    ctx.arc(cx, cy, r, -0.7 + i * 0.5, 1.3 + i * 0.5);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(130, 226, 255, 0.58)';
    ctx.lineWidth = 1.8 * lw;
    ctx.beginPath();
    ctx.arc(cx + 2.5 * sc, cy - 1.5 * sc, r + 3 * sc, Math.PI - 0.5 + i * 0.4, Math.PI + 1.4 + i * 0.4);
    ctx.stroke();
  }

  const ringGrad = ctx.createRadialGradient(cx, cy, 22 * sc, cx, cy, 98 * sc);
  ringGrad.addColorStop(0, 'rgba(255,255,255,0)');
  ringGrad.addColorStop(0.68, 'rgba(255,255,255,0.18)');
  ringGrad.addColorStop(0.84, 'rgba(120,230,255,0.14)');
  ringGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = ringGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 98 * sc, 0, TAU);
  ctx.fill();

  ctx.restore();
}

// ============================================================================
// STYLE 10: ARENA 2.5D CINEMATIC (MANHWA / WEBTOON IMPACT FX)
// Handles ALL 12 Style Lab scenarios with bespoke Arena 2.5D visual language.
// ============================================================================

export function drawArena25dStyleBack(rc: StyleRenderContext): void {
  const { ctx, scenario, palette, tuning, localT, cycleSec, frame, elapsed, charHeightScale, seed } = rc;
  const sc = tuning.scale;
  const lw = tuning.lineWeight;
  const cx = frame.worldX;
  const floorY = PREVIEW_WORLD_FLOOR_Y;
  const torsoY = frame.worldY - 64 * charHeightScale;

  ctx.save();

  if (scenario === 'aura') {
    // 1. Volumetric backlit stadium rim beam + glossy floor energy pool
    const beamGrad = ctx.createLinearGradient(cx - 24 * sc, torsoY - 120 * sc, cx + 44 * sc, floorY);
    beamGrad.addColorStop(0, hexWithAlpha(palette.secondary, 0.24));
    beamGrad.addColorStop(0.65, hexWithAlpha(palette.primary, 0.1));
    beamGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(cx - 34 * sc, torsoY - 125 * sc);
    ctx.lineTo(cx + 34 * sc, torsoY - 125 * sc);
    ctx.lineTo(cx + 88 * sc, floorY + 6 * sc);
    ctx.lineTo(cx - 88 * sc, floorY + 6 * sc);
    ctx.closePath();
    ctx.fill();

    // 2. Flat 2.5D concentric electric floor rings
    for (let r = 0; r < 2; r++) {
      const p = (elapsed * 1.1 + r * 0.5) % 1;
      const rx = (30 + easeOutCubic(p) * 52) * sc;
      const ry = rx * 0.32;
      ctx.globalAlpha = (1 - p) * 0.85;
      ctx.strokeStyle = 'rgba(0, 232, 255, 0.55)';
      ctx.lineWidth = 2.6 * lw;
      ctx.beginPath();
      ctx.ellipse(cx - 2.5 * sc, floorY, rx, ry, 0, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = r === 0 ? palette.secondary : palette.highlight;
      ctx.lineWidth = 2.2 * lw;
      ctx.beginPath();
      ctx.ellipse(cx, floorY, rx, ry, 0, 0, TAU);
      ctx.stroke();
    }

    // 3. Rising crackling Webtoon lightning arcs framing silhouette
    ctx.globalAlpha = 0.92;
    const arcCount = Math.round(4 * tuning.density);
    for (let i = 0; i < arcCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const phase = (elapsed * 1.8 + i * 0.27) % 1;
      const sx = cx + side * (28 + (i % 3) * 10) * sc;
      const sy = floorY - 8 - phase * 48 * sc;
      const ey = sy - (46 + pseudoRand(seed, i) * 32) * sc;
      const ex = sx + side * (8 + Math.sin(elapsed * 8 + i) * 10) * sc;
      drawArena25dLightningBolt(
        ctx,
        sx,
        sy,
        ex,
        ey,
        Math.sin(phase * Math.PI) * 0.9,
        palette.primary,
        palette.secondary,
        palette.highlight,
        sc * 0.58,
        lw * 0.55,
        elapsed + i * 0.3,
        false
      );
    }
  } else if (scenario === 'charge_windup') {
    const u = clamp01(localT / (cycleSec * 0.78));
    // Converging high-contrast 2.5D pressure rings + chromatic ground pull
    const rings = Math.round(3 * tuning.density);
    for (let i = 0; i < rings; i++) {
      const p = (u * 2.1 + i / rings) % 1;
      const rx = (82 * (1 - p) + 14) * sc;
      const ry = rx * 0.32;
      ctx.globalAlpha = p * 0.9;
      ctx.strokeStyle = 'rgba(0, 232, 255, 0.55)';
      ctx.lineWidth = 2.6 * lw;
      ctx.beginPath();
      ctx.ellipse(cx - 2.5 * sc, floorY, rx, ry, 0, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = i % 2 === 0 ? palette.secondary : palette.highlight;
      ctx.lineWidth = (1.8 + p * 2.2) * lw;
      ctx.beginPath();
      ctx.ellipse(cx, floorY, rx, ry, 0, 0, TAU);
      ctx.stroke();
    }

    // Electric inward static streaks snapping toward player torso
    const bolts = Math.round(6 * tuning.density);
    for (let i = 0; i < bolts; i++) {
      const a = (i / bolts) * TAU + elapsed * 1.4;
      const p = (u * 2.2 + pseudoRand(seed, i + 7)) % 1;
      const rOuter = (90 * (1 - p) + 20) * sc;
      const rInner = Math.max(10 * sc, rOuter - 28 * sc);
      ctx.globalAlpha = Math.sin(p * Math.PI);
      ctx.strokeStyle = i % 2 === 0 ? palette.secondary : palette.highlight;
      ctx.lineWidth = 2.0 * lw;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rOuter, torsoY + Math.sin(a) * rOuter);
      ctx.lineTo(
        cx + Math.cos(a + 0.08) * ((rOuter + rInner) * 0.5),
        torsoY + Math.sin(a + 0.08) * ((rOuter + rInner) * 0.5)
      );
      ctx.lineTo(cx + Math.cos(a) * rInner, torsoY + Math.sin(a) * rInner);
      ctx.stroke();
    }
  } else if (scenario === 'air_step') {
    // Ground takeoff ring on initial jump
    const takeoffU = clamp01(localT / 0.45);
    if (takeoffU < 1) {
      drawArena25dFloorShockwave(
        ctx,
        cx,
        floorY,
        takeoffU,
        palette.primary,
        palette.secondary,
        palette.highlight,
        sc * 0.65,
        lw * 0.75,
        tuning.density
      );
    }
  } else if (scenario === 'dive_save') {
    // Flat court friction skid glow decal behind diving defender
    const startT = 0.16;
    if (localT >= startT) {
      const u = clamp01((localT - startT) / 0.85);
      const fade = 1 - u * 0.75;
      ctx.globalAlpha = fade * 0.75;
      const skidX0 = cx - 88 * sc;
      const skidX1 = cx + 12 * sc;
      const grad = ctx.createLinearGradient(skidX0, floorY, skidX1, floorY);
      grad.addColorStop(0, 'rgba(0, 232, 255, 0)');
      grad.addColorStop(0.55, hexWithAlpha(palette.secondary, 0.55));
      grad.addColorStop(1, hexWithAlpha(palette.highlight, 0.85));
      ctx.strokeStyle = grad;
      ctx.lineWidth = 7 * lw;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(skidX0, floorY);
      ctx.lineTo(skidX1, floorY);
      ctx.stroke();
    }
  }

  ctx.restore();
}

export function drawArena25dStyleFront(rc: StyleRenderContext): void {
  const { ctx, scenario, palette, tuning, localT, frame, elapsed, charHeightScale, trailHistory, seed } = rc;
  const sc = tuning.scale;
  const lw = tuning.lineWeight;
  const hitX = frame.worldX + 26;
  const hitY = frame.worldY - 94 * charHeightScale;
  const floorY = PREVIEW_WORLD_FLOOR_Y;

  ctx.save();

  if (scenario === 'spike_impact' || scenario === 'shield_break') {
    const startT = 0.26;
    const dur = 0.64;
    if (localT >= startT && localT <= startT + dur) {
      const u = (localT - startT) / dur;
      const fade = u < 0.7 ? 1 : clamp01(1 - (u - 0.7) / 0.3);
      const ease = easeOutCubic(u);

      // 1. Chromatic radial burst + refractive air distortion lens
      drawArena25dAirRefraction(ctx, hitX, hitY, Math.sin(u * Math.PI), palette.highlight, sc, lw);

      ctx.globalAlpha = fade;
      const ringR = (18 + ease * 58) * sc;
      // RGB chromatic ring split
      ctx.strokeStyle = 'rgba(0, 232, 255, 0.65)';
      ctx.lineWidth = Math.max(1.5, 6.2 * (1 - u * 0.6) * lw);
      ctx.beginPath();
      ctx.arc(hitX - 3.5 * sc, hitY - 1.5 * sc, ringR, 0, TAU);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 42, 95, 0.65)';
      ctx.beginPath();
      ctx.arc(hitX + 3.5 * sc, hitY + 1.5 * sc, ringR, 0, TAU);
      ctx.stroke();

      ctx.strokeStyle = palette.highlight;
      ctx.lineWidth = Math.max(1.8, 5.2 * (1 - u * 0.55) * lw);
      ctx.beginPath();
      ctx.arc(hitX, hitY, ringR * 0.92, 0, TAU);
      ctx.stroke();

      // 2. Jagged directional lightning slash bursting from contact point
      const endX = hitX + (scenario === 'shield_break' ? -72 : 84) * sc;
      const endY = hitY + (scenario === 'shield_break' ? 36 : 62) * sc;
      drawArena25dLightningBolt(
        ctx,
        hitX - 10 * sc,
        hitY - 10 * sc,
        endX,
        endY,
        fade,
        palette.primary,
        palette.secondary,
        palette.highlight,
        sc * 0.85,
        lw * 0.85,
        elapsed,
        false
      );

      // 3. Sharp white-hot spark streaks
      const rays = Math.round(12 * tuning.density);
      for (let i = 0; i < rays; i++) {
        const a = (i / rays) * TAU + pseudoRand(seed, i) * 0.2;
        const r0 = (16 + ease * 20) * sc;
        const r1 = (42 + ease * (58 + pseudoRand(seed, i + 9) * 26)) * sc;
        ctx.strokeStyle = i % 2 === 0 ? palette.highlight : palette.secondary;
        ctx.lineWidth = (2.6 - u * 1.4) * lw;
        ctx.beginPath();
        ctx.moveTo(hitX + Math.cos(a) * r0, hitY + Math.sin(a) * r0);
        ctx.lineTo(hitX + Math.cos(a) * r1, hitY + Math.sin(a) * r1);
        ctx.stroke();
      }
    }
  } else if (scenario === 'smear_slash') {
    const startT = 0.28;
    const dur = 0.38;
    if (localT >= startT && localT <= startT + dur) {
      const u = (localT - startT) / dur;
      const fade = 1 - u * u;
      ctx.globalAlpha = fade;
      const r = (50 + u * 18) * sc;
      const a0 = -1.72 + u * 0.34;
      const a1 = 0.92 + u * 0.24;

      const strokeArc = (dx: number, dy: number, rad: number, color: string, width: number) => {
        ctx.beginPath();
        ctx.arc(hitX - 4 + dx, hitY + 4 + dy, rad, a0, a1);
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.stroke();
      };

      // Dark atmospheric slash echo behind bright arc
      strokeArc(-10 * sc, 5 * sc, r, 'rgba(18, 14, 14, 0.45)', 18 * sc * lw * 0.7);
      // Chromatic cyan-red split arcs
      strokeArc(-3 * sc, -2 * sc, r + 2 * sc, 'rgba(0, 232, 255, 0.72)', 11 * lw);
      strokeArc(3 * sc, 2 * sc, r - 2 * sc, 'rgba(255, 42, 95, 0.72)', 11 * lw);
      // Outer energy + hot white blade core
      strokeArc(0, 0, r, palette.primary, 13 * lw);
      strokeArc(0, 0, r + 2 * sc, palette.secondary, 7 * lw);
      strokeArc(0, 0, r + 3 * sc, palette.highlight, 3.2 * lw);
    }
  } else if (scenario === 'ball_trail' && trailHistory.length > 2) {
    // Authentic Arena 2.5D glowing chromatic ball energy trail + heated radial halo
    for (let i = 0; i < trailHistory.length - 1; i++) {
      const a = trailHistory[i];
      const b = trailHistory[i + 1];
      const frac = (i + 1) / trailHistory.length;
      const r = (3 + frac * 11) * sc;

      ctx.lineCap = 'round';
      ctx.strokeStyle = `rgba(0, 232, 255, ${(0.38 * frac).toFixed(3)})`;
      ctx.lineWidth = r * 1.65 * lw;
      ctx.beginPath();
      ctx.moveTo(a.x - 3.5 * sc, a.y - 1.5 * sc);
      ctx.lineTo(b.x - 3.5 * sc, b.y - 1.5 * sc);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 42, 95, ${(0.32 * frac).toFixed(3)})`;
      ctx.lineWidth = r * 1.45 * lw;
      ctx.beginPath();
      ctx.moveTo(a.x + 3.5 * sc, a.y + 1.5 * sc);
      ctx.lineTo(b.x + 3.5 * sc, b.y + 1.5 * sc);
      ctx.stroke();

      ctx.strokeStyle = hexWithAlpha(palette.primary, frac * 0.68);
      ctx.lineWidth = r * 1.75 * lw;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      ctx.strokeStyle = hexWithAlpha(palette.highlight, frac * 0.92);
      ctx.lineWidth = r * 0.68 * lw;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // Heated radial bloom around ball head
    const head = trailHistory[trailHistory.length - 1];
    const haloR = 30 * sc;
    const g = ctx.createRadialGradient(head.x, head.y, 4 * sc, head.x, head.y, haloR);
    g.addColorStop(0, hexWithAlpha(palette.highlight, 0.85));
    g.addColorStop(0.45, hexWithAlpha(palette.secondary, 0.45));
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(head.x, head.y, haloR, 0, TAU);
    ctx.fill();
  } else if (scenario === 'block_wall') {
    // Authentic Arena 2.5D Kill Block concentric burst + radial spikes
    const startT = 0.24;
    const dur = 0.68;
    if (localT >= startT && localT <= startT + dur) {
      const p = (localT - startT) / dur;
      const alpha = 1 - p;
      const bx = frame.worldX + 38 * sc;
      const by = frame.worldY - 90 * charHeightScale;
      const r = (18 + easeOutCubic(p) * 76) * sc;

      ctx.globalAlpha = alpha;
      ctx.strokeStyle = 'rgba(0, 232, 255, 0.72)';
      ctx.lineWidth = 7.5 * alpha * lw;
      ctx.beginPath();
      ctx.arc(bx - 3 * sc, by, r, 0, TAU);
      ctx.stroke();

      ctx.strokeStyle = palette.primary;
      ctx.lineWidth = 6.5 * alpha * lw;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, TAU);
      ctx.stroke();

      ctx.strokeStyle = palette.highlight;
      ctx.lineWidth = 3.0 * alpha * lw;
      ctx.beginPath();
      ctx.arc(bx, by, r * 0.76, 0, TAU);
      ctx.stroke();

      const spikes = Math.round(10 * tuning.density);
      for (let i = 0; i < spikes; i++) {
        const ang = (i / spikes) * TAU;
        ctx.strokeStyle = i % 2 === 0 ? palette.highlight : palette.secondary;
        ctx.lineWidth = 2.4 * lw;
        ctx.beginPath();
        ctx.moveTo(bx + Math.cos(ang) * r * 0.45, by + Math.sin(ang) * r * 0.45);
        ctx.lineTo(bx + Math.cos(ang) * (r + 18 * sc), by + Math.sin(ang) * (r + 18 * sc));
        ctx.stroke();
      }
    }
  } else if (scenario === 'floor_slam') {
    const startT = 0.34;
    const dur = 0.78;
    if (localT >= startT && localT <= startT + dur) {
      const p = (localT - startT) / dur;
      const sx = frame.worldX + 68 * sc;
      drawArena25dFloorShockwave(
        ctx,
        sx,
        floorY,
        p,
        palette.primary,
        palette.secondary,
        palette.highlight,
        sc,
        lw,
        tuning.density
      );
      drawArena25dAirRefraction(ctx, sx, floorY - 10 * sc, Math.sin(p * Math.PI), palette.highlight, sc * 0.85, lw);
    }
  } else if (scenario === 'charge_windup') {
    // Apex electric ring pop + eye-glint trail streak
    if (localT > 0.72 && localT < 1.2) {
      const u = (localT - 0.72) / 0.48;
      const cx = frame.worldX;
      const cy = frame.worldY - 78 * charHeightScale;
      drawArena25dAirRefraction(ctx, cx, cy, 1 - u, palette.highlight, sc * 0.7, lw);
      ctx.globalAlpha = 1 - u;
      ctx.strokeStyle = palette.secondary;
      ctx.lineWidth = 3.2 * lw;
      ctx.beginPath();
      ctx.arc(cx, cy, (18 + easeOutCubic(u) * 44) * sc, 0, TAU);
      ctx.stroke();
    }
  } else if (scenario === 'lightning_strike') {
    // Signature Arena 2.5D Lightning Spike: diagonal bolt from apex hand straight into court + floor shockwave!
    const strikeT = 0.30;
    const dur = 0.92;
    if (localT >= strikeT && localT <= strikeT + dur) {
      const u = (localT - strikeT) / dur;
      const sx = frame.worldX + 26 * sc;
      const sy = frame.worldY - 96 * charHeightScale;
      const ix = frame.worldX + 94 * sc;
      const iy = floorY;

      drawArena25dLightningBolt(
        ctx,
        sx,
        sy,
        ix,
        iy,
        Math.max(0, 1 - u * 1.15),
        palette.primary,
        palette.secondary,
        palette.highlight,
        sc,
        lw,
        elapsed,
        true
      );
      if (u > 0.08) {
        drawArena25dFloorShockwave(
          ctx,
          ix,
          iy,
          clamp01((u - 0.08) / 0.82),
          palette.primary,
          palette.secondary,
          palette.highlight,
          sc,
          lw,
          tuning.density
        );
      }
      drawArena25dAirRefraction(ctx, ix, iy - 10 * sc, Math.sin(u * Math.PI), palette.highlight, sc * 0.9, lw);
    }
  } else if (scenario === 'air_step') {
    // Signature Arena 2.5D Double-Jump mid-air compression ring beneath athlete's feet!
    const boostT = 0.42;
    const dur = 0.65;
    if (localT >= boostT && localT <= boostT + dur) {
      const p = (localT - boostT) / dur;
      const alpha = 1 - p;
      const rx = (18 + easeOutCubic(p) * 64) * sc;
      const ry = rx * 0.32;
      const ay = frame.worldY + 4 * sc;
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = 'rgba(0, 232, 255, 0.65)';
      ctx.lineWidth = 4.6 * alpha * lw;
      ctx.beginPath();
      ctx.ellipse(frame.worldX - 3 * sc, ay, rx, ry, 0, 0, TAU);
      ctx.stroke();

      ctx.strokeStyle = palette.primary;
      ctx.lineWidth = 5.4 * alpha * lw;
      ctx.beginPath();
      ctx.ellipse(frame.worldX, ay, rx, ry, 0, 0, TAU);
      ctx.stroke();

      ctx.strokeStyle = palette.highlight;
      ctx.lineWidth = 2.4 * alpha * lw;
      ctx.beginPath();
      ctx.ellipse(frame.worldX, ay, rx * 0.72, ry * 0.72, 0, 0, TAU);
      ctx.stroke();

      // Secondary air-burst upward lines
      const rays = Math.round(8 * tuning.density);
      for (let i = 0; i < rays; i++) {
        const off = ((i / Math.max(1, rays - 1)) - 0.5) * rx * 1.4;
        ctx.strokeStyle = i % 2 === 0 ? palette.highlight : palette.secondary;
        ctx.lineWidth = 1.6 * lw;
        ctx.beginPath();
        ctx.moveTo(frame.worldX + off, ay);
        ctx.lineTo(frame.worldX + off * 1.12, ay - (16 + easeOutCubic(p) * 34) * sc);
        ctx.stroke();
      }
    }
  } else if (scenario === 'impact_frame') {
    // World-space refractive compression wave + chromatic cross-slash synced with screen Impact Frame
    const hitT = 0.28;
    const dur = 0.85;
    if (localT >= hitT && localT <= hitT + dur) {
      const u = (localT - hitT) / dur;
      drawArena25dAirRefraction(ctx, hitX, hitY, Math.sin(u * Math.PI), palette.highlight, sc * 1.15, lw);
      drawArena25dLightningBolt(
        ctx,
        hitX - 68 * sc,
        hitY - 52 * sc,
        hitX + 74 * sc,
        hitY + 56 * sc,
        Math.max(0, 1 - u * 1.3),
        palette.primary,
        palette.secondary,
        palette.highlight,
        sc * 0.9,
        lw * 0.9,
        elapsed,
        false
      );
    }
  } else if (scenario === 'dive_save') {
    // Court dust plume + kinetic friction sparks spraying behind diving player
    const startT = 0.16;
    const dur = 0.88;
    if (localT >= startT && localT <= startT + dur) {
      const u = (localT - startT) / dur;
      const fade = 1 - u * u;
      ctx.globalAlpha = fade;
      const count = Math.round(10 * tuning.density);
      for (let i = 0; i < count; i++) {
        const p = clamp01(u * 1.25 - i * 0.04);
        const px = frame.worldX - (10 + p * (48 + pseudoRand(seed, i) * 36)) * sc;
        const py = floorY - (4 + Math.sin(p * Math.PI) * (18 + pseudoRand(seed, i + 12) * 18)) * sc;
        const r = (3.5 + (1 - p) * 5.5) * sc;
        ctx.fillStyle = i % 3 === 0 ? palette.secondary : hexWithAlpha(palette.highlight, 0.72);
        ctx.beginPath();
        ctx.ellipse(px, py, r * 1.35, r * 0.65, -0.22, 0, TAU);
        ctx.fill();
      }
      // Ball pop rescue shimmer above outstretched hand
      if (u > 0.18 && u < 0.75) {
        const bu = (u - 0.18) / 0.57;
        const bx = frame.worldX + 46 * sc;
        const by = floorY - 30 * sc;
        ctx.globalAlpha = 1 - bu;
        ctx.strokeStyle = palette.highlight;
        ctx.lineWidth = 2.6 * lw;
        ctx.beginPath();
        ctx.ellipse(bx, by, (14 + easeOutCubic(bu) * 28) * sc, (6 + easeOutCubic(bu) * 11) * sc, -0.35, 0, TAU);
        ctx.stroke();
      }
    }
  }

  ctx.restore();
}

// ============================================================================
// MISSING SCENARIOS RENDERER FOR ALL OTHER 9 PROTOTYPE STYLES:
//   - `lightning_strike`
//   - `air_step`
//   - `impact_frame`
//   - `dive_save`
// ============================================================================

export function drawMissingScenariosBack(rc: StyleRenderContext): void {
  const { ctx, style, scenario, palette, tuning, localT, frame } = rc;
  if (style === 'arena_25d_cinematic') return;
  const sc = tuning.scale;
  const lw = tuning.lineWeight;
  const cx = frame.worldX;
  const floorY = PREVIEW_WORLD_FLOOR_Y;

  ctx.save();
  if (scenario === 'air_step' && localT < 0.42) {
    const u = clamp01(localT / 0.42);
    ctx.globalAlpha = 1 - u;
    ctx.strokeStyle = style === 'manga_ink' || style === 'sumi_e_ink' ? palette.ink : palette.primary;
    ctx.lineWidth = 2.4 * lw;
    ctx.beginPath();
    ctx.ellipse(cx, floorY, (18 + easeOutCubic(u) * 44) * sc, (5 + easeOutCubic(u) * 12) * sc, 0, 0, TAU);
    ctx.stroke();
  } else if (scenario === 'dive_save' && localT >= 0.16) {
    const u = clamp01((localT - 0.16) / 0.85);
    ctx.globalAlpha = (1 - u * 0.7) * 0.7;
    ctx.strokeStyle = style === 'manga_ink' || style === 'sumi_e_ink' ? palette.ink : palette.secondary;
    ctx.lineWidth = 4.2 * lw;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 72 * sc, floorY);
    ctx.lineTo(cx + 8 * sc, floorY);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawMissingScenariosFront(rc: StyleRenderContext): void {
  const { ctx, style, scenario, palette, tuning, localT, frame, elapsed, charHeightScale, seed } = rc;
  if (style === 'arena_25d_cinematic') return;
  const sc = tuning.scale;
  const lw = tuning.lineWeight;
  const cx = frame.worldX;
  const floorY = PREVIEW_WORLD_FLOOR_Y;
  const hitX = frame.worldX + 26;
  const hitY = frame.worldY - 94 * charHeightScale;

  ctx.save();

  if (scenario === 'lightning_strike') {
    const strikeT = 0.30;
    const dur = 0.88;
    if (localT >= strikeT && localT <= strikeT + dur) {
      const u = (localT - strikeT) / dur;
      const alpha = Math.max(0, 1 - u * 1.15);
      const sx = cx + 26 * sc;
      const sy = frame.worldY - 96 * charHeightScale;
      const ix = cx + 92 * sc;
      const iy = floorY;

      const pts: Array<{ x: number; y: number }> = [{ x: sx, y: sy }];
      const steps = 6;
      const jitterSeed = Math.floor(elapsed * 20) + seed;
      for (let i = 1; i < steps; i++) {
        const f = i / steps;
        const jag = (i % 2 === 0 ? 1 : -1) * (8 + ((i * 19 + jitterSeed) % 12)) * sc;
        pts.push({ x: lerp(sx, ix, f) + jag, y: lerp(sy, iy, f) - jag * 0.2 });
      }
      pts.push({ x: ix, y: iy });

      ctx.globalAlpha = alpha;
      const strokeBolt = (color: string, width: number, ox = 0, oy = 0) => {
        ctx.beginPath();
        ctx.moveTo(pts[0].x + ox, pts[0].y + oy);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x + ox, pts[i].y + oy);
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineJoin = 'miter';
        ctx.lineCap = 'round';
        ctx.stroke();
      };

      if (style === 'paper_sticker') {
        strokeBolt(hexWithAlpha(palette.ink, 0.4), 12 * lw, 3.5, 4);
        strokeBolt(palette.paper, 11 * lw);
        strokeBolt(palette.secondary, 6 * lw);
      } else if (style === 'manga_ink' || style === 'sumi_e_ink') {
        strokeBolt(palette.ink, 9.5 * lw);
        strokeBolt(palette.highlight, 3.5 * lw);
      } else if (style === 'comic_pop') {
        strokeBolt(palette.ink, 12 * lw);
        strokeBolt(palette.secondary, 7 * lw);
        strokeBolt(palette.primary, 3 * lw);
      } else {
        strokeBolt(palette.ink, 8.5 * lw);
        strokeBolt(palette.primary, 5.8 * lw);
        strokeBolt(palette.highlight, 2.5 * lw);
      }

      // Ground ring where bolt hits floor
      const rp = clamp01((u - 0.08) / 0.8);
      if (rp > 0) {
        ctx.globalAlpha = 1 - rp;
        ctx.strokeStyle = style === 'manga_ink' || style === 'sumi_e_ink' ? palette.ink : palette.primary;
        ctx.lineWidth = (3.4 - rp * 1.8) * lw;
        ctx.beginPath();
        ctx.ellipse(ix, iy, (18 + easeOutCubic(rp) * 58) * sc, (6 + easeOutCubic(rp) * 18) * sc, 0, 0, TAU);
        ctx.stroke();
      }
    }
  } else if (scenario === 'air_step') {
    const boostT = 0.42;
    const dur = 0.65;
    if (localT >= boostT && localT <= boostT + dur) {
      const p = (localT - boostT) / dur;
      const rx = (18 + easeOutCubic(p) * 58) * sc;
      const ry = rx * 0.32;
      const ay = frame.worldY + 4 * sc;
      ctx.globalAlpha = 1 - p;

      if (style === 'paper_sticker') {
        ctx.strokeStyle = palette.paper;
        ctx.lineWidth = 7.5 * lw;
        ctx.beginPath();
        ctx.ellipse(cx, ay, rx, ry, 0, 0, TAU);
        ctx.stroke();
      }

      ctx.strokeStyle = style === 'manga_ink' || style === 'sumi_e_ink' ? palette.ink : palette.primary;
      ctx.lineWidth = 3.8 * lw * (1 - p * 0.45);
      ctx.beginPath();
      ctx.ellipse(cx, ay, rx, ry, 0, 0, TAU);
      ctx.stroke();

      ctx.strokeStyle = palette.secondary;
      ctx.lineWidth = 2.0 * lw;
      ctx.beginPath();
      ctx.ellipse(cx, ay, rx * 0.68, ry * 0.68, 0, 0, TAU);
      ctx.stroke();
    }
  } else if (scenario === 'impact_frame') {
    const hitT = 0.28;
    const dur = 0.78;
    if (localT >= hitT && localT <= hitT + dur) {
      const u = (localT - hitT) / dur;
      const ease = easeOutCubic(u);
      ctx.globalAlpha = 1 - u * u;
      // High-contrast radial burst needles matching style palette
      const rays = Math.round(16 * tuning.density);
      for (let i = 0; i < rays; i++) {
        const a = (i / rays) * TAU;
        const r0 = (16 + ease * 20) * sc;
        const r1 = (46 + ease * 68) * sc;
        ctx.strokeStyle = i % 2 === 0 ? palette.ink : palette.secondary;
        ctx.lineWidth = (2.8 - u * 1.4) * lw;
        ctx.beginPath();
        ctx.moveTo(hitX + Math.cos(a) * r0, hitY + Math.sin(a) * r0);
        ctx.lineTo(hitX + Math.cos(a) * r1, hitY + Math.sin(a) * r1);
        ctx.stroke();
      }
      ctx.strokeStyle = palette.highlight;
      ctx.lineWidth = 3.0 * lw;
      ctx.beginPath();
      ctx.arc(hitX, hitY, (24 + ease * 52) * sc, 0, TAU);
      ctx.stroke();
    }
  } else if (scenario === 'dive_save') {
    const startT = 0.16;
    const dur = 0.86;
    if (localT >= startT && localT <= startT + dur) {
      const u = (localT - startT) / dur;
      ctx.globalAlpha = 1 - u * u;
      const count = Math.round(8 * tuning.density);
      for (let i = 0; i < count; i++) {
        const p = clamp01(u * 1.2 - i * 0.05);
        const px = cx - (8 + p * (44 + pseudoRand(seed, i) * 32)) * sc;
        const py = floorY - (4 + Math.sin(p * Math.PI) * (16 + pseudoRand(seed, i + 10) * 14)) * sc;
        const r = (4 + (1 - p) * 5) * sc;
        ctx.fillStyle = i % 2 === 0 ? palette.paper : palette.secondary;
        ctx.strokeStyle = palette.ink;
        ctx.lineWidth = 1.4 * lw;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, TAU);
        ctx.fill();
        if (style !== 'gouache_paint') ctx.stroke();
      }
    }
  }

  ctx.restore();
}

// ============================================================================
// SCREEN-SPACE OVERLAY PASS (IMPACT FRAME FLASH + CHROMATIC FRINGES + SPEED LINES)
// ============================================================================

export function drawStyleLabScreenOverlay(
  rc: StyleRenderContext,
  cssW: number,
  cssH: number
): void {
  const { ctx, style, scenario, palette, tuning, localT, elapsed } = rc;
  const isArena = style === 'arena_25d_cinematic';
  const isImpactScenario = scenario === 'impact_frame';

  // Trigger screen-space post-processing for:
  // 1) All prototype styles when inspecting the `impact_frame` scenario
  // 2) `arena_25d_cinematic` during peak hits on `spike_impact`, `lightning_strike`, `floor_slam`, `shield_break`
  let impactFlashAlpha = 0;
  let screenJuice = 0;

  if (isImpactScenario) {
    if (localT >= 0.28 && localT < 0.42) {
      impactFlashAlpha = 1;
    }
    if (localT >= 0.28 && localT < 1.05) {
      screenJuice = clamp01(1 - (localT - 0.28) / 0.77);
    }
  } else if (
    isArena &&
    (scenario === 'spike_impact' ||
      scenario === 'lightning_strike' ||
      scenario === 'floor_slam' ||
      scenario === 'shield_break')
  ) {
    const peakT = scenario === 'floor_slam' ? 0.34 : scenario === 'lightning_strike' ? 0.30 : 0.26;
    if (localT >= peakT && localT < peakT + 0.09) {
      impactFlashAlpha = 0.85;
    }
    if (localT >= peakT && localT < peakT + 0.68) {
      screenJuice = clamp01(1 - (localT - peakT) / 0.68);
    }
  }

  if (impactFlashAlpha <= 0.01 && screenJuice <= 0.02) return;

  ctx.save();

  // 1. High-contrast B&W / Style-Tinted Impact Frame Flash
  if (impactFlashAlpha > 0.01) {
    const flip = Math.floor(elapsed * 60) % 2 === 0;
    const cx = cssW * 0.54;
    const cy = cssH * 0.44;
    ctx.save();
    ctx.globalAlpha = impactFlashAlpha * (isImpactScenario ? 0.82 : 0.58);
    ctx.fillStyle = flip ? '#0B0C14' : '#F8FAFF';
    ctx.fillRect(0, 0, cssW, cssH);

    // Explosive manga B&W radial focus wedges
    const rays = Math.round(22 * tuning.density);
    const maxR = Math.hypot(cssW, cssH);
    ctx.fillStyle = flip ? '#FFFFFF' : '#0B0C14';
    for (let i = 0; i < rays; i++) {
      const ang = (i / rays) * TAU;
      const spread = i % 3 === 0 ? 0.062 : 0.026;
      const innerR = i % 2 === 0 ? 48 : 96;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * innerR, cy + Math.sin(ang) * innerR);
      ctx.lineTo(cx + Math.cos(ang - spread) * maxR, cy + Math.sin(ang - spread) * maxR);
      ctx.lineTo(cx + Math.cos(ang + spread) * maxR, cy + Math.sin(ang + spread) * maxR);
      ctx.closePath();
      ctx.fill();
    }

    // Diagonal accent lightning slash cutting across the Impact Frame
    ctx.strokeStyle = palette.secondary;
    ctx.lineWidth = 10 * tuning.lineWeight;
    ctx.beginPath();
    ctx.moveTo(cx - cssW * 0.28, cy - cssH * 0.34);
    ctx.lineTo(cx - 28, cy - 12);
    ctx.lineTo(cx + 22, cy + 10);
    ctx.lineTo(cx + cssW * 0.28, cy + cssH * 0.32);
    ctx.stroke();

    ctx.strokeStyle = flip ? '#0B0C14' : '#FFFFFF';
    ctx.lineWidth = 3 * tuning.lineWeight;
    ctx.stroke();
    ctx.restore();
  }

  // 2. Screen-edge Chromatic Aberration Fringes + Corner Radial Speed Lines
  if (screenJuice > 0.02) {
    const s = screenJuice;
    const edgeW = Math.min(82, cssW * 0.11);

    if (isArena || isImpactScenario) {
      const leftGrad = ctx.createLinearGradient(0, 0, edgeW, 0);
      leftGrad.addColorStop(0, `rgba(0, 232, 255, ${(0.34 * s).toFixed(3)})`);
      leftGrad.addColorStop(1, 'rgba(0, 232, 255, 0)');
      ctx.fillStyle = leftGrad;
      ctx.fillRect(0, 0, edgeW, cssH);

      const rightGrad = ctx.createLinearGradient(cssW, 0, cssW - edgeW, 0);
      rightGrad.addColorStop(0, `rgba(255, 42, 95, ${(0.34 * s).toFixed(3)})`);
      rightGrad.addColorStop(1, 'rgba(255, 42, 95, 0)');
      ctx.fillStyle = rightGrad;
      ctx.fillRect(cssW - edgeW, 0, edgeW, cssH);
    }

    // Crisp corner radial speed lines framing the stage
    const cx = cssW * 0.52;
    const cy = cssH * 0.48;
    const lines = Math.round(24 * tuning.density);
    const rxIn = cssW * 0.38;
    const ryIn = cssH * 0.38;
    const rxOut = cssW * 0.65;
    const ryOut = cssH * 0.65;
    ctx.strokeStyle = isArena ? palette.highlight : palette.ink;
    ctx.globalAlpha = s * 0.46;
    ctx.lineWidth = 1.8 * tuning.lineWeight;
    for (let i = 0; i < lines; i++) {
      const ang = (i / lines) * TAU;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * rxIn, cy + Math.sin(ang) * ryIn);
      ctx.lineTo(cx + Math.cos(ang) * rxOut, cy + Math.sin(ang) * ryOut);
      ctx.stroke();
    }
  }

  ctx.restore();
  void (style as VfxStyleId);
}
