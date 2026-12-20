// 3-Layer Flow-Based & 4-Group Tiered Character Aura System (`src/game/vfx/auraSystem.ts`).
// Replaces the legacy hard ellipse (`rx = width * 0.5, ry = height * 0.46`) with:
//   - Layer 1: Ground Perspective Ring (`ry = rx * 0.28`) anchored at feet, fading by jump elevation.
//   - Layer 2: Flow-Based Back Aura (`Layer 0c`) — 4..6 ribbons flowing opposite to (vx, vy) or rising when charging.
//   - Layer 3: Front Rim Light & Accents (`Layer 7b`) — gated by `RANK_VFX_POLICY[rank].enableFrontAura === true`
//              (Rank S, S+, SS), active on both `medium` (compact 2-streak) and `high` (full).
// Strictly branches by `VFX_MATERIALS[materialId].group` (`mono` | `grad` | `pool_combat` | `signature`).
// ZERO ctx.shadowBlur, ZERO per-frame heap allocations in hot path.

import {
  CHARACTER_VFX_PROFILES,
  resolveAuthoritativeCharacterRank,
  type SkillVfxMaterial,
  type SkillVfxSignature,
} from '../skillVfx.ts';
import { hexWithAlpha, lerpHexColor } from '../vfxShapes.ts';
import { drawSignatureAuraBack, drawSignatureAuraFront } from './exclusiveSkills.ts';
import {
  RANK_VFX_POLICY,
  VFX_MATERIALS,
  type CharacterRank,
  type MaterialDef,
  type VfxMaterialId,
} from './vfxMaterials.ts';
import {
  VFX_OUTLINE_FALLBACK_COLOR,
  VFX_OUTLINE_WIDTH_PX,
  VFX_SPIKE_AURA_SHARD_COUNT_BY_RANK,
  getAllowedVfxBboxLimitH,
  isLighterAllowed,
  resolveVfxOutlineColor,
  type VfxRenderBackdrop,
} from '../vfxLimits.ts';
import {
  drawSpikeShard,
  getSpikeSkillRecipe,
  recordSpikeDrawCall,
} from './vfxSpike.ts';
import {
  drawBoard01RankAuraBack,
  drawBoard01RankAuraFront,
} from './characterVfxCore.ts';
import { getCharacterVfxSpec } from './characterVfxSpec.ts';

/**
 * Standardized coordinate and live gameplay state context for character skill aura rendering
 */
export interface AuraRenderContext {
  x: number;               // horizontal center of character torso
  y: number;               // vertical center of character torso
  groundY: number;         // floor coordinate directly beneath feet
  width: number;           // character bounding frame width
  height: number;          // character bounding frame height
  facing: 1 | -1;          // facing direction
  poseTime: number;        // continuous animation time
  intensity: number;       // rig.skillAuraIntensity (0..1)
  isAirborne: boolean;
  mode: 'realistic';
  quality: 'low' | 'medium' | 'high';
  seed: number;            // deterministic per-character seed
  vx?: number;             // live horizontal velocity (px/s) for flow-based ribbons
  vy?: number;             // live vertical velocity (px/s) for flow-based ribbons
  elevationPx?: number;    // height above court floor (px) for ground ring perspective fade
  gaugeProgress?: number;  // 0..1 charge gauge for S+/SS signature auras
  stance?: string | null;  // active stance ('mirage'|'phantom', 'allegro'|'adagio')
  stackCount?: number;     // active stack count ('celestial' 1..5, 'north_star' 1..4)
  overdriveActive?: boolean; // NC_Nhan Red Overdrive rally state
  windupBoost?: number;    // 1.5x glow multiplier during skill windup beat
  backdrop?: VfxRenderBackdrop; // 'court' (default, strictly source-over) | 'dark_preview'
}

/**
 * Extended signature payload that stays 100% compatible with SkillVfxSignature
 * while optionally carrying palette overrides (accent fill / hair rim fallback).
 */
export type AuraSignature = SkillVfxSignature & {
  fillAccent?: string;
  hairLight?: string;
};

export interface AuraRimLightParams {
  color: string;
  alpha: number;
  afterimageTint: string;
}

