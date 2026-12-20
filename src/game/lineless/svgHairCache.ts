import { resolveBaseCharacterId } from '../cutoutUniforms';
import { deriveGarmentShade } from './helpers';
import type { LinelessDelayedHair, LinelessHairColors } from './types';

/**
 * 4x-DPI Offscreen Canvas cache for the 27 individual side-profile lineless SVG hair files
 * located at `public/assets/lineless-hair/<characterId>.svg`.
 *
 * Coordinate contract (unified across all 27 SVGs):
 *   viewBox="-24 -24 48 64"  -> maps 1:1 to lineless head-local space!
 *   Semantic groups:
 *     - #back-hair  (drawn behind head/neck with subtle delayedHair sway)
 *     - #front-hair (sculpted crown, bangs, temple/side locks — strictly open over profile face)
 *     - #accessory  (ribbons, star clips, glasses, cat ears, visors, face masks)
 *     - #back-turn  (full rear-skull hair coverage when isBackTurn === true)
 *
 * Palette tokens inside SVG:
 *   #__HAIR_BASE__, #__HAIR_SHADE__, #__HAIR_DEEP__, #__HAIR_LIGHT__,
 *   #__ACC_MAIN__, #__ACC_SHADE__
 */

const VB_X = -24;
const VB_Y = -24;
const VB_W = 48;
const VB_H = 64;
const RASTER_SCALE = 4; // 192 x 256 crisp vector rasterization


type SvgLayerId = 'back-hair' | 'front-hair' | 'accessory' | 'back-turn';

interface ParsedSvgLayers {
  width: number;
  height: number;
  defs: string;
  layers: Record<SvgLayerId, string>;
}

interface RasterizedHairSet {
  ready: boolean;
  backHair: HTMLCanvasElement | null;
  frontHairAndAcc: HTMLCanvasElement | null;
  backTurn: HTMLCanvasElement | null;
}

const rawSvgCache = new Map<string, ParsedSvgLayers | 'loading' | 'missing'>();
const rasterCache = new Map<string, RasterizedHairSet>();
const MAX_RASTER_CACHE = 96;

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
  let pos = startIdx + match[0].length;
  let depth = 1;
  const tagRe = /<\/?g\b[^>]*>/gi;
  tagRe.lastIndex = pos;

  while (depth > 0) {
    const next = tagRe.exec(svgText);
    if (!next) break;
    if (next[0].startsWith('</')) {
      depth -= 1;
      if (depth === 0) {
        return svgText.slice(startIdx, next.index + next[0].length);
      }
    } else if (!next[0].endsWith('/>')) {
      depth += 1;
    }
  }
  return '';
}

function parseSvgLayers(svgText: string): ParsedSvgLayers {
  const viewBox = /viewBox="-[\d.]+ -24 (\d+) (\d+)"/.exec(svgText);
  const defsMatch = /<defs\b[^>]*>[\s\S]*?<\/defs>/i.exec(svgText);
  return {
    // Long back hair can extend beyond the default centered crown viewport.
    width: Number(viewBox?.[1]) || VB_W,
    height: Number(viewBox?.[2]) || VB_H,
    defs: defsMatch ? defsMatch[0] : '',
    layers: {
      'back-hair': extractGroupById(svgText, 'back-hair'),
      'front-hair': extractGroupById(svgText, 'front-hair'),
      accessory: extractGroupById(svgText, 'accessory'),
      'back-turn': extractGroupById(svgText, 'back-turn'),
    },
  };
}

function applyPaletteTokens(
  svgFragment: string,
  hairColors: LinelessHairColors,
  accColor: string
): string {
  const accShade = deriveGarmentShade(accColor || '#E84D4A', 2);
  return svgFragment
    .replaceAll('#__HAIR_BASE__', hairColors.base)
    .replaceAll('#__HAIR_SHADE__', hairColors.shade)
    .replaceAll('#__HAIR_DEEP__', hairColors.deepShade)
    .replaceAll('#__HAIR_LIGHT__', hairColors.light)
    .replaceAll('#__ACC_MAIN__', accColor || '#E84D4A')
    .replaceAll('#__ACC_SHADE__', accShade);
}

