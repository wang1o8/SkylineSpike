import { getSprite } from './characterSprites';
import { getArtStyle } from './artStyle';
import { drawCharacter, drawCharacterPortrait } from './characterRenderer';
import { REVEAL_CONFIG } from './gachaRevealConfig';
import type { CharacterData, CharacterRarity, CharacterRig, PoseName } from './types';

// Offscreen sprite caches & procedural Canvas 2D helpers for Gacha Reveal.
// Mobile-optimized: zero ctx.shadowBlur, pre-rendered offscreen glow/sunburst/dust sprites,
// globalCompositeOperation = 'lighter' for additive light, and particle pool strictly <= 150.

interface RevealParticle {
  active: boolean;
  kind: 'dust' | 'spark' | 'shard' | 'ring';
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  size: number;
  rot: number;
  vRot: number;
  age: number;
  life: number;
  color: string;
  alpha: number;
}

interface CrackSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
}

export class GachaRevealCanvasState {
  public particles: RevealParticle[] = [];
  public glassCracks: CrackSegment[] = [];
  public floorCracks: CrackSegment[] = [];
  public activeCount = 0;

  // One-shot cue flags per stage instance (prevent double-triggering audio/particles)
  public swoopFired = false;
  public silenceFired = false;
  public impactFired = false;
  public shatterFired = false;
  public landingBurstFired = false;
  public revealChimeFired = false;
  public starsFiredCount = 0;

  // Shake state
  public shakeTimeLeft = 0;
  public shakeDuration = 0;
  public shakeAmp = 0;

  constructor() {
    for (let i = 0; i < REVEAL_CONFIG.maxParticles; i++) {
      this.particles.push({
        active: false,
        kind: 'spark',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        gravity: 0,
        size: 6,
        rot: 0,
        vRot: 0,
        age: 0,
        life: 1,
        color: '#FFFFFF',
        alpha: 1,
      });
    }
  }

  public resetForStage(): void {
    for (let i = 0; i < this.particles.length; i++) {
      this.particles[i].active = false;
    }
    this.activeCount = 0;
    this.glassCracks.length = 0;
    this.floorCracks.length = 0;
    this.swoopFired = false;
    this.silenceFired = false;
    this.impactFired = false;
    this.shatterFired = false;
    this.landingBurstFired = false;
    this.revealChimeFired = false;
    this.starsFiredCount = 0;
    this.shakeTimeLeft = 0;
    this.shakeDuration = 0;
    this.shakeAmp = 0;
  }

  public triggerShake(ampPx: number, durationMs: number): void {
    if (ampPx <= 0 || durationMs <= 0) return;
    this.shakeAmp = ampPx;
    this.shakeDuration = durationMs / 1000;
    this.shakeTimeLeft = this.shakeDuration;
  }

  public spawnParticle(p: Omit<RevealParticle, 'active' | 'age'>): void {
    if (this.activeCount >= REVEAL_CONFIG.maxParticles) return;
    for (let i = 0; i < this.particles.length; i++) {
      const slot = this.particles[i];
      if (!slot.active) {
        slot.active = true;
        slot.kind = p.kind;
        slot.x = p.x;
        slot.y = p.y;
        slot.vx = p.vx;
        slot.vy = p.vy;
        slot.gravity = p.gravity;
        slot.size = p.size;
        slot.rot = p.rot;
        slot.vRot = p.vRot;
        slot.age = 0;
        slot.life = Math.max(0.05, p.life);
        slot.color = p.color;
        slot.alpha = p.alpha;
        this.activeCount++;
        return;
      }
    }
  }

