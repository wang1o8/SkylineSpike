// Pre-baked OffscreenCanvas VFX Sprite Atlas with 48-entry LRU cache.
// Strictly avoids ctx.shadowBlur; all soft glows and crisp anime shapes are baked once
// into 64x64 or 128x128 offscreen surfaces and blitted with globalCompositeOperation = 'lighter'.
// Includes graceful fallback to HTMLCanvasElement or headless descriptor for Node.js unit tests.

import { hexWithAlpha } from '../vfxShapes';
import {
  VFX_CORE_FILL_MAX_ALPHA,
  VFX_OUTLINE_FALLBACK_COLOR,
  VFX_OUTLINE_WIDTH_PX,
  VFX_WHITE_CORE_ACCENT_ALPHA,
  resolveVfxOutlineColor,
} from '../vfxLimits.ts';

export type VfxAtlasShapeKey =
  | 'glow_soft'
  | 'star_4pt'
  | 'ring_halo'
  | 'slash_crescent'
  | 'streak_beam'
  | 'hex_cell';

export type OffscreenSurface = OffscreenCanvas | HTMLCanvasElement;

export interface VfxAtlasEntry {
  key: string;
  shapeKey: VfxAtlasShapeKey;
  size: 64 | 128;
  primaryColor: string;
  secondaryColor: string;
  coreColor: string;
  deepColor: string;
  surface: OffscreenSurface | null;
}

export const VFX_ATLAS_MAX_ENTRIES = 48;

const ATLAS_SHAPE_SIZE: Record<VfxAtlasShapeKey, 64 | 128> = {
  glow_soft: 64,
  star_4pt: 64,
  ring_halo: 128,
  slash_crescent: 128,
  streak_beam: 128,
  hex_cell: 64,
};

// Map preserves insertion order in JS, making O(1) LRU eviction trivial:
// on hit -> delete & re-insert; on overflow -> delete keys().next().value.
const atlasCache = new Map<string, VfxAtlasEntry>();

function createOffscreenSurface(size: number): {
  surface: OffscreenSurface | null;
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
} {
  if (typeof OffscreenCanvas !== 'undefined') {
    try {
      const surface = new OffscreenCanvas(size, size);
      const ctx = surface.getContext('2d');
      if (ctx) return { surface, ctx };
    } catch {
      // Fall through to HTMLCanvasElement fallback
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
      // Headless environment without canvas backing store
    }
  }
  return { surface: null, ctx: null };
}

