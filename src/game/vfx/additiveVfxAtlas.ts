// Procedural Offscreen Grayscale VFX Mask Atlas + Additive 3-Color Tinting (The Spike architecture).
// Bakes 14 crisp white-on-transparent energy masks once into 128x128 / 256x256 offscreen surfaces,
// tints them on demand via `source-in` with a 96-entry LRU cache, and blits with `lighter` blending
// so impact cores naturally burn hot-white while edges glow in the character's elemental color.
// Strictly zero ctx.shadowBlur and zero external image dependencies.

import { hexWithAlpha } from '../vfxShapes';

export type AdditiveMaskKey =
  | 'hit_crown'
  | 'hit_slash'
  | 'ring_turbulent'
  | 'ring_crisp'
  | 'swirl_aero'
  | 'ray_velocity'
  | 'ray_needle'
  | 'flare_4pt'
  | 'flare_anamorphic'
  | 'beam_core'
  | 'glow_hot'
  | 'smoke_puff'
  | 'ground_crack'
  | 'rock_shard';

export const ALL_ADDITIVE_MASK_KEYS: readonly AdditiveMaskKey[] = [
  'hit_crown',
  'hit_slash',
  'ring_turbulent',
  'ring_crisp',
  'swirl_aero',
  'ray_velocity',
  'ray_needle',
  'flare_4pt',
  'flare_anamorphic',
  'beam_core',
  'glow_hot',
  'smoke_puff',
  'ground_crack',
  'rock_shard',
] as const;

export type OffscreenSurface = OffscreenCanvas | HTMLCanvasElement;

export interface AdditiveTintedEntry {
  key: string;
  maskKey: AdditiveMaskKey;
  color: string;
  size: number;
  surface: OffscreenSurface | null;
}

export const ADDITIVE_TINT_CACHE_MAX = 96;

const MASK_SIZES: Record<AdditiveMaskKey, 128 | 256> = {
  hit_crown: 256,
  hit_slash: 128,
  ring_turbulent: 256,
  ring_crisp: 256,
  swirl_aero: 256,
  ray_velocity: 128,
  ray_needle: 128,
  flare_4pt: 128,
  flare_anamorphic: 256,
  beam_core: 128,
  glow_hot: 128,
  smoke_puff: 128,
  ground_crack: 256,
  rock_shard: 128,
};

const baseMaskCache = new Map<AdditiveMaskKey, OffscreenSurface | null>();
const tintedCache = new Map<string, AdditiveTintedEntry>();

function createSurface(size: number): {
  surface: OffscreenSurface | null;
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
} {
  if (typeof OffscreenCanvas !== 'undefined') {
    try {
      const surface = new OffscreenCanvas(size, size);
      const ctx = surface.getContext('2d');
      if (ctx) return { surface, ctx };
    } catch {
      // Fallback below
    }
  }
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (ctx) return { surface: canvas, ctx };
    } catch {
      // Headless environment
    }
  }
  return { surface: null, ctx: null };
}

/**
 * Quantizes a hex color slightly (4-bit per channel = 16 steps) so interpolated
 * start->mid->end particle colors achieve ~99% LRU cache hit rate without visible banding.
 */
