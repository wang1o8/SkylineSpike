// Modular Zero-GC Exclusive & Tiered Trail System for all 27 characters.
// Separates ball/dash/action trail rendering and wake emission from core Skill VFX.
// Supports 8 named Exclusive Trails (`nc_nhan`, `cn_nghiem`, `nishikawa`, `akira`,
// `celeste`, `valkyrie`, `sora`, `hana`) + Rank-tiered Default Trails for the remaining 19 characters,
// across 5 composable archetypes:
//   1. `trail_afterimage_ghost`
//   2. `trail_ribbon_layered`
//   3. `trail_particle_wake`
//   4. `trail_lightning_chain`
//   5. `trail_distortion_wake`
// Strictly ZERO ctx.shadowBlur and ZERO per-frame array allocations.

import {
  CHARACTER_VFX_PROFILES,
  resolveAuthoritativeCharacterRank,
  type CharacterVfxProfile,
  type ExclusiveTrailArchetype,
  type ExclusiveTrailConfig,
  type ExclusiveTrailId,
  type ExclusiveTrailTrigger,
} from '../skillVfx.ts';
import type { EffectsManager } from '../effects.ts';
import { VFX_DEFAULT_CHAR_HEIGHT_H } from '../vfxLimits.ts';
import {
  drawSpikeElementalTrail,
  getSpikeSkillRecipe,
} from './vfxSpike.ts';
import { hexWithAlpha } from '../vfxShapes.ts';
import {
  RANK_VFX_POLICY,
  VFX_MATERIALS,
  type CharacterRank,
  type MaterialDef,
} from './vfxMaterials.ts';
import { drawSignatureBallTrail } from './characterVfxCore.ts';
import { isSignatureTrailOwner } from './characterVfxSpec.ts';

export interface ResolvedTrailDescriptor {
  characterId: string;
  rank: CharacterRank;
  isExclusive: boolean;
  exclusiveId: ExclusiveTrailId | null;
  archetypes: readonly ExclusiveTrailArchetype[];
  triggers: readonly ExclusiveTrailTrigger[];
  primaryColor: string;
  secondaryColor: string;
  coreColor: string;
  deepColor: string;
  colors: readonly string[];
  afterimageCount: number;
  ribbonWidthMult: number;
  useLighter: boolean;
  chromaticShiftPx: number;
  flightMoteShape: CharacterVfxProfile['shapes']['flightMote'];
  flightMoteIntervalSec: number;
}

export interface TrailSamplePoint {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  maxAge: number;
}

export interface GhostAfterimageNode {
  active: boolean;
  target: 'ball' | 'dash';
  characterId: string;
  x: number;
  y: number;
  radius: number;
  rotation: number;
  color: string;
  secondaryColor: string;
  life: number;
  maxLife: number;
  baseAlpha: number;
}

export interface DashTrailStream {
  active: boolean;
  characterId: string;
  descriptor: ResolvedTrailDescriptor | null;
  timer: number;
  moteTimer: number;
  head: number;
  count: number;
  points: TrailSamplePoint[];
}

const BALL_TRAIL_CAPACITY = 24;
const DASH_TRAIL_CAPACITY = 16;
const GHOST_POOL_CAPACITY = 32;

const DESCRIPTOR_CACHE = new Map<string, ResolvedTrailDescriptor>();

/**
 * Resolves either the character's ExclusiveTrailConfig (for the 8 signature trail characters)
 * or the Rank-tiered Default Trail descriptor (for the other 19 characters).
 */
