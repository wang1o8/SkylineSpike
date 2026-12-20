// Bespoke Procedural VFX Scripts for the 6 S+ & SS Signature Characters (`exc_*` namespace).
// Inherits directly from Step 1 (`vfxMaterials.ts`, `skillVfx.ts`) and Step 2 (`vfxAtlas.ts`, 2-Pass `'lighter'`).
// Strictly ZERO ctx.shadowBlur and ZERO per-frame heap allocations in hot paths.

import { CONFIG } from '../config.ts';
import {
  CHARACTER_VFX_PROFILES,
  resolveSkillVfxSignature,
  type ExclusiveVfxSkillId,
  type SkillVfxSignature,
} from '../skillVfx.ts';
import { hexWithAlpha, lerpHexColor } from '../vfxShapes.ts';
import type { AuraRenderContext, AuraSignature } from './auraSystem.ts';
import type { SkillVfxHost } from './skillVfxSystem.ts';
import { drawVfxAtlasSprite } from './vfxAtlas.ts';
import { RANK_VFX_POLICY, VFX_MATERIALS } from './vfxMaterials.ts';
import {
  VFX_BLOCK_SHIELD_MAX_HEIGHT_H,
  VFX_BLOCK_SHIELD_MAX_WIDTH_H,
  VFX_CORE_FILL_MAX_ALPHA,
  VFX_DEFAULT_CHAR_HEIGHT_H,
  VFX_OUTLINE_WIDTH_PX,
  isLighterAllowed,
  resolveVfxOutlineColor,
  vfxUnitsToPx,
  type VfxRenderBackdrop,
} from '../vfxLimits.ts';
import {
  drawSpikeLineRing,
  drawSpikeStarburst,
} from './vfxSpike.ts';
import {
  drawCelAltitude4mLine,
  drawCelKittenDumpGhost,
  drawCelPolarisHexShield,
  drawCelSilentPressureSlash,
  drawCelSweetSpotBrackets,
} from './exclusiveStoryboards.ts';

const TAU = Math.PI * 2;

export type ExclusiveSkillVfxId = ExclusiveVfxSkillId;

export interface ExclusiveSkillTriggerPayload {
  characterId: string;
  skillId?: ExclusiveVfxSkillId;
  skillVfxId?: ExclusiveVfxSkillId;
  phase?:
    | 'charge'
    | 'activate'
    | 'takeoff'
    | 'set_release'
    | 'flight'
    | 'second_swing'
    | 'feint'
    | 'block_hold'
    | 'impact'
    | 'overdrive';
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  dirX?: number;
  dirY?: number;
  targetX?: number;
  targetY?: number;
  floorY?: number;
  netX?: number;
  netTopY?: number;
  facing?: 1 | -1;
  contactHeightMeters?: number;
  chargeRatio?: number;
  stance?: string | null;
  stackCount?: number;
  overdriveActive?: boolean;
  isSweetSpot?: boolean;
  isSecondSwing?: boolean;
  isPerfect?: boolean;
  isHardBlock?: boolean;
  team?: 'left' | 'right';
}

interface SilentPressureWaveState {
  active: boolean;
  originX: number;
  floorY: number;
  dir: 1 | -1;
  life: number;
  maxLife: number;
}

interface SweetSpotReticleState {
  active: boolean;
  x: number;
  y: number;
  life: number;
  maxLife: number;
  phase: number;
}

interface FakeSetGhostState {
  active: boolean;
  x: number;
  y: number;
  facing: 1 | -1;
  life: number;
  maxLife: number;
}

interface AltitudeThresholdLineState {
  active: boolean;
  x: number;
  y: number;
  life: number;
  maxLife: number;
  color: string;
}

interface PolarisNetGridState {
  active: boolean;
  netX: number;
  topY: number;
  chargeRatio: number;
  unbreakableLocked: boolean;
  life: number;
  maxLife: number;
}

/**
 * Zero-GC controller managing persistent world-space overlays for the 6 S+/SS exclusive skills
 * (Silent Pressure court sweep, Sweet Spot Mirage optical reticle, Kitten Dump fake-set ghost,
 * Nishikawa 4.0m electric altitude line, and Valkyrie Aegis of Polaris hexagonal net barrier).
 */
export class ExclusiveSkillWorldOverlays {
  private readonly silentPressure: SilentPressureWaveState = {
    active: false,
    originX: 0,
    floorY: CONFIG.court.floorY,
    dir: 1,
    life: 0,
    maxLife: 0.65,
  };

  private readonly sweetSpot: SweetSpotReticleState = {
    active: false,
    x: 0,
    y: 0,
    life: 0,
    maxLife: 1.35,
    phase: 0,
  };

  private readonly fakeSetGhost: FakeSetGhostState = {
    active: false,
    x: 0,
    y: 0,
    facing: 1,
    life: 0,
    maxLife: 0.18,
  };

  private readonly altitudeLine: AltitudeThresholdLineState = {
    active: false,
    x: 0,
    y: 0,
    life: 0,
    maxLife: 0.48,
    color: '#FACC15',
  };

  private readonly polarisGrid: PolarisNetGridState = {
    active: false,
    netX: CONFIG.court.netX,
    topY: CONFIG.court.netTopY,
    chargeRatio: 0,
    unbreakableLocked: false,
    life: 0,
    maxLife: 0.35,
  };

  public clear(): void {
    this.silentPressure.active = false;
    this.sweetSpot.active = false;
    this.fakeSetGhost.active = false;
    this.altitudeLine.active = false;
    this.polarisGrid.active = false;
  }

  public getActiveCounts(): {
    courtWaves: number;
    sweetSpotReticles: number;
    glitchGhosts: number;
    thresholdLines: number;
    netBarriers: number;
  } {
    return {
      courtWaves: this.silentPressure.active ? 1 : 0,
      sweetSpotReticles: this.sweetSpot.active ? 1 : 0,
      glitchGhosts: this.fakeSetGhost.active ? 1 : 0,
      thresholdLines: this.altitudeLine.active ? 1 : 0,
      netBarriers: this.polarisGrid.active ? 1 : 0,
    };
  }

  public triggerSilentPressureWave(
    originX: number,
    team: 'left' | 'right' = 'left',
    durationSec: number = CONFIG.vfx.exclusiveOverlays.silentPressureLifeSec
  ): void {
    this.silentPressure.active = true;
    this.silentPressure.originX = originX;
    this.silentPressure.floorY = CONFIG.court.floorY;
    this.silentPressure.dir = team === 'left' ? 1 : -1;
    this.silentPressure.life = 0;
    this.silentPressure.maxLife = Math.max(0.45, Math.min(0.9, durationSec));
  }

  public triggerSweetSpotReticle(
    targetX: number,
    targetY: number,
    durationSec: number = CONFIG.vfx.exclusiveOverlays.sweetSpotLifeSec
  ): void {
    this.sweetSpot.active = true;
    this.sweetSpot.x = targetX;
    this.sweetSpot.y = targetY;
    this.sweetSpot.life = 0;
    this.sweetSpot.maxLife = durationSec;
  }

  public clearSweetSpotReticle(): void {
    this.sweetSpot.active = false;
  }

  public triggerKittenDumpGhost(x: number, y: number, facing: 1 | -1): void {
    this.fakeSetGhost.active = true;
    this.fakeSetGhost.x = x;
    this.fakeSetGhost.y = y;
    this.fakeSetGhost.facing = facing;
    this.fakeSetGhost.life = 0;
    this.fakeSetGhost.maxLife = CONFIG.vfx.exclusiveOverlays.kittenDumpGhostLifeSec;
  }

  public triggerAltitudeThresholdLine(x: number, thresholdY: number, color: string = '#FFE135'): void {
    this.altitudeLine.active = true;
    this.altitudeLine.x = x;
    this.altitudeLine.y = thresholdY;
    this.altitudeLine.life = 0;
    this.altitudeLine.maxLife = CONFIG.vfx.exclusiveOverlays.altitudeLineLifeSec;
    this.altitudeLine.color = color;
  }

