import { CONFIG } from '../config.ts';
import {
  CHARACTER_VFX_PROFILES,
  resolveAuthoritativeCharacterRank,
  type ExclusiveVfxSkillId,
  type SkillVfxSignature,
  type VfxAccentGeometry,
  type VfxAftermathDecal,
  type VfxMotionPattern,
} from '../skillVfx.ts';
import type { SkillTriggerKind, VfxParticleShape } from '../types.ts';
import type {
  GroundDecalKind,
  ParticleSpawnSpec,
  SeededRng,
  VfxSettings,
} from '../effects.ts';
import {
  dispatchExclusiveSkillVfx,
  type ExclusiveSkillTriggerPayload,
} from './exclusiveSkills.ts';
import {
  RANK_VFX_POLICY,
  type CharacterRank,
  type VfxMaterialId,
} from './vfxMaterials.ts';
import {
  VFX_BLOCK_SHIELD_MAX_HEIGHT_H,
  VFX_BLOCK_SHIELD_MAX_WIDTH_H,
  VFX_DEFAULT_CHAR_HEIGHT_H,
  VFX_SPIKE_MAX_SHARDS_PER_SKILL,
  VFX_VIGNETTE_INNER_RADIUS_RATIO,
  VFX_VIGNETTE_MAX_ALPHA,
  vfxUnitsToPx,
  type VfxRenderBackdrop,
} from '../vfxLimits.ts';
import {
  drawSpikeCourtDim,
  getSpikeSkillRecipe,
} from './vfxSpike.ts';
import { drawSoftSpeedLines, SOFT_COLOR_PALETTE } from './baseVfxSoftColor.ts';
import { resolveBespokeImpactRadius } from './characterVfxRecipes.ts';
import { getCharacterVfxSpec } from './characterVfxSpec.ts';

/**
 * Interface bridging SkillVfxSystem to EffectsManager's single Zero-GC 360-particle pool,
 * 16-slot Ground Decal pool, S+/SS Impact Frame controller, deterministic Mulberry32 RNG,
 * and quality settings.
 */
export interface SkillVfxHost {
  readonly rng: SeededRng;
  spawnParticle(spec: ParticleSpawnSpec): void;
  getScaledCount(base: number, minCount?: number): number;
  getSettings(): VfxSettings;
  hexWithAlpha(hex: string, alpha: number): string;
  spawnGroundDecal?(
    x: number,
    y: number,
    kind: GroundDecalKind,
    rank: CharacterRank,
    primaryColor: string,
    secondaryColor?: string,
    deepColor?: string,
    radius?: number,
    durationSec?: number
  ): boolean;
  triggerImpactFrame?(
    rank: CharacterRank,
    materialId: VfxMaterialId,
    focusX: number,
    focusY: number,
    dirX?: number,
    dirY?: number
  ): boolean;
}

export interface SpeedLineState {
  timer: number;
  intensity: number;
  originX: number;
  originY: number;
  dirX: number;
  dirY: number;
  color: string;
  seed: number;
}

const TAU = Math.PI * 2;

function easeOutCubic(t: number): number {
  const clamped = t <= 0 ? 0 : t >= 1 ? 1 : t;
  const inv = 1 - clamped;
  return 1 - inv * inv * inv;
}

/**
 * Resolves the tactical skill trigger category ('spike' | 'set' | 'block') from a SkillVfxSignature.
 */
export function resolveSkillTriggerKind(sig: SkillVfxSignature): SkillTriggerKind {
  if (sig.skillId === 'blue_tempo' || sig.skillId === 'frost_orchestrator') {
    return 'set';
  }
  if (sig.skillId === 'shadow_wall' || sig.skillId === 'iron_aegis') {
    return 'block';
  }
  return 'spike';
}

function mapAftermathToGroundDecalKind(
  aftermath: VfxAftermathDecal,
  materialId?: VfxMaterialId
): GroundDecalKind | null {
  if (aftermath === 'none') return null;
  if (materialId === 'wind_gale') return 'wind_swirl';
  switch (aftermath) {
    case 'frost_rime':
      return 'frost_patch';
    case 'dust_scuff':
      return 'wind_swirl';
    case 'scorch_ring':
    case 'starlight_sigil':
    case 'crimson_rift':
      return 'scorch';
    case 'crater_crack':
    case 'thunder_brand':
    case 'prism_fracture':
      return 'crack_ring';
    default:
      return 'scorch';
  }
}

type CanonicalMotionPattern =
  | 'radial_burst'
  | 'cone_directional'
  | 'vortex_inward'
  | 'rising_pillars'
  | 'horizontal_curtain'
  | 'crisscross_slash';

type CanonicalAccentGeometry =
  | 'none'
  | 'hex_shield'
  | 'constellation_links'
  | 'music_rings'
  | 'frost_shatter'
  | 'feather_gust'
  | 'smear_arc';

function normalizeMotionPattern(raw: VfxMotionPattern | undefined): CanonicalMotionPattern {
  switch (raw) {
    case 'radial_burst':
    case 'orbital_tempo':
    case 'multiverse_cascade':
      return 'radial_burst';
    case 'cone_directional':
    case 'linear_burst':
    case 'thunder_strike':
      return 'cone_directional';
    case 'vortex_inward':
    case 'helical_vortex':
    case 'implode_explode':
      return 'vortex_inward';
    case 'rising_pillars':
    case 'phalanx_barrier':
      return 'rising_pillars';
    case 'horizontal_curtain':
      return 'horizontal_curtain';
    case 'crisscross_slash':
    case 'meteor_descent':
    case 'eclipse_execution':
      return 'crisscross_slash';
    default:
      return 'cone_directional';
  }
}

function normalizeAccentGeometry(raw: VfxAccentGeometry | undefined): CanonicalAccentGeometry {
  switch (raw) {
    case 'hex_shield':
    case 'hex_plate':
      return 'hex_shield';
    case 'constellation_links':
    case 'constellation_star':
      return 'constellation_links';
    case 'music_rings':
    case 'cross_arc':
    case 'simple_ring':
      return 'music_rings';
    case 'frost_shatter':
    case 'prism_shard':
      return 'frost_shatter';
    case 'feather_gust':
      return 'feather_gust';
    case 'smear_arc':
    case 'v_slash':
    case 'jagged_bolt':
    case 'solar_crown':
      return 'smear_arc';
    case 'none':
    default:
      return 'none';
  }
}

function isExclusiveSignature(sig: SkillVfxSignature): boolean {
  if (sig.skillNamespace === 'exclusive') return true;
  if (typeof sig.skillVfxId === 'string' && sig.skillVfxId.startsWith('exc_')) return true;
  if (typeof sig.primarySkillId === 'string' && sig.primarySkillId.startsWith('exc_')) return true;
  const profile = CHARACTER_VFX_PROFILES[sig.characterId];
  return Boolean(profile && profile.primarySkillId.startsWith('exc_'));
}

function resolveExclusivePrimarySkillId(sig: SkillVfxSignature): ExclusiveVfxSkillId | null {
  const candidate =
    sig.skillVfxId ??
    sig.primarySkillId ??
    CHARACTER_VFX_PROFILES[sig.characterId]?.primarySkillId;
  if (typeof candidate === 'string' && candidate.startsWith('exc_')) {
    return candidate as ExclusiveVfxSkillId;
  }
  return null;
}

