// Zero-GC 256-slot Additive Multi-Emitter Engine + The-Spike-style Bezier Animation Curves.
// Implements staggered 4-layer bursts (Flash 0.08s -> Ring/Swirl 0.22s -> Stretched Rays 0.28s -> Embers/Crack 0.6s)
// with 3-point color lifecycle (startColor -> midColor -> endColor) and velocity-stretched orientation.

import { lerpHexColor } from '../vfxShapes';
import {
  drawAdditiveMaskSprite,
  type AdditiveMaskKey,
} from './additiveVfxAtlas';

export type AdditiveCurveId =
  | 'easeOutExpo'
  | 'easeOutQuart'
  | 'bezierImpactBurst'
  | 'linear';

export interface AdditiveThreeColorPalette {
  startColor: string; // Hot inner birth color (usually warm white or bright core)
  midColor: string; // Vivid elemental color
  endColor: string; // Deep trailing color
}

interface AdditiveParticleSlot {
  active: boolean;
  layer: 'back' | 'front';
  mask: AdditiveMaskKey;
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  gravity: number;
  delay: number;
  age: number;
  life: number;
  sizeStart: number;
  sizeEnd: number;
  squashX: number;
  squashY: number;
  rotation: number;
  rotSpeed: number;
  orientToVelocity: boolean;
  velocityStretch: number;
  alphaMax: number;
  additive: boolean;
  hotCoreBoost: number;
  curve: AdditiveCurveId;
  startColor: string;
  midColor: string;
  endColor: string;
}

export interface EmitAdditiveParticleOpts {
  layer?: 'back' | 'front';
  mask: AdditiveMaskKey;
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  drag?: number;
  gravity?: number;
  delay?: number;
  life: number;
  sizeStart: number;
  sizeEnd: number;
  squashX?: number;
  squashY?: number;
  rotation?: number;
  rotSpeed?: number;
  orientToVelocity?: boolean;
  velocityStretch?: number;
  alphaMax?: number;
  additive?: boolean;
  hotCoreBoost?: number;
  curve?: AdditiveCurveId;
  startColor: string;
  midColor: string;
  endColor: string;
}

export const ADDITIVE_POOL_CAPACITY = 256;

// ============================================================================
// Animation Curves (Inspired by The Spike's ACRV Bezier curves)
// ============================================================================

export function easeOutExpo(t: number): number {
  const u = Math.max(0, Math.min(1, t));
  return u >= 1 ? 1 : 1 - Math.pow(2, -10 * u);
}

export function easeOutQuart(t: number): number {
  const u = Math.max(0, Math.min(1, t));
  const inv = 1 - u;
  return 1 - inv * inv * inv * inv;
}

/**
 * Explosive burst curve: expands ~78% within the first 3 frames (~18% of lifetime)
 * then sharply decelerates into a dramatic hang (cubic Bezier P1=(0.08, 0.96), P2=(0.2, 1.0)).
 */
export function bezierImpactBurst(t: number): number {
  const u = Math.max(0, Math.min(1, t));
  const inv = 1 - u;
  // Cubic Bezier Y(u) with y0=0, y1=0.98, y2=1.0, y3=1.0
  return 3 * inv * inv * u * 0.98 + 3 * inv * u * u * 1.0 + u * u * u;
}

/**
 * Alpha envelope: snappy 1-frame rise, strong sustain, smooth exponential fade-out.
 */
export function evaluateAdditiveAlpha(t: number): number {
  const u = Math.max(0, Math.min(1, t));
  if (u < 0.08) return u / 0.08;
  const fade = (u - 0.08) / 0.92;
  return Math.max(0, (1 - fade) * (1 - fade * 0.45));
}

export function evaluateAdditiveCurve(curve: AdditiveCurveId, t: number): number {
  switch (curve) {
    case 'easeOutExpo':
      return easeOutExpo(t);
    case 'easeOutQuart':
      return easeOutQuart(t);
    case 'bezierImpactBurst':
      return bezierImpactBurst(t);
    default:
      return Math.max(0, Math.min(1, t));
  }
}

