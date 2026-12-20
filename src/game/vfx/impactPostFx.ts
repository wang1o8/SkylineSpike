// 3-Tier Impact Frame & Post-Processing Pipeline (The Spike inspired).
// Tier 1 (normal hits): Clean 4-layer Additive Atlas only (no screen flash).
// Tier 2 (Perfect Timing / Heavy Spike / Boom Jump / Block):
//   1-2 frame radial Impact Flash + Radial Speedlines + subtle RGB Chromatic Aberration edge split.
// Tier 3 (S / S+ / SS Skills / Skill Clash):
//   2-frame Anime Impact Frame (high-contrast / difference inversion flash + jagged impact rays)
//   + Background Desaturation/Dim Vignette + RGB Chromatic Aberration + Additive Bloom Pulse.
// Zero ctx.shadowBlur, zero getImageData CPU stalls, 60 FPS safe.

import { CONFIG } from '../config';
import type { VfxQualityPreset } from '../types';
import { hexWithAlpha } from '../vfxShapes';
import { drawAdditiveMaskSprite } from './additiveVfxAtlas';
import { easeOutExpo } from './additiveMultiEmitter';

export type ImpactPostFxTier = 'heavy' | 'ultimate';

interface ImpactPostFxState {
  active: boolean;
  tier: ImpactPostFxTier;
  x: number;
  y: number;
  accentColor: string;
  secondaryColor: string;
  age: number;
  duration: number;
  invertDuration: number;
  chromaDuration: number;
  speedlineDuration: number;
  intensity: number;
  seed: number;
}

export class ImpactPostFxController {
  private state: ImpactPostFxState = {
    active: false,
    tier: 'heavy',
    x: CONFIG.canvas.width * 0.5,
    y: CONFIG.canvas.height * 0.5,
    accentColor: '#FFE066',
    secondaryColor: '#38D9FF',
    age: 0,
    duration: 0,
    invertDuration: 0,
    chromaDuration: 0,
    speedlineDuration: 0,
    intensity: 0,
    seed: 1,
  };

  public clear(): void {
    this.state.active = false;
    this.state.age = 0;
    this.state.duration = 0;
  }

  public isActive(): boolean {
    return this.state.active;
  }

  public getState(): Readonly<ImpactPostFxState> {
    return this.state;
  }

  public trigger(opts: {
    tier: ImpactPostFxTier;
    x: number;
    y: number;
    accentColor: string;
    secondaryColor?: string;
    intensity?: number;
  }): void {
    const isUltimate = opts.tier === 'ultimate';
    // Never downgrade an active ultimate impact frame to a smaller heavy flash
    if (this.state.active && this.state.tier === 'ultimate' && !isUltimate && this.state.age < 0.08) {
      return;
    }
    this.state.active = true;
    this.state.tier = opts.tier;
    this.state.x = Number.isFinite(opts.x) ? opts.x : CONFIG.canvas.width * 0.5;
    this.state.y = Number.isFinite(opts.y) ? opts.y : CONFIG.canvas.height * 0.5;
    this.state.accentColor = opts.accentColor;
    this.state.secondaryColor = opts.secondaryColor ?? '#38D9FF';
    this.state.age = 0;
    this.state.intensity = Math.max(0.5, Math.min(1.8, opts.intensity ?? (isUltimate ? 1.35 : 1.0)));
    this.state.invertDuration = isUltimate ? 0.036 : 0.022; // ~2 frames (60fps) for ultimate, ~1.3 frames for heavy
    this.state.chromaDuration = isUltimate ? 0.14 : 0.105; // ~6-8 frames
    this.state.speedlineDuration = isUltimate ? 0.16 : 0.11;
    this.state.duration = isUltimate ? 0.22 : 0.13;
    this.state.seed = (this.state.seed * 1664525 + 1013904223) >>> 0;
  }

  public update(dt: number): void {
    if (!this.state.active || !Number.isFinite(dt) || dt <= 0) return;
    this.state.age += Math.min(0.05, dt);
    if (this.state.age >= this.state.duration) {
      this.state.active = false;
    }
  }