export function resolveCharacterTrailDescriptor(characterId: string): ResolvedTrailDescriptor {
  const cached = DESCRIPTOR_CACHE.get(characterId);
  if (cached) return cached;

  const profile = CHARACTER_VFX_PROFILES[characterId] ?? CHARACTER_VFX_PROFILES.mei;
  const rank = resolveAuthoritativeCharacterRank(characterId, profile.rank);
  const policy = RANK_VFX_POLICY[rank];
  const mat: MaterialDef = VFX_MATERIALS[profile.materialId];
  const allowOverride = !policy.forbidColorOverride;
  const ov = allowOverride ? profile.colorOverride : undefined;

  const primaryColor = ov?.primaryColor ?? mat.colorPrimary;
  const secondaryColor = ov?.secondaryColor ?? mat.colorSecondary;
  const coreColor = ov?.coreColor ?? mat.colorCore;
  const deepColor = ov?.deepColor ?? mat.colorDeep;
  const exclusive: ExclusiveTrailConfig | undefined = profile.exclusiveTrail;

  let archetypes: readonly ExclusiveTrailArchetype[];
  let triggers: readonly ExclusiveTrailTrigger[];
  let colors: readonly string[];
  let afterimageCount: number;
  let ribbonWidthMult = profile.ribbonWidthMult;

  if (exclusive) {
    archetypes = exclusive.archetypes;
    triggers = exclusive.triggers;
    colors = [
      exclusive.primaryColor ?? primaryColor,
      exclusive.secondaryColor ?? secondaryColor,
      exclusive.coreColor ?? coreColor,
    ];
    afterimageCount = Math.min(policy.maxAfterimage, Math.max(1, profile.afterimageCount));
  } else if (rank === 'C') {
    // Rank C Default: thin monochrome white/ash ribbon, 0 afterimage, no lighter pass
    archetypes = ['trail_ribbon_layered'];
    triggers = ['spike', 'serve_toss'];
    colors = [primaryColor, secondaryColor];
    afterimageCount = 0;
    ribbonWidthMult = Math.min(0.75, profile.ribbonWidthMult);
  } else if (rank === 'B') {
    // Rank B Default: clean 2-color gradient ribbon + 1-2 subtle ghost afterimages
    archetypes = ['trail_ribbon_layered', 'trail_afterimage_ghost'];
    triggers = ['spike', 'serve_toss', 'set', 'block', 'dash'];
    colors = [primaryColor, secondaryColor];
    afterimageCount = Math.min(2, policy.maxAfterimage, Math.max(1, profile.afterimageCount));
  } else {
    // Rank A / S Default: smooth material ribbon + lateral particle wake + ghost afterimages (S denser & brighter than A)
    archetypes = ['trail_ribbon_layered', 'trail_particle_wake', 'trail_afterimage_ghost'];
    triggers = ['spike', 'serve_toss', 'set', 'block', 'feint', 'dash'];
    colors = [primaryColor, secondaryColor, coreColor];
    afterimageCount = Math.min(policy.maxAfterimage, profile.afterimageCount);
    ribbonWidthMult = rank === 'S' ? Math.max(1.08, profile.ribbonWidthMult) : profile.ribbonWidthMult;
  }

  const desc: ResolvedTrailDescriptor = {
    characterId: profile.characterId,
    rank,
    isExclusive: Boolean(exclusive),
    exclusiveId: exclusive?.id ?? null,
    archetypes,
    triggers,
    primaryColor,
    secondaryColor,
    coreColor,
    deepColor,
    colors,
    afterimageCount,
    ribbonWidthMult,
    useLighter: policy.enableLighterPass,
    chromaticShiftPx: mat.chromaticShiftPx,
    flightMoteShape: profile.shapes.flightMote,
    flightMoteIntervalSec: profile.shapes.flightMoteIntervalSec,
  };

  DESCRIPTOR_CACHE.set(characterId, desc);
  return desc;
}

export class ExclusiveTrailSystem {
  // Active ball trail state
  private activeBallDescriptor: ResolvedTrailDescriptor | null = null;
  private activeBallTrigger: ExclusiveTrailTrigger | null = null;
  private ballPoints: TrailSamplePoint[] = [];
  private ballHead: number = 0;
  private ballCount: number = 0;
  private ballMoteTimer: number = 0;

  // Active character dash/action trail state (e.g. NC_Nhan Phantom Gust crimson_afterimage)
  private readonly dashStream: DashTrailStream = {
    active: false,
    characterId: '',
    descriptor: null,
    timer: 0,
    moteTimer: 0,
    head: 0,
    count: 0,
    points: [],
  };