  public updatePolarisNetGrid(chargeRatio: number, unbreakableThreshold: number = 0.78): void {
    this.polarisGrid.active = true;
    this.polarisGrid.netX = CONFIG.court.netX;
    this.polarisGrid.topY = CONFIG.court.netTopY;
    this.polarisGrid.chargeRatio = Math.max(0, Math.min(1, chargeRatio));
    this.polarisGrid.unbreakableLocked = chargeRatio >= unbreakableThreshold;
    this.polarisGrid.life = 0;
    this.polarisGrid.maxLife = CONFIG.vfx.exclusiveOverlays.polarisHexLifeSec;
  }

  public update(dt: number): void {
    if (this.silentPressure.active) {
      this.silentPressure.life += dt;
      if (this.silentPressure.life >= this.silentPressure.maxLife) {
        this.silentPressure.active = false;
      }
    }
    if (this.sweetSpot.active) {
      this.sweetSpot.life += dt;
      this.sweetSpot.phase += dt * 2.4;
      if (this.sweetSpot.life >= this.sweetSpot.maxLife) {
        this.sweetSpot.active = false;
      }
    }
    if (this.fakeSetGhost.active) {
      this.fakeSetGhost.life += dt;
      if (this.fakeSetGhost.life >= this.fakeSetGhost.maxLife) {
        this.fakeSetGhost.active = false;
      }
    }
    if (this.altitudeLine.active) {
      this.altitudeLine.life += dt;
      if (this.altitudeLine.life >= this.altitudeLine.maxLife) {
        this.altitudeLine.active = false;
      }
    }
    if (this.polarisGrid.active) {
      this.polarisGrid.life += dt;
      if (this.polarisGrid.life >= this.polarisGrid.maxLife) {
        this.polarisGrid.active = false;
      }
    }
  }

  /**
   * Returns world-space bbox of non-global skill world overlays (`polarisGrid`, `sweetSpot`, `fakeSetGhost`)
   * for Phase 2B F3 telemetry. Excludes full-court floor sweeps (`silentPressure`) & altitude lines.
   */
  public getActiveOverlayBbox(): {
    valid: boolean;
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
    isBlockShield: boolean;
  } {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let valid = false;
    let isBlockShield = false;

    if (this.polarisGrid.active) {
      const H = VFX_DEFAULT_CHAR_HEIGHT_H;
      const maxHalfW = vfxUnitsToPx(VFX_BLOCK_SHIELD_MAX_WIDTH_H * 0.46, H);
      const maxHalfH = vfxUnitsToPx(VFX_BLOCK_SHIELD_MAX_HEIGHT_H * 0.46, H);
      const cx = this.polarisGrid.netX;
      // Centered at torso height above net/floor, never protruding below floorY
      const cy = Math.min(CONFIG.court.floorY - maxHalfH, this.polarisGrid.topY + 12);
      minX = Math.min(minX, cx - maxHalfW);
      maxX = Math.max(maxX, cx + maxHalfW);
      minY = Math.min(minY, cy - maxHalfH);
      maxY = Math.max(maxY, cy + maxHalfH);
      valid = true;
      isBlockShield = true;
    }

    if (this.sweetSpot.active) {
      const r = 30;
      minX = Math.min(minX, this.sweetSpot.x - r);
      maxX = Math.max(maxX, this.sweetSpot.x + r);
      minY = Math.min(minY, this.sweetSpot.y - r);
      maxY = Math.max(maxY, this.sweetSpot.y + r);
      valid = true;
    }

    if (this.fakeSetGhost.active) {
      const gx = this.fakeSetGhost.x;
      const gy = this.fakeSetGhost.y;
      minX = Math.min(minX, gx - 24);
      maxX = Math.max(maxX, gx + 24);
      minY = Math.min(minY, gy - 112);
      maxY = Math.max(maxY, gy);
      valid = true;
    }

    return {
      valid,
      minX: valid ? minX : 0,
      minY: valid ? minY : 0,
      maxX: valid ? maxX : 0,
      maxY: valid ? maxY : 0,
      isBlockShield,
    };
  }

  public draw(
    ctx: CanvasRenderingContext2D,
    _backdrop: VfxRenderBackdrop = 'court'
  ): void {
    // 1. Board 07 NC_Nhan `SILENT PRESSURE`: crisp crimson-wine ground slash sweeping across floor + dust puff
    if (this.silentPressure.active) {
      const p = Math.min(1, this.silentPressure.life / this.silentPressure.maxLife);
      const fade = (1 - p) * (1 - p);
      const sweepDist = 72 + p * 440;
      const tipX = this.silentPressure.originX + this.silentPressure.dir * sweepDist;
      drawCelSilentPressureSlash(
        ctx,
        this.silentPressure.originX + this.silentPressure.dir * Math.max(0, sweepDist - 240),
        tipX,
        this.silentPressure.floorY,
        fade * 0.96,
        1.15
      );
    }

    // 2. Board 07 Nishikawa `4.0m`: dashed golden altitude threshold line + 4.0m lightning marker
    if (this.altitudeLine.active) {
      const p = Math.min(1, this.altitudeLine.life / this.altitudeLine.maxLife);
      const fade = 1 - p * p;
      drawCelAltitude4mLine(ctx, this.altitudeLine.x, this.altitudeLine.y, 168, fade * 0.96, true);
    }

    // 3. Board 07 Valkyrie `AEGIS BUILD` / `POLARIS LOCK` / `SHIELD DRAIN`:
    // 3 clean interlocking hollow cel hexagons mounted along the net top (zero neon towers).
    if (this.polarisGrid.active) {
      const p = Math.min(1, this.polarisGrid.life / this.polarisGrid.maxLife);
      const fade = Math.max(0, 1 - p);
      const charge = this.polarisGrid.chargeRatio;
      const locked = this.polarisGrid.unbreakableLocked;
      const mode: 'build' | 'lock' | 'drain' =
        locked ? 'lock' : charge < 0.25 ? 'drain' : 'build';
      const cy = Math.min(CONFIG.court.floorY - 40, this.polarisGrid.topY - 6);
      drawCelPolarisHexShield(ctx, this.polarisGrid.netX, cy, 19, mode, fade * 0.94, charge);
    }

    // 4. Board 07 CN_Nghiem `SWEET SPOT`: crisp pink-white chevron brackets < > framing target height
    if (this.sweetSpot.active) {
      const p = Math.min(1, this.sweetSpot.life / this.sweetSpot.maxLife);
      const fade = p < 0.82 ? 1 : (1 - p) / 0.18;
      drawCelSweetSpotBrackets(
        ctx,
        this.sweetSpot.x,
        this.sweetSpot.y,
        24,
        fade * 0.96,
        this.sweetSpot.phase
      );
    }

    // 5. Board 07 CN_Nghiem `KITTEN DUMP`: translucent pink-lavender cel ghost silhouette behind setter
    if (this.fakeSetGhost.active) {
      const p = Math.min(1, this.fakeSetGhost.life / this.fakeSetGhost.maxLife);
      const fade = (1 - p) * (1 - p);
      drawCelKittenDumpGhost(
        ctx,
        this.fakeSetGhost.x,
        this.fakeSetGhost.y - 28,
        this.fakeSetGhost.facing,
        1.0,
        fade * 0.94
      );
    }
  }
}

export const EXCLUSIVE_SKILL_OVERLAYS = new ExclusiveSkillWorldOverlays();

/**
 * Dispatches any of the 18 `exc_*` skill VFX scripts across the 6 S+ & SS signature characters.
 * Respects the 360-slot static particle pool and 2-Pass `'lighter'` policy with zero NaN or GC.
 */