  public update(dt: number): void {
    if (this.shakeTimeLeft > 0) {
      this.shakeTimeLeft = Math.max(0, this.shakeTimeLeft - dt);
    }
    let alive = 0;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vRot * dt;
      alive++;
    }
    this.activeCount = alive;
  }

  public buildFloorCracks(cx: number, groundY: number, scale: number, branches: number): void {
    this.floorCracks.length = 0;
    for (let i = 0; i < branches; i++) {
      const angle = ((i / Math.max(1, branches - 1)) - 0.5) * Math.PI * 0.92;
      let px = cx;
      let py = groundY;
      const steps = 3;
      for (let s = 0; s < steps; s++) {
        const len = (18 + ((i * 19 + s * 13) % 24)) * scale;
        const jitter = Math.sin(i * 4.1 + s * 2.7) * 0.25;
        const nx = px + Math.cos(angle + jitter) * len * 1.35;
        const ny = py + Math.sin(angle + jitter) * len * 0.28 + 3 * scale;
        this.floorCracks.push({
          x1: px,
          y1: py,
          x2: nx,
          y2: ny,
          width: Math.max(1.2, (3.0 - s * 0.7) * scale),
        });
        px = nx;
        py = ny;
      }
    }
  }

  public buildScreenGlassCracks(originX: number, originY: number, w: number, h: number, rays: number): void {
    this.glassCracks.length = 0;
    const maxR = Math.hypot(w, h) * 0.85;
    for (let i = 0; i < rays; i++) {
      const baseAngle = (Math.PI * 2 * i) / rays + Math.sin(i * 3.7) * 0.14;
      let px = originX;
      let py = originY;
      const segs = 5;
      for (let s = 0; s < segs; s++) {
        const stepR = (maxR / segs) * (0.65 + ((i * 7 + s * 11) % 7) * 0.08);
        const bend = Math.sin(i * 2.3 + s * 3.1) * 0.18;
        const nx = px + Math.cos(baseAngle + bend) * stepR;
        const ny = py + Math.sin(baseAngle + bend) * stepR;
        this.glassCracks.push({
          x1: px,
          y1: py,
          x2: nx,
          y2: ny,
          width: Math.max(1.0, 3.6 - s * 0.58),
        });
        // Secondary spiderweb fracture forks
        if (s >= 1 && s <= 3 && (i + s) % 2 === 0) {
          const forkAng = baseAngle + ((s % 2 === 0 ? 1 : -1) * 0.55);
          const forkLen = stepR * 0.55;
          this.glassCracks.push({
            x1: nx,
            y1: ny,
            x2: nx + Math.cos(forkAng) * forkLen,
            y2: ny + Math.sin(forkAng) * forkLen,
            width: Math.max(0.8, 1.8 - s * 0.25),
          });
        }
        px = nx;
        py = ny;
      }
    }
  }
}

// ============================================================================
// Offscreen Sprite Caches (zero shadowBlur!)
// ============================================================================

const glowOrbCache = new Map<string, HTMLCanvasElement>();
const sunburstCache = new Map<string, HTMLCanvasElement>();
const sparkleCache = new Map<string, HTMLCanvasElement>();
let dustSpriteCache: HTMLCanvasElement | null = null;
let charScratchCanvas: HTMLCanvasElement | null = null;
let silScratchCanvas: HTMLCanvasElement | null = null;

function createOffscreen(w: number, h: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function getGlowOrbSprite(hexColor: string): HTMLCanvasElement | null {
  const cached = glowOrbCache.get(hexColor);
  if (cached) return cached;
  const c = createOffscreen(128, 128);
  if (!c) return null;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(0.28, hexColor);
  g.addColorStop(0.65, hexToRgba(hexColor, 0.28));
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  glowOrbCache.set(hexColor, c);
  return c;
}

export function getDustSprite(): HTMLCanvasElement | null {
  if (dustSpriteCache) return dustSpriteCache;
  const c = createOffscreen(64, 64);
  if (!c) return null;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255, 247, 232, 0.85)');
  g.addColorStop(0.55, 'rgba(232, 214, 188, 0.42)');
  g.addColorStop(1, 'rgba(232, 214, 188, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  dustSpriteCache = c;
  return c;
}

export function getSparkleSprite(hexColor: string): HTMLCanvasElement | null {
  const cached = sparkleCache.get(hexColor);
  if (cached) return cached;
  const c = createOffscreen(48, 48);
  if (!c) return null;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  const g = ctx.createRadialGradient(24, 24, 1, 24, 24, 20);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(0.35, hexColor);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 48, 48);

  // Crisp 4-point star core
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(24, 4);
  ctx.lineTo(27, 21);
  ctx.lineTo(44, 24);
  ctx.lineTo(27, 27);
  ctx.lineTo(24, 44);
  ctx.lineTo(21, 27);
  ctx.lineTo(4, 24);
  ctx.lineTo(21, 21);
  ctx.closePath();
  ctx.fill();

  sparkleCache.set(hexColor, c);
  return c;
}

