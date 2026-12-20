// Centralized Phase 1 VFX Area, Contrast & Layering Limits (`src/game/vfxLimits.ts`).
// All VFX spatial dimensions are expressed in units of character height `H` (not raw hardcoded px)
// so live match rendering and character/studio previews share ONE consistent scale unit.

import { REALISTIC_BASE_HEIGHT_PX } from './artStyle.ts';
import type { CharacterRank } from './vfx/vfxMaterials.ts';

/**
 * Reference character heights (px at heightScale = 1.0).
 * - Realistic match rig: `REALISTIC_BASE_HEIGHT_PX` (118 px)
 */
export const VFX_REF_HEIGHT_REALISTIC_PX = REALISTIC_BASE_HEIGHT_PX;

/**
 * Unified default character height `H` used for world-space VFX sizing when no
 * specific character `heightScale` is supplied.
 */
export const VFX_DEFAULT_CHAR_HEIGHT_H = VFX_REF_HEIGHT_REALISTIC_PX;

/**
 * Converts a character-height-relative multiplier (in `H` units) to world pixels.
 */
export function vfxUnitsToPx(unitsOfH: number, charHeightH: number = VFX_DEFAULT_CHAR_HEIGHT_H): number {
  return unitsOfH * Math.max(64, charHeightH);
}

/**
 * Computes effective character height `H` in world px from `heightScale`.
 */
export function resolveCharHeightH(
  heightScale: number = 1.0,
  mode: 'realistic' = 'realistic'
): number {
  const base = VFX_REF_HEIGHT_REALISTIC_PX;
  return base * Math.max(0.75, Math.min(1.35, heightScale));
}

// ============================================================================
// RULE 1 — SCENE DIMMING / VIGNETTE (NO DARK DISC BEHIND CHARACTER)
// ============================================================================

/** Unified touch feedback radii & callout offsets expressed strictly in character height `H`. */
export const VFX_TOUCH_ARC_RADIUS_H = 0.24;
export const VFX_PERFECT_RING_RADIUS_H = 0.42;
export const VFX_TOUCH_CALLOUT_OFFSET_H = 0.38;

/** Maximum allowed full-screen edge vignette opacity during skills (Phase 1 baseline <= 0.12). */
export const VFX_VIGNETTE_MAX_ALPHA = 0.12;

/** Inner transparent ratio of the screen-edge vignette (keeps center completely clear). */
export const VFX_VIGNETTE_INNER_RADIUS_RATIO = 0.44;

/** Phase 2B full-width court-background dim range during heavy spikes / skills (strictly <= 0.22 total). */
export const VFX_COURT_DIM_MIN_ALPHA = 0.12;
export const VFX_COURT_DIM_MAX_ALPHA = 0.22;
export const VFX_COURT_DIM_IN_SEC = 0.05;
export const VFX_COURT_DIM_OUT_SEC = 0.2;

/** Phase 2B/2C The Spike styling & performance constants (reusing Phase 1 white core & outline caps). */
export const VFX_SPIKE_WARM_WHITE = '#FFF8E0';
export const VFX_SPIKE_HALO_MIN_ALPHA = 0.25;
export const VFX_SPIKE_HALO_ALPHA = 0.25;
export const VFX_SPIKE_EDGE_OUTLINE_PX = 1.5;
export const VFX_SPIKE_EDGE_OUTLINE_ALPHA = 0.7;
export const VFX_SPIKE_DARK_OUTLINE_PX = 1.5;
export const VFX_SPIKE_DARK_OUTLINE_ALPHA = 0.7;
export const VFX_SPIKE_CORE_MIN_WIDTH_H = 0.05;
export const VFX_SPIKE_BORDER_MIN_WIDTH_H = 0.04;
export const VFX_SPIKE_MIN_LINE_PX = 2.0;
export const VFX_SPIKE_FLOOR_CRACK_MIN_PX = 3.0;
export const VFX_SPIKE_SHARD_MIN_SIZE_PX = 5.0;
export const VFX_SPIKE_MAX_LARGE_SHAPES_PER_SKILL = 4;
export const VFX_SPIKE_MAX_SHARDS_PER_SKILL = 8;
export const VFX_SPIKE_AURA_SHARD_COUNT_BY_RANK: Readonly<Record<CharacterRank, number>> = {
  C: 0,
  B: 2,
  A: 4,
  S: 6,
  'S+': 8,
  SS: 8,
};
export const VFX_SPIKE_MAX_SKILL_DURATION_SEC = 0.9;
export const VFX_SPIKE_MAX_DRAW_CALLS_MEDIUM = 40;