function bakeAtlasShape(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  shapeKey: VfxAtlasShapeKey,
  size: number,
  primaryColor: string,
  secondaryColor: string,
  coreColor: string,
  deepColor: string
): void {
  const half = size * 0.5;
  const r = half * 0.84;
  const outlineHex = resolveVfxOutlineColor(deepColor);
  const fillAlpha = Math.min(VFX_CORE_FILL_MAX_ALPHA, 0.52);
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.translate(half, half);

  switch (shapeKey) {
    case 'glow_soft': {
      // Phase 2B: Clean 2-layer crisp halo + small warm-white center (no wide radial wash)
      ctx.fillStyle = hexWithAlpha(primaryColor, Math.min(VFX_CORE_FILL_MAX_ALPHA, 0.36));
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = hexWithAlpha(outlineHex, 0.6);
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Compact warm-white accent core (<= 15% area)
      ctx.fillStyle = hexWithAlpha(coreColor, VFX_WHITE_CORE_ACCENT_ALPHA);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'star_4pt': {
      // Outer 4-point anime star silhouette: primaryColor <= 0.55 + 2px deep outline
      const outerR = r * 0.9;
      const innerR = r * 0.2;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const angle = (i * Math.PI) / 4;
        const rad = i % 2 === 0 ? outerR : innerR;
        const px = Math.cos(angle) * rad;
        const py = Math.sin(angle) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = hexWithAlpha(primaryColor, fillAlpha);
      ctx.fill();
      ctx.strokeStyle = outlineHex;
      ctx.lineWidth = VFX_OUTLINE_WIDTH_PX;
      ctx.stroke();

      // Compact inner core rays only (thin cross glint, never big solid white fill)
      const rayR = outerR * 0.36;
      ctx.strokeStyle = hexWithAlpha(coreColor, VFX_WHITE_CORE_ACCENT_ALPHA);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-rayR, 0);
      ctx.lineTo(rayR, 0);
      ctx.moveTo(0, -rayR);
      ctx.lineTo(0, rayR);
      ctx.stroke();
      break;
    }

    case 'ring_halo': {
      const ringR = r * 0.78;
      // Colored ring band (capped <= 0.55) + 2px deep contour + crisp core stroke
      const grad = ctx.createRadialGradient(0, 0, ringR * 0.62, 0, 0, r);
      grad.addColorStop(0, hexWithAlpha(primaryColor, 0));
      grad.addColorStop(0.45, hexWithAlpha(primaryColor, fillAlpha));
      grad.addColorStop(0.76, hexWithAlpha(secondaryColor, 0.36));
      grad.addColorStop(1, hexWithAlpha(primaryColor, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = hexWithAlpha(outlineHex, 0.85);
      ctx.lineWidth = VFX_OUTLINE_WIDTH_PX * 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, ringR + 2.2, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = hexWithAlpha(coreColor, VFX_WHITE_CORE_ACCENT_ALPHA);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 'slash_crescent': {
      const outerR = r * 0.86;
      const thickness = r * 0.24;
      const span = 1.92;
      const a0 = -span * 0.5;
      const a1 = span * 0.5;

      // Outer primary crescent (alpha <= 0.55) with 2px deep outline
      ctx.beginPath();
      ctx.arc(0, 0, outerR, a0, a1, false);
      ctx.quadraticCurveTo(
        Math.cos(0) * (outerR - thickness),
        Math.sin(0) * (outerR - thickness),
        Math.cos(a0) * outerR,
        Math.sin(a0) * outerR
      );
      ctx.closePath();
      ctx.fillStyle = hexWithAlpha(primaryColor, fillAlpha);
      ctx.fill();
      ctx.strokeStyle = outlineHex;
      ctx.lineWidth = VFX_OUTLINE_WIDTH_PX;
      ctx.stroke();

      // Thin leading-edge core highlight stroke (never a big solid white crescent)
      ctx.strokeStyle = hexWithAlpha(coreColor, VFX_WHITE_CORE_ACCENT_ALPHA);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, outerR - 1.2, a0 * 0.72, a1 * 0.72, false);
      ctx.stroke();
      break;
    }

    case 'streak_beam': {
      const len = r * 0.92;
      const halfW = r * 0.22;
      const grad = ctx.createLinearGradient(-len, 0, len, 0);
      grad.addColorStop(0, hexWithAlpha(secondaryColor, 0));
      grad.addColorStop(0.5, hexWithAlpha(primaryColor, fillAlpha));
      grad.addColorStop(0.86, hexWithAlpha(secondaryColor, 0.55));
      grad.addColorStop(1, hexWithAlpha(primaryColor, 0.15));

      ctx.beginPath();
      ctx.moveTo(-len, 0);
      ctx.quadraticCurveTo(len * 0.22, -halfW, len, 0);
      ctx.quadraticCurveTo(len * 0.22, halfW, -len, 0);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = hexWithAlpha(outlineHex, 0.75);
      ctx.lineWidth = VFX_OUTLINE_WIDTH_PX * 0.85;
      ctx.stroke();

      // Thin inner core glint line
      ctx.strokeStyle = hexWithAlpha(coreColor, VFX_WHITE_CORE_ACCENT_ALPHA);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-len * 0.3, 0);
      ctx.lineTo(len * 0.82, 0);
      ctx.stroke();
      break;
    }

    case 'hex_cell': {
      // Rule 2: Valkyrie / Aegis hex cell — primaryColor fill <= 0.55 + 2px colorDeep border,
      // NO solid white fill; inner core is a small thin hex ring only.
      const hexR = r * 0.8;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 - Math.PI / 6;
        const px = Math.cos(a) * hexR;
        const py = Math.sin(a) * hexR;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = hexWithAlpha(primaryColor, Math.min(VFX_CORE_FILL_MAX_ALPHA, 0.44));
      ctx.fill();
      ctx.strokeStyle = outlineHex;
      ctx.lineWidth = VFX_OUTLINE_WIDTH_PX + 1.2;
      ctx.stroke();

      // Crisp secondary accent inner bevel
      ctx.strokeStyle = hexWithAlpha(secondaryColor, 0.82);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 - Math.PI / 6;
        const px = Math.cos(a) * (hexR * 0.84);
        const py = Math.sin(a) * (hexR * 0.84);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();

      // Small central core accent ring (area <= 15%)
      ctx.strokeStyle = hexWithAlpha(coreColor, VFX_WHITE_CORE_ACCENT_ALPHA);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 - Math.PI / 6;
        const px = Math.cos(a) * (hexR * 0.34);
        const py = Math.sin(a) * (hexR * 0.34);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}

export function buildVfxAtlasKey(
  shapeKey: VfxAtlasShapeKey,
  primaryColor: string,
  secondaryColor: string,
  coreColor: string,
  deepColor: string = VFX_OUTLINE_FALLBACK_COLOR
): string {
  return `${shapeKey}|${primaryColor}|${secondaryColor}|${coreColor}|${deepColor}`;
}

/**
 * Retrieves or bakes a pre-colored sprite entry from the 48-slot LRU cache.
 */
export function getVfxAtlasSprite(
  shapeKey: VfxAtlasShapeKey,
  primaryColor: string,
  secondaryColor: string = primaryColor,
  coreColor: string = '#FFFFFF',
  deepColor: string = VFX_OUTLINE_FALLBACK_COLOR
): VfxAtlasEntry {
  const safeDeep = resolveVfxOutlineColor(deepColor);
  const key = buildVfxAtlasKey(shapeKey, primaryColor, secondaryColor, coreColor, safeDeep);
  const existing = atlasCache.get(key);
  if (existing) {
    // Refresh LRU order
    atlasCache.delete(key);
    atlasCache.set(key, existing);
    return existing;
  }

  // Evict oldest entry when capacity (48) is reached
  if (atlasCache.size >= VFX_ATLAS_MAX_ENTRIES) {
    const oldestKey = atlasCache.keys().next().value;
    if (oldestKey !== undefined) {
      atlasCache.delete(oldestKey);
    }
  }

  const size = ATLAS_SHAPE_SIZE[shapeKey];
  const { surface, ctx } = createOffscreenSurface(size);
  if (ctx) {
    bakeAtlasShape(ctx, shapeKey, size, primaryColor, secondaryColor, coreColor, safeDeep);
  }

  const entry: VfxAtlasEntry = {
    key,
    shapeKey,
    size,
    primaryColor,
    secondaryColor,
    coreColor,
    deepColor: safeDeep,
    surface,
  };
  atlasCache.set(key, entry);
  return entry;
}

/**
 * Blits a pre-baked sprite centered at (x, y) with optional anisotropic scaling and rotation.
 * Returns true if blitted via drawImage, or false if running in a headless mock context without drawImage.
 */
export function drawVfxAtlasSprite(
  ctx: CanvasRenderingContext2D,
  shapeKey: VfxAtlasShapeKey,
  x: number,
  y: number,
  radiusX: number,
  radiusY: number,
  rot: number,
  alpha: number,
  primaryColor: string,
  secondaryColor: string = primaryColor,
  coreColor: string = '#FFFFFF',
  deepColor: string = VFX_OUTLINE_FALLBACK_COLOR
): boolean {
  if (alpha <= 0.01 || radiusX <= 0.25 || radiusY <= 0.25) return false;
  const entry = getVfxAtlasSprite(shapeKey, primaryColor, secondaryColor, coreColor, deepColor);
  if (!entry.surface || typeof ctx.drawImage !== 'function') {
    return false;
  }

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(x, y);
  if (rot !== 0) ctx.rotate(rot);
  ctx.drawImage(entry.surface, -radiusX, -radiusY, radiusX * 2, radiusY * 2);
  ctx.restore();
  return true;
}

export function getVfxAtlasCacheSize(): number {
  return atlasCache.size;
}

export function clearVfxAtlasCache(): void {
  atlasCache.clear();
}