function rasterizeSvgMarkup(
  defs: string,
  body: string,
  hairColors: LinelessHairColors,
  accColor: string,
  onDone: (canvas: HTMLCanvasElement | null) => void,
  width = VB_W,
  height = VB_H
): void {
  const canvasWidth = width * RASTER_SCALE;
  const canvasHeight = height * RASTER_SCALE;
  if (!body.trim()) {
    onDone(null);
    return;
  }

  const themed = applyPaletteTokens(`${defs}${body}`, hairColors, accColor);
  const fullSvg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${canvasWidth}" height="${canvasHeight}" ` +
    `viewBox="${-width / 2} ${VB_Y} ${width} ${height}">${themed}</svg>`;

  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = canvasWidth;
    c.height = canvasHeight;
    const g = c.getContext('2d');
    if (g) {
      g.drawImage(img, 0, 0, canvasWidth, canvasHeight);
    }
    onDone(c);
  };
  img.onerror = () => onDone(null);
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(fullSvg)}`;
}

function ensureSvgLoaded(characterId: string): ParsedSvgLayers | null {
  if (!isBrowserDomAvailable()) return null;
  const baseId = resolveBaseCharacterId(characterId);

  const existing = rawSvgCache.get(baseId);
  if (existing && existing !== 'loading' && existing !== 'missing') {
    return existing;
  }
  if (existing === 'loading' || existing === 'missing') {
    return null;
  }

  rawSvgCache.set(baseId, 'loading');
  fetch(`/assets/lineless-hair/${encodeURIComponent(baseId)}.svg`)
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.text();
    })
    .then((text) => {
      if (!text.includes('<svg')) {
        rawSvgCache.set(baseId, 'missing');
        return;
      }
      rawSvgCache.set(baseId, parseSvgLayers(text));
    })
    .catch(() => {
      rawSvgCache.set(baseId, 'missing');
    });

  return null;
}

export function preloadLinelessSvgHair(characterIds: readonly string[]): void {
  if (!isBrowserDomAvailable()) return;
  for (const id of characterIds) {
    ensureSvgLoaded(id);
  }
}

function getOrBuildRasterSet(
  characterId: string,
  hairColors: LinelessHairColors,
  accColor: string
): RasterizedHairSet | null {
  const baseId = resolveBaseCharacterId(characterId);
  const parsed = ensureSvgLoaded(baseId);
  if (!parsed) return null;

  const key = `${baseId}|${hairColors.base}|${hairColors.shade}|${hairColors.light}|${accColor}`;
  const cached = rasterCache.get(key);
  if (cached) return cached;

  if (rasterCache.size >= MAX_RASTER_CACHE) {
    const oldestKey = rasterCache.keys().next().value;
    if (oldestKey) rasterCache.delete(oldestKey);
  }

  const entry: RasterizedHairSet = {
    ready: false,
    backHair: null,
    frontHairAndAcc: null,
    backTurn: null,
  };
  rasterCache.set(key, entry);

  let pending = 3;
  const finishOne = () => {
    pending -= 1;
    if (pending <= 0) {
      entry.ready = Boolean(entry.frontHairAndAcc);
    }
  };

  rasterizeSvgMarkup(
    parsed.defs,
    parsed.layers['back-hair'],
    hairColors,
    accColor,
    (canvas) => {
      entry.backHair = canvas;
      finishOne();
    },
    parsed.width,
    parsed.height
  );

  rasterizeSvgMarkup(
    parsed.defs,
    `${parsed.layers['front-hair']}${parsed.layers.accessory}`,
    hairColors,
    accColor,
    (canvas) => {
      entry.frontHairAndAcc = canvas;
      finishOne();
    }
  );

  rasterizeSvgMarkup(
    parsed.defs,
    parsed.layers['back-turn'],
    hairColors,
    accColor,
    (canvas) => {
      entry.backTurn = canvas;
      finishOne();
    }
  );

  return entry;
}

export function isLinelessSvgHairReady(
  characterId: string,
  hairColors: LinelessHairColors,
  accColor: string
): boolean {
  const entry = getOrBuildRasterSet(characterId, hairColors, accColor);
  return Boolean(entry?.ready && entry.frontHairAndAcc);
}

export function drawLinelessSvgBackHair(
  ctx: CanvasRenderingContext2D,
  characterId: string,
  hairColors: LinelessHairColors,
  accColor: string,
  delayedHair: LinelessDelayedHair
): boolean {
  const entry = getOrBuildRasterSet(characterId, hairColors, accColor);
  if (!entry?.ready) return false;
  if (!entry.backHair) return true; // Character intentionally has no protruding back hair

  ctx.save();
  ctx.rotate(delayedHair.c1 * 0.22);
  const width = entry.backHair.width / RASTER_SCALE;
  ctx.drawImage(entry.backHair, -width / 2, VB_Y, width, entry.backHair.height / RASTER_SCALE);
  ctx.restore();
  return true;
}

export function drawLinelessSvgFrontHair(
  ctx: CanvasRenderingContext2D,
  characterId: string,
  hairColors: LinelessHairColors,
  accColor: string
): boolean {
  const entry = getOrBuildRasterSet(characterId, hairColors, accColor);
  if (!entry?.ready || !entry.frontHairAndAcc) return false;

  ctx.drawImage(entry.frontHairAndAcc, VB_X, VB_Y, VB_W, VB_H);
  return true;
}

export function drawLinelessSvgBackTurn(
  ctx: CanvasRenderingContext2D,
  characterId: string,
  hairColors: LinelessHairColors,
  accColor: string,
  delayedHair: LinelessDelayedHair
): boolean {
  const entry = getOrBuildRasterSet(characterId, hairColors, accColor);
  if (!entry?.ready || !entry.backTurn) return false;

  if (entry.backHair) {
    ctx.save();
    ctx.rotate(delayedHair.c1 * 0.2);
    const width = entry.backHair.width / RASTER_SCALE;
    ctx.drawImage(entry.backHair, -width / 2, VB_Y, width, entry.backHair.height / RASTER_SCALE);
    ctx.restore();
  }
  ctx.drawImage(entry.backTurn, VB_X, VB_Y, VB_W, VB_H);
  return true;
}
