// Boards 04-06 Bespoke 27-Character VFX Recipes:
// - All 27 unique hand-animated cel impact silhouettes mapped 1:1 from `character-vfx-spec.json` (`impactId`).
// - Tailored character ball trails (routing the 8 signature owners to `drawSignatureBallTrail` and
//   rendering bespoke cel motif trails for the remaining 19 characters).
// Strictly 100% procedural Canvas 2D, zero ctx.shadowBlur, zero-GC hot buffers.

import { CONFIG } from '../config.ts';
import {
  CEL_INK_DEFAULT,
  CEL_IVORY_CORE,
  drawBoard03ElementalTrail,
  drawCelParticle,
  drawSignatureBallTrail,
} from './characterVfxCore.ts';
import {
  getCharacterVfxSpec,
  isSignatureTrailOwner,
  type CharacterVfxSpecEntry,
} from './characterVfxSpec.ts';

const TAU = Math.PI * 2;
const MAX_PTS = 48;
const scNx = new Float32Array(MAX_PTS);
const scNy = new Float32Array(MAX_PTS);
const scFrac = new Float32Array(MAX_PTS);

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function computeNormals(xs: ArrayLike<number>, ys: ArrayLike<number>, n: number): void {
  const denom = Math.max(1, n - 1);
  for (let i = 0; i < n; i++) {
    scFrac[i] = i / denom;
    const p = i === 0 ? 0 : i - 1;
    const q = i === n - 1 ? n - 1 : i + 1;
    let dx = xs[q] - xs[p];
    let dy = ys[q] - ys[p];
    const len = Math.hypot(dx, dy);
    if (len < 0.0001) {
      dx = 1;
      dy = 0;
    } else {
      dx /= len;
      dy /= len;
    }
    scNx[i] = -dy;
    scNy[i] = dx;
  }
}

function traceRibbon(
  ctx: CanvasRenderingContext2D,
  xs: ArrayLike<number>,
  ys: ArrayLike<number>,
  n: number,
  headHalfW: number,
  taperPow: number = 1.05
): void {
  ctx.beginPath();
  ctx.moveTo(xs[0], ys[0]);
  for (let i = 1; i < n; i++) {
    const hw = headHalfW * Math.pow(scFrac[i], taperPow);
    ctx.lineTo(xs[i] + scNx[i] * hw, ys[i] + scNy[i] * hw);
  }
  for (let i = n - 1; i >= 1; i--) {
    const hw = headHalfW * Math.pow(scFrac[i], taperPow);
    ctx.lineTo(xs[i] - scNx[i] * hw, ys[i] - scNy[i] * hw);
  }
  ctx.closePath();
}

function drawFourPointStarShape(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  waist: number
): void {
  ctx.beginPath();
  ctx.moveTo(0, -ry);
  ctx.lineTo(rx * waist, -ry * waist);
  ctx.lineTo(rx, 0);
  ctx.lineTo(rx * waist, ry * waist);
  ctx.lineTo(0, ry);
  ctx.lineTo(-rx * waist, ry * waist);
  ctx.lineTo(-rx, 0);
  ctx.lineTo(-rx * waist, -ry * waist);
  ctx.closePath();
}

// ============================================================================
// BOARDS 04-06 — ALL 27 BESPOKE CHARACTER IMPACT SILHOUETTES
// ============================================================================

export type BespokeImpactId =
  | 'low_air_brush'
  | 'pressure_pinch'
  | 'broken_empty_plate'
  | 'lateral_air_slash'
  | 'twin_pressure_ticks'
  | 'deflection_fan'
  | 'four_point_star'
  | 'flame_petal'
  | 'rhythm_air_comb'
  | 'paired_pressure_wedges'
  | 'needle_cross_cut'
  | 'crystal_crown'
  | 'rising_flame_fan'
  | 'lateral_flame_burst'
  | 'ice_meteor_crown'
  | 'crystal_pinch'
  | 'electric_cross'
  | 'stellar_fracture'
  | 'sunlit_cross'
  | 'electric_branch_crack'
  | 'flame_cone'
  | 'supernova_flame_star'
  | 'stellar_six_point'
  | 'polaris_empty_hex'
  | 'forked_electric_snap'
  | 'ruby_star_slit'
  | 'electric_prism_cross';

export const ALL_27_IMPACT_IDS: readonly BespokeImpactId[] = [
  'low_air_brush',
  'pressure_pinch',
  'broken_empty_plate',
  'lateral_air_slash',
  'twin_pressure_ticks',
  'deflection_fan',
  'four_point_star',
  'flame_petal',
  'rhythm_air_comb',
  'paired_pressure_wedges',
  'needle_cross_cut',
  'crystal_crown',
  'rising_flame_fan',
  'lateral_flame_burst',
  'ice_meteor_crown',
  'crystal_pinch',
  'electric_cross',
  'stellar_fracture',
  'sunlit_cross',
  'electric_branch_crack',
  'flame_cone',
  'supernova_flame_star',
  'stellar_six_point',
  'polaris_empty_hex',
  'forked_electric_snap',
  'ruby_star_slit',
  'electric_prism_cross',
];

/**
 * Draws the exact unique hand-animated cel impact silhouette for any of the 27 characters
 * (Boards 04-06). Automatically enforces Rank C monochrome and Rank B 2-tone rules.
 * Strictly zero ctx.shadowBlur.
 */