/**
 * Evaluates a 3-color ramp: startColor (t=0) -> midColor (t=0.45) -> endColor (t=1).
 */
export function sampleThreeColorRamp(
  startColor: string,
  midColor: string,
  endColor: string,
  t: number
): string {
  const u = Math.max(0, Math.min(1, t));
  if (u <= 0.45) {
    return lerpHexColor(startColor, midColor, u / 0.45);
  }
  return lerpHexColor(midColor, endColor, (u - 0.45) / 0.55);
}

/**
 * Builds a high-contrast 3-color additive ramp from a base elemental color.
 */
export function makeElementalPalette(
  primaryColor: string,
  secondaryColor?: string,
  coreColor: string = '#FFFDF5'
): AdditiveThreeColorPalette {
  return {
    startColor: coreColor,
    midColor: primaryColor,
    endColor: secondaryColor ?? primaryColor,
  };
}

function createEmptySlot(): AdditiveParticleSlot {
  return {
    active: false,
    layer: 'front',
    mask: 'glow_hot',
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    drag: 0.92,
    gravity: 0,
    delay: 0,
    age: 0,
    life: 0.2,
    sizeStart: 10,
    sizeEnd: 30,
    squashX: 1,
    squashY: 1,
    rotation: 0,
    rotSpeed: 0,
    orientToVelocity: false,
    velocityStretch: 0,
    alphaMax: 1,
    additive: true,
    hotCoreBoost: 0,
    curve: 'easeOutExpo',
    startColor: '#FFFFFF',
    midColor: '#66E3FF',
    endColor: '#1E5BFF',
  };
}

export class AdditiveMultiEmitterSystem {
  private readonly pool: AdditiveParticleSlot[] = [];
  private cursor = 0;
  private rngState = 0x9e3779b9;

  constructor(capacity: number = ADDITIVE_POOL_CAPACITY) {
    for (let i = 0; i < capacity; i++) {
      this.pool.push(createEmptySlot());
    }
  }

