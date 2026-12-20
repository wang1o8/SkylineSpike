import { deriveGarmentShade } from './lineless/helpers';
import type { LinelessHairColors } from './lineless/types';
import type { CharacterVisualStyleId } from './types';

/**
 * Standalone 4x-DPI Offscreen Canvas cache for the 12 simple NPC SVG hairstyles
 * stored in `public/assets/npc-hair/<npcHairId>.svg`.
 *
 * Strictly isolated from playable character `svgHairCache.ts` so NPCs wear distinct,
 * role-appropriate hairstyles (referee headband, coach glasses, bench twintails/bob/visor,
 * cameraman cap, scorer low bun, line judge wolf-bob, ball-girl odango, spectator crops)
 * without polluting playable character raster caches.
 *
 * Supports dual visual parity:
 *   - `the_spike_puppet`: renders crisp cel-ink `#231C2D` outlines on hair & accessories.
 *   - `lineless_spike`:   renders pure flat vector fills with zero outlines (`none`).
 */

export const NPC_HAIR_IDS = [
  'npc_ref_headband',
  'npc_coach_slick',
  'npc_twintails',
  'npc_blunt_bob',
  'npc_visor_ponytail',
  'npc_cap_crew',
  'npc_low_bun',
  'npc_fluffy_bob',
  'npc_odango_braid',
  'npc_short_crop',
  'npc_wavy_mid',
  'npc_side_part',
] as const;

export type NpcHairId = (typeof NPC_HAIR_IDS)[number];

const VB_X = -24;
const VB_Y = -24;
const VB_W = 48;
const VB_H = 64;
const RASTER_SCALE = 3; // 144 x 192 crisp lightweight offscreen vector cells
const MAX_NPC_HAIR_RASTER_CACHE = 128;

type SvgLayerId = 'back-hair' | 'front-hair' | 'accessory' | 'back-turn';

interface ParsedNpcSvg {
  layers: Record<SvgLayerId, string>;
}

interface RasterizedNpcHair {
  ready: boolean;
  backHair: HTMLCanvasElement | null;
  frontHairAndAcc: HTMLCanvasElement | null;
}

const rawSvgCache = new Map<string, ParsedNpcSvg | 'loading' | 'missing'>();
const rasterCache = new Map<string, RasterizedNpcHair>();

function isBrowserDomAvailable(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof document !== 'undefined' &&
    typeof fetch === 'function' &&
    typeof Image !== 'undefined'
  );
}

function extractGroupById(svgText: string, groupId: SvgLayerId): string {
  const openRe = new RegExp(`<g\\b[^>]*\\bid=["']${groupId}["'][^>]*>`, 'i');
  const match = openRe.exec(svgText);
  if (!match) return '';

  const startIdx = match.index;
  const tagRe = /<\/?g\b[^>]*>/gi;
  tagRe.lastIndex = startIdx + match[0].length;
  let depth = 1;

  while (depth > 0) {
    const next = tagRe.exec(svgText);
    if (!next) break;
    if (next[0].startsWith('</')) {
      depth -= 1;
      if (depth === 0) return svgText.slice(startIdx, next.index + next[0].length);
    } else if (!next[0].endsWith('/>')) {
      depth += 1;
    }
  }
  return '';
}

function parseNpcSvg(svgText: string): ParsedNpcSvg {
  return {
    layers: {
      'back-hair': extractGroupById(svgText, 'back-hair'),
      'front-hair': extractGroupById(svgText, 'front-hair'),
      accessory: extractGroupById(svgText, 'accessory'),
      'back-turn': extractGroupById(svgText, 'back-turn'),
    },
  };
}

function applyNpcTokens(
  svgFragment: string,
  hairColors: LinelessHairColors,
  accColor: string,
  style: CharacterVisualStyleId
): string {
  const accShade = deriveGarmentShade(accColor || '#E84D4A', 2);
  const outlineColor = style === 'lineless_spike' ? 'none' : '#231C2D';
  return svgFragment
    .replaceAll('#__HAIR_BASE__', hairColors.base)
    .replaceAll('#__HAIR_SHADE__', hairColors.shade)
    .replaceAll('#__HAIR_DEEP__', hairColors.deepShade)
    .replaceAll('#__HAIR_LIGHT__', hairColors.light)
    .replaceAll('#__ACC_MAIN__', accColor || '#E84D4A')
    .replaceAll('#__ACC_SHADE__', accShade)
    .replaceAll('#__OUTLINE__', outlineColor);
}