export function getSunburstSprite(rarity: CharacterRarity): HTMLCanvasElement | null {
  const cfg = REVEAL_CONFIG.rarities[rarity];
  const key = `${rarity}_${cfg.reveal.rayCount}`;
  const cached = sunburstCache.get(key);
  if (cached) return cached;

  const size = 512;
  const half = size / 2;
  const c = createOffscreen(size, size);
  if (!c) return null;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  const rays = cfg.reveal.rayCount;
  const { core, glow, trail } = cfg.palette;

  for (let i = 0; i < rays; i++) {
    const a0 = (Math.PI * 2 * i) / rays;
    const span = (Math.PI / rays) * (i % 2 === 0 ? 0.85 : 0.56);
    const midA = a0 + span * 0.5;

    const grad = ctx.createRadialGradient(half, half, 4, half, half, half);
    grad.addColorStop(0, i % 2 === 0 ? hexToRgba(core, 0.72) : hexToRgba(trail, 0.45));
    grad.addColorStop(0.35, hexToRgba(i % 2 === 0 ? glow : trail, 0.34));
    grad.addColorStop(0.75, hexToRgba(glow, 0.1));
    grad.addColorStop(1, 'rgba(0,0,0,0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(half, half);
    ctx.lineTo(half + Math.cos(a0) * half, half + Math.sin(a0) * half);
    ctx.quadraticCurveTo(
      half + Math.cos(midA) * (half * 1.04),
      half + Math.sin(midA) * (half * 1.04),
      half + Math.cos(a0 + span) * half,
      half + Math.sin(a0 + span) * half
    );
    ctx.closePath();
    ctx.fill();
  }

  sunburstCache.set(key, c);
  return c;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(255,255,255,${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

/**
 * Renders a character either in full color or as a 100% opaque #0B0E1F dark silhouette
 * tinted via 'source-in' on a dynamically sized offscreen buffer (+20% margins on all sides
 * so raised hands and long hair are never clipped), surrounded by a 2.5px rarity rim light.
 */
export function drawRevealCharacterWithSilhouette(
  ctx: CanvasRenderingContext2D,
  rig: CharacterRig,
  data: CharacterData,
  cx: number,
  groundY: number,
  charScale: number,
  facing: 1 | -1,
  silhouetteAmount: number, // >0 renders 100% solid #0B0E1F dark silhouette
  whiteFlashMix: number, // brief 1-2 frame snap accent only
  rimColor?: string,
  backlightColor?: string
): void {
  const sil = Math.max(0, Math.min(1, silhouetteAmount));
  const flash = Math.max(0, Math.min(1, whiteFlashMix));

  // Full-color character direct render when silhouette is off
  if (sil <= 0.01 && !backlightColor) {
    ctx.save();
    ctx.translate(cx, groundY);
    ctx.scale(charScale, charScale);
    drawCharacter(ctx, rig, rig.blendPose, data, {
      detailLevel: 'portrait',
      x: 0,
      y: 0,
      facing,
      skipFloorReflection: true,
    });
    ctx.restore();
    return;
  }

  // Dynamic offscreen buffer covering full scaled character + >=20% margin on every side
  // (including raised jumping arms and long flowing hair)
  const scaleMult = Math.max(0.75, charScale);
  const bufCssW = Math.ceil(240 * scaleMult);
  const bufCssH = Math.ceil(252 * scaleMult);
  const anchorX = bufCssW * 0.5;
  const anchorY = bufCssH * 0.85;

  const scratchDpr =
    typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
  const rawPxW = Math.ceil(bufCssW * scratchDpr);
  const rawPxH = Math.ceil(bufCssH * scratchDpr);
  const clampRatio = Math.min(1, 1600 / Math.max(rawPxW, rawPxH));
  const bufPxW = Math.max(128, Math.round(rawPxW * clampRatio));
  const bufPxH = Math.max(128, Math.round(rawPxH * clampRatio));
  const effScaleX = bufPxW / bufCssW;
  const effScaleY = bufPxH / bufCssH;

  if (typeof document !== 'undefined') {
    if (!charScratchCanvas) charScratchCanvas = document.createElement('canvas');
    if (!silScratchCanvas) silScratchCanvas = document.createElement('canvas');
  }
  const scratch = charScratchCanvas;
  const silCanvas = silScratchCanvas;
  if (!scratch || !silCanvas) {
    ctx.save();
    ctx.translate(cx, groundY);
    ctx.scale(charScale, charScale);
    drawCharacter(ctx, rig, rig.blendPose, data, { x: 0, y: 0, facing, skipFloorReflection: true });
    ctx.restore();
    return;
  }

  if (scratch.width !== bufPxW || scratch.height !== bufPxH) {
    scratch.width = bufPxW;
    scratch.height = bufPxH;
  }
  if (silCanvas.width !== bufPxW || silCanvas.height !== bufPxH) {
    silCanvas.width = bufPxW;
    silCanvas.height = bufPxH;
  }

  const sctx = scratch.getContext('2d');
  const rctx = silCanvas.getContext('2d');
  if (!sctx || !rctx) return;

  // Render crisp character sprite into charScratchCanvas (without floor reflection)
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  sctx.clearRect(0, 0, bufPxW, bufPxH);
  sctx.save();
  sctx.scale(effScaleX, effScaleY);
  sctx.translate(anchorX, anchorY);
  sctx.scale(charScale, charScale);
  drawCharacter(sctx, rig, rig.blendPose, data, {
    detailLevel: 'portrait',
    x: 0,
    y: 0,
    facing,
    drawGroundShadow: false,
    skipFloorReflection: true,
  });
  sctx.restore();

  // Optional backlight orb strictly behind S+ jumping silhouette
  if (backlightColor && sil > 0.01) {
    const auraOrb = getGlowOrbSprite(backlightColor);
    if (auraOrb) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.55;
      const orbSize = 230 * charScale;
      ctx.drawImage(
        auraOrb,
        cx - orbSize * 0.5,
        groundY - 90 * charScale - orbSize * 0.5,
        orbSize,
        orbSize
      );
      ctx.restore();
    }
  }

  // 100% opaque dark silhouette (#0B0E1F) via 'source-in' + 2.5px rarity-colored rim light
  if (sil > 0.01) {
    const edgeColor = rimColor || backlightColor || '#A9D8F0';

    // Step 1: Create rim-colored mask using 'source-in'
    rctx.setTransform(1, 0, 0, 1, 0, 0);
    rctx.globalCompositeOperation = 'source-over';
    rctx.clearRect(0, 0, bufPxW, bufPxH);
    rctx.drawImage(scratch, 0, 0);
    rctx.globalCompositeOperation = 'source-in';
    rctx.fillStyle = edgeColor;
    rctx.fillRect(0, 0, bufPxW, bufPxH);
    rctx.globalCompositeOperation = 'source-over';

    // Draw 2.5px radial outline behind the dark silhouette so shape reads cleanly on bright halos
    const rimRadius = 2.5;
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 0.92;
    for (let i = 0; i < 8; i++) {
      const ang = (Math.PI * 2 * i) / 8;
      const ox = Math.cos(ang) * rimRadius;
      const oy = Math.sin(ang) * rimRadius;
      ctx.drawImage(
        silCanvas,
        0,
        0,
        bufPxW,
        bufPxH,
        cx - anchorX + ox,
        groundY - anchorY + oy,
        bufCssW,
        bufCssH
      );
    }
    ctx.restore();

    // Step 2: Re-tint mask via 'source-in' to solid #0B0E1F at 100% opacity and stamp on top
    rctx.globalCompositeOperation = 'source-in';
    rctx.fillStyle = '#0B0E1F';
    rctx.fillRect(0, 0, bufPxW, bufPxH);
    rctx.globalCompositeOperation = 'source-over';

    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.drawImage(
      silCanvas,
      0,
      0,
      bufPxW,
      bufPxH,
      cx - anchorX,
      groundY - anchorY,
      bufCssW,
      bufCssH
    );
    ctx.restore();
    return;
  }

  // Full color fallback (with optional <=1-2 frame snap edge highlight only)
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.drawImage(
    scratch,
    0,
    0,
    bufPxW,
    bufPxH,
    cx - anchorX,
    groundY - anchorY,
    bufCssW,
    bufCssH
  );
  if (flash > 0.05) {
    rctx.setTransform(1, 0, 0, 1, 0, 0);
    rctx.globalCompositeOperation = 'source-over';
    rctx.clearRect(0, 0, bufPxW, bufPxH);
    rctx.drawImage(scratch, 0, 0);
    rctx.globalCompositeOperation = 'source-in';
    rctx.fillStyle = '#FFFFFF';
    rctx.fillRect(0, 0, bufPxW, bufPxH);
    rctx.globalCompositeOperation = 'source-over';

    ctx.globalAlpha = Math.min(0.45, flash * 0.45);
    ctx.drawImage(
      silCanvas,
      0,
      0,
      bufPxW,
      bufPxH,
      cx - anchorX,
      groundY - anchorY,
      bufCssW,
      bufCssH
    );
  }
  ctx.restore();
}

export function drawProceduralVolleyball(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rot: number,
  tintColor: string
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);

  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = '#FFF7E9';
  ctx.fill();

  ctx.save();
  ctx.clip();
  ctx.fillStyle = tintColor;
  ctx.beginPath();
  ctx.arc(-radius * 0.55, -radius * 0.35, radius * 0.95, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#F4C96B';
  ctx.beginPath();
  ctx.arc(radius * 0.6, radius * 0.48, radius * 0.9, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#FFF7E9';
  ctx.lineWidth = Math.max(1.5, radius * 0.11);
  ctx.beginPath();
  ctx.moveTo(-radius, radius * 0.15);
  ctx.quadraticCurveTo(0, -radius * 0.25, radius, radius * 0.2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-radius * 0.35, -radius);
  ctx.quadraticCurveTo(radius * 0.2, 0, -radius * 0.25, radius);
  ctx.stroke();
  ctx.restore();

  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.strokeStyle = '#26334B';
  ctx.lineWidth = Math.max(1.8, radius * 0.1);
  ctx.stroke();

  ctx.restore();
}

export function drawCourtStageFloor(
  ctx: CanvasRenderingContext2D,
  cssW: number,
  cssH: number,
  groundY: number,
  lineGlowAlpha: number,
  glowColor: string,
  darkness: number
): void {
  // Subtle perspective hardwood floor strip at bottom
  const floorGrad = ctx.createLinearGradient(0, groundY - 18, 0, cssH);
  floorGrad.addColorStop(0, '#3C2A24');
  floorGrad.addColorStop(0.22, '#5D3C2A');
  floorGrad.addColorStop(1, '#261816');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, groundY - 18, cssW, cssH - groundY + 18);

  if (darkness > 0.01) {
    ctx.fillStyle = `rgba(6, 8, 16, ${Math.min(0.88, darkness)})`;
    ctx.fillRect(0, groundY - 18, cssW, cssH - groundY + 18);
  }

  // Court horizon & attack lines
  const baseLineAlpha = Math.max(0.14, 0.35 - darkness * 0.22);
  ctx.strokeStyle = `rgba(255, 247, 233, ${baseLineAlpha})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, groundY - 18);
  ctx.lineTo(cssW, groundY - 18);
  ctx.moveTo(cssW * 0.08, groundY + 10);
  ctx.lineTo(cssW * 0.92, groundY + 10);
  ctx.moveTo(cssW * 0.22, groundY - 18);
  ctx.lineTo(cssW * 0.05, cssH);
  ctx.moveTo(cssW * 0.78, groundY - 18);
  ctx.lineTo(cssW * 0.95, cssH);
  ctx.stroke();

  // S / S+ illuminated court lines on impact
  if (lineGlowAlpha > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = glowColor;
    ctx.globalAlpha = lineGlowAlpha;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, groundY - 18);
    ctx.lineTo(cssW, groundY - 18);
    ctx.moveTo(cssW * 0.08, groundY + 10);
    ctx.lineTo(cssW * 0.92, groundY + 10);
    ctx.moveTo(cssW * 0.22, groundY - 18);
    ctx.lineTo(cssW * 0.05, cssH);
    ctx.moveTo(cssW * 0.78, groundY - 18);
    ctx.lineTo(cssW * 0.95, cssH);
    ctx.stroke();
    ctx.restore();
  }
}

export function renderParticles(
  ctx: CanvasRenderingContext2D,
  state: GachaRevealCanvasState
): void {
  const dust = getDustSprite();
  for (let i = 0; i < state.particles.length; i++) {
    const p = state.particles[i];
    if (!p.active) continue;
    const lifeT = p.age / p.life;
    const fade = Math.max(0, 1 - lifeT);

    if (p.kind === 'dust') {
      if (dust) {
        ctx.save();
        ctx.globalAlpha = fade * p.alpha * 0.78;
        const r = p.size * (0.7 + lifeT * 0.9);
        ctx.drawImage(dust, p.x - r, p.y - r, r * 2, r * 2);
        ctx.restore();
      }
    } else if (p.kind === 'ring') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = fade * p.alpha;
      ctx.lineWidth = Math.max(1.2, (1 - lifeT) * 7);
      const rx = p.size * (0.25 + lifeT * 1.45);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx, rx * 0.24, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (p.kind === 'shard') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = Math.max(0, 1 - lifeT * 0.85) * p.alpha;
      ctx.fillStyle = p.color;
      const sz = p.size;
      ctx.beginPath();
      ctx.moveTo(-sz, -sz * 0.45);
      ctx.lineTo(sz * 0.85, -sz * 0.75);
      ctx.lineTo(sz * 0.55, sz * 0.8);
      ctx.lineTo(-sz * 0.5, sz * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    } else {
      const sp = getSparkleSprite(p.color);
      if (sp) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = fade * p.alpha;
        const r = p.size * (1 - lifeT * 0.35);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.drawImage(sp, -r, -r, r * 2, r * 2);
        ctx.restore();
      }
    }
  }
}

/**
 * Draws a dramatic 12-degree diagonal Cut-In Banner sweeping across the screen for S+ impacts.
 */
export function drawSPlusCutInBanner(
  ctx: CanvasRenderingContext2D,
  cssW: number,
  cssH: number,
  character: CharacterData,
  localTime: number,
  sweepSec: number,
  holdSec: number,
  tiltDeg: number
): void {
  const total = sweepSec + holdSec + 0.16;
  if (localTime < 0 || localTime > total) return;

  const sweepT = Math.min(1, localTime / Math.max(0.05, sweepSec));
  const easeSweep = 1 - Math.pow(1 - sweepT, 3);
  const exitT =
    localTime > sweepSec + holdSec
      ? Math.min(1, (localTime - sweepSec - holdSec) / 0.16)
      : 0;
  const alpha = 1 - exitT;

  const rad = (-tiltDeg * Math.PI) / 180;
  const bannerH = Math.min(138, cssH * 0.25);
  const offsetX = -cssW * (1 - easeSweep) * 0.92 + exitT * cssW * 0.7;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cssW * 0.5 + offsetX, cssH * 0.46);
  ctx.rotate(rad);

  // Dark crimson-navy cut-in slash strip
  const stripW = cssW * 1.35;
  const grad = ctx.createLinearGradient(-stripW * 0.5, 0, stripW * 0.5, 0);
  grad.addColorStop(0, '#1B0D22');
  grad.addColorStop(0.45, '#59163A');
  grad.addColorStop(0.82, '#8F214E');
  grad.addColorStop(1, '#F4C96B');
  ctx.fillStyle = grad;
  ctx.fillRect(-stripW * 0.5, -bannerH * 0.5, stripW, bannerH);

  // Top & bottom glowing gold borders
  ctx.fillStyle = '#F4C96B';
  ctx.fillRect(-stripW * 0.5, -bannerH * 0.5 - 3, stripW, 4);
  ctx.fillRect(-stripW * 0.5, bannerH * 0.5 - 1, stripW, 4);

  // Character portrait inset on the left-center of the cut-in strip
  const pSize = bannerH * 0.88;
  const px = -cssW * 0.22;
  const py = -pSize * 0.5;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(px, py, pSize, pSize, 14);
  ctx.clip();
  const portCanvas = getCutInPortraitCanvas(character, Math.round(pSize * 1.5));
  if (portCanvas) {
    ctx.drawImage(portCanvas, px, py, pSize, pSize);
  }
  ctx.restore();
  ctx.strokeStyle = '#FFF3F7';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(px, py, pSize, pSize, 14);
  ctx.stroke();

  // Giant S+ Badge & Name Typography
  ctx.fillStyle = '#FFE89E';
  ctx.font = `900 ${Math.round(bannerH * 0.46)}px Outfit, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('S+', px + pSize + 22, -bannerH * 0.12);

  ctx.fillStyle = '#FFF7E9';
  ctx.font = `900 ${Math.round(bannerH * 0.27)}px Outfit, sans-serif`;
  ctx.fillText(character.name.toUpperCase(), px + pSize + 24, bannerH * 0.22);

  ctx.fillStyle = '#FF94B4';
  ctx.font = `700 ${Math.round(bannerH * 0.13)}px Outfit, sans-serif`;
  ctx.fillText(
    `${character.title} · ${character.schoolName ?? 'Hinatazaka'}`,
    px + pSize + 104,
    -bannerH * 0.12
  );

  ctx.restore();
}

const cutInPortraitCache = new Map<string, HTMLCanvasElement>();

function getCutInPortraitCanvas(character: CharacterData, pxSize: number): HTMLCanvasElement | null {
  const style = getArtStyle();
  const key = `${character.id}_${style}_${pxSize}_${getSprite(character.id) ? 1 : 0}`;
  const cached = cutInPortraitCache.get(key);
  if (cached) return cached;
  const c = createOffscreen(pxSize, pxSize);
  if (!c) return null;
  const octx = c.getContext('2d');
  if (!octx) return null;
  drawCharacterPortrait(octx, character, pxSize, pxSize, 'determined', style);
  cutInPortraitCache.set(key, c);
  return c;
}

export function getRevealPoseForRarity(rarity: CharacterRarity): PoseName {
  if (rarity === 'SS' || rarity === 'S+') return 'skill_impact';
  if (rarity === 'S') return 'win';
  return 'reveal_cool';
}

/**
 * WuWa × ZZZ Resonance Warp Tunnel + Rarity Fake-Out Surge:
 * Draws converging additive warp streaks toward center (cx, cy).
 * For S+ / SS pulls, begins in violet S-rank resonance then violently cracks & shifts into
 * radiant Gold (S+) or Prismatic Rainbow (SS) past the fake-out threshold!
 */
export function drawResonanceWarpTunnel(
  ctx: CanvasRenderingContext2D,
  cssW: number,
  cssH: number,
  t: number,
  durationSec: number,
  rarity: CharacterRarity
): void {
  const u = Math.max(0, Math.min(1, t / Math.max(0.2, durationSec)));
  const cx = cssW * 0.5;
  const cy = cssH * 0.48;
  const maxR = Math.hypot(cssW, cssH) * 0.68;

  const isFakeOutTier = rarity === 'S+' || rarity === 'SS';
  const fakeOutSplit = 0.48;
  const postFakeOut = !isFakeOutTier || u >= fakeOutSplit;

  let primary = '#38BDF8';
  let secondary = '#A78BFA';
  if (isFakeOutTier && !postFakeOut) {
    primary = '#A78BFA';
    secondary = '#6366F1';
  } else if (rarity === 'SS') {
    primary = '#F472B6';
    secondary = '#FBBF24';
  } else if (rarity === 'S+') {
    primary = '#FBBF24';
    secondary = '#FB923C';
  } else if (rarity === 'S') {
    primary = '#C084FC';
    secondary = '#818CF8';
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 1. Converging radial warp streaks
  const streakCount = rarity === 'SS' || rarity === 'S+' ? 44 : 28;
  for (let i = 0; i < streakCount; i++) {
    const ang = (i / streakCount) * Math.PI * 2 + u * (postFakeOut ? 0.55 : 0.25);
    const phase = (u * 2.8 + (i * 0.37) % 1) % 1;
    const rOuter = maxR * (1 - phase * 0.62);
    const rInner = Math.max(24, rOuter - (90 + (i % 4) * 38));
    ctx.strokeStyle =
      rarity === 'SS' && postFakeOut && i % 3 === 0
        ? '#38BDF8'
        : i % 2 === 0
          ? primary
          : secondary;
    ctx.lineWidth = i % 3 === 0 ? 2.6 : 1.35;
    ctx.globalAlpha = (1 - Math.abs(phase - 0.5) * 1.8) * (postFakeOut ? 0.58 : 0.38);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * rOuter, cy + Math.sin(ang) * rOuter);
    ctx.lineTo(cx + Math.cos(ang) * rInner, cy + Math.sin(ang) * rInner);
    ctx.stroke();
  }

  // 2. Fake-Out upgrade shockwave ring right as Violet snaps into Gold (S+) / Prismatic (SS)!
  if (isFakeOutTier && u >= fakeOutSplit && u < fakeOutSplit + 0.22) {
    const burstU = (u - fakeOutSplit) / 0.22;
    const ringR = 26 + burstU * Math.min(cssW, cssH) * 0.55;
    ctx.strokeStyle = rarity === 'SS' ? '#F472B6' : '#FDE047';
    ctx.lineWidth = Math.max(2, (1 - burstU) * 16);
    ctx.globalAlpha = (1 - burstU) * 0.85;
    ctx.beginPath();
    ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}