/**
 * Direct entry point to dispatch any of the 18 S+/SS exclusive skill scripts (`exc_*`)
 * with rich gameplay context (stance, stackCount, chargeRatio, target reticle coordinates, etc.).
 */
export function triggerExclusiveCharacterSkillVfx(
  host: SkillVfxHost,
  payload: ExclusiveSkillTriggerPayload
): boolean {
  return dispatchExclusiveSkillVfx(host, payload);
}

/**
 * Directional Smear Arc (0.12s - 0.18s half-moon arm swing arc) for Rank A and above
 * during spike / block actions.
 */
export function spawnDirectionalSmearArc(
  host: SkillVfxHost,
  x: number,
  y: number,
  swingAngle: number,
  sig: SkillVfxSignature,
  radius: number = 46,
  durationSec: number = 0.16,
  sweepDeg: number = 122
): void {
  const rank: CharacterRank = resolveAuthoritativeCharacterRank(sig.characterId, sig.rank ?? 'A');
  const policy = RANK_VFX_POLICY[rank];

  // Phase 2C Shoulder-Pivoted SmearArc across ALL ranks C..SS (capped <= 3 arcs)
  {
    const H = VFX_DEFAULT_CHAR_HEIGHT_H;
    const f = host.getSettings().impactScale;
    const clampedLife = Math.max(0.12, Math.min(0.18, durationSec));
    const baseR = Math.max(H * 0.6, Math.min(H * 0.9, radius * 1.45 * f));
    const isRankC = rank === 'C';
    const primary = isRankC ? '#E2E8F0' : sig.primaryColor;
    const secondary = isRankC ? '#CBD5E1' : sig.secondaryColor;

    // Arc 1: Main crescent arc
    host.spawnParticle({
      kind: 'arc',
      x,
      y,
      size: baseR,
      endSize: baseR * 1.06,
      rot: swingAngle,
      vRot: 0.9,
      maxLife: clampedLife,
      curve: 'snap_out',
      color: primary,
      colorEnd: rank === 'A' ? secondary : primary,
      deepColor: sig.deepColor,
      rank,
      charHeightH: H,
      renderLayer: 'back',
      spikeComponent: 'SmearArc',
      spikeSmearSweepDeg: isRankC ? Math.min(105, sweepDeg) : sweepDeg,
      spikeSmearStarTip: rank === 'S+' || rank === 'SS',
      variantVal: isRankC ? 0.68 : rank === 'B' ? 0.9 : 1.05,
    });

    // Arc 2 for Rank S / S+ / SS (inner echo arc)
    if (rank === 'S' || rank === 'S+' || rank === 'SS') {
      host.spawnParticle({
        kind: 'arc',
        x,
        y,
        size: baseR * 0.78,
        endSize: baseR * 0.84,
        rot: swingAngle + 0.14,
        vRot: -0.6,
        maxLife: clampedLife * 0.88,
        curve: 'snap_out',
        color: secondary,
        colorEnd: primary,
        deepColor: sig.deepColor,
        rank,
        charHeightH: H,
        renderLayer: 'back',
        spikeComponent: 'SmearArc',
        spikeSmearSweepDeg: sweepDeg * 0.86,
        variantVal: 0.75,
      });
    }
    return;
  }
}

/**
 * Emits generic converging implosion charge particles around a skill user.
 * Uses R / speed lifetime so motes vanish right as they hit the center (Zero-GC implosion).
 */
export function spawnSkillCharge(
  host: SkillVfxHost,
  x: number,
  y: number,
  auraColor: string,
  accentColor: string,
  count: number = 3
): void {
  const n = host.getScaledCount(count, 1);
  for (let i = 0; i < n; i++) {
    const angle = host.rng.range(-Math.PI, Math.PI);
    const radius = host.rng.range(34, 58);
    const speedIn = host.rng.range(135, 215);
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const life = Math.max(0.14, Math.min(0.32, radius / speedIn));
    const kind: VfxParticleShape = i % 3 === 0 ? 'star' : i % 3 === 1 ? 'streak' : 'fragment';

    host.spawnParticle({
      kind,
      x: x + cosA * radius,
      y: y + sinA * radius * 0.88,
      vx: -cosA * speedIn,
      vy: -sinA * speedIn * 0.88,
      ax: 0,
      ay: 0,
      drag: 0,
      size: host.rng.range(6.0, 9.8),
      endSize: 1.4,
      rot: angle + Math.PI,
      vRot: kind === 'fragment' ? host.rng.range(-7, 7) : 0,
      maxLife: life,
      curve: 'anticipate',
      color: i % 2 === 0 ? accentColor : '#FFFDF8',
      colorEnd: auraColor,
      glowColor: auraColor,
      glowAlpha: 0.74,
      stretchFactor: kind === 'streak' ? 0.016 : 0,
      isSecondary: i > 1,
      useLighter: true,
    });
  }
}

/**
 * Emits distinct accent geometry flourishes for Rank A & S (`pool_*`) characters:
 * - `hex_shield` (`pool_aegis_hex_wall` — Kaya / Hinata)
 * - `constellation_links` (`pool_astral_chart_set` — Aoi)
 * - `music_rings` (`pool_resonance_chord_set` — Mio / Shiori)
 * - `frost_shatter` (`pool_frost_shatter_wall` — Yuki / Fuyumi)
 * - `feather_gust` (`pool_gale_step_launch` — Sora / Hana / Rin)
 * - `smear_arc` (`pool_solar_flare_slam` / `pool_meteor_crush_slam` / `pool_shadow_reaper_cut` — Nana / Kuroe / Kaede / Renka)
 */