export function drawBespokeCharacterImpact(
  ctx: CanvasRenderingContext2D,
  impactId: string,
  x: number,
  y: number,
  radius: number,
  spec: CharacterVfxSpecEntry,
  alpha: number,
  angleRad: number = 0,
  _seed: number = 1
): void {
  const safeAlpha = clamp(alpha, 0, 1);
  if (safeAlpha <= 0.015 || radius <= 3) return;

  const isMonoC = spec.rank === 'C';
  const c1 = isMonoC ? '#F2F4F0' : spec.palette[0];
  const c2 = isMonoC ? '#C2C6C6' : spec.palette[1];
  const c3 = isMonoC ? '#FFFFFF' : spec.palette[2] || CEL_IVORY_CORE;
  const ink = isMonoC ? '#4E5255' : spec.deepColor || CEL_INK_DEFAULT;
  const r = radius;
  const lw = clamp(r * 0.055, 1.35, 2.5);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angleRad);
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.globalAlpha = safeAlpha;

  switch (impactId as BespokeImpactId) {
    // 01. MEI (C / WIND) — Sweeping low monochrome air curl + soft side curl
    case 'low_air_brush': {
      ctx.beginPath();
      ctx.moveTo(-r * 1.15, r * 0.14);
      ctx.quadraticCurveTo(-r * 0.4, r * 0.28, r * 0.55, r * 0.12);
      ctx.quadraticCurveTo(r * 1.12, -r * 0.04, r * 0.72, -r * 0.34);
      ctx.quadraticCurveTo(r * 0.5, -r * 0.45, r * 0.35, -r * 0.22);
      ctx.quadraticCurveTo(r * 0.62, -r * 0.12, r * 0.38, 0.0);
      ctx.quadraticCurveTo(-r * 0.28, r * 0.1, -r * 0.82, -r * 0.04);
      ctx.quadraticCurveTo(-r * 1.05, -r * 0.26, -r * 1.18, -r * 0.06);
      ctx.closePath();
      ctx.fillStyle = c1;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = lw;
      ctx.stroke();

      // Secondary lower shadow curl
      ctx.beginPath();
      ctx.moveTo(-r * 0.95, r * 0.28);
      ctx.quadraticCurveTo(0, r * 0.42, r * 1.02, r * 0.24);
      ctx.quadraticCurveTo(r * 1.16, r * 0.14, r * 0.9, r * 0.12);
      ctx.quadraticCurveTo(0, r * 0.26, -r * 0.95, r * 0.28);
      ctx.closePath();
      ctx.fillStyle = c2;
      ctx.fill();
      break;
    }

    // 02. HARU (C / WIND) — Opposing crisp chevron pressure pinch (> <)
    case 'pressure_pinch': {
      for (const dir of [-1, 1] as const) {
        ctx.beginPath();
        ctx.moveTo(dir * r * 0.92, -r * 0.44);
        ctx.lineTo(dir * r * 0.16, 0);
        ctx.lineTo(dir * r * 0.92, r * 0.44);
        ctx.lineTo(dir * r * 0.72, r * 0.46);
        ctx.lineTo(dir * r * 0.34, 0);
        ctx.lineTo(dir * r * 0.72, -r * 0.46);
        ctx.closePath();
        ctx.fillStyle = c3;
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = lw;
        ctx.stroke();
      }
      break;
    }

    // 03. TOMA (C / IRON) — Broken hollow chamfered iron bracket plate
    case 'broken_empty_plate': {
      const bw = r * 0.88;
      const bh = r * 0.62;
      const ch = r * 0.24;
      const t = Math.max(3.2, r * 0.15);
      const corners: ReadonlyArray<[number, number]> = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ];
      for (let i = 0; i < corners.length; i++) {
        const [sx, sy] = corners[i];
        ctx.beginPath();
        ctx.moveTo(sx * (bw * 0.22), sy * bh);
        ctx.lineTo(sx * (bw - ch), sy * bh);
        ctx.lineTo(sx * bw, sy * (bh - ch));
        ctx.lineTo(sx * bw, sy * (bh * 0.24));
        ctx.lineTo(sx * (bw - t), sy * (bh * 0.24));
        ctx.lineTo(sx * (bw - t), sy * (bh - ch - t * 0.35));
        ctx.lineTo(sx * (bw - ch - t * 0.35), sy * (bh - t));
        ctx.lineTo(sx * (bw * 0.22), sy * (bh - t));
        ctx.closePath();
        ctx.fillStyle = i % 2 === 0 ? c1 : c2;
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = lw;
        ctx.stroke();
      }
      break;
    }

    // 04. KAIRI (B / WIND) — Jagged horizontal emerald/mint double cross-slash
    case 'lateral_air_slash': {
      ctx.beginPath();
      ctx.moveTo(-r * 1.24, r * 0.14);
      ctx.lineTo(-r * 0.22, -r * 0.14);
      ctx.lineTo(-r * 0.46, -r * 0.38);
      ctx.lineTo(r * 0.25, -r * 0.12);
      ctx.lineTo(r * 1.24, -r * 0.34);
      ctx.lineTo(r * 0.34, r * 0.06);
      ctx.lineTo(r * 0.82, r * 0.32);
      ctx.lineTo(0, r * 0.18);
      ctx.lineTo(-r * 0.78, r * 0.42);
      ctx.lineTo(-r * 0.18, r * 0.08);
      ctx.closePath();
      ctx.fillStyle = c1;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = lw;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-r * 0.94, r * 0.09);
      ctx.lineTo(r * 0.96, -r * 0.22);
      ctx.lineTo(r * 0.12, r * 0.06);
      ctx.lineTo(-r * 0.42, r * 0.24);
      ctx.closePath();
      ctx.fillStyle = c2;
      ctx.fill();
      break;
    }

    // 05. SENA (B / WIND) — Twin slanted parallel cyan/cream pressure wedge ticks
    case 'twin_pressure_ticks': {
      const ticks: ReadonlyArray<[number, number, number, number]> = [
        [-r * 0.28, -r * 0.56, -r * 0.04, r * 0.42],
        [r * 0.24, -r * 0.42, r * 0.48, r * 0.32],
      ];
      for (let i = 0; i < ticks.length; i++) {
        const [x0, y0, x1, y1] = ticks[i];
        const w = i === 0 ? r * 0.16 : r * 0.12;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x0 + w, y0 + w * 0.3);
        ctx.lineTo(x1, y1);
        ctx.lineTo(x1 - w * 1.1, y1 - w * 0.15);
        ctx.closePath();
        ctx.fillStyle = i === 0 ? c1 : c2;
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = lw;
        ctx.stroke();
      }
      break;
    }

    // 06. REIKA (B / WIND) — Asymmetric 4-ray deflection fan
    case 'deflection_fan': {
      const rays: ReadonlyArray<[number, number, number]> = [
        [-0.42, 1.04, 0.11],
        [-0.14, 1.12, 0.12],
        [0.14, 0.98, 0.1],
        [0.42, 0.82, 0.09],
      ];
      for (let i = 0; i < rays.length; i++) {
        const [a, lenF, halfAng] = rays[i];
        const len = r * lenF;
        ctx.beginPath();
        ctx.moveTo(-r * 0.45, 0);
        ctx.lineTo(-r * 0.45 + Math.cos(a - halfAng) * len, Math.sin(a - halfAng) * len);
        ctx.lineTo(-r * 0.45 + Math.cos(a + halfAng) * len, Math.sin(a + halfAng) * len);
        ctx.closePath();
        ctx.fillStyle = i % 2 === 0 ? c2 : c1;
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = lw;
        ctx.stroke();
      }
      break;
    }

    // 07. TSUBAKI (B / STAR) — Crisp 4-point periwinkle star + 2 tiny corner sparkle dots
    case 'four_point_star': {
      drawFourPointStarShape(ctx, r * 0.94, r * 0.94, 0.24);
      ctx.fillStyle = c1;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = lw;
      ctx.stroke();

      drawFourPointStarShape(ctx, r * 0.62, r * 0.62, 0.22);
      ctx.fillStyle = c2;
      ctx.fill();

      const dots: ReadonlyArray<[number, number, number]> = [
        [r * 0.52, -r * 0.48, r * 0.1],
        [r * 0.78, -r * 0.28, r * 0.065],
      ];
      for (const [dx, dy, dr] of dots) {
        ctx.beginPath();
        ctx.arc(dx, dy, dr, 0, TAU);
        ctx.fillStyle = c2;
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = lw * 0.8;
        ctx.stroke();
      }
      break;
    }

    // 08. HANA (A / FIRE) — Directional sweeping 3-tier flame-petal flare
    case 'flame_petal': {
      ctx.beginPath();
      ctx.moveTo(-r * 0.85, r * 0.45);
      ctx.quadraticCurveTo(-r * 0.38, -r * 0.42, r * 0.42, -r * 0.62);
      ctx.quadraticCurveTo(r * 0.14, -r * 0.12, r * 0.96, -r * 0.18);
      ctx.quadraticCurveTo(r * 0.42, r * 0.16, r * 0.72, r * 0.44);
      ctx.quadraticCurveTo(-r * 0.05, r * 0.32, -r * 0.85, r * 0.45);
      ctx.closePath();
      ctx.fillStyle = c1;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = lw;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-r * 0.62, r * 0.34);
      ctx.quadraticCurveTo(-r * 0.18, -r * 0.22, r * 0.56, -r * 0.16);
      ctx.quadraticCurveTo(r * 0.18, r * 0.14, -r * 0.62, r * 0.34);
      ctx.closePath();
      ctx.fillStyle = c2;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(-r * 0.42, r * 0.24);
      ctx.quadraticCurveTo(-r * 0.1, -r * 0.06, r * 0.28, -r * 0.04);
      ctx.quadraticCurveTo(0, r * 0.12, -r * 0.42, r * 0.24);
      ctx.closePath();
      ctx.fillStyle = c3;
      ctx.fill();
      break;
    }

    // 09. MIO (A / WIND) — 3 curved cyan/cream rhythm air-comb crescents
    case 'rhythm_air_comb': {
      for (let i = 0; i < 3; i++) {
        const ox = (i - 1) * r * 0.44;
        const oy = (i === 1 ? -0.1 : 0.06) * r;
        const sc = i === 1 ? 1.0 : 0.84;
        ctx.beginPath();
        ctx.moveTo(ox - r * 0.26 * sc, oy + r * 0.52 * sc);
        ctx.quadraticCurveTo(ox - r * 0.16 * sc, oy - r * 0.28 * sc, ox + r * 0.32 * sc, oy - r * 0.48 * sc);
        ctx.quadraticCurveTo(ox + r * 0.02 * sc, oy - r * 0.05 * sc, ox - r * 0.04 * sc, oy + r * 0.46 * sc);
        ctx.closePath();
        ctx.fillStyle = i === 1 ? c2 : c1;
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = lw;
        ctx.stroke();

        // Cream crescent inner tip
        ctx.beginPath();
        ctx.moveTo(ox - r * 0.16 * sc, oy + r * 0.3 * sc);
        ctx.quadraticCurveTo(ox - r * 0.08 * sc, oy - r * 0.12 * sc, ox + r * 0.2 * sc, oy - r * 0.34 * sc);
        ctx.quadraticCurveTo(ox, oy, ox - r * 0.06 * sc, oy + r * 0.3 * sc);
        ctx.closePath();
        ctx.fillStyle = c3;
        ctx.fill();
      }
      break;
    }

    // 10. RIN (A / WIND) — Twin swept violet pressure wedges
    case 'paired_pressure_wedges': {
      // Upper sweeping wedge
      ctx.beginPath();
      ctx.moveTo(-r * 1.05, r * 0.12);
      ctx.lineTo(r * 0.76, -r * 0.56);
      ctx.lineTo(r * 0.44, -r * 0.16);
      ctx.lineTo(r * 1.05, -r * 0.24);
      ctx.lineTo(-r * 0.45, r * 0.18);
      ctx.closePath();
      ctx.fillStyle = c2;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = lw;
      ctx.stroke();

      // Lower crisp wedge
      ctx.beginPath();
      ctx.moveTo(-r * 0.85, r * 0.28);
      ctx.lineTo(r * 0.65, r * 0.04);
      ctx.lineTo(r * 0.42, r * 0.28);
      ctx.lineTo(r * 0.94, r * 0.46);
      ctx.closePath();
      ctx.fillStyle = c1;
      ctx.fill();
      ctx.stroke();
      break;
    }

    // 11. SHIORI (A / WIND) — Razor-thin intersecting sky-blue/white X-cut needles
    case 'needle_cross_cut': {
      for (const ang of [-0.46, 0.46]) {
        ctx.save();
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(-r * 1.18, 0);
        ctx.lineTo(0, -r * 0.13);
        ctx.lineTo(r * 1.18, 0);
        ctx.lineTo(0, r * 0.13);
        ctx.closePath();
        ctx.fillStyle = c2;
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = lw;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(-r * 0.88, 0);
        ctx.lineTo(0, -r * 0.055);
        ctx.lineTo(r * 0.88, 0);
        ctx.lineTo(0, r * 0.055);
        ctx.closePath();
        ctx.fillStyle = c3;
        ctx.fill();
        ctx.restore();
      }
      break;
    }

    // 12. FUYUMI (A / ICE) — 5-spire faceted crystal crown
    case 'crystal_crown': {
      const spires: ReadonlyArray<[number, number, number]> = [
        [-0.95, 0.72, 0.2],
        [-0.45, 0.94, 0.24],
        [0, 1.12, 0.28],
        [0.45, 0.92, 0.24],
        [0.95, 0.72, 0.2],
      ];
      for (let i = 0; i < spires.length; i++) {
        const [ang, lenF, widF] = spires[i];
        const tipX = Math.sin(ang) * r * lenF;
        const tipY = r * 0.48 - Math.cos(ang) * r * lenF;
        const baseX = Math.sin(ang) * r * 0.14;
        const baseY = r * 0.48;
        const nx = Math.cos(ang) * r * widF * 0.5;
        const ny = Math.sin(ang) * r * widF * 0.5;

        // Left bright facet
        ctx.beginPath();
        ctx.moveTo(baseX, baseY);
        ctx.lineTo(baseX - nx, baseY - ny - r * 0.24);
        ctx.lineTo(tipX, tipY);
        ctx.closePath();
        ctx.fillStyle = c2;
        ctx.fill();

        // Right primary facet
        ctx.beginPath();
        ctx.moveTo(baseX, baseY);
        ctx.lineTo(tipX, tipY);
        ctx.lineTo(baseX + nx, baseY + ny - r * 0.24);
        ctx.closePath();
        ctx.fillStyle = c1;
        ctx.fill();

        // Crisp crystal perimeter
        ctx.beginPath();
        ctx.moveTo(baseX, baseY);
        ctx.lineTo(baseX - nx, baseY - ny - r * 0.24);
        ctx.lineTo(tipX, tipY);
        ctx.lineTo(baseX + nx, baseY + ny - r * 0.24);
        ctx.closePath();
        ctx.strokeStyle = ink;
        ctx.lineWidth = lw;
        ctx.stroke();
      }
      break;
    }

    // 13. HINATA (A / FIRE) — Upward warm-orange/gold rising flame fan
    case 'rising_flame_fan': {
      const traceFan = (sc: number): void => {
        ctx.beginPath();
        ctx.moveTo(-r * 0.82 * sc, r * 0.46);
        ctx.lineTo(-r * 1.05 * sc, r * 0.04 * sc);
        ctx.lineTo(-r * 0.54 * sc, r * 0.16 * sc);
        ctx.lineTo(-r * 0.52 * sc, -r * 0.44 * sc);
        ctx.lineTo(-r * 0.16 * sc, -r * 0.06 * sc);
        ctx.lineTo(0, -r * 0.78 * sc);
        ctx.lineTo(r * 0.2 * sc, -r * 0.08 * sc);
        ctx.lineTo(r * 0.58 * sc, -r * 0.42 * sc);
        ctx.lineTo(r * 0.52 * sc, r * 0.16 * sc);
        ctx.lineTo(r * 1.05 * sc, r * 0.06 * sc);
        ctx.lineTo(r * 0.82 * sc, r * 0.46);
        ctx.closePath();
      };
      traceFan(1.0);
      ctx.fillStyle = c1;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = lw;
      ctx.stroke();

      traceFan(0.66);
      ctx.fillStyle = c2;
      ctx.fill();

      traceFan(0.36);
      ctx.fillStyle = c3;
      ctx.fill();
      break;
    }

    // 14. RENKA (A / FIRE) — Jagged lateral zigzag flame burst
    case 'lateral_flame_burst': {
      const traceJag = (sc: number): void => {
        ctx.beginPath();
        ctx.moveTo(-r * 1.14 * sc, r * 0.02);
        ctx.lineTo(-r * 0.28 * sc, -r * 0.26 * sc);
        ctx.lineTo(-r * 0.56 * sc, -r * 0.42 * sc);
        ctx.lineTo(r * 0.18 * sc, -r * 0.58 * sc);
        ctx.lineTo(r * 0.02, -r * 0.22 * sc);
        ctx.lineTo(r * 0.88 * sc, -r * 0.52 * sc);
        ctx.lineTo(r * 0.44 * sc, -r * 0.06 * sc);
        ctx.lineTo(r * 1.12 * sc, r * 0.04 * sc);
        ctx.lineTo(r * 0.42 * sc, r * 0.26 * sc);
        ctx.lineTo(r * 0.78 * sc, r * 0.54 * sc);
        ctx.lineTo(-r * 0.08 * sc, r * 0.26 * sc);
        ctx.lineTo(-r * 0.42 * sc, r * 0.48 * sc);
        ctx.lineTo(-r * 0.24 * sc, r * 0.18 * sc);
        ctx.lineTo(-r * 0.96 * sc, r * 0.38 * sc);
        ctx.closePath();
      };
      traceJag(1.0);
      ctx.fillStyle = c1;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = lw;
      ctx.stroke();

      traceJag(0.66);
      ctx.fillStyle = c2;
      ctx.fill();

      traceJag(0.34);
      ctx.fillStyle = c3;
      ctx.fill();
      break;
    }

    // 15. SORA (S / ICE) — 7-spire indigo-cyan ice meteor crown
    case 'ice_meteor_crown': {
      const spires: ReadonlyArray<[number, number, number]> = [
        [-1.12, 0.74, 0.16],
        [-0.76, 0.94, 0.18],
        [-0.36, 1.04, 0.2],
        [0, 1.18, 0.24],
        [0.36, 1.04, 0.2],
        [0.76, 0.94, 0.18],
        [1.12, 0.74, 0.16],
      ];
      for (const [ang, lenF, widF] of spires) {
        const bx = Math.sin(ang) * r * 0.08;
        const by = r * 0.46;
        const tx = Math.sin(ang) * r * lenF;
        const ty = by - Math.cos(ang) * r * lenF;
        const nx = Math.cos(ang) * r * widF * 0.5;
        const ny = Math.sin(ang) * r * widF * 0.5;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx - nx, by - ny - r * 0.28);
        ctx.lineTo(tx, ty);
        ctx.lineTo(bx + nx, by + ny - r * 0.28);
        ctx.closePath();
        ctx.fillStyle = Math.abs(ang) < 0.4 ? c2 : c1;
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = lw;
        ctx.stroke();

        // Crisp white inner rib
        ctx.beginPath();
        ctx.moveTo(bx, by - r * 0.06);
        ctx.lineTo(tx * 0.72, by + (ty - by) * 0.72);
        ctx.strokeStyle = c3;
        ctx.lineWidth = lw * 0.9;
        ctx.stroke();
      }
      break;
    }

    // 16. YUKI (S / ICE) — 3 tall vertical faceted crystal pinch spires + 2 small outer shards
    case 'crystal_pinch': {
      const spikes: ReadonlyArray<[number, number, number, number]> = [
        [-r * 0.72, -r * 0.16, r * 0.12, r * 0.34],
        [-r * 0.34, -r * 0.54, r * 0.14, r * 0.66],
        [0, -r * 0.86, r * 0.2, r * 1.18],
        [r * 0.34, -r * 0.54, r * 0.14, r * 0.66],
        [r * 0.72, -r * 0.16, r * 0.12, r * 0.34],
      ];
      for (let i = 0; i < spikes.length; i++) {
        const [sx, topY, hw, h] = spikes[i];
        const midY = topY + h * 0.55;
        const botY = topY + h;
        ctx.beginPath();
        ctx.moveTo(sx, topY);
        ctx.lineTo(sx + hw, midY);
        ctx.lineTo(sx, botY);
        ctx.lineTo(sx - hw, midY);
        ctx.closePath();
        ctx.fillStyle = i === 2 ? c2 : c1;
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = lw;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(sx, topY + h * 0.12);
        ctx.lineTo(sx - hw * 0.55, midY);
        ctx.lineTo(sx, botY - h * 0.12);
        ctx.closePath();
        ctx.fillStyle = c3;
        ctx.fill();
      }
      break;
    }

    // 17. KAYA (S / LIGHTNING) — Cobalt-blue & warm-gold crackling electric X-cross
    case 'electric_cross': {
      for (const ang of [-0.52, 0.52]) {
        ctx.save();
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(-r * 1.12, 0);
        ctx.lineTo(-r * 0.4, -r * 0.14);
        ctx.lineTo(-r * 0.12, -r * 0.06);
        ctx.lineTo(0, -r * 0.18);
        ctx.lineTo(r * 0.35, -r * 0.08);
        ctx.lineTo(r * 1.12, 0);
        ctx.lineTo(r * 0.35, r * 0.12);
        ctx.lineTo(0, r * 0.18);
        ctx.lineTo(-r * 0.38, r * 0.1);
        ctx.closePath();
        ctx.fillStyle = c1;
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = lw;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(-r * 0.82, 0);
        ctx.lineTo(0, -r * 0.07);
        ctx.lineTo(r * 0.82, 0);
        ctx.lineTo(0, r * 0.07);
        ctx.closePath();
        ctx.fillStyle = c3;
        ctx.fill();
        ctx.restore();
      }
      break;
    }

    // 18. AOI (S / STAR) — Emerald-mint fractured 4-point star with sharp offshoots
    case 'stellar_fracture': {
      ctx.beginPath();
      ctx.moveTo(r * 0.16, -r * 0.92);
      ctx.lineTo(r * 0.28, -r * 0.22);
      ctx.lineTo(r * 1.05, -r * 0.18);
      ctx.lineTo(r * 0.34, r * 0.12);
      ctx.lineTo(r * 0.58, r * 0.44);
      ctx.lineTo(r * 0.12, r * 0.26);
      ctx.lineTo(-r * 0.22, r * 0.86);
      ctx.lineTo(-r * 0.24, r * 0.2);
      ctx.lineTo(-r * 1.04, r * 0.28);
      ctx.lineTo(-r * 0.32, -r * 0.08);
      ctx.lineTo(-r * 0.72, -r * 0.38);
      ctx.lineTo(-r * 0.1, -r * 0.22);
      ctx.closePath();
      ctx.fillStyle = c1;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = lw;
      ctx.stroke();

      drawFourPointStarShape(ctx, r * 0.68, r * 0.68, 0.22);
      ctx.fillStyle = c3;
      ctx.fill();
      break;
    }

    // 19. NANA (S / STAR) — Warm sunlit 4-point star + 4 diagonal sun rays
    case 'sunlit_cross': {
      for (let i = 0; i < 4; i++) {
        const a = Math.PI * 0.25 + i * Math.PI * 0.5;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45);
        ctx.lineTo(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82);
        ctx.strokeStyle = c2;
        ctx.lineWidth = lw * 1.3;
        ctx.stroke();
      }
      drawFourPointStarShape(ctx, r * 0.94, r * 0.94, 0.22);
      ctx.fillStyle = c1;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = lw;
      ctx.stroke();

      drawFourPointStarShape(ctx, r * 0.64, r * 0.64, 0.18);
      ctx.fillStyle = c3;
      ctx.fill();
      break;
    }

    // 20. KUROE (S / LIGHTNING) — Branching indigo-violet lightning crack
    case 'electric_branch_crack': {
      const branches: ReadonlyArray<ReadonlyArray<[number, number]>> = [
        [[0, 0], [-0.42, -0.18], [-0.88, -0.05], [-1.18, -0.22]],
        [[0, 0], [0.36, -0.32], [0.85, -0.24], [1.14, -0.44]],
        [[0, 0], [0.44, 0.24], [0.95, 0.18], [1.15, 0.44]],
        [[0, 0], [-0.36, 0.34], [-0.72, 0.52]],
        [[0, 0], [0.08, -0.44], [0.22, -0.84]],
      ];
      for (const pts of branches) {
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          const px = pts[i][0] * r;
          const py = pts[i][1] * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = ink;
        ctx.lineWidth = lw * 3.1;
        ctx.stroke();
        ctx.strokeStyle = c1;
        ctx.lineWidth = lw * 2.0;
        ctx.stroke();
        ctx.strokeStyle = c3;
        ctx.lineWidth = lw * 0.9;
        ctx.stroke();
      }
      break;
    }

    // 21. KAEDE (S / FIRE) — Directional arrowhead 3-tier flame cone
    case 'flame_cone': {
      const traceCone = (sc: number): void => {
        ctx.beginPath();
        ctx.moveTo(r * 1.06 * sc, 0);
        ctx.lineTo(-r * 0.12 * sc, -r * 0.64 * sc);
        ctx.lineTo(r * 0.08 * sc, -r * 0.26 * sc);
        ctx.lineTo(-r * 0.96 * sc, -r * 0.42 * sc);
        ctx.lineTo(-r * 0.48 * sc, -r * 0.06 * sc);
        ctx.lineTo(-r * 1.02 * sc, r * 0.16 * sc);
        ctx.lineTo(-r * 0.38 * sc, r * 0.24 * sc);
        ctx.lineTo(-r * 0.72 * sc, r * 0.56 * sc);
        ctx.lineTo(r * 0.12 * sc, r * 0.36 * sc);
        ctx.lineTo(-r * 0.04 * sc, r * 0.66 * sc);
        ctx.closePath();
      };
      traceCone(1.0);
      ctx.fillStyle = c1;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = lw;
      ctx.stroke();

      traceCone(0.68);
      ctx.fillStyle = c2;
      ctx.fill();

      traceCone(0.36);
      ctx.fillStyle = c3;
      ctx.fill();
      break;
    }

    // 22. AKIRA (S+ / FIRE) — Dramatic multi-spike Supernova flame starburst
    case 'supernova_flame_star': {
      const spikes = 12;
      const traceNova = (sc: number): void => {
        ctx.beginPath();
        for (let i = 0; i < spikes * 2; i++) {
          const a = (i / (spikes * 2)) * TAU;
          const isOuter = (i & 1) === 0;
          const dist = isOuter
            ? r * sc * (i % 4 === 0 ? 1.15 : 0.84)
            : r * sc * 0.3;
          const px = Math.cos(a) * dist;
          const py = Math.sin(a) * dist * 0.88;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      };
      traceNova(1.0);
      ctx.fillStyle = c1;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = lw;
      ctx.stroke();

      traceNova(0.7);
      ctx.fillStyle = c2;
      ctx.fill();

      traceNova(0.38);
      ctx.fillStyle = c3;
      ctx.fill();
      break;
    }

    // 23. CELESTE (S+ / STAR) — 6-point star + broken dashed orbital arc
    case 'stellar_six_point': {
      // Broken orbital arc
      ctx.save();
      ctx.strokeStyle = c2;
      ctx.lineWidth = lw * 1.15;
      ctx.setLineDash([r * 0.22, r * 0.14]);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.88, r * 0.44, -0.35, -0.8, Math.PI * 1.15);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      const draw6 = (sc: number): void => {
        ctx.beginPath();
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * TAU - Math.PI * 0.5;
          const rad = (i & 1) === 0 ? r * sc * (i % 4 === 0 ? 1.0 : 0.72) : r * sc * 0.2;
          const px = Math.cos(a) * rad;
          const py = Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      };
      draw6(1.0);
      ctx.fillStyle = c1;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = lw;
      ctx.stroke();

      draw6(0.68);
      ctx.fillStyle = c2;
      ctx.fill();

      draw6(0.38);
      ctx.fillStyle = c3;
      ctx.fill();
      break;
    }

    // 24. VALKYRIE (S+ / POLARIS) — Hollow sapphire/ice hexagon + 6 outward tick marks
    case 'polaris_empty_hex': {
      const hexR = r * 0.68;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        const px = Math.cos(a) * hexR;
        const py = Math.sin(a) * hexR;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.strokeStyle = ink;
      ctx.lineWidth = lw * 3.4;
      ctx.stroke();
      ctx.strokeStyle = c1;
      ctx.lineWidth = lw * 2.2;
      ctx.stroke();
      ctx.strokeStyle = c2;
      ctx.lineWidth = lw * 0.95;
      ctx.stroke();

      // 6 crisp outward tick marks around perimeter
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + Math.PI / 6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * hexR * 1.15, Math.sin(a) * hexR * 1.15);
        ctx.lineTo(Math.cos(a) * hexR * 1.46, Math.sin(a) * hexR * 1.46);
        ctx.strokeStyle = i % 2 === 0 ? c2 : c3;
        ctx.lineWidth = lw * 1.3;
        ctx.stroke();
      }
      break;
    }

    // 25. NISHIKAWA (S+ / LIGHTNING) — High-voltage forked golden electric snap
    case 'forked_electric_snap': {
      const bolts: ReadonlyArray<ReadonlyArray<[number, number]>> = [
        [[-1.12, 0.34], [-0.46, 0.14], [0, 0], [0.56, -0.22], [1.14, -0.44]],
        [[0, 0], [-0.32, -0.34], [-0.74, -0.68]],
        [[0, 0], [0.42, 0.28], [0.96, 0.42]],
        [[0, 0], [-0.14, 0.46], [-0.36, 0.84]],
        [[0, 0], [0.18, -0.46], [0.48, -0.82]],
      ];
      for (const pts of bolts) {
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          const px = pts[i][0] * r;
          const py = pts[i][1] * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = ink;
        ctx.lineWidth = lw * 3.2;
        ctx.stroke();
        ctx.strokeStyle = c1;
        ctx.lineWidth = lw * 2.1;
        ctx.stroke();
        ctx.strokeStyle = c3;
        ctx.lineWidth = lw * 0.95;
        ctx.stroke();
      }
      // Crisp bright snap knot
      drawFourPointStarShape(ctx, r * 0.32, r * 0.32, 0.28);
      ctx.fillStyle = c3;
      ctx.fill();
      break;
    }

    // 26. NC_NHAN (SS / STAR) — Razor-stretched ruby/wine star slit with ivory core
    case 'ruby_star_slit': {
      // Dark deep-wine outer slit
      drawFourPointStarShape(ctx, r * 1.24, r * 0.92, 0.16);
      ctx.fillStyle = c2;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = lw;
      ctx.stroke();

      // Crimson mid star
      drawFourPointStarShape(ctx, r * 1.0, r * 0.74, 0.14);
      ctx.fillStyle = c1;
      ctx.fill();

      // Sharp ivory core slit
      drawFourPointStarShape(ctx, r * 0.72, r * 0.48, 0.11);
      ctx.fillStyle = c3;
      ctx.fill();
      break;
    }

    // 27. CN_NGHIEM (SS / LIGHTNING) — Pink/lavender jagged electric X-cross + side prism bars
    case 'electric_prism_cross':
    default: {
      const arms: ReadonlyArray<ReadonlyArray<[number, number]>> = [
        [[-1.08, -0.56], [-0.42, -0.26], [0, 0], [0.46, 0.26], [1.08, 0.56]],
        [[-0.98, 0.54], [-0.36, 0.22], [0, 0], [0.42, -0.24], [0.98, -0.54]],
      ];
      for (const pts of arms) {
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          const px = pts[i][0] * r;
          const py = pts[i][1] * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = ink;
        ctx.lineWidth = lw * 3.4;
        ctx.stroke();
        ctx.strokeStyle = c1;
        ctx.lineWidth = lw * 2.2;
        ctx.stroke();
        ctx.strokeStyle = c3;
        ctx.lineWidth = lw * 1.0;
        ctx.stroke();
      }
      // Twin crisp flanking prism bars (left & right)
      for (const sx of [-1, 1] as const) {
        for (const dy of [-0.14, 0.14]) {
          ctx.beginPath();
          ctx.moveTo(sx * r * 0.66, dy * r);
          ctx.lineTo(sx * r * 1.04, dy * r);
          ctx.strokeStyle = c2;
          ctx.lineWidth = lw * 1.3;
          ctx.stroke();
        }
      }
      break;
    }
  }

  ctx.restore();
}

