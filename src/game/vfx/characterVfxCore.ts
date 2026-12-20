// Boards 01-03 Core Hard-Edged 2D Hand-Animation Cel VFX Primitives.
// Implements:
// - Board 01: Organically broken rear silhouette Aura System across 6 ranks (C -> SS)
//   with elbow/knee contour breaks, zero foot ellipses, zero head halos, exact mote counts.
// - Board 02: Single-ribbon 4-tier Speed Ribbons + 8 bespoke Signature Trails.
// - Board 03: 5 Elemental Trail & Impact families + 10 isolated crisp Particle Shapes (3 variants each).
// Strictly ZERO ctx.shadowBlur and ZERO per-frame heap allocations in hot loops.

import { CONFIG } from '../config.ts';
import type { CharacterRank } from './vfxMaterials.ts';
import {
  ELEMENT_FAMILY_SPECS,
  RANK_AURA_SPECS,
  SIGNATURE_TRAIL_SPECS,
  SPEED_RIBBON_TIERS,
  type SignatureTrailOwnerId,
  type SpeedRibbonTier,
  type VfxCoreElement,
  type VfxElementType,
  type VfxParticleType,
} from './characterVfxSpec.ts';

const TAU = Math.PI * 2;
const MAX_RIBBON_PTS = 48;

// Pre-allocated scratch buffers for zero-GC ribbon triangulation
const ribNx = new Float32Array(MAX_RIBBON_PTS);
const ribNy = new Float32Array(MAX_RIBBON_PTS);
const ribFrac = new Float32Array(MAX_RIBBON_PTS);