function emitPoolAccentGeometry(
  host: SkillVfxHost,
  x: number,
  y: number,
  impactAngle: number,
  sig: SkillVfxSignature,
  accentGeometry: CanonicalAccentGeometry,
  f: number,
  useLighter: boolean
): void {
  const cosA = Math.cos(impactAngle);
  const sinA = Math.sin(impactAngle);

  switch (accentGeometry) {
    case 'hex_shield': {
      // Honeycomb defensive hexagonal plate lattice strictly <= 1.0H width (Rule 2 & 4)
      const cellOffsets = [
        [0, -15],
        [0, 0],
        [0, 15],
        [13, -7.5],
        [13, 7.5],
      ] as const;
      const maxPlateR = vfxUnitsToPx(VFX_BLOCK_SHIELD_MAX_WIDTH_H * 0.17, VFX_DEFAULT_CHAR_HEIGHT_H);
      for (let i = 0; i < cellOffsets.length; i++) {
        const [ox, oy] = cellOffsets[i];
        host.spawnParticle({
          kind: 'plate',
          x: x + cosA * (8 + ox) - sinA * oy,
          y: y + sinA * (8 + ox) + cosA * oy,
          vx: cosA * 24,
          vy: sinA * 24 + oy * 0.4,
          drag: 4.5,
          size: Math.min(16 * f, maxPlateR * 0.8),
          endSize: Math.min(20 * f, maxPlateR),
          rot: 0,
          maxLife: 0.28 + i * 0.02,
          curve: 'snap_out',
          color: i % 2 === 0 ? sig.primaryColor : sig.secondaryColor,
          colorEnd: sig.deepColor,
          glowColor: sig.primaryColor,
          highlightColor: sig.coreColor,
          glowAlpha: 0.5,
          isSecondary: i >= 3,
          useLighter: false,
          deepColor: sig.deepColor,
          rank: sig.rank ?? 'A',
          isBlockShield: true,
          renderLayer: 'back',
        });
      }
      break;
    }

    case 'constellation_links': {
      // 4-point star nodes connected by thin ray streaks around the set/strike origin
      const nodeCount = 4;
      for (let i = 0; i < nodeCount; i++) {
        const a0 = impactAngle + (i / nodeCount) * TAU + 0.35;
        const a1 = impactAngle + (((i + 1) % nodeCount) / nodeCount) * TAU + 0.35;
        const r = 26 * f;
        const x0 = x + Math.cos(a0) * r;
        const y0 = y + Math.sin(a0) * r;
        const x1 = x + Math.cos(a1) * r;
        const y1 = y + Math.sin(a1) * r;
        const linkAngle = Math.atan2(y1 - y0, x1 - x0);

        host.spawnParticle({
          kind: 'star',
          x: x0,
          y: y0,
          vx: Math.cos(a0) * 58,
          vy: Math.sin(a0) * 58,
          drag: 3.8,
          size: 13.5 * f,
          endSize: 2.4,
          rot: a0,
          vRot: 3.2,
          maxLife: 0.3,
          curve: 'pulse',
          color: sig.coreColor,
          colorEnd: sig.primaryColor,
          glowColor: sig.primaryColor,
          highlightColor: '#FFFFFF',
          glowAlpha: 0.9,
          useLighter,
          deepColor: sig.deepColor,
        });

        host.spawnParticle({
          kind: 'streak',
          x: (x0 + x1) * 0.5,
          y: (y0 + y1) * 0.5,
          vx: Math.cos(a0 + 0.4) * 36,
          vy: Math.sin(a0 + 0.4) * 36,
          drag: 4.2,
          size: 15 * f,
          endSize: 3.0,
          rot: linkAngle,
          maxLife: 0.25,
          curve: 'snap_out',
          color: sig.secondaryColor,
          colorEnd: sig.primaryColor,
          glowColor: sig.primaryColor,
          glowAlpha: 0.8,
          stretchFactor: 0.02,
          isSecondary: true,
          useLighter,
          deepColor: sig.deepColor,
        });
      }
      break;
    }

    case 'music_rings': {
      // Concentric harmonic cadence rings expanding with staggered rhythm
      for (let rIdx = 0; rIdx < 3; rIdx++) {
        host.spawnParticle({
          kind: 'ring',
          x: x + cosA * rIdx * 7,
          y: y + sinA * rIdx * 7,
          size: (12 + rIdx * 10) * f,
          endSize: (56 + rIdx * 24) * f,
          aspect: 0.52,
          rot: impactAngle + Math.PI * 0.5,
          maxLife: 0.24 + rIdx * 0.06,
          curve: 'pulse',
          color: rIdx === 0 ? sig.coreColor : rIdx === 1 ? sig.secondaryColor : sig.primaryColor,
          colorEnd: sig.primaryColor,
          glowColor: sig.primaryColor,
          highlightColor: sig.coreColor,
          glowAlpha: 0.84,
          isSecondary: rIdx === 2,
          useLighter,
          deepColor: sig.deepColor,
        });
      }
      break;
    }

    case 'frost_shatter': {
      // Sharp crystalline ice shards shattering laterally + cold mist arc
      const shardCount = host.getScaledCount(6, 3);
      for (let i = 0; i < shardCount; i++) {
        const side = (i & 1) === 0 ? 1 : -1;
        const a = impactAngle + side * (0.45 + (i * 0.22) % 1.1);
        const spd = host.rng.range(185, 340) * f;
        host.spawnParticle({
          kind: 'ice_shard',
          x: x + Math.cos(a) * 8,
          y: y + Math.sin(a) * 8,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 3.4,
          size: 13 * f,
          endSize: 2.2,
          rot: a,
          vRot: side * 6.5,
          maxLife: 0.3,
          curve: 'snap_out',
          color: i % 2 === 0 ? sig.coreColor : sig.secondaryColor,
          colorEnd: sig.primaryColor,
          glowColor: sig.primaryColor,
          highlightColor: '#FFFFFF',
          glowAlpha: 0.88,
          isSecondary: i >= 4,
          useLighter,
          deepColor: sig.deepColor,
        });
      }
      break;
    }

    case 'feather_gust': {
      // Swirling wind-ribbon feathers lifting from below the athlete
      const gustCount = host.getScaledCount(5, 2);
      for (let i = 0; i < gustCount; i++) {
        const sweep = (i / Math.max(1, gustCount - 1) - 0.5) * 1.6;
        const a = -Math.PI * 0.5 + sweep * 0.55;
        const spd = host.rng.range(135, 240) * f;
        host.spawnParticle({
          kind: 'wind_ribbon',
          x: x + sweep * 18,
          y: y + 14,
          vx: Math.cos(a) * spd + cosA * 48,
          vy: Math.sin(a) * spd,
          drag: 3.1,
          size: 14 * f,
          endSize: 3.5,
          rot: a,
          vRot: sweep * 3.8,
          maxLife: 0.31,
          curve: 'snap_out',
          color: i % 2 === 0 ? sig.secondaryColor : sig.coreColor,
          colorEnd: sig.primaryColor,
          glowColor: sig.primaryColor,
          glowAlpha: 0.82,
          stretchFactor: 0.018,
          isSecondary: i >= 3,
          useLighter,
          deepColor: sig.deepColor,
        });
      }
      break;
    }

    case 'smear_arc': {
      // Bold dual crescent slash smear along the arm swing trajectory
      spawnDirectionalSmearArc(host, x, y, impactAngle, sig, 52 * f, 0.16);
      break;
    }

    case 'none':
    default:
      break;
  }
}

/**
 * Emits distinct motionPattern particle choreography for Rank A & S (`pool_*`) characters:
 * - `radial_burst`: 360-degree omnidirectional burst
 * - `cone_directional`: Focused directional cone along `(dirX, dirY)`
 * - `vortex_inward`: Helical tangential spiral that pinches inward before releasing
 * - `rising_pillars`: Vertical energy columns erupting upward from the floor plane
 * - `horizontal_curtain`: Lateral sweeping wave curtain across the net/court plane
 * - `crisscross_slash`: 2-3 intersecting X/star blade slashes at offset angles
 */
