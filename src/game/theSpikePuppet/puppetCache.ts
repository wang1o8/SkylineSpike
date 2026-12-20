import { PUPPET_CHARACTER_REGISTRY } from './registry';
import { cutoutUniforms, resolveBaseCharacterId } from '../cutoutUniforms';

export interface PuppetPalette {
  skinBase: string;
  skinShade: string;
  hairBase: string;
  hairShade: string;
  hairLight: string;
  jerseyBase: string;
  jerseyShade: string;
  jerseyAccent: string;
  shortsBase: string;
  shortsShade: string;
  shoeSole: string;
}

export type PuppetSprite = HTMLCanvasElement | HTMLImageElement;

export interface BakedPuppetParts {
  pelvis: PuppetSprite;
  waist: PuppetSprite;
  body: PuppetSprite;
  neck: PuppetSprite;
  head: PuppetSprite;
  hairFront?: HTMLImageElement;
  hairBack?: HTMLImageElement;
  armL1: PuppetSprite;
  armL2: PuppetSprite;
  handL: PuppetSprite;
  armR1: PuppetSprite;
  armR2: PuppetSprite;
  handR: PuppetSprite;
  legL1: PuppetSprite;
  legL2: PuppetSprite;
  footL: PuppetSprite;
  legR1: PuppetSprite;
  legR2: PuppetSprite;
  footR: PuppetSprite;
}

const BASE_PATH = '/assets/the-spike-parts/spike19';
const RAW_IMAGES = new Map<string, HTMLImageElement>();
const LOADING_IMAGES = new Set<string>();
const BAKED_CACHE = new Map<string, BakedPuppetParts>();
// Two directions per character. Unmodified pieces are shared with the image cache.
const MAX_BAKED_CACHE = Object.keys(PUPPET_CHARACTER_REGISTRY).length * 2;
const DIMMED_PARTS = new WeakMap<HTMLImageElement, HTMLCanvasElement>();

export function clearPuppetSpriteCache(): void {
  BAKED_CACHE.clear();
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 200,
      parseInt(clean[1] + clean[1], 16) || 200,
      parseInt(clean[2] + clean[2], 16) || 200,
    ];
  }
  const num = parseInt(clean.slice(0, 6), 16);
  if (Number.isNaN(num)) return [200, 200, 200];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function darkenRgb(rgb: [number, number, number], factor: number): [number, number, number] {
  return [
    Math.round(rgb[0] * factor),
    Math.round(rgb[1] * factor),
    Math.round(rgb[2] * factor),
  ];
}

function ensureRawImage(relPath: string): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  const existing = RAW_IMAGES.get(relPath);
  if (existing && existing.complete && existing.naturalWidth > 0) {
    return existing;
  }
  if (LOADING_IMAGES.has(relPath)) return null;

  LOADING_IMAGES.add(relPath);
  const img = new Image();
  img.onload = () => {
    LOADING_IMAGES.delete(relPath);
    RAW_IMAGES.set(relPath, img);
  };
  img.onerror = () => {
    LOADING_IMAGES.delete(relPath);
  };
  img.src = `${BASE_PATH}/${relPath}`;
  return null;
}

export function preloadAllPuppetMasterAssets(): void {
  // Player outfits are requested only for visible characters.
  for (const piece of ['head', 'hand_l', 'hand_r', 'neck']) ensureRawImage(`shared/${piece}.png`);
}

function bakeSkin(
  img: HTMLImageElement,
  palette: PuppetPalette,
  isFar: boolean
): HTMLCanvasElement {
  const w = img.naturalWidth || 128;
  const h = img.naturalHeight || 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  const skinBase = parseHexRgb(isFar ? palette.skinShade : palette.skinBase);
  const skinShade = isFar
    ? darkenRgb(parseHexRgb(palette.skinShade), 0.9)
    : parseHexRgb(palette.skinShade);

  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    // Warm peach skin (The Spike skin is light peach ~ 255,228,204)
    if (r > 195 && g > 155 && b > 130 && r - b > 14 && r >= g && g >= b) {
      const k = Math.max(0, Math.min(1, (r - 220) / 35));
      d[i] = Math.round(skinShade[0] + (skinBase[0] - skinShade[0]) * k);
      d[i + 1] = Math.round(skinShade[1] + (skinBase[1] - skinShade[1]) * k);
      d[i + 2] = Math.round(skinShade[2] + (skinBase[2] - skinShade[2]) * k);
    }
  }
  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