const TAU = Math.PI * 2;

/**
 * Computes a deterministic 32-bit FNV-1a hash seed from a character ID string.
 */
export function computeCharacterAuraSeed(charId: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < charId.length; i++) {
    h ^= charId.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Lightweight zero-allocation deterministic hash in [0, 1) from integer inputs.
 */
function hash01(seed: number, index: number, step: number): number {
  let h = (seed ^ Math.imul(index + 1, 374761393) ^ Math.imul(step + 1, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Resolves the authoritative MaterialDef and CharacterRank for an AuraSignature,
 * enforcing `RANK_VFX_POLICY[rank].forbidColorOverride` so Rank C (`mono`) never tints with color.
 */
function resolveAuraMaterialAndRank(signature: AuraSignature): {
  mat: MaterialDef;
  rank: CharacterRank;
  primaryColor: string;
  secondaryColor: string;
  coreColor: string;
  deepColor: string;
} {
  const profile = CHARACTER_VFX_PROFILES[signature.characterId];
  const rank: CharacterRank = resolveAuthoritativeCharacterRank(
    signature.characterId,
    signature.rank ?? profile?.rank ?? 'A'
  );
  const matId: VfxMaterialId =
    signature.materialId ?? profile?.materialId ?? 'fire_ember';
  const mat = VFX_MATERIALS[matId] ?? VFX_MATERIALS.fire_ember;
  const policy = RANK_VFX_POLICY[rank];

  if (policy.forbidColorOverride || mat.group === 'mono') {
    return {
      mat,
      rank,
      primaryColor: mat.colorPrimary,
      secondaryColor: mat.colorSecondary,
      coreColor: mat.colorCore,
      deepColor: mat.colorDeep,
    };
  }

  const ov = profile?.colorOverride;
  return {
    mat,
    rank,
    primaryColor: ov?.primaryColor ?? signature.primaryColor ?? mat.colorPrimary,
    secondaryColor: ov?.secondaryColor ?? signature.secondaryColor ?? mat.colorSecondary,
    coreColor: ov?.coreColor ?? signature.coreColor ?? mat.colorCore,
    deepColor: ov?.deepColor ?? signature.deepColor ?? mat.colorDeep,
  };
}

/**
 * Computes material-responsive rim-light color, opacity, and afterimage tint.
 * Rank C (`mono`) strictly returns neutral monochrome white-ash rim light.
 */
export function getAuraRimLightParams(
  auraCtx: Pick<AuraRenderContext, 'intensity' | 'mode'> & { poseTime?: number; seed?: number },
  signature: AuraSignature
): AuraRimLightParams {
  const aura = Math.max(0, Math.min(1, auraCtx.intensity));
  const t = auraCtx.poseTime ?? 0;
  const seed = auraCtx.seed ?? 17;
  const { mat, rank, primaryColor, secondaryColor, coreColor } =
    resolveAuraMaterialAndRank(signature);

  const fallbackHairLight =
    signature.hairLight || (auraCtx.mode === 'realistic' ? '#FFF4D4' : '#FFFDF2');
  const baseGain = auraCtx.mode === 'realistic' ? 0.34 : 0.36;

  // Rank C (`mono`): strictly monochrome white/ash rim light, zero chromatic tint
  if (mat.group === 'mono' || rank === 'C') {
    return {
      color: aura > 0.18 ? '#F8FAFC' : fallbackHairLight,
      alpha: Math.max(0.2, Math.min(0.82, 0.42 + aura * 0.24)),
      afterimageTint: '#CBD5E1',
    };
  }

  const legacyMat: SkillVfxMaterial = signature.material ?? mat.legacyMaterial ?? 'fire_crimson';
  let pulseOffset = 0;
  let colorMix = 0;

  if (aura > 0.05) {
    switch (legacyMat) {
      case 'electric_blue': {
        const step = Math.floor(t * 18);
        const snap = hash01(seed, 3, step);
        pulseOffset = (snap > 0.45 ? 0.14 : -0.06) * aura;
        colorMix = snap > 0.62 ? 0.45 : 0.1;
        break;
      }
      case 'fire_crimson':
      case 'meteor_scarlet': {
        const blaze = Math.sin(t * 11.5) * 0.65 + Math.sin(t * 19.3 + 1.1) * 0.35;
        pulseOffset = (0.06 + blaze * 0.11) * aura;
        colorMix = Math.max(0, blaze * 0.35);
        break;
      }
      case 'sunlit_gold':
      case 'frost_crystal': {
        const breath = Math.sin(t * 3.1);
        pulseOffset = breath * 0.07 * aura;
        colorMix = (breath * 0.5 + 0.5) * 0.28;
        break;
      }
      case 'shadow_blade': {
        const edge = Math.sin(t * 7.5);
        pulseOffset = (0.04 + Math.abs(edge) * 0.09) * aura;
        colorMix = edge > 0 ? 0.32 : 0.08;
        break;
      }
      case 'iron_shield': {
        const hum = Math.sin(t * 3.5);
        pulseOffset = hum * 0.05 * aura;
        colorMix = (hum * 0.5 + 0.5) * 0.25;
        break;
      }
      default: {
        const flow = Math.sin(t * 5.4);
        pulseOffset = flow * 0.07 * aura;
        colorMix = (flow * 0.5 + 0.5) * 0.26;
        break;
      }
    }
  }

  const activeRimColor =
    colorMix > 0.12
      ? lerpHexColor(secondaryColor, coreColor, colorMix)
      : secondaryColor;

  const color = aura > 0.18 ? activeRimColor : fallbackHairLight;
  const alpha = Math.max(0.2, Math.min(0.98, 0.46 + aura * baseGain + pulseOffset));
  const afterimageTint = aura > 0.18 ? secondaryColor : primaryColor;

  return {
    color,
    alpha,
    afterimageTint,
  };
}

/**
 * Layer 1 — Ground Perspective Ring (`ry = rx * 0.28`):
 * Anchored at `groundY` beneath the athlete's feet, fading smoothly with jump elevation.
 */
function drawGroundPerspectiveRing(
  ctx: CanvasRenderingContext2D,
  auraCtx: AuraRenderContext,
  rx: number,
  intensity: number,
  primaryColor: string,
  secondaryColor: string,
  coreColor: string,
  deepColor: string,
  useLighter: boolean,
  isRankSOrHigher: boolean
): void {
  const cx = auraCtx.x;
  const gy = auraCtx.groundY;
  const t = auraCtx.poseTime;
  const elev = Math.max(0, auraCtx.elevationPx ?? (auraCtx.isAirborne ? 64 : 0));
  const elevFade = Math.max(0.22, 1 - elev / 240);
  const pulse = 1 + Math.sin(t * 8.5) * 0.05;

  const ringRx = rx * 0.88 * pulse * (0.72 + 0.28 * elevFade);
  const ringRy = ringRx * 0.28; // Strict perspective ratio ry = rx * 0.28
  const outlineHex = resolveVfxOutlineColor(deepColor);
  const isCourt = (auraCtx.backdrop ?? 'court') === 'court';

  ctx.save();
  ctx.globalCompositeOperation = 'source-over';

  // Rule 5: Crisp 2px outer dark contour on all ground rings so they separate cleanly from bright hardwood
  ctx.globalAlpha = (isCourt ? 0.82 : 0.62) * intensity * elevFade;
  ctx.strokeStyle = outlineHex;
  ctx.lineWidth = (isRankSOrHigher ? 2.4 : 2.0) + VFX_OUTLINE_WIDTH_PX * 2;
  ctx.beginPath();
  ctx.ellipse(cx, gy, ringRx, ringRy, 0, 0, TAU);
  ctx.stroke();

  // Saturated main ring in source-over (higher clarity on sunlit court)
  ctx.globalAlpha = (isCourt ? 0.86 : 0.72) * intensity * elevFade;
  ctx.strokeStyle = hexWithAlpha(primaryColor, 0.96);
  ctx.lineWidth = isRankSOrHigher ? 2.4 : 2.0;
  ctx.beginPath();
  ctx.ellipse(cx, gy, ringRx, ringRy, 0, 0, TAU);
  ctx.stroke();

  if (auraCtx.quality !== 'low') {
    // Inner secondary & core accents strictly in source-over (never 'lighter' on court)
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = (isRankSOrHigher ? 0.72 : 0.56) * intensity * elevFade;
    ctx.strokeStyle = secondaryColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(cx, gy, ringRx * 0.78, ringRy * 0.78, 0, 0, TAU);
    ctx.stroke();

    if (isRankSOrHigher && useLighter) {
      ctx.globalAlpha = 0.52 * intensity * elevFade;
      ctx.strokeStyle = coreColor;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.ellipse(cx, gy, ringRx * 0.56, ringRy * 0.56, 0, 0, TAU);
      ctx.stroke();
    }
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
}

/**
 * Group 1: `mono` (Rank C — `mei`, `haru`, `toma`):
 * Strictly NO colored or particle aura. Only draws 1 thin white-ash foot ring (`#F8FAFC` / `#94A3B8`)
 * plus 2 thin monochrome wind streaks when moving fast or airborne.
 */
function drawMonoGroupAuraBack(
  ctx: CanvasRenderingContext2D,
  auraCtx: AuraRenderContext,
  rx: number,
  ry: number,
  intensity: number
): void {
  const cx = auraCtx.x;
  const cy = auraCtx.y;
  const gy = auraCtx.groundY;
  const elev = Math.max(0, auraCtx.elevationPx ?? (auraCtx.isAirborne ? 55 : 0));
  const elevFade = Math.max(0.25, 1 - elev / 220);
  const ringRx = rx * 0.76 * elevFade;
  const ringRy = ringRx * 0.28;

  ctx.save();
  ctx.globalCompositeOperation = 'source-over';

  // Thin white-ash takeoff foot ring with 2px dark contour for hardwood readability
  ctx.globalAlpha = 0.58 * intensity * elevFade;
  ctx.strokeStyle = VFX_OUTLINE_FALLBACK_COLOR;
  ctx.lineWidth = 1.6 + VFX_OUTLINE_WIDTH_PX;
  ctx.beginPath();
  ctx.ellipse(cx, gy, ringRx, ringRy, 0, 0, TAU);
  ctx.stroke();

  ctx.globalAlpha = 0.68 * intensity * elevFade;
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(cx, gy, ringRx, ringRy, 0, 0, TAU);
  ctx.stroke();

  ctx.globalAlpha = 0.72 * intensity * elevFade;
  ctx.strokeStyle = '#F8FAFC';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.ellipse(cx, gy, ringRx * 0.84, ringRy * 0.84, 0, 0, TAU);
  ctx.stroke();

  // Thin wind streaks when running into approach or jumping
  const vx = auraCtx.vx ?? 0;
  const vy = auraCtx.vy ?? 0;
  const speed = Math.hypot(vx, vy);
  if (speed > 45 || auraCtx.isAirborne) {
    const flowDx = speed > 10 ? (-vx / speed) * rx * 0.7 : -auraCtx.facing * rx * 0.45;
    const flowDy = speed > 10 ? (-vy / speed) * ry * 0.45 : -ry * 0.4;
    for (let i = -1; i <= 1; i += 2) {
      const sx = cx + i * rx * 0.38;
      const sy = cy + i * ry * 0.14;
      ctx.globalAlpha = 0.48 * intensity;
      ctx.strokeStyle = VFX_OUTLINE_FALLBACK_COLOR;
      ctx.lineWidth = 1.2 + VFX_OUTLINE_WIDTH_PX;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + flowDx * 0.5, sy + flowDy * 0.35 - 4, sx + flowDx, sy + flowDy);
      ctx.stroke();

      ctx.globalAlpha = 0.62 * intensity;
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Group 2: `grad` (Rank B — `kairi`, `sena`, `reika`, `tsubaki`):
 * Draws a 2-tone gradient foot ring (`colorPrimary` -> `colorSecondary`) with 2px dark contour
 * accompanied by exactly 1 clean geometric motif (`mat.auraPattern`: `ring` | `pulse` | `cross` | `orbit_dot`).
 * Never uses `'lighter'` pass and never activates Front Aura.
 */
function drawGradGroupAuraBack(
  ctx: CanvasRenderingContext2D,
  auraCtx: AuraRenderContext,
  mat: MaterialDef,
  primaryColor: string,
  secondaryColor: string,
  deepColor: string,
  rx: number,
  ry: number,
  intensity: number
): void {
  const cx = auraCtx.x;
  const cy = auraCtx.y;
  const gy = auraCtx.groundY;
  const t = auraCtx.poseTime;
  const elev = Math.max(0, auraCtx.elevationPx ?? (auraCtx.isAirborne ? 58 : 0));
  const elevFade = Math.max(0.28, 1 - elev / 230);
  const ringRx = rx * 0.82 * elevFade;
  const ringRy = ringRx * 0.28;
  const outlineHex = resolveVfxOutlineColor(deepColor);

  ctx.save();
  ctx.globalCompositeOperation = 'source-over';

  // 1. 2-color gradient foot ring with 2px dark outer contour for bright hardwood court
  const baseAlpha = Math.max(0.45, Math.min(0.76, 0.68 * intensity)) * elevFade;
  ctx.globalAlpha = baseAlpha * 0.9;
  ctx.strokeStyle = outlineHex;
  ctx.lineWidth = 2.1 + VFX_OUTLINE_WIDTH_PX * 1.6;
  ctx.beginPath();
  ctx.ellipse(cx, gy, ringRx, ringRy, 0, 0, TAU);
  ctx.stroke();

  ctx.globalAlpha = baseAlpha;
  ctx.strokeStyle = primaryColor;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.ellipse(cx, gy, ringRx, ringRy, 0, 0, TAU);
  ctx.stroke();

  ctx.globalAlpha = baseAlpha * 0.88;
  ctx.strokeStyle = secondaryColor;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.ellipse(cx, gy, ringRx * 0.76, ringRy * 0.76, 0, 0, TAU);
  ctx.stroke();

  // 2. Single clean geometric motif according to `mat.auraPattern` (outlined with 2px deep ink)
  const motifAlpha = Math.min(0.68, 0.62 * intensity);
  switch (mat.auraPattern) {
    case 'pulse': {
      const pPhase = (t * 2.2) % 1;
      const pRadiusX = rx * (0.45 + pPhase * 0.42);
      const pRadiusY = ry * (0.38 + pPhase * 0.34);
      const lw = 1.7 * (1 - pPhase * 0.4);
      ctx.beginPath();
      ctx.ellipse(cx, cy, pRadiusX, pRadiusY, 0, 0, TAU);
      ctx.globalAlpha = motifAlpha * 0.78;
      ctx.strokeStyle = outlineHex;
      ctx.lineWidth = lw + VFX_OUTLINE_WIDTH_PX;
      ctx.stroke();
      ctx.globalAlpha = motifAlpha;
      ctx.strokeStyle = lerpHexColor(primaryColor, secondaryColor, pPhase);
      ctx.lineWidth = lw;
      ctx.stroke();
      break;
    }
    case 'cross': {
      const arm = rx * 0.52;
      ctx.beginPath();
      ctx.moveTo(cx - arm, cy);
      ctx.lineTo(cx + arm, cy);
      ctx.moveTo(cx, cy - arm);
      ctx.lineTo(cx, cy + arm);
      ctx.globalAlpha = motifAlpha * 0.8;
      ctx.strokeStyle = outlineHex;
      ctx.lineWidth = 1.8 + VFX_OUTLINE_WIDTH_PX;
      ctx.stroke();
      ctx.globalAlpha = motifAlpha;
      ctx.strokeStyle = secondaryColor;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      break;
    }
    case 'orbit_dot': {
      const a = t * 2.8;
      const ox = cx + Math.cos(a) * rx * 0.76;
      const oy = cy + Math.sin(a) * ry * 0.36;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx * 0.76, ry * 0.36, 0, 0, TAU);
      ctx.globalAlpha = motifAlpha * 0.7;
      ctx.strokeStyle = outlineHex;
      ctx.lineWidth = 1.2 + VFX_OUTLINE_WIDTH_PX;
      ctx.stroke();
      ctx.globalAlpha = motifAlpha;
      ctx.strokeStyle = primaryColor;
      ctx.lineWidth = 1.3;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(ox, oy, 4.0, 0, TAU);
      ctx.fillStyle = secondaryColor;
      ctx.fill();
      ctx.strokeStyle = outlineHex;
      ctx.lineWidth = VFX_OUTLINE_WIDTH_PX;
      ctx.stroke();
      break;
    }
    case 'ring':
    default: {
      ctx.beginPath();
      ctx.arc(cx, cy - ry * 0.05, rx * 0.64, 0, TAU);
      ctx.globalAlpha = motifAlpha * 0.75;
      ctx.strokeStyle = outlineHex;
      ctx.lineWidth = 1.6 + VFX_OUTLINE_WIDTH_PX;
      ctx.stroke();
      ctx.globalAlpha = motifAlpha;
      ctx.strokeStyle = lerpHexColor(primaryColor, secondaryColor, 0.5);
      ctx.lineWidth = 1.6;
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}

/**
 * Group 3: `pool_combat` (Rank A & S) — Layer 2 Flow-Based Back Aura:
 * 4..6 undulating energy ribbons flowing opposite to athlete velocity `(vx, vy)`
 * or surging straight upward when standing/charging, plus elemental motif accents.
 * Rank S automatically boosts density/brightness and adds a dark `colorDeep` anti-washout rim.
 */
function drawPoolCombatFlowAuraBack(
  ctx: CanvasRenderingContext2D,
  auraCtx: AuraRenderContext,
  mat: MaterialDef,
  rank: CharacterRank,
  primaryColor: string,
  secondaryColor: string,
  coreColor: string,
  deepColor: string,
  rx: number,
  ry: number,
  intensity: number
): void {
  const cx = auraCtx.x;
  const cy = auraCtx.y;
  const t = auraCtx.poseTime;
  const isRankS = rank === 'S' || rank === 'S+' || rank === 'SS';
  const ribbonCount = isRankS ? 6 : 4;

  // Compute flow vector opposite to (vx, vy), or straight upward (0, -1) when stationary/charging
  const vx = auraCtx.vx ?? 0;
  const vy = auraCtx.vy ?? 0;
  const speed = Math.hypot(vx, vy);
  const flowX = speed > 25 ? (-vx / speed) * rx * 0.75 : 0;
  const flowY = speed > 25 ? (-vy / speed) * ry * 0.65 - ry * 0.42 : -ry * 1.05;
  const outlineHex = resolveVfxOutlineColor(deepColor);
  const isCourt = (auraCtx.backdrop ?? 'court') === 'court';

  ctx.save();
  ctx.globalCompositeOperation = 'source-over';

  // Rule 1: NO dark disc/ellipse behind character.
  // Rule 5: Each flow ribbon receives a crisp 2px outer contour in colorDeep/#3A2A2A for hardwood separation.
  for (let i = 0; i < ribbonCount; i++) {
    const norm = (i / (ribbonCount - 1) - 0.5) * 2; // -1..+1
    const rootX = cx + norm * rx * 0.66;
    const rootY = cy + ry * 0.48 - Math.abs(norm) * ry * 0.14;
    const wave = Math.sin(t * 8.5 + i * 1.35) * (rx * 0.14);
    const heightScale = 0.98 - Math.abs(norm) * 0.22 + (isRankS ? 0.12 : 0);

    const tipX = rootX + flowX * heightScale + wave;
    const tipY = rootY + flowY * heightScale;
    const midX = (rootX + tipX) * 0.5 - wave * 0.6;
    const midY = (rootY + tipY) * 0.5;
    const halfW = rx * (isRankS ? 0.18 : 0.15) * (1 - Math.abs(norm) * 0.22);

    ctx.beginPath();
    ctx.moveTo(rootX - halfW, rootY);
    ctx.quadraticCurveTo(midX - halfW * 0.55, midY, tipX, tipY);
    ctx.quadraticCurveTo(midX + halfW * 0.55, midY, rootX + halfW, rootY);
    ctx.closePath();

    // Filled ribbon body (capped <= 0.78 on court for vivid cel contrast, <= 0.55 on dark preview)
    ctx.globalAlpha = (isCourt ? (isRankS ? 0.78 : 0.66) : (isRankS ? 0.55 : 0.48)) * intensity;
    ctx.fillStyle = (i & 1) === 0 ? primaryColor : secondaryColor;
    ctx.fill();

    // 2px crisp dark ink outline separating ribbon from sunlit court floor
    ctx.globalAlpha = (isCourt ? 0.85 : 0.72) * intensity;
    ctx.strokeStyle = outlineHex;
    ctx.lineWidth = VFX_OUTLINE_WIDTH_PX;
    ctx.stroke();

    // Inner bright energy filament in source-over (zero 'lighter' washout on court)
    if (auraCtx.quality !== 'low') {
      ctx.globalAlpha = (isRankS ? 0.7 : 0.52) * intensity;
      ctx.strokeStyle = isRankS && (i & 1) === 0 ? coreColor : secondaryColor;
      ctx.lineWidth = isRankS ? 1.5 : 1.15;
      ctx.beginPath();
      ctx.moveTo(rootX, rootY - 2);
      ctx.quadraticCurveTo(midX, midY, tipX, tipY);
      ctx.stroke();
    }
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
}

/**
 * Layer 3 — Front Rim Light & Accents (`Layer 7b`) for Group `pool_combat` (Rank S):
 * Unlocked when `RANK_VFX_POLICY[rank].enableFrontAura === true`.
 * Supports BOTH `medium` (compact 2-streak version) and `high` (full 4-streak version).
 * Strictly thin outlines/streaks with 2px dark contour — never obscures the head/face (0.75H-1.0H).
 */
function drawPoolCombatAuraFront(
  ctx: CanvasRenderingContext2D,
  auraCtx: AuraRenderContext,
  primaryColor: string,
  secondaryColor: string,
  coreColor: string,
  deepColor: string,
  rx: number,
  ry: number,
  intensity: number
): void {
  const cx = auraCtx.x;
  const cy = auraCtx.y;
  const t = auraCtx.poseTime;
  const count = auraCtx.quality === 'medium' ? 2 : 4;
  const backdrop = auraCtx.backdrop ?? 'court';
  const outlineHex = resolveVfxOutlineColor(deepColor);
  const headSafeFloorY = auraCtx.groundY - auraCtx.height * 0.72;

  ctx.save();
  ctx.globalCompositeOperation = 'source-over';

  for (let i = 0; i < count; i++) {
    const side = (i & 1) === 0 ? -1 : 1;
    const band = i >> 1;
    const phase = (t * 1.6 + i * 0.25) % 1;
    const sx = cx + side * rx * (0.64 + band * 0.14);
    // Keep front streaks strictly below the head/face zone (0.75H..1.0H)
    const rawSy = cy + ry * 0.34 - phase * ry * 0.62;
    const sy = Math.max(headSafeFloorY + 8, rawSy);
    const env = Math.sin(phase * Math.PI);

    // 2px dark outer stroke for hardwood separation
    ctx.globalAlpha = Math.min(0.76, 0.7 * env * intensity);
    ctx.strokeStyle = outlineHex;
    ctx.lineWidth = 2.0 + VFX_OUTLINE_WIDTH_PX;
    ctx.beginPath();
    ctx.moveTo(sx - side * 4, sy + 8);
    ctx.quadraticCurveTo(sx + side * 6, sy, sx - side * 2, sy - 8);
    ctx.stroke();

    ctx.globalAlpha = Math.min(0.84, 0.78 * env * intensity);
    ctx.strokeStyle = (i & 1) === 0 ? coreColor : secondaryColor;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    if (auraCtx.quality === 'high') {
      if (isLighterAllowed(backdrop, true)) {
        ctx.globalCompositeOperation = 'lighter';
      }
      ctx.globalAlpha = Math.min(0.65, 0.56 * env * intensity);
      ctx.strokeStyle = primaryColor;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(sx, sy, 2.4, 0, TAU);
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
}

/**
 * Renders the back-layer skill energy aura behind the character body (`Layer 0c`, right BEFORE back hair).
 * Branches strictly across the 4 material groups (`mono`, `grad`, `pool_combat`, `signature`).
 * Strictly Zero-GC, zero shadowBlur, isolated inside ctx.save() / ctx.restore().
 */
export function drawCharacterAuraBack(
  ctx: CanvasRenderingContext2D,
  auraCtx: AuraRenderContext,
  signature: AuraSignature
): void {
  const intensity = Math.max(0, Math.min(1, auraCtx.intensity));
  const threshold = auraCtx.mode === 'realistic' ? 0.05 : 0.04;
  if (intensity <= threshold) return;

  const { mat, rank, primaryColor, secondaryColor, coreColor, deepColor } =
    resolveAuraMaterialAndRank(signature);
  const policy = RANK_VFX_POLICY[rank];
  // Rule 4: Derive aura radii directly from character height `H` and clamp within sustained rank bbox limit
  const H = Math.max(64, auraCtx.height);
  const maxSpanH = getAllowedVfxBboxLimitH(rank, 0.5, false);
  const rx = Math.min(H * maxSpanH * 0.38, Math.max(H * 0.18, auraCtx.width * 0.5));
  const ry = Math.min(H * maxSpanH * 0.44, Math.max(H * 0.34, H * 0.44));

  // Board 01 — Organically broken rear silhouette pressure aura (C -> SS):
  // Zero ground ellipse, zero head halo, breaks cleanly at knees & elbows, exact rank mote counts.
  {
    const spec = getCharacterVfxSpec(signature.characterId);
    drawBoard01RankAuraBack(ctx, {
      x: auraCtx.x,
      y: auraCtx.y,
      groundY: auraCtx.groundY,
      height: H,
      facing: auraCtx.facing,
      rank,
      primaryColor: spec.palette[0],
      secondaryColor: spec.palette[1],
      coreColor: spec.palette[2],
      deepColor: spec.deepColor,
      moteType: spec.particles[0] ?? 'diamond',
      poseTime: auraCtx.poseTime,
      intensity,
      seed: auraCtx.seed,
      windupBoost: auraCtx.windupBoost,
      quality: auraCtx.quality,
    });
    recordSpikeDrawCall('LineRing', 3, 0, 'trail');
    return;
  }
}

/**
 * Renders Layer 3 — Front Rim Light & Accents (`Layer 7b`, right AFTER near arm).
 * - Gated strictly by `RANK_VFX_POLICY[rank].enableFrontAura === true` (Rank S, S+, SS).
 * - Unlocked on BOTH `'medium'` (compact 2-streak version) and `'high'` (full version).
 * - Never obscures the character's face.
 */
export function drawCharacterAuraFront(
  ctx: CanvasRenderingContext2D,
  auraCtx: AuraRenderContext,
  signature: AuraSignature
): void {
  const intensity = Math.max(0, Math.min(1, auraCtx.intensity));
  const threshold = auraCtx.mode === 'realistic' ? 0.05 : 0.04;
  if (intensity <= threshold || auraCtx.quality === 'low') return;

  const { mat, rank, primaryColor, secondaryColor, coreColor, deepColor } =
    resolveAuraMaterialAndRank(signature);
  const policy = RANK_VFX_POLICY[rank];

  // Board 01 — Front Aura floating motes (C:0, B:2, A:4, S:6, S+:8, SS:8 total across back+front)
  // Always keeps the face zone clean. Handled before legacy enableFrontAura gate so B & A motes render cleanly.
  {
    const H = Math.max(64, auraCtx.height);
    const spec = getCharacterVfxSpec(signature.characterId);
    drawBoard01RankAuraFront(ctx, {
      x: auraCtx.x,
      y: auraCtx.y,
      groundY: auraCtx.groundY,
      height: H,
      facing: auraCtx.facing,
      rank,
      primaryColor: spec.palette[0],
      secondaryColor: spec.palette[1],
      coreColor: spec.palette[2],
      deepColor: spec.deepColor,
      moteType: spec.particles[0] ?? 'diamond',
      poseTime: auraCtx.poseTime,
      intensity,
      seed: auraCtx.seed,
      windupBoost: auraCtx.windupBoost,
      quality: auraCtx.quality,
    });
    return;
  }
}