function emitPoolMotionPattern(
  host: SkillVfxHost,
  x: number,
  y: number,
  impactAngle: number,
  sig: SkillVfxSignature,
  motionPattern: CanonicalMotionPattern,
  baseCount: number,
  f: number,
  useLighter: boolean
): void {
  const count = host.getScaledCount(baseCount, 3);
  const cosA = Math.cos(impactAngle);
  const sinA = Math.sin(impactAngle);

  switch (motionPattern) {
    case 'radial_burst': {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * TAU + host.rng.range(-0.08, 0.08);
        const spd = host.rng.range(190, 360) * f;
        const shape: VfxParticleShape =
          i % 2 === 0 ? sig.impactPrimaryShape : sig.impactSecondaryShape;
        host.spawnParticle({
          kind: shape,
          x: x + Math.cos(a) * 9,
          y: y + Math.sin(a) * 9,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 3.3,
          size: (shape === 'lightning' ? 15 : 11) * f,
          endSize: 2.0,
          rot: a,
          vRot: shape === 'star' || shape === 'ice_shard' ? 4.2 : 0,
          maxLife: host.rng.range(0.22, 0.34),
          curve: 'snap_out',
          color: i % 2 === 0 ? sig.coreColor : sig.secondaryColor,
          colorEnd: sig.primaryColor,
          glowColor: sig.primaryColor,
          highlightColor: sig.coreColor,
          glowAlpha: 0.84,
          isSecondary: i >= 5,
          useLighter,
          deepColor: sig.deepColor,
        });
      }
      break;
    }

    case 'vortex_inward': {
      // Helical vortex spiral with tangential swirl velocity
      for (let i = 0; i < count; i++) {
        const ringAngle = (i / count) * TAU;
        const tangAngle = ringAngle + Math.PI * 0.62;
        const startR = 32 * f;
        const spd = host.rng.range(180, 310) * f;
        const shape: VfxParticleShape =
          i % 2 === 0 ? sig.impactPrimaryShape : sig.chargePrimaryShape;
        host.spawnParticle({
          kind: shape,
          x: x + Math.cos(ringAngle) * startR,
          y: y + Math.sin(ringAngle) * startR,
          vx: Math.cos(tangAngle) * spd + cosA * 42,
          vy: Math.sin(tangAngle) * spd + sinA * 42,
          drag: 3.1,
          size: 11.5 * f,
          endSize: 2.2,
          rot: tangAngle,
          vRot: 5.5,
          maxLife: host.rng.range(0.24, 0.36),
          curve: 'pulse',
          color: i % 2 === 0 ? sig.secondaryColor : sig.coreColor,
          colorEnd: sig.primaryColor,
          glowColor: sig.primaryColor,
          highlightColor: sig.coreColor,
          glowAlpha: 0.86,
          stretchFactor: shape === 'wind_ribbon' || shape === 'streak' ? 0.018 : 0,
          isSecondary: i >= 5,
          useLighter,
          deepColor: sig.deepColor,
        });
      }
      break;
    }

    case 'rising_pillars': {
      // Vertical energy columns rising from below the contact plane
      const pillarCount = Math.max(3, Math.min(7, count));
      for (let i = 0; i < pillarCount; i++) {
        const norm = i - (pillarCount - 1) * 0.5;
        const colX = x + norm * 15 * f;
        const colY = y + 22 * f;
        const shape: VfxParticleShape =
          i % 2 === 0 ? sig.impactPrimaryShape : 'streak';
        host.spawnParticle({
          kind: shape,
          x: colX,
          y: colY,
          vx: norm * 14 + cosA * 26,
          vy: -host.rng.range(240, 380) * f,
          drag: 3.5,
          size: (shape === 'plate' ? 20 : 13.5) * f,
          endSize: (shape === 'plate' ? 26 : 3.2) * f,
          rot: -Math.PI * 0.5,
          maxLife: 0.28 + (i % 2) * 0.05,
          curve: 'snap_out',
          color: i % 2 === 0 ? sig.primaryColor : sig.secondaryColor,
          colorEnd: sig.deepColor,
          glowColor: sig.primaryColor,
          highlightColor: sig.coreColor,
          glowAlpha: 0.88,
          stretchFactor: shape === 'streak' ? 0.026 : 0,
          isSecondary: i >= 4,
          useLighter,
          deepColor: sig.deepColor,
        });
      }
      break;
    }

    case 'horizontal_curtain': {
      // Lateral wave curtain sweeping horizontally across the strike plane
      for (let i = 0; i < count; i++) {
        const dirSign = (i & 1) === 0 ? 1 : -1;
        const tierY = ((i >> 1) - 1.5) * 12 * f;
        const spd = (175 + (i % 3) * 65) * f;
        const shape: VfxParticleShape =
          i % 2 === 0 ? sig.impactPrimaryShape : sig.chargeSecondaryShape;
        host.spawnParticle({
          kind: shape,
          x: x + dirSign * 6,
          y: y + tierY,
          vx: dirSign * spd,
          vy: tierY * 0.8,
          drag: 3.4,
          size: (shape === 'plate' ? 19 : 12) * f,
          endSize: 2.6,
          rot: dirSign > 0 ? 0 : Math.PI,
          maxLife: 0.27,
          curve: 'snap_out',
          color: i % 2 === 0 ? sig.secondaryColor : sig.primaryColor,
          colorEnd: sig.deepColor,
          glowColor: sig.primaryColor,
          highlightColor: sig.coreColor,
          glowAlpha: 0.85,
          stretchFactor: shape === 'wind_ribbon' || shape === 'streak' ? 0.02 : 0,
          isSecondary: i >= 5,
          useLighter,
          deepColor: sig.deepColor,
        });
      }
      break;
    }

    case 'crisscross_slash': {
      // 3 intersecting blade slashes at offset cross angles + directional sparks
      const slashOffsets = [-0.62, 0, 0.62] as const;
      for (let k = 0; k < slashOffsets.length; k++) {
        const slashRot = impactAngle + slashOffsets[k];
        host.spawnParticle({
          kind: 'slash',
          x: x + Math.cos(slashRot) * 8,
          y: y + Math.sin(slashRot) * 8,
          vx: Math.cos(slashRot) * 68,
          vy: Math.sin(slashRot) * 68,
          drag: 3.2,
          size: (44 + k * 6) * f,
          endSize: (86 + k * 8) * f,
          rot: slashRot,
          vRot: (k - 1) * 2.4,
          maxLife: 0.22 + k * 0.02,
          curve: 'snap_out',
          color: k === 1 ? sig.coreColor : sig.primaryColor,
          colorEnd: sig.secondaryColor,
          glowColor: sig.primaryColor,
          highlightColor: sig.coreColor,
          glowAlpha: 0.92,
          variantVal: 2.25,
          isSecondary: k === 2,
          useLighter,
          deepColor: sig.deepColor,
        });
      }
      for (let i = 0; i < Math.max(3, count - 2); i++) {
        const crossBranch = (i & 1) === 0 ? -0.58 : 0.58;
        const a = impactAngle + crossBranch + host.rng.range(-0.14, 0.14);
        const spd = host.rng.range(230, 410) * f;
        host.spawnParticle({
          kind: sig.impactPrimaryShape,
          x: x + Math.cos(a) * 9,
          y: y + Math.sin(a) * 9,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 3.3,
          size: 11 * f,
          endSize: 2.0,
          rot: a,
          maxLife: 0.26,
          curve: 'snap_out',
          color: i % 2 === 0 ? sig.primaryColor : sig.secondaryColor,
          colorEnd: sig.deepColor,
          glowColor: sig.primaryColor,
          glowAlpha: 0.84,
          isSecondary: i >= 4,
          useLighter,
          deepColor: sig.deepColor,
        });
      }
      break;
    }

    case 'cone_directional':
    default: {
      for (let i = 0; i < count; i++) {
        const spread = (i / Math.max(1, count - 1) - 0.5) * 1.05 + host.rng.range(-0.08, 0.08);
        const a = impactAngle + Math.max(-0.54, Math.min(0.54, spread));
        const spd = host.rng.range(245, 465) * f;
        const isStreak = i % 3 === 1;
        const shape: VfxParticleShape = isStreak
          ? 'streak'
          : i % 3 === 2 && sig.impactSecondaryShape !== 'slash'
            ? sig.impactSecondaryShape
            : sig.impactPrimaryShape;

        host.spawnParticle({
          kind: shape,
          x: x + Math.cos(a) * 10,
          y: y + Math.sin(a) * 10,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          ay: shape === 'fragment' ? 210 : sig.material === 'fire_crimson' ? -65 : 0,
          drag: 3.3,
          size: (shape === 'star' ? 12.5 : 11) * f,
          endSize: 2.0,
          rot: a,
          vRot: shape === 'fragment' || shape === 'star' ? host.rng.range(-7, 7) : 0,
          maxLife: host.rng.range(0.22, 0.36),
          curve: 'snap_out',
          color: i % 2 === 0 ? sig.primaryColor : sig.secondaryColor,
          colorEnd: sig.deepColor,
          glowColor: sig.primaryColor,
          highlightColor: sig.coreColor,
          glowAlpha: 0.84,
          stretchFactor: isStreak || shape === 'flame' || shape === 'wind_ribbon' ? 0.022 : 0,
          isSecondary: i >= 6,
          useLighter,
          deepColor: sig.deepColor,
        });
      }
      break;
    }
  }
}