function rasterizeNpcFragment(
  body: string,
  hairColors: LinelessHairColors,
  accColor: string,
  style: CharacterVisualStyleId,
  onDone: (canvas: HTMLCanvasElement | null) => void
): void {
  if (!body.trim() || !isBrowserDomAvailable()) {
    onDone(null);
    return;
  }

  const styledBody = applyNpcTokens(body, hairColors, accColor, style);
  const fullSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VB_X} ${VB_Y} ${VB_W} ${VB_H}" width="${VB_W * RASTER_SCALE}" height="${VB_H * RASTER_SCALE}">${styledBody}</svg>`;
  const blob = new Blob([fullSvg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    try {
      const c = document.createElement('canvas');
      c.width = VB_W * RASTER_SCALE;
      c.height = VB_H * RASTER_SCALE;
      const cctx = c.getContext('2d');
      if (cctx) {
        cctx.imageSmoothingEnabled = true;
        cctx.imageSmoothingQuality = 'high';
        cctx.drawImage(img, 0, 0, c.width, c.height);
        onDone(c);
      } else {
        onDone(null);
      }
    } catch {
      onDone(null);
    } finally {
      URL.revokeObjectURL(url);
    }
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    onDone(null);
  };
  img.src = url;
}

function requestLoadNpcSvg(hairId: NpcHairId): void {
  if (!isBrowserDomAvailable()) return;
  if (rawSvgCache.has(hairId)) return;
  rawSvgCache.set(hairId, 'loading');
  fetch(`/assets/npc-hair/${hairId}.svg`)
    .then((res) => (res.ok ? res.text() : null))
    .then((text) => {
      if (!text || !text.includes('<svg')) {
        rawSvgCache.set(hairId, 'missing');
        return;
      }
      rawSvgCache.set(hairId, parseNpcSvg(text));
    })
    .catch(() => {
      rawSvgCache.set(hairId, 'missing');
    });
}

function getOrBuildNpcHairRaster(
  hairId: NpcHairId,
  hairColors: LinelessHairColors,
  accColor: string,
  style: CharacterVisualStyleId
): RasterizedNpcHair | null {
  if (!isBrowserDomAvailable()) return null;
  const raw = rawSvgCache.get(hairId);
  if (!raw) {
    requestLoadNpcSvg(hairId);
    return null;
  }
  if (raw === 'loading' || raw === 'missing') return null;

  const key = `${hairId}|${style}|${hairColors.base}|${accColor}`;
  const existing = rasterCache.get(key);
  if (existing) return existing;

  if (rasterCache.size >= MAX_NPC_HAIR_RASTER_CACHE) {
    const oldest = rasterCache.keys().next().value;
    if (oldest) rasterCache.delete(oldest);
  }

  const entry: RasterizedNpcHair = {
    ready: false,
    backHair: null,
    frontHairAndAcc: null,
  };
  rasterCache.set(key, entry);

  let remaining = 2;
  const finishOne = () => {
    remaining -= 1;
    if (remaining <= 0) {
      entry.ready = Boolean(entry.backHair || entry.frontHairAndAcc);
    }
  };

  rasterizeNpcFragment(raw.layers['back-hair'], hairColors, accColor, style, (c) => {
    entry.backHair = c;
    finishOne();
  });

  const frontCombined = `${raw.layers['front-hair']}${raw.layers.accessory}`;
  rasterizeNpcFragment(frontCombined, hairColors, accColor, style, (c) => {
    entry.frontHairAndAcc = c;
    finishOne();
  });

  return entry;
}

export function isNpcSvgHairReady(
  hairId: NpcHairId,
  hairColors: LinelessHairColors,
  accColor: string,
  style: CharacterVisualStyleId
): boolean {
  const entry = getOrBuildNpcHairRaster(hairId, hairColors, accColor, style);
  return Boolean(entry && entry.ready);
}

export function drawNpcSvgBackHair(
  ctx: CanvasRenderingContext2D,
  hairId: NpcHairId,
  hairColors: LinelessHairColors,
  accColor: string,
  style: CharacterVisualStyleId
): boolean {
  const entry = getOrBuildNpcHairRaster(hairId, hairColors, accColor, style);
  if (!entry || !entry.ready) return false;
  if (entry.backHair) {
    ctx.drawImage(entry.backHair, VB_X, VB_Y, VB_W, VB_H);
  }
  return true;
}

export function drawNpcSvgFrontHair(
  ctx: CanvasRenderingContext2D,
  hairId: NpcHairId,
  hairColors: LinelessHairColors,
  accColor: string,
  style: CharacterVisualStyleId
): boolean {
  const entry = getOrBuildNpcHairRaster(hairId, hairColors, accColor, style);
  if (!entry || !entry.ready) return false;
  if (entry.frontHairAndAcc) {
    ctx.drawImage(entry.frontHairAndAcc, VB_X, VB_Y, VB_W, VB_H);
  }
  return true;
}

export function preloadAllNpcSvgHair(): void {
  if (!isBrowserDomAvailable()) return;
  for (const id of NPC_HAIR_IDS) {
    requestLoadNpcSvg(id);
  }
}

export function clearNpcSvgHairCache(): void {
  rasterCache.clear();
}