  /**
   * Renders the active 3-Tier Impact Frame & Post-Processing overlay.
   * Respects `quality === 'low'` and `reduceFlash` accessibility setting.
   */
  public draw(
    ctx: CanvasRenderingContext2D,
    quality: VfxQualityPreset = 'high',
    reduceFlash: boolean = false
  ): boolean {
    if (!this.state.active) return false;

    const W = CONFIG.canvas.width;
    const H = CONFIG.canvas.height;
    const s = this.state;
    const isUltimate = s.tier === 'ultimate';
    const lowMode = quality === 'low' || reduceFlash;

    ctx.save();

    // 1. Dramatic Background Dim / Cool Desaturation Vignette (Tier 3 Ultimate, or soft Tier 2)
    const dimT = Math.min(1, s.age / s.duration);
    const dimAlpha = (isUltimate ? 0.34 : 0.14) * (1 - dimT) * (lowMode ? 0.45 : 1);
    if (dimAlpha > 0.01) {
      const vig = ctx.createRadialGradient(s.x, s.y, 90, s.x, s.y, W * 0.78);
      vig.addColorStop(0, 'rgba(10, 14, 28, 0)');
      vig.addColorStop(0.55, `rgba(10, 14, 28, ${(dimAlpha * 0.55).toFixed(3)})`);
      vig.addColorStop(1, `rgba(6, 10, 22, ${dimAlpha.toFixed(3)})`);
      ctx.fillStyle = vig;
      ctx.fillRect(-120, -120, W + 240, H + 240);
    }

    // 2. 1-2 Frame Anime Impact Frame (Invert / High-Contrast Burst)
    if (s.age < s.invertDuration) {
      const invProgress = s.age / s.invertDuration;
      if (isUltimate && !lowMode) {
        // Authentic 2-frame anime color-inversion flash (`difference`) + crisp monochrome burst lines
        ctx.save();
        ctx.globalCompositeOperation = 'difference';
        ctx.fillStyle = `rgba(255, 255, 255, ${(0.82 * (1 - invProgress * 0.35)).toFixed(3)})`;
        ctx.fillRect(-120, -120, W + 240, H + 240);
        ctx.restore();
      } else {
        // Clean radial anime flash centered at impact point
        const flashAlpha = (lowMode ? 0.16 : isUltimate ? 0.42 : 0.24) * (1 - invProgress * 0.5);
        const rad = ctx.createRadialGradient(s.x, s.y, 12, s.x, s.y, W * 0.72);
        rad.addColorStop(0, `rgba(255, 255, 255, ${Math.min(0.65, flashAlpha * 1.45).toFixed(3)})`);
        rad.addColorStop(0.42, hexWithAlpha(s.accentColor, flashAlpha * 0.55));
        rad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = rad;
        ctx.fillRect(-120, -120, W + 240, H + 240);
      }
    }

    // 3. Radial Speedlines converging on impact point (4-6 frames)
    if (s.age < s.speedlineDuration) {
      const spT = s.age / s.speedlineDuration;
      const lineAlpha = (isUltimate ? 0.58 : 0.36) * (1 - spT) * (lowMode ? 0.5 : 1);
      const count = lowMode ? 12 : isUltimate ? 32 : 20;
      const innerMin = (isUltimate ? 110 : 165) + easeOutExpo(spT) * 75;
      const outerMax = Math.max(W, H) * 0.92;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + ((s.seed & 0xff) * 0.01);
        const jitter = ((i * 37 + s.seed) % 100) * 0.01;
        const r0 = innerMin + jitter * 95;
        const r1 = outerMax;
        const halfW = (isUltimate ? 0.014 : 0.009) * (0.65 + jitter * 0.7);

        ctx.fillStyle =
          i % 3 === 0
            ? hexWithAlpha(s.accentColor, lineAlpha)
            : `rgba(255, 255, 255, ${(lineAlpha * 0.82).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(s.x + Math.cos(a) * r0, s.y + Math.sin(a) * r0);
        ctx.lineTo(s.x + Math.cos(a - halfW) * r1, s.y + Math.sin(a - halfW) * r1);
        ctx.lineTo(s.x + Math.cos(a + halfW) * r1, s.y + Math.sin(a + halfW) * r1);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 4. RGB Chromatic Aberration Edge Split + Impact Halo Split (4-6 frames, zero getImageData!)
    if (!lowMode && s.age < s.chromaDuration) {
      const chT = s.age / s.chromaDuration;
      const strength = (1 - chT) * (isUltimate ? 1.0 : 0.65) * s.intensity;
      const shiftPx = (isUltimate ? 10 : 6) * strength;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Red-channel left edge & impact shock split
      const redEdge = ctx.createLinearGradient(0, 0, 120, 0);
      redEdge.addColorStop(0, `rgba(255, 48, 88, ${(0.24 * strength).toFixed(3)})`);
      redEdge.addColorStop(1, 'rgba(255, 48, 88, 0)');
      ctx.fillStyle = redEdge;
      ctx.fillRect(0, 0, 120, H);

      // Cyan-channel right edge split
      const cyanEdge = ctx.createLinearGradient(W, 0, W - 120, 0);
      cyanEdge.addColorStop(0, `rgba(38, 224, 255, ${(0.24 * strength).toFixed(3)})`);
      cyanEdge.addColorStop(1, 'rgba(38, 224, 255, 0)');
      ctx.fillStyle = cyanEdge;
      ctx.fillRect(W - 120, 0, 120, H);

      // Split shockwave halo at impact point (Red shifted -X, Cyan shifted +X)
      const splitR = (isUltimate ? 115 : 78) + easeOutExpo(chT) * (isUltimate ? 110 : 65);
      drawAdditiveMaskSprite(
        ctx,
        'ring_crisp',
        s.x - shiftPx,
        s.y,
        splitR,
        splitR,
        0,
        '#FF2E63',
        0.44 * strength,
        true,
        0
      );
      drawAdditiveMaskSprite(
        ctx,
        'ring_crisp',
        s.x + shiftPx,
        s.y,
        splitR,
        splitR,
        0,
        '#00E5FF',
        0.44 * strength,
        true,
        0
      );

      // Additive Bloom Pulse at impact center
      const bloomR = (isUltimate ? 155 : 92) * (1 - chT * 0.35);
      drawAdditiveMaskSprite(
        ctx,
        'glow_hot',
        s.x,
        s.y,
        bloomR,
        bloomR,
        0,
        s.accentColor,
        (isUltimate ? 0.56 : 0.34) * (1 - chT),
        true,
        0.45
      );
      ctx.restore();
    }

    ctx.restore();
    return true;
  }
}
