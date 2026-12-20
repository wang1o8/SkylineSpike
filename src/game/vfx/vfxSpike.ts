// Phase 2C — "The Spike" Bold Neon-Tube Vector VFX Library (`src/game/vfx/vfxSpike.ts`).
// Design rules:
// - Neon-tube layering on every primary shape:
//   optional halo (alpha 0.25) -> dark outer contour (1.5px, alpha 0.7) ->
//   thick saturated border (>= 0.04H/side) -> warm white core (#FFF8E0, >= 0.05H).
// - Strict minimum stroke >= 2.0px everywhere (>= 3.0px for floor cracks).
// - Zero 1px CrackWeb, zero scatter, max 4 large shapes active per skill, max 8 shards (>= 5px).
// - Strictly 'source-over' on court, zero ctx.shadowBlur, zero-GC hot paths.

import { CONFIG } from '../config.ts';
import type { CharacterRank } from './vfxMaterials.ts';
import {
  VFX_CORE_FILL_MAX_ALPHA,
  VFX_COURT_DIM_MAX_ALPHA,
  VFX_DEFAULT_CHAR_HEIGHT_H,
  VFX_SPIKE_BORDER_MIN_WIDTH_H,
  VFX_SPIKE_CORE_MIN_WIDTH_H,
  VFX_SPIKE_DARK_OUTLINE_ALPHA,
  VFX_SPIKE_DARK_OUTLINE_PX,
  VFX_SPIKE_EDGE_OUTLINE_ALPHA,
  VFX_SPIKE_EDGE_OUTLINE_PX,
  VFX_SPIKE_FLOOR_CRACK_MIN_PX,
  VFX_SPIKE_HALO_ALPHA,
  VFX_SPIKE_MIN_LINE_PX,
  VFX_SPIKE_SHARD_MIN_SIZE_PX,
  VFX_SPIKE_WARM_WHITE,
  VFX_WHITE_CORE_MAX_RADIUS_H,
  resolveVfxOutlineColor,
} from '../vfxLimits.ts';
import { hexWithAlpha, seededUnit } from '../vfxShapes.ts';
import {
  drawBoard03ElementalTrail,
  drawCelParticle,
} from './characterVfxCore.ts';
import type { VfxParticleType } from './characterVfxSpec.ts';

const TAU = Math.PI * 2;
const HAS_PATH2D = typeof Path2D !== 'undefined';

// ============================================================================
// 1. COMPONENT NAMES, TRAIL ELEMENTS, RECIPES & ZERO-GC TELEMETRY
// ============================================================================

export type SpikeComponentName =
  | 'Streak'
  | 'SmearArc'
  | 'Starburst'
  | 'FloorCrack'
  | 'LineRing'
  | 'Orb'
  | 'Shard'
  | 'FlameSprite'
  | 'DustCloud'
  | 'BlockCrescent'
  | 'NeonBolt';

export type SpikeCrackTheme = 'star' | 'glass' | 'ice' | 'lightning';

export type SpikeLineRingShape = 'circle' | 'ellipse' | 'hex';

export type SpikeLineRingMotif = 'none' | 'ticks' | 'dots' | 'cardinal' | 'hex_inner';

export type SpikeTrailElement = 'lightning' | 'fire' | 'wind' | 'ice' | 'star' | 'none';

/** Strictly <= 10 simple shard templates (each rendered >= 5px). */
export type SpikeShardTemplate =
  | 'spark'
  | 'ice'
  | 'leaf'
  | 'feather'
  | 'star'
  | 'petal'
  | 'note'
  | 'bolt'
  | 'diamond'
  | 'prism';

export type SpikeStreakStyle =
  | 'needle_lance'
  | 'crescent_arc'
  | 'twin_rail'
  | 'meteor_drop'
  | 'bolt_spear'
  | 'flame_slash'
  | 'ribbon_curve'
  | 'prism_slice'
  | 'block_bar'
  | 'tempo_whip';

export type SpikeImpactStampKind =
  | 'starburst_8'
  | 'starburst_12'
  | 'crack_star'
  | 'crack_glass'
  | 'crack_ice'
  | 'crack_lightning'
  | 'ring_double'
  | 'ring_hex'
  | 'ring_tick'
  | 'ring_orbit';

/**
 * Every character's skill VFX is composed of:
 * [trailElement] + [impact stamp] + [shard template] (+ streak style / fire flag).
 * Same-role and same-team characters differ in >= 2 of the 3 primary traits.
 */
export interface SpikeSkillRecipe {
  readonly streak: SpikeStreakStyle;
  readonly trailElement: SpikeTrailElement;
  readonly impact: SpikeImpactStampKind;
  readonly shard: SpikeShardTemplate;
  /** Fire-themed characters unlock FlameSprite & cel-shaded fire trail. */
  readonly isFire?: boolean;
}