/**
 * 1. CHARGE PHASE (Implosion & Choreography-Aware Readiness):
 * - Scales particle count from RANK_VFX_POLICY[sig.rank] (`baseChargeCount * particleMult`).
 * - Reads `motionPattern` and `accentGeometry` from `sig.choreography` (or `CHARACTER_VFX_PROFILES[sig.characterId]`).
 * - Routes S+/SS `exc_*` signatures into `dispatchExclusiveSkillVfx` in `exclusiveSkills.ts`.
 */
export function spawnSkillChargeSignature(
  host: SkillVfxHost,
  x: number,
  y: number,
  sig: SkillVfxSignature,
  count?: number
): void {
  const rank: CharacterRank = resolveAuthoritativeCharacterRank(sig.characterId, sig.rank ?? 'A');
  const policy = RANK_VFX_POLICY[rank];
  const baseCount =
    typeof count === 'number'
      ? Math.max(1, Math.round((policy.baseChargeCount * count * policy.particleMult) / 3))
      : Math.max(1, Math.round(policy.baseChargeCount * policy.particleMult));
  const n = host.getScaledCount(baseCount, 1);
  const useLighter = policy.enableLighterPass;

  // Phase 2C Beat 1 (Windup 0.13-0.19s): 1 large neon-tube Orb at hand/ball + 2-3 inward Shards
  {
    const H = VFX_DEFAULT_CHAR_HEIGHT_H;
    const recipe = getSpikeSkillRecipe(sig.characterId);
    const primary = rank === 'C' ? '#CBD5E1' : sig.primaryColor;
    host.spawnParticle({
      kind: 'flash',
      x,
      y,
      size: H * 0.16,
      endSize: H * 0.1,
      maxLife: 0.18,
      curve: 'pulse',
      color: primary,
      deepColor: sig.deepColor,
      rank,
      charHeightH: H,
      renderLayer: 'front',
      spikeComponent: 'Orb',
    });
    const shardN = Math.min(3, Math.max(2, n));
    for (let i = 0; i < shardN; i++) {
      const a = (i / shardN) * TAU + host.rng.range(-0.25, 0.25);
      host.spawnParticle({
        kind: 'fragment',
        x: x + Math.cos(a) * 28,
        y: y + Math.sin(a) * 24,
        vx: -Math.cos(a) * 145,
        vy: -Math.sin(a) * 125,
        drag: 2.0,
        size: 8.5,
        endSize: 5.5,
        rot: a,
        maxLife: 0.17,
        curve: 'anticipate',
        color: primary,
        deepColor: sig.deepColor,
        rank,
        charHeightH: H,
        renderLayer: 'front',
        spikeComponent: 'Shard',
        spikeShardTemplate: recipe.shard,
      });
    }
    return;
  }
}

/**
 * 3 & 4. SKILL ACTIVATION SIGNATURE:
 * Respects RANK_VFX_POLICY[sig.rank] for particle scaling and `useLighter`,
 * and dispatches S+/SS `exc_*` skills to `exclusiveSkills.ts`.
 */
export function spawnSkillActivationSignature(
  host: SkillVfxHost,
  x: number,
  y: number,
  sig: SkillVfxSignature
): void {
  const f = host.getSettings().impactScale;
  const trigger = resolveSkillTriggerKind(sig);
  const mat = sig.material;
  const rank: CharacterRank = sig.rank ?? 'A';
  const policy = RANK_VFX_POLICY[rank];
  const useLighter = policy.enableLighterPass;
  const policyCount = Math.max(2, Math.round(policy.baseChargeCount * policy.particleMult * 1.4));

  if (isExclusiveSignature(sig)) {
    const excId = resolveExclusivePrimarySkillId(sig);
    if (excId) {
      dispatchExclusiveSkillVfx(host, {
        skillId: excId,
        characterId: sig.characterId,
        phase: 'activate',
        x,
        y,
        chargeRatio: 0.85,
      });
    }
    return;
  }

  // Phase 2B — The Spike Activation: crisp LineRing (+ single hex shield <= 1.0H x 1.1H for block) + themed Shards
  {
    const H = VFX_DEFAULT_CHAR_HEIGHT_H;
    const recipe = getSpikeSkillRecipe(sig.characterId);
    const primary = rank === 'C' ? '#CBD5E1' : sig.primaryColor;
    const clampedF = Math.min(1.1, Math.max(0.75, f));

    if (trigger === 'block') {
      const maxHalfW = vfxUnitsToPx(VFX_BLOCK_SHIELD_MAX_WIDTH_H * 0.44, H);
      const maxHalfH = vfxUnitsToPx(VFX_BLOCK_SHIELD_MAX_HEIGHT_H * 0.44, H);
      const clampedCy = Math.min(CONFIG.court.floorY - maxHalfH - 2, y);
      host.spawnParticle({
        kind: 'plate',
        x,
        y: clampedCy,
        size: maxHalfW * 0.8,
        endSize: maxHalfW,
        aspect: maxHalfH / Math.max(1, maxHalfW),
        maxLife: 0.28,
        curve: 'snap_out',
        color: primary,
        deepColor: sig.deepColor,
        rank,
        isBlockShield: true,
        renderLayer: 'back',
        spikeComponent: 'LineRing',
        spikeRingShape: 'hex',
        spikeRingMotif: 'hex_inner',
        spikeConcentric: 1,
      });
      host.spawnParticle({
        kind: 'star',
        x,
        y: clampedCy,
        size: 26 * clampedF,
        endSize: 12 * clampedF,
        maxLife: 0.16,
        curve: 'snap_out',
        color: primary,
        deepColor: sig.deepColor,
        rank,
        isBlockShield: true,
        renderLayer: 'front',
        spikeComponent: 'Starburst',
        variantVal: 8,
      });
      return;
    }

    // Spiker / Setter activation: clean LineRing + Orb + 3 themed Shards
    host.spawnParticle({
      kind: 'ring',
      x,
      y: trigger === 'spike' ? y + 18 : y,
      size: 16 * clampedF,
      endSize: Math.min(54 * clampedF, H * 0.48),
      aspect: trigger === 'spike' ? 0.32 : 0.65,
      maxLife: 0.25,
      curve: 'snap_out',
      color: primary,
      deepColor: sig.deepColor,
      rank,
      renderLayer: 'back',
      spikeComponent: 'LineRing',
      spikeRingShape: trigger === 'spike' ? 'ellipse' : 'circle',
      spikeRingMotif: trigger === 'set' ? 'dots' : 'ticks',
    });
    host.spawnParticle({
      kind: 'flash',
      x,
      y,
      size: 11 * clampedF,
      endSize: 5 * clampedF,
      maxLife: 0.18,
      curve: 'snap_out',
      color: primary,
      deepColor: sig.deepColor,
      rank,
      renderLayer: 'front',
      spikeComponent: 'Orb',
    });
    const shardCount = rank === 'C' ? 2 : 3;
    for (let i = 0; i < shardCount; i++) {
      const a = (i / shardCount) * TAU;
      host.spawnParticle({
        kind: 'fragment',
        x: x + Math.cos(a) * 14,
        y: y + Math.sin(a) * 10,
        vx: Math.cos(a) * 115,
        vy: -85,
        drag: 4.8,
        size: 7.5 * clampedF,
        endSize: 5.2,
        rot: a,
        maxLife: 0.24,
        curve: 'snap_out',
        color: primary,
        deepColor: sig.deepColor,
        rank,
        renderLayer: 'front',
        spikeComponent: 'Shard',
        spikeShardTemplate: recipe.shard,
      });
    }
    return;
  }
}

