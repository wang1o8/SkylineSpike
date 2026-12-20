import { resolveCharacterAppearance } from '../data/characters';
import { getArtStyle, HEAD_RATIO, RIG_STYLE, type RigStyle } from './artStyle';
import { CONFIG } from './config';
import { drawRealisticCharacter, drawRealisticCharacterPortrait } from './realisticRenderer';
import type { BonePose, CharacterData, CharacterRig } from './types';

export { getArtStyle, HEAD_RATIO, RIG_STYLE, type RigStyle };

const BASE_OUTLINE = CONFIG.art.outlineColor;
const OUTLINE_CACHE = new Map<string, string>();
const FILL_OUTLINE_CACHE = new Map<string, string>();


function parseHexColor(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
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
  return [Number.isFinite(r) ? r : 58, Number.isFinite(g) ? g : 42, Number.isFinite(b) ? b : 42];
}

function toHex(r: number, g: number, b: number, minCh: number = 20, maxCh: number = 250): string {
  const clamp = (n: number) =>
    Math.max(minCh, Math.min(maxCh, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${clamp(r)}${clamp(g)}${clamp(b)}`;
}

/**
 * Returns a cached dark anime outline color tinted with a darker shade of the character's palette.
 * Never returns pure #000000.
 */
export function getCharacterOutlineColor(data: CharacterData): string {
  const app = resolveCharacterAppearance(data);
  const key = `${data.id}|${app.palette.hairShade}|${app.palette.accent}`;
  const cached = OUTLINE_CACHE.get(key);
  if (cached) return cached;

  const [br, bg, bb] = parseHexColor(BASE_OUTLINE);
  const [hr, hg, hb] = parseHexColor(app.palette.hairShade);
  const [jr, jg, jb] = parseHexColor(app.palette.accent);

  const r = (br * 0.48 + hr * 0.36 + jr * 0.16) * 0.56;
  const g = (bg * 0.48 + hg * 0.36 + jg * 0.16) * 0.56;
  const b = (bb * 0.48 + hb * 0.36 + jb * 0.16) * 0.56;

  const hex = toHex(r, g, b, 22, 76);
  OUTLINE_CACHE.set(key, hex);
  return hex;
}

/**
 * Returns a thin, rich tinted outline derived from any specific fill color (never pure black).
 */
export function getTintedFillOutline(fillHex: string): string {
  const cached = FILL_OUTLINE_CACHE.get(fillHex);
  if (cached) return cached;

  const [fr, fg, fb] = parseHexColor(fillHex);
  const [br, bg, bb] = parseHexColor(BASE_OUTLINE);
  // Blend darkened fill with warm cel ink #3A2A2A so even light whites/skins get soft warm-tinted ink
  const r = fr * 0.36 + br * 0.32;
  const g = fg * 0.34 + bg * 0.32;
  const b = fb * 0.36 + bb * 0.32;
  const hex = toHex(r, g, b, 24, 88);
  FILL_OUTLINE_CACHE.set(fillHex, hex);
  return hex;
}

interface DrawOptions {
  x: number;
  y: number;
  facing: 1 | -1;
  alpha?: number;
  afterimageTint?: string | null;
  drawGroundShadow?: boolean;
  skipFloorReflection?: boolean;
  styleOverride?: RigStyle;
  detailLevel?: 'game' | 'portrait';
  vx?: number;
  vy?: number;
  grounded?: boolean;
  relaxed?: boolean;
  elevationPx?: number;
  gaugeProgress?: number;
  stance?: 'mirage' | 'phantom' | 'allegro' | 'adagio' | null;
  stackCount?: number;
  overdriveActive?: boolean;
  vfxQuality?: 'low' | 'medium' | 'high';
  vfxBackdrop?: 'court' | 'dark_preview';
  windupBoost?: number;
}

export function drawCharacter(
  ctx: CanvasRenderingContext2D,
  rig: CharacterRig,
  pose: BonePose,
  data: CharacterData,
  opts: DrawOptions
): void {
  drawRealisticCharacter(ctx, rig, pose, data, opts);
}

export function drawCharacterPortrait(
  ctx: CanvasRenderingContext2D,
  data: CharacterData,
  width: number,
  height: number,
  expression: CharacterRig['expression'] = 'determined',
  styleOverride?: RigStyle
): void {
  drawRealisticCharacterPortrait(ctx, data, width, height, expression);
}