export const SPIKE_SKILL_RECIPES: Readonly<Record<string, SpikeSkillRecipe>> = {
  // --- WS (10 characters synced to character-vfx-spec.json) ---
  mei: { streak: 'needle_lance', trailElement: 'wind', impact: 'ring_double', shard: 'leaf' },
  kairi: { streak: 'crescent_arc', trailElement: 'wind', impact: 'starburst_8', shard: 'leaf' },
  hana: { streak: 'ribbon_curve', trailElement: 'fire', impact: 'crack_star', shard: 'spark', isFire: true },
  shiori: { streak: 'tempo_whip', trailElement: 'wind', impact: 'ring_tick', shard: 'feather' },
  sora: { streak: 'twin_rail', trailElement: 'ice', impact: 'crack_ice', shard: 'ice' },
  aoi: { streak: 'block_bar', trailElement: 'star', impact: 'ring_orbit', shard: 'star' },
  kaede: { streak: 'flame_slash', trailElement: 'fire', impact: 'ring_hex', shard: 'petal', isFire: true },
  akira: { streak: 'meteor_drop', trailElement: 'fire', impact: 'starburst_12', shard: 'petal', isFire: true },
  nishikawa: { streak: 'bolt_spear', trailElement: 'lightning', impact: 'crack_lightning', shard: 'bolt' },
  nc_nhan: { streak: 'prism_slice', trailElement: 'star', impact: 'crack_glass', shard: 'star' },

  // --- S (9 characters synced to character-vfx-spec.json) ---
  haru: { streak: 'needle_lance', trailElement: 'wind', impact: 'ring_double', shard: 'feather' },
  sena: { streak: 'ribbon_curve', trailElement: 'wind', impact: 'ring_tick', shard: 'note' },
  tsubaki: { streak: 'crescent_arc', trailElement: 'star', impact: 'starburst_8', shard: 'star' },
  mio: { streak: 'tempo_whip', trailElement: 'wind', impact: 'crack_star', shard: 'note' },
  hinata: { streak: 'flame_slash', trailElement: 'fire', impact: 'starburst_12', shard: 'spark', isFire: true },
  yuki: { streak: 'twin_rail', trailElement: 'ice', impact: 'crack_ice', shard: 'ice' },
  nana: { streak: 'meteor_drop', trailElement: 'star', impact: 'ring_orbit', shard: 'star' },
  celeste: { streak: 'bolt_spear', trailElement: 'star', impact: 'ring_hex', shard: 'star' },
  cn_nghiem: { streak: 'prism_slice', trailElement: 'lightning', impact: 'crack_glass', shard: 'bolt' },

  // --- MB (8 characters synced to character-vfx-spec.json) ---
  toma: { streak: 'block_bar', trailElement: 'none', impact: 'ring_double', shard: 'diamond' },
  reika: { streak: 'needle_lance', trailElement: 'wind', impact: 'ring_tick', shard: 'feather' },
  rin: { streak: 'crescent_arc', trailElement: 'wind', impact: 'starburst_8', shard: 'feather' },
  fuyumi: { streak: 'twin_rail', trailElement: 'ice', impact: 'crack_ice', shard: 'ice' },
  renka: { streak: 'flame_slash', trailElement: 'fire', impact: 'crack_star', shard: 'spark', isFire: true },
  kaya: { streak: 'meteor_drop', trailElement: 'lightning', impact: 'crack_lightning', shard: 'bolt' },
  kuroe: { streak: 'prism_slice', trailElement: 'lightning', impact: 'ring_orbit', shard: 'bolt' },
  valkyrie: { streak: 'bolt_spear', trailElement: 'star', impact: 'ring_hex', shard: 'diamond' },
};

const DEFAULT_RECIPE: SpikeSkillRecipe = {
  streak: 'needle_lance',
  trailElement: 'wind',
  impact: 'starburst_8',
  shard: 'spark',
};

export function getSpikeSkillRecipe(charId?: string | null): SpikeSkillRecipe {
  if (!charId) return DEFAULT_RECIPE;
  return SPIKE_SKILL_RECIPES[charId] ?? DEFAULT_RECIPE;
}



// Bitmask index for active Spike components (zero per-frame Set/array allocations)
const COMPONENT_LIST: readonly SpikeComponentName[] = [
  'Streak',
  'SmearArc',
  'Starburst',
  'FloorCrack',
  'LineRing',
  'Orb',
  'Shard',
  'FlameSprite',
  'DustCloud',
  'BlockCrescent',
  'NeonBolt',
];
const COMPONENT_BIT: Readonly<Record<SpikeComponentName, number>> = {
  Streak: 1 << 0,
  SmearArc: 1 << 1,
  Starburst: 1 << 2,
  FloorCrack: 1 << 3,
  LineRing: 1 << 4,
  Orb: 1 << 5,
  Shard: 1 << 6,
  FlameSprite: 1 << 7,
  DustCloud: 1 << 8,
  BlockCrescent: 1 << 9,
  NeonBolt: 1 << 10,
};

interface SpikeFrameTelemetryState {
  drawCalls: number;
  brightAreaPx2: number;
  componentMask: number;
  largeShapeCount: number;
  shardCount: number;
}

const liveTelemetry: SpikeFrameTelemetryState = {
  drawCalls: 0,
  brightAreaPx2: 0,
  componentMask: 0,
  largeShapeCount: 0,
  shardCount: 0,
};

const cachedActiveComponents: SpikeComponentName[] = [];

export function resetSpikeFrameTelemetry(): void {
  liveTelemetry.drawCalls = 0;
  liveTelemetry.brightAreaPx2 = 0;
  liveTelemetry.componentMask = 0;
  liveTelemetry.largeShapeCount = 0;
  liveTelemetry.shardCount = 0;
}

export function recordSpikeDrawCall(
  component: SpikeComponentName,
  drawCalls: number,
  brightAreaPx2: number = 0,
  shapeCategory: 'large' | 'shard' | 'trail' = 'large'
): void {
  liveTelemetry.drawCalls += drawCalls;
  liveTelemetry.brightAreaPx2 += brightAreaPx2;
  liveTelemetry.componentMask |= COMPONENT_BIT[component];
  if (shapeCategory === 'large') {
    liveTelemetry.largeShapeCount += 1;
  } else if (shapeCategory === 'shard') {
    liveTelemetry.shardCount += 1;
  }
}

export function getSpikeFrameTelemetrySnapshot(): {
  drawCalls: number;
  brightAreaPx2: number;
  activeComponents: SpikeComponentName[];
  largeShapeCount: number;
  shardCount: number;
} {
  cachedActiveComponents.length = 0;
  const mask = liveTelemetry.componentMask;
  for (let i = 0; i < COMPONENT_LIST.length; i++) {
    if ((mask & (1 << i)) !== 0) {
      cachedActiveComponents.push(COMPONENT_LIST[i]);
    }
  }
  return {
    drawCalls: liveTelemetry.drawCalls,
    brightAreaPx2: liveTelemetry.brightAreaPx2,
    activeComponents: cachedActiveComponents,
    largeShapeCount: liveTelemetry.largeShapeCount,
    shardCount: liveTelemetry.shardCount,
  };
}

// ============================================================================
// 2. STEPPED ANIME RHYTHM ENVELOPE & NEON-TUBE WIDTH RESOLVERS
// ============================================================================

/**
 * Quantized 3-4 step decay curve matching The Spike's snappy 1-2f appear -> 2-3f peak -> stepped fade.
 */
export function evaluateSpikeStepAlpha(t: number): number {
  const clamped = t <= 0 ? 0 : t >= 1 ? 1 : t;
  if (clamped < 0.07) {
    return 0.65 + (clamped / 0.07) * 0.35;
  }
  if (clamped <= 0.24) {
    return 1.0;
  }
  const decay = (clamped - 0.24) / 0.76;
  const step = Math.floor(decay * 3) / 3;
  return Math.max(0, 1 - step * 0.85) * (1 - decay * 0.28);
}