/**
 * 3b. SETTER BUFF MOTE (`spawnSkillSetBuffMote`):
 */
export function spawnSkillSetBuffMote(
  host: SkillVfxHost,
  ballX: number,
  ballY: number,
  sig: SkillVfxSignature,
  ballVx: number = 0,
  ballVy: number = -120
): void {
  const rank: CharacterRank = sig.rank ?? 'A';
  const policy = RANK_VFX_POLICY[rank];
  const useLighter = policy.enableLighterPass;
  const spd = Math.hypot(ballVx, ballVy);
  const travelAngle = spd > 1 ? Math.atan2(ballVy, ballVx) : -Math.PI * 0.5;
  const orbitPhase = host.rng.range(0, TAU);
  const orbitR = host.rng.range(13, 19);
  const ox = Math.cos(orbitPhase) * orbitR;
  const oy = Math.sin(orbitPhase) * orbitR;
  const tangAngle = orbitPhase + Math.PI * 0.5;

  host.spawnParticle({
    kind: sig.flightMoteShape,
    x: ballX + ox,
    y: ballY + oy,
    vx: Math.cos(tangAngle) * 58 + ballVx * 0.08,
    vy: Math.sin(tangAngle) * 58 + ballVy * 0.08,
    drag: 3.6,
    size: host.rng.range(5.8, 8.4),
    endSize: 1.4,
    rot: tangAngle,
    vRot: 4.5,
    maxLife: 0.22,
    curve: 'pulse',
    color: sig.coreColor,
    colorEnd: sig.secondaryColor,
    glowColor: sig.primaryColor,
    highlightColor: sig.coreColor,
    glowAlpha: 0.62,
    alphaScale: 0.86,
    isSecondary: true,
    useLighter,
    deepColor: sig.deepColor,
  });

  host.spawnParticle({
    kind: 'ring',
    x: ballX,
    y: ballY,
    size: 11,
    endSize: 24,
    aspect: 0.42,
    rot: travelAngle + Math.PI * 0.5,
    maxLife: 0.18,
    curve: 'pulse',
    color: sig.secondaryColor,
    colorEnd: sig.primaryColor,
    glowColor: sig.primaryColor,
    glowAlpha: 0.48,
    alphaScale: 0.76,
    isSecondary: true,
    useLighter,
    deepColor: sig.deepColor,
  });
}

/**
 * 2, 3 & 4. SKILL IMPACT SIGNATURE:
 * - Reads `baseImpactCount` & `particleMult` from `RANK_VFX_POLICY[sig.rank]`.
 * - Binds `useLighter = policy.enableLighterPass` (C/B = false; A/S/S+/SS = true).
 * - Automatically spawns Ground Decal when `aftermathDecal !== 'none'` and `policy.enableGroundDecal === true`.
 * - Automatically triggers S+ (1-frame) / SS (2-frame) Impact Frame when `policy.impactFrameFrames > 0`.
 * - Automatically spawns Directional Smear Arc (0.12s-0.18s) for Spike/Block on Rank A+.
 * - Routes S+/SS `exc_*` signatures into `dispatchExclusiveSkillVfx` in `exclusiveSkills.ts`.
 * - Executes `motionPattern` + `accentGeometry` choreography to eliminate visual overlap across all 14 Rank A & S characters.
 */