// ============================================================================
// RULE 2 — CORE & PLATE FILL / WHITE AREA CAPS
// ============================================================================

/** Maximum allowed fill opacity for primary-color cores & defensive plates (strictly <= 0.55). */
export const VFX_CORE_FILL_MAX_ALPHA = 0.55;

/** Standard dark contour outline width (px) for cores, plates, and court auras. */
export const VFX_OUTLINE_WIDTH_PX = 2.0;

/** Fallback cel-shaded ink outline color matching the character art style. */
export const VFX_OUTLINE_FALLBACK_COLOR = '#3A2A2A';

/**
 * Maximum white core area ratio relative to character bounding box area (`<= 15%`).
 * Character bbox area ≈ (0.42 * H) * H = 0.42 * H^2.
 * 15% of 0.42 * H^2 = 0.063 * H^2 => equivalent circle radius <= sqrt(0.063 / PI) * H ≈ 0.141 * H.
 */
export const VFX_WHITE_CORE_MAX_AREA_RATIO = 0.15;
export const VFX_WHITE_CORE_MAX_RADIUS_H = 0.14;

/** Maximum alpha for white accent glint rings/rays (never solid opaque white fill). */
export const VFX_WHITE_CORE_ACCENT_ALPHA = 0.72;

// ============================================================================
// RULE 3 — HEAD / FACE CLEARANCE ZONE (0.75H .. 1.0H FROM FEET)
// ============================================================================

/** Lower bound of character head/face clearance zone above ground/feet (in H). */
export const VFX_HEAD_ZONE_MIN_H = 0.75;

/** Upper bound of character head/face clearance zone above ground/feet (in H). */
export const VFX_HEAD_ZONE_MAX_H = 1.0;

/**
 * Maximum radius (in H) for any foreground particle fill; particles larger than this
 * are automatically routed to the BACK layer behind the character so the face stays clear.
 */
export const VFX_FRONT_FILL_MAX_RADIUS_H = 0.14;

// ============================================================================
// RULE 4 — VFX BBOX CAPS BY CHARACTER RANK & BLOCK/AEGIS SHIELDS
// ============================================================================

/** Maximum sustained VFX bounding box span (width & height) in units of `H`, by rank. */
export const VFX_BBOX_LIMIT_BY_RANK: Record<CharacterRank, number> = {
  C: 1.2,
  B: 1.2,
  A: 1.2,
  S: 1.4,
  'S+': 1.3,
  SS: 1.3,
};

/** Peak-frame bbox cap (in H) allowed ONLY for S+ / SS within `VFX_PEAK_HOLD_MAX_SEC`. */
export const VFX_PEAK_BBOX_LIMIT_HIGH_RANK_H = 1.7;

/** Maximum duration (seconds) a S+ / SS burst may occupy its 1.7H peak before shrinking to <= 1.3H. */
export const VFX_PEAK_HOLD_MAX_SEC = 0.12;

/** Time window (seconds) over which S+ / SS peak smoothly shrinks from 1.7H down to 1.3H. */
export const VFX_PEAK_SHRINK_WINDOW_SEC = 0.08;

/** Maximum horizontal width (in H) for Block / Aegis shield skills (e.g. Valkyrie Polaris). */
export const VFX_BLOCK_SHIELD_MAX_WIDTH_H = 1.0;

/** Maximum vertical height (in H) for Block / Aegis shield skills (centered on torso, never below feet). */
export const VFX_BLOCK_SHIELD_MAX_HEIGHT_H = 1.1;

/**
 * Returns the maximum allowed horizontal VFX bounding box span (in H) for a given rank and elapsed age (sec).
 */
export function getAllowedVfxBboxLimitH(
  rank: CharacterRank,
  elapsedSec: number = 0,
  isBlockShield: boolean = false
): number {
  if (isBlockShield) {
    return VFX_BLOCK_SHIELD_MAX_WIDTH_H;
  }
  const baseLimit = VFX_BBOX_LIMIT_BY_RANK[rank] ?? 1.2;
  if (rank !== 'S+' && rank !== 'SS') {
    return baseLimit;
  }
  if (elapsedSec <= VFX_PEAK_HOLD_MAX_SEC) {
    return VFX_PEAK_BBOX_LIMIT_HIGH_RANK_H;
  }
  const shrinkT = Math.min(
    1,
    Math.max(0, (elapsedSec - VFX_PEAK_HOLD_MAX_SEC) / VFX_PEAK_SHRINK_WINDOW_SEC)
  );
  return (
    VFX_PEAK_BBOX_LIMIT_HIGH_RANK_H +
    (baseLimit - VFX_PEAK_BBOX_LIMIT_HIGH_RANK_H) * shrinkT
  );
}