export function dispatchExclusiveSkillVfx(
  host: SkillVfxHost,
  payload: ExclusiveSkillTriggerPayload,
  sig?: SkillVfxSignature
): boolean {
  const activeSkillId = payload.skillVfxId ?? payload.skillId;
  if (!activeSkillId) return false;
  const resolvedSig = sig ?? resolveSkillVfxSignature(payload.characterId, 'crimson_impact');
  const f = host.getSettings().impactScale;
  const x = Number.isFinite(payload.x) ? payload.x : 500;
  const y = Number.isFinite(payload.y) ? payload.y : 300;
  const rawVx = payload.dirX ?? payload.vx;
  const rawVy = payload.dirY ?? payload.vy;
  const vx = Number.isFinite(rawVx) ? (rawVx as number) : 420;
  const vy = Number.isFinite(rawVy) ? (rawVy as number) : -120;
  const dirAngle = Math.atan2(vy, vx);
  const cosA = Math.cos(dirAngle);
  const sinA = Math.sin(dirAngle);

  // Phase 2B — The Spike 7-component exclusive skill dispatcher (strict 3-component recipe,
  // zero horizontal barbed-wire strips, zero stacked hex towers, <= 40 draw calls/frame).
  {
    return dispatchExclusiveSkillSpikeVfx(
      host,
      payload,
      resolvedSig,
      activeSkillId,
      f,
      x,
      y,
      vx,
      vy,
      dirAngle,
      cosA,
      sinA
    );
  }
}

/**
 * Phase 2B "The Spike" exclusive skill dispatcher for all 6 S+ & SS characters.
 * Strictly obeys:
 * - 1 warm white (#FFF8E0) + 1 primary color (+ deepColor 1px edge)
 * - 3-component recipe: [Streak] + [Impact stamp: Starburst / CrackWeb / LineRing] + [Shard]
 * - Bug #1 fixed: ZERO horizontal barbed-wire strips; replaced with Streak + CrackWeb from impact
 * - Bug #2 fixed: ZERO stacked hex towers; Valkyrie Aegis = ONE thin concentric hex LineRing <= 1.0H x 1.1H
 * - Stepped decay 0.2-0.3s, total skill <= 0.9s.
 */