/** Resolves Phase 2C minimum core thickness (>= 0.05H, clamped >= 2px). */
export function resolveNeonCoreWidth(charHeightH: number = VFX_DEFAULT_CHAR_HEIGHT_H): number {
  return Math.max(VFX_SPIKE_MIN_LINE_PX, charHeightH * VFX_SPIKE_CORE_MIN_WIDTH_H);
}

/** Resolves Phase 2C minimum colored border thickness per side (>= 0.04H, clamped >= 2px). */
export function resolveNeonBorderWidth(charHeightH: number = VFX_DEFAULT_CHAR_HEIGHT_H): number {
  return Math.max(VFX_SPIKE_MIN_LINE_PX, charHeightH * VFX_SPIKE_BORDER_MIN_WIDTH_H);
}

// ============================================================================
// 3. PRE-BAKED FLOOR CRACKS & LINE RING CACHE (ZERO-GC)
// ============================================================================

interface CrackSegment {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

interface BakedFloorCrack {
  path: Path2D | null;
  segments: CrackSegment[];
}

const floorCrackCache = new Map<string, BakedFloorCrack>();

function getBakedFloorCrack(branchCount: number, seed: number): BakedFloorCrack {
  const bSafe = Math.max(5, Math.min(8, Math.round(branchCount)));
  const bucket = Math.abs(Math.floor(seed)) & 15;
  const key = `${bSafe}:${bucket}`;
  const existing = floorCrackCache.get(key);
  if (existing) return existing;

  const segments: CrackSegment[] = [];
  const path = HAS_PATH2D ? new Path2D() : null;

  for (let b = 0; b < bSafe; b++) {
    const baseAngle =
      (b / bSafe) * TAU + (seededUnit(bucket * 17 + 5, b) - 0.5) * 0.38;
    const lenScale = 0.72 + seededUnit(bucket * 29 + 3, b) * 0.28;
    const kinks = 3;
    let px = Math.cos(baseAngle) * 0.08;
    let py = Math.sin(baseAngle) * 0.08;

    for (let s = 1; s <= kinks; s++) {
      const frac = (s / kinks) * lenScale;
      const kinkSign = (s + b) % 2 === 0 ? 1 : -1;
      const a = baseAngle + kinkSign * (0.14 + seededUnit(bucket + s * 11, b) * 0.18);
      const nx = Math.cos(a) * frac;
      const ny = Math.sin(a) * frac;
      segments.push({ x0: px, y0: py, x1: nx, y1: ny });
      if (path) {
        path.moveTo(px, py);
        path.lineTo(nx, ny);
      }
      if (s === 2 && (b & 1) === 0) {
        const forkA = a + kinkSign * 0.48;
        const forkLen = frac * 0.36;
        const fx = nx + Math.cos(forkA) * forkLen;
        const fy = ny + Math.sin(forkA) * forkLen;
        segments.push({ x0: nx, y0: ny, x1: fx, y1: fy });
        if (path) {
          path.moveTo(nx, ny);
          path.lineTo(fx, fy);
        }
      }
      px = nx;
      py = ny;
    }
  }

  const baked: BakedFloorCrack = { path, segments };
  floorCrackCache.set(key, baked);
  return baked;
}

interface BakedRingUnit {
  outerPath: Path2D | null;
  motifPath: Path2D | null;
  hexVertsX: number[];
  hexVertsY: number[];
}

const lineRingCache = new Map<string, BakedRingUnit>();

function getBakedLineRing(
  shape: SpikeLineRingShape,
  motif: SpikeLineRingMotif,
  concentricCount: number
): BakedRingUnit {
  const key = `${shape}:${motif}:${concentricCount}`;
  const existing = lineRingCache.get(key);
  if (existing) return existing;

  const hexVertsX: number[] = [];
  const hexVertsY: number[] = [];
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI * 0.5 + (i * Math.PI) / 3;
    hexVertsX.push(Math.cos(a));
    hexVertsY.push(Math.sin(a));
  }

  let outerPath: Path2D | null = null;
  let motifPath: Path2D | null = null;

  if (HAS_PATH2D) {
    outerPath = new Path2D();
    if (shape === 'hex') {
      for (let i = 0; i < 6; i++) {
        if (i === 0) outerPath.moveTo(hexVertsX[i], hexVertsY[i]);
        else outerPath.lineTo(hexVertsX[i], hexVertsY[i]);
      }
      outerPath.closePath();
      for (let c = 1; c <= concentricCount; c++) {
        const s = 1 - c * 0.24;
        if (s <= 0.25) break;
        for (let i = 0; i < 6; i++) {
          if (i === 0) outerPath.moveTo(hexVertsX[i] * s, hexVertsY[i] * s);
          else outerPath.lineTo(hexVertsX[i] * s, hexVertsY[i] * s);
        }
        outerPath.closePath();
      }
    } else {
      outerPath.arc(0, 0, 1, 0, TAU);
      for (let c = 1; c <= concentricCount; c++) {
        const s = 1 - c * 0.24;
        if (s <= 0.28) break;
        outerPath.moveTo(s, 0);
        outerPath.arc(0, 0, s, 0, TAU);
      }
    }

    if (motif !== 'none') {
      motifPath = new Path2D();
      if (motif === 'ticks') {
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU;
          motifPath.moveTo(Math.cos(a) * 0.86, Math.sin(a) * 0.86);
          motifPath.lineTo(Math.cos(a) * 1.12, Math.sin(a) * 1.12);
        }
      } else if (motif === 'cardinal') {
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * TAU;
          motifPath.moveTo(Math.cos(a) * 0.78, Math.sin(a) * 0.78);
          motifPath.lineTo(Math.cos(a) * 1.18, Math.sin(a) * 1.18);
        }
      } else if (motif === 'dots') {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU;
          const dx = Math.cos(a) * 1.08;
          const dy = Math.sin(a) * 1.08;
          motifPath.moveTo(dx + 0.055, dy);
          motifPath.arc(dx, dy, 0.055, 0, TAU);
        }
      } else if (motif === 'hex_inner') {
        for (let i = 0; i < 6; i++) {
          motifPath.moveTo(hexVertsX[i] * 0.74, hexVertsY[i] * 0.74);
          motifPath.lineTo(hexVertsX[i] * 1.0, hexVertsY[i] * 1.0);
        }
      }
    }
  }

  const baked: BakedRingUnit = { outerPath, motifPath, hexVertsX, hexVertsY };
  lineRingCache.set(key, baked);
  return baked;
}