  private rand(): number {
    this.rngState = (this.rngState + 0x6d2b79f5) | 0;
    let t = Math.imul(this.rngState ^ (this.rngState >>> 15), 1 | this.rngState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  private range(min: number, max: number): number {
    return min + (max - min) * this.rand();
  }

  public clear(): void {
    for (let i = 0; i < this.pool.length; i++) {
      this.pool[i].active = false;
    }
    this.cursor = 0;
  }

  public getActiveCount(): number {
    let n = 0;
    for (let i = 0; i < this.pool.length; i++) {
      if (this.pool[i].active) n++;
    }
    return n;
  }

  public emit(opts: EmitAdditiveParticleOpts): void {
    if (!Number.isFinite(opts.x) || !Number.isFinite(opts.y) || opts.life <= 0) return;

    // Find an inactive slot, else overwrite oldest at cursor (Zero-GC ring pool)
    let slot: AdditiveParticleSlot | null = null;
    for (let i = 0; i < this.pool.length; i++) {
      const idx = (this.cursor + i) % this.pool.length;
      if (!this.pool[idx].active) {
        slot = this.pool[idx];
        this.cursor = (idx + 1) % this.pool.length;
        break;
      }
    }
    if (!slot) {
      slot = this.pool[this.cursor];
      this.cursor = (this.cursor + 1) % this.pool.length;
    }

    slot.active = true;
    slot.layer = opts.layer ?? 'front';
    slot.mask = opts.mask;
    slot.x = opts.x;
    slot.y = opts.y;
    slot.vx = opts.vx ?? 0;
    slot.vy = opts.vy ?? 0;
    slot.drag = opts.drag ?? 0.92;
    slot.gravity = opts.gravity ?? 0;
    slot.delay = Math.max(0, opts.delay ?? 0);
    slot.age = 0;
    slot.life = opts.life;
    slot.sizeStart = opts.sizeStart;
    slot.sizeEnd = opts.sizeEnd;
    slot.squashX = opts.squashX ?? 1;
    slot.squashY = opts.squashY ?? 1;
    slot.rotation = opts.rotation ?? 0;
    slot.rotSpeed = opts.rotSpeed ?? 0;
    slot.orientToVelocity = opts.orientToVelocity ?? false;
    slot.velocityStretch = opts.velocityStretch ?? 0;
    slot.alphaMax = opts.alphaMax ?? 1;
    slot.additive = opts.additive ?? true;
    slot.hotCoreBoost = opts.hotCoreBoost ?? 0;
    slot.curve = opts.curve ?? 'easeOutExpo';
    slot.startColor = opts.startColor;
    slot.midColor = opts.midColor;
    slot.endColor = opts.endColor;
  }

  /**
   * 4-Layer Staggered Spike Impact Burst (The Spike signature):
   * L1: Core Flash / Boom (0.00s, 0.09s)
   * L2: Shockwave Ring & Aero Swirl perpendicular to ball vector (delay 0.016s, 0.22-0.26s)
   * L3: Velocity-Stretched Directional Rays (delay 0.025s, 0.28s)
   * L4: Lingering Embers / Dust / Shards (delay 0.045s, 0.55-0.72s)
   */
  public emitSpikeBurst(
    x: number,
    y: number,
    dirX: number,
    dirY: number,
    palette: AdditiveThreeColorPalette,
    intensity: number = 1.0,
    densityScale: number = 1.0
  ): void {
    const scale = Math.max(0.55, Math.min(2.1, intensity));
    const mag = Math.hypot(dirX, dirY) || 1;
    const nx = dirX / mag;
    const ny = dirY / mag;
    const hitAngle = Math.atan2(ny, nx);

    // LAYER 1: Core Flash / Boom (0.00s -> 0.09s, easeOutExpo)
    this.emit({
      layer: 'front',
      mask: 'glow_hot',
      x,
      y,
      life: 0.095,
      sizeStart: 16 * scale,
      sizeEnd: 68 * scale,
      alphaMax: 0.92,
      hotCoreBoost: 0.75,
      curve: 'easeOutExpo',
      ...palette,
    });
    this.emit({
      layer: 'front',
      mask: 'flare_4pt',
      x,
      y,
      life: 0.11,
      sizeStart: 18 * scale,
      sizeEnd: 82 * scale,
      rotation: hitAngle + this.range(-0.2, 0.2),
      rotSpeed: 2.2,
      alphaMax: 0.96,
      hotCoreBoost: 0.8,
      curve: 'easeOutExpo',
      ...palette,
    });
    this.emit({
      layer: 'front',
      mask: 'hit_crown',
      x,
      y,
      life: 0.14,
      sizeStart: 20 * scale,
      sizeEnd: 92 * scale,
      rotation: this.range(0, Math.PI * 2),
      rotSpeed: 3.0,
      alphaMax: 0.94,
      hotCoreBoost: 0.55,
      curve: 'bezierImpactBurst',
      ...palette,
    });
    if (scale >= 1.15) {
      this.emit({
        layer: 'front',
        mask: 'flare_anamorphic',
        x,
        y,
        life: 0.13,
        sizeStart: 24 * scale,
        sizeEnd: 138 * scale,
        squashX: 1.45,
        squashY: 0.42,
        rotation: hitAngle,
        alphaMax: 0.88,
        hotCoreBoost: 0.65,
        curve: 'easeOutExpo',
        ...palette,
      });
    }

    // LAYER 2: Shockwave Ring & Aero Swirl perpendicular to ball direction (delay 0.016s, 0.22s)
    this.emit({
      layer: 'back',
      mask: 'ring_crisp',
      x: x + nx * 6,
      y: y + ny * 6,
      delay: 0.014,
      life: 0.22,
      sizeStart: 16 * scale,
      sizeEnd: 108 * scale,
      squashX: 0.48,
      squashY: 1.15,
      rotation: hitAngle,
      alphaMax: 0.9,
      hotCoreBoost: 0.4,
      curve: 'bezierImpactBurst',
      ...palette,
    });
    this.emit({
      layer: 'back',
      mask: 'ring_turbulent',
      x,
      y,
      delay: 0.022,
      life: 0.28,
      sizeStart: 22 * scale,
      sizeEnd: 112 * scale,
      rotation: this.range(0, Math.PI * 2),
      rotSpeed: -3.2,
      alphaMax: 0.72,
      hotCoreBoost: 0.25,
      curve: 'easeOutQuart',
      ...palette,
    });
    this.emit({
      layer: 'front',
      mask: 'swirl_aero',
      x,
      y,
      delay: 0.018,
      life: 0.25,
      sizeStart: 18 * scale,
      sizeEnd: 88 * scale,
      rotation: hitAngle + this.range(-0.4, 0.4),
      rotSpeed: 6.4,
      alphaMax: 0.78,
      hotCoreBoost: 0.3,
      curve: 'bezierImpactBurst',
      ...palette,
    });

    // LAYER 3: Velocity-Stretched Directional Rays (delay 0.024s, 0.28s)
    const rayCount = Math.max(4, Math.round((7 + scale * 5) * densityScale));
    for (let i = 0; i < rayCount; i++) {
      const spread = this.range(-1.15, 1.15);
      const a = hitAngle + spread;
      const spd = this.range(260, 560) * scale;
      this.emit({
        layer: 'front',
        mask: i % 3 === 0 ? 'ray_needle' : 'ray_velocity',
        x: x + Math.cos(a) * 8,
        y: y + Math.sin(a) * 8,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        drag: 0.86,
        delay: 0.02 + this.range(0, 0.022),
        life: this.range(0.22, 0.32),
        sizeStart: this.range(16, 28) * scale,
        sizeEnd: this.range(6, 12) * scale,
        orientToVelocity: true,
        velocityStretch: 0.0042,
        alphaMax: 0.92,
        hotCoreBoost: 0.5,
        curve: 'easeOutExpo',
        ...palette,
      });
    }

    // LAYER 4: Lingering Embers / Shards / Smoke (delay 0.045s, 0.55-0.72s)
    const emberCount = Math.max(3, Math.round((5 + scale * 4) * densityScale));
    for (let i = 0; i < emberCount; i++) {
      const a = hitAngle + this.range(-Math.PI, Math.PI);
      const spd = this.range(65, 220) * scale;
      const isSmoke = i % 3 === 0;
      this.emit({
        layer: isSmoke ? 'back' : 'front',
        mask: isSmoke ? 'smoke_puff' : 'rock_shard',
        x: x + Math.cos(a) * 10,
        y: y + Math.sin(a) * 10,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - (isSmoke ? 24 : 40),
        drag: isSmoke ? 0.94 : 0.95,
        gravity: isSmoke ? -18 : 240,
        delay: 0.04 + this.range(0, 0.04),
        life: isSmoke ? this.range(0.48, 0.72) : this.range(0.42, 0.65),
        sizeStart: isSmoke ? 16 * scale : 6 * scale,
        sizeEnd: isSmoke ? 44 * scale : 2.5 * scale,
        rotation: this.range(0, Math.PI * 2),
        rotSpeed: this.range(-5.5, 5.5),
        alphaMax: isSmoke ? 0.36 : 0.85,
        additive: !isSmoke,
        hotCoreBoost: isSmoke ? 0 : 0.35,
        curve: 'easeOutQuart',
        ...palette,
      });
    }
  }

  /**
   * Floor Slam Impact: ground crack decal + squashed shockwave ring + upward debris & dust.
   */
  public emitFloorSlam(
    x: number,
    y: number,
    palette: AdditiveThreeColorPalette,
    intensity: number = 1.0,
    densityScale: number = 1.0
  ): void {
    const scale = Math.max(0.65, Math.min(1.9, intensity));

    // Dark grounded floor crack + glowing inner crack
    this.emit({
      layer: 'back',
      mask: 'ground_crack',
      x,
      y: y + 2,
      life: 0.95,
      sizeStart: 36 * scale,
      sizeEnd: 74 * scale,
      squashX: 1.45,
      squashY: 0.36,
      alphaMax: 0.76,
      additive: false,
      curve: 'easeOutExpo',
      startColor: '#2A1D1B',
      midColor: '#3A2A2A',
      endColor: '#3A2A2A',
    });
    this.emit({
      layer: 'back',
      mask: 'ground_crack',
      x,
      y: y + 2,
      life: 0.38,
      sizeStart: 30 * scale,
      sizeEnd: 68 * scale,
      squashX: 1.45,
      squashY: 0.36,
      alphaMax: 0.88,
      additive: true,
      hotCoreBoost: 0.5,
      curve: 'easeOutExpo',
      ...palette,
    });

    // Horizontal ground shockwave ring
    this.emit({
      layer: 'front',
      mask: 'ring_crisp',
      x,
      y,
      life: 0.26,
      sizeStart: 20 * scale,
      sizeEnd: 118 * scale,
      squashX: 1.4,
      squashY: 0.32,
      alphaMax: 0.92,
      hotCoreBoost: 0.45,
      curve: 'bezierImpactBurst',
      ...palette,
    });
    this.emit({
      layer: 'front',
      mask: 'flare_anamorphic',
      x,
      y: y - 4,
      life: 0.14,
      sizeStart: 26 * scale,
      sizeEnd: 112 * scale,
      squashX: 1.5,
      squashY: 0.35,
      alphaMax: 0.88,
      hotCoreBoost: 0.6,
      curve: 'easeOutExpo',
      ...palette,
    });

    // Upward rock shards & billowing floor dust
    const count = Math.max(4, Math.round(9 * densityScale * scale));
    for (let i = 0; i < count; i++) {
      const a = this.range(-Math.PI * 0.92, -Math.PI * 0.08);
      const spd = this.range(110, 340) * scale;
      const isDust = i % 2 === 0;
      this.emit({
        layer: isDust ? 'back' : 'front',
        mask: isDust ? 'smoke_puff' : 'rock_shard',
        x: x + this.range(-18, 18),
        y: y - 2,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd * (isDust ? 0.45 : 1.05),
        drag: isDust ? 0.92 : 0.96,
        gravity: isDust ? -12 : 420,
        delay: this.range(0, 0.03),
        life: isDust ? this.range(0.42, 0.66) : this.range(0.38, 0.58),
        sizeStart: isDust ? 16 * scale : 7 * scale,
        sizeEnd: isDust ? 42 * scale : 3 * scale,
        rotation: this.range(0, Math.PI * 2),
        rotSpeed: this.range(-6, 6),
        alphaMax: isDust ? 0.44 : 0.88,
        additive: !isDust,
        hotCoreBoost: isDust ? 0 : 0.4,
        curve: 'easeOutQuart',
        startColor: isDust ? '#FFF4DE' : palette.startColor,
        midColor: isDust ? '#E6D6BE' : palette.midColor,
        endColor: isDust ? '#C2B29C' : palette.endColor,
      });
    }
  }

  /**
   * Block Wall Impact: crisp vertical energy shield slash + horizontal rebound rays.
   */
  public emitBlockBurst(
    x: number,
    y: number,
    reboundDirX: number,
    palette: AdditiveThreeColorPalette,
    perfect: boolean,
    densityScale: number = 1.0
  ): void {
    const scale = perfect ? 1.3 : 0.92;
    this.emit({
      layer: 'front',
      mask: 'hit_slash',
      x,
      y,
      life: 0.14,
      sizeStart: 22 * scale,
      sizeEnd: 84 * scale,
      rotation: Math.PI * 0.5,
      alphaMax: 0.94,
      hotCoreBoost: 0.65,
      curve: 'easeOutExpo',
      ...palette,
    });
    this.emit({
      layer: 'front',
      mask: 'ring_crisp',
      x,
      y,
      delay: 0.015,
      life: 0.22,
      sizeStart: 18 * scale,
      sizeEnd: 96 * scale,
      squashX: 0.45,
      squashY: 1.25,
      alphaMax: 0.9,
      hotCoreBoost: 0.4,
      curve: 'bezierImpactBurst',
      ...palette,
    });
    const rays = Math.max(4, Math.round((perfect ? 10 : 6) * densityScale));
    const baseAngle = reboundDirX >= 0 ? 0 : Math.PI;
    for (let i = 0; i < rays; i++) {
      const a = baseAngle + this.range(-1.2, 1.2);
      const spd = this.range(220, 440) * scale;
      this.emit({
        layer: 'front',
        mask: 'ray_velocity',
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        drag: 0.87,
        delay: 0.018,
        life: this.range(0.18, 0.28),
        sizeStart: 18 * scale,
        sizeEnd: 6 * scale,
        orientToVelocity: true,
        velocityStretch: 0.0038,
        alphaMax: 0.88,
        hotCoreBoost: 0.45,
        curve: 'easeOutExpo',
        ...palette,
      });
    }
  }

  /**
   * Clean Receive / Dig / Set Cushion Burst.
   */
  public emitCushionBurst(
    x: number,
    y: number,
    palette: AdditiveThreeColorPalette,
    scale: number = 0.85,
    densityScale: number = 1.0
  ): void {
    this.emit({
      layer: 'back',
      mask: 'swirl_aero',
      x,
      y,
      life: 0.24,
      sizeStart: 14 * scale,
      sizeEnd: 62 * scale,
      rotation: this.range(0, Math.PI * 2),
      rotSpeed: 5.2,
      alphaMax: 0.72,
      hotCoreBoost: 0.28,
      curve: 'bezierImpactBurst',
      ...palette,
    });
    this.emit({
      layer: 'front',
      mask: 'flare_4pt',
      x,
      y,
      life: 0.11,
      sizeStart: 12 * scale,
      sizeEnd: 46 * scale,
      alphaMax: 0.84,
      hotCoreBoost: 0.65,
      curve: 'easeOutExpo',
      ...palette,
    });
    const rays = Math.max(3, Math.round(5 * densityScale));
    for (let i = 0; i < rays; i++) {
      const a = this.range(-Math.PI * 0.9, -Math.PI * 0.1);
      const spd = this.range(130, 260) * scale;
      this.emit({
        layer: 'front',
        mask: 'ray_needle',
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        drag: 0.88,
        delay: 0.015,
        life: 0.2,
        sizeStart: 14 * scale,
        sizeEnd: 5 * scale,
        orientToVelocity: true,
        velocityStretch: 0.0034,
        alphaMax: 0.8,
        hotCoreBoost: 0.4,
        curve: 'easeOutExpo',
        ...palette,
      });
    }
  }

  /**
   * Skill Charge / Boom Jump Takeoff: rising energy swirl + converging sparks.
   */
  public emitChargeAura(
    x: number,
    y: number,
    palette: AdditiveThreeColorPalette,
    scale: number = 1.0,
    densityScale: number = 1.0
  ): void {
    this.emit({
      layer: 'back',
      mask: 'swirl_aero',
      x,
      y,
      life: 0.26,
      sizeStart: 42 * scale,
      sizeEnd: 18 * scale,
      rotation: this.range(0, Math.PI * 2),
      rotSpeed: -6.8,
      alphaMax: 0.74,
      hotCoreBoost: 0.35,
      curve: 'easeOutQuart',
      ...palette,
    });
    this.emit({
      layer: 'back',
      mask: 'glow_hot',
      x,
      y,
      life: 0.18,
      sizeStart: 14 * scale,
      sizeEnd: 44 * scale,
      alphaMax: 0.65,
      hotCoreBoost: 0.5,
      curve: 'easeOutExpo',
      ...palette,
    });
    const count = Math.max(2, Math.round(4 * densityScale));
    for (let i = 0; i < count; i++) {
      const a = this.range(0, Math.PI * 2);
      const dist = this.range(28, 52) * scale;
      this.emit({
        layer: 'front',
        mask: 'ray_needle',
        x: x + Math.cos(a) * dist,
        y: y + Math.sin(a) * dist,
        vx: -Math.cos(a) * 165,
        vy: -Math.sin(a) * 165,
        drag: 0.94,
        life: 0.2,
        sizeStart: 12 * scale,
        sizeEnd: 4 * scale,
        orientToVelocity: true,
        velocityStretch: 0.0035,
        alphaMax: 0.84,
        hotCoreBoost: 0.45,
        curve: 'easeOutQuart',
        ...palette,
      });
    }
  }

  /**
   * Lightweight in-flight energy trail mote for spiked balls.
   */
  public emitFlightSpark(
    x: number,
    y: number,
    vx: number,
    vy: number,
    palette: AdditiveThreeColorPalette,
    scale: number = 1.0
  ): void {
    this.emit({
      layer: 'back',
      mask: this.rand() < 0.45 ? 'ray_velocity' : 'glow_hot',
      x: x + this.range(-5, 5),
      y: y + this.range(-5, 5),
      vx: -vx * 0.14 + this.range(-35, 35),
      vy: -vy * 0.14 + this.range(-35, 35),
      drag: 0.9,
      life: this.range(0.16, 0.28),
      sizeStart: 13 * scale,
      sizeEnd: 3 * scale,
      orientToVelocity: true,
      velocityStretch: 0.0026,
      alphaMax: 0.78,
      hotCoreBoost: 0.4,
      curve: 'easeOutQuart',
      ...palette,
    });
  }

  public update(dt: number): void {
    if (!Number.isFinite(dt) || dt <= 0) return;
    const step = Math.min(0.05, dt);
    const dragPow = step * 60;

    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i];
      if (!p.active) continue;

      if (p.delay > 0) {
        p.delay -= step;
        continue;
      }

      p.age += step;
      if (p.age >= p.life) {
        p.active = false;
        continue;
      }

      const damp = Math.pow(p.drag, dragPow);
      p.vx *= damp;
      p.vy = p.vy * damp + p.gravity * step;
      p.x += p.vx * step;
      p.y += p.vy * step;
      p.rotation += p.rotSpeed * step;
    }
  }