/**
 * Returns the maximum allowed vertical VFX bounding box height (in H) for a given rank and elapsed age.
 * Block/Aegis shields are capped at `1.1H` vertically (never protruding below feet).
 */
export function getAllowedVfxBboxHeightLimitH(
  rank: CharacterRank,
  elapsedSec: number = 0,
  isBlockShield: boolean = false
): number {
  if (isBlockShield) {
    return VFX_BLOCK_SHIELD_MAX_HEIGHT_H;
  }
  return getAllowedVfxBboxLimitH(rank, elapsedSec, false);
}

/**
 * Returns the maximum single-particle radius (in px) given rank, elapsed age, character height H,
 * and whether it belongs to a Block/Aegis shield.
 */
export function getMaxParticleRadiusPx(
  rank: CharacterRank,
  elapsedSec: number,
  charHeightH: number = VFX_DEFAULT_CHAR_HEIGHT_H,
  isBlockShield: boolean = false
): number {
  const limitH = getAllowedVfxBboxLimitH(rank, elapsedSec, isBlockShield);
  // Diameter <= limitH * H  =>  radius <= (limitH * H) * 0.5
  return limitH * charHeightH * 0.5;
}

// ============================================================================
// RULE 5 & RULE 6 — BACKDROP CONTRAST & COMPOSITE BLEND GUARD
// ============================================================================

/**
 * Render backdrop category shared across match engine, CharacterSelect preview, and VFX Studio.
 * - `'court'`: Live match court OR sunlit hardwood preview -> STRICTLY `'source-over'` (NO `'lighter'`).
 * - `'dark_preview'`: Dark navy preview backdrop -> `'lighter'` allowed ONLY for small spark particles.
 */
export type VfxRenderBackdrop = 'court' | 'dark_preview';

/** Maximum particle radius (in H) eligible for `'lighter'` spark blending on dark previews. */
export const VFX_SMALL_SPARK_MAX_RADIUS_H = 0.13;

/**
 * Single authoritative gate for `globalCompositeOperation = 'lighter'`.
 * Strictly returns `false` on `'court'` (live match and hardwood preview).
 * On `'dark_preview'`, returns `true` ONLY for small spark/streak particles.
 */
export function isLighterAllowed(
  backdrop: VfxRenderBackdrop,
  isSmallSpark: boolean
): boolean {
  return backdrop === 'dark_preview' && isSmallSpark;
}

/**
 * Resolves the safe outline color for court separation: prefers `deepColor` if valid,
 * otherwise falls back to `#3A2A2A`.
 */
export function resolveVfxOutlineColor(deepColor?: string): string {
  if (deepColor && deepColor.startsWith('#') && deepColor.length >= 4) {
    return deepColor;
  }
  return VFX_OUTLINE_FALLBACK_COLOR;
}

// ============================================================================
// RULE 7 — F3 DEBUG VFX BBOX TELEMETRY
// ============================================================================

export interface VfxBboxBounds {
  valid: boolean;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  widthPx: number;
  heightPx: number;
  particleCount: number;
  activeRank: CharacterRank;
  isBlockShieldActive: boolean;
  peakElapsedSec: number;
  /** Optional Phase 2B/2C metrics merged from live render pass. */
  brightAreaPx2?: number;
  drawCalls?: number;
  activeComponents?: string[];
  includesOverlay?: boolean;
  largeShapeCount?: number;
  shardCount?: number;
}

export interface VfxBboxDebugReport {
  valid: boolean;
  bounds: VfxBboxBounds;
  charHeightH: number;
  charWidthPx: number;
  vfxSpanH: number;
  vfxWidthH: number;
  vfxHeightH: number;
  vfxWidthPct: number;
  vfxHeightPct: number;
  areaRatioPct: number;
  spanRatioPct: number;
  limitH: number;
  limitHeightH: number;
  limitPct: number;
  limitHeightPct: number;
  exceededWidth: boolean;
  exceededHeight: boolean;
  exceeded: boolean;
  rank: CharacterRank;
  isBlockShieldActive: boolean;
  /** Phase 2B/2C F3 metrics: bright white/core area %, draw calls/frame, active Spike components & shape caps. */
  brightAreaPct: number;
  drawCalls: number;
  drawCallLimit: number;
  drawCallsExceeded: boolean;
  activeComponents: string[];
  largeShapeCount: number;
  maxLargeShapeCount: number;
  largeShapesExceeded: boolean;
  shardCount: number;
  maxShardCount: number;
}