function dispatchExclusiveSkillSpikeVfx(
  host: SkillVfxHost,
  payload: ExclusiveSkillTriggerPayload,
  resolvedSig: SkillVfxSignature,
  activeSkillId: ExclusiveVfxSkillId,
  f: number,
  x: number,
  y: number,
  vx: number,
  vy: number,
  dirAngle: number,
  cosA: number,
  sinA: number
): boolean {
  const H = VFX_DEFAULT_CHAR_HEIGHT_H;
  const clampedScale = Math.min(1.1, Math.max(0.75, f));

  switch (activeSkillId) {
    // ========================================================================
    // 1. NC_NHAN (SS — `crimson_eclipse`): Phase 2C [SmearArc] + [Starburst >=0.5H] + [FloorCrack >=3px] + [diamond Shard]
    // ========================================================================
    case 'exc_nc_nhan_phantom_gust': {
      EXCLUSIVE_SKILL_OVERLAYS.triggerSilentPressureWave(x, payload.team ?? 'left', 0.65);
      // Clean ground LineRing + 4 diamond Shards
      host.spawnParticle({
        kind: 'ring',
        x,
        y: CONFIG.court.floorY - 2,
        size: 16 * clampedScale,
        endSize: Math.min(64 * clampedScale, H * 0.54),
        aspect: 0.28,
        maxLife: 0.26,
        curve: 'snap_out',
        color: '#E11D48',
        colorEnd: '#E11D48',
        deepColor: '#1C040B',
        rank: 'SS',
        renderLayer: 'back',
        spikeComponent: 'LineRing',
        spikeRingShape: 'ellipse',
        spikeRingMotif: 'cardinal',
      });
      for (let i = 0; i < 4; i++) {
        const side = (i & 1) === 0 ? 1 : -1;
        host.spawnParticle({
          kind: 'fragment',
          x: x + side * 12,
          y: CONFIG.court.floorY - 12,
          vx: side * (140 + i * 28),
          vy: -60 - i * 18,
          drag: 4.5,
          size: 8 * clampedScale,
          endSize: 5.5,
          rot: side > 0 ? -0.35 : Math.PI + 0.35,
          maxLife: 0.24,
          curve: 'snap_out',
          color: '#E11D48',
          deepColor: '#1C040B',
          rank: 'SS',
          renderLayer: 'front',
          spikeComponent: 'Shard',
          spikeShardTemplate: 'diamond',
        });
      }
      break;
    }

    case 'exc_nc_nhan_crimson_execution': {
      if (host.triggerImpactFrame) {
        host.triggerImpactFrame('SS', 'crimson_eclipse', x, y, cosA, sinA);
      }
      if (host.spawnGroundDecal) {
        host.spawnGroundDecal(x, CONFIG.court.floorY + 1, 'scorch', 'SS', '#E11D48', '#E11D48', '#1C040B', 44, 0.7);
      }
      // Large Shape 1: Bold crescent SmearArc along spike trajectory
      host.spawnParticle({
        kind: 'slash',
        x: x - cosA * 10,
        y: y - sinA * 10,
        size: vfxUnitsToPx(0.78 * clampedScale, H),
        endSize: vfxUnitsToPx(0.84 * clampedScale, H),
        rot: dirAngle,
        maxLife: 0.18,
        curve: 'snap_out',
        color: '#E11D48',
        colorEnd: '#FBBF24',
        deepColor: '#1C040B',
        rank: 'SS',
        charHeightH: H,
        renderLayer: 'back',
        spikeComponent: 'SmearArc',
      });
      // Large Shape 2: Crisp 10-ray Starburst (>= 0.5H)
      host.spawnParticle({
        kind: 'star',
        x,
        y,
        size: Math.max(vfxUnitsToPx(0.58 * clampedScale, H), 60),
        endSize: vfxUnitsToPx(0.24 * clampedScale, H),
        maxLife: 0.14,
        curve: 'snap_out',
        color: '#E11D48',
        deepColor: '#1C040B',
        rank: 'SS',
        charHeightH: H,
        renderLayer: 'back',
        spikeComponent: 'Starburst',
        variantVal: 10,
      });
      // Large Shape 3: Thick >= 3px FloorCrack stamp at court floor
      host.spawnParticle({
        kind: 'shockwave',
        x,
        y: CONFIG.court.floorY,
        size: vfxUnitsToPx(0.54 * clampedScale, H),
        endSize: vfxUnitsToPx(0.66 * clampedScale, H),
        maxLife: 0.28,
        curve: 'snap_out',
        color: '#E11D48',
        deepColor: '#1C040B',
        rank: 'SS',
        charHeightH: H,
        renderLayer: 'back',
        spikeComponent: 'FloorCrack',
        spikeCrackBranches: 6,
      });
      // Shards (<= 8, >= 5px): 5 diamond shards
      const shardCount = host.getScaledCount(5, 3);
      for (let i = 0; i < shardCount; i++) {
        const a = dirAngle + (i / Math.max(1, shardCount - 1) - 0.5) * 1.1;
        const spd = host.rng.range(140, 230);
        host.spawnParticle({
          kind: 'fragment',
          x: x + Math.cos(a) * 8,
          y: y + Math.sin(a) * 8,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 5.8,
          size: 8.5 * clampedScale,
          endSize: 5.5,
          rot: a,
          maxLife: 0.24,
          curve: 'snap_out',
          color: '#E11D48',
          deepColor: '#1C040B',
          rank: 'SS',
          renderLayer: 'front',
          spikeComponent: 'Shard',
          spikeShardTemplate: 'diamond',
        });
      }
      break;
    }

    case 'exc_nc_nhan_red_overdrive': {
      host.spawnParticle({
        kind: 'ring',
        x,
        y,
        size: 18 * clampedScale,
        endSize: Math.min(58 * clampedScale, H * 0.5),
        aspect: 0.5,
        maxLife: 0.26,
        curve: 'snap_out',
        color: '#E11D48',
        deepColor: '#1C040B',
        rank: 'SS',
        renderLayer: 'back',
        spikeComponent: 'LineRing',
        spikeRingShape: 'ellipse',
        spikeRingMotif: 'cardinal',
        spikeConcentric: 1,
      });
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU;
        host.spawnParticle({
          kind: 'fragment',
          x: x + Math.cos(a) * 14,
          y: y + Math.sin(a) * 10,
          vx: Math.cos(a) * 75,
          vy: -105 - i * 15,
          drag: 4.8,
          size: 7.5 * clampedScale,
          endSize: 5.2,
          rot: -Math.PI * 0.5,
          maxLife: 0.24,
          curve: 'snap_out',
          color: '#E11D48',
          deepColor: '#1C040B',
          rank: 'SS',
          renderLayer: 'front',
          spikeComponent: 'Shard',
          spikeShardTemplate: 'diamond',
        });
      }
      break;
    }

    // ========================================================================
    // 2. CN_NGHIEM (SS — `multiverse_prism`): Phase 2C [SmearArc] + [Starburst >=0.5H] + [FloorCrack] + [prism Shard]
    // ========================================================================
    case 'exc_cn_nghiem_multiverse_tempo': {
      const isPhantom = (payload.stance ?? '').toLowerCase() === 'phantom';
      host.spawnParticle({
        kind: 'ring',
        x,
        y,
        size: 16 * clampedScale,
        endSize: Math.min(54 * clampedScale, H * 0.46),
        aspect: isPhantom ? 0.68 : 0.42,
        maxLife: 0.26,
        curve: 'pulse',
        color: '#FF4DA6',
        deepColor: '#18041C',
        rank: 'SS',
        renderLayer: 'back',
        spikeComponent: 'LineRing',
        spikeRingShape: 'ellipse',
        spikeRingMotif: 'cardinal',
        spikeConcentric: isPhantom ? 1 : 0,
      });
      for (let i = 0; i < 3; i++) {
        host.spawnParticle({
          kind: 'fragment',
          x,
          y: y + (i - 1) * 10,
          vx: (payload.facing ?? 1) * (150 + i * 25),
          vy: (i - 1) * 24,
          drag: 5.2,
          size: 8 * clampedScale,
          endSize: 5.5,
          rot: 0,
          maxLife: 0.22,
          curve: 'snap_out',
          color: '#FF4DA6',
          deepColor: '#18041C',
          rank: 'SS',
          renderLayer: 'front',
          spikeComponent: 'Shard',
          spikeShardTemplate: 'prism',
        });
      }
      break;
    }

    case 'exc_cn_nghiem_sweet_spot': {
      const apexX =
        typeof payload.targetX === 'number' && Number.isFinite(payload.targetX)
          ? payload.targetX
          : x + vx * 0.38;
      const apexY =
        typeof payload.targetY === 'number' && Number.isFinite(payload.targetY)
          ? payload.targetY
          : Math.min(CONFIG.court.netTopY - 48, y + vy * 0.24);
      EXCLUSIVE_SKILL_OVERLAYS.triggerSweetSpotReticle(apexX, apexY, 0.85);
      host.spawnParticle({
        kind: 'flash',
        x: apexX,
        y: apexY,
        size: 16 * clampedScale,
        endSize: 8 * clampedScale,
        maxLife: 0.24,
        curve: 'pulse',
        color: '#FF4DA6',
        deepColor: '#18041C',
        rank: 'SS',
        renderLayer: 'front',
        spikeComponent: 'Orb',
      });
      break;
    }

    case 'exc_cn_nghiem_kitten_dump':
    case 'exc_cn_nghiem_chaos_float': {
      if (activeSkillId === 'exc_cn_nghiem_kitten_dump') {
        EXCLUSIVE_SKILL_OVERLAYS.triggerKittenDumpGhost(x, CONFIG.court.floorY, payload.facing ?? 1);
      }
      if (host.triggerImpactFrame) {
        host.triggerImpactFrame('SS', 'multiverse_prism', x, y, cosA, sinA);
      }
      // Large Shape 1: Crescent SmearArc
      host.spawnParticle({
        kind: 'slash',
        x: x - cosA * 8,
        y: y - sinA * 8,
        size: vfxUnitsToPx(0.72 * clampedScale, H),
        endSize: vfxUnitsToPx(0.78 * clampedScale, H),
        rot: dirAngle,
        maxLife: 0.18,
        curve: 'snap_out',
        color: '#FF4DA6',
        colorEnd: '#38BDF8',
        deepColor: '#18041C',
        rank: 'SS',
        charHeightH: H,
        renderLayer: 'back',
        spikeComponent: 'SmearArc',
      });
      // Large Shape 2: 10-ray Starburst (>= 0.5H)
      host.spawnParticle({
        kind: 'star',
        x,
        y,
        size: Math.max(vfxUnitsToPx(0.54 * clampedScale, H), 58),
        endSize: vfxUnitsToPx(0.22 * clampedScale, H),
        maxLife: 0.14,
        curve: 'snap_out',
        color: '#FF4DA6',
        deepColor: '#18041C',
        rank: 'SS',
        charHeightH: H,
        renderLayer: 'back',
        spikeComponent: 'Starburst',
        variantVal: 10,
      });
      // Large Shape 3: Thick FloorCrack >= 3px on court floor
      host.spawnParticle({
        kind: 'shockwave',
        x,
        y: CONFIG.court.floorY,
        size: vfxUnitsToPx(0.48 * clampedScale, H),
        endSize: vfxUnitsToPx(0.6 * clampedScale, H),
        maxLife: 0.26,
        curve: 'snap_out',
        color: '#FF4DA6',
        deepColor: '#18041C',
        rank: 'SS',
        charHeightH: H,
        renderLayer: 'back',
        spikeComponent: 'FloorCrack',
        spikeCrackBranches: 6,
      });
      for (let i = 0; i < 4; i++) {
        const a = dirAngle + (i - 1.5) * 0.45;
        host.spawnParticle({
          kind: 'fragment',
          x,
          y,
          vx: Math.cos(a) * 185,
          vy: Math.sin(a) * 185,
          drag: 5.5,
          size: 8 * clampedScale,
          endSize: 5.2,
          rot: a,
          maxLife: 0.22,
          curve: 'snap_out',
          color: '#FF4DA6',
          deepColor: '#18041C',
          rank: 'SS',
          renderLayer: 'front',
          spikeComponent: 'Shard',
          spikeShardTemplate: 'prism',
        });
      }
      break;
    }

    // ========================================================================
    // 3. NISHIKAWA (S+ — `thunder_sovereign`): Phase 2C [SmearArc] + [Starburst >=0.5H] + [FloorCrack >=3px] + [bolt Shard]
    // ========================================================================
    case 'exc_nishikawa_energize': {
      const threshold4mY = CONFIG.court.floorY - 172;
      EXCLUSIVE_SKILL_OVERLAYS.triggerAltitudeThresholdLine(x, threshold4mY, '#FACC15');
      host.spawnParticle({
        kind: 'ring',
        x,
        y: CONFIG.court.floorY - 2,
        size: 16 * clampedScale,
        endSize: Math.min(56 * clampedScale, H * 0.48),
        aspect: 0.28,
        maxLife: 0.26,
        curve: 'snap_out',
        color: '#FACC15',
        deepColor: '#1E1B4B',
        rank: 'S+',
        renderLayer: 'back',
        spikeComponent: 'LineRing',
        spikeRingShape: 'ellipse',
        spikeRingMotif: 'ticks',
      });
      for (let i = 0; i < 4; i++) {
        host.spawnParticle({
          kind: 'fragment',
          x: x + (i - 1.5) * 12,
          y: CONFIG.court.floorY - 18 - i * 14,
          vx: (i - 1.5) * 28,
          vy: -145,
          drag: 4.6,
          size: 8.5 * clampedScale,
          endSize: 5.5,
          rot: -Math.PI * 0.5,
          maxLife: 0.24,
          curve: 'snap_out',
          color: '#FACC15',
          deepColor: '#1E1B4B',
          rank: 'S+',
          renderLayer: 'front',
          spikeComponent: 'Shard',
          spikeShardTemplate: 'bolt',
        });
      }
      break;
    }

    case 'exc_nishikawa_thunder_spike': {
      if (host.triggerImpactFrame) {
        host.triggerImpactFrame('S+', 'thunder_sovereign', x, y, cosA, sinA);
      }
      if (host.spawnGroundDecal) {
        host.spawnGroundDecal(x, CONFIG.court.floorY + 1, 'crack_ring', 'S+', '#FACC15', '#FACC15', '#1E1B4B', 44, 0.75);
      }
      // Large Shape 1: Neon thunder SmearArc along swing trajectory
      host.spawnParticle({
        kind: 'slash',
        x: x - cosA * 10,
        y: y - sinA * 10,
        size: vfxUnitsToPx(0.8 * clampedScale, H),
        endSize: vfxUnitsToPx(0.86 * clampedScale, H),
        rot: dirAngle,
        maxLife: 0.18,
        curve: 'snap_out',
        color: '#FACC15',
        colorEnd: '#38BDF8',
        deepColor: '#1E1B4B',
        rank: 'S+',
        charHeightH: H,
        renderLayer: 'back',
        spikeComponent: 'SmearArc',
      });
      // Large Shape 2: Crisp 12-ray thunder Starburst (>= 0.5H)
      host.spawnParticle({
        kind: 'star',
        x,
        y,
        size: Math.max(vfxUnitsToPx(0.6 * clampedScale, H), 62),
        endSize: vfxUnitsToPx(0.25 * clampedScale, H),
        maxLife: 0.15,
        curve: 'snap_out',
        color: '#FACC15',
        deepColor: '#1E1B4B',
        rank: 'S+',
        charHeightH: H,
        renderLayer: 'back',
        spikeComponent: 'Starburst',
        variantVal: 12,
      });
      // Large Shape 3: Thick >= 3px Lightning FloorCrack at court floor
      host.spawnParticle({
        kind: 'shockwave',
        x,
        y: CONFIG.court.floorY,
        size: vfxUnitsToPx(0.56 * clampedScale, H),
        endSize: vfxUnitsToPx(0.7 * clampedScale, H),
        maxLife: 0.28,
        curve: 'snap_out',
        color: '#FACC15',
        deepColor: '#1E1B4B',
        rank: 'S+',
        charHeightH: H,
        renderLayer: 'back',
        spikeComponent: 'FloorCrack',
        spikeCrackBranches: 7,
      });
      // Component 3: 5 crisp bolt Shards
      const count = host.getScaledCount(5, 3);
      for (let i = 0; i < count; i++) {
        const a = dirAngle + (i / Math.max(1, count - 1) - 0.5) * 1.05;
        host.spawnParticle({
          kind: 'fragment',
          x: x + Math.cos(a) * 10,
          y: y + Math.sin(a) * 10,
          vx: Math.cos(a) * 210,
          vy: Math.sin(a) * 210,
          drag: 5.8,
          size: 8.5 * clampedScale,
          endSize: 5.5,
          rot: a,
          maxLife: 0.24,
          curve: 'snap_out',
          color: '#FACC15',
          deepColor: '#1E1B4B',
          rank: 'S+',
          renderLayer: 'front',
          spikeComponent: 'Shard',
          spikeShardTemplate: 'bolt',
        });
      }
      break;
    }

    case 'exc_nishikawa_double_spike': {
      host.spawnParticle({
        kind: 'ring',
        x,
        y,
        size: 12 * clampedScale,
        endSize: 40 * clampedScale,
        maxLife: 0.2,
        curve: 'snap_out',
        color: '#FACC15',
        deepColor: '#1E1B4B',
        rank: 'S+',
        renderLayer: 'front',
        spikeComponent: 'LineRing',
        spikeRingShape: 'circle',
        spikeRingMotif: 'ticks',
      });
      host.spawnParticle({
        kind: 'star',
        x,
        y,
        size: 26 * clampedScale,
        endSize: 12 * clampedScale,
        maxLife: 0.14,
        curve: 'snap_out',
        color: '#FACC15',
        deepColor: '#1E1B4B',
        rank: 'S+',
        renderLayer: 'front',
        spikeComponent: 'Starburst',
        variantVal: 8,
      });
      break;
    }

    // ========================================================================
    // 4. AKIRA (S+ — `supernova_corona`): Phase 2C [SmearArc] + [FlameSprite] + [12-ray Starburst >=0.5H] + [star Shard]
    // ========================================================================
    case 'exc_akira_supernova_break':
    case 'exc_akira_starburst_swing':
    case 'exc_akira_eclipse_feint': {
      if (activeSkillId === 'exc_akira_supernova_break' && host.triggerImpactFrame) {
        host.triggerImpactFrame('S+', 'supernova_corona', x, y, cosA, sinA);
      }
      // Large Shape 1: Bold SmearArc along strike
      host.spawnParticle({
        kind: 'slash',
        x: x - cosA * 8,
        y: y - sinA * 8,
        size: vfxUnitsToPx(0.75 * clampedScale, H),
        endSize: vfxUnitsToPx(0.82 * clampedScale, H),
        rot: dirAngle,
        maxLife: 0.18,
        curve: 'snap_out',
        color: '#FF4F7B',
        colorEnd: '#FFE885',
        deepColor: '#3B0719',
        rank: 'S+',
        charHeightH: H,
        renderLayer: 'back',
        spikeComponent: 'SmearArc',
      });
      // Large Shape 2: Crisp 3-tier FlameSprite on supernova break
      if (activeSkillId === 'exc_akira_supernova_break') {
        host.spawnParticle({
          kind: 'flame',
          x: x - cosA * 6,
          y: y - sinA * 6,
          vx: cosA * 40,
          vy: sinA * 40,
          drag: 4.5,
          size: 32 * clampedScale,
          endSize: 14 * clampedScale,
          rot: dirAngle,
          maxLife: 0.22,
          curve: 'snap_out',
          color: '#FF4F7B',
          deepColor: '#3B0719',
          rank: 'S+',
          charHeightH: H,
          renderLayer: 'back',
          spikeComponent: 'FlameSprite',
        });
      }
      // Large Shape 3: 12-ray Starburst impact stamp (>= 0.5H, 2-3f peak)
      host.spawnParticle({
        kind: 'star',
        x,
        y,
        size: Math.max(vfxUnitsToPx(0.56 * clampedScale, H), 60),
        endSize: vfxUnitsToPx(0.24 * clampedScale, H),
        maxLife: 0.16,
        curve: 'snap_out',
        color: '#FF4F7B',
        deepColor: '#3B0719',
        rank: 'S+',
        charHeightH: H,
        renderLayer: 'back',
        spikeComponent: 'Starburst',
        variantVal: 12,
      });
      // Shards (<= 8): 5 star Shards
      for (let i = 0; i < 5; i++) {
        const a = dirAngle + (i - 2) * 0.48;
        host.spawnParticle({
          kind: 'fragment',
          x,
          y,
          vx: Math.cos(a) * 195,
          vy: Math.sin(a) * 195,
          drag: 5.5,
          size: 8.5 * clampedScale,
          endSize: 5.5,
          rot: a,
          maxLife: 0.24,
          curve: 'snap_out',
          color: '#FF4F7B',
          deepColor: '#3B0719',
          rank: 'S+',
          renderLayer: 'front',
          spikeComponent: 'Shard',
          spikeShardTemplate: 'star',
        });
      }
      break;
    }

    // ========================================================================
    // 5. CELESTE (S+ — `astral_symphony`): [bolt_spear Streak] + [ring_hex LineRing] + [note Shard]
    // ========================================================================
    case 'exc_celeste_symphony_stance':
    case 'exc_celeste_celestial_orbit':
    case 'exc_celeste_skyball': {
      const isAdagio = (payload.stance ?? '').toLowerCase() === 'adagio';
      const primary = isAdagio ? '#7F6BFF' : '#F59E0B';
      host.spawnParticle({
        kind: 'ring',
        x,
        y,
        size: 16 * clampedScale,
        endSize: Math.min(54 * clampedScale, H * 0.46),
        aspect: 0.52,
        maxLife: 0.26,
        curve: 'pulse',
        color: primary,
        deepColor: '#130D33',
        rank: 'S+',
        renderLayer: 'back',
        spikeComponent: 'LineRing',
        spikeRingShape: 'ellipse',
        spikeRingMotif: 'dots',
        spikeConcentric: 1,
      });
      host.spawnParticle({
        kind: 'flash',
        x,
        y,
        size: 11 * clampedScale,
        endSize: 5 * clampedScale,
        maxLife: 0.22,
        curve: 'pulse',
        color: primary,
        deepColor: '#130D33',
        rank: 'S+',
        renderLayer: 'front',
        spikeComponent: 'Orb',
      });
      const notes = Math.max(2, Math.min(4, payload.stackCount ?? 3));
      for (let i = 0; i < notes; i++) {
        const a = (i / notes) * TAU;
        host.spawnParticle({
          kind: 'fragment',
          x: x + Math.cos(a) * 16,
          y: y + Math.sin(a) * 10,
          vx: Math.cos(a) * 110,
          vy: -85,
          drag: 4.8,
          size: 8.5 * clampedScale,
          endSize: 5.5,
          rot: 0,
          maxLife: 0.25,
          curve: 'pulse',
          color: primary,
          deepColor: '#130D33',
          rank: 'S+',
          renderLayer: 'front',
          spikeComponent: 'Shard',
          spikeShardTemplate: 'note',
        });
      }
      break;
    }

    // ========================================================================
    // 6. VALKYRIE (S+ — `polaris_bastion`): Phase 2C [BlockCrescent / hex LineRing <= 1.0H x 1.1H] + [Starburst] + [star Shard]
    // ========================================================================
    case 'exc_valkyrie_aegis_polaris':
    case 'exc_valkyrie_north_star': {
      const chargeRatio = payload.chargeRatio ?? 0.85;
      EXCLUSIVE_SKILL_OVERLAYS.updatePolarisNetGrid(chargeRatio, 0.78);
      const locked = chargeRatio >= 0.78;
      const primary = locked ? '#FDE047' : '#4E5CE6';
      const maxHalfW = vfxUnitsToPx(VFX_BLOCK_SHIELD_MAX_WIDTH_H * 0.44, H);
      const maxHalfH = vfxUnitsToPx(VFX_BLOCK_SHIELD_MAX_HEIGHT_H * 0.44, H);
      const clampedCy = Math.min(CONFIG.court.floorY - maxHalfH - 2, y);

      // Large Shape 1: Bold Phase 2C BlockCrescent shield (bounded <= 1.0H x 1.1H)
      host.spawnParticle({
        kind: 'plate',
        x,
        y: clampedCy,
        size: maxHalfH * 0.92,
        endSize: maxHalfH,
        rot: 0,
        maxLife: 0.28,
        curve: 'snap_out',
        color: primary,
        colorEnd: '#FFE27A',
        deepColor: '#0F172A',
        rank: 'S+',
        charHeightH: H,
        isBlockShield: true,
        renderLayer: 'back',
        spikeComponent: 'BlockCrescent',
      });
      // Large Shape 2: Crisp Starburst at shield contact
      host.spawnParticle({
        kind: 'star',
        x,
        y: clampedCy,
        size: Math.max(vfxUnitsToPx(0.38 * clampedScale, H), 34),
        endSize: vfxUnitsToPx(0.16 * clampedScale, H),
        maxLife: 0.16,
        curve: 'snap_out',
        color: primary,
        deepColor: '#0F172A',
        rank: 'S+',
        charHeightH: H,
        isBlockShield: true,
        renderLayer: 'front',
        spikeComponent: 'Starburst',
        variantVal: 8,
      });
      break;
    }

    case 'exc_valkyrie_starlight_crush': {
      if (host.triggerImpactFrame) {
        host.triggerImpactFrame('S+', 'polaris_bastion', x, y, cosA, sinA);
      }
      const maxHalfW = vfxUnitsToPx(VFX_BLOCK_SHIELD_MAX_WIDTH_H * 0.44, H);
      const clampedCy = Math.min(CONFIG.court.floorY - maxHalfW - 4, y);
      // Large Shape 1: BlockCrescent <= 1.0H
      host.spawnParticle({
        kind: 'plate',
        x,
        y: clampedCy,
        size: maxHalfW * 0.88,
        endSize: maxHalfW,
        rot: dirAngle,
        maxLife: 0.25,
        curve: 'snap_out',
        color: '#4E5CE6',
        colorEnd: '#FDE047',
        deepColor: '#0F172A',
        rank: 'S+',
        charHeightH: H,
        isBlockShield: true,
        renderLayer: 'back',
        spikeComponent: 'BlockCrescent',
      });
      // Large Shape 2: >= 0.5H Starburst
      host.spawnParticle({
        kind: 'star',
        x,
        y: clampedCy,
        size: Math.max(vfxUnitsToPx(0.52 * clampedScale, H), 56),
        endSize: vfxUnitsToPx(0.22 * clampedScale, H),
        maxLife: 0.18,
        curve: 'snap_out',
        color: '#4E5CE6',
        deepColor: '#0F172A',
        rank: 'S+',
        charHeightH: H,
        isBlockShield: true,
        renderLayer: 'front',
        spikeComponent: 'Starburst',
        variantVal: 10,
      });
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + Math.PI * 0.25;
        host.spawnParticle({
          kind: 'fragment',
          x,
          y: clampedCy,
          vx: Math.cos(a) * 165,
          vy: Math.sin(a) * 165,
          drag: 5.5,
          size: 8.5 * clampedScale,
          endSize: 5.5,
          rot: a,
          maxLife: 0.22,
          curve: 'snap_out',
          color: '#4E5CE6',
          deepColor: '#0F172A',
          rank: 'S+',
          isBlockShield: true,
          renderLayer: 'front',
          spikeComponent: 'Shard',
          spikeShardTemplate: 'star',
        });
      }
      break;
    }

    default: {
      host.spawnParticle({
        kind: 'ring',
        x,
        y,
        size: 16 * clampedScale,
        endSize: 48 * clampedScale,
        maxLife: 0.24,
        curve: 'snap_out',
        color: resolvedSig.primaryColor,
        deepColor: resolvedSig.deepColor,
        rank: resolvedSig.rank ?? 'S+',
        renderLayer: 'back',
        spikeComponent: 'LineRing',
        spikeRingShape: 'circle',
        spikeRingMotif: 'cardinal',
      });
      break;
    }
  }
  return true;
}