// ============================================================================
// 4. PHASE 2C BOLD NEON-TUBE COMPONENTS
// ============================================================================

const SMEAR_SAMPLES = 14;
const smearOuterX = new Float32Array(SMEAR_SAMPLES + 1);
const smearOuterY = new Float32Array(SMEAR_SAMPLES + 1);
const smearInnerX = new Float32Array(SMEAR_SAMPLES + 1);
const smearInnerY = new Float32Array(SMEAR_SAMPLES + 1);
const smearCoreOuterX = new Float32Array(SMEAR_SAMPLES + 1);
const smearCoreOuterY = new Float32Array(SMEAR_SAMPLES + 1);
const smearCoreInnerX = new Float32Array(SMEAR_SAMPLES + 1);
const smearCoreInnerY = new Float32Array(SMEAR_SAMPLES + 1);

/**
 * Phase 2C Smear — True shoulder-pivoted tapered crescent arc:
 * Radius 0.6-0.9H, sweep 100-140 deg (70-100 deg for short block/receive),
 * tapered thickness 0.02H -> 0.16H -> 0.02H, neon-tube 3-layer stack + dark outer edge.
 */
export function drawSpikeSmearArc(
  ctx: CanvasRenderingContext2D,
  radius: number,
  sweepDeg: number,
  centerAngle: number,
  primaryColor: string,
  deepColor: string,
  alpha: number,
  charHeightH: number = VFX_DEFAULT_CHAR_HEIGHT_H,
  thicknessScale: number = 1.0,
  showStarTip: boolean = false,
  innerAccentColor?: string
): void {
  const safeAlpha = Math.max(0, Math.min(1, alpha));
  if (safeAlpha <= 0.015 || radius <= 6) return;

  const outlineHex = resolveVfxOutlineColor(deepColor);
  const sweepRad = (Math.max(55, Math.min(148, sweepDeg)) * Math.PI) / 180;
  const startA = centerAngle - sweepRad * 0.5;
  const minHalf = Math.max(1.2, charHeightH * 0.01 * thicknessScale);
  const maxHalf = Math.max(charHeightH * 0.08 * thicknessScale, resolveNeonBorderWidth(charHeightH) * 1.45);
  const coreHalfMax = Math.max(charHeightH * 0.03 * thicknessScale, resolveNeonCoreWidth(charHeightH) * 0.5);

  for (let i = 0; i <= SMEAR_SAMPLES; i++) {
    const u = i / SMEAR_SAMPLES;
    const bell = Math.sin(u * Math.PI);
    const bellPow = Math.pow(bell, 0.82);
    const a = startA + u * sweepRad;
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    const halfT = minHalf + (maxHalf - minHalf) * bellPow;
    const rOut = radius + halfT * 0.68;
    const rIn = Math.max(4, radius - halfT * 0.62);
    smearOuterX[i] = cosA * rOut;
    smearOuterY[i] = sinA * rOut;
    smearInnerX[i] = cosA * rIn;
    smearInnerY[i] = sinA * rIn;

    const coreHalf = Math.max(0.6, coreHalfMax * bellPow);
    const rCoreMid = radius + halfT * 0.05;
    smearCoreOuterX[i] = cosA * (rCoreMid + coreHalf);
    smearCoreOuterY[i] = sinA * (rCoreMid + coreHalf);
    smearCoreInnerX[i] = cosA * Math.max(3, rCoreMid - coreHalf);
    smearCoreInnerY[i] = sinA * Math.max(3, rCoreMid - coreHalf);
  }

  const traceCrescent = (
    ox: Float32Array,
    oy: Float32Array,
    ix: Float32Array,
    iy: Float32Array
  ): void => {
    ctx.beginPath();
    ctx.moveTo(ox[0], oy[0]);
    for (let i = 1; i <= SMEAR_SAMPLES; i++) {
      ctx.lineTo(ox[i], oy[i]);
    }
    for (let i = SMEAR_SAMPLES; i >= 0; i--) {
      ctx.lineTo(ix[i], iy[i]);
    }
    ctx.closePath();
  };

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Halo + Dark Outer Edge + Saturated Body + Warm White Core
  traceCrescent(smearOuterX, smearOuterY, smearInnerX, smearInnerY);
  ctx.globalAlpha = safeAlpha * VFX_SPIKE_HALO_ALPHA;
  ctx.strokeStyle = primaryColor;
  ctx.lineWidth = 6.0;
  ctx.stroke();

  ctx.globalAlpha = safeAlpha * VFX_SPIKE_DARK_OUTLINE_ALPHA;
  ctx.strokeStyle = outlineHex;
  ctx.lineWidth = VFX_SPIKE_DARK_OUTLINE_PX * 2;
  ctx.stroke();

  ctx.globalAlpha = Math.min(0.92, safeAlpha * 0.88);
  ctx.fillStyle = primaryColor;
  ctx.fill();

  if (innerAccentColor) {
    ctx.globalAlpha = safeAlpha * 0.72;
    ctx.strokeStyle = innerAccentColor;
    ctx.lineWidth = Math.max(VFX_SPIKE_MIN_LINE_PX, coreHalfMax * 2.2);
    ctx.beginPath();
    for (let i = 1; i < SMEAR_SAMPLES; i++) {
      const a = startA + (i / SMEAR_SAMPLES) * sweepRad;
      const mx = Math.cos(a) * radius;
      const my = Math.sin(a) * radius;
      if (i === 1) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    }
    ctx.stroke();
  }

  traceCrescent(smearCoreOuterX, smearCoreOuterY, smearCoreInnerX, smearCoreInnerY);
  ctx.globalAlpha = Math.min(0.96, safeAlpha * 0.94);
  ctx.fillStyle = VFX_SPIKE_WARM_WHITE;
  ctx.fill();

  if (showStarTip) {
    const endA = startA + sweepRad * 0.88;
    const tipX = Math.cos(endA) * radius;
    const tipY = Math.sin(endA) * radius;
    const rStar = Math.max(7, charHeightH * 0.085);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rr = (i & 1) === 0 ? rStar : rStar * 0.3;
      const px = tipX + Math.cos(a) * rr;
      const py = tipY + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.globalAlpha = safeAlpha * 0.9;
    ctx.fillStyle = VFX_SPIKE_WARM_WHITE;
    ctx.fill();
    ctx.globalAlpha = safeAlpha * VFX_SPIKE_DARK_OUTLINE_ALPHA;
    ctx.strokeStyle = outlineHex;
    ctx.lineWidth = VFX_SPIKE_DARK_OUTLINE_PX;
    ctx.stroke();
  }

  ctx.restore();
  recordSpikeDrawCall('SmearArc', showStarTip ? 5 : 4, radius * coreHalfMax * 2.1, 'large');
}

