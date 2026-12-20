// Extended VFX Style Lab Prototypes (`src/game/vfx/vfxStyleLabExtras.ts`).
// Adds 4 volleyball-tailored VFX art directions + 3 new action scenarios (`charge_windup`,
// `block_wall`, `floor_slam`) across all 9 prototype styles in the Style Lab.
// Strictly ZERO ctx.shadowBlur, ZERO external assets, pure Canvas 2D vector rendering.

import { hexWithAlpha } from '../vfxShapes.ts';
import { PREVIEW_WORLD_FLOOR_Y } from './vfxPreviewDirector.ts';
import type { StyleRenderContext, VfxStyleId } from './vfxStyleLab.ts';

const TAU = Math.PI * 2;

function pseudoRand(seed: number, idx: number): number {
  let h = (seed ^ Math.imul(idx + 1, 374761393)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function traceHexagon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  rot: number
): void {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = rot + (i / 6) * TAU;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function traceTaperedArcLocal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  startA: number,
  endA: number,
  maxWidth: number,
  steps: number = 14
): void {
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const a = startA + (endA - startA) * u;
    const w = Math.sin(u * Math.PI) * maxWidth * 0.5;
    const px = cx + Math.cos(a) * (radius + w);
    const py = cy + Math.sin(a) * (radius + w);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  for (let i = steps; i >= 0; i--) {
    const u = i / steps;
    const a = startA + (endA - startA) * u;
    const w = Math.sin(u * Math.PI) * maxWidth * 0.5;
    const px = cx + Math.cos(a) * (radius - w);
    const py = cy + Math.sin(a) * (radius - w);
    ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawChevron(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  size: number,
  thickness: number,
  color: string,
  ink?: string,
  lw: number = 1.5
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(-size * 0.45, -size * 0.72);
  ctx.lineTo(size * 0.55, 0);
  ctx.lineTo(-size * 0.45, size * 0.72);
  ctx.lineTo(-size * 0.45 - thickness, size * 0.72);
  ctx.lineTo(size * 0.55 - thickness, 0);
  ctx.lineTo(-size * 0.45 - thickness, -size * 0.72);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (ink) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
  ctx.restore();
}

function drawBrushChiselStroke(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  w1: number,
  w2: number,
  color: string
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.max(0.001, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;
  ctx.beginPath();
  ctx.moveTo(x1 + nx * w1 * 0.5, y1 + ny * w1 * 0.5);
  ctx.lineTo(x2 + nx * w2 * 0.45, y2 + ny * w2 * 0.45);
  ctx.lineTo(x2 - nx * w2 * 0.55, y2 - ny * w2 * 0.55);
  ctx.lineTo(x1 - nx * w1 * 0.5, y1 - ny * w1 * 0.5);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

// ============================================================================
// STYLE 6: SPORTS ANIME KINETIC (Haikyuu-inspired crisp air pressure & speed needles)
// ============================================================================
export function drawSportsKineticBack(rc: StyleRenderContext): void {
  const { ctx, scenario, palette, tuning, frame, elapsed, charHeightScale, seed } = rc;
  const sc = tuning.scale;
  const lw = tuning.lineWeight;
  const cx = frame.worldX;
  const floorY = PREVIEW_WORLD_FLOOR_Y;
  const torsoY = frame.worldY - 62 * charHeightScale;

  if (scenario === 'aura') {
    ctx.save();
    // Subtle compressed-air updraft rings rising cleanly from court floor (keeps figure 100% readable)
    for (let r = 0; r < 3; r++) {
      const p = (elapsed * 1.15 + r / 3) % 1;
      const ry = floorY - 6 - p * 105 * sc;
      const radX = (34 + p * 22) * sc;
      const radY = (7.5 + p * 3.5) * sc;
      ctx.globalAlpha = (1 - p) * 0.72;
      ctx.strokeStyle = r % 2 === 0 ? palette.primary : palette.highlight;
      ctx.lineWidth = (2.1 - p * 1.1) * lw;
      ctx.beginPath();
      ctx.ellipse(cx, ry, radX, radY, 0, Math.PI * 0.1, Math.PI * 1.9);
      ctx.stroke();
    }

    // Crisp upward wind-draft needles framing silhouette perimeter (never crossing face)
    ctx.globalAlpha = 0.85;
    const needles = Math.round(10 * tuning.density);
    for (let i = 0; i < needles; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const xOff = side * (34 + pseudoRand(seed, i) * 26) * sc;
      const p = (elapsed * 2.1 + pseudoRand(seed, i + 20)) % 1;
      const yTop = torsoY + 52 * sc - p * 135 * sc;
      const len = (24 + pseudoRand(seed, i + 45) * 24) * sc;
      ctx.fillStyle = i % 3 === 0 ? palette.secondary : palette.highlight;
      ctx.beginPath();
      ctx.moveTo(cx + xOff, yTop - len);
      ctx.lineTo(cx + xOff + 2.2 * lw, yTop);
      ctx.lineTo(cx + xOff - 2.2 * lw, yTop);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = hexWithAlpha(palette.ink, 0.55);
      ctx.lineWidth = 0.9 * lw;
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawSportsKineticFront(rc: StyleRenderContext): void {
  const { ctx, scenario, palette, tuning, localT, frame, charHeightScale, trailHistory, seed } = rc;
  const sc = tuning.scale;
  const lw = tuning.lineWeight;
  const hitX = frame.worldX + 26;
  const hitY = frame.worldY - 94 * charHeightScale;

  ctx.save();

  if (scenario === 'spike_impact' || scenario === 'shield_break') {
    const startT = 0.26;
    const dur = 0.54;
    if (localT >= startT && localT <= startT + dur) {
      const u = (localT - startT) / dur;
      const ease = 1 - Math.pow(1 - u, 3);
      ctx.globalAlpha = u < 0.72 ? 1 : Math.max(0, 1 - (u - 0.72) / 0.28);

      // 1. Directional sonic pressure cone (elliptical tilted air ring)
      ctx.save();
      ctx.translate(hitX, hitY);
      ctx.rotate(scenario === 'shield_break' ? -0.35 : 0.42);
      const rx = (18 + ease * 44) * sc;
      const ry = (34 + ease * 58) * sc;
      ctx.strokeStyle = palette.highlight;
      ctx.lineWidth = (4.6 - u * 3.0) * lw;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
      ctx.stroke();

      ctx.strokeStyle = palette.ink;
      ctx.lineWidth = 1.6 * lw;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx + 2.5 * lw, ry + 2.5 * lw, 0, 0, TAU);
      ctx.stroke();

      // Secondary trailing pressure wave
      if (u > 0.1) {
        const u2 = Math.min(1, (u - 0.1) / 0.9);
        ctx.strokeStyle = hexWithAlpha(palette.primary, 1 - u2);
        ctx.lineWidth = 2.6 * lw;
        ctx.beginPath();
        ctx.ellipse(-14 * sc * u2, 0, rx * 0.62, ry * 0.72, 0, -1.2, 1.2);
        ctx.stroke();
      }
      ctx.restore();

      // 2. Razor-clean directional wind spikes (no blobs, high clarity on warm maple court)
      const rays = Math.round(12 * tuning.density);
      const baseAngle = scenario === 'shield_break' ? Math.PI : 0.38;
      for (let i = 0; i < rays; i++) {
        const spread = (pseudoRand(seed, i) - 0.5) * 1.9;
        const a = baseAngle + spread;
        const r0 = (12 + ease * 24) * sc;
        const r1 = (46 + ease * (62 + pseudoRand(seed, i + 17) * 32)) * sc;
        ctx.beginPath();
        ctx.moveTo(hitX + Math.cos(a) * r0, hitY + Math.sin(a) * r0);
        ctx.lineTo(hitX + Math.cos(a + 0.03) * (r0 + (r1 - r0) * 0.35), hitY + Math.sin(a + 0.03) * (r0 + (r1 - r0) * 0.35));
        ctx.lineTo(hitX + Math.cos(a) * r1, hitY + Math.sin(a) * r1);
        ctx.lineTo(hitX + Math.cos(a - 0.03) * (r0 + (r1 - r0) * 0.35), hitY + Math.sin(a - 0.03) * (r0 + (r1 - r0) * 0.35));
        ctx.closePath();
        ctx.fillStyle = i % 3 === 0 ? palette.secondary : palette.highlight;
        ctx.fill();
        ctx.strokeStyle = palette.ink;
        ctx.lineWidth = 1.2 * lw;
        ctx.stroke();
      }

      // 3. Crisp 4-ray kinetic cross-glint on frame 0..25%
      if (u < 0.32) {
        const k = (1 - u / 0.32) * sc;
        ctx.fillStyle = palette.highlight;
        ctx.strokeStyle = palette.primary;
        ctx.lineWidth = 1.6 * lw;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = 0.25 + (i / 8) * TAU;
          const r = i % 2 === 0 ? 52 * k : 6 * k;
          const px = hitX + Math.cos(a) * r;
          const py = hitY + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
  } else if (scenario === 'smear_slash') {
    const startT = 0.28;
    const dur = 0.34;
    if (localT >= startT && localT <= startT + dur) {
      const u = (localT - startT) / dur;
      ctx.globalAlpha = 1 - u * u;
      const r = (48 + u * 16) * sc;
      // Crisp translucent air-cut arc + bright inner wind edge
      traceTaperedArcLocal(ctx, hitX - 4, hitY + 4, r, -1.68 + u * 0.32, 0.92 + u * 0.24, 22 * sc);
      ctx.fillStyle = hexWithAlpha(palette.highlight, 0.85);
      ctx.fill();
      ctx.strokeStyle = palette.ink;
      ctx.lineWidth = 1.8 * lw;
      ctx.stroke();

      traceTaperedArcLocal(ctx, hitX - 4, hitY + 4, r + 5 * sc, -1.45 + u * 0.34, 0.68 + u * 0.22, 7.5 * sc);
      ctx.fillStyle = palette.primary;
      ctx.fill();

      // Trailing fine air streamlines
      for (let k = -1; k <= 1; k += 2) {
        ctx.beginPath();
        ctx.arc(hitX - 4, hitY + 4, r + k * 11 * sc, -1.2 + u * 0.3, 0.4 + u * 0.2);
        ctx.strokeStyle = hexWithAlpha(palette.ink, 0.65);
        ctx.lineWidth = 1.2 * lw;
        ctx.stroke();
      }
    }
  } else if (scenario === 'ball_trail' && trailHistory.length > 2) {
    // Sleek tapered wind-stream ribbon + crisp outer air shear lines
    ctx.beginPath();
    for (let i = 0; i < trailHistory.length; i++) {
      const pt = trailHistory[i];
      const w = (i / trailHistory.length) * 11 * sc;
      if (i === 0) ctx.moveTo(pt.x, pt.y - w);
      else ctx.lineTo(pt.x, pt.y - w);
    }
    for (let i = trailHistory.length - 1; i >= 0; i--) {
      const pt = trailHistory[i];
      const w = (i / trailHistory.length) * 11 * sc;
      ctx.lineTo(pt.x, pt.y + w);
    }
    ctx.closePath();
    ctx.fillStyle = hexWithAlpha(palette.highlight, 0.78);
    ctx.fill();
    ctx.strokeStyle = palette.primary;
    ctx.lineWidth = 1.8 * lw;
    ctx.stroke();

    // Inner accent core line
    ctx.beginPath();
    for (let i = 0; i < trailHistory.length; i++) {
      const pt = trailHistory[i];
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.strokeStyle = palette.secondary;
    ctx.lineWidth = 3.2 * lw;
    ctx.stroke();

    // Detached supersonic air-ring beads along path
    const step = Math.max(3, Math.round(7 / tuning.density));
    for (let i = 4; i < trailHistory.length - 2; i += step) {
      const pt = trailHistory[i];
      const angle = Math.atan2(pt.vy, pt.vx);
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(angle);
      ctx.strokeStyle = hexWithAlpha(palette.ink, 0.5);
      ctx.lineWidth = 1.4 * lw;
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.5 * sc, 11 * sc, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }

  ctx.restore();
}

// ============================================================================
// STYLE 7: CEL-SHADED HYBRID (Outlined 2-Tone Cel Core + Disciplined Outer Rim Halo)
// ============================================================================
export function drawCelHybridBack(rc: StyleRenderContext): void {
  const { ctx, scenario, palette, tuning, frame, elapsed, charHeightScale, seed } = rc;
  const sc = tuning.scale;
  const lw = tuning.lineWeight;
  const cx = frame.worldX;
  const floorY = PREVIEW_WORLD_FLOOR_Y;
  const torsoY = frame.worldY - 64 * charHeightScale;

  if (scenario === 'aura') {
    ctx.save();
    // 1. Disciplined tight outer rim halo (capped radius ~0.9xH, low alpha, zero washout!)
    const rimGrad = ctx.createRadialGradient(cx, torsoY, 18 * sc, cx, torsoY, 68 * sc);
    rimGrad.addColorStop(0, hexWithAlpha(palette.secondary, 0.0));
    rimGrad.addColorStop(0.65, hexWithAlpha(palette.primary, 0.24));
    rimGrad.addColorStop(1, hexWithAlpha(palette.primary, 0.0));
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.ellipse(cx, torsoY, 54 * sc, 72 * sc, 0, 0, TAU);
    ctx.fill();

    // 2. Crisp cel-shaded rising energy ribbons with dark-brown anime outlines
    const blades = Math.round(6 * tuning.density);
    for (let i = 0; i < blades; i++) {
      const norm = (i / Math.max(1, blades - 1)) * 2 - 1;
      const bx = cx + norm * 36 * sc;
      const phase = Math.sin(elapsed * 6.5 + i * 1.7);
      const h = (74 + (1 - Math.abs(norm)) * 42 + phase * 10) * sc;
      const sway = phase * 7 * sc;
      ctx.beginPath();
      ctx.moveTo(bx - 9 * sc, floorY - 4);
      ctx.quadraticCurveTo(bx - 12 * sc + sway * 0.4, floorY - h * 0.55, bx + sway, floorY - h);
      ctx.quadraticCurveTo(bx + 12 * sc + sway * 0.4, floorY - h * 0.55, bx + 9 * sc, floorY - 4);
      ctx.closePath();
      ctx.fillStyle = hexWithAlpha(palette.primary, 0.85);
      ctx.fill();
      ctx.strokeStyle = palette.ink;
      ctx.lineWidth = 1.9 * lw;
      ctx.stroke();

      // Sharp inner cel highlight sliver
      ctx.beginPath();
      ctx.moveTo(bx - 3 * sc, floorY - 6);
      ctx.quadraticCurveTo(bx + sway * 0.45, floorY - h * 0.45, bx + sway * 0.72, floorY - h * 0.72);
      ctx.quadraticCurveTo(bx + 4 * sc + sway * 0.3, floorY - h * 0.4, bx + 3 * sc, floorY - 6);
      ctx.closePath();
      ctx.fillStyle = palette.highlight;
      ctx.fill();
    }

    // Floating outlined diamond motes
    const motes = Math.round(6 * tuning.density);
    for (let i = 0; i < motes; i++) {
      const p = (elapsed * 0.85 + pseudoRand(seed, i)) % 1;
      const mx = cx + (pseudoRand(seed, i + 10) - 0.5) * 96 * sc;
      const my = floorY - 12 - p * 124 * sc;
      const r = (5 + pseudoRand(seed, i + 30) * 3.5) * sc * (1 - p * 0.5);
      ctx.beginPath();
      ctx.moveTo(mx, my - r);
      ctx.lineTo(mx + r * 0.65, my);
      ctx.lineTo(mx, my + r);
      ctx.lineTo(mx - r * 0.65, my);
      ctx.closePath();
      ctx.fillStyle = palette.secondary;
      ctx.fill();
      ctx.strokeStyle = palette.ink;
      ctx.lineWidth = 1.3 * lw;
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawCelHybridFront(rc: StyleRenderContext): void {
  const { ctx, scenario, palette, tuning, localT, frame, charHeightScale, trailHistory, seed } = rc;
  const sc = tuning.scale;
  const lw = tuning.lineWeight;
  const hitX = frame.worldX + 26;
  const hitY = frame.worldY - 94 * charHeightScale;

  ctx.save();

  if (scenario === 'spike_impact' || scenario === 'shield_break') {
    const startT = 0.26;
    const dur = 0.56;
    if (localT >= startT && localT <= startT + dur) {
      const u = (localT - startT) / dur;
      const ease = 1 - Math.pow(1 - u, 3);
      ctx.globalAlpha = u < 0.74 ? 1 : Math.max(0, 1 - (u - 0.74) / 0.26);

      // Subtle tight rim glow backing (controlled alpha <= 0.32, zero blowout)
      const haloR = (38 + ease * 42) * sc;
      const halo = ctx.createRadialGradient(hitX, hitY, haloR * 0.2, hitX, hitY, haloR);
      halo.addColorStop(0, hexWithAlpha(palette.secondary, 0.32));
      halo.addColorStop(1, hexWithAlpha(palette.primary, 0));
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(hitX, hitY, haloR, 0, TAU);
      ctx.fill();

      // Outlined cel ring expanding cleanly
      const ringR = (16 + ease * 48) * sc;
      ctx.strokeStyle = palette.ink;
      ctx.lineWidth = (6.2 - u * 3.5) * lw;
      ctx.beginPath();
      ctx.arc(hitX, hitY, ringR, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = palette.primary;
      ctx.lineWidth = (3.4 - u * 2.0) * lw;
      ctx.beginPath();
      ctx.arc(hitX, hitY, ringR, 0, TAU);
      ctx.stroke();

      // Crisp outlined cel spark petals
      const shards = Math.round(9 * tuning.density);
      for (let i = 0; i < shards; i++) {
        const a = (i / shards) * TAU + 0.18;
        const r0 = (14 + ease * 20) * sc;
        const r1 = (38 + ease * (52 + pseudoRand(seed, i) * 24)) * sc;
        const midR = r0 + (r1 - r0) * 0.42;
        ctx.beginPath();
        ctx.moveTo(hitX + Math.cos(a) * r0, hitY + Math.sin(a) * r0);
        ctx.lineTo(hitX + Math.cos(a + 0.08) * midR, hitY + Math.sin(a + 0.08) * midR);
        ctx.lineTo(hitX + Math.cos(a) * r1, hitY + Math.sin(a) * r1);
        ctx.lineTo(hitX + Math.cos(a - 0.08) * midR, hitY + Math.sin(a - 0.08) * midR);
        ctx.closePath();
        ctx.fillStyle = i % 2 === 0 ? palette.secondary : palette.highlight;
        ctx.fill();
        ctx.strokeStyle = palette.ink;
        ctx.lineWidth = 1.6 * lw;
        ctx.stroke();
      }
    }
  } else if (scenario === 'smear_slash') {
    const startT = 0.28;
    const dur = 0.34;
    if (localT >= startT && localT <= startT + dur) {
      const u = (localT - startT) / dur;
      ctx.globalAlpha = 1 - u * u;
      const r = (48 + u * 16) * sc;
      // Soft outer rim + crisp cel-outlined dual-tone arc
      traceTaperedArcLocal(ctx, hitX - 4, hitY + 4, r, -1.7 + u * 0.32, 0.92 + u * 0.24, 30 * sc);
      ctx.fillStyle = hexWithAlpha(palette.primary, 0.28);
      ctx.fill();

      traceTaperedArcLocal(ctx, hitX - 4, hitY + 4, r, -1.65 + u * 0.32, 0.88 + u * 0.24, 20 * sc);
      ctx.fillStyle = palette.primary;
      ctx.fill();
      ctx.strokeStyle = palette.ink;
      ctx.lineWidth = 2.0 * lw;
      ctx.stroke();

      traceTaperedArcLocal(ctx, hitX - 4, hitY + 4, r + 3 * sc, -1.4 + u * 0.34, 0.65 + u * 0.22, 8.5 * sc);
      ctx.fillStyle = palette.highlight;
      ctx.fill();
    }
  } else if (scenario === 'ball_trail' && trailHistory.length > 2) {
    // Controlled translucent outer sheath + outlined 2-tone cel comet core
    const drawBand = (halfW: number, fill: string, stroke?: string) => {
      ctx.beginPath();
      for (let i = 0; i < trailHistory.length; i++) {
        const pt = trailHistory[i];
        const w = (i / trailHistory.length) * halfW * sc;
        if (i === 0) ctx.moveTo(pt.x, pt.y - w);
        else ctx.lineTo(pt.x, pt.y - w);
      }
      for (let i = trailHistory.length - 1; i >= 0; i--) {
        const pt = trailHistory[i];
        const w = (i / trailHistory.length) * halfW * sc;
        ctx.lineTo(pt.x, pt.y + w);
      }
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.8 * lw;
        ctx.stroke();
      }
    };
    drawBand(15.5, hexWithAlpha(palette.primary, 0.26));
    drawBand(10.5, palette.primary, palette.ink);
    drawBand(4.8, palette.secondary);
    drawBand(2.0, palette.highlight);
  }

  ctx.restore();
}

// ============================================================================
// STYLE 8: CYBER / GEOMETRIC VECTOR (Hex Reticles, Sliced Chevrons, Crisp Tech Lines)
// ============================================================================
export function drawCyberVectorBack(rc: StyleRenderContext): void {
  const { ctx, scenario, palette, tuning, frame, elapsed, charHeightScale } = rc;
  const sc = tuning.scale;
  const lw = tuning.lineWeight;
  const cx = frame.worldX;
  const torsoY = frame.worldY - 64 * charHeightScale;

  if (scenario === 'aura') {
    ctx.save();
    // Dual counter-rotating geometric hexagons with crisp vector ticks
    traceHexagon(ctx, cx, torsoY, 58 * sc, elapsed * 0.7);
    ctx.fillStyle = hexWithAlpha(palette.primary, 0.14);
    ctx.fill();
    ctx.strokeStyle = palette.primary;
    ctx.lineWidth = 2.0 * lw;
    ctx.stroke();

    traceHexagon(ctx, cx, torsoY, 45 * sc, -elapsed * 0.95);
    ctx.setLineDash([10 * sc, 5 * sc]);
    ctx.strokeStyle = palette.secondary;
    ctx.lineWidth = 1.6 * lw;
    ctx.stroke();
    ctx.setLineDash([]);

    // Rising angular vector chevrons on left & right flanks
    const count = Math.round(4 * tuning.density);
    for (let i = 0; i < count; i++) {
      const p = (elapsed * 1.4 + i / count) % 1;
      const y = PREVIEW_WORLD_FLOOR_Y - 12 - p * 118 * sc;
      const alpha = (1 - p) * 0.9;
      ctx.globalAlpha = alpha;
      drawChevron(ctx, cx - 44 * sc, y, -Math.PI * 0.5, 9 * sc, 3 * lw, palette.secondary, palette.ink, 1.0);
      drawChevron(ctx, cx + 44 * sc, y, -Math.PI * 0.5, 9 * sc, 3 * lw, palette.primary, palette.ink, 1.0);
    }
    ctx.restore();
  }
}

export function drawCyberVectorFront(rc: StyleRenderContext): void {
  const { ctx, scenario, palette, tuning, localT, frame, charHeightScale, trailHistory, seed } = rc;
  const sc = tuning.scale;
  const lw = tuning.lineWeight;
  const hitX = frame.worldX + 26;
  const hitY = frame.worldY - 94 * charHeightScale;

  ctx.save();

  if (scenario === 'spike_impact' || scenario === 'shield_break') {
    const startT = 0.26;
    const dur = 0.58;
    if (localT >= startT && localT <= startT + dur) {
      const u = (localT - startT) / dur;
      const ease = 1 - Math.pow(1 - u, 3);
      ctx.globalAlpha = u < 0.76 ? 1 : Math.max(0, 1 - (u - 0.76) / 0.24);

      // Expanding hexagonal shock frame
      traceHexagon(ctx, hitX, hitY, (22 + ease * 52) * sc, 0.3 + u * 0.6);
      ctx.strokeStyle = palette.primary;
      ctx.lineWidth = (3.4 - u * 1.8) * lw;
      ctx.stroke();

      traceHexagon(ctx, hitX, hitY, (14 + ease * 32) * sc, -0.2 - u * 0.8);
      ctx.fillStyle = hexWithAlpha(palette.highlight, 0.25);
      ctx.fill();
      ctx.strokeStyle = palette.secondary;
      ctx.lineWidth = 1.8 * lw;
      ctx.stroke();

      // Sliced directional chevron array
      const chevs = Math.round(6 * tuning.density);
      for (let i = 0; i < chevs; i++) {
        const a = (i / chevs) * TAU + 0.2;
        const dist = (24 + ease * 56) * sc;
        drawChevron(
          ctx,
          hitX + Math.cos(a) * dist,
          hitY + Math.sin(a) * dist,
          a,
          (11 - u * 4) * sc,
          3.2 * lw,
          i % 2 === 0 ? palette.secondary : palette.primary,
          palette.ink,
          1.2
        );
      }

      // Tactical corner reticle brackets around impact
      const br = (36 + ease * 18) * sc;
      const blen = 11 * sc;
      ctx.strokeStyle = palette.ink;
      ctx.lineWidth = 2.0 * lw;
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(hitX + sx * br, hitY + sy * (br - blen));
          ctx.lineTo(hitX + sx * br, hitY + sy * br);
          ctx.lineTo(hitX + sx * (br - blen), hitY + sy * br);
          ctx.stroke();
        }
      }
    }
  } else if (scenario === 'smear_slash') {
    const startT = 0.28;
    const dur = 0.34;
    if (localT >= startT && localT <= startT + dur) {
      const u = (localT - startT) / dur;
      ctx.globalAlpha = 1 - u * u;
      const r = (48 + u * 16) * sc;
      // Faceted segmented polygon smear arc
      const segs = Math.round(8 * tuning.density);
      for (let i = 0; i < segs; i++) {
        const a0 = -1.65 + u * 0.3 + (i / segs) * 2.4;
        const a1 = a0 + (2.0 / segs);
        const w = Math.sin(((i + 0.5) / segs) * Math.PI) * 18 * sc;
        ctx.beginPath();
        ctx.moveTo(hitX - 4 + Math.cos(a0) * (r - w * 0.5), hitY + 4 + Math.sin(a0) * (r - w * 0.5));
        ctx.lineTo(hitX - 4 + Math.cos(a0) * (r + w * 0.5), hitY + 4 + Math.sin(a0) * (r + w * 0.5));
        ctx.lineTo(hitX - 4 + Math.cos(a1) * (r + w * 0.5), hitY + 4 + Math.sin(a1) * (r + w * 0.5));
        ctx.lineTo(hitX - 4 + Math.cos(a1) * (r - w * 0.5), hitY + 4 + Math.sin(a1) * (r - w * 0.5));
        ctx.closePath();
        ctx.fillStyle = i % 2 === 0 ? palette.primary : palette.secondary;
        ctx.fill();
        ctx.strokeStyle = palette.ink;
        ctx.lineWidth = 1.4 * lw;
        ctx.stroke();
      }
    }
  } else if (scenario === 'ball_trail' && trailHistory.length > 2) {
    // Segmented geometric chevron stream + twin crisp vector rails
    for (let s = -1; s <= 1; s += 2) {
      ctx.beginPath();
      for (let i = 0; i < trailHistory.length; i++) {
        const pt = trailHistory[i];
        const off = s * (i / trailHistory.length) * 9 * sc;
        if (i === 0) ctx.moveTo(pt.x, pt.y + off);
        else ctx.lineTo(pt.x, pt.y + off);
      }
      ctx.strokeStyle = s < 0 ? palette.primary : palette.secondary;
      ctx.lineWidth = 2.2 * lw;
      ctx.stroke();
    }
    const step = Math.max(2, Math.round(4 / tuning.density));
    for (let i = 2; i < trailHistory.length; i += step) {
      const pt = trailHistory[i];
      const frac = i / trailHistory.length;
      drawChevron(
        ctx,
        pt.x,
        pt.y,
        Math.atan2(pt.vy, pt.vx),
        (6 + frac * 7) * sc,
        2.4 * lw,
        i % 2 === 0 ? palette.highlight : palette.primary,
        palette.ink,
        1.1
      );
    }
    void seed;
  }

  ctx.restore();
}

// ============================================================================
// STYLE 9: GOUACHE / SPORTS PAINT (Warm Opaque Poster Brush Sweeps)
// ============================================================================
export function drawGouachePaintBack(rc: StyleRenderContext): void {
  const { ctx, scenario, palette, tuning, frame, elapsed, charHeightScale, seed } = rc;
  const sc = tuning.scale;
  const cx = frame.worldX;
  const floorY = PREVIEW_WORLD_FLOOR_Y;

  if (scenario === 'aura') {
    ctx.save();
    // Layered angled opaque gouache brush strokes rising like a hand-painted sports poster
    const strokes = Math.round(9 * tuning.density);
    for (let i = 0; i < strokes; i++) {
      const norm = (i / Math.max(1, strokes - 1)) * 2 - 1;
      const bx = cx + norm * 42 * sc;
      const lift = ((elapsed * 0.9 + pseudoRand(seed, i)) % 1) * 38 * sc;
      const h = (58 + (1 - Math.abs(norm)) * 46) * sc;
      const color = i % 3 === 0 ? palette.secondary : i % 3 === 1 ? palette.primary : palette.paper;
      ctx.globalAlpha = 0.82;
      drawBrushChiselStroke(
        ctx,
        bx - 6 * sc,
        floorY - 6 - lift,
        bx + 8 * sc,
        floorY - 6 - lift - h,
        13 * sc,
        5 * sc,
        color
      );
    }

    // Ground paint wash oval
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = palette.primary;
    ctx.beginPath();
    ctx.ellipse(cx, floorY, 44 * sc, 9 * sc, -0.04, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

export function drawGouachePaintFront(rc: StyleRenderContext): void {
  const { ctx, scenario, palette, tuning, localT, frame, charHeightScale, trailHistory, seed } = rc;
  const sc = tuning.scale;
  const hitX = frame.worldX + 26;
  const hitY = frame.worldY - 94 * charHeightScale;

  ctx.save();

  if (scenario === 'spike_impact' || scenario === 'shield_break') {
    const startT = 0.26;
    const dur = 0.62;
    if (localT >= startT && localT <= startT + dur) {
      const u = (localT - startT) / dur;
      const ease = 1 - Math.pow(1 - u, 3);
      ctx.globalAlpha = u < 0.76 ? 0.95 : Math.max(0, 0.95 * (1 - (u - 0.76) / 0.24));

      // Bold radial gouache chisel brush splatters (warm, painterly, opaque)
      const strokes = Math.round(11 * tuning.density);
      for (let i = 0; i < strokes; i++) {
        const a = (i / strokes) * TAU + pseudoRand(seed, i) * 0.28;
        const r0 = (12 + ease * 18) * sc;
        const r1 = (42 + ease * (56 + pseudoRand(seed, i + 14) * 28)) * sc;
        const col = i % 3 === 0 ? palette.primary : i % 3 === 1 ? palette.secondary : palette.highlight;
        drawBrushChiselStroke(
          ctx,
          hitX + Math.cos(a) * r0,
          hitY + Math.sin(a) * r0,
          hitX + Math.cos(a) * r1,
          hitY + Math.sin(a) * r1,
          (12 - u * 4) * sc,
          (4.5 - u * 1.5) * sc,
          col
        );
      }

      // Crisp warm center paint dab
      ctx.fillStyle = palette.highlight;
      ctx.beginPath();
      ctx.ellipse(hitX, hitY, (22 - u * 10) * sc, (15 - u * 7) * sc, -0.35, 0, TAU);
      ctx.fill();
    }
  } else if (scenario === 'smear_slash') {
    const startT = 0.28;
    const dur = 0.36;
    if (localT >= startT && localT <= startT + dur) {
      const u = (localT - startT) / dur;
      ctx.globalAlpha = 0.92 * (1 - u * u);
      const r = (48 + u * 15) * sc;
      // Overlapping dry-edge gouache brush arcs
      traceTaperedArcLocal(ctx, hitX - 4, hitY + 4, r, -1.7 + u * 0.3, 0.92 + u * 0.22, 26 * sc);
      ctx.fillStyle = palette.primary;
      ctx.fill();
      traceTaperedArcLocal(ctx, hitX - 2, hitY + 2, r + 5 * sc, -1.45 + u * 0.32, 0.72 + u * 0.2, 14 * sc);
      ctx.fillStyle = palette.secondary;
      ctx.fill();
      traceTaperedArcLocal(ctx, hitX - 4, hitY + 4, r - 4 * sc, -1.15 + u * 0.35, 0.42 + u * 0.18, 6 * sc);
      ctx.fillStyle = palette.highlight;
      ctx.fill();
    }
  } else if (scenario === 'ball_trail' && trailHistory.length > 2) {
    // Stepping painterly brush dabs along the ball trajectory
    for (let i = 1; i < trailHistory.length; i++) {
      const p0 = trailHistory[i - 1];
      const p1 = trailHistory[i];
      const frac = i / trailHistory.length;
      drawBrushChiselStroke(
        ctx,
        p0.x,
        p0.y,
        p1.x,
        p1.y,
        (4 + frac * 14) * sc,
        (5 + frac * 15) * sc,
        i % 3 === 0 ? palette.secondary : palette.primary
      );
      if (i % 2 === 0) {
        drawBrushChiselStroke(
          ctx,
          p0.x,
          p0.y - 2 * sc,
          p1.x,
          p1.y - 2 * sc,
          (2 + frac * 6) * sc,
          (2 + frac * 6) * sc,
          palette.highlight
        );
      }
    }
  }

  ctx.restore();
}

// ============================================================================
// SHARED EXTRA SCENARIOS FOR ALL 9 PROTOTYPE STYLES:
//   - `charge_windup` (Gathering energy & coiled spring rings)
//   - `block_wall`    (Airborne net barrier & lateral deflection impact)
//   - `floor_slam`    (Hardwood court smash shockwave + upward debris)
// ============================================================================
export function drawExtraScenarioBack(rc: StyleRenderContext): void {
  const { ctx, style, scenario, palette, tuning, localT, cycleSec, frame, charHeightScale, seed } = rc;
  const sc = tuning.scale;
  const lw = tuning.lineWeight;
  const cx = frame.worldX;
  const floorY = PREVIEW_WORLD_FLOOR_Y;
  const torsoY = frame.worldY - 58 * charHeightScale;

  if (scenario === 'charge_windup') {
    const u = Math.min(1, localT / (cycleSec * 0.75));
    ctx.save();
    // Converging kinetic ground pressure rings beneath crouched athlete
    const rings = Math.round(3 * tuning.density);
    for (let i = 0; i < rings; i++) {
      const p = (u * 2.2 + i / rings) % 1;
      const radX = (72 * (1 - p) + 14) * sc;
      const radY = (17 * (1 - p) + 4) * sc;
      ctx.globalAlpha = p * 0.85;
      ctx.strokeStyle = style === 'manga_ink' || style === 'sumi_e_ink' ? palette.ink : palette.primary;
      ctx.lineWidth = (1.6 + p * 2.0) * lw;
      if (style === 'cyber_vector') {
        ctx.save();
        ctx.translate(cx, floorY);
        ctx.scale(1, 0.28);
        traceHexagon(ctx, 0, 0, radX, p * 1.4);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.ellipse(cx, floorY, radX, radY, 0, 0, TAU);
        ctx.stroke();
      }
    }

    // Inward pull streaks converging into athlete core
    const pulls = Math.round(10 * tuning.density);
    for (let i = 0; i < pulls; i++) {
      const a = (i / pulls) * TAU + pseudoRand(seed, i) * 0.3;
      const p = (u * 2.4 + pseudoRand(seed, i + 11)) % 1;
      const rOuter = (84 * (1 - p) + 18) * sc;
      const rInner = Math.max(8 * sc, rOuter - 22 * sc);
      ctx.globalAlpha = Math.sin(p * Math.PI);
      if (style === 'gouache_paint') {
        drawBrushChiselStroke(
          ctx,
          cx + Math.cos(a) * rOuter,
          torsoY + Math.sin(a) * rOuter,
          cx + Math.cos(a) * rInner,
          torsoY + Math.sin(a) * rInner,
          7 * sc,
          2.5 * sc,
          i % 2 === 0 ? palette.primary : palette.secondary
        );
      } else {
        ctx.strokeStyle = i % 2 === 0 ? palette.primary : palette.secondary;
        ctx.lineWidth = (style === 'sumi_e_ink' ? 3.2 : 2.0) * lw;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * rOuter, torsoY + Math.sin(a) * rOuter);
        ctx.lineTo(cx + Math.cos(a) * rInner, torsoY + Math.sin(a) * rInner);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

export function drawExtraScenarioFront(rc: StyleRenderContext): void {
  const { ctx, style, scenario, palette, tuning, localT, frame, charHeightScale, seed } = rc;
  const sc = tuning.scale;
  const lw = tuning.lineWeight;

  ctx.save();

  if (scenario === 'block_wall') {
    const startT = 0.24;
    const dur = 0.68;
    if (localT >= startT && localT <= startT + dur) {
      const u = (localT - startT) / dur;
      const ease = 1 - Math.pow(1 - u, 3);
      ctx.globalAlpha = u < 0.76 ? 1 : Math.max(0, 1 - (u - 0.76) / 0.24);
      const wallX = frame.worldX + 34 * sc;
      const wallY = frame.worldY - 88 * charHeightScale;
      const wallH = (76 + ease * 18) * sc;
      const wallW = (18 + (1 - ease) * 8) * sc;

      // Style-matched defensive wall barrier plate
      if (style === 'cyber_vector') {
        for (let k = -1; k <= 1; k++) {
          traceHexagon(ctx, wallX + 4 * sc, wallY + k * 24 * sc, (16 + ease * 4) * sc, Math.PI / 6);
          ctx.fillStyle = hexWithAlpha(palette.primary, 0.34);
          ctx.fill();
          ctx.strokeStyle = palette.secondary;
          ctx.lineWidth = 2.0 * lw;
          ctx.stroke();
        }
      } else if (style === 'paper_sticker') {
        ctx.fillStyle = hexWithAlpha(palette.ink, 0.35);
        ctx.fillRect(wallX - wallW * 0.5 + 4, wallY - wallH * 0.5 + 4, wallW, wallH);
        ctx.strokeStyle = palette.paper;
        ctx.lineWidth = 6 * lw;
        ctx.strokeRect(wallX - wallW * 0.5, wallY - wallH * 0.5, wallW, wallH);
        ctx.fillStyle = palette.primary;
        ctx.fillRect(wallX - wallW * 0.5, wallY - wallH * 0.5, wallW, wallH);
        ctx.strokeStyle = palette.ink;
        ctx.lineWidth = 1.6 * lw;
        ctx.strokeRect(wallX - wallW * 0.5, wallY - wallH * 0.5, wallW, wallH);
      } else if (style === 'sumi_e_ink') {
        drawBrushChiselStroke(
          ctx,
          wallX,
          wallY - wallH * 0.55,
          wallX,
          wallY + wallH * 0.55,
          16 * sc,
          10 * sc,
          palette.ink
        );
        drawBrushChiselStroke(
          ctx,
          wallX + 7 * sc,
          wallY - wallH * 0.42,
          wallX + 7 * sc,
          wallY + wallH * 0.42,
          6 * sc,
          4 * sc,
          palette.secondary
        );
      } else {
        // Sharp angled anime/comic/sports shield barrier
        ctx.beginPath();
        ctx.moveTo(wallX - wallW * 0.4, wallY - wallH * 0.52);
        ctx.lineTo(wallX + wallW * 0.6, wallY - wallH * 0.38);
        ctx.lineTo(wallX + wallW * 0.6, wallY + wallH * 0.38);
        ctx.lineTo(wallX - wallW * 0.4, wallY + wallH * 0.52);
        ctx.closePath();
        ctx.fillStyle = hexWithAlpha(palette.primary, style === 'sports_kinetic' ? 0.52 : 0.82);
        ctx.fill();
        ctx.strokeStyle = palette.ink;
        ctx.lineWidth = (style === 'comic_pop' ? 3.0 : 2.0) * lw;
        ctx.stroke();

        // Highlight inner bevel strip
        ctx.fillStyle = palette.highlight;
        ctx.fillRect(wallX + 1 * sc, wallY - wallH * 0.32, 3.5 * sc, wallH * 0.64);
      }

      // Lateral deflection ripples shooting right from block face
      const reps = Math.round(6 * tuning.density);
      for (let i = 0; i < reps; i++) {
        const a = (i / Math.max(1, reps - 1) - 0.5) * 1.5;
        const r0 = (10 + ease * 16) * sc;
        const r1 = (32 + ease * (46 + pseudoRand(seed, i) * 18)) * sc;
        ctx.strokeStyle = i % 2 === 0 ? palette.secondary : palette.highlight;
        ctx.lineWidth = (2.6 - u * 1.2) * lw;
        ctx.beginPath();
        ctx.moveTo(wallX + Math.cos(a) * r0, wallY + Math.sin(a) * r0);
        ctx.lineTo(wallX + Math.cos(a) * r1, wallY + Math.sin(a) * r1);
        ctx.stroke();
      }
    }
  } else if (scenario === 'floor_slam') {
    const startT = 0.34;
    const dur = 0.72;
    if (localT >= startT && localT <= startT + dur) {
      const u = (localT - startT) / dur;
      const ease = 1 - Math.pow(1 - u, 3);
      ctx.globalAlpha = u < 0.74 ? 1 : Math.max(0, 1 - (u - 0.74) / 0.26);
      const sx = frame.worldX + 68 * sc;
      const sy = PREVIEW_WORLD_FLOOR_Y;

      // 1. Expanding elliptical court impact ring
      const rx = (18 + ease * 62) * sc;
      const ry = (6 + ease * 16) * sc;
      ctx.beginPath();
      ctx.ellipse(sx, sy, rx, ry, 0, 0, TAU);
      ctx.fillStyle = hexWithAlpha(palette.primary, 0.24 * (1 - u));
      ctx.fill();
      ctx.strokeStyle = style === 'manga_ink' || style === 'sumi_e_ink' ? palette.ink : palette.primary;
      ctx.lineWidth = (3.4 - u * 1.8) * lw;
      ctx.stroke();

      // Inner bright core ring
      ctx.beginPath();
      ctx.ellipse(sx, sy, rx * 0.58, ry * 0.58, 0, 0, TAU);
      ctx.strokeStyle = palette.secondary;
      ctx.lineWidth = 2.0 * lw;
      ctx.stroke();

      // 2. Upward fountain of style-specific floor debris / dust / shards
      const pieces = Math.round(9 * tuning.density);
      for (let i = 0; i < pieces; i++) {
        const spread = (i / Math.max(1, pieces - 1) - 0.5) * 2.1;
        const px = sx + spread * (16 + ease * 46) * sc;
        const peakH = (32 + pseudoRand(seed, i) * 34) * sc;
        const py = sy - Math.sin(Math.min(1, u * 1.25) * Math.PI) * peakH;
        const sz = (6 + pseudoRand(seed, i + 17) * 6) * sc * (1 - u * 0.45);

        if (style === 'gouache_paint' || style === 'sumi_e_ink') {
          drawBrushChiselStroke(
            ctx,
            px,
            py + sz,
            px + spread * 5 * sc,
            py - sz,
            sz * 0.9,
            sz * 0.35,
            i % 2 === 0 ? palette.primary : palette.secondary
          );
        } else if (style === 'cyber_vector') {
          drawChevron(ctx, px, py, -Math.PI * 0.5 + spread * 0.4, sz * 1.2, 2.2 * lw, palette.secondary, palette.ink, 1.0);
        } else {
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(spread + u * 4);
          ctx.fillStyle = i % 2 === 0 ? palette.highlight : palette.secondary;
          ctx.strokeStyle = palette.ink;
          ctx.lineWidth = 1.6 * lw;
          ctx.fillRect(-sz * 0.5, -sz * 0.5, sz, sz);
          ctx.strokeRect(-sz * 0.5, -sz * 0.5, sz, sz);
          ctx.restore();
        }
      }
    }
  } else if (scenario === 'charge_windup') {
    // Crisp upward flash spark at apex of charge
    if (localT > 0.72 && localT < 1.15) {
      const u = (localT - 0.72) / 0.43;
      const cx = frame.worldX;
      const cy = frame.worldY - 68 * charHeightScale;
      ctx.globalAlpha = 1 - u;
      ctx.strokeStyle = style === 'manga_ink' ? palette.ink : palette.secondary;
      ctx.lineWidth = 2.4 * lw;
      ctx.beginPath();
      ctx.arc(cx, cy, (20 + u * 36) * sc, 0, TAU);
      ctx.stroke();
    }
  }

  ctx.restore();
  void (style as VfxStyleId);
}