// ============================================================================
// BOARDS 04-06 — BESPOKE CHARACTER BALL TRAILS (ALL 27 CHARACTERS)
// ============================================================================

/**
 * Draws the exact tailored ball trail for any of the 27 characters:
 * - The 8 signature owners route directly to `drawSignatureBallTrail`.
 * - The remaining 19 characters receive bespoke cel silhouettes matching Boards 04-06.
 * Enforces Single-Ribbon Rule, zero ctx.shadowBlur, zero-GC.
 */
export function drawBespokeCharacterTrail(
  ctx: CanvasRenderingContext2D,
  charId: string,
  xs: ArrayLike<number>,
  ys: ArrayLike<number>,
  count: number,
  phaseClock: number,
  ballRadius: number = 16.4,
  widthScale: number = 1.0
): void {
  const n = Math.min(count, MAX_PTS);
  if (n < 2) return;

  if (isSignatureTrailOwner(charId)) {
    drawSignatureBallTrail(ctx, charId, xs, ys, n, phaseClock, ballRadius, widthScale);
    return;
  }

  const spec = getCharacterVfxSpec(charId);
  const isMonoC = spec.rank === 'C';
  const c1 = isMonoC ? '#F2F4F0' : spec.palette[0];
  const c2 = isMonoC ? '#C0C4C4' : spec.palette[1];
  const c3 = isMonoC ? '#FFFFFF' : spec.palette[2] || CEL_IVORY_CORE;
  const ink = isMonoC ? '#4E5255' : spec.deepColor || CEL_INK_DEFAULT;
  const halfW = ballRadius * 0.68 * clamp(widthScale, 0.72, 1.3);

  computeNormals(xs, ys, n);
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (charId) {
    // 03. TOMA (C / IRON) — Segmented geometric monochrome iron plate wake
    case 'toma': {
      traceRibbon(ctx, xs, ys, n, halfW * 1.05, 0.85);
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = c1;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Negative-space geometric seam cuts slicing the iron ribbon
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.6;
      for (const frac of [0.42, 0.68]) {
        const idx = clamp(Math.floor((n - 1) * frac), 1, n - 2);
        const hw = halfW * 0.92 * frac;
        ctx.beginPath();
        ctx.moveTo(xs[idx] - scNx[idx] * hw, ys[idx] - scNy[idx] * hw);
        ctx.lineTo(xs[idx] + scNx[idx] * hw, ys[idx] + scNy[idx] * hw);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    // 04. KAIRI (B / WIND) — Split emerald/mint twin blade streak
    case 'kairi': {
      traceRibbon(ctx, xs, ys, n, halfW * 0.96, 1.05);
      ctx.globalAlpha = 0.94;
      ctx.fillStyle = c1;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.45;
      ctx.stroke();

      traceRibbon(ctx, xs, ys, n, halfW * 0.44, 1.2);
      ctx.fillStyle = c2;
      ctx.fill();

      // Lower split counter-fin wedge
      const finIdx = clamp(Math.floor((n - 1) * 0.56), 1, n - 2);
      ctx.beginPath();
      ctx.moveTo(xs[Math.max(0, finIdx - 5)], ys[Math.max(0, finIdx - 5)] + halfW * 0.45);
      ctx.lineTo(xs[finIdx] + scNx[finIdx] * halfW * 1.15, ys[finIdx] + scNy[finIdx] * halfW * 1.15);
      ctx.lineTo(xs[Math.min(n - 1, finIdx + 4)], ys[Math.min(n - 1, finIdx + 4)]);
      ctx.closePath();
      ctx.fillStyle = c2;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
      return;
    }

    // 09. MIO (A / WIND) — Curved cyan arc with 3 notched rhythm-comb fins
    case 'mio': {
      traceRibbon(ctx, xs, ys, n, halfW * 0.72, 0.95);
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = c1;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.35;
      ctx.stroke();

      traceRibbon(ctx, xs, ys, n, halfW * 0.34, 1.1);
      ctx.fillStyle = c3;
      ctx.fill();

      for (const frac of [0.38, 0.6, 0.8]) {
        const idx = clamp(Math.floor((n - 1) * frac), 1, n - 2);
        const tx = xs[idx + 1] - xs[idx - 1];
        const ty = ys[idx + 1] - ys[idx - 1];
        const len = Math.hypot(tx, ty) || 1;
        ctx.beginPath();
        ctx.moveTo(xs[idx], ys[idx]);
        ctx.lineTo(
          xs[idx] - scNx[idx] * halfW * 1.15 - (tx / len) * 6,
          ys[idx] - scNy[idx] * halfW * 1.15 - (ty / len) * 6
        );
        ctx.lineTo(
          xs[idx] - scNx[idx] * halfW * 0.9 + (tx / len) * 7,
          ys[idx] - scNy[idx] * halfW * 0.9 + (ty / len) * 7
        );
        ctx.closePath();
        ctx.fillStyle = c2;
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.15;
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    // 07. TSUBAKI / 18. AOI / 19. NANA (STAR curved pass) — Sleek curved ribbon studded with crisp 4-point stars
    case 'tsubaki':
    case 'aoi':
    case 'nana': {
      traceRibbon(ctx, xs, ys, n, halfW * 0.66, 0.95);
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = c1;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.35;
      ctx.stroke();

      traceRibbon(ctx, xs, ys, n, halfW * 0.3, 1.1);
      ctx.fillStyle = c3;
      ctx.fill();

      const starFracs = charId === 'tsubaki' ? [0.36, 0.78] : [0.32, 0.62, 0.84];
      for (let k = 0; k < starFracs.length; k++) {
        const idx = clamp(Math.floor((n - 1) * starFracs[k]), 1, n - 2);
        const sz = ballRadius * (k === 1 ? 1.15 : 0.88);
        ctx.save();
        ctx.translate(xs[idx], ys[idx]);
        drawCelParticle(ctx, 'star', sz, c3, c2, ink, 0.96, (k % 3) as 0 | 1 | 2);
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    // 16. YUKI (S / ICE curved pass) — Arched ice-blue pass ribbon with crisp crystal-diamond beads
    case 'yuki': {
      traceRibbon(ctx, xs, ys, n, halfW * 0.68, 0.95);
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = c1;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.35;
      ctx.stroke();

      traceRibbon(ctx, xs, ys, n, halfW * 0.34, 1.1);
      ctx.fillStyle = c3;
      ctx.fill();

      for (let k = 0; k < 3; k++) {
        const idx = clamp(Math.floor((n - 1) * (0.28 + k * 0.24)), 1, n - 2);
        const ang = Math.atan2(ys[idx + 1] - ys[idx - 1], xs[idx + 1] - xs[idx - 1]);
        ctx.save();
        ctx.translate(xs[idx], ys[idx]);
        ctx.rotate(ang);
        drawCelParticle(ctx, 'ice_shard', ballRadius * 0.72, c2, c3, ink, 0.94, (k % 3) as 0 | 1 | 2);
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    // 11. SHIORI (A / WIND) — Razor sky-blue twin needle fins
    case 'shiori': {
      traceRibbon(ctx, xs, ys, n, halfW * 0.84, 1.08);
      ctx.globalAlpha = 0.94;
      ctx.fillStyle = c1;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      traceRibbon(ctx, xs, ys, n, halfW * 0.42, 1.2);
      ctx.fillStyle = c3;
      ctx.fill();
      ctx.restore();
      return;
    }

    // All other characters route seamlessly into Board 03 Elemental Trail using their exact synced palette
    default: {
      ctx.restore();
      drawBoard03ElementalTrail(
        ctx,
        spec.element,
        xs,
        ys,
        n,
        spec.rank,
        c1,
        c2,
        c3,
        ink,
        phaseClock,
        ballRadius
      );
      return;
    }
  }
}

/**
 * Helper resolving rank-scaled impact radius from CONFIG.vfx.characterImpacts (zero hard-coded magic numbers).
 */
export function resolveBespokeImpactRadius(charId: string, baseRadius: number = 46): number {
  const spec = getCharacterVfxSpec(charId);
  const scale = CONFIG.vfx.characterImpacts.radiusScaleByRank[spec.rank] ?? 1.0;
  return baseRadius * scale;
}