export function spawnSkillImpactSignature(
  host: SkillVfxHost,
  x: number,
  y: number,
  dirX: number,
  dirY: number,
  sig: SkillVfxSignature,
  forceScale: number = 1.25,
  explicitImpactAngle?: number
): void {
  const rank: CharacterRank = resolveAuthoritativeCharacterRank(sig.characterId, sig.rank ?? 'A');
  const policy = RANK_VFX_POLICY[rank];
  const useLighter = policy.enableLighterPass;
  const f = Math.max(0.75, Math.min(1.6, forceScale)) * host.getSettings().impactScale;
  const hasDir = Math.hypot(dirX, dirY) > 0.01;
  const impactAngle =
    typeof explicitImpactAngle === 'number'
      ? explicitImpactAngle
      : hasDir
        ? Math.atan2(dirY, dirX)
        : 0;
  const cosA = Math.cos(impactAngle);
  const sinA = Math.sin(impactAngle);
  const shockRot = impactAngle + Math.PI * 0.5;
  const trigger = resolveSkillTriggerKind(sig);
  const mat = sig.material;
  const scaledImpactBase = Math.max(3, Math.round(policy.baseImpactCount * policy.particleMult));

  // 0. Route S+/SS `exc_*` signatures to bespoke scripts + Board 04-06 bespoke impact + SS 4-frame Impact Frame
  if (isExclusiveSignature(sig)) {
    const excId = resolveExclusivePrimarySkillId(sig);
    if (excId) {
      dispatchExclusiveSkillVfx(host, {
        skillId: excId,
        characterId: sig.characterId,
        phase: 'impact',
        x,
        y,
        dirX: cosA,
        dirY: sinA,
        chargeRatio: 1.0,
      });
    }
    {
      const H = VFX_DEFAULT_CHAR_HEIGHT_H;
      const charSpec = getCharacterVfxSpec(sig.characterId);
      const bespokeR = resolveBespokeImpactRadius(sig.characterId, Math.min(H * 0.56, 56 * f));
      const lifeSec = CONFIG.vfx.characterImpacts.lifeSecByRank[rank] ?? 0.24;
      host.spawnParticle({
        kind: 'star',
        x,
        y,
        size: bespokeR * 0.88,
        endSize: bespokeR * 1.12,
        rot: impactAngle,
        maxLife: lifeSec,
        curve: 'snap_out',
        color: charSpec.palette[0],
        colorEnd: charSpec.palette[1],
        deepColor: charSpec.deepColor,
        rank,
        charHeightH: H,
        renderLayer: 'back',
        useLighter: false,
        bespokeCharId: sig.characterId,
      });

      // Spawn the character's exact Board 06 crisp cel particles
      const countCfg = CONFIG.vfx.characterImpacts.particleCountByRank[rank] ?? 6;
      const pCount = Math.min(VFX_SPIKE_MAX_SHARDS_PER_SKILL, host.getScaledCount(countCfg, 3));
      for (let i = 0; i < pCount; i++) {
        const spread = (i / Math.max(1, pCount - 1) - 0.5) * 1.45;
        const a = impactAngle + spread;
        const spd = host.rng.range(160, 265);
        const pType = charSpec.particles[i % charSpec.particles.length];
        host.spawnParticle({
          kind: 'fragment',
          x: x + Math.cos(a) * 10,
          y: y + Math.sin(a) * 10,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 5.0,
          size: 9.2 * Math.min(1.15, f),
          endSize: 5.4,
          rot: a,
          maxLife: 0.28,
          curve: 'snap_out',
          color: charSpec.palette[0],
          colorEnd: charSpec.palette[1],
          deepColor: charSpec.deepColor,
          rank,
          charHeightH: H,
          renderLayer: 'front',
          useLighter: false,
          celParticleType: pType,
        });
      }

      // SS peak impact triggers the 4-frame Crimson Invert (NC_Nhan) or Prism Glitch (CN_Nghiem) flash!
      if (rank === 'SS' && host.triggerImpactFrame) {
        const ssMatId: VfxMaterialId =
          sig.characterId === 'nc_nhan' ? 'crimson_eclipse' : 'multiverse_prism';
        host.triggerImpactFrame(rank, ssMatId, x, y, cosA, sinA);
      }
      return;
    }
  }

  // Unified Cel Impact Pipeline (Boards 04-06):
  // Every character spawns their EXACT bespoke impact silhouette + their EXACT 1-2 cel particle shapes!
  {
    const H = VFX_DEFAULT_CHAR_HEIGHT_H;
    const charSpec = getCharacterVfxSpec(sig.characterId);
    const clampedF = Math.min(1.15, Math.max(0.76, f));
    const isBlock = trigger === 'block';
    const maxHalfW = isBlock ? vfxUnitsToPx(VFX_BLOCK_SHIELD_MAX_WIDTH_H * 0.44, H) : H * 0.56;
    const impactY = isBlock ? Math.min(CONFIG.court.floorY - maxHalfW - 4, y) : y;
    const isRankC = rank === 'C';
    const primary = isRankC ? '#F6F6F2' : charSpec.palette[0];
    const secondary = isRankC ? '#B7BABA' : charSpec.palette[1];
    const deepHex = isRankC ? '#5C6163' : charSpec.deepColor;

    // 1. Bespoke Board 04-06 Character Impact Silhouette (back layer)
    const bespokeR = resolveBespokeImpactRadius(
      sig.characterId,
      isBlock ? H * 0.38 : Math.min(maxHalfW, 50 * clampedF)
    );
    const lifeSec = CONFIG.vfx.characterImpacts.lifeSecByRank[rank] ?? 0.22;
    host.spawnParticle({
      kind: isBlock ? 'plate' : 'star',
      x,
      y: impactY,
      size: bespokeR * 0.84,
      endSize: bespokeR * 1.08,
      rot: impactAngle,
      maxLife: lifeSec,
      curve: 'snap_out',
      color: primary,
      colorEnd: secondary,
      deepColor: deepHex,
      rank,
      charHeightH: H,
      isBlockShield: isBlock,
      renderLayer: 'back',
      useLighter: false,
      bespokeCharId: sig.characterId,
    });

    // 2. Character's exact Board 04-06 Crisp Cel Particles (front layer, zero shadowBlur)
    const baseCount = CONFIG.vfx.characterImpacts.particleCountByRank[rank] ?? 4;
    const pCount = Math.min(VFX_SPIKE_MAX_SHARDS_PER_SKILL, host.getScaledCount(baseCount, 2));
    for (let i = 0; i < pCount; i++) {
      const spread = (i / Math.max(1, pCount - 1) - 0.5) * 1.3;
      const a = impactAngle + spread;
      const spd = host.rng.range(140, 235);
      const pType = charSpec.particles[i % charSpec.particles.length];
      host.spawnParticle({
        kind: 'fragment',
        x: x + Math.cos(a) * 8,
        y: impactY + Math.sin(a) * 8,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        drag: 5.2,
        size: (rank === 'C' ? 7.2 : 8.8) * clampedF,
        endSize: 5.2,
        rot: a,
        maxLife: 0.25,
        curve: 'snap_out',
        color: primary,
        colorEnd: secondary,
        deepColor: deepHex,
        rank,
        charHeightH: H,
        isBlockShield: isBlock,
        renderLayer: 'front',
        useLighter: false,
        celParticleType: pType,
      });
    }
    return;
  }
}

/**
 * 5a. SKILL FLIGHT MOTE (`spawnSkillFlightMote`):
 */
export function spawnSkillFlightMote(
  host: SkillVfxHost,
  x: number,
  y: number,
  vx: number,
  vy: number,
  sig: SkillVfxSignature
): void {
  const settings = host.getSettings();
  if (settings.quality === 'low' && host.rng.next() < 0.45) {
    return;
  }

  const rank: CharacterRank = sig.rank ?? 'A';
  const policy = RANK_VFX_POLICY[rank];
  const useLighter = policy.enableLighterPass;

  const spd = Math.hypot(vx, vy);
  const nx = spd > 1 ? -vx / spd : -1;
  const ny = spd > 1 ? -vy / spd : 0;
  const perpX = -ny;
  const perpY = nx;
  const sideOff = host.rng.range(-10, 10);

  host.spawnParticle({
    kind: sig.flightMoteShape,
    x: x + nx * 8 + perpX * sideOff,
    y: y + ny * 8 + perpY * sideOff,
    vx: nx * host.rng.range(28, 68) - perpX * sideOff * 2.1,
    vy:
      ny * host.rng.range(28, 68) -
      perpY * sideOff * 2.1 +
      (sig.material === 'fire_crimson' || sig.material === 'sunlit_gold'
        ? -22
        : sig.material === 'frost_crystal'
          ? 22
          : 0),
    ay: sig.material === 'frost_crystal' || sig.material === 'meteor_scarlet' ? 85 : 0,
    drag: 3.6,
    size: host.rng.range(6.4, 9.4),
    endSize: 1.1,
    rot: Math.atan2(vy, vx),
    vRot: host.rng.range(-3.5, 3.5),
    maxLife: host.rng.range(0.18, 0.27),
    curve: 'pulse',
    color: sig.secondaryColor,
    colorEnd: sig.primaryColor,
    glowColor: sig.primaryColor,
    highlightColor: sig.coreColor,
    glowAlpha: 0.56,
    alphaScale: 0.84,
    stretchFactor: sig.flightMoteShape === 'spark' || sig.flightMoteShape === 'flame' ? 0.014 : 0,
    isSecondary: true,
    useLighter,
    deepColor: sig.deepColor,
  });

  if (resolveSkillTriggerKind(sig) === 'set' && settings.quality !== 'low') {
    spawnSkillSetBuffMote(host, x, y, sig, vx, vy);
  }
}