  public drawLayer(ctx: CanvasRenderingContext2D, layer: 'back' | 'front'): void {
    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i];
      if (!p.active || p.delay > 0 || p.layer !== layer) continue;

      const t = Math.max(0, Math.min(1, p.age / p.life));
      const eased = evaluateAdditiveCurve(p.curve, t);
      const alpha = p.alphaMax * evaluateAdditiveAlpha(t);
      if (alpha <= 0.01) continue;

      const baseSize = p.sizeStart + (p.sizeEnd - p.sizeStart) * eased;
      const color = sampleThreeColorRamp(p.startColor, p.midColor, p.endColor, t);

      let rot = p.rotation;
      let rx = baseSize * p.squashX;
      let ry = baseSize * p.squashY;

      if (p.orientToVelocity) {
        const speed = Math.hypot(p.vx, p.vy);
        if (speed > 2) {
          rot = Math.atan2(p.vy, p.vx);
          if (p.velocityStretch > 0) {
            const stretch = Math.min(3.6, 1 + speed * p.velocityStretch * (1 - t * 0.5));
            rx = baseSize * stretch;
            ry = Math.max(2.2, baseSize * (0.48 / Math.sqrt(stretch)));
          }
        }
      }

      drawAdditiveMaskSprite(
        ctx,
        p.mask,
        p.x,
        p.y,
        rx,
        ry,
        rot,
        color,
        alpha,
        p.additive,
        p.hotCoreBoost * (1 - t * 0.7)
      );
    }
  }
}
