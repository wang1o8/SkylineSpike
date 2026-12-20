import { spritePalette } from './spritePalette';
import type { CharacterRig } from './types';

type Atlas = HTMLCanvasElement;
const loaded = new Map<string, Atlas>();
const requests = new Map<string, Promise<Atlas | undefined>>();

export function loadSprite(id: string): Promise<Atlas | undefined> {
  if (
    !Object.hasOwn(spritePalette, id) ||
    typeof Image === 'undefined' ||
    typeof document === 'undefined'
  )
    return Promise.resolve(undefined);
  const pending = requests.get(id);
  if (pending) return pending;
  const image = new Image();
  image.src = '/assets/characters/' + id + '/layers.svg';
  const decoded =
    typeof image.decode === 'function'
      ? image.decode()
      : new Promise<void>((resolve, reject) => {
          image.onload = () => resolve();
          image.onerror = reject;
        });
  const job = decoded
    .then(() => {
      if (image.naturalWidth !== 1152 || image.naturalHeight !== 384) return;
      // Rasterize once so a match never parses vector paths on the draw loop.
      const atlas = document.createElement('canvas');
      atlas.width = 768;
      atlas.height = 256;
      const ctx = atlas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(image, 0, 0, atlas.width, atlas.height);
      loaded.set(id, atlas);
      return atlas;
    })
    .catch(() => undefined);
  requests.set(id, job);
  return job;
}

export function getSprite(id: string) {
  if (!requests.has(id) && Object.hasOwn(spritePalette, id)) void loadSprite(id);
  return loaded.get(id);
}

type Ctx = CanvasRenderingContext2D;
// Source units in the 192 x 64 atlas. Facial layers share the same chin anchor.
function layer(ctx: Ctx, atlas: Atlas, x: number, y = 0) {
  ctx.drawImage(atlas, x * 4, y * 4, 128, 128, -16, -24, 32, 32);
}

export function drawBackLocks(
  ctx: Ctx,
  atlas: Atlas,
  x: number,
  y: number,
  angle: number,
  sway: number,
  court = false,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (court) ctx.scale(.72,.78);
  ctx.translate(0, -13);
  ctx.rotate(Math.max(-0.34, Math.min(0.34, sway)));
  ctx.drawImage(atlas, 0, 0, 256, 256, -32, -11, 64, 64);
  ctx.restore();
}

export function drawSpriteHead(
  ctx: Ctx, atlas: Atlas, rig: CharacterRig, sway: number, portrait: boolean,
) {
  if (portrait) paintFace(ctx, atlas, rig);
  else layer(ctx, atlas, 128, 32);
  paintFringe(ctx, atlas, sway);
}

function paintFace(ctx: Ctx, atlas: Atlas, rig: CharacterRig) {
  layer(ctx, atlas, 64);
  const expression = rig.expression;
  const happy = expression === 'happy';
  const surprised = expression === 'shocked';
  ctx.save();
  ctx.translate(0, -7.5);
  ctx.scale(1, surprised ? 1.2 : expression === 'focused' ? 0.82 : 1);
  ctx.translate(0, 7.5);
  layer(ctx, atlas, 96, rig.isBlinking || happy ? 32 : 0);
  ctx.restore();
  ctx.beginPath();
  if (surprised || expression === 'effort') {
    ctx.ellipse(2.55, -2.85, 1.25, 0.94, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#8b3642';
    ctx.fill();
  } else {
    ctx.moveTo(0.6, -3.2);
    ctx.quadraticCurveTo(2.3, happy ? -1.1 : expression === 'determined' ? -2.5 : -3.45, 4, -3.35);
    ctx.strokeStyle = '#802f3c';
    ctx.lineWidth = 0.48;
    ctx.stroke();
  }
}

function paintFringe(ctx: Ctx, atlas: Atlas, sway: number) {
  ctx.save();
  ctx.translate(0, -16);
  ctx.rotate(Math.max(-0.1, Math.min(0.1, sway)));
  ctx.translate(0, 16);
  layer(ctx, atlas, 128);
  ctx.restore();
  layer(ctx, atlas, 160);
}

export function drawUniformPanel(ctx: Ctx, atlas: Atlas, shift: number, y: number, sway: number) {
  ctx.save();
  ctx.translate(shift, y);
  ctx.transform(1, 0, Math.max(-0.06, Math.min(0.06, sway * 0.18)), 1, 0, 0);
  ctx.drawImage(atlas, 256, 128, 128, 128, -16, 0, 32, 32);
  ctx.restore();
}