/**
 * Evaluates live VFX bounding box (both width & height) against the character bounding box,
 * Rule 4 caps, and Phase 2B/2C draw-call / large-shape telemetry for display in the F3 debug overlay.
 */
export function evaluateVfxBboxTelemetry(
  bounds: VfxBboxBounds,
  charHeightH: number = VFX_DEFAULT_CHAR_HEIGHT_H,
  charWidthPx: number = VFX_DEFAULT_CHAR_HEIGHT_H * 0.42
): VfxBboxDebugReport {
  const safeH = Math.max(64, charHeightH);
  const safeW = Math.max(24, charWidthPx);
  const charArea = Math.max(1, safeW * safeH);
  const limitH = getAllowedVfxBboxLimitH(
    bounds.activeRank,
    bounds.peakElapsedSec,
    bounds.isBlockShieldActive
  );
  const limitHeightH = getAllowedVfxBboxHeightLimitH(
    bounds.activeRank,
    bounds.peakElapsedSec,
    bounds.isBlockShieldActive
  );
  const drawCalls = Math.max(0, Math.round(bounds.drawCalls ?? 0));
  const drawCallLimit = VFX_SPIKE_MAX_DRAW_CALLS_MEDIUM;
  const drawCallsExceeded = drawCalls > drawCallLimit;
  const brightAreaPct = Math.round(((bounds.brightAreaPx2 ?? 0) / charArea) * 100);
  const activeComponents = bounds.activeComponents ?? [];
  const largeShapeCount = Math.max(0, Math.round(bounds.largeShapeCount ?? 0));
  const maxLargeShapeCount = VFX_SPIKE_MAX_LARGE_SHAPES_PER_SKILL;
  const largeShapesExceeded = largeShapeCount > maxLargeShapeCount;
  const shardCount = Math.max(0, Math.round(bounds.shardCount ?? 0));
  const maxShardCount = VFX_SPIKE_MAX_SHARDS_PER_SKILL;

  if (!bounds.valid || bounds.particleCount === 0) {
    return {
      valid: false,
      bounds,
      charHeightH: safeH,
      charWidthPx: safeW,
      vfxSpanH: 0,
      vfxWidthH: 0,
      vfxHeightH: 0,
      vfxWidthPct: 0,
      vfxHeightPct: 0,
      areaRatioPct: 0,
      spanRatioPct: 0,
      limitH,
      limitHeightH,
      limitPct: Math.round(limitH * 100),
      limitHeightPct: Math.round(limitHeightH * 100),
      exceededWidth: false,
      exceededHeight: false,
      exceeded: drawCallsExceeded || largeShapesExceeded,
      rank: bounds.activeRank,
      isBlockShieldActive: bounds.isBlockShieldActive,
      brightAreaPct,
      drawCalls,
      drawCallLimit,
      drawCallsExceeded,
      activeComponents,
      largeShapeCount,
      maxLargeShapeCount,
      largeShapesExceeded,
      shardCount,
      maxShardCount,
    };
  }

  const vfxWidthH = bounds.widthPx / safeH;
  const vfxHeightH = bounds.heightPx / safeH;
  const vfxSpanH = Math.max(vfxWidthH, vfxHeightH);
  const vfxArea = Math.max(0, bounds.widthPx * bounds.heightPx);
  const areaRatioPct = Math.round((vfxArea / charArea) * 100);
  const vfxWidthPct = Math.round(vfxWidthH * 100);
  const vfxHeightPct = Math.round(vfxHeightH * 100);
  const spanRatioPct = Math.round(vfxSpanH * 100);
  const limitPct = Math.round(limitH * 100);
  const limitHeightPct = Math.round(limitHeightH * 100);
  const exceededWidth = vfxWidthH > limitH + 0.01;
  const exceededHeight = vfxHeightH > limitHeightH + 0.01;
  const exceeded = exceededWidth || exceededHeight || drawCallsExceeded || largeShapesExceeded;

  return {
    valid: true,
    bounds,
    charHeightH: safeH,
    charWidthPx: safeW,
    vfxSpanH,
    vfxWidthH,
    vfxHeightH,
    vfxWidthPct,
    vfxHeightPct,
    areaRatioPct,
    spanRatioPct,
    limitH,
    limitHeightH,
    limitPct,
    limitHeightPct,
    exceededWidth,
    exceededHeight,
    exceeded,
    rank: bounds.activeRank,
    isBlockShieldActive: bounds.isBlockShieldActive,
    brightAreaPct,
    drawCalls,
    drawCallLimit,
    drawCallsExceeded,
    activeComponents,
    largeShapeCount,
    maxLargeShapeCount,
    largeShapesExceeded,
    shardCount,
    maxShardCount,
  };
}