export const CEL_INK_DEFAULT = '#3A2A2A';
export const CEL_IVORY_CORE = '#FFFDF5';

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function hash01(seed: number, a: number, b: number = 0): number {
  let h = (seed ^ Math.imul(a + 1, 374761393) ^ Math.imul(b + 7, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ============================================================================
// BOARD 03 — 10 ISOLATED HARD-EDGED PARTICLE SILHOUETTES (3 VARIANTS EACH)
// ============================================================================

/**
 * Draws one of the 10 Board 03 crisp 2D cel particle silhouettes centered at (0, 0).
 * Caller handles ctx.translate / ctx.rotate. Strictly zero shadowBlur.
 */
export function drawCelParticle(
  ctx: CanvasRenderingContext2D,
  type: VfxParticleType,
  size: number,
  primaryColor: string,
  secondaryColor: string,
  deepColor: string,
  alpha: number,
  variant: 0 | 1 | 2 = 0
): void {
  const safeAlpha = clamp(alpha, 0, 1);
  if (safeAlpha <= 0.015 || size <= 1.2) return;

  const r = size * 0.5;
  const ink = deepColor || CEL_INK_DEFAULT;
  const lineW = clamp(size * 0.085, 1.15, 2.2);

  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (type) {
    case 'spark': {
      ctx.beginPath();
      if (variant === 2) {
        // Forked crisp spark
        ctx.moveTo(-r * 1.15, r * 0.55);
        ctx.lineTo(0, -r * 0.05);
        ctx.lineTo(r * 0.85, -r * 0.9);
        ctx.lineTo(r * 0.25, -r * 0.05);
        ctx.lineTo(r * 1.1, r * 0.12);
        ctx.lineTo(r * 0.14, r * 0.28);
        ctx.lineTo(-r * 0.2, r * 0.95);
        ctx.lineTo(-r * 0.22, r * 0.22);
        ctx.closePath();
      } else {
        const stretch = variant === 1 ? 1.32 : 1.5;
        const thin = variant === 1 ? 0.24 : 0.2;
        ctx.moveTo(r * stretch, 0);
        ctx.lineTo(r * 0.12, r * thin);
        ctx.lineTo(-r * stretch * 0.85, 0);
        ctx.lineTo(r * 0.12, -r * thin);
        ctx.closePath();
      }
      ctx.globalAlpha = safeAlpha;
      ctx.fillStyle = secondaryColor;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = lineW;
      ctx.stroke();

      // Inner ivory needle highlight
      ctx.beginPath();
      ctx.moveTo(r * 0.95, 0);
      ctx.lineTo(0, r * 0.1);
      ctx.lineTo(-r * 0.62, 0);
      ctx.lineTo(0, -r * 0.1);
      ctx.closePath();
      ctx.fillStyle = primaryColor;
      ctx.fill();
      break;
    }

    case 'ice_shard': {
      const len = variant === 0 ? 1.48 : variant === 1 ? 1.24 : 1.05;
      const wid = variant === 0 ? 0.42 : variant === 1 ? 0.36 : 0.34;
      ctx.beginPath();
      ctx.moveTo(r * len, 0);
      ctx.lineTo(r * 0.12, -r * wid);
      ctx.lineTo(-r * len * 0.92, 0);
      ctx.lineTo(r * 0.04, r * wid);
      ctx.closePath();
      ctx.globalAlpha = safeAlpha;
      ctx.fillStyle = primaryColor;
      ctx.fill();

      // Bright top-left cel facet
      ctx.beginPath();
      ctx.moveTo(r * len, 0);
      ctx.lineTo(r * 0.12, -r * wid);
      ctx.lineTo(-r * len * 0.92, 0);
      ctx.lineTo(r * 0.08, -r * wid * 0.12);
      ctx.closePath();
      ctx.fillStyle = secondaryColor;
      ctx.fill();

      // Hard dark outer contour + inner crystal ridge
      ctx.beginPath();
      ctx.moveTo(r * len, 0);
      ctx.lineTo(r * 0.12, -r * wid);
      ctx.lineTo(-r * len * 0.92, 0);
      ctx.lineTo(r * 0.04, r * wid);
      ctx.closePath();
      ctx.strokeStyle = ink;
      ctx.lineWidth = lineW;
      ctx.stroke();
      break;
    }

    case 'leaf': {
      const len = variant === 2 ? 1.05 : 1.28;
      const wid = variant === 1 ? 0.62 : 0.56;
      ctx.beginPath();
      ctx.moveTo(r * len, 0);
      ctx.quadraticCurveTo(r * 0.25, -r * wid, -r * len * 0.85, r * 0.06);
      ctx.quadraticCurveTo(r * 0.15, r * wid, r * len, 0);
      ctx.closePath();
      ctx.globalAlpha = safeAlpha;
      ctx.fillStyle = primaryColor;
      ctx.fill();

      // Upper cel highlight half
      ctx.beginPath();
      ctx.moveTo(r * len * 0.88, -r * 0.02);
      ctx.quadraticCurveTo(r * 0.22, -r * wid * 0.72, -r * len * 0.65, r * 0.02);
      ctx.quadraticCurveTo(r * 0.12, -r * wid * 0.14, r * len * 0.88, -r * 0.02);
      ctx.closePath();
      ctx.fillStyle = secondaryColor;
      ctx.fill();

      // Outline + crisp central vein
      ctx.beginPath();
      ctx.moveTo(r * len, 0);
      ctx.quadraticCurveTo(r * 0.25, -r * wid, -r * len * 0.85, r * 0.06);
      ctx.quadraticCurveTo(r * 0.15, r * wid, r * len, 0);
      ctx.closePath();
      ctx.strokeStyle = ink;
      ctx.lineWidth = lineW;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-r * len * 0.82, r * 0.05);
      ctx.quadraticCurveTo(r * 0.12, -r * 0.04, r * len * 0.76, 0);
      ctx.lineWidth = Math.max(0.95, lineW * 0.72);
      ctx.stroke();
      break;
    }

    case 'feather': {
      const len = variant === 2 ? 1.14 : 1.38;
      ctx.beginPath();
      ctx.moveTo(r * len, -r * 0.12);
      ctx.quadraticCurveTo(r * 0.55, -r * 0.56, r * 0.12, -r * 0.44);
      ctx.lineTo(r * 0.04, -r * 0.24);
      ctx.lineTo(-r * 0.14, -r * 0.42);
      ctx.quadraticCurveTo(-r * 0.68, -r * 0.28, -r * len * 0.88, r * 0.18);
      ctx.quadraticCurveTo(-r * 0.35, r * 0.42, -r * 0.05, r * 0.34);
      ctx.lineTo(r * 0.04, r * 0.18);
      ctx.lineTo(r * 0.16, r * 0.32);
      ctx.quadraticCurveTo(r * 0.68, r * 0.28, r * len, -r * 0.12);
      ctx.closePath();
      ctx.globalAlpha = safeAlpha;
      ctx.fillStyle = primaryColor;
      ctx.fill();

      // Light vane highlight
      ctx.beginPath();
      ctx.moveTo(r * len * 0.82, -r * 0.1);
      ctx.quadraticCurveTo(r * 0.18, -r * 0.36, -r * len * 0.55, r * 0.08);
      ctx.quadraticCurveTo(r * 0.15, -r * 0.04, r * len * 0.82, -r * 0.1);
      ctx.closePath();
      ctx.fillStyle = secondaryColor;
      ctx.fill();

      // Outline + central quill
      ctx.beginPath();
      ctx.moveTo(r * len, -r * 0.12);
      ctx.quadraticCurveTo(r * 0.55, -r * 0.56, r * 0.12, -r * 0.44);
      ctx.lineTo(r * 0.04, -r * 0.24);
      ctx.lineTo(-r * 0.14, -r * 0.42);
      ctx.quadraticCurveTo(-r * 0.68, -r * 0.28, -r * len * 0.88, r * 0.18);
      ctx.quadraticCurveTo(-r * 0.35, r * 0.42, -r * 0.05, r * 0.34);
      ctx.lineTo(r * 0.04, r * 0.18);
      ctx.lineTo(r * 0.16, r * 0.32);
      ctx.quadraticCurveTo(r * 0.68, r * 0.28, r * len, -r * 0.12);
      ctx.closePath();
      ctx.strokeStyle = ink;
      ctx.lineWidth = lineW;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-r * len * 0.96, r * 0.22);
      ctx.quadraticCurveTo(0, 0, r * len * 0.86, -r * 0.1);
      ctx.lineWidth = Math.max(0.95, lineW * 0.72);
      ctx.stroke();
      break;
    }

    case 'star': {
      const rx = variant === 1 ? r * 1.05 : variant === 2 ? r * 0.82 : r * 1.25;
      const ry = variant === 1 ? r * 1.32 : variant === 2 ? r * 1.1 : r * 1.25;
      const inner = variant === 1 ? 0.24 : 0.28;
      ctx.beginPath();
      ctx.moveTo(0, -ry);
      ctx.quadraticCurveTo(rx * inner * 0.55, -ry * inner * 0.55, rx, 0);
      ctx.quadraticCurveTo(rx * inner * 0.55, ry * inner * 0.55, 0, ry);
      ctx.quadraticCurveTo(-rx * inner * 0.55, ry * inner * 0.55, -rx, 0);
      ctx.quadraticCurveTo(-rx * inner * 0.55, -ry * inner * 0.55, 0, -ry);
      ctx.closePath();
      ctx.globalAlpha = safeAlpha;
      ctx.fillStyle = secondaryColor;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = lineW;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, -ry * 0.66);
      ctx.lineTo(rx * 0.18, -ry * 0.18);
      ctx.lineTo(rx * 0.66, 0);
      ctx.lineTo(rx * 0.18, ry * 0.18);
      ctx.lineTo(0, ry * 0.66);
      ctx.lineTo(-rx * 0.18, ry * 0.18);
      ctx.lineTo(-rx * 0.66, 0);
      ctx.lineTo(-rx * 0.18, -ry * 0.18);
      ctx.closePath();
      ctx.fillStyle = primaryColor;
      ctx.fill();
      break;
    }

    case 'petal': {
      const curl = variant === 1 ? -0.22 : 0.24;
      ctx.beginPath();
      ctx.moveTo(r * 1.15, -r * 0.35);
      ctx.bezierCurveTo(r * 0.68, -r * 0.85, -r * 0.45, -r * 0.72, -r * 1.05, r * 0.25);
      ctx.bezierCurveTo(-r * 0.45, r * 0.85 + r * curl, r * 0.52, r * 0.62, r * 1.15, -r * 0.35);
      ctx.closePath();
      ctx.globalAlpha = safeAlpha;
      ctx.fillStyle = primaryColor;
      ctx.fill();

      // Single curved cel fold highlight
      ctx.beginPath();
      ctx.moveTo(r * 0.92, -r * 0.26);
      ctx.quadraticCurveTo(r * 0.12, -r * 0.52, -r * 0.78, r * 0.14);
      ctx.quadraticCurveTo(r * 0.08, -r * 0.12, r * 0.92, -r * 0.26);
      ctx.closePath();
      ctx.fillStyle = secondaryColor;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(r * 1.15, -r * 0.35);
      ctx.bezierCurveTo(r * 0.68, -r * 0.85, -r * 0.45, -r * 0.72, -r * 1.05, r * 0.25);
      ctx.bezierCurveTo(-r * 0.45, r * 0.85 + r * curl, r * 0.52, r * 0.62, r * 1.15, -r * 0.35);
      ctx.closePath();
      ctx.strokeStyle = ink;
      ctx.lineWidth = lineW;
      ctx.stroke();
      break;
    }

    case 'note': {
      ctx.globalAlpha = safeAlpha;
      ctx.fillStyle = primaryColor;
      ctx.strokeStyle = ink;
      ctx.lineWidth = lineW;

      if (variant === 1) {
        // Beamed double eighth note
        const rHead = r * 0.36;
        ctx.beginPath();
        ctx.moveTo(-r * 0.36, r * 0.48);
        ctx.lineTo(-r * 0.36, -r * 0.68);
        ctx.lineTo(r * 0.66, -r * 0.88);
        ctx.lineTo(r * 0.66, r * 0.32);
        ctx.lineWidth = Math.max(1.8, r * 0.22);
        ctx.strokeStyle = ink;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(-r * 0.36, -r * 0.68);
        ctx.lineTo(r * 0.66, -r * 0.88);
        ctx.lineTo(r * 0.66, -r * 0.58);
        ctx.lineTo(-r * 0.36, -r * 0.38);
        ctx.closePath();
        ctx.fillStyle = secondaryColor;
        ctx.fill();
        ctx.lineWidth = lineW;
        ctx.stroke();

        for (let k = 0; k < 2; k++) {
          const hx = k === 0 ? -r * 0.58 : r * 0.42;
          const hy = k === 0 ? r * 0.52 : r * 0.36;
          ctx.beginPath();
          ctx.ellipse(hx, hy, rHead * 1.18, rHead * 0.86, -0.32, 0, TAU);
          ctx.fillStyle = primaryColor;
          ctx.fill();
          ctx.lineWidth = lineW;
          ctx.stroke();
        }
      } else {
        // Single eighth note with flag
        const rHead = r * 0.44;
        ctx.beginPath();
        ctx.moveTo(r * 0.1, r * 0.46);
        ctx.lineTo(r * 0.1, -r * 0.92);
        ctx.quadraticCurveTo(r * 0.78, -r * 0.72, r * 0.72, -r * 0.18);
        ctx.quadraticCurveTo(r * 0.52, -r * 0.46, r * 0.1, -r * 0.48);
        ctx.fillStyle = secondaryColor;
        ctx.fill();
        ctx.lineWidth = Math.max(1.5, lineW * 1.1);
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(-r * 0.24, r * 0.5, rHead * 1.18, rHead * 0.86, -0.35, 0, TAU);
        ctx.fillStyle = primaryColor;
        ctx.fill();
        ctx.lineWidth = lineW;
        ctx.stroke();
      }
      break;
    }

    case 'bolt': {
      const s = variant === 2 ? 0.86 : 1.08;
      ctx.beginPath();
      ctx.moveTo(r * 0.56 * s, -r * 1.18 * s);
      ctx.lineTo(-r * 0.52 * s, -r * 0.06 * s);
      ctx.lineTo(r * 0.08 * s, -r * 0.04 * s);
      ctx.lineTo(-r * 0.48 * s, r * 1.18 * s);
      ctx.lineTo(r * 0.58 * s, r * 0.04 * s);
      ctx.lineTo(-r * 0.04 * s, r * 0.02 * s);
      ctx.closePath();
      ctx.globalAlpha = safeAlpha;
      ctx.fillStyle = secondaryColor;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = lineW;
      ctx.stroke();

      // Inner bright ivory lightning core
      ctx.beginPath();
      ctx.moveTo(r * 0.34 * s, -r * 0.82 * s);
      ctx.lineTo(-r * 0.26 * s, -r * 0.06 * s);
      ctx.lineTo(r * 0.12 * s, -r * 0.02 * s);
      ctx.lineTo(-r * 0.26 * s, r * 0.82 * s);
      ctx.lineTo(r * 0.32 * s, r * 0.08 * s);
      ctx.lineTo(-r * 0.06 * s, r * 0.04 * s);
      ctx.closePath();
      ctx.fillStyle = primaryColor;
      ctx.fill();
      break;
    }

    case 'diamond': {
      const rx = variant === 1 ? r * 0.62 : r * 0.72;
      const ry = variant === 2 ? r * 0.84 : r * 1.06;
      ctx.beginPath();
      ctx.moveTo(0, -ry);
      ctx.lineTo(rx, 0);
      ctx.lineTo(0, ry);
      ctx.lineTo(-rx, 0);
      ctx.closePath();
      ctx.globalAlpha = safeAlpha;
      ctx.fillStyle = primaryColor;
      ctx.fill();

      // Hard left-top bright facet
      ctx.beginPath();
      ctx.moveTo(0, -ry);
      ctx.lineTo(-rx, 0);
      ctx.lineTo(0, ry * 0.12);
      ctx.closePath();
      ctx.fillStyle = secondaryColor;
      ctx.fill();

      // Crisp outline + vertical facet ridge
      ctx.beginPath();
      ctx.moveTo(0, -ry);
      ctx.lineTo(rx, 0);
      ctx.lineTo(0, ry);
      ctx.lineTo(-rx, 0);
      ctx.closePath();
      ctx.strokeStyle = ink;
      ctx.lineWidth = lineW;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, -ry);
      ctx.lineTo(0, ry);
      ctx.lineWidth = Math.max(0.85, lineW * 0.65);
      ctx.stroke();
      break;
    }

    case 'prism':
    default: {
      // Irregular triangular 3-facet crystal chip with restrained lavender/rose/mint faces
      const ax = variant === 1 ? -r * 0.92 : -r * 0.88;
      const ay = variant === 1 ? r * 0.62 : -r * 0.12;
      const bx = r * 0.98;
      const by = -r * 0.78;
      const cx = variant === 2 ? r * 0.68 : r * 0.56;
      const cy = r * 0.86;
      const mx = (ax + bx + cx) / 3 + r * 0.08;
      const my = (ay + by + cy) / 3 - r * 0.05;

      ctx.globalAlpha = safeAlpha;
      // Face 1 (primary lavender/rose)
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.lineTo(mx, my);
      ctx.closePath();
      ctx.fillStyle = primaryColor;
      ctx.fill();

      // Face 2 (secondary mint/ice)
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(cx, cy);
      ctx.lineTo(mx, my);
      ctx.closePath();
      ctx.fillStyle = secondaryColor;
      ctx.fill();

      // Face 3 (ivory highlight facet)
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(ax, ay);
      ctx.lineTo(mx, my);
      ctx.closePath();
      ctx.fillStyle = CEL_IVORY_CORE;
      ctx.fill();

      // Outer ink triangle + inner ridge lines
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.lineTo(cx, cy);
      ctx.closePath();
      ctx.strokeStyle = ink;
      ctx.lineWidth = lineW;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(mx, my);
      ctx.lineTo(bx, by);
      ctx.moveTo(mx, my);
      ctx.lineTo(cx, cy);
      ctx.lineWidth = Math.max(0.8, lineW * 0.58);
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}

// ============================================================================
// BOARD 01 — ORGANICALLY BROKEN REAR SILHOUETTE AURA (6 RANKS: C -> SS)
// ============================================================================

export interface Board01AuraDrawParams {
  x: number;
  y: number; // torso center
  groundY: number;
  height: number;
  facing: 1 | -1;
  rank: CharacterRank;
  primaryColor: string;
  secondaryColor: string;
  coreColor: string;
  deepColor: string;
  moteType: VfxParticleType;
  poseTime: number;
  intensity: number;
  seed: number;
  windupBoost?: number;
  quality?: 'low' | 'medium' | 'high';
}

/**
 * Draws a tapered, curved cel-shaded upward pressure wisp/tongue with optional 2-band cel split.
 */
function drawTaperedAuraTongue(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  baseHalfW: number,
  fillOuter: string,
  fillInner: string | null,
  inkColor: string,
  alpha: number,
  hardTwoBand: boolean
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  ctx.beginPath();
  ctx.moveTo(x0 + nx * baseHalfW, y0 + ny * baseHalfW);
  ctx.quadraticCurveTo(cx + nx * baseHalfW * 0.52, cy + ny * baseHalfW * 0.52, x1, y1);
  ctx.quadraticCurveTo(cx - nx * baseHalfW * 0.42, cy - ny * baseHalfW * 0.42, x0 - nx * baseHalfW * 0.55, y0 - ny * baseHalfW * 0.55);
  ctx.closePath();

  ctx.globalAlpha = alpha;
  ctx.fillStyle = fillOuter;
  ctx.fill();

  if (fillInner) {
    const innerScale = hardTwoBand ? 0.58 : 0.44;
    ctx.beginPath();
    ctx.moveTo(x0 + nx * baseHalfW * innerScale, y0 + ny * baseHalfW * innerScale);
    ctx.quadraticCurveTo(
      cx + nx * baseHalfW * innerScale * 0.55,
      cy + ny * baseHalfW * innerScale * 0.55,
      x0 + (x1 - x0) * (hardTwoBand ? 0.86 : 0.78),
      y0 + (y1 - y0) * (hardTwoBand ? 0.86 : 0.78)
    );
    ctx.quadraticCurveTo(
      cx - nx * baseHalfW * innerScale * 0.25,
      cy - ny * baseHalfW * innerScale * 0.25,
      x0 - nx * baseHalfW * innerScale * 0.3,
      y0 - ny * baseHalfW * innerScale * 0.3
    );
    ctx.closePath();
    ctx.globalAlpha = Math.min(0.96, alpha * 1.08);
    ctx.fillStyle = fillInner;
    ctx.fill();
  }

  ctx.beginPath();
  ctx.moveTo(x0 + nx * baseHalfW, y0 + ny * baseHalfW);
  ctx.quadraticCurveTo(cx + nx * baseHalfW * 0.52, cy + ny * baseHalfW * 0.52, x1, y1);
  ctx.quadraticCurveTo(cx - nx * baseHalfW * 0.42, cy - ny * baseHalfW * 0.42, x0 - nx * baseHalfW * 0.55, y0 - ny * baseHalfW * 0.55);
  ctx.closePath();
  ctx.globalAlpha = alpha * 0.84;
  ctx.strokeStyle = inkColor;
  ctx.lineWidth = 1.45;
  ctx.stroke();
}

/**
 * Board 01 — Layer Back (drawn right BEFORE character hair_back & body):
 * Organically broken rear contour wisps hugging behind shoulders and hips/calves,
 * deliberately broken at elbows & knees, zero ground ellipse, zero head halo.
 */
export function drawBoard01RankAuraBack(
  ctx: CanvasRenderingContext2D,
  p: Board01AuraDrawParams
): void {
  const intensity = clamp(p.intensity, 0, 1);
  if (intensity <= 0.04) return;

  const spec = RANK_AURA_SPECS[p.rank];
  const H = Math.max(72, p.height);
  const f = p.facing;
  const backDir = -f; // Trailing aura clusters sit predominantly behind the athlete's back/shoulder/calf
  const t = p.poseTime;
  const boost = clamp(p.windupBoost ?? 1, 1, 1.45);
  const alphaBase = clamp(intensity * boost * 0.88, 0.15, 0.94);

  // Enforce Rank C pure white-grey rule and Rank B 2-tone hard band rule
  const colPrimary = spec.monochromeOnly ? '#F6F6F2' : p.primaryColor;
  const colSecondary = spec.monochromeOnly ? '#B8BCBC' : p.secondaryColor;
  const colCore = spec.monochromeOnly ? '#FFFFFF' : p.coreColor || CEL_IVORY_CORE;
  const ink = spec.monochromeOnly ? '#5A5D60' : p.deepColor || CEL_INK_DEFAULT;

  // Anatomical anchors relative to feet (groundY) hugging behind shoulder/hip/calf with elbow/knee breaks
  const shoulderX = p.x + backDir * H * 0.05;
  const shoulderY = p.groundY - H * 0.65;
  const hipX = p.x + backDir * H * 0.04;
  const hipY = p.groundY - H * 0.4;
  const calfX = p.x + backDir * H * 0.08;
  const calfY = p.groundY - H * 0.19;

  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // SS / OVERDRIVE: Two subtle offset shoulder silhouette echoes behind character
  if (spec.shoulderEchoCount > 0 && p.quality !== 'low') {
    for (let e = 0; e < spec.shoulderEchoCount; e++) {
      const off = (e + 1) * H * 0.085;
      const ex = shoulderX + backDir * off;
      const ey = shoulderY - H * 0.02 + e * H * 0.025;
      ctx.beginPath();
      ctx.moveTo(ex, ey - H * 0.06);
      ctx.quadraticCurveTo(ex + backDir * H * 0.12, ey, ex + backDir * H * 0.04, ey + H * 0.13);
      ctx.lineTo(ex - backDir * H * 0.04, ey + H * 0.06);
      ctx.closePath();
      ctx.globalAlpha = alphaBase * (e === 0 ? 0.56 : 0.34);
      ctx.fillStyle = colSecondary;
      ctx.fill();
      ctx.globalAlpha = alphaBase * 0.72;
      ctx.strokeStyle = colPrimary;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }

  // Rank-specific broken contour geometry (matching Board 01 exact silhouette hierarchy)
  if (p.rank === 'C') {
    // C / INK: Muted white-grey edge wisps ONLY at back shoulder and rear calf (no hip blob, 0 motes)
    const flutter = Math.sin(t * 5.2 + p.seed) * H * 0.015;
    drawTaperedAuraTongue(
      ctx,
      shoulderX,
      shoulderY + H * 0.02,
      shoulderX + backDir * H * 0.12,
      shoulderY - H * 0.05 + flutter,
      shoulderX + backDir * H * 0.22,
      shoulderY - H * 0.09,
      H * 0.024,
      colPrimary,
      colSecondary,
      ink,
      alphaBase * 0.85,
      false
    );
    drawTaperedAuraTongue(
      ctx,
      shoulderX + backDir * H * 0.02,
      shoulderY + H * 0.06,
      shoulderX + backDir * H * 0.1,
      shoulderY + H * 0.03 - flutter,
      shoulderX + backDir * H * 0.18,
      shoulderY - H * 0.01,
      H * 0.016,
      colPrimary,
      null,
      ink,
      alphaBase * 0.72,
      false
    );
    drawTaperedAuraTongue(
      ctx,
      calfX,
      calfY + H * 0.02,
      calfX + backDir * H * 0.1,
      calfY + H * 0.05,
      calfX + backDir * H * 0.2,
      calfY + H * 0.08 + flutter * 0.6,
      H * 0.022,
      colPrimary,
      colSecondary,
      ink,
      alphaBase * 0.82,
      false
    );
  } else if (p.rank === 'B') {
    // B / DUOTONE: Two hard-cel banded segmented tufts behind shoulder & hip
    const sway = Math.sin(t * 6.0 + p.seed) * H * 0.02;
    drawTaperedAuraTongue(
      ctx,
      shoulderX,
      shoulderY + H * 0.03,
      shoulderX + backDir * H * 0.16,
      shoulderY - H * 0.06 + sway,
      shoulderX + backDir * H * 0.27,
      shoulderY - H * 0.02,
      H * 0.044,
      colPrimary,
      colSecondary,
      ink,
      alphaBase * 0.9,
      true
    );
    drawTaperedAuraTongue(
      ctx,
      shoulderX + backDir * H * 0.02,
      shoulderY - H * 0.01,
      shoulderX + backDir * H * 0.11,
      shoulderY - H * 0.12 - sway * 0.5,
      shoulderX + backDir * H * 0.19,
      shoulderY - H * 0.16,
      H * 0.024,
      colPrimary,
      colSecondary,
      ink,
      alphaBase * 0.84,
      true
    );
    // Lower hip-to-calf broken contour (breaks cleanly at knee)
    drawTaperedAuraTongue(
      ctx,
      hipX,
      hipY + H * 0.02,
      hipX + backDir * H * 0.15,
      hipY + H * 0.09 - sway * 0.5,
      hipX + backDir * H * 0.26,
      calfY + H * 0.06,
      H * 0.042,
      colPrimary,
      colSecondary,
      ink,
      alphaBase * 0.88,
      true
    );
  } else if (p.rank === 'A') {
    // A / SPARK: Broken upward contour tufts with clean spacing between accents
    const sway = Math.sin(t * 7.2 + p.seed) * H * 0.022;
    drawTaperedAuraTongue(
      ctx,
      shoulderX,
      shoulderY + H * 0.04,
      shoulderX + backDir * H * 0.18,
      shoulderY - H * 0.05 + sway,
      shoulderX + backDir * H * 0.28,
      shoulderY - H * 0.12,
      H * 0.044,
      colPrimary,
      colSecondary,
      ink,
      alphaBase * 0.92,
      false
    );
    drawTaperedAuraTongue(
      ctx,
      shoulderX + backDir * H * 0.03,
      shoulderY - H * 0.02,
      shoulderX + backDir * H * 0.09,
      shoulderY - H * 0.14,
      shoulderX + backDir * H * 0.14,
      shoulderY - H * 0.21 - sway * 0.4,
      H * 0.025,
      colPrimary,
      colCore,
      ink,
      alphaBase * 0.88,
      false
    );
    drawTaperedAuraTongue(
      ctx,
      hipX,
      hipY + H * 0.02,
      hipX + backDir * H * 0.14,
      hipY + H * 0.08,
      hipX + backDir * H * 0.25,
      calfY + H * 0.05 + sway * 0.5,
      H * 0.038,
      colPrimary,
      colSecondary,
      ink,
      alphaBase * 0.88,
      false
    );
  } else if (p.rank === 'S') {
    // S / FLOW: 3 discrete flowing upright brush tongues closely behind shoulder & hip
    const sway = Math.sin(t * 6.8 + p.seed) * H * 0.024;
    // Upper tall flowing tongue
    drawTaperedAuraTongue(
      ctx,
      shoulderX + backDir * H * 0.02,
      shoulderY + H * 0.04,
      shoulderX + backDir * H * 0.16,
      shoulderY - H * 0.14 + sway,
      shoulderX + backDir * H * 0.14,
      shoulderY - H * 0.27,
      H * 0.046,
      colPrimary,
      colSecondary,
      ink,
      alphaBase * 0.92,
      false
    );
    // Mid-back sweeping tongue
    drawTaperedAuraTongue(
      ctx,
      shoulderX + backDir * H * 0.01,
      shoulderY + H * 0.08,
      shoulderX + backDir * H * 0.22,
      shoulderY - H * 0.02 - sway * 0.7,
      shoulderX + backDir * H * 0.32,
      shoulderY + H * 0.05,
      H * 0.04,
      colPrimary,
      colCore,
      ink,
      alphaBase * 0.88,
      false
    );
    // Lower hip/calf flowing tongue (broken cleanly at knee)
    drawTaperedAuraTongue(
      ctx,
      hipX,
      hipY + H * 0.03,
      hipX + backDir * H * 0.19,
      hipY + H * 0.11 + sway * 0.6,
      hipX + backDir * H * 0.29,
      calfY + H * 0.08,
      H * 0.046,
      colPrimary,
      colSecondary,
      ink,
      alphaBase * 0.9,
      false
    );
  } else if (p.rank === 'S+') {
    // S+ / SIGNATURE: Close sharp pressure contours + 1 restrained bright crest behind shoulder
    const sway = Math.sin(t * 7.8 + p.seed) * H * 0.022;
    drawTaperedAuraTongue(
      ctx,
      shoulderX,
      shoulderY + H * 0.05,
      shoulderX + backDir * H * 0.18,
      shoulderY - H * 0.12 + sway,
      shoulderX + backDir * H * 0.11,
      shoulderY - H * 0.3,
      H * 0.052,
      colPrimary,
      colCore,
      ink,
      alphaBase * 0.94,
      false
    );
    drawTaperedAuraTongue(
      ctx,
      shoulderX + backDir * H * 0.04,
      shoulderY + H * 0.07,
      shoulderX + backDir * H * 0.24,
      shoulderY - H * 0.01 - sway * 0.6,
      shoulderX + backDir * H * 0.34,
      shoulderY + H * 0.07,
      H * 0.038,
      colSecondary,
      colCore,
      ink,
      alphaBase * 0.9,
      false
    );
    drawTaperedAuraTongue(
      ctx,
      hipX,
      hipY + H * 0.04,
      hipX + backDir * H * 0.2,
      hipY + H * 0.12,
      hipX + backDir * H * 0.31,
      calfY + H * 0.1 + sway * 0.5,
      H * 0.048,
      colPrimary,
      colSecondary,
      ink,
      alphaBase * 0.92,
      false
    );

    // Restrained pointed crest behind shoulder (NOT a circular crown around head)
    const crestX = shoulderX + backDir * H * 0.15;
    const crestY = shoulderY - H * 0.05;
    const cr = H * 0.095;
    ctx.beginPath();
    ctx.moveTo(crestX, crestY - cr * 1.15);
    ctx.lineTo(crestX + cr * 0.26, crestY - cr * 0.24);
    ctx.lineTo(crestX + cr * 0.95, crestY);
    ctx.lineTo(crestX + cr * 0.24, crestY + cr * 0.24);
    ctx.lineTo(crestX, crestY + cr * 0.88);
    ctx.lineTo(crestX - cr * 0.26, crestY + cr * 0.24);
    ctx.lineTo(crestX - cr * 1.1, crestY);
    ctx.lineTo(crestX - cr * 0.24, crestY - cr * 0.26);
    ctx.closePath();
    ctx.globalAlpha = alphaBase * 0.96;
    ctx.fillStyle = colCore;
    ctx.fill();
    ctx.strokeStyle = colPrimary;
    ctx.lineWidth = 2.0;
    ctx.stroke();
  } else {
    // SS / OVERDRIVE: Sharply interrupted crimson/deep-wine rear contour + dramatic negative space
    const sway = Math.sin(t * 8.6 + p.seed) * H * 0.024;
    // Upper interrupted razor contour
    drawTaperedAuraTongue(
      ctx,
      shoulderX,
      shoulderY + H * 0.03,
      shoulderX + backDir * H * 0.2,
      shoulderY - H * 0.14 + sway,
      shoulderX + backDir * H * 0.12,
      shoulderY - H * 0.31,
      H * 0.056,
      colPrimary,
      colCore,
      ink,
      alphaBase * 0.96,
      false
    );
    // Sharp negative-space inner wine accent behind shoulder
    drawTaperedAuraTongue(
      ctx,
      shoulderX + backDir * H * 0.03,
      shoulderY + H * 0.05,
      shoulderX + backDir * H * 0.25,
      shoulderY - H * 0.02 - sway * 0.5,
      shoulderX + backDir * H * 0.35,
      shoulderY + H * 0.06,
      H * 0.042,
      colSecondary,
      colCore,
      ink,
      alphaBase * 0.94,
      false
    );
    // Lower hip/calf jagged overdrive contour
    drawTaperedAuraTongue(
      ctx,
      hipX,
      hipY + H * 0.02,
      hipX + backDir * H * 0.21,
      hipY + H * 0.12,
      hipX + backDir * H * 0.33,
      calfY + H * 0.1 + sway * 0.5,
      H * 0.052,
      colPrimary,
      colCore,
      ink,
      alphaBase * 0.95,
      false
    );
    // Forward-side lower counterbalance slash (stays strictly below chest/face)
    drawTaperedAuraTongue(
      ctx,
      p.x + f * H * 0.09,
      hipY + H * 0.06,
      p.x + f * H * 0.18,
      hipY - H * 0.03 - sway * 0.4,
      p.x + f * H * 0.25,
      shoulderY + H * 0.1,
      H * 0.028,
      colSecondary,
      colPrimary,
      ink,
      alphaBase * 0.86,
      false
    );
  }

  // Back-half floating motes (C:0, B:0 back + 2 front, A:2+2, S:3+3, S+:4+4, SS:4+4)
  if (spec.motes > 0 && p.quality !== 'low') {
    const frontCount = Math.ceil(spec.motes * 0.5);
    const backCount = spec.motes - frontCount;
    drawAuraMoteGroup(
      ctx,
      p,
      backCount,
      0,
      colPrimary,
      colSecondary,
      colCore,
      ink,
      alphaBase * 0.88
    );
  }

  ctx.restore();
}

/**
 * Board 01 — Layer Front (drawn AFTER character limbs):
 * ONLY renders the crisp floating motes beside the body, strictly avoiding the head/face zone.
 */
export function drawBoard01RankAuraFront(
  ctx: CanvasRenderingContext2D,
  p: Board01AuraDrawParams
): void {
  const intensity = clamp(p.intensity, 0, 1);
  if (intensity <= 0.04 || p.quality === 'low') return;

  const spec = RANK_AURA_SPECS[p.rank];
  if (spec.motes <= 0) return;

  const boost = clamp(p.windupBoost ?? 1, 1, 1.45);
  const alphaBase = clamp(intensity * boost * 0.92, 0.15, 0.96);
  const colPrimary = spec.monochromeOnly ? '#F6F6F2' : p.primaryColor;
  const colSecondary = spec.monochromeOnly ? '#B8BCBC' : p.secondaryColor;
  const colCore = spec.monochromeOnly ? '#FFFFFF' : p.coreColor || CEL_IVORY_CORE;
  const ink = spec.monochromeOnly ? '#5A5D60' : p.deepColor || CEL_INK_DEFAULT;

  const frontCount = Math.ceil(spec.motes * 0.5);

  ctx.save();
  drawAuraMoteGroup(
    ctx,
    p,
    frontCount,
    10,
    colPrimary,
    colSecondary,
    colCore,
    ink,
    alphaBase
  );
  ctx.restore();
}

function drawAuraMoteGroup(
  ctx: CanvasRenderingContext2D,
  p: Board01AuraDrawParams,
  count: number,
  slotOffset: number,
  primaryColor: string,
  secondaryColor: string,
  coreColor: string,
  ink: string,
  alphaBase: number
): void {
  if (count <= 0) return;
  const H = Math.max(72, p.height);
  const f = p.facing;
  const t = p.poseTime;
  const isFront = slotOffset >= 10;

  for (let i = 0; i < count; i++) {
    const idx = i + slotOffset;
    const phase = (t * 0.62 + hash01(p.seed, idx, 1)) % 1;
    const env = Math.sin(phase * Math.PI);
    if (env <= 0.08) continue;

    // Distribute cleanly on flanking sides of torso/legs (never covering face center!)
    const side = isFront ? ((i & 1) === 0 ? f : -f) : -f;
    const laneX = H * (0.22 + (i % 3) * 0.075 + hash01(p.seed, idx, 2) * 0.04);
    const mx = p.x + side * laneX;
    // Keep front motes below top of face; back motes can rise gently behind shoulder
    const minTopOffset = isFront ? H * 0.72 : H * 0.88;
    const baseY = p.groundY - H * (0.18 + (i / Math.max(1, count)) * 0.42);
    const my = Math.max(p.groundY - minTopOffset, baseY - phase * H * 0.24);
    const sz =
      p.rank === 'SS' || p.rank === 'S+'
        ? H * 0.088
        : p.rank === 'S'
          ? H * 0.078
          : H * 0.068;

    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate((side > 0 ? 0.22 : -0.22) + Math.sin(t * 3 + idx) * 0.14);
    // Board 01 crisp angular diamond/chip motes or character's synced particle shape
    const moteShape: VfxParticleType =
      p.rank === 'B' || p.rank === 'A' ? 'diamond' : p.moteType;
    drawCelParticle(
      ctx,
      moteShape,
      sz * (0.76 + env * 0.34),
      i % 2 === 0 ? coreColor : secondaryColor,
      i % 2 === 0 ? secondaryColor : primaryColor,
      ink,
      alphaBase * env,
      (i % 3) as 0 | 1 | 2
    );
    ctx.restore();
  }
}

// ============================================================================
// RIBBON GEOMETRY HELPER (ZERO-GC)
// ============================================================================

function computeRibbonNormals(xs: ArrayLike<number>, ys: ArrayLike<number>, n: number): void {
  const safeN = Math.min(n, MAX_RIBBON_PTS);
  for (let i = 0; i < safeN; i++) {
    ribFrac[i] = i / Math.max(1, safeN - 1);
    const iPrev = i === 0 ? 0 : i - 1;
    const iNext = i === safeN - 1 ? safeN - 1 : i + 1;
    let tx = xs[iNext] - xs[iPrev];
    let ty = ys[iNext] - ys[iPrev];
    const len = Math.hypot(tx, ty);
    if (len < 0.001) {
      tx = 1;
      ty = 0;
    } else {
      tx /= len;
      ty /= len;
    }
    ribNx[i] = -ty;
    ribNy[i] = tx;
  }
}

function traceTaperedRibbon(
  ctx: CanvasRenderingContext2D,
  xs: ArrayLike<number>,
  ys: ArrayLike<number>,
  n: number,
  headHalfW: number,
  taperPow: number = 1.15,
  startIdx: number = 0
): void {
  const s = clamp(startIdx, 0, Math.max(0, n - 2));
  const span = Math.max(1, n - 1 - s);
  ctx.beginPath();
  ctx.moveTo(xs[s], ys[s]);
  for (let i = s + 1; i < n; i++) {
    const u = (i - s) / span;
    const w = headHalfW * Math.pow(u, taperPow);
    ctx.lineTo(xs[i] + ribNx[i] * w, ys[i] + ribNy[i] * w);
  }
  for (let i = n - 1; i >= s + 1; i--) {
    const u = (i - s) / span;
    const w = headHalfW * Math.pow(u, taperPow);
    ctx.lineTo(xs[i] - ribNx[i] * w, ys[i] - ribNy[i] * w);
  }
  ctx.closePath();
}

// ============================================================================
// BOARD 02 — BASE SPEED RIBBONS (4 TIERS: LOW / MED / FAST / PEAK)
// ============================================================================

/**
 * Draws ONE clean aerodynamic hard-edged cel Speed Ribbon following actual ball history `(xs, ys)`.
 * Tail is index `0`, ball center is index `count - 1`. Strictly zero shadowBlur, zero-GC.
 */
export function drawBaseSpeedRibbon(
  ctx: CanvasRenderingContext2D,
  xs: ArrayLike<number>,
  ys: ArrayLike<number>,
  count: number,
  tier: SpeedRibbonTier,
  isCurvedPass: boolean,
  ballRadius: number = 16.4
): void {
  const n = Math.min(count, MAX_RIBBON_PTS);
  if (n < 2) return;

  const spec = SPEED_RIBBON_TIERS[tier];
  const cfg = CONFIG.vfx.speedRibbons;
  const lenRatio = cfg.tierLengthRatio[tier];
  const widthRatio = cfg.tierWidthRatio[tier];
  const startIdx = Math.max(0, Math.min(n - 2, Math.floor((n - 1) * (1 - lenRatio))));

  computeRibbonNormals(xs, ys, n);

  const shapeScale = isCurvedPass ? cfg.curvedPassWidthScale : cfg.straightSpikeWidthScale;
  const headHalfW = ballRadius * 0.72 * widthRatio * shapeScale;
  const taperPow = isCurvedPass ? 1.05 : 1.12;

  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Outer body with subtle crisp dark outline
  traceTaperedRibbon(ctx, xs, ys, n, headHalfW, taperPow, startIdx);
  ctx.globalAlpha = 0.94;
  ctx.fillStyle = spec.outerColor;
  ctx.fill();
  ctx.globalAlpha = 0.78;
  ctx.strokeStyle = spec.outlineColor;
  ctx.lineWidth = tier === 'low' ? 1.25 : 1.6;
  ctx.stroke();

  // Mid cel band (for med / fast / peak)
  if (tier !== 'low') {
    traceTaperedRibbon(ctx, xs, ys, n, headHalfW * 0.66, taperPow + 0.14, startIdx);
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = spec.midColor;
    ctx.fill();
  }

  // Crisp narrow ivory center spine
  traceTaperedRibbon(
    ctx,
    xs,
    ys,
    n,
    headHalfW * (tier === 'peak' ? 0.34 : 0.42),
    taperPow + 0.25,
    startIdx
  );
  ctx.globalAlpha = 0.96;
  ctx.fillStyle = spec.coreColor;
  ctx.fill();

  ctx.restore();
}

// ============================================================================
// BOARD 02 — 8 BESPOKE SIGNATURE TRAILS
// ============================================================================

/**
 * Draws one of the 8 bespoke Board 02 Signature Trails along actual ball history `(xs, ys)`.
 * Replaces the base speed ribbon cleanly so two ribbons never stack.
 */
export function drawSignatureBallTrail(
  ctx: CanvasRenderingContext2D,
  ownerId: SignatureTrailOwnerId,
  xs: ArrayLike<number>,
  ys: ArrayLike<number>,
  count: number,
  phaseClock: number,
  ballRadius: number = 16.4,
  widthScale: number = 1.0
): void {
  const n = Math.min(count, MAX_RIBBON_PTS);
  if (n < 2) return;

  const spec = SIGNATURE_TRAIL_SPECS[ownerId];
  computeRibbonNormals(xs, ys, n);

  const headX = xs[n - 1];
  const headY = ys[n - 1];
  const halfW = ballRadius * 0.76 * clamp(widthScale, 0.7, 1.35);

  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (ownerId) {
    case 'nishikawa': {
      // NISHIKAWA / CHAIN: Straight gold-white taut main spine + fine parallel angular lightning branches
      traceTaperedRibbon(ctx, xs, ys, n, halfW * 0.84, 1.12);
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = spec.primaryColor;
      ctx.fill();
      ctx.strokeStyle = spec.outlineColor;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      traceTaperedRibbon(ctx, xs, ys, n, halfW * 0.44, 1.25);
      ctx.fillStyle = spec.coreColor;
      ctx.fill();

      // 2 fine hugging electric branch lines flanking the main spine (never zigzagging spine itself)
      const stepFrame = Math.floor(phaseClock * 16);
      for (let side = -1; side <= 1; side += 2) {
        ctx.beginPath();
        let started = false;
        const startI = Math.max(1, Math.floor(n * 0.12));
        for (let i = startI; i < n; i++) {
          const u = ribFrac[i];
          const kink = ((i + stepFrame) & 1) === 0 ? 1.35 : 0.48;
          const off = side * halfW * (0.62 + kink * 0.65) * (0.35 + 0.65 * u);
          const px = xs[i] + ribNx[i] * off;
          const py = ys[i] + ribNy[i] * off;
          if (!started) {
            ctx.moveTo(px, py);
            started = true;
          } else {
            ctx.lineTo(px, py);
          }
        }
        ctx.globalAlpha = 0.88;
        ctx.strokeStyle = spec.outlineColor;
        ctx.lineWidth = 3.2;
        ctx.stroke();
        ctx.strokeStyle = spec.primaryColor;
        ctx.lineWidth = 2.0;
        ctx.stroke();
        ctx.strokeStyle = spec.coreColor;
        ctx.lineWidth = 1.0;
        ctx.stroke();
      }
      break;
    }

    case 'akira': {
      // AKIRA / SOLAR: 3-layer flat cel flame spear with broad flame cutouts + sparse coral fire petals
      const traceFlameLayer = (wScale: number, waveAmp: number, phaseOff: number): void => {
        ctx.beginPath();
        ctx.moveTo(xs[0], ys[0]);
        for (let i = 1; i < n; i++) {
          const u = ribFrac[i];
          const notch = Math.sin(u * Math.PI * 3.2 - phaseClock * 7.5 + phaseOff);
          const cut = notch < -0.35 ? 0.56 : 1 + Math.max(0, notch) * waveAmp;
          const w = halfW * wScale * Math.pow(u, 0.95) * cut;
          ctx.lineTo(xs[i] + ribNx[i] * w, ys[i] + ribNy[i] * w);
        }
        for (let i = n - 1; i >= 1; i--) {
          const u = ribFrac[i];
          const notch = Math.cos(u * Math.PI * 3.0 - phaseClock * 7.5 + phaseOff);
          const cut = notch < -0.35 ? 0.56 : 1 + Math.max(0, notch) * waveAmp;
          const w = halfW * wScale * Math.pow(u, 0.95) * cut;
          ctx.lineTo(xs[i] - ribNx[i] * w, ys[i] - ribNy[i] * w);
        }
        ctx.closePath();
      };

      traceFlameLayer(1.26, 0.34, 0);
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = spec.primaryColor;
      ctx.fill();
      ctx.strokeStyle = spec.outlineColor;
      ctx.lineWidth = 1.65;
      ctx.stroke();

      traceFlameLayer(0.84, 0.24, 0.7);
      ctx.fillStyle = spec.secondaryColor;
      ctx.fill();

      traceFlameLayer(0.42, 0.12, 1.3);
      ctx.fillStyle = spec.coreColor;
      ctx.fill();

      // 3 sparse coral fire petals drifting outside the spear
      for (let k = 0; k < 3; k++) {
        const idx = clamp(Math.floor(n * (0.28 + k * 0.24)), 1, n - 2);
        const side = (k & 1) === 0 ? -1 : 1;
        const px = xs[idx] + ribNx[idx] * side * halfW * 1.45;
        const py = ys[idx] + ribNy[idx] * side * halfW * 1.45;
        const ang = Math.atan2(ys[idx + 1] - ys[idx - 1], xs[idx + 1] - xs[idx - 1]);
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(ang + side * 0.28);
        drawCelParticle(ctx, 'petal', ballRadius * 0.65, spec.secondaryColor, spec.coreColor, spec.outlineColor, 0.9, (k % 3) as 0 | 1 | 2);
        ctx.restore();
      }
      break;
    }

    case 'celeste': {
      // CELESTE / ORBIT: Slender curved lavender-pale-gold ribbon with 3 crisp star nodes spaced along arc
      traceTaperedRibbon(ctx, xs, ys, n, halfW * 0.76, 0.92);
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = spec.primaryColor;
      ctx.fill();
      ctx.strokeStyle = spec.outlineColor;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      traceTaperedRibbon(ctx, xs, ys, n, halfW * 0.42, 1.05);
      ctx.fillStyle = spec.secondaryColor;
      ctx.fill();

      traceTaperedRibbon(ctx, xs, ys, n, halfW * 0.2, 1.15);
      ctx.fillStyle = CEL_IVORY_CORE;
      ctx.fill();

      // Exactly 3 spaced crisp 4-point gold star nodes along ribbon
      const nodeFracs = [0.22, 0.52, 0.78] as const;
      for (let k = 0; k < nodeFracs.length; k++) {
        const idx = clamp(Math.round((n - 1) * nodeFracs[k]), 1, n - 1);
        ctx.save();
        ctx.translate(xs[idx], ys[idx]);
        drawCelParticle(
          ctx,
          'star',
          ballRadius * (k === 1 ? 1.18 : 0.88),
          CEL_IVORY_CORE,
          spec.coreColor,
          spec.outlineColor,
          0.96,
          (k % 3) as 0 | 1 | 2
        );
        ctx.restore();
      }
      break;
    }

    case 'valkyrie': {
      // VALKYRIE / POLARIS: Rigid thin ice-blue/indigo tapered ribbon + sparse small hex edge chips
      traceTaperedRibbon(ctx, xs, ys, n, halfW * 0.72, 1.08);
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = spec.primaryColor;
      ctx.fill();
      ctx.strokeStyle = spec.outlineColor;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      traceTaperedRibbon(ctx, xs, ys, n, halfW * 0.36, 1.18);
      ctx.fillStyle = spec.coreColor;
      ctx.fill();

      // 4 sparse small empty/tinted hexagonal chips flanking the ribbon
      const chipFracs = [0.24, 0.44, 0.64, 0.78] as const;
      for (let k = 0; k < chipFracs.length; k++) {
        const idx = clamp(Math.round((n - 1) * chipFracs[k]), 1, n - 1);
        const side = (k & 1) === 0 ? -1 : 1;
        const hx = xs[idx] + ribNx[idx] * side * halfW * (1.18 + (k % 2) * 0.36);
        const hy = ys[idx] + ribNy[idx] * side * halfW * (1.18 + (k % 2) * 0.36);
        const hr = ballRadius * (k === 2 ? 0.34 : 0.28);
        ctx.beginPath();
        for (let v = 0; v < 6; v++) {
          const a = (v * Math.PI) / 3 + Math.PI / 6;
          const vx = hx + Math.cos(a) * hr;
          const vy = hy + Math.sin(a) * hr;
          if (v === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = spec.secondaryColor;
        ctx.fill();
        ctx.strokeStyle = spec.outlineColor;
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }
      break;
    }

    case 'nc_nhan': {
      // NC_NHAN / PHANTOM: Straight crimson-wine spear + 3 faint dark-red ball ghosts + slit distortion
      const ghostFracs = [0.34, 0.56, 0.76] as const;
      for (let g = 0; g < ghostFracs.length; g++) {
        const idx = clamp(Math.round((n - 1) * ghostFracs[g]), 1, n - 1);
        const gr = ballRadius * (0.78 + g * 0.08);
        ctx.beginPath();
        ctx.arc(xs[idx], ys[idx], gr, 0, TAU);
        ctx.globalAlpha = 0.24 + g * 0.1;
        ctx.fillStyle = spec.secondaryColor;
        ctx.fill();
        ctx.globalAlpha = 0.42 + g * 0.12;
        ctx.strokeStyle = spec.primaryColor;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      traceTaperedRibbon(ctx, xs, ys, n, halfW * 0.92, 1.15);
      ctx.globalAlpha = 0.94;
      ctx.fillStyle = spec.secondaryColor;
      ctx.fill();
      ctx.strokeStyle = spec.outlineColor;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      traceTaperedRibbon(ctx, xs, ys, n, halfW * 0.58, 1.2);
      ctx.fillStyle = spec.primaryColor;
      ctx.fill();

      // Razor-sharp ivory slit core
      traceTaperedRibbon(ctx, xs, ys, n, halfW * 0.24, 1.3);
      ctx.fillStyle = spec.coreColor;
      ctx.fill();

      // Tiny slitlike space-distortion dashes along flanks
      const slitIdx = clamp(Math.round((n - 1) * 0.62), 1, n - 2);
      const ang = Math.atan2(ys[slitIdx + 1] - ys[slitIdx - 1], xs[slitIdx + 1] - xs[slitIdx - 1]);
      for (let s = -1; s <= 1; s += 2) {
        const sx = xs[slitIdx] + ribNx[slitIdx] * s * halfW * 1.25;
        const sy = ys[slitIdx] + ribNy[slitIdx] * s * halfW * 1.25;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(-ballRadius * 0.9, 0);
        ctx.lineTo(0, -1.8);
        ctx.lineTo(ballRadius * 0.9, 0);
        ctx.lineTo(0, 1.8);
        ctx.closePath();
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = spec.outlineColor;
        ctx.fill();
        ctx.restore();
      }
      break;
    }

    case 'cn_nghiem': {
      // CN_NGHIEM / MIRAGE: Curved pink-violet-white ribbon + 2 offset prism-slice echoes near old tail
      traceTaperedRibbon(ctx, xs, ys, n, halfW * 0.86, 0.95);
      ctx.globalAlpha = 0.94;
      ctx.fillStyle = spec.primaryColor;
      ctx.fill();
      ctx.strokeStyle = spec.outlineColor;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      traceTaperedRibbon(ctx, xs, ys, n, halfW * 0.5, 1.05);
      ctx.fillStyle = spec.secondaryColor;
      ctx.fill();

      traceTaperedRibbon(ctx, xs, ys, n, halfW * 0.24, 1.15);
      ctx.fillStyle = spec.coreColor;
      ctx.fill();

      // 2 crisp offset prism-slice echoes near old tail
      const echoFracs = [0.16, 0.3] as const;
      for (let e = 0; e < echoFracs.length; e++) {
        const idx = clamp(Math.round((n - 1) * echoFracs[e]), 1, n - 2);
        const ang = Math.atan2(ys[idx + 1] - ys[idx - 1], xs[idx + 1] - xs[idx - 1]);
        const ex = xs[idx] + ribNx[idx] * (e === 0 ? -halfW * 0.72 : halfW * 0.78);
        const ey = ys[idx] + ribNy[idx] * (e === 0 ? -halfW * 0.72 : halfW * 0.78);
        const w = ballRadius * 0.9;
        const h = ballRadius * 0.42;
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(-w * 0.6, h * 0.5);
        ctx.lineTo(-w * 0.25, -h * 0.5);
        ctx.lineTo(w * 0.65, -h * 0.5);
        ctx.lineTo(w * 0.3, h * 0.5);
        ctx.closePath();
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = e === 0 ? spec.secondaryColor : spec.primaryColor;
        ctx.fill();
        ctx.strokeStyle = spec.outlineColor;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      }
      break;
    }

    case 'sora': {
      // SORA / ICE METEOR: Straight icy blue-violet angular spear + crystalline meteor-head wedge + ice shards
      traceTaperedRibbon(ctx, xs, ys, n, halfW * 0.96, 1.12);
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = spec.primaryColor;
      ctx.fill();
      ctx.strokeStyle = spec.outlineColor;
      ctx.lineWidth = 1.55;
      ctx.stroke();

      traceTaperedRibbon(ctx, xs, ys, n, halfW * 0.56, 1.2);
      ctx.fillStyle = spec.secondaryColor;
      ctx.fill();

      traceTaperedRibbon(ctx, xs, ys, n, halfW * 0.26, 1.3);
      ctx.fillStyle = spec.coreColor;
      ctx.fill();

      // Crystalline jagged meteor-head collar framing the ball
      const headAng = Math.atan2(headY - ys[Math.max(0, n - 3)], headX - xs[Math.max(0, n - 3)]);
      ctx.save();
      ctx.translate(headX, headY);
      ctx.rotate(headAng);
      ctx.beginPath();
      ctx.moveTo(ballRadius * 0.35, -ballRadius * 1.15);
      ctx.lineTo(-ballRadius * 1.6, -ballRadius * 0.82);
      ctx.lineTo(-ballRadius * 0.95, -ballRadius * 0.36);
      ctx.lineTo(-ballRadius * 2.1, 0);
      ctx.lineTo(-ballRadius * 0.95, ballRadius * 0.36);
      ctx.lineTo(-ballRadius * 1.6, ballRadius * 0.82);
      ctx.lineTo(ballRadius * 0.35, ballRadius * 1.15);
      ctx.lineTo(-ballRadius * 0.2, 0);
      ctx.closePath();
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = spec.secondaryColor;
      ctx.fill();
      ctx.strokeStyle = spec.outlineColor;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();

      // 3 crisp flanking ice shard fragments
      for (let k = 0; k < 3; k++) {
        const idx = clamp(Math.floor(n * (0.26 + k * 0.22)), 1, n - 2);
        const side = (k & 1) === 0 ? -1 : 1;
        const px = xs[idx] + ribNx[idx] * side * halfW * 1.35;
        const py = ys[idx] + ribNy[idx] * side * halfW * 1.35;
        const ang = Math.atan2(ys[idx + 1] - ys[idx - 1], xs[idx + 1] - xs[idx - 1]);
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(ang);
        drawCelParticle(ctx, 'ice_shard', ballRadius * 0.82, spec.primaryColor, spec.coreColor, spec.outlineColor, 0.92, (k % 3) as 0 | 1 | 2);
        ctx.restore();
      }
      break;
    }

    case 'hana':
    default: {
      // HANA / CRIMSON: Straight crimson-orange white-core impact ribbon + compact spark/petal flecks
      traceTaperedRibbon(ctx, xs, ys, n, halfW * 0.98, 1.08);
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = spec.primaryColor;
      ctx.fill();
      ctx.strokeStyle = spec.outlineColor;
      ctx.lineWidth = 1.55;
      ctx.stroke();

      traceTaperedRibbon(ctx, xs, ys, n, halfW * 0.62, 1.18);
      ctx.fillStyle = spec.secondaryColor;
      ctx.fill();

      traceTaperedRibbon(ctx, xs, ys, n, halfW * 0.3, 1.28);
      ctx.fillStyle = spec.coreColor;
      ctx.fill();

      for (let k = 0; k < 4; k++) {
        const idx = clamp(Math.floor(n * (0.24 + k * 0.18)), 1, n - 2);
        const side = (k & 1) === 0 ? -1 : 1;
        const px = xs[idx] + ribNx[idx] * side * halfW * (1.28 + (k % 2) * 0.25);
        const py = ys[idx] + ribNy[idx] * side * halfW * (1.28 + (k % 2) * 0.25);
        const ang = Math.atan2(ys[idx + 1] - ys[idx - 1], xs[idx + 1] - xs[idx - 1]);
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(ang);
        drawCelParticle(
          ctx,
          k % 2 === 0 ? 'petal' : 'spark',
          ballRadius * (k % 2 === 0 ? 0.62 : 0.56),
          k % 2 === 0 ? spec.primaryColor : spec.coreColor,
          spec.secondaryColor,
          spec.outlineColor,
          0.92,
          (k % 3) as 0 | 1 | 2
        );
        ctx.restore();
      }
      break;
    }
  }

  ctx.restore();
}

// ============================================================================
// BOARD 03 — 5 ELEMENTAL TRAIL & IMPACT FAMILIES (HARD-EDGED 2D CEL)
// ============================================================================

/**
 * Draws one of the 5 Board 03 Elemental Trails (plus Rank C monochrome & Iron support)
 * along actual ball history `(xs, ys)`. Strictly zero shadowBlur, zero-GC.
 */
export function drawBoard03ElementalTrail(
  ctx: CanvasRenderingContext2D,
  element: VfxElementType,
  xs: ArrayLike<number>,
  ys: ArrayLike<number>,
  count: number,
  rank: CharacterRank,
  primaryColor: string,
  secondaryColor: string,
  coreColor: string,
  deepColor: string,
  phaseClock: number,
  ballRadius: number = 16.4
): void {
  const n = Math.min(count, MAX_RIBBON_PTS);
  if (n < 2) return;

  const isMonoC = rank === 'C';
  const colPrimary = isMonoC ? '#E2E4E0' : primaryColor;
  const colSecondary = isMonoC ? '#B8BCBC' : secondaryColor;
  const colCore = isMonoC ? '#FFFFFF' : coreColor || CEL_IVORY_CORE;
  const ink = isMonoC ? '#4E5255' : deepColor || CEL_INK_DEFAULT;

  const rankWidthScale =
    rank === 'C' ? 0.68 : rank === 'B' ? 0.82 : rank === 'A' ? 0.94 : rank === 'S' ? 1.04 : 1.12;
  const halfW = ballRadius * 0.72 * rankWidthScale;

  computeRibbonNormals(xs, ys, n);

  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (element === 'lightning') {
    // Straight narrow ribbon spine + fine parallel angular lightning branches
    traceTaperedRibbon(ctx, xs, ys, n, halfW * 0.72, 1.15);
    ctx.globalAlpha = 0.94;
    ctx.fillStyle = colPrimary;
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.45;
    ctx.stroke();

    traceTaperedRibbon(ctx, xs, ys, n, halfW * 0.36, 1.25);
    ctx.fillStyle = colCore;
    ctx.fill();

    // 2 sparse parallel angular lightning branches hugging the straight spine
    const stepFrame = Math.floor(phaseClock * 15);
    const branchCount = rank === 'C' ? 1 : 2;
    for (let b = 0; b < branchCount; b++) {
      const side = b === 0 ? -1 : 1;
      const startI = clamp(Math.floor(n * (b === 0 ? 0.16 : 0.38)), 1, n - 2);
      const endI = clamp(Math.floor(n * (b === 0 ? 0.74 : 0.92)), startI + 1, n - 1);
      ctx.beginPath();
      for (let i = startI; i <= endI; i++) {
        const kink = ((i + b + stepFrame) & 1) === 0 ? 1.38 : 0.52;
        const off = side * halfW * (0.72 + kink * 0.58) * (0.4 + 0.6 * ribFrac[i]);
        const px = xs[i] + ribNx[i] * off;
        const py = ys[i] + ribNy[i] * off;
        if (i === startI) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3.0;
      ctx.stroke();
      ctx.strokeStyle = colPrimary;
      ctx.lineWidth = 1.85;
      ctx.stroke();
      ctx.strokeStyle = colCore;
      ctx.lineWidth = 0.95;
      ctx.stroke();
    }
  } else if (element === 'fire') {
    // Taut 3-tier cel flame stream (red/primary outer, orange/secondary mid, yellow/ivory inner)
    const traceFlame = (wScale: number, wave: number): void => {
      ctx.beginPath();
      ctx.moveTo(xs[0], ys[0]);
      for (let i = 1; i < n; i++) {
        const u = ribFrac[i];
        const flicker = Math.sin(u * Math.PI * 3.4 - phaseClock * 6.5) * wave;
        const w = halfW * wScale * Math.pow(u, 0.96) * (1 + Math.max(-0.22, flicker));
        ctx.lineTo(xs[i] + ribNx[i] * w, ys[i] + ribNy[i] * w);
      }
      for (let i = n - 1; i >= 1; i--) {
        const u = ribFrac[i];
        const flicker = Math.cos(u * Math.PI * 3.1 - phaseClock * 6.5) * wave;
        const w = halfW * wScale * Math.pow(u, 0.96) * (1 + Math.max(-0.22, flicker));
        ctx.lineTo(xs[i] - ribNx[i] * w, ys[i] - ribNy[i] * w);
      }
      ctx.closePath();
    };
    traceFlame(1.32, 0.42);
    ctx.globalAlpha = 0.94;
    ctx.fillStyle = colPrimary;
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.55;
    ctx.stroke();

    traceFlame(0.84, 0.28);
    ctx.fillStyle = colSecondary;
    ctx.fill();

    traceFlame(0.4, 0.14);
    ctx.fillStyle = colCore;
    ctx.fill();

    // 2 compact detached flame licks flanking the mid-tail
    for (let k = 0; k < 2; k++) {
      const idx = clamp(Math.floor(n * (0.34 + k * 0.28)), 1, n - 2);
      const side = k === 0 ? -1 : 1;
      const fx = xs[idx] + ribNx[idx] * side * halfW * 1.48;
      const fy = ys[idx] + ribNy[idx] * side * halfW * 1.48;
      const ang = Math.atan2(ys[idx + 1] - ys[idx - 1], xs[idx + 1] - xs[idx - 1]);
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(ang + side * 0.22);
      ctx.beginPath();
      ctx.moveTo(halfW * 0.72, 0);
      ctx.quadraticCurveTo(0, -halfW * 0.36, -halfW * 0.85, 0);
      ctx.quadraticCurveTo(0, halfW * 0.26, halfW * 0.72, 0);
      ctx.closePath();
      ctx.fillStyle = k === 0 ? colPrimary : colSecondary;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }
  } else if (element === 'wind') {
    // Open aerodynamic mint-teal & white ribbon + 2 slim detached trailing air wisps
    traceTaperedRibbon(ctx, xs, ys, n, halfW * 0.86, 0.98);
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = colSecondary;
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.35;
    ctx.stroke();

    traceTaperedRibbon(ctx, xs, ys, n, halfW * 0.44, 1.12);
    ctx.fillStyle = colCore;
    ctx.fill();

    // 2 slim detached trailing air wisps flanking the ribbon (no cyclone loops!)
    for (let w = 0; w < 2; w++) {
      const side = w === 0 ? -1 : 1;
      const sIdx = clamp(Math.floor(n * (w === 0 ? 0.2 : 0.44)), 1, n - 3);
      const eIdx = clamp(Math.floor(n * (w === 0 ? 0.62 : 0.84)), sIdx + 1, n - 1);
      ctx.beginPath();
      for (let i = sIdx; i <= eIdx; i++) {
        const off = side * halfW * (1.12 + (i - sIdx) / Math.max(1, eIdx - sIdx) * 0.28);
        const px = xs[i] + ribNx[i] * off;
        const py = ys[i] + ribNy[i] * off;
        if (i === sIdx) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.globalAlpha = 0.82;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.8;
      ctx.stroke();
      ctx.strokeStyle = colPrimary;
      ctx.lineWidth = 1.65;
      ctx.stroke();
    }
  } else if (element === 'ice') {
    // Angular icy spear-shaped ribbon + pointed crystalline slivers
    traceTaperedRibbon(ctx, xs, ys, n, halfW * 0.88, 1.08);
    ctx.globalAlpha = 0.94;
    ctx.fillStyle = colPrimary;
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    traceTaperedRibbon(ctx, xs, ys, n, halfW * 0.48, 1.18);
    ctx.fillStyle = colSecondary;
    ctx.fill();

    traceTaperedRibbon(ctx, xs, ys, n, halfW * 0.22, 1.28);
    ctx.fillStyle = colCore;
    ctx.fill();

    const shardCount = rank === 'C' ? 0 : 3;
    for (let k = 0; k < shardCount; k++) {
      const idx = clamp(Math.floor(n * (0.28 + k * 0.22)), 1, n - 2);
      const side = (k & 1) === 0 ? -1 : 1;
      const px = xs[idx] + ribNx[idx] * side * halfW * 1.32;
      const py = ys[idx] + ribNy[idx] * side * halfW * 1.32;
      const ang = Math.atan2(ys[idx + 1] - ys[idx - 1], xs[idx + 1] - xs[idx - 1]);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(ang);
      drawCelParticle(ctx, 'ice_shard', ballRadius * 0.72, colPrimary, colCore, ink, 0.92, (k % 3) as 0 | 1 | 2);
      ctx.restore();
    }
  } else if (element === 'iron') {
    // Toma / Iron support: rigid straight stepped grey/white block trajectory
    traceTaperedRibbon(ctx, xs, ys, n, halfW * 0.8, 0.85);
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = colPrimary;
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    traceTaperedRibbon(ctx, xs, ys, n, halfW * 0.34, 0.95);
    ctx.fillStyle = colCore;
    ctx.fill();
  } else {
    // 'star' (STAR / PRISM): Lavender/character-colored ribbon + sparse 4-point star accents
    traceTaperedRibbon(ctx, xs, ys, n, halfW * 0.8, 1.06);
    ctx.globalAlpha = 0.93;
    ctx.fillStyle = colPrimary;
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.45;
    ctx.stroke();

    traceTaperedRibbon(ctx, xs, ys, n, halfW * 0.42, 1.18);
    ctx.fillStyle = colSecondary;
    ctx.fill();

    traceTaperedRibbon(ctx, xs, ys, n, halfW * 0.2, 1.28);
    ctx.fillStyle = colCore;
    ctx.fill();

    const starCount = rank === 'C' ? 0 : rank === 'B' ? 2 : 3;
    for (let k = 0; k < starCount; k++) {
      const idx = clamp(Math.floor(n * (0.26 + k * 0.25)), 1, n - 1);
      const side = (k & 1) === 0 ? -1 : 1;
      const sx = xs[idx] + ribNx[idx] * side * halfW * 1.15;
      const sy = ys[idx] + ribNy[idx] * side * halfW * 1.15;
      ctx.save();
      ctx.translate(sx, sy);
      drawCelParticle(ctx, 'star', ballRadius * 0.78, colCore, colSecondary, ink, 0.95, (k % 3) as 0 | 1 | 2);
      ctx.restore();
    }
  }

  ctx.restore();
}

/**
 * Board 03 Row 1 — Compact contact impact marks for each of the 5 elemental families (plus iron).
 */
export function drawBoard03ElementalImpact(
  ctx: CanvasRenderingContext2D,
  element: VfxElementType,
  x: number,
  y: number,
  radius: number,
  primaryColor: string,
  secondaryColor: string,
  coreColor: string,
  deepColor: string,
  alpha: number,
  seed: number = 1
): void {
  const safeAlpha = clamp(alpha, 0, 1);
  if (safeAlpha <= 0.015 || radius <= 4) return;
  const ink = deepColor || CEL_INK_DEFAULT;

  ctx.save();
  ctx.translate(x, y);
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (element === 'lightning') {
    // Compact branching electric crack
    const rays = 6;
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * TAU + (hash01(seed, i) - 0.5) * 0.4;
      const len = radius * (0.68 + hash01(seed, i, 2) * 0.34);
      const midA = a + ((i & 1) === 0 ? 0.24 : -0.24);
      const mx = Math.cos(midA) * len * 0.52;
      const my = Math.sin(midA) * len * 0.34;
      const ex = Math.cos(a) * len;
      const ey = Math.sin(a) * len * 0.58;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(mx, my);
      ctx.lineTo(ex, ey);
      ctx.globalAlpha = safeAlpha * 0.85;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 4.2;
      ctx.stroke();
      ctx.globalAlpha = safeAlpha * 0.95;
      ctx.strokeStyle = primaryColor;
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.strokeStyle = coreColor;
      ctx.lineWidth = 1.25;
      ctx.stroke();
    }
  } else if (element === 'fire') {
    // Asymmetric 3-layer flame-petal burst
    const tongues = 5;
    for (let layer = 0; layer < 3; layer++) {
      const lScale = layer === 0 ? 1.0 : layer === 1 ? 0.72 : 0.42;
      ctx.beginPath();
      ctx.moveTo(-radius * 0.7 * lScale, radius * 0.16);
      for (let i = 0; i < tongues; i++) {
        const u = i / (tongues - 1);
        const a = -Math.PI * (0.94 - u * 0.88);
        const rTip = radius * lScale * (i === 2 ? 1.05 : i === 1 || i === 3 ? 0.84 : 0.64);
        const tx = Math.cos(a) * rTip;
        const ty = Math.sin(a) * rTip * 0.86;
        const vx = Math.cos(a + 0.26) * rTip * 0.36;
        const vy = Math.sin(a + 0.26) * rTip * 0.3;
        ctx.lineTo(tx, ty);
        if (i < tongues - 1) ctx.lineTo(vx, vy);
      }
      ctx.lineTo(radius * 0.7 * lScale, radius * 0.16);
      ctx.closePath();
      ctx.globalAlpha = safeAlpha * 0.95;
      ctx.fillStyle = layer === 0 ? primaryColor : layer === 1 ? secondaryColor : coreColor;
      ctx.fill();
      if (layer === 0) {
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.7;
        ctx.stroke();
      }
    }
  } else if (element === 'wind') {
    // Low lateral air-pressure brush burst (NO circular cyclone!)
    ctx.beginPath();
    ctx.moveTo(-radius * 0.95, radius * 0.12);
    ctx.quadraticCurveTo(-radius * 0.35, -radius * 0.56, 0, -radius * 0.3);
    ctx.quadraticCurveTo(radius * 0.18, -radius * 0.62, radius * 0.98, radius * 0.12);
    ctx.quadraticCurveTo(radius * 0.22, -radius * 0.04, -radius * 0.95, radius * 0.12);
    ctx.closePath();
    ctx.globalAlpha = safeAlpha * 0.92;
    ctx.fillStyle = secondaryColor;
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-radius * 0.66, radius * 0.08);
    ctx.quadraticCurveTo(0, -radius * 0.34, radius * 0.68, radius * 0.08);
    ctx.quadraticCurveTo(0, -radius * 0.02, -radius * 0.66, radius * 0.08);
    ctx.closePath();
    ctx.fillStyle = coreColor;
    ctx.fill();
  } else if (element === 'ice') {
    // Fractured crystalline crown with crisp negative space
    const spikes = 5;
    for (let i = 0; i < spikes; i++) {
      const a = -Math.PI * (0.92 - (i / (spikes - 1)) * 0.84);
      const len = radius * (i === 2 ? 1.05 : i === 1 || i === 3 ? 0.84 : 0.62);
      const baseHalf = radius * 0.15;
      const nx = -Math.sin(a);
      const ny = Math.cos(a);
      ctx.beginPath();
      ctx.moveTo(nx * baseHalf, ny * baseHalf);
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
      ctx.lineTo(-nx * baseHalf, -ny * baseHalf);
      ctx.closePath();
      ctx.globalAlpha = safeAlpha * 0.94;
      ctx.fillStyle = (i & 1) === 0 ? secondaryColor : primaryColor;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  } else if (element === 'iron') {
    // Broken empty defensive contact plate (Toma)
    const r = radius * 0.65;
    ctx.globalAlpha = safeAlpha * 0.92;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.6;
    for (let i = 0; i < 4; i++) {
      const a0 = i * (Math.PI * 0.5) + 0.25;
      const a1 = a0 + Math.PI * 0.32;
      ctx.beginPath();
      ctx.arc(0, 0, r, a0, a1);
      ctx.stroke();
    }
    ctx.strokeStyle = coreColor;
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 4; i++) {
      const a0 = i * (Math.PI * 0.5) + 0.25;
      const a1 = a0 + Math.PI * 0.32;
      ctx.beginPath();
      ctx.arc(0, 0, r, a0, a1);
      ctx.stroke();
    }
  } else {
    // 'star': Radial glass-shard fracture with restrained rose/mint/lavender facets
    const shards = 6;
    const facetPalette = [
      secondaryColor,
      '#C8F2E6',
      '#F5CEE0',
      coreColor,
      primaryColor,
      '#D6CCF5',
    ];
    for (let i = 0; i < shards; i++) {
      const a = -Math.PI * (0.94 - (i / (shards - 1)) * 0.88);
      const len = radius * (i === 2 || i === 3 ? 0.98 : 0.72);
      const w = radius * 0.17;
      const nx = -Math.sin(a);
      const ny = Math.cos(a);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * radius * 0.14, Math.sin(a) * radius * 0.14);
      ctx.lineTo(Math.cos(a) * len + nx * w, Math.sin(a) * len + ny * w);
      ctx.lineTo(Math.cos(a) * len * 0.84 - nx * w * 0.65, Math.sin(a) * len * 0.84 - ny * w * 0.65);
      ctx.closePath();
      ctx.globalAlpha = safeAlpha * 0.92;
      ctx.fillStyle = facetPalette[i % facetPalette.length];
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.45;
      ctx.stroke();
    }
  }

  ctx.restore();
}

export function getElementDefaultPalette(element: VfxCoreElement): {
  primary: string;
  secondary: string;
  core: string;
  deep: string;
} {
  const spec = ELEMENT_FAMILY_SPECS[element];
  return {
    primary: spec.palette[0],
    secondary: spec.palette[1],
    core: spec.palette[2],
    deep: spec.deepColor,
  };
}