/**
 * Component — `Streak`:
 * Tapered sharp at both ends, neon-tube layered:
 * subtle outer halo (0.25) -> 1.5px dark outer contour -> thick saturated color body -> warm white core (>= 0.05H).
 */
export function drawSpikeStreak(
  ctx: CanvasRenderingContext2D,
  length: number,
  coreWidth: number,
  primaryColor: string,
  deepColor: string,
  alpha: number,
  curvature: number = 0,
  charHeightH: number = VFX_DEFAULT_CHAR_HEIGHT_H
): void {
  const safeAlpha = Math.max(0, Math.min(1, alpha));
  if (safeAlpha <= 0.015 || length <= 3) return;

  const halfL = length * 0.5;
  const cW = Math.max(resolveNeonCoreWidth(charHeightH), coreWidth);
  const borderW = resolveNeonBorderWidth(charHeightH);
  const haloW = cW + borderW * 2;
  const outlineHex = resolveVfxOutlineColor(deepColor);
  const curveY = curvature * length * 0.22;

  const traceLens = (w: number, lenFactor: number): void => {
    const hL = halfL * lenFactor;
    ctx.beginPath();
    ctx.moveTo(-hL, 0);
    ctx.quadraticCurveTo(0, curveY - w * 0.5, hL, 0);
    ctx.quadraticCurveTo(0, curveY + w * 0.5, -hL, 0);
    ctx.closePath();
  };

  // Subtle outer halo (alpha 0.25)
  traceLens(haloW * 1.25, 1.0);
  ctx.globalAlpha = safeAlpha * VFX_SPIKE_HALO_ALPHA;
  ctx.fillStyle = primaryColor;
  ctx.fill();

  // Thick saturated primary border body + 1.5px dark outer edge
  traceLens(haloW, 0.96);
  ctx.globalAlpha = safeAlpha * VFX_SPIKE_DARK_OUTLINE_ALPHA;
  ctx.strokeStyle = outlineHex;
  ctx.lineWidth = VFX_SPIKE_DARK_OUTLINE_PX * 2;
  ctx.stroke();

  ctx.globalAlpha = Math.min(0.92, safeAlpha * 0.88);
  ctx.fillStyle = primaryColor;
  ctx.fill();

  // Warm white inner core (#FFF8E0)
  traceLens(cW, 0.84);
  ctx.globalAlpha = Math.min(0.96, safeAlpha * 0.95);
  ctx.fillStyle = VFX_SPIKE_WARM_WHITE;
  ctx.fill();

  recordSpikeDrawCall('Streak', 4, length * cW * 0.55, 'large');
}

/**
 * Component — `Starburst`:
 * Bold 8-12 sharp rays (>= 0.5H radius at peak), neon-tube layered:
 * halo (0.25) -> 1.5px dark outer contour -> thick saturated ray silhouette -> warm white core.
 */