  // Pre-allocated ghost afterimage ring buffer (Zero-GC)
  private readonly ghostPool: GhostAfterimageNode[] = [];
  private ghostCursor: number = 0;

  // Pre-allocated geometry scratch buffers for ribbon/lightning/distortion rendering
  private readonly scratchX = new Float32Array(BALL_TRAIL_CAPACITY);
  private readonly scratchY = new Float32Array(BALL_TRAIL_CAPACITY);
  private readonly scratchNx = new Float32Array(BALL_TRAIL_CAPACITY);
  private readonly scratchNy = new Float32Array(BALL_TRAIL_CAPACITY);
  private readonly scratchFrac = new Float32Array(BALL_TRAIL_CAPACITY);
  private phaseClock: number = 0;

  constructor() {
    for (let i = 0; i < BALL_TRAIL_CAPACITY; i++) {
      this.ballPoints.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        age: 0,
        maxAge: 0.28,
      });
    }
    for (let i = 0; i < DASH_TRAIL_CAPACITY; i++) {
      this.dashStream.points.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        age: 0,
        maxAge: 0.24,
      });
    }
    for (let i = 0; i < GHOST_POOL_CAPACITY; i++) {
      this.ghostPool.push({
        active: false,
        target: 'ball',
        characterId: '',
        x: 0,
        y: 0,
        radius: 16,
        rotation: 0,
        color: '#FFFFFF',
        secondaryColor: '#FFFFFF',
        life: 0,
        maxLife: 0.2,
        baseAlpha: 0.36,
      });
    }
  }

  public clear(): void {
    this.activeBallDescriptor = null;
    this.activeBallTrigger = null;
    this.ballHead = 0;
    this.ballCount = 0;
    this.ballMoteTimer = 0;
    for (let i = 0; i < this.ballPoints.length; i++) {
      this.ballPoints[i].active = false;
    }

    this.dashStream.active = false;
    this.dashStream.descriptor = null;
    this.dashStream.timer = 0;
    this.dashStream.head = 0;
    this.dashStream.count = 0;
    for (let i = 0; i < this.dashStream.points.length; i++) {
      this.dashStream.points[i].active = false;
    }

    for (let i = 0; i < this.ghostPool.length; i++) {
      this.ghostPool[i].active = false;
    }
  }

  public getActiveBallTrail(): {
    descriptor: ResolvedTrailDescriptor | null;
    trigger: ExclusiveTrailTrigger | null;
    sampleCount: number;
  } {
    return {
      descriptor: this.activeBallDescriptor,
      trigger: this.activeBallTrigger,
      sampleCount: this.ballCount,
    };
  }

  public getActiveDashTrail(): {
    active: boolean;
    characterId: string;
    descriptor: ResolvedTrailDescriptor | null;
    sampleCount: number;
  } {
    return {
      active: this.dashStream.active,
      characterId: this.dashStream.characterId,
      descriptor: this.dashStream.descriptor,
      sampleCount: this.dashStream.count,
    };
  }

  public getActiveGhostCount(): number {
    let count = 0;
    for (let i = 0; i < this.ghostPool.length; i++) {
      if (this.ghostPool[i].active) count += 1;
    }
    return count;
  }

  /**
   * Activates a trail trigger ('serve_toss' | 'spike' | 'set' | 'dash' | 'feint' | 'block')
   * for a given character.
   * - If `trigger === 'dash'`, starts/refreshes the athlete body dash stream (e.g. NC_Nhan's `crimson_afterimage` on Phantom Gust).
   * - For ball triggers ('serve_toss' | 'spike' | 'set' | 'feint' | 'block'), binds the ball trail descriptor
   *   and spawns initial `trail_afterimage_ghost` nodes if the character's trail includes that archetype.
   */
  public endBallTrail(): void {
    this.activeBallDescriptor = null;
    this.activeBallTrigger = null;
    this.ballCount = 0;
    for (const node of this.ghostPool) if (node.target === 'ball') node.active=false;
  }

  public activateTrigger(
    characterId: string,
    trigger: ExclusiveTrailTrigger,
    x: number,
    y: number,
    vx: number = 0,
    vy: number = 0,
    radius: number = 16
  ): boolean {
    const desc = resolveCharacterTrailDescriptor(characterId);
    if (!desc.triggers.includes(trigger)) {
      return false;
    }

    if (trigger === 'dash') {
      this.dashStream.active = true;
      this.dashStream.characterId = characterId;
      this.dashStream.descriptor = desc;
      this.dashStream.timer = 0.42;
      this.dashStream.moteTimer = 0;
      this.pushDashSample(x, y, vx, vy);
      if (desc.archetypes.includes('trail_afterimage_ghost') && desc.afterimageCount > 0) {
        this.spawnGhostChain('dash', desc, x, y, vx, vy, radius);
      }
      return true;
    }

    // Ball-bound trigger ('serve_toss' | 'spike' | 'set' | 'feint' | 'block')
    this.activeBallDescriptor = desc;
    this.activeBallTrigger = trigger;
    this.ballHead = 0;
    this.ballCount = 0;
    this.ballMoteTimer = 0;
    this.pushBallSample(x, y, vx, vy);

    if (desc.archetypes.includes('trail_afterimage_ghost') && desc.afterimageCount > 0) {
      this.spawnGhostChain('ball', desc, x, y, vx, vy, radius);
    }
    return true;
  }

  private spawnGhostChain(
    target: 'ball' | 'dash',
    desc: ResolvedTrailDescriptor,
    x: number,
    y: number,
    vx: number,
    vy: number,
    radius: number
  ): void {
    const count = desc.afterimageCount;
    if (count <= 0) return;

    const spd = Math.hypot(vx, vy);
    const nx = spd > 1 ? -vx / spd : -1;
    const ny = spd > 1 ? -vy / spd : 0;
    const stepPx = target === 'dash' ? 15 : 18;

    for (let i = 1; i <= count; i++) {
      const slot = this.ghostPool[this.ghostCursor];
      this.ghostCursor = (this.ghostCursor + 1) % this.ghostPool.length;
      const colorIdx = (i - 1) % desc.colors.length;
      const nextColorIdx = i % desc.colors.length;

      slot.active = true;
      slot.target = target;
      slot.characterId = desc.characterId;
      slot.x = x + nx * stepPx * i;
      slot.y = y + ny * stepPx * i;
      slot.radius = radius * (1 - (i - 1) * 0.06);
      slot.rotation = Math.atan2(vy, vx);
      slot.color = desc.colors[colorIdx] ?? desc.primaryColor;
      slot.secondaryColor = desc.colors[nextColorIdx] ?? desc.secondaryColor;
      slot.life = 0;
      slot.maxLife = Math.max(0.09, 0.22 - (i - 1) * 0.022);
      slot.baseAlpha = desc.rank === 'SS' || desc.rank === 'S+' ? 0.44 : desc.rank === 'B' ? 0.24 : 0.34;
    }
  }

  private pushBallSample(x: number, y: number, vx: number, vy: number): void {
    const slot = this.ballPoints[this.ballHead];
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.vx = vx;
    slot.vy = vy;
    slot.age = 0;
    slot.maxAge = 0.28;
    this.ballHead = (this.ballHead + 1) % BALL_TRAIL_CAPACITY;
    if (this.ballCount < BALL_TRAIL_CAPACITY) {
      this.ballCount += 1;
    }
  }

  private pushDashSample(x: number, y: number, vx: number, vy: number): void {
    const slot = this.dashStream.points[this.dashStream.head];
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.vx = vx;
    slot.vy = vy;
    slot.age = 0;
    slot.maxAge = 0.24;
    this.dashStream.head = (this.dashStream.head + 1) % DASH_TRAIL_CAPACITY;
    if (this.dashStream.count < DASH_TRAIL_CAPACITY) {
      this.dashStream.count += 1;
    }
  }

  /**
   * Advances active ball and dash trails, aging ghost nodes and emitting `trail_particle_wake`
   * laterally offset from the trajectory axis so the ball remains 100% readable.
   */
  public update(
    dt: number,
    effects: EffectsManager,
    ballState?: { active: boolean; x: number; y: number; vx: number; vy: number },
    dashActorState?: { active: boolean; characterId: string; x: number; y: number; vx: number; vy: number }
  ): void {
    this.phaseClock += dt * 24;

    // 1. Update ghost afterimage nodes
    for (let i = 0; i < this.ghostPool.length; i++) {
      const g = this.ghostPool[i];
      if (!g.active) continue;
      g.life += dt;
      if (g.life >= g.maxLife) {
        g.active = false;
      }
    }

    // 2. Update ball trail points & lateral particle wake
    if (ballState && ballState.active && this.activeBallDescriptor) {
      const desc = this.activeBallDescriptor;
      const spd = Math.hypot(ballState.vx, ballState.vy);
      if (spd > 0) {
        this.pushBallSample(ballState.x, ballState.y, ballState.vx, ballState.vy);

        if (desc.archetypes.includes('trail_particle_wake')) {
          this.ballMoteTimer -= dt;
          if (this.ballMoteTimer <= 0) {
            this.ballMoteTimer = Math.max(0.016, desc.flightMoteIntervalSec);
            this.emitLateralWakeMote(effects, desc, ballState.x, ballState.y, ballState.vx, ballState.vy);
          }
        }
      }
    } else if (ballState && !ballState.active) {
      this.activeBallDescriptor = null;
      this.activeBallTrigger = null;
      this.ballCount = 0;
    }

    // 3. Update character dash trail stream (e.g. NC_Nhan Phantom Gust)
    if (dashActorState && dashActorState.active) {
      if (!this.dashStream.active || this.dashStream.characterId !== dashActorState.characterId) {
        this.activateTrigger(
          dashActorState.characterId,
          'dash',
          dashActorState.x,
          dashActorState.y,
          dashActorState.vx,
          dashActorState.vy,
          22
        );
      } else {
        this.dashStream.timer = 0.26;
        this.pushDashSample(dashActorState.x, dashActorState.y, dashActorState.vx, dashActorState.vy);
        const desc = this.dashStream.descriptor;
        if (desc && desc.archetypes.includes('trail_particle_wake')) {
          this.dashStream.moteTimer -= dt;
          if (this.dashStream.moteTimer <= 0) {
            this.dashStream.moteTimer = Math.max(0.02, desc.flightMoteIntervalSec);
            this.emitLateralWakeMote(
              effects,
              desc,
              dashActorState.x,
              dashActorState.y,
              dashActorState.vx,
              dashActorState.vy
            );
          }
        }
      }
    } else if (this.dashStream.active) {
      this.dashStream.timer -= dt;
      if (this.dashStream.timer <= 0) {
        this.dashStream.active = false;
        this.dashStream.count = 0;
      }
    }
  }

  /**
   * Archetype 3 (`trail_particle_wake`):
   * Emits flight motes slightly offset to the left/right of the flight axis (±8..14px)
   * so particles frame the trajectory without obscuring the ball silhouette.
   */
  private emitLateralWakeMote(
    effects: EffectsManager,
    desc: ResolvedTrailDescriptor,
    x: number,
    y: number,
    vx: number,
    vy: number
  ): void {
    const spd = Math.hypot(vx, vy);
    const nx = spd > 1 ? -vx / spd : -1;
    const ny = spd > 1 ? -vy / spd : 0;
    const perpX = -ny;
    const perpY = nx;
    const sideSign = effects.nextRandom() < 0.5 ? -1 : 1;
    const lateralOffset = sideSign * (8 + effects.nextRandom() * 6);

    effects.spawnParticle({
      kind: desc.flightMoteShape,
      x: x + nx * 10 + perpX * lateralOffset,
      y: y + ny * 10 + perpY * lateralOffset,
      vx: nx * (32 + effects.nextRandom() * 44) - perpX * lateralOffset * 1.6,
      vy: ny * (32 + effects.nextRandom() * 44) - perpY * lateralOffset * 1.6,
      drag: 3.6,
      size: desc.rank === 'SS' || desc.rank === 'S+' ? 8.4 : desc.rank === 'S' ? 7.6 : 6.4,
      endSize: 1.2,
      rot: Math.atan2(vy, vx),
      vRot: (effects.nextRandom() - 0.5) * 6,
      maxLife: 0.22,
      curve: 'pulse',
      color: desc.secondaryColor,
      colorEnd: desc.primaryColor,
      glowColor: desc.primaryColor,
      highlightColor: desc.coreColor,
      glowAlpha: 0.62,
      alphaScale: 0.84,
      isSecondary: true,
      useLighter: desc.useLighter,
      deepColor: desc.deepColor,
    });
  }

  private buildGeometryFromRingBuffer(
    points: TrailSamplePoint[],
    head: number,
    count: number,
    cap: number
  ): number {
    if (count < 2) return 0;
    const sampleCount = Math.min(count, BALL_TRAIL_CAPACITY);
    let n = 0;
    for (let age = sampleCount; age >= 1; age--) {
      const idx = (head - age + cap * 2) % cap;
      const pt = points[idx];
      if (!pt.active) continue;
      this.scratchX[n] = pt.x;
      this.scratchY[n] = pt.y;
      n += 1;
    }
    if (n < 2) return 0;

    const xs = this.scratchX;
    const ys = this.scratchY;
    for (let i = 0; i < n; i++) {
      this.scratchFrac[i] = i / Math.max(1, n - 1);
      const iPrev = i === 0 ? 0 : i - 1;
      const iNext = i === n - 1 ? n - 1 : i + 1;
      let tx = xs[iNext] - xs[iPrev];
      let ty = ys[iNext] - ys[iPrev];
      const len = Math.hypot(tx, ty) || 1;
      tx /= len;
      ty /= len;
      this.scratchNx[i] = -ty;
      this.scratchNy[i] = tx;
    }
    return n;
  }

  private traceTaperedPath(
    ctx: CanvasRenderingContext2D,
    n: number,
    baseHalfWidth: number,
    power: number,
    offsetX: number = 0,
    offsetY: number = 0
  ): void {
    const xs = this.scratchX;
    const ys = this.scratchY;
    const nxs = this.scratchNx;
    const nys = this.scratchNy;
    const fracs = this.scratchFrac;

    ctx.beginPath();
    ctx.moveTo(xs[0] + offsetX, ys[0] + offsetY);
    for (let i = 1; i < n; i++) {
      const w = baseHalfWidth * Math.pow(fracs[i], power);
      ctx.lineTo(xs[i] + offsetX + nxs[i] * w, ys[i] + offsetY + nys[i] * w);
    }
    for (let i = n - 1; i >= 1; i--) {
      const w = baseHalfWidth * Math.pow(fracs[i], power);
      ctx.lineTo(xs[i] + offsetX - nxs[i] * w, ys[i] + offsetY - nys[i] * w);
    }
    ctx.closePath();
  }

  /**
   * Renders all active archetypes for a trail stream (either ball trail or character dash trail).
   */
  private renderTrailStream(
    ctx: CanvasRenderingContext2D,
    desc: ResolvedTrailDescriptor,
    n: number,
    baseRadius: number,
    isDashStream: boolean = false
  ): void {
    if (n < 2) return;
    const halfW = baseRadius * desc.ribbonWidthMult;

    // Board 02 & 03 — Hard-edged cel Signature / Elemental trail in Spike mode
    {
      if (!isDashStream && isSignatureTrailOwner(desc.characterId)) {
        drawSignatureBallTrail(
          ctx,
          desc.characterId,
          this.scratchX,
          this.scratchY,
          n,
          this.phaseClock / 24,
          baseRadius / 0.85,
          desc.ribbonWidthMult
        );
        return;
      }
      const recipe = getSpikeSkillRecipe(desc.characterId);
      const element = isDashStream
        ? recipe.trailElement === 'none'
          ? 'wind'
          : recipe.trailElement
        : recipe.trailElement;
      if (element === 'none') {
        return;
      }
      const keepStart =
        desc.rank === 'C'
          ? Math.max(0, n - Math.max(4, Math.floor(n * 0.45)))
          : desc.rank === 'B'
            ? Math.max(0, n - Math.max(5, Math.floor(n * 0.65)))
            : desc.rank === 'A'
              ? Math.max(0, n - Math.max(6, Math.floor(n * 0.82)))
              : 0;
      const sliceCount = n - keepStart;
      if (sliceCount >= 2) {
        const xs = keepStart === 0 ? this.scratchX : this.scratchX.subarray(keepStart, n);
        const ys = keepStart === 0 ? this.scratchY : this.scratchY.subarray(keepStart, n);
        const fracs = keepStart === 0 ? this.scratchFrac : this.scratchFrac.subarray(keepStart, n);
        drawSpikeElementalTrail(
          ctx,
          element,
          xs,
          ys,
          fracs,
          sliceCount,
          VFX_DEFAULT_CHAR_HEIGHT_H,
          desc.rank,
          desc.primaryColor,
          desc.secondaryColor,
          desc.deepColor,
          Math.floor(this.phaseClock * 60),
          desc.rank === 'S+' || desc.rank === 'SS'
        );
      }
      return;
    }
  }

  /**
   * Archetype 1 (`trail_afterimage_ghost`):
   * Renders fading ghost silhouettes for either `'dash'` or `'ball'`.
   */
  private renderGhostNodes(ctx: CanvasRenderingContext2D, target: 'ball' | 'dash'): void {
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < this.ghostPool.length; i++) {
      const g = this.ghostPool[i];
      if (!g.active || g.target !== target) continue;
      const t = Math.max(0, 1 - g.life / g.maxLife);
      const alpha = g.baseAlpha * t * t;
      if (alpha <= 0.015) continue;

      ctx.globalAlpha = alpha;
      ctx.fillStyle = hexWithAlpha(g.color, Math.min(1, alpha * 1.4));
      ctx.strokeStyle = g.secondaryColor;
      ctx.lineWidth = 1.8;

      ctx.beginPath();
      if (target === 'dash') {
        // Stylized dash silhouette capsule behind athlete
        ctx.ellipse(g.x, g.y, g.radius * 0.72, g.radius * 1.55, 0, 0, Math.PI * 2);
      } else {
        ctx.arc(g.x, g.y, g.radius * (0.72 + t * 0.26), 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Renders active character dash trails (e.g. NC_Nhan's `crimson_afterimage` during Phantom Gust)
   * behind live athlete rigs.
   */
  public drawDashTrails(ctx: CanvasRenderingContext2D): void {
    this.renderGhostNodes(ctx, 'dash');
    if (!this.dashStream.active || !this.dashStream.descriptor) return;
    const n = this.buildGeometryFromRingBuffer(
      this.dashStream.points,
      this.dashStream.head,
      this.dashStream.count,
      DASH_TRAIL_CAPACITY
    );
    if (n >= 2) {
      this.renderTrailStream(ctx, this.dashStream.descriptor, n, 15, true);
    }
  }

  /**
   * Renders active ball trails and ball ghost afterimages.
   * When `skipRibbon` is true (used by engine.ts single-ribbon arbitration), only ghost nodes render
   * so two competing ribbons are never stacked on top of each other.
   */
  public drawBallTrails(
    ctx: CanvasRenderingContext2D,
    ballVisualRadius: number = 16.4,
    skipRibbon: boolean = false
  ): void {
    this.renderGhostNodes(ctx, 'ball');
    if (skipRibbon || !this.activeBallDescriptor) return;
    const n = this.buildGeometryFromRingBuffer(
      this.ballPoints,
      this.ballHead,
      this.ballCount,
      BALL_TRAIL_CAPACITY
    );
    if (n >= 2) {
      this.renderTrailStream(ctx, this.activeBallDescriptor, n, ballVisualRadius * 0.85);
    }
  }
}