// Full-colour pieces are authored at 3x resolution against the existing rig.
const OUTFIT_PARTS = {
  pelvis: 'pelvis', waist: 'waist', body: 'body',
  armL1: 'arm_l1', armL2: 'arm_l2', armR1: 'arm_r1', armR2: 'arm_r2',
  legL1: 'leg_l1', legL2: 'leg_l2', legR1: 'leg_r1', legR2: 'leg_r2',
  footL: 'foot_l', footR: 'foot_r',
} as const;

export function getBakedPuppetParts(opts: {
  mirrored: boolean;
  characterId: string;
  jerseyNumber: number;
  palette: PuppetPalette;
}): BakedPuppetParts | null {
  const characterId = resolveBaseCharacterId(opts.characterId);
  const { mirrored, jerseyNumber, palette: p } = opts;
  if (typeof document === 'undefined' || !Object.prototype.hasOwnProperty.call(PUPPET_CHARACTER_REGISTRY, characterId)) return null;
  const cacheKey = [characterId, mirrored, jerseyNumber, p.skinBase, p.skinShade].join('|');
  const cached = BAKED_CACHE.get(cacheKey);
  if (cached) return cached;
  const akira = characterId === 'akira';
  const front = akira ? ensureRawImage('akira/hair_f.png') : null;
  const back = akira ? ensureRawImage('akira/hair_b.png') : null;
  const images = Object.entries(OUTFIT_PARTS).map(([key, file]) =>
    [key, ensureRawImage(`${characterId}/${file}.png`)] as const);
  const head = ensureRawImage('shared/head.png');
  const neck = ensureRawImage('shared/neck.png');
  const left = ensureRawImage('shared/hand_l.png');
  const right = ensureRawImage('shared/hand_r.png');
  if (akira && (!front || !back)) return null;
  if (!head || !neck || !left || !right || images.some(([, img]) => !img)) return null;

  const parts = {} as Pick<BakedPuppetParts, keyof typeof OUTFIT_PARTS>;
  for (const [key, img] of images) {
    if (!img) return null;
    const dim = key.endsWith('R1') || key.endsWith('R2') || key === 'footR';
    const partKey = key as keyof typeof OUTFIT_PARTS;
    const existing = dim ? DIMMED_PARTS.get(img) : img;
    if (existing && key !== 'body') {
      parts[partKey] = existing;
      continue;
    }
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    if (dim) ctx.filter = 'brightness(82%)';
    ctx.drawImage(img, 0, 0);
    if (key === 'body' && !akira && characterId !== 'cn_nghiem') {
      ctx.translate(305, 172);
      if (mirrored) ctx.scale(-1, 1);
      ctx.font = '900 57px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = cutoutUniforms[characterId]?.[0] ?? '#222540';
      ctx.fillStyle = cutoutUniforms[characterId]?.[3] ?? '#fff';
      ctx.strokeText(String(jerseyNumber), 0, 0, 64);
      ctx.fillText(String(jerseyNumber), 0, 0, 64);
    } else if (key === 'body' && akira && mirrored) {
      // Counter-flip the printed number on Akira's chest, preserving the sash.
      ctx.save();
      ctx.translate(606, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(img, 287, 161, 32, 53, 287, 161, 32, 53);
      ctx.restore();
    }
    if (dim) DIMMED_PARTS.set(img, canvas);
    parts[partKey] = canvas;
  }
  const baked: BakedPuppetParts = {
    ...parts,
    hairFront: front ?? undefined,
    hairBack: back ?? undefined,
    head: bakeSkin(head, p, false),
    neck: bakeSkin(neck, p, false),
    handL: bakeSkin(left, p, false),
    handR: bakeSkin(right, p, true),
  };
  if (BAKED_CACHE.size >= MAX_BAKED_CACHE) {
    const oldest = BAKED_CACHE.keys().next().value;
    if (oldest) BAKED_CACHE.delete(oldest);
  }
  BAKED_CACHE.set(cacheKey, baked);
  return baked;
}