export function drawSpikeStarburst(
  ctx: CanvasRenderingContext2D,
  outerRadius: number,
  rayCount: number,
  primaryColor: string,
  deepColor: string,
  alpha: number,
  charHeightH: number = VFX_DEFAULT_CHAR_HEIGHT_H,
  seed: number = 1
): void {
  const safeAlpha = Math.max(0, Math.min(1, alpha));
  if (safeAlpha <= 0.015 || outerRadius <= 3) return;

  const rays = Math.max(8, Math.min(12, Math.round(rayCount)));
  const outlineHex = resolveVfxOutlineColor(deepColor);
  const step = Math.PI / rays;

  const traceStar = (rScale: number, valleyRatio: number): void => {
    ctx.beginPath();
    for (let i = 0; i < rays * 2; i++) {
      const a = i * step;
      const isTip = (i & 1) === 0;
      const alt = isTip ? ((i & 2) === 0 ? 1.0 : 0.72 + seededUnit(seed, i) * 0.14) : valleyRatio;
      const r = outerRadius * rScale * alt;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };

  // Layer 1: Wide low-alpha halo (0.25)
  traceStar(1.12, 0.28);
  ctx.globalAlpha = safeAlpha * VFX_SPIKE_HALO_ALPHA;
  ctx.fillStyle = primaryColor;
  ctx.fill();

  // Layer 2: Bold saturated silhouette + 1.5px dark outer edge
  traceStar(1.0, 0.24);
  ctx.globalAlpha = safeAlpha * VFX_SPIKE_DARK_OUTLINE_ALPHA;
  ctx.strokeStyle = outlineHex;
  ctx.lineWidth = VFX_SPIKE_DARK_OUTLINE_PX * 2;
  ctx.stroke();

  ctx.globalAlpha = Math.min(0.92, safeAlpha * 0.88);
  ctx.fillStyle = primaryColor;
  ctx.fill();

  // Layer 3: Warm-white inner star core (respects Phase 1 VFX_WHITE_CORE_MAX_RADIUS_H)
  const maxWhiteR = charHeightH * VFX_WHITE_CORE_MAX_RADIUS_H;
  const innerScale = Math.min(0.52, maxWhiteR / Math.max(1, outerRadius));
  traceStar(innerScale, 0.28);
  ctx.globalAlpha = Math.min(0.96, safeAlpha * 0.94);
  ctx.fillStyle = VFX_SPIKE_WARM_WHITE;
  ctx.fill();

  const innerR = outerRadius * innerScale;
  recordSpikeDrawCall('Starburst', 4, Math.PI * innerR * innerR * 0.45, 'large');
}

/**
 * Phase 2C FloorCrack (replaces 1px CrackWeb):
 * 5-8 thick jagged radiating floor crack branches (>= 3px width) with neon fissure core.
 */
export function drawSpikeFloorCrack(
  ctx: CanvasRenderingContext2D,
  radius: number,
  branches: number,
  seed: number,
  primaryColor: string,
  deepColor: string,
  alpha: number,
  aspectY: number = 0.28,
  charHeightH: number = VFX_DEFAULT_CHAR_HEIGHT_H
): void {
  const safeAlpha = Math.max(0, Math.min(1, alpha));
  if (safeAlpha <= 0.015 || radius <= 4) return;

  const baked = getBakedFloorCrack(branches, seed);
  const outlineHex = resolveVfxOutlineColor(deepColor);
  const sy = Math.max(0.22, aspectY);
  const crackCorePx = Math.max(VFX_SPIKE_FLOOR_CRACK_MIN_PX, charHeightH * 0.032);
  const crackBorderPx = crackCorePx + Math.max(3.0, charHeightH * 0.028);

  ctx.save();
  ctx.scale(radius, radius * sy);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const strokeUnit = (strokeStyle: string, widthPx: number, a: number): void => {
    ctx.globalAlpha = a;
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = widthPx / radius;
    if (baked.path && typeof ctx.stroke === 'function') {
      try {
        ctx.stroke(baked.path);
        return;
      } catch {
        // Headless fallback
      }
    }
    ctx.beginPath();
    for (let i = 0; i < baked.segments.length; i++) {
      const seg = baked.segments[i];
      ctx.moveTo(seg.x0, seg.y0);
      ctx.lineTo(seg.x1, seg.y1);
    }
    ctx.stroke();
  };

  // Dark outer edge -> saturated glow border -> >=3px warm-white fissure core
  strokeUnit(outlineHex, crackBorderPx + VFX_SPIKE_DARK_OUTLINE_PX * 2, safeAlpha * VFX_SPIKE_DARK_OUTLINE_ALPHA);
  strokeUnit(primaryColor, crackBorderPx, safeAlpha * 0.85);
  strokeUnit(VFX_SPIKE_WARM_WHITE, crackCorePx, safeAlpha * 0.92);

  ctx.restore();
  recordSpikeDrawCall('FloorCrack', 3, radius * crackCorePx * 2.2, 'large');
}

/**
 * Component — `LineRing`:
 * Thick cel-neon ring/ellipse/hex: >= 2px minimum (0.04H primary border on slam/shield rings),
 * 1.5px dark outer contour, crisp warm-white core rim, optional inner tint (<= 0.50).
 */
export function drawSpikeLineRing(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  shape: SpikeLineRingShape,
  motif: SpikeLineRingMotif,
  primaryColor: string,
  deepColor: string,
  alpha: number,
  concentricCount: number = 0,
  fillTintAlpha: number = 0,
  charHeightH: number = VFX_DEFAULT_CHAR_HEIGHT_H
): void {
  const safeAlpha = Math.max(0, Math.min(1, alpha));
  if (safeAlpha <= 0.015 || rx <= 2 || ry <= 2) return;

  const rings = Math.max(0, Math.min(2, Math.round(concentricCount)));
  const baked = getBakedLineRing(shape, motif, rings);
  const outlineHex = resolveVfxOutlineColor(deepColor);
  const invScale = 1 / Math.max(rx, ry);
  const borderWidthPx = Math.max(VFX_SPIKE_MIN_LINE_PX * 2.4, charHeightH * VFX_SPIKE_BORDER_MIN_WIDTH_H * 1.3);
  const whiteRimPx = Math.max(VFX_SPIKE_MIN_LINE_PX, borderWidthPx * 0.42);
  let calls = 0;

  ctx.save();
  ctx.scale(rx, ry);

  const traceFallback = (): void => {
    ctx.beginPath();
    if (shape === 'hex') {
      for (let i = 0; i < 6; i++) {
        if (i === 0) ctx.moveTo(baked.hexVertsX[i], baked.hexVertsY[i]);
        else ctx.lineTo(baked.hexVertsX[i], baked.hexVertsY[i]);
      }
      ctx.closePath();
      for (let c = 1; c <= rings; c++) {
        const s = 1 - c * 0.24;
        if (s <= 0.25) break;
        for (let i = 0; i < 6; i++) {
          if (i === 0) ctx.moveTo(baked.hexVertsX[i] * s, baked.hexVertsY[i] * s);
          else ctx.lineTo(baked.hexVertsX[i] * s, baked.hexVertsY[i] * s);
        }
        ctx.closePath();
      }
    } else {
      ctx.arc(0, 0, 1, 0, TAU);
      for (let c = 1; c <= rings; c++) {
        const s = 1 - c * 0.24;
        if (s <= 0.28) break;
        ctx.moveTo(s, 0);
        ctx.arc(0, 0, s, 0, TAU);
      }
    }
  };

  const runStroke = (lwPx: number, style: string, a: number): boolean => {
    ctx.globalAlpha = a;
    ctx.strokeStyle = style;
    ctx.lineWidth = lwPx * invScale;
    if (baked.outerPath) {
      try {
        ctx.stroke(baked.outerPath);
        return true;
      } catch {
        // Fallback
      }
    }
    traceFallback();
    ctx.stroke();
    return false;
  };

  // Optional center tint (capped <= 0.50 white/primary)
  if (fillTintAlpha > 0.01) {
    ctx.globalAlpha = Math.min(0.5, fillTintAlpha * safeAlpha);
    ctx.fillStyle = VFX_SPIKE_WARM_WHITE;
    if (baked.outerPath) {
      try {
        ctx.fill(baked.outerPath);
      } catch {
        traceFallback();
        ctx.fill();
      }
    } else {
      traceFallback();
      ctx.fill();
    }
    calls += 1;
  }

  // Halo -> Dark contour -> Thick saturated border -> Warm-white inner core
  runStroke(borderWidthPx + 4.5, primaryColor, safeAlpha * VFX_SPIKE_HALO_ALPHA);
  runStroke(borderWidthPx + VFX_SPIKE_DARK_OUTLINE_PX * 2, outlineHex, safeAlpha * VFX_SPIKE_DARK_OUTLINE_ALPHA);
  const usedPath2D = runStroke(borderWidthPx, primaryColor, Math.min(0.94, safeAlpha * 0.9));
  runStroke(whiteRimPx, VFX_SPIKE_WARM_WHITE, Math.min(0.96, safeAlpha * 0.92));
  calls += 4;

  if (motif !== 'none' && baked.motifPath && usedPath2D) {
    ctx.globalAlpha = safeAlpha * 0.65;
    ctx.strokeStyle = VFX_SPIKE_WARM_WHITE;
    ctx.lineWidth = VFX_SPIKE_MIN_LINE_PX * invScale;
    ctx.stroke(baked.motifPath);
    calls += 1;
  }

  ctx.restore();
  recordSpikeDrawCall('LineRing', calls, Math.PI * (rx + ry) * 1.4, 'large');
}

/**
 * Component — `Orb`:
 * Large neon-tube windup orb: halo (0.25) -> 1.5px dark outer edge -> thick primary border (>= 0.04H) -> warm white core.
 */
export function drawSpikeOrb(
  ctx: CanvasRenderingContext2D,
  radius: number,
  primaryColor: string,
  deepColor: string,
  alpha: number,
  charHeightH: number = VFX_DEFAULT_CHAR_HEIGHT_H
): void {
  const safeAlpha = Math.max(0, Math.min(1, alpha));
  if (safeAlpha <= 0.015 || radius <= 2) return;

  const outlineHex = resolveVfxOutlineColor(deepColor);
  const borderR = Math.max(radius, charHeightH * 0.075);
  const maxWhiteR = charHeightH * VFX_WHITE_CORE_MAX_RADIUS_H * 0.78;
  const coreR = Math.min(borderR * 0.56, maxWhiteR);
  const outerHaloR = borderR * 1.36;

  ctx.globalAlpha = safeAlpha * VFX_SPIKE_HALO_ALPHA;
  ctx.fillStyle = primaryColor;
  ctx.beginPath();
  ctx.arc(0, 0, outerHaloR, 0, TAU);
  ctx.fill();

  ctx.globalAlpha = Math.min(0.92, safeAlpha * 0.88);
  ctx.beginPath();
  ctx.arc(0, 0, borderR, 0, TAU);
  ctx.fill();

  ctx.globalAlpha = safeAlpha * VFX_SPIKE_DARK_OUTLINE_ALPHA;
  ctx.strokeStyle = outlineHex;
  ctx.lineWidth = VFX_SPIKE_DARK_OUTLINE_PX;
  ctx.stroke();

  ctx.globalAlpha = Math.min(0.96, safeAlpha * 0.94);
  ctx.fillStyle = VFX_SPIKE_WARM_WHITE;
  ctx.beginPath();
  ctx.arc(0, 0, coreR, 0, TAU);
  ctx.fill();

  recordSpikeDrawCall('Orb', 4, Math.PI * coreR * coreR, 'large');
}

/**
 * Component — `Shard`:
 * Clean bold themed particle (>= 5px), saturated color fill + 1.5px dark contour + warm-white highlight.
 */
export function drawSpikeShard(
  ctx: CanvasRenderingContext2D,
  size: number,
  template: SpikeShardTemplate,
  primaryColor: string,
  deepColor: string,
  alpha: number
): void {
  const safeAlpha = Math.max(0, Math.min(1, alpha));
  if (safeAlpha <= 0.015) return;

  const s = Math.max(VFX_SPIKE_SHARD_MIN_SIZE_PX, size);
  const outlineHex = resolveVfxOutlineColor(deepColor);
  const celType: VfxParticleType = template === 'ice' ? 'ice_shard' : template;
  const secondary =
    celType === 'spark' || celType === 'bolt' || celType === 'star'
      ? primaryColor
      : VFX_SPIKE_WARM_WHITE;
  const primary =
    celType === 'spark' || celType === 'bolt' || celType === 'star'
      ? VFX_SPIKE_WARM_WHITE
      : primaryColor;

  drawCelParticle(ctx, celType, s * 1.15, primary, secondary, outlineHex, safeAlpha, 0);
  recordSpikeDrawCall('Shard', 3, Math.max(1.5, s * 0.15) * 3.14, 'shard');
}

/**
 * Component — `FlameSprite`:
 * 3 flat cel-shaded tiers (crimson red -> vivid orange -> warm yellow-white),
 * scalloped silhouette + 1.5px dark outer edge.
 */
export function drawSpikeFlameSprite(
  ctx: CanvasRenderingContext2D,
  length: number,
  width: number,
  seed: number,
  alpha: number,
  deepColor: string = '#3A2A2A'
): void {
  const safeAlpha = Math.max(0, Math.min(1, alpha));
  if (safeAlpha <= 0.015 || length <= 3) return;

  const outlineHex = resolveVfxOutlineColor(deepColor);
  const wave = (seededUnit(seed, 3) - 0.5) * width * 0.42;

  const traceWavyFlame = (len: number, halfW: number, wShift: number): void => {
    ctx.beginPath();
    ctx.moveTo(-len * 0.35, 0);
    ctx.quadraticCurveTo(-len * 0.12, -halfW, len * 0.18, -halfW * 0.62 + wShift);
    ctx.quadraticCurveTo(len * 0.42, -halfW * 0.38 - wShift * 0.5, len * 0.68, wShift * 0.35);
    ctx.quadraticCurveTo(len * 0.36, halfW * 0.48 - wShift * 0.4, len * 0.12, halfW * 0.72 + wShift);
    ctx.quadraticCurveTo(-len * 0.16, halfW * 0.96, -len * 0.35, 0);
    ctx.closePath();
  };

  traceWavyFlame(length, width * 0.58, wave);
  ctx.globalAlpha = Math.min(0.92, safeAlpha * 0.88);
  ctx.fillStyle = '#E63946';
  ctx.fill();
  ctx.globalAlpha = safeAlpha * VFX_SPIKE_DARK_OUTLINE_ALPHA;
  ctx.strokeStyle = outlineHex;
  ctx.lineWidth = VFX_SPIKE_DARK_OUTLINE_PX;
  ctx.stroke();

  traceWavyFlame(length * 0.76, width * 0.38, wave * 0.6);
  ctx.globalAlpha = Math.min(0.94, safeAlpha * 0.92);
  ctx.fillStyle = '#FF7A1A';
  ctx.fill();

  traceWavyFlame(length * 0.48, width * 0.22, wave * 0.25);
  ctx.globalAlpha = Math.min(0.96, safeAlpha * 0.94);
  ctx.fillStyle = VFX_SPIKE_WARM_WHITE;
  ctx.fill();

  recordSpikeDrawCall('FlameSprite', 4, length * width * 0.14, 'large');
}

/**
 * Phase 2C `DustCloud`: Cel-shaded outlined dust puff for floor slams.
 */
export function drawSpikeDustCloud(
  ctx: CanvasRenderingContext2D,
  radius: number,
  deepColor: string,
  alpha: number
): void {
  const safeAlpha = Math.max(0, Math.min(1, alpha));
  if (safeAlpha <= 0.015 || radius <= 3) return;

  const r = Math.max(6, radius);
  const outlineHex = resolveVfxOutlineColor(deepColor);

  ctx.beginPath();
  ctx.arc(-r * 0.42, r * 0.14, r * 0.55, 0, TAU);
  ctx.arc(0, -r * 0.18, r * 0.72, 0, TAU);
  ctx.arc(r * 0.46, r * 0.12, r * 0.52, 0, TAU);
  ctx.closePath();

  ctx.globalAlpha = safeAlpha * 0.88;
  ctx.fillStyle = '#EFE6D5';
  ctx.fill();

  ctx.globalAlpha = safeAlpha * VFX_SPIKE_DARK_OUTLINE_ALPHA;
  ctx.strokeStyle = outlineHex;
  ctx.lineWidth = VFX_SPIKE_MIN_LINE_PX;
  ctx.stroke();

  // Warm-white top rim puff
  ctx.globalAlpha = safeAlpha * 0.85;
  ctx.fillStyle = VFX_SPIKE_WARM_WHITE;
  ctx.beginPath();
  ctx.arc(0, -r * 0.24, r * 0.44, 0, TAU);
  ctx.fill();

  recordSpikeDrawCall('DustCloud', 3, r * r * 0.25, 'shard');
}

/**
 * Phase 2C `BlockCrescent`: Thick cel-neon crescent shield strictly <= 1.0H x 1.1H.
 */
export function drawSpikeBlockCrescent(
  ctx: CanvasRenderingContext2D,
  radiusX: number,
  radiusY: number,
  facing: number,
  primaryColor: string,
  deepColor: string,
  alpha: number,
  charHeightH: number = VFX_DEFAULT_CHAR_HEIGHT_H
): void {
  const safeAlpha = Math.max(0, Math.min(1, alpha));
  if (safeAlpha <= 0.015 || radiusX <= 4 || radiusY <= 4) return;

  ctx.save();
  if (facing < 0) ctx.scale(-1, 1);

  const outlineHex = resolveVfxOutlineColor(deepColor);
  const thick = Math.max(charHeightH * 0.12, resolveNeonBorderWidth(charHeightH) * 2.2);

  ctx.beginPath();
  ctx.ellipse(0, 0, radiusX, radiusY, 0, -Math.PI * 0.42, Math.PI * 0.42);
  ctx.ellipse(-thick * 0.55, 0, Math.max(4, radiusX - thick * 0.45), radiusY * 0.88, 0, Math.PI * 0.4, -Math.PI * 0.4, true);
  ctx.closePath();

  ctx.globalAlpha = safeAlpha * VFX_SPIKE_HALO_ALPHA;
  ctx.strokeStyle = primaryColor;
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.globalAlpha = safeAlpha * VFX_SPIKE_DARK_OUTLINE_ALPHA;
  ctx.strokeStyle = outlineHex;
  ctx.lineWidth = VFX_SPIKE_DARK_OUTLINE_PX * 2;
  ctx.stroke();

  ctx.globalAlpha = Math.min(VFX_CORE_FILL_MAX_ALPHA + 0.22, safeAlpha * 0.82);
  ctx.fillStyle = primaryColor;
  ctx.fill();

  // Inner warm-white curved edge
  ctx.beginPath();
  ctx.ellipse(0, 0, radiusX * 0.96, radiusY * 0.94, 0, -Math.PI * 0.34, Math.PI * 0.34);
  ctx.globalAlpha = safeAlpha * 0.92;
  ctx.strokeStyle = VFX_SPIKE_WARM_WHITE;
  ctx.lineWidth = Math.max(VFX_SPIKE_MIN_LINE_PX, resolveNeonCoreWidth(charHeightH) * 0.72);
  ctx.stroke();

  ctx.restore();
  recordSpikeDrawCall('BlockCrescent', 4, radiusY * thick * 0.5, 'large');
}

// ============================================================================
// 5. PHASE 2C ELEMENTAL BALL TRAILS (ALL 5 ELEMENTS, ZERO-GC)
// ============================================================================

const MAX_BOLT_PTS = 40;
const boltPtsX = new Float32Array(MAX_BOLT_PTS);
const boltPtsY = new Float32Array(MAX_BOLT_PTS);

/**
 * Draws the Phase 2C elemental ball trail across ranks C..SS.
 * - `lightning`: angular neon zigzag bolt (segment 0.35-0.6H, ±25° alternating jitter flipped every 2f,
 *   >=0.05H white core + >=0.045H/side colored border + 1.5px dark outer edge)
 * - `fire`: 3-tier flat cel scalloped yellow-orange-red stream
 * - `wind`: sinusoidal ribbon with white core + colored borders + dark contour
 * - `ice`: connected jagged crystal shard chain
 * - `star`: 4-point neon stars connected by medium-thick neon tube line
 */
export function drawSpikeElementalTrail(
  ctx: CanvasRenderingContext2D,
  element: SpikeTrailElement,
  xs: ArrayLike<number>,
  ys: ArrayLike<number>,
  _fracs: ArrayLike<number>,
  count: number,
  charHeightH: number,
  rank: CharacterRank,
  primaryColor: string,
  secondaryColor: string,
  deepColor: string,
  phaseFrame: number,
  _isHighRankAccent: boolean = false
): void {
  if (element === 'none' || count < 2) return;
  drawBoard03ElementalTrail(
    ctx,
    element,
    xs,
    ys,
    count,
    rank,
    primaryColor,
    secondaryColor,
    VFX_SPIKE_WARM_WHITE,
    resolveVfxOutlineColor(deepColor),
    phaseFrame / 60,
    Math.max(14, charHeightH * 0.145)
  );
  recordSpikeDrawCall(element === 'lightning' ? 'NeonBolt' : 'Streak', 3, 0, 'trail');
}



// ============================================================================
// 6. FULL-WIDTH COURT BACKGROUND DIM (BETWEEN COURT BG & CHARACTERS)
// ============================================================================

export function drawSpikeCourtDim(
  ctx: CanvasRenderingContext2D,
  dimAlpha: number
): void {
  const clamped = Math.max(0, Math.min(VFX_COURT_DIM_MAX_ALPHA, dimAlpha));
  if (clamped <= 0.005) return;

  const W = CONFIG.canvas.width;
  const H = CONFIG.canvas.height;
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = hexWithAlpha('#121624', clamped);
  ctx.fillRect(-140, -140, W + 280, H + 280);
  ctx.restore();
}