/**
 * 5b. SPEED LINES (`drawSpeedLines`):
 */
function drawSpeedLinePass(
  ctx: CanvasRenderingContext2D,
  state: SpeedLineState,
  settings: VfxSettings,
  alpha: number,
  color: string,
  glowExpand: number
): void {
  const W = CONFIG.canvas.width;
  const H = CONFIG.canvas.height;
  const cx = state.originX;
  const cy = state.originY;
  const hasDir = Math.hypot(state.dirX, state.dirY) > 0.01;
  const densityScale =
    (settings.quality === 'low' ? 0.52 : settings.quality === 'medium' ? 0.8 : 1.0) *
    Math.min(1.25, 0.7 + state.intensity * 0.42);
  const safeRadius = 142;

  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;

  if (hasDir) {
    const dx = state.dirX;
    const dy = state.dirY;
    const px = -dy;
    const py = dx;
    const progress = easeOutCubic(1 - state.timer / CONFIG.juice.speedLineDuration);
    const primaryCount = Math.max(5, Math.round(12 * densityScale));
    const secondaryCount = Math.max(4, Math.round(10 * densityScale));

    for (let i = 0; i < primaryCount; i++) {
      const h = Math.sin((i + 1 + state.seed) * 12.9898) * 43758.5453;
      const frac = h - Math.floor(h);
      const sign = frac < 0.5 ? -1 : 1;
      const bandFrac = frac < 0.5 ? frac * 2 : (frac - 0.5) * 2;
      const lateral = sign * (safeRadius * 0.68 + bandFrac * 185);
      const perspScale = 0.88 + bandFrac * 0.52;
      const forward = -160 + ((i * 67 + progress * 460) % 620);
      const len = (140 + (i % 4) * 52) * perspScale;
      const halfW = (1.75 + (i % 3) * 1.05) * perspScale * (1 + glowExpand);

      const sx = cx + px * lateral + dx * forward;
      const sy = cy + py * lateral + dy * forward;
      const ex = sx + dx * len;
      const ey = sy + dy * len;

      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + dx * (len * 0.42) + px * halfW, sy + dy * (len * 0.42) + py * halfW);
      ctx.lineTo(ex, ey);
      ctx.lineTo(sx + dx * (len * 0.42) - px * halfW, sy + dy * (len * 0.42) - py * halfW);
      ctx.closePath();
      ctx.fill();
    }

    ctx.globalAlpha = alpha * 0.72;
    for (let i = 0; i < secondaryCount; i++) {
      const h = Math.sin((i + 19 + state.seed) * 78.233) * 19341.123;
      const frac = h - Math.floor(h);
      const sign = frac < 0.5 ? -1 : 1;
      const bandFrac = frac < 0.5 ? frac * 2 : (frac - 0.5) * 2;
      const lateral = sign * (safeRadius + bandFrac * 220);
      const forward = -190 + ((i * 89 + progress * 640) % 700);
      const len = 56 + (i % 3) * 28;
      const halfW = (0.95 + (i % 2) * 0.55) * (1 + glowExpand * 0.75);

      const sx = cx + px * lateral + dx * forward;
      const sy = cy + py * lateral + dy * forward;
      const ex = sx + dx * len;
      const ey = sy + dy * len;

      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + dx * (len * 0.5) + px * halfW, sy + dy * (len * 0.5) + py * halfW);
      ctx.lineTo(ex, ey);
      ctx.lineTo(sx + dx * (len * 0.5) - px * halfW, sy + dy * (len * 0.5) - py * halfW);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = alpha;
  }

  const radialBase = hasDir ? 18 : 26;
  const radialCount = Math.max(8, Math.round(radialBase * densityScale));
  const maxReach = Math.hypot(W, H);
  for (let i = 0; i < radialCount; i++) {
    const a = (i / radialCount) * TAU + state.timer * 1.15;
    const innerR = (hasDir ? safeRadius + 38 : safeRadius) + (i % 4) * 34;
    const outerR = maxReach * 0.95;
    const spread = (0.011 + (i % 2) * 0.007) * (1 + glowExpand * 0.6);

    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR);
    ctx.lineTo(cx + Math.cos(a - spread) * outerR, cy + Math.sin(a - spread) * outerR);
    ctx.lineTo(cx + Math.cos(a + spread) * outerR, cy + Math.sin(a + spread) * outerR);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawSpeedLines(
  ctx: CanvasRenderingContext2D,
  state: SpeedLineState,
  _settings: VfxSettings,
  _backdrop: VfxRenderBackdrop = 'court'
): void {
  if (state.timer <= 0) return;
  const progressLeft = Math.max(0, Math.min(1, state.timer / CONFIG.juice.speedLineDuration));
  const baseAlpha = easeOutCubic(progressLeft) * 0.84 * state.intensity;
  drawSoftSpeedLines(
    ctx,
    CONFIG.canvas.width,
    CONFIG.canvas.height,
    state.originX,
    state.originY,
    baseAlpha,
    state.seed
  );
}

export function drawSkillSpotlightOverlay(
  _host: SkillVfxHost,
  ctx: CanvasRenderingContext2D,
  dimAlpha: number,
  _spotX: number,
  _spotY: number,
  _spotRadius: number,
  _tintColor: string,
  _impactSnapAlpha: number = 0
): void {
  if (dimAlpha <= 0.008) return;

  // Phase 2B: Full-width uniform court-background dimming veil (0.12-0.22 alpha, zero circular spot)
  {
    drawSpikeCourtDim(ctx, dimAlpha);
    return;
  }
}

export function drawCinemaBars(
  host: SkillVfxHost,
  ctx: CanvasRenderingContext2D,
  amount: number,
  accentColor?: string,
  accentAlpha: number = 0
): void {
  if (amount <= 0.01) return;
  const W = CONFIG.canvas.width;
  const H = CONFIG.canvas.height;
  const easedAmount = easeOutCubic(Math.min(1, amount));
  const barH = 30 * easedAmount;

  ctx.save();
  ctx.fillStyle = SOFT_COLOR_PALETTE.deepInk;
  ctx.fillRect(0, 0, W, barH);
  ctx.fillRect(0, H - barH, W, barH);

  // Clean cream-white anime cinema border hairline (or subtle skill accent)
  ctx.strokeStyle =
    accentColor && accentAlpha > 0.01
      ? host.hexWithAlpha(accentColor, Math.min(0.85, accentAlpha * easedAmount))
      : host.hexWithAlpha(SOFT_COLOR_PALETTE.plateBorder, 0.72 * easedAmount);
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(0, barH);
  ctx.lineTo(W, barH);
  ctx.moveTo(0, H - barH);
  ctx.lineTo(W, H - barH);
  ctx.stroke();
  ctx.restore();
}