export function quantizeTintHex(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#ffffff';
  const r = Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) / 17) * 17);
  const g = Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) / 17) * 17);
  const b = Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) / 17) * 17);
  const toHex = (n: number) => (Number.isFinite(n) ? n : 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Pure procedural white-on-transparent grayscale energy mask baker.
 * Exported so unit tests can verify zero ctx.shadowBlur and finite geometry on all 14 masks.
 */
export function bakeAdditiveGrayscaleMask(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  maskKey: AdditiveMaskKey,
  size: number
): void {
  const half = size * 0.5;
  const r = half * 0.88;
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.translate(half, half);

  switch (maskKey) {
    case 'hit_crown': {
      // Explosive jagged 7-spike hollow energy crown with outward flare streaks (The Spike Hit_01)
      const spikes = 7;
      for (let pass = 0; pass < 2; pass++) {
        const isSoft = pass === 0;
        const innerBase = r * (isSoft ? 0.34 : 0.38);
        const outerBase = r * (isSoft ? 0.94 : 0.82);
        const grad = ctx.createRadialGradient(0, 0, innerBase * 0.7, 0, 0, outerBase);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(0.32, isSoft ? 'rgba(255,255,255,0.48)' : 'rgba(255,255,255,0.98)');
        grad.addColorStop(0.68, isSoft ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.52)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;

        ctx.beginPath();
        const pts = spikes * 4;
        for (let i = 0; i <= pts; i++) {
          const a = (i / pts) * Math.PI * 2;
          const mod = i % 4;
          const jitter = Math.sin(i * 3.7 + pass) * 0.08;
          const rad =
            mod === 0
              ? outerBase * (0.88 + jitter)
              : mod === 2
                ? innerBase * (0.94 - jitter * 0.5)
                : (innerBase + outerBase) * (0.42 + jitter * 0.4);
          const px = Math.cos(a) * rad;
          const py = Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      }

      // Hollow inner punch-out so the crown forms a dramatic energetic impact rim
      ctx.globalCompositeOperation = 'destination-out';
      const hole = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.46);
      hole.addColorStop(0, 'rgba(0,0,0,1)');
      hole.addColorStop(0.68, 'rgba(0,0,0,0.88)');
      hole.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = hole;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.46, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';

      // Crisp directional energy spikes piercing outward
      for (let i = 0; i < spikes; i++) {
        const a = (i / spikes) * Math.PI * 2 + 0.14;
        ctx.save();
        ctx.rotate(a);
        const sg = ctx.createLinearGradient(r * 0.34, 0, r * 0.98, 0);
        sg.addColorStop(0, 'rgba(255,255,255,0.95)');
        sg.addColorStop(0.5, 'rgba(255,255,255,0.55)');
        sg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.moveTo(r * 0.34, -r * 0.075);
        ctx.lineTo(r * 0.98, 0);
        ctx.lineTo(r * 0.34, r * 0.075);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      break;
    }

    case 'hit_slash': {
      // Razor-sharp crossed anime impact slash (Hit_02)
      for (const [angle, len, thick] of [
        [-0.38, r * 0.96, r * 0.16],
        [0.46, r * 0.72, r * 0.1],
      ]) {
        ctx.save();
        ctx.rotate(angle);
        const grad = ctx.createLinearGradient(-len, 0, len, 0);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(0.25, 'rgba(255,255,255,0.65)');
        grad.addColorStop(0.5, 'rgba(255,255,255,1)');
        grad.addColorStop(0.75, 'rgba(255,255,255,0.65)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(-len, 0);
        ctx.quadraticCurveTo(0, -thick, len, 0);
        ctx.quadraticCurveTo(0, thick, -len, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      break;
    }

    case 'ring_turbulent': {
      // Smoky fiery shockwave ring with turbulent radial wisps (The Spike Ring_01)
      const lobes = 14;
      for (let layer = 0; layer < 3; layer++) {
        const outerR = r * (0.96 - layer * 0.07);
        const innerR = r * (0.46 + layer * 0.06);
        const alpha = layer === 0 ? 0.32 : layer === 1 ? 0.56 : 0.85;
        const grad = ctx.createRadialGradient(0, 0, innerR * 0.8, 0, 0, outerR);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(0.42, `rgba(255,255,255,${alpha})`);
        grad.addColorStop(0.74, `rgba(255,255,255,${alpha * 0.48})`);
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;

        ctx.beginPath();
        const steps = lobes * 3;
        for (let i = 0; i <= steps; i++) {
          const a = (i / steps) * Math.PI * 2 + layer * 0.22;
          const wave = Math.sin(i * 2.1 + layer * 1.9) * 0.14 + Math.cos(i * 3.7) * 0.06;
          const rad = outerR * (0.82 + wave);
          const px = Math.cos(a) * rad;
          const py = Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      }

      // Soft hollow center cutout
      ctx.globalCompositeOperation = 'destination-out';
      const inner = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.52);
      inner.addColorStop(0, 'rgba(0,0,0,1)');
      inner.addColorStop(0.72, 'rgba(0,0,0,0.85)');
      inner.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = inner;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.52, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      break;
    }

    case 'ring_crisp': {
      // Crisp aerodynamic sonic shockwave ring with bright razor rim (Ring_02)
      const grad = ctx.createRadialGradient(0, 0, r * 0.56, 0, 0, r);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.45, 'rgba(255,255,255,0.22)');
      grad.addColorStop(0.74, 'rgba(255,255,255,0.96)');
      grad.addColorStop(0.86, 'rgba(255,255,255,0.45)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Secondary inner sonic echo ring
      ctx.strokeStyle = 'rgba(255,255,255,0.52)';
      ctx.lineWidth = Math.max(1.5, size * 0.012);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.64, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 'swirl_aero': {
      // Asymmetric sweeping wind vortex spiral (The Spike Swirl_01)
      const ribbonCount = 3;
      for (let b = 0; b < ribbonCount; b++) {
        const startA = b * 0.65;
        const arcSpan = Math.PI * (1.55 - b * 0.22);
        const segs = 36;
        const baseRad = r * (0.64 + b * 0.1);
        const maxThick = r * (0.2 - b * 0.055);
        const alpha = b === 0 ? 0.96 : b === 1 ? 0.54 : 0.3;

        for (let i = 0; i < segs; i++) {
          const t0 = i / segs;
          const t1 = (i + 1) / segs;
          const a0 = startA + t0 * arcSpan;
          const a1 = startA + t1 * arcSpan;
          const rad0 = baseRad * (0.76 + t0 * 0.34);
          const rad1 = baseRad * (0.76 + t1 * 0.34);
          const w0 = Math.sin(t0 * Math.PI) * maxThick;
          const w1 = Math.sin(t1 * Math.PI) * maxThick;
          const segAlpha = alpha * Math.sin(((t0 + t1) * 0.5) * Math.PI);

          ctx.fillStyle = `rgba(255,255,255,${segAlpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a0) * (rad0 - w0 * 0.5), Math.sin(a0) * (rad0 - w0 * 0.5));
          ctx.lineTo(Math.cos(a0) * (rad0 + w0 * 0.5), Math.sin(a0) * (rad0 + w0 * 0.5));
          ctx.lineTo(Math.cos(a1) * (rad1 + w1 * 0.5), Math.sin(a1) * (rad1 + w1 * 0.5));
          ctx.lineTo(Math.cos(a1) * (rad1 - w1 * 0.5), Math.sin(a1) * (rad1 - w1 * 0.5));
          ctx.closePath();
          ctx.fill();
        }
      }
      break;
    }

    case 'ray_velocity': {
      // Tapered directional velocity streak aligned along +X (Ray_03/04)
      const grad = ctx.createLinearGradient(-r, 0, r, 0);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.35, 'rgba(255,255,255,0.52)');
      grad.addColorStop(0.74, 'rgba(255,255,255,1)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-r, 0);
      ctx.quadraticCurveTo(r * 0.25, -r * 0.16, r, 0);
      ctx.quadraticCurveTo(r * 0.25, r * 0.16, -r, 0);
      ctx.closePath();
      ctx.fill();

      // Hot razor spine
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath();
      ctx.moveTo(-r * 0.65, 0);
      ctx.quadraticCurveTo(r * 0.32, -r * 0.055, r * 0.92, 0);
      ctx.quadraticCurveTo(r * 0.32, r * 0.055, -r * 0.65, 0);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'ray_needle': {
      // Ultra-sharp velocity needle lance (Ray_08/09)
      const grad = ctx.createLinearGradient(-r, 0, r, 0);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.5, 'rgba(255,255,255,1)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-r, 0);
      ctx.lineTo(0, -r * 0.075);
      ctx.lineTo(r, 0);
      ctx.lineTo(0, r * 0.075);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'flare_4pt': {
      // Crisp 4-point star flare with hot radial center (The Spike Flare_01)
      const core = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.42);
      core.addColorStop(0, 'rgba(255,255,255,1)');
      core.addColorStop(0.38, 'rgba(255,255,255,0.68)');
      core.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
      ctx.fill();

      for (const rot of [0, Math.PI * 0.5]) {
        ctx.save();
        ctx.rotate(rot);
        const rayG = ctx.createLinearGradient(-r, 0, r, 0);
        rayG.addColorStop(0, 'rgba(255,255,255,0)');
        rayG.addColorStop(0.32, 'rgba(255,255,255,0.62)');
        rayG.addColorStop(0.5, 'rgba(255,255,255,1)');
        rayG.addColorStop(0.68, 'rgba(255,255,255,0.62)');
        rayG.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = rayG;
        ctx.beginPath();
        ctx.moveTo(-r, 0);
        ctx.quadraticCurveTo(0, -r * 0.11, r, 0);
        ctx.quadraticCurveTo(0, r * 0.11, -r, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      break;
    }

    case 'flare_anamorphic': {
      // Wide cinematic horizontal lens flare + diagonal micro-rays (Flare_02)
      const hGrad = ctx.createLinearGradient(-r, 0, r, 0);
      hGrad.addColorStop(0, 'rgba(255,255,255,0)');
      hGrad.addColorStop(0.24, 'rgba(255,255,255,0.45)');
      hGrad.addColorStop(0.5, 'rgba(255,255,255,1)');
      hGrad.addColorStop(0.76, 'rgba(255,255,255,0.45)');
      hGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = hGrad;
      ctx.beginPath();
      ctx.moveTo(-r, 0);
      ctx.quadraticCurveTo(0, -r * 0.12, r, 0);
      ctx.quadraticCurveTo(0, r * 0.12, -r, 0);
      ctx.closePath();
      ctx.fill();

      const core = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.32);
      core.addColorStop(0, 'rgba(255,255,255,1)');
      core.addColorStop(0.5, 'rgba(255,255,255,0.55)');
      core.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'beam_core': {
      // High-energy longitudinal plasma beam (Beam_01)
      const bGrad = ctx.createLinearGradient(-r, 0, r, 0);
      bGrad.addColorStop(0, 'rgba(255,255,255,0)');
      bGrad.addColorStop(0.18, 'rgba(255,255,255,0.72)');
      bGrad.addColorStop(0.5, 'rgba(255,255,255,1)');
      bGrad.addColorStop(0.82, 'rgba(255,255,255,0.72)');
      bGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.roundRect(-r, -r * 0.18, r * 2, r * 0.36, r * 0.18);
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath();
      ctx.roundRect(-r * 0.85, -r * 0.07, r * 1.7, r * 0.14, r * 0.07);
      ctx.fill();
      break;
    }

    case 'glow_hot': {
      // Exponential hot-core bloom orb (Glow_01)
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.22, 'rgba(255,255,255,0.82)');
      grad.addColorStop(0.52, 'rgba(255,255,255,0.28)');
      grad.addColorStop(0.8, 'rgba(255,255,255,0.06)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'smoke_puff': {
      // Soft multi-lobed billowing dust / smoke cloud (Smoke_01)
      const puffs: ReadonlyArray<[number, number, number, number]> = [
        [0, 0, r * 0.48, 0.56],
        [-r * 0.3, -r * 0.14, r * 0.38, 0.46],
        [r * 0.28, -r * 0.1, r * 0.36, 0.44],
        [-r * 0.18, r * 0.24, r * 0.34, 0.42],
        [r * 0.2, r * 0.22, r * 0.32, 0.4],
      ];
      for (const [px, py, pr, pa] of puffs) {
        const pg = ctx.createRadialGradient(px, py, pr * 0.1, px, py, pr);
        pg.addColorStop(0, `rgba(255,255,255,${pa})`);
        pg.addColorStop(0.65, `rgba(255,255,255,${(pa * 0.45).toFixed(3)})`);
        pg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'ground_crack': {
      // Jagged radial floor impact fissures (Crack_01)
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'miter';
      const branches = 9;
      for (let i = 0; i < branches; i++) {
        const baseA = (i / branches) * Math.PI * 2 + (i % 2) * 0.18;
        const len = r * (0.62 + ((i * 37) % 34) * 0.01);
        ctx.lineWidth = Math.max(2, size * 0.016);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        const midR = len * 0.46;
        const mx = Math.cos(baseA + 0.12) * midR;
        const my = Math.sin(baseA + 0.12) * midR;
        const ex = Math.cos(baseA - 0.05) * len;
        const ey = Math.sin(baseA - 0.05) * len;
        ctx.lineTo(mx, my);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        // Secondary fork fissure
        ctx.lineWidth = Math.max(1.2, size * 0.009);
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(
          mx + Math.cos(baseA + 0.52) * len * 0.34,
          my + Math.sin(baseA + 0.52) * len * 0.34
        );
        ctx.stroke();
      }
      // Impact crater center ring
      ctx.lineWidth = Math.max(1.8, size * 0.012);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 'rock_shard': {
      // Sharp faceted crystalline/rock debris shard (Rock_01)
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath();
      ctx.moveTo(r * 0.82, 0);
      ctx.lineTo(r * 0.12, -r * 0.42);
      ctx.lineTo(-r * 0.72, -r * 0.16);
      ctx.lineTo(-r * 0.48, r * 0.32);
      ctx.lineTo(r * 0.24, r * 0.38);
      ctx.closePath();
      ctx.fill();

      // Inner bright facet highlight
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.moveTo(r * 0.82, 0);
      ctx.lineTo(r * 0.12, -r * 0.42);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

function getBaseMaskSurface(maskKey: AdditiveMaskKey): OffscreenSurface | null {
  if (baseMaskCache.has(maskKey)) {
    return baseMaskCache.get(maskKey) ?? null;
  }
  const size = MASK_SIZES[maskKey];
  const { surface, ctx } = createSurface(size);
  if (surface && ctx) {
    bakeAdditiveGrayscaleMask(ctx, maskKey, size);
  }
  baseMaskCache.set(maskKey, surface);
  return surface;
}

/**
 * Retrieves (or tints and caches via LRU) a grayscale mask tinted to `color`.
 */
export function getAdditiveTintedSprite(
  maskKey: AdditiveMaskKey,
  color: string
): AdditiveTintedEntry {
  const qColor = quantizeTintHex(color);
  const key = `${maskKey}|${qColor}`;
  const existing = tintedCache.get(key);
  if (existing) {
    // O(1) LRU refresh
    tintedCache.delete(key);
    tintedCache.set(key, existing);
    return existing;
  }

  const size = MASK_SIZES[maskKey];
  const baseMask = getBaseMaskSurface(maskKey);
  let surface: OffscreenSurface | null = null;

  if (baseMask) {
    const created = createSurface(size);
    if (created.surface && created.ctx) {
      const tCtx = created.ctx;
      tCtx.clearRect(0, 0, size, size);
      tCtx.drawImage(baseMask as CanvasImageSource, 0, 0);
      tCtx.globalCompositeOperation = 'source-in';
      tCtx.fillStyle = qColor;
      tCtx.fillRect(0, 0, size, size);
      tCtx.globalCompositeOperation = 'source-over';
      surface = created.surface;
    }
  }

  const entry: AdditiveTintedEntry = {
    key,
    maskKey,
    color: qColor,
    size,
    surface,
  };

  if (tintedCache.size >= ADDITIVE_TINT_CACHE_MAX) {
    const oldest = tintedCache.keys().next().value;
    if (oldest !== undefined) tintedCache.delete(oldest);
  }
  tintedCache.set(key, entry);
  return entry;
}

/**
 * Blits a tinted grayscale mask sprite onto `ctx` with optional additive (`lighter`) blending,
 * hot-white core overdrive, non-uniform stretch (for velocity rays & elliptical rings), and rotation.
 */
export function drawAdditiveMaskSprite(
  ctx: CanvasRenderingContext2D,
  maskKey: AdditiveMaskKey,
  x: number,
  y: number,
  radiusX: number,
  radiusY: number,
  rotation: number,
  color: string,
  alpha: number,
  additive: boolean = true,
  hotCoreBoost: number = 0
): boolean {
  if (alpha <= 0.008 || radiusX <= 0.4 || radiusY <= 0.4) return false;
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(radiusX) || !Number.isFinite(radiusY)) {
    return false;
  }

  const entry = getAdditiveTintedSprite(maskKey, color);
  ctx.save();
  ctx.translate(x, y);
  if (rotation !== 0 && Number.isFinite(rotation)) {
    ctx.rotate(rotation);
  }
  if (additive) {
    ctx.globalCompositeOperation = 'lighter';
  }
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  if (entry.surface) {
    ctx.drawImage(
      entry.surface as CanvasImageSource,
      -radiusX,
      -radiusY,
      radiusX * 2,
      radiusY * 2
    );
    // Optional hot-white core overdrive pass (smaller center blit of pure white mask)
    if (hotCoreBoost > 0.02) {
      const whiteMask = getBaseMaskSurface(maskKey);
      if (whiteMask) {
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha * hotCoreBoost));
        const coreScale = 0.62;
        ctx.drawImage(
          whiteMask as CanvasImageSource,
          -radiusX * coreScale,
          -radiusY * coreScale,
          radiusX * 2 * coreScale,
          radiusY * 2 * coreScale
        );
      }
    }
    ctx.restore();
    return true;
  }

  // Headless / no-OffscreenCanvas fallback so Node tests still render valid primitives
  ctx.fillStyle = hexWithAlpha(color, Math.min(1, alpha));
  ctx.beginPath();
  ctx.ellipse(0, 0, radiusX, radiusY, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  return false;
}

export function clearAdditiveVfxAtlas(): void {
  baseMaskCache.clear();
  tintedCache.clear();
}

export function getAdditiveVfxAtlasStats(): {
  baseMasksLoaded: number;
  tintedEntries: number;
  maxTintedEntries: number;
} {
  return {
    baseMasksLoaded: baseMaskCache.size,
    tintedEntries: tintedCache.size,
    maxTintedEntries: ADDITIVE_TINT_CACHE_MAX,
  };
}