/**
 * Renders the 6 bespoke procedural Back Auras for Group `'signature'` (Rank S+ & SS),
 * directly reflecting live character state (gauge progress, active stance, stack count, overdrive).
 */
export function drawSignatureAuraBack(
  ctx: CanvasRenderingContext2D,
  auraCtx: AuraRenderContext,
  sig: AuraSignature,
  rx: number,
  ry: number,
  intensity: number
): void {
  const cx = auraCtx.x;
  const cy = auraCtx.y;
  const gy = auraCtx.groundY;
  const t = auraCtx.poseTime;
  const charId = sig.characterId;
  const profile = CHARACTER_VFX_PROFILES[charId];
  const mat = VFX_MATERIALS[profile?.materialId ?? sig.materialId ?? 'crimson_eclipse'];
  const gauge = Math.max(0, Math.min(1, auraCtx.gaugeProgress ?? intensity));
  const stacks = Math.max(0, Math.round(auraCtx.stackCount ?? 0));
  const stance = (auraCtx.stance ?? '').toLowerCase();
  const backdrop = auraCtx.backdrop ?? 'court';
  const isCourt = backdrop === 'court';
  const outlineHex = resolveVfxOutlineColor(mat.colorDeep);
  const useSparkLighter = isLighterAllowed(backdrop, true);

  ctx.save();
  ctx.globalCompositeOperation = 'source-over';

  switch (mat.id) {
    // 1. NC_Nhan (`crimson_eclipse`): crimson pulse + Overdrive gold trim (Rule 1: NO dark disc behind torso)
    case 'crimson_eclipse': {
      const isOverdrive = Boolean(auraCtx.overdriveActive) || intensity > 0.72;
      const beat = 1 + Math.sin(t * (isOverdrive ? 14 : 9)) * 0.08;

      // 5 flow-reactive crimson/gold energy blades behind torso with crisp 2px colorDeep outline
      const vx = auraCtx.vx ?? 0;
      const vy = auraCtx.vy ?? 0;
      const flowShiftX = Math.max(-rx * 0.42, Math.min(rx * 0.42, -vx * 0.035));
      const flowShiftY = Math.max(-ry * 0.22, Math.min(ry * 0.22, -vy * 0.02));

      for (let i = -2; i <= 2; i++) {
        const lane = i * rx * 0.32;
        const hMult = i === 0 ? 1.15 : Math.abs(i) === 1 ? 0.98 : 0.78;
        const rootX = cx + lane;
        const baseY = cy + ry * 0.58;
        const tipX = rootX + flowShiftX + Math.sin(t * 10 + i) * 4.5;
        const tipY = baseY - ry * 1.32 * hMult * beat + flowShiftY;
        const halfW = rx * 0.15;

        ctx.beginPath();
        ctx.moveTo(rootX - halfW, baseY);
        ctx.quadraticCurveTo(rootX + flowShiftX * 0.4, (baseY + tipY) * 0.5, tipX, tipY);
        ctx.quadraticCurveTo(rootX + halfW, (baseY + tipY) * 0.5, rootX + halfW, baseY);
        ctx.closePath();

        ctx.globalAlpha = (isCourt ? (isOverdrive ? 0.78 : 0.68) : VFX_CORE_FILL_MAX_ALPHA) * intensity;
        ctx.fillStyle = isOverdrive && (i & 1) !== 0 ? '#FBBF24' : mat.colorPrimary;
        ctx.fill();

        ctx.globalAlpha = 0.86 * intensity;
        ctx.strokeStyle = outlineHex;
        ctx.lineWidth = VFX_OUTLINE_WIDTH_PX;
        ctx.stroke();
      }
      break;
    }

    // 2. CN_Nghiem (`multiverse_prism`): Mirage (horizontal speed ribbons) vs Phantom (chromatic glitch suspension)
    case 'multiverse_prism': {
      const isPhantom = stance === 'phantom';

      if (isPhantom) {
        // Phantom Stance: floating chromatic-split prism rings with 2px dark contour
        const shift = 3.5;
        for (let k = -1; k <= 1; k += 2) {
          ctx.beginPath();
          ctx.ellipse(
            cx + k * shift,
            cy - Math.sin(t * 3.6) * 5,
            rx * 0.84,
            ry * 0.68,
            k * 0.14,
            0,
            TAU
          );
          ctx.globalAlpha = (isCourt ? 0.72 : 0.52) * intensity;
          ctx.strokeStyle = outlineHex;
          ctx.lineWidth = 2.0 + VFX_OUTLINE_WIDTH_PX;
          ctx.stroke();

          ctx.globalAlpha = (isCourt ? 0.84 : 0.66) * intensity;
          ctx.strokeStyle = k < 0 ? '#FF4DA6' : '#38BDF8';
          ctx.lineWidth = 2.0;
          ctx.stroke();
        }
      } else {
        // Mirage Stance: crisp horizontal pink-white speed ribbons with 2px dark contour
        for (let i = 0; i < 5; i++) {
          const bandY = cy - ry * 0.5 + i * (ry * 0.25);
          const sweep = Math.sin(t * 11 + i * 1.4) * (rx * 0.2);
          const span = rx * (0.98 - Math.abs(i - 2) * 0.14);
          ctx.beginPath();
          ctx.moveTo(cx - span + sweep, bandY);
          ctx.lineTo(cx + span + sweep, bandY);

          ctx.globalAlpha = (isCourt ? 0.72 : 0.52) * intensity;
          ctx.strokeStyle = outlineHex;
          ctx.lineWidth = 1.7 + VFX_OUTLINE_WIDTH_PX;
          ctx.stroke();

          ctx.globalAlpha = (isCourt ? 0.86 : 0.68) * intensity;
          ctx.strokeStyle = (i & 1) === 0 ? '#FF4DA6' : '#38BDF8';
          ctx.lineWidth = 1.7;
          ctx.stroke();
        }
      }
      break;
    }

    // 3. Nishikawa (`thunder_sovereign`): Energize column climbing from shoes to head as gauge charges 0 -> 1
    case 'thunder_sovereign': {
      const colHeight = ry * (0.65 + gauge * 0.88);
      const step = Math.floor(t * 20);

      for (let sIdx = 0; sIdx < 4; sIdx++) {
        const laneX = cx + (sIdx - 1.5) * (rx * 0.4);
        ctx.beginPath();
        for (let seg = 0; seg <= 5; seg++) {
          const frac = seg / 5;
          const py = gy - frac * colHeight;
          const jitter =
            seg === 0
              ? 0
              : Math.sin(step * 1.7 + sIdx * 2.3 + seg * 3.1) * (rx * 0.16 * (0.4 + gauge * 0.6));
          if (seg === 0) ctx.moveTo(laneX, py);
          else ctx.lineTo(laneX + jitter, py);
        }

        // 2px dark ink contour so yellow/cyan lightning pops clearly on bright court
        ctx.globalAlpha = (isCourt ? 0.78 : 0.58) * intensity;
        ctx.strokeStyle = outlineHex;
        ctx.lineWidth = ((sIdx & 1) === 0 ? 2.2 : 1.6) + VFX_OUTLINE_WIDTH_PX;
        ctx.stroke();

        ctx.globalAlpha = (0.64 + gauge * 0.3) * intensity;
        ctx.strokeStyle = (sIdx & 1) === 0 ? '#FACC15' : '#38BDF8';
        ctx.lineWidth = (sIdx & 1) === 0 ? 2.2 : 1.5;
        ctx.stroke();
      }
      break;
    }

    // 4. Akira (`supernova_corona`): Mid-air implosion stars & corona ring (Rule 1: NO solid black circle behind shoulders)
    case 'supernova_corona': {
      const isEclipse = gauge >= 0.8;
      const ringR = rx * (0.72 + Math.sin(t * 9) * 0.04);

      ctx.beginPath();
      ctx.arc(cx, cy - ry * 0.12, ringR, 0, TAU);
      // 2px dark outer ring contour instead of filled dark disc
      ctx.globalAlpha = (isCourt ? 0.84 : 0.72) * intensity;
      ctx.strokeStyle = outlineHex;
      ctx.lineWidth = (isEclipse ? 3.0 : 2.0) + VFX_OUTLINE_WIDTH_PX * 1.3;
      ctx.stroke();

      ctx.globalAlpha = (isEclipse ? 0.92 : 0.74) * intensity;
      ctx.strokeStyle = isEclipse ? '#FFE885' : '#FF4F7B';
      ctx.lineWidth = isEclipse ? 2.8 : 2.0;
      ctx.stroke();

      // Inward-converging star motes (small spark particles may use 'lighter' ONLY on dark preview)
      ctx.globalCompositeOperation = useSparkLighter ? 'lighter' : 'source-over';
      for (let i = 0; i < 5; i++) {
        const cycle = 1 - ((t * 1.8 + i * 0.2) % 1);
        const a = t * 2.4 + (i * TAU) / 5;
        const r = rx * (0.28 + cycle * 0.74);
        const sx = cx + Math.cos(a) * r;
        const sy = cy - ry * 0.12 + Math.sin(a) * r;
        const starR = 6.5 * (1 - cycle * 0.38);
        drawVfxAtlasSprite(
          ctx,
          'star_4pt',
          sx,
          sy,
          starR,
          starR,
          a,
          0.76 * intensity,
          '#FF4F7B',
          '#FFE885',
          '#FFFFFF',
          outlineHex
        );
      }
      ctx.globalCompositeOperation = 'source-over';
      break;
    }

    // 5. Celeste (`astral_symphony`): Allegro (gold-amber fast pulse) vs Adagio (indigo-violet staff rings) + 1..5 orbiting stars
    case 'astral_symphony': {
      const isAdagio = stance === 'adagio';
      const primary = isAdagio ? '#7F6BFF' : '#F59E0B';
      const secondary = isAdagio ? '#38BDF8' : '#FFEFA8';
      const pulseSpeed = isAdagio ? 3.2 : 9.5;
      const pulse = 1 + Math.sin(t * pulseSpeed) * (isAdagio ? 0.04 : 0.08);

      // Musical staff concentric rings with 2px dark contour
      const staffLines = isAdagio ? 3 : 2;
      for (let r = 0; r < staffLines; r++) {
        ctx.beginPath();
        ctx.ellipse(
          cx,
          cy - ry * 0.08,
          rx * (0.7 + r * 0.15) * pulse,
          ry * (0.46 + r * 0.11) * pulse,
          -0.22,
          0,
          TAU
        );
        ctx.globalAlpha = (isCourt ? 0.68 : 0.48) * (1 - r * 0.16) * intensity;
        ctx.strokeStyle = outlineHex;
        ctx.lineWidth = 1.5 + VFX_OUTLINE_WIDTH_PX;
        ctx.stroke();

        ctx.globalAlpha = (isCourt ? 0.84 : 0.64) * (1 - r * 0.14) * intensity;
        ctx.strokeStyle = r === 0 ? secondary : primary;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // 1 to 5 orbiting stars matching Celestial Alignment stacks (minimum 1 visible when aura active)
      ctx.globalCompositeOperation = useSparkLighter ? 'lighter' : 'source-over';
      const starCount = Math.max(1, Math.min(5, stacks > 0 ? stacks : 3));
      for (let i = 0; i < starCount; i++) {
        const a = t * (isAdagio ? 1.4 : 2.6) + (i * TAU) / starCount;
        const ox = Math.cos(a) * rx * 0.88;
        const oy = Math.sin(a) * ry * 0.34;
        const tiltX = ox * 0.94 - oy * -0.25;
        const tiltY = ox * -0.25 + oy * 0.94;
        const sx = cx + tiltX;
        const sy = cy - ry * 0.22 + tiltY;

        const drew = drawVfxAtlasSprite(
          ctx,
          'star_4pt',
          sx,
          sy,
          7.2,
          7.2,
          a,
          0.84 * intensity,
          primary,
          secondary,
          '#FFFFFF',
          outlineHex
        );
        if (!drew) {
          ctx.globalAlpha = 0.84 * intensity;
          ctx.fillStyle = secondary;
          ctx.beginPath();
          ctx.arc(sx, sy, 4.0, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = outlineHex;
          ctx.lineWidth = VFX_OUTLINE_WIDTH_PX;
          ctx.stroke();
        }
      }
      ctx.globalCompositeOperation = 'source-over';
      break;
    }

    // 6. Valkyrie (`polaris_bastion`): 1..4 North Star crown rays behind head + hexagonal Polaris shield
    case 'polaris_bastion': {
      const locked = gauge >= 0.78;
      const rayCount = Math.max(1, Math.min(4, stacks > 0 ? stacks : 2));
      const headY = cy - ry * 0.52;

      // 1..4 North Star crown rays behind the head with crisp 2px dark contour
      for (let i = 0; i < rayCount; i++) {
        const norm = rayCount === 1 ? 0 : (i / (rayCount - 1) - 0.5) * 2;
        const angle = -Math.PI * 0.5 + norm * 0.48;
        const len = ry * (0.48 + (locked ? 0.14 : 0));
        const tipX = cx + Math.cos(angle) * len;
        const tipY = headY + Math.sin(angle) * len;
        const perpX = -Math.sin(angle) * 4.2;
        const perpY = Math.cos(angle) * 4.2;

        ctx.beginPath();
        ctx.moveTo(cx - perpX, headY - perpY);
        ctx.lineTo(tipX, tipY);
        ctx.lineTo(cx + perpX, headY + perpY);
        ctx.closePath();

        ctx.globalAlpha = Math.min(VFX_CORE_FILL_MAX_ALPHA, (locked ? 0.55 : 0.48)) * intensity;
        ctx.fillStyle = locked || (i & 1) === 0 ? '#FDE047' : '#4E5CE6';
        ctx.fill();

        ctx.globalAlpha = 0.86 * intensity;
        ctx.strokeStyle = outlineHex;
        ctx.lineWidth = VFX_OUTLINE_WIDTH_PX;
        ctx.stroke();
      }

      // Hexagonal bastion halo behind shoulders: strictly source-over, primaryColor <= 0.55 + 2px deep border
      const haloR = Math.min(rx * 0.68, auraCtx.height * VFX_BLOCK_SHIELD_MAX_WIDTH_H * 0.32);
      drawVfxAtlasSprite(
        ctx,
        'hex_cell',
        cx,
        cy - ry * 0.06,
        haloR,
        haloR,
        t * 0.4,
        Math.min(VFX_CORE_FILL_MAX_ALPHA, 0.52) * intensity,
        locked ? '#FDE047' : '#4E5CE6',
        '#FFE27A',
        '#FFFFFF',
        outlineHex
      );
      break;
    }

    default:
      break;
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
}

/**
 * Renders the Front Rim Light & Accents (Layer 3) for Group `'signature'` (S+ & SS).
 * Rule 3 & 5: Thin streaks only, kept below the head/face zone (0.75H..1.0H),
 * rendered in source-over with 2px dark contour on court.
 */
export function drawSignatureAuraFront(
  ctx: CanvasRenderingContext2D,
  auraCtx: AuraRenderContext,
  sig: AuraSignature,
  rx: number,
  ry: number,
  intensity: number
): void {
  const cx = auraCtx.x;
  const cy = auraCtx.y;
  const t = auraCtx.poseTime;
  const charId = sig.characterId;
  const profile = CHARACTER_VFX_PROFILES[charId];
  const mat = VFX_MATERIALS[profile?.materialId ?? sig.materialId ?? 'crimson_eclipse'];
  const isCompact = auraCtx.quality === 'medium';
  const streakCount = isCompact ? 2 : 4;
  const outlineHex = resolveVfxOutlineColor(mat.colorDeep);
  const headSafeFloorY = auraCtx.groundY - auraCtx.height * 0.72;

  ctx.save();
  ctx.globalCompositeOperation = 'source-over';

  if (mat.id === 'crimson_eclipse') {
    const isOverdrive = Boolean(auraCtx.overdriveActive) || intensity > 0.65;
    for (let i = 0; i < streakCount; i++) {
      const side = (i & 1) === 0 ? -1 : 1;
      const sx = cx + side * rx * (0.64 + (i >> 1) * 0.14);
      const sy = Math.max(headSafeFloorY + 10, cy - ry * 0.16 + (i >> 1) * ry * 0.34);
      ctx.beginPath();
      ctx.moveTo(sx - side * 5, sy + 9);
      ctx.lineTo(sx + side * 5, sy - 9);

      ctx.globalAlpha = Math.min(0.76, 0.7 * intensity);
      ctx.strokeStyle = outlineHex;
      ctx.lineWidth = 2.0 + VFX_OUTLINE_WIDTH_PX;
      ctx.stroke();

      ctx.globalAlpha = Math.min(0.86, 0.78 * intensity);
      ctx.strokeStyle = isOverdrive ? '#FBBF24' : '#E11D48';
      ctx.lineWidth = 1.9;
      ctx.stroke();
    }
  } else if (mat.id === 'multiverse_prism') {
    for (let i = 0; i < streakCount; i++) {
      const side = (i & 1) === 0 ? -1 : 1;
      const sx = cx + side * rx * 0.68;
      const sy = Math.max(headSafeFloorY + 10, cy - ry * 0.1 + Math.sin(t * 7 + i) * (ry * 0.22));
      ctx.beginPath();
      ctx.moveTo(sx - 7, sy);
      ctx.lineTo(sx + 7, sy);

      ctx.globalAlpha = Math.min(0.72, 0.66 * intensity);
      ctx.strokeStyle = outlineHex;
      ctx.lineWidth = 1.8 + VFX_OUTLINE_WIDTH_PX;
      ctx.stroke();

      ctx.globalAlpha = Math.min(0.84, 0.76 * intensity);
      ctx.strokeStyle = (i & 1) === 0 ? '#FF4DA6' : '#38BDF8';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
  } else {
    for (let i = 0; i < streakCount; i++) {
      const side = (i & 1) === 0 ? -1 : 1;
      const sx = cx + side * rx * 0.66;
      const sy = Math.max(headSafeFloorY + 10, cy - ry * 0.12 + (i >> 1) * (ry * 0.34));
      const color = (i & 1) === 0 ? mat.colorSecondary : mat.colorPrimary;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 7);
      ctx.lineTo(sx + side * 4.5, sy);
      ctx.lineTo(sx, sy + 7);

      ctx.globalAlpha = Math.min(0.74, 0.68 * intensity);
      ctx.strokeStyle = outlineHex;
      ctx.lineWidth = 1.9 + VFX_OUTLINE_WIDTH_PX;
      ctx.stroke();

      ctx.globalAlpha = Math.min(0.84, 0.76 * intensity);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
}
