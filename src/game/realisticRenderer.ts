import { acVibCurve } from './animCurves';
import {
  computeContactShadowParams,
  type LinelessCharacterProfile,
} from './linelessProfiles';
import {
  drawLinelessProfileCraniumAndFace,
  resolveHairPalette,
  resolveUniformColors,
} from './lineless/helpers';
import {
  drawLinelessSvgBackHair,
  drawLinelessSvgBackTurn,
  drawLinelessSvgFrontHair,
  isLinelessSvgHairReady,
} from './lineless/svgHairCache';
import { resolveLinelessSpec } from './lineless/registry';
import { drawTheSpikePuppet } from './theSpikePuppet/puppetRenderer';
import { clearPuppetSpriteCache, preloadAllPuppetMasterAssets } from './theSpikePuppet/puppetCache';
import type {
  LinelessCharacterRenderSpec,
  LinelessHairColors,
  LinelessSkinTones,
  LinelessUniformColors,
} from './lineless/types';
import { displayFrame } from './visualMotion';
import { getSprite, drawSpriteHead, drawBackLocks, drawUniformPanel } from './characterSprites';
import { spritePalette } from './spritePalette';
import { resolveCharacterAppearance } from '../data/characters';
import {
  createSampledKeyframePose,
  resolveActionIdForPose,
  sampleActionByFrameCursor,
  sampleActionByTimeSec,
  type AnimationActionId,
  type SampledKeyframePose,
} from './animationKeyframes';
import {
  REALISTIC_BASE_HEIGHT_CM,
  REALISTIC_BASE_HEIGHT_PX,
} from './artStyle';
import { CONFIG } from './config';
import { resolveSkillVfxSignature } from './skillVfx';
import type {
  AccessoryType,
  BangsStyle,
  BonePose,
  CharacterAppearance,
  CharacterData,
  CharacterRig,
  CharacterVisualStyleId,
  EyeShape,
  EyebrowStyle,
  HairLength,
  LashStyle,
  PoseName,
} from './types';
import {
  computeCharacterAuraSeed,
  getAuraRimLightParams,
  type AuraRenderContext,
  type AuraSignature,
} from './vfx/auraSystem';

// ============================================================================
// Realistic Anime Art Quality & Animation Tuning Configuration
// ============================================================================

export type ArtQualityPreset = 'high' | 'low';

interface ActiveLinelessRenderContext {
  spec: LinelessCharacterRenderSpec;
  profile: LinelessCharacterProfile;
  hairColors: LinelessHairColors;
  skinTones: LinelessSkinTones;
  uniformColors: LinelessUniformColors;
  jerseyNumber: number;
  isGhost: boolean;
  isReflection: boolean;
}

let activeCharacterVisualStyle: CharacterVisualStyleId = 'the_spike_puppet';
let activeCourtRimColor = '#FFF0C8';
let renderingLinelessGame = false;
let renderingLinelessGhost = false;
let renderingLinelessReflection = false;
let activeLinelessContext: ActiveLinelessRenderContext | null = null;

export function setActiveCharacterVisualStyle(style: CharacterVisualStyleId): void {
  activeCharacterVisualStyle =
    style === 'classic_anime' || style === 'lineless_spike' ? style : 'the_spike_puppet';
  if (activeCharacterVisualStyle === 'the_spike_puppet') {
    preloadAllPuppetMasterAssets();
  }
}

export function getActiveCharacterVisualStyle(): CharacterVisualStyleId {
  return activeCharacterVisualStyle;
}

export function setActiveCourtRimColor(color: string): void {
  if (color) activeCourtRimColor = color;
}

export function getActiveCourtRimColor(): string {
  return activeCourtRimColor;
}

const ART_QUALITY_STORAGE_KEY = 'spikegirls_art_quality';

/**
 * Top-level realistic art & motion juice quality constants.
 * Toggled in Settings ("Chất lượng đồ họa: Cao / Thấp").
 */
export const ART_QUALITY = {
  hairLayers: 3,
  rimLight: true,
  coloredOutline: true,
  smearEnabled: true,
  floorReflection: true,
  hitStopFrames: 3,
  afterimageMax: 2,
  afterimageAlpha: 0.18,
  smearAlpha: 0.2,
  reflectionAlpha: 0.08,
};

let currentArtQualityPreset: ArtQualityPreset = loadInitialArtQualityPreset();
const artQualityListeners = new Set<(preset: ArtQualityPreset) => void>();

function applyArtQualityPresetToConstants(preset: ArtQualityPreset): void {
  if (preset === 'low') {
    ART_QUALITY.hairLayers = 2;
    ART_QUALITY.rimLight = false;
    ART_QUALITY.coloredOutline = true;
    ART_QUALITY.smearEnabled = false;
    ART_QUALITY.floorReflection = false;
    ART_QUALITY.hitStopFrames = 2;
    ART_QUALITY.afterimageMax = 0;
    ART_QUALITY.afterimageAlpha = 0.18;
    ART_QUALITY.smearAlpha = 0.2;
    ART_QUALITY.reflectionAlpha = 0.08;
  } else {
    ART_QUALITY.hairLayers = 3;
    ART_QUALITY.rimLight = true;
    ART_QUALITY.coloredOutline = true;
    ART_QUALITY.smearEnabled = true;
    ART_QUALITY.floorReflection = true;
    ART_QUALITY.hitStopFrames = 3;
    ART_QUALITY.afterimageMax = 2;
    ART_QUALITY.afterimageAlpha = 0.18;
    ART_QUALITY.smearAlpha = 0.2;
    ART_QUALITY.reflectionAlpha = 0.08;
  }
}

function loadInitialArtQualityPreset(): ArtQualityPreset {
  let preset: ArtQualityPreset = 'high';
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(ART_QUALITY_STORAGE_KEY);
      if (saved === 'low' || saved === 'high') {
        preset = saved;
      }
    }
  } catch {
    // Ignore storage access errors in private/iframe mode
  }
  applyArtQualityPresetToConstants(preset);
  return preset;
}

export function getArtQualityPreset(): ArtQualityPreset {
  return currentArtQualityPreset;
}

export function setArtQualityPreset(preset: ArtQualityPreset): void {
  const normalized: ArtQualityPreset = preset === 'low' ? 'low' : 'high';
  currentArtQualityPreset = normalized;
  applyArtQualityPresetToConstants(normalized);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(ART_QUALITY_STORAGE_KEY, normalized);
    }
  } catch {
    // Ignore storage access errors
  }
  clearRealisticRendererCaches();
  for (const listener of artQualityListeners) {
    listener(normalized);
  }
}

export function subscribeArtQuality(listener: (preset: ArtQualityPreset) => void): () => void {
  artQualityListeners.add(listener);
  return () => {
    artQualityListeners.delete(listener);
  };
}

export const ANIM_TUNING = {
  // Proportions & refined outline weights (7.25-head tall athletic volleyball frame)
  headRatio: 7.25,
  outlineWidth: .86,
  limbOutlineWidth: .72, // Slender limb outlines (~1.0-1.2px)
  innerOutlineWidth: .51, // Inner creases & seams
  extremityOutlineWidth: .58, // Hands, feet, hair tips
  shadowOutlineWidth: 1.65,

  // Global pose & easing dynamics
  poseAmplitude: 1.0,
  easeInAnticipationSpeed: 22.0,
  easeOutExecutionSpeed: 38.0,
  easeOutBackOvershoot: 1.18,
  recoverySpeed: 11.0,
  hitStopFrames: ART_QUALITY.hitStopFrames,

  // Overlap / follow-through lag (2-4 frames @ 60fps)
  hairLagFrames: 3.0,
  hairSwayAmplitude: 1.38,
  skirtSwayAmplitude: 1.3,
  forearmLagFactor: 0.34,
  forearmSpringStiffness: 28.0,
  forearmSpringDamping: 6.8,

  // Velocity-proportional natural run cycle (max ~2.2 Hz sprinting, ~1.0 Hz jogging)
  runCycleMaxHz: 2.2,
  runCycleMinHz: 1.0,
  runRefMaxSpeedPx: 390,
  runStrideScale: 0.7, // ~30% shorter, tighter athletic stride
  runLeanDeg: 10.5, // 8-12 deg natural forward lean (never >15 deg)
  runBouncePx: 2.4, // Subtle 2-3px step bounce
  runArmSwing: 0.62,
  runElbowBendDeg: 88, // Natural ~88 deg bent elbows while running

  // Athletic idle ready stance
  idleWeightShiftPx: 1.6,
  idleBreathSpeed: 2.6,
  idleBounceIntervalSec: 2.8,
  idleBounceAmpPx: 2.0,

  // Counter-rotation & squash-and-stretch
  torsoTwistAmplitude: 0.9,
  squashStretchIntensity: 0.85,
  landingSquashDurationSec: 0.13,
  takeoffStretchDurationSec: 0.11,
} as const;

export const REALISTIC_METRICS = {
  headRatio: ANIM_TUNING.headRatio,
  totalHeightPx: REALISTIC_BASE_HEIGHT_PX,
  headHeightPx: REALISTIC_BASE_HEIGHT_PX / ANIM_TUNING.headRatio, // ~17.93px (7.25-head athletic ratio)
  headRx: 7.8,
  headRy: 9.0,
  neckLen: 4.0,
  torsoLen: 36.0,
  hipYRest: -69.5,
  thighLen: 32.5,
  shinLen: 32.0,
  footSoleOffset: 4.8,
  upperArmLen: 21.8,
  foreArmLen: 20.8,
  outlineWidth: ANIM_TUNING.outlineWidth,
  limbOutlineWidth: ANIM_TUNING.limbOutlineWidth,
  innerOutlineWidth: ANIM_TUNING.innerOutlineWidth,
  extremityOutlineWidth: ANIM_TUNING.extremityOutlineWidth,
  shadowOutlineWidth: ANIM_TUNING.shadowOutlineWidth,
} as const;

export type RealisticDetailLevel = 'game' | 'portrait';

export interface RealisticDrawOptions {
  x: number;
  y: number;
  facing: 1 | -1;
  alpha?: number;
  afterimageTint?: string | null;
  drawGroundShadow?: boolean;
  detailLevel?: RealisticDetailLevel;
  skipFloorReflection?: boolean;
  vx?: number;
  vy?: number;
  grounded?: boolean;
  relaxed?: boolean;
  elevationPx?: number;
  gaugeProgress?: number;
  stance?: 'mirage' | 'phantom' | 'allegro' | 'adagio' | null;
  stackCount?: number;
  overdriveActive?: boolean;
  vfxQuality?: 'low' | 'medium' | 'high';
  vfxBackdrop?: 'court' | 'dark_preview';
  windupBoost?: number;
  courtRimColor?: string;
}

// ============================================================================
// Anatomical Joint Clamps & 2-Bone Leg IK (Strictly One-Way Knee & Elbow)
// ============================================================================

const DEG2RAD = Math.PI / 180;
const MAX_KNEE_BEND_RAD = 140 * DEG2RAD; // 0..140 deg strictly backward relative to thigh
const MIN_HIP_FLEX_RAD = -25 * DEG2RAD; // max ~25 deg thigh extension behind torso
const MIN_HIP_FLEX_DIVE_RAD = -85 * DEG2RAD; // horizontal trailing legs during dive F1-F5
const MAX_HIP_FLEX_RAD = 55 * DEG2RAD; // max ~55 deg thigh flexion forward
const MAX_ELBOW_BEND_RAD = 145 * DEG2RAD; // 0..145 deg strictly forward relative to upper arm

/**
 * Clamps anatomical knee flexion angle to [0, 140 deg] (never negative / never hyperextended forward).
 * In facing-right (+X) local space, positive kneeBend bends the shin strictly BACKWARD (-X) from the thigh.
 */
export function clampKnee(angleRad: number): number {
  if (!Number.isFinite(angleRad)) return 0;
  return Math.max(0, Math.min(MAX_KNEE_BEND_RAD, angleRad));
}

/**
 * Clamps anatomical hip flexion angle (positive = thigh forward +X, negative = thigh backward -X).
 * Dive poses widen backward extension to -85 deg so trailing legs extend cleanly behind a horizontal diver.
 */
export function clampHipFlex(angleRad: number, allowDiveLegs: boolean = false): number {
  if (!Number.isFinite(angleRad)) return 0;
  const minFlex = allowDiveLegs ? MIN_HIP_FLEX_DIVE_RAD : MIN_HIP_FLEX_RAD;
  return Math.max(minFlex, Math.min(MAX_HIP_FLEX_RAD, angleRad));
}

/**
 * Clamps anatomical elbow flexion angle to [0, 145 deg] (never bends backward).
 */
export function clampElbow(angleRad: number): number {
  if (!Number.isFinite(angleRad)) return 0;
  return Math.max(0, Math.min(MAX_ELBOW_BEND_RAD, angleRad));
}

export interface LegIKSolution {
  hipFlex: number; // Anatomical thigh angle from +Y down (+ = forward/+X, - = backward/-X)
  kneeBend: number; // Strictly >= 0 (0..140 deg), shin bends backward from thigh
  kneeX: number;
  kneeY: number;
  ankleX: number;
  ankleY: number;
}

/**
 * 2-bone analytical leg IK (hip -> knee -> ankle) with fixed forward knee pole (+X)
 * and constant thigh/shin lengths (no stretching or shrinking).
 * Enforces clampHipFlex (-25..+55 deg, or -85..+55 deg during dive) and clampKnee (0..140 deg) on every frame.
 */
export function solveLegIK(
  hipX: number,
  hipY: number,
  targetAnkleX: number,
  targetAnkleY: number,
  thighLen: number = REALISTIC_METRICS.thighLen,
  shinLen: number = REALISTIC_METRICS.shinLen,
  allowDiveLegs: boolean = false
): LegIKSolution {
  const dx = targetAnkleX - hipX;
  const dy = targetAnkleY - hipY;
  const rawDist = Math.hypot(dx, dy);

  const minReach = Math.abs(thighLen - shinLen) + 6.5;
  const maxReach = thighLen + shinLen - 0.25;
  const d = Math.max(minReach, Math.min(maxReach, rawDist < 0.001 ? maxReach : rawDist));

  // Law of cosines: kneeBend is the exterior bend angle (0 = straight, >0 = bent backward)
  const cosKneeExt = (d * d - thighLen * thighLen - shinLen * shinLen) / (2 * thighLen * shinLen);
  const rawKneeBend = Math.acos(Math.max(-1, Math.min(1, cosKneeExt)));
  const kneeBend = clampKnee(rawKneeBend);

  // Angle from hip to target ankle measured from straight down (+Y), positive toward forward (+X)
  const baseAngle = allowDiveLegs ? Math.atan2(dx, dy) : Math.atan2(dx, Math.max(2, dy));
  const cosAlpha = (thighLen * thighLen + d * d - shinLen * shinLen) / (2 * thighLen * d);
  const alpha = Math.acos(Math.max(-1, Math.min(1, cosAlpha)));

  // Fixed forward knee pole: knee is always shifted forward (+alpha) relative to hip->ankle chord
  const hipFlex = clampHipFlex(baseAngle + alpha, allowDiveLegs);

  // Reconstruct exact joint positions with strictly constant bone lengths
  const kneeX = hipX + Math.sin(hipFlex) * thighLen;
  const kneeY = hipY + Math.cos(hipFlex) * thighLen;
  const shinFlex = hipFlex - kneeBend;
  const ankleX = kneeX + Math.sin(shinFlex) * shinLen;
  const ankleY = kneeY + Math.cos(shinFlex) * shinLen;

  return { hipFlex, kneeBend, kneeX, kneeY, ankleX, ankleY };
}

/**
 * Helper to derive an exact ankle target offset (relative to hip) from desired anatomical angles (deg),
 * guaranteeing every authored pose lies cleanly inside the legal IK envelope.
 */
function ankleOffsetFromAngles(
  hipFlexDeg: number,
  kneeBendDeg: number,
  allowDiveLegs: boolean = false
): { x: number; y: number } {
  const hf = clampHipFlex(hipFlexDeg * DEG2RAD, allowDiveLegs);
  const kb = clampKnee(kneeBendDeg * DEG2RAD);
  const { thighLen, shinLen } = REALISTIC_METRICS;
  const sf = hf - kb;
  return {
    x: Math.sin(hf) * thighLen + Math.sin(sf) * shinLen,
    y: Math.cos(hf) * thighLen + Math.cos(sf) * shinLen,
  };
}

/**
 * Helper to derive an exact ankle target offset (relative to hip) directly from radians.
 */
function ankleOffsetFromRadians(
  hipFlexRad: number,
  kneeBendRad: number,
  allowDiveLegs: boolean = false
): { x: number; y: number } {
  const hf = clampHipFlex(hipFlexRad, allowDiveLegs);
  const kb = clampKnee(kneeBendRad);
  const { thighLen, shinLen } = REALISTIC_METRICS;
  const sf = hf - kb;
  return {
    x: Math.sin(hf) * thighLen + Math.sin(sf) * shinLen,
    y: Math.cos(hf) * thighLen + Math.cos(sf) * shinLen,
  };
}

interface RealisticShapedPose {
  torsoX: number;
  torsoY: number;
  torsoRot: number;
  pelvisRot: number;
  waistRot: number;
  chestRot: number;
  torsoYaw: number; // -1 (back-turn) .. 0 (side) .. +1 (3/4 open chest)
  headRot: number;
  torsoTwist: number;
  hipShiftX: number;
  scaleX: number;
  scaleY: number;
  // Arm angles (Canvas 2D shoulderRot where -PI/2 is forward, -PI is up; elbowBend strictly >= 0..145 deg)
  leftShoulderRot: number;
  leftElbowBend: number;
  leftHandRot: number;
  rightShoulderRot: number;
  rightElbowBend: number;
  rightHandRot: number;
  // Leg IK target ankle offsets relative to hip (interpolated in Cartesian space, then solved by solveLegIK)
  leftAnkleRelX: number;
  leftAnkleRelY: number;
  rightAnkleRelX: number;
  rightAnkleRelY: number;
  // World-space foot pitch relative to flat ground (0 = sole completely horizontal)
  leftFootPitch: number;
  rightFootPitch: number;
  handMode: 'relaxed' | 'fist' | 'open_spread' | 'flat_strike' | 'cupped_set';
  allowDiveLegs?: boolean;
  previewLiftPx?: number;
}

interface RealisticRigAnimState {
  lastPose: PoseName;
  relaxed: boolean;
  lastPoseTime: number;
  lastDrawX: number;
  lastDrawY: number;
  smoothedSpeedX: number;
  smoothedVy: number;
  fromPose: RealisticShapedPose;
  currentPose: RealisticShapedPose;
  transitionElapsed: number;
  transitionDuration: number;
  easingMode: 'anticipation' | 'execution' | 'recovery' | 'smooth';
  hitStopTimer: number;
  frozenPose: RealisticShapedPose | null;
  runCycle01: number; // Normalized [0, 1) stride cycle driven by horizontal speed
  prevRightShoulderRot: number;
  prevLeftShoulderRot: number;
  rightForearmLag: number;
  rightForearmVel: number;
  leftForearmLag: number;
  leftForearmVel: number;
  hairHistory: Array<{ c0: number; c1: number; c2: number; acc: number }>;
  wasAirborne: boolean;
  landingSquashTimer: number;
  takeoffStretchTimer: number;
}

const RIG_ANIM_STATES = new WeakMap<CharacterRig, RealisticRigAnimState>();

const BASE_INK = CONFIG.art.outlineColor;
const FILL_INK_CACHE = new Map<string, string>();
const SHADE_CACHE = new Map<string, string>();
const HEAD_SPRITE_CACHE = new Map<string, HTMLCanvasElement>();
const PORTRAIT_SPRITE_CACHE = new Map<string, HTMLCanvasElement>();
let LINELESS_GHOST_CANVAS: HTMLCanvasElement | null = null;
const MAX_HEAD_CACHE_ENTRIES = 180;
const MAX_PORTRAIT_CACHE_ENTRIES = 80;

function getLinelessGhostCanvas(width: number, height: number): HTMLCanvasElement | null {
  if (!canUseOffscreenCanvas()) return null;
  if (!LINELESS_GHOST_CANVAS) {
    LINELESS_GHOST_CANVAS = document.createElement('canvas');
  }
  if (LINELESS_GHOST_CANVAS.width !== width) LINELESS_GHOST_CANVAS.width = width;
  if (LINELESS_GHOST_CANVAS.height !== height) LINELESS_GHOST_CANVAS.height = height;
  return LINELESS_GHOST_CANVAS;
}

export function clearRealisticRendererCaches(): void {
  HEAD_SPRITE_CACHE.clear();
  PORTRAIT_SPRITE_CACHE.clear();
  LINELESS_GHOST_CANVAS = null;
  FILL_INK_CACHE.clear();
  SHADE_CACHE.clear();
  skinColors.clear();
  clearPuppetSpriteCache();
}



// ============================================================================
// Color Science: Warm Same-Hue Outlines, Luminous 3-Tone Skin & 2-Tier Garment Shading
// ============================================================================

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 58,
      parseInt(clean[1] + clean[1], 16) || 42,
      parseInt(clean[2] + clean[2], 16) || 42,
    ];
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [Number.isFinite(r) ? r : 58, Number.isFinite(g) ? g : 42, Number.isFinite(b) ? b : 42];
}

function toHex(r: number, g: number, b: number, minCh = 20, maxCh = 250): string {
  const clamp = (n: number) =>
    Math.max(minCh, Math.min(maxCh, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${clamp(r)}${clamp(g)}${clamp(b)}`;
}

/**
 * Per-fill colored outline in the fill's own darker warm/purple-shifted hue (never heavy dark gray).
 */
function getInkForFill(fillHex: string): string {
  if (!ART_QUALITY.coloredOutline) {
    return BASE_INK;
  }
  const cached = FILL_INK_CACHE.get(fillHex);
  if (cached) return cached;

  const [r, g, b] = parseHex(fillHex);
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  const sat = maxC > 0 ? (maxC - minC) / maxC : 0;

  let outR: number;
  let outG: number;
  let outB: number;

  if (lum > 215 && sat < 0.16) {
    // White jersey / socks -> soft slate-blue outline (light enough not to look like gray pipes)
    outR = 104;
    outG = 114;
    outB = 136;
  } else if (r > g && g > b && r - b > 20) {
    // Warm skin or peach/orange/gold -> warm chestnut orange-brown outline (never grayish)
    outR = r * 0.62 + 18;
    outG = g * 0.45 + 6;
    outB = b * 0.39 + 4;
  } else if (r >= b && r > g) {
    // Pink / crimson / coral -> warm plum-brown outline
    outR = r * 0.58 + 14;
    outG = g * 0.42 + 6;
    outB = b * 0.5 + 12;
  } else {
    // Cool blues / teals / purples / dark hair -> deep hue-matched outline
    outR = r * 0.52 + 14;
    outG = g * 0.48 + 8;
    outB = b * 0.58 + 16;
  }

  const hex = toHex(outR, outG, outB, 28, 146);
  FILL_INK_CACHE.set(fillHex, hex);
  return hex;
}

/**
 * Bright, warm 3-tone anime skin palette (ensures limbs stay warm peach-cream, NEVER gray or cool blue-green).
 */
type SkinTones = {
  light: string;
  base: string;
  backBase: string;
  backShade: string;
  shade: string;
  deepShade: string;
  ink: string;
};
const skinColors = new Map<string, SkinTones>();
function getWarmSkinTones(skinHex: string): SkinTones {
  const cached = skinColors.get(skinHex);
  if (cached) return cached;
  const [rawR, rawG, rawB] = parseHex(skinHex);
  // Gently lift & warm skin so limbs read bright and healthy even on shadowed side
  const r = Math.min(254, rawR * 1.03 + 4);
  const g = Math.min(244, rawG * 1.01 + 2);
  const b = Math.min(232, rawB * 0.99);

  const base = toHex(r, g, b, 60, 254);
  const light = toHex(r + (255 - r) * 0.42, g + (250 - g) * 0.36, b + (240 - b) * 0.28, 70, 255);
  // Crisp warm terracotta-peach cel shade for FAR limbs (clear near/far depth separation like Run v2)
  const backBase = toHex(
    r * CONFIG.animation.farSkinMulR + 12,
    g * CONFIG.animation.farSkinMulG + 5,
    b * CONFIG.animation.farSkinMulB + 1,
    46,
    228
  );
  const backShade = toHex(
    r * (CONFIG.animation.farSkinMulR - 0.1) + 10,
    g * (CONFIG.animation.farSkinMulG - 0.11) + 3,
    b * (CONFIG.animation.farSkinMulB - 0.11) - 1,
    38,
    206
  );
  // Warm terracotta-peach shadow (never gray or blue-gray)
  const shade = toHex(r * 0.91 + 9, g * 0.81 - 1, b * 0.72 - 5, 48, 238);
  const deepShade = toHex(r * 0.84 + 10, g * 0.7 - 3, b * 0.6 - 7, 42, 222);
  // Warm chestnut-brown outline specifically for skin
  const ink = toHex(r * 0.6 + 16, g * 0.43 + 5, b * 0.36 + 3, 52, 152);

  const tones = { light, base, backBase, backShade, shade, deepShade, ink };
  skinColors.set(skinHex, tones);
  return tones;
}

/**
 * 2-tier garment cel shading in the fabric's own hue (darker + more saturated, never black/gray).
 */
function deriveGarmentShade(hex: string, tier: 1 | 2 = 1): string {
  const key = `garment2|${hex}|${tier}`;
  const cached = SHADE_CACHE.get(key);
  if (cached) return cached;

  const [r, g, b] = parseHex(hex);
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  const sat = maxC > 0 ? (maxC - minC) / maxC : 0;

  let outR: number;
  let outG: number;
  let outB: number;

  if (lum > 215 && sat < 0.14) {
    if (tier === 1) {
      outR = r * 0.87;
      outG = g * 0.9;
      outB = Math.min(244, b * 0.96 + 5);
    } else {
      outR = r * 0.76;
      outG = g * 0.81;
      outB = Math.min(236, b * 0.92 + 8);
    }
  } else {
    const darkFactor = tier === 1 ? 0.82 : 0.69;
    const satBoost = tier === 1 ? 1.22 : 1.32;
    const dr = (r - lum) * satBoost;
    const dg = (g - lum) * satBoost;
    const db = (b - lum) * satBoost;
    const targetLum = lum * darkFactor;
    outR = targetLum + dr + (r >= b ? 4 : -2);
    outG = targetLum + dg - 2;
    outB = targetLum + db + (b >= r ? 6 : 2);
  }

  const out = toHex(outR, outG, outB, 22, 244);
  SHADE_CACHE.set(key, out);
  return out;
}

function deriveShade(hex: string, factor = 0.85, warm = 5): string {
  const key = `${hex}|${factor}|${warm}`;
  const cached = SHADE_CACHE.get(key);
  if (cached) return cached;
  const [r, g, b] = parseHex(hex);
  const out = toHex(r * factor + warm * 0.35, g * (factor - 0.025), b * factor + warm, 18, 245);
  SHADE_CACHE.set(key, out);
  return out;
}

function deriveAngelRingHighlight(hairBaseHex: string, hairLightHex?: string): string {
  const key = `angel|${hairBaseHex}|${hairLightHex ?? ''}`;
  const cached = SHADE_CACHE.get(key);
  if (cached) return cached;

  const [br, bg, bb] = parseHex(hairBaseHex);
  const [lr, lg, lb] = hairLightHex ? parseHex(hairLightHex) : [br, bg, bb];
  const mixR = br * 0.45 + lr * 0.55;
  const mixG = bg * 0.45 + lg * 0.55;
  const mixB = bb * 0.45 + lb * 0.55;

  const outR = mixR + (248 - mixR) * 0.33;
  const outG = mixG + (242 - mixG) * 0.31;
  const outB = mixB + (228 - mixB) * 0.28;
  const out = toHex(outR, outG, outB, 65, 240);
  SHADE_CACHE.set(key, out);
  return out;
}

function blendHexColors(hexA: string, hexB: string, t: number): string {
  const key = `blend|${hexA}|${hexB}|${t.toFixed(2)}`;
  const cached = SHADE_CACHE.get(key);
  if (cached) return cached;
  const [r1, g1, b1] = parseHex(hexA);
  const [r2, g2, b2] = parseHex(hexB);
  const out = toHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t, 24, 244);
  SHADE_CACHE.set(key, out);
  return out;
}

function getRealisticHeightScale(data: CharacterData): number {
  if (typeof data.heightCm === 'number' && Number.isFinite(data.heightCm) && data.heightCm > 120) {
    const maxScale = data.id === 'nishikawa' ? 1.14 : 1.09;
    return Math.max(0.92, Math.min(maxScale, data.heightCm / REALISTIC_BASE_HEIGHT_CM));
  }
  return data.heightScale;
}

function getHairLengthMult(length: HairLength): number {
  switch (length) {
    case 'short':
      return 0.84;
    case 'medium':
      return 1.1;
    case 'long':
      return 1.38;
    case 'extra_long':
      return 1.68;
  }
}

function canUseOffscreenCanvas(): boolean {
  return typeof document !== 'undefined' && typeof document.createElement === 'function';
}

function buildAppearanceCacheKey(data: CharacterData, app: CharacterAppearance): string {
  return [
    data.id,
    data.jerseyBase,
    data.jerseyAccent,
    data.accessoryColor,
    app.bodyType ?? '',
    app.faceMask ?? '',
    app.catEars ? (typeof app.catEars === 'object' && app.catEars !== null ? `${(app.catEars as any).baseColor}:${(app.catEars as any).innerColor}` : String(app.catEars)) : '',
    app.palette.skin,
    app.palette.hairBase,
    app.palette.hairShade,
    app.palette.hairLight,
    app.palette.eye,
    app.palette.accent,
    app.hair.style,
    app.hair.length,
    app.hair.bangs,
    app.hair.ponytail?.side ?? '',
    app.eyes.shape,
    app.eyes.lashes,
    app.eyes.eyebrows,
    app.outfit.accessories.join(','),
    ART_QUALITY.hairLayers,
    ART_QUALITY.rimLight ? 'r1' : 'r0',
    ART_QUALITY.coloredOutline ? 'c1' : 'c0',
  ].join('|');
}

// ============================================================================
// Easing, Run Cycle (Contact-Weighted) & IK-Driven Pose Authoring
// ============================================================================

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeOutCubic(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutQuart(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u * u;
}

function easeOutBack(t: number, overshoot: number = ANIM_TUNING.easeOutBackOvershoot): number {
  const x = clamp01(t) - 1;
  return 1 + (overshoot + 1) * x * x * x + overshoot * x * x;
}

function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * clamp01(t)) - 1) / 2;
}

function isContactExecutionPose(poseName: PoseName): boolean {
  return (
    poseName === 'spike_swing' ||
    poseName === 'spike_power' ||
    poseName === 'spike_cross' ||
    poseName === 'spike_line' ||
    poseName === 'spike_quick' ||
    poseName === 'spike_pipe' ||
    poseName === 'spike_fast' ||
    poseName === 'spike_roll' ||
    poseName === 'serve_hit' ||
    poseName === 'serve_float' ||
    poseName === 'serve_jump' ||
    poseName === 'skill_impact'
  );
}

/**
 * Only active overhead swing frames draw the subtle single-copy arm smear.
 */
function isSmearSwingPose(poseName: PoseName): boolean {
  return (
    poseName === 'spike_swing' ||
    poseName === 'spike_power' ||
    poseName === 'spike_cross' ||
    poseName === 'spike_line' ||
    poseName === 'spike_quick' ||
    poseName === 'spike_pipe' ||
    poseName === 'spike_fast' ||
    poseName === 'spike_roll' ||
    poseName === 'serve_hit' ||
    poseName === 'serve_jump' ||
    poseName === 'skill_impact'
  );
}

function isAirbornePoseName(poseName: PoseName): boolean {
  return (
    poseName === 'jump' ||
    poseName === 'jump_set' ||
    poseName === 'block' ||
    poseName === 'block_impact' ||
    poseName === 'skill_wall' ||
    poseName === 'serve_jump' ||
    poseName.startsWith('spike_') ||
    poseName === 'skill_impact' ||
    poseName === 'skill_tempo'
  );
}

const REALISTIC_KEYFRAME_BUF = createSampledKeyframePose();

const SPIKE_VARIANT_DELTAS: Partial<
  Record<
    PoseName,
    {
      twistDelta: number;
      torsoRotDelta: number;
      rShoulderDelta: number;
      lShoulderDelta: number;
    }
  >
> = {
  spike_cross: { twistDelta: 1.1, torsoRotDelta: 0.04, rShoulderDelta: 0.26, lShoulderDelta: 0.1 },
  spike_line: { twistDelta: -1.0, torsoRotDelta: -0.04, rShoulderDelta: -0.16, lShoulderDelta: -0.08 },
  spike_quick: { twistDelta: -0.4, torsoRotDelta: -0.02, rShoulderDelta: 0.08, lShoulderDelta: -0.06 },
  spike_pipe: { twistDelta: 0.4, torsoRotDelta: 0.07, rShoulderDelta: 0.04, lShoulderDelta: 0.08 },
  spike_fast: { twistDelta: 0.2, torsoRotDelta: 0.03, rShoulderDelta: 0.14, lShoulderDelta: 0.04 },
  spike_roll: { twistDelta: -0.9, torsoRotDelta: -0.08, rShoulderDelta: -0.1, lShoulderDelta: -0.12 },
};

function buildShapedPoseFromKeyframe(
  sampled: SampledKeyframePose,
  rawScaleX: number,
  rawScaleY: number
): RealisticShapedPose {
  const allowDive = sampled.allowDiveLegs;
  const lAnk = ankleOffsetFromRadians(sampled.leftHipFlex, sampled.leftKneeBend, allowDive);
  const rAnk = ankleOffsetFromRadians(sampled.rightHipFlex, sampled.rightKneeBend, allowDive);
  return {
    torsoX: sampled.torsoX,
    torsoY: sampled.torsoY,
    torsoRot: sampled.torsoRot,
    pelvisRot: sampled.pelvisRot,
    waistRot: sampled.waistRot,
    chestRot: sampled.chestRot,
    torsoYaw: sampled.torsoYaw,
    headRot: sampled.headRot,
    torsoTwist: sampled.torsoTwist * ANIM_TUNING.torsoTwistAmplitude,
    hipShiftX: sampled.hipShiftX,
    scaleX: rawScaleX,
    scaleY: rawScaleY,
    leftShoulderRot: sampled.leftShoulderRot,
    leftElbowBend: clampElbow(sampled.leftElbowBend),
    leftHandRot: sampled.leftHandRot,
    rightShoulderRot: sampled.rightShoulderRot,
    rightElbowBend: clampElbow(sampled.rightElbowBend),
    rightHandRot: sampled.rightHandRot,
    leftAnkleRelX: lAnk.x,
    leftAnkleRelY: lAnk.y,
    rightAnkleRelX: rAnk.x,
    rightAnkleRelY: rAnk.y,
    leftFootPitch: sampled.leftFootPitch,
    rightFootPitch: sampled.rightFootPitch,
    handMode: sampled.handMode,
    allowDiveLegs: allowDive,
    previewLiftPx: sampled.previewLiftPx,
  };
}

function computeTargetRealisticPose(
  raw: BonePose,
  rig: CharacterRig,
  runCycle01: number,
  vy: number,
  grounded: boolean | undefined,
  relaxed = false
): RealisticShapedPose {
  const poseName = rig.currentPose;
  const poseTime = rig.poseTime;
  const action = (rig.animActionId as AnimationActionId | null | undefined) ??
    resolveActionIdForPose(poseName) ?? (poseName === 'stagger' ? 'lose' : 'idle');
  const finish = () => {
    const result = buildShapedPoseFromKeyframe(
      reducedMotion?.matches ? REALISTIC_KEYFRAME_BUF : displayFrame(action, REALISTIC_KEYFRAME_BUF),
      raw.scaleX, raw.scaleY
    );
    // Relaxed lobby/portrait pose stays upright; in-match athletic idle uses our reference-matched SSOT Ready Stance!
    if (action === 'idle' && grounded !== false && relaxed) {
      const inhale = (REALISTIC_KEYFRAME_BUF.torsoY - 4.5) * .01;
      result.torsoRot = .035 + inhale;
      result.pelvisRot = result.torsoRot * 0.25;
      result.waistRot = result.torsoRot * 0.35;
      result.chestRot = result.torsoRot * 0.4;
      result.headRot = .045 - inhale;
      result.rightShoulderRot = .68 + inhale;
      result.rightElbowBend = 1.35;
      result.leftShoulderRot = -.17;
      result.leftElbowBend = .025;
      result.leftAnkleRelX = 6;
      result.rightAnkleRelX = -8;
      result.leftAnkleRelY = result.rightAnkleRelY = 60.5;
      return result;
    }
    return result;
  };
  const interpMode = rig.animInterpMode ?? 'smooth_snap';

  // 1. Direct F4 Animation Lab scrubbing / Reference Sheet rendering (exact 0..5 cursor)
  if (rig.animActionId && rig.animFrameCursor !== null && rig.animFrameCursor !== undefined) {
    sampleActionByFrameCursor(
      rig.animActionId as AnimationActionId,
      rig.animFrameCursor,
      interpMode,
      REALISTIC_KEYFRAME_BUF
    );
    return finish();
  }

  // 2. Reveal showcase stance stays bespoke for C/B/A card reveals
  if (!rig.animActionId && poseName === 'reveal_cool') {
    const breath = Math.sin(poseTime * 2.4);
    const lAnk = ankleOffsetFromAngles(16, 12);
    const rAnk = ankleOffsetFromAngles(-12, 10);
    return {
      torsoX: 0.8,
      torsoY: 1.4 + breath * 0.7,
      torsoRot: -0.05 + breath * 0.012,
      pelvisRot: -0.012,
      waistRot: -0.018,
      chestRot: -0.02 + breath * 0.012,
      torsoYaw: 0.32,
      headRot: -0.06,
      torsoTwist: -1.6,
      hipShiftX: 1.1,
      scaleX: raw.scaleX,
      scaleY: raw.scaleY,
      leftShoulderRot: -0.4 + breath * 0.03,
      leftElbowBend: clampElbow(28 * DEG2RAD),
      leftHandRot: 0,
      rightShoulderRot: 0.48,
      rightElbowBend: clampElbow(74 * DEG2RAD),
      rightHandRot: 0,
      leftAnkleRelX: lAnk.x,
      leftAnkleRelY: lAnk.y,
      rightAnkleRelX: rAnk.x,
      rightAnkleRelY: rAnk.y,
      leftFootPitch: 0,
      rightFootPitch: 0,
      handMode: 'open_spread',
      allowDiveLegs: false,
      previewLiftPx: 0,
    };
  }

  // 3. F4 Live Stage playing an explicit actionId over time (full 6-keyframe F1..F6 playback)
  if (rig.animActionId) {
    sampleActionByTimeSec(
      rig.animActionId as AnimationActionId,
      poseTime,
      interpMode,
      REALISTIC_KEYFRAME_BUF
    );
    return finish();
  }

  // 4. Live 3v3 Match: Event-synced mapping from real gameplay physics & events onto the 18 actions × F1–F6

  if (poseName === 'run' || poseName === 'run_back_turn') {
    // Speed-matched 6-frame run cycle (forward sprint or back-turn retreat)
    const runAction: AnimationActionId = poseName === 'run_back_turn' ? 'run_back_turn' : 'run';
    sampleActionByFrameCursor(runAction, ((runCycle01 % 1) + 1) % 1 * 6, interpMode, REALISTIC_KEYFRAME_BUF);
    return finish();
  }

  if (poseName === 'jump') {
    let cursor = 2.0;
    if (grounded === true) {
      cursor = poseTime < 0.08 ? 0.3 : 5.0;
    } else if (vy < -220) {
      cursor = 1.0 + clamp01((-vy - 220) / 360) * 1.0; // F2 takeoff -> F3 climb
    } else if (vy < 110) {
      cursor = 2.0 + clamp01((vy + 220) / 330) * 1.25; // F3 -> F4 apex hang
    } else {
      cursor = 3.25 + clamp01((vy - 110) / 360) * 0.85; // F4 -> F5 fall
    }
    sampleActionByFrameCursor('jump', cursor, interpMode, REALISTIC_KEYFRAME_BUF);
    return finish();
  }

  if (poseName === 'spike_windup') {
    // Never replay ground takeoff while already airborne: use F5->F6 aerial bow load mid-air, F1->F3 on ground
    const cursor =
      grounded === false
        ? 4.0 + clamp01(poseTime / 0.14) * 1.0
        : clamp01(poseTime / 0.24) * 2.2;
    sampleActionByFrameCursor('windup', cursor, interpMode, REALISTIC_KEYFRAME_BUF);
    return finish();
  }

  if (poseName === 'block' || poseName === 'skill_wall') {
    const blockAction = poseName === 'skill_wall' ? 'skill_block' : 'block';
    let cursor = 3.0;
    if (grounded === true) {
      cursor = poseTime < 0.08 ? 0.35 : 5.0;
    } else if (vy < -160) {
      cursor = 1.0 + clamp01((vy + 460) / 300) * 1.8; // F2 -> F3 rise
    } else if (vy < 140) {
      cursor = 3.0; // Hold F4 wall peak cleanly while airborne
    } else {
      cursor = 3.0 + clamp01((vy - 140) / 280) * 1.1; // F4 -> F5 descent
    }
    sampleActionByFrameCursor(blockAction, cursor, interpMode, REALISTIC_KEYFRAME_BUF);
    return finish();
  }

  if (poseName === 'spike_follow') {
    const cursor = 3.0 + clamp01(poseTime / 0.24) * 2.0; // F4 follow-through -> F5 descent -> F6 land
    sampleActionByFrameCursor('swing', cursor, interpMode, REALISTIC_KEYFRAME_BUF);
    return finish();
  }

  // Standard 6-keyframe action playback with contact snap-hold (idle, receive, dive, set, skill_set,
  // swing, power, tip, skill_spike, serve_toss, serve_hit, win, lose)
  sampleActionByTimeSec(action, poseTime, interpMode, REALISTIC_KEYFRAME_BUF);
  const p = finish();

  // Preserve subtle shot-type silhouette accents on spike variants without altering F1–F6 timing
  const variant = SPIKE_VARIANT_DELTAS[poseName];
  if (variant) {
    const contactWeight =
      REALISTIC_KEYFRAME_BUF.frameIndex0 === 2 || REALISTIC_KEYFRAME_BUF.frameIndex0 === 3
        ? 1.0
        : 0.45;
    p.torsoTwist += variant.twistDelta * contactWeight;
    p.torsoRot += variant.torsoRotDelta * contactWeight;
    p.rightShoulderRot += variant.rShoulderDelta * contactWeight;
    p.leftShoulderRot += variant.lShoulderDelta * contactWeight;
  }

  return p;
}

/**
 * Interpolates torso, arms (with one-way elbow clamp) and Cartesian ankle targets
 * (NOT raw segment angles — leg joints are solved via 2-bone IK after interpolation).
 */
function interpolateShapedPose(
  a: RealisticShapedPose,
  b: RealisticShapedPose,
  t: number
): RealisticShapedPose {
  return {
    torsoX: lerp(a.torsoX, b.torsoX, t),
    torsoY: lerp(a.torsoY, b.torsoY, t),
    torsoRot: lerp(a.torsoRot, b.torsoRot, t),
    pelvisRot: lerp(a.pelvisRot, b.pelvisRot, t),
    waistRot: lerp(a.waistRot, b.waistRot, t),
    chestRot: lerp(a.chestRot, b.chestRot, t),
    torsoYaw: lerp(a.torsoYaw, b.torsoYaw, t),
    headRot: lerp(a.headRot, b.headRot, t),
    torsoTwist: lerp(a.torsoTwist, b.torsoTwist, t),
    hipShiftX: lerp(a.hipShiftX, b.hipShiftX, t),
    scaleX: lerp(a.scaleX, b.scaleX, t),
    scaleY: lerp(a.scaleY, b.scaleY, t),
    leftShoulderRot: lerp(a.leftShoulderRot, b.leftShoulderRot, t),
    leftElbowBend: clampElbow(lerp(a.leftElbowBend, b.leftElbowBend, t)),
    leftHandRot: lerp(a.leftHandRot, b.leftHandRot, t),
    rightShoulderRot: lerp(a.rightShoulderRot, b.rightShoulderRot, t),
    rightElbowBend: clampElbow(lerp(a.rightElbowBend, b.rightElbowBend, t)),
    rightHandRot: lerp(a.rightHandRot, b.rightHandRot, t),
    leftAnkleRelX: lerp(a.leftAnkleRelX, b.leftAnkleRelX, t),
    leftAnkleRelY: lerp(a.leftAnkleRelY, b.leftAnkleRelY, t),
    rightAnkleRelX: lerp(a.rightAnkleRelX, b.rightAnkleRelX, t),
    rightAnkleRelY: lerp(a.rightAnkleRelY, b.rightAnkleRelY, t),
    leftFootPitch: lerp(a.leftFootPitch, b.leftFootPitch, t),
    rightFootPitch: lerp(a.rightFootPitch, b.rightFootPitch, t),
    handMode: t >= 0.35 ? b.handMode : a.handMode,
    allowDiveLegs: Boolean(a.allowDiveLegs || b.allowDiveLegs),
    previewLiftPx: lerp(a.previewLiftPx ?? 0, b.previewLiftPx ?? 0, t),
  };
}

function evaluateRealisticRigAnimation(
  rig: CharacterRig,
  rawPose: BonePose,
  opts: RealisticDrawOptions
): {
  pose: RealisticShapedPose;
  delayedHair: { c0: number; c1: number; c2: number; acc: number };
} {
  // Fast deterministic path for F4 Reference Boards & explicit frame scrubbing (zero transition lag / zero hitstop)
  if (opts.afterimageTint || (rig.animActionId && rig.animFrameCursor != null)) {
    const exactPose = computeTargetRealisticPose(rawPose, rig, 0, opts.vy ?? 0, opts.grounded, opts.relaxed);
    const c0 = (rig.hairChain[0]?.angle ?? rig.hairSpring.angle) * ANIM_TUNING.hairSwayAmplitude;
    const c1 = (rig.hairChain[1]?.angle ?? c0 * 1.18) * ANIM_TUNING.hairSwayAmplitude;
    const c2 = (rig.hairChain[2]?.angle ?? c0 * 1.36) * ANIM_TUNING.hairSwayAmplitude;
    const acc = rig.accessorySpring.angle * ANIM_TUNING.skirtSwayAmplitude;
    return { pose: exactPose, delayedHair: { c0, c1, c2, acc } };
  }

  let st = RIG_ANIM_STATES.get(rig);
  if (!st || (rig.currentPose === st.lastPose && rig.poseTime < st.lastPoseTime) || Math.abs(opts.x - st.lastDrawX) > 180) {
    const initVy = opts.vy ?? 0;
    const initial = computeTargetRealisticPose(rawPose, rig, 0, initVy, opts.grounded, opts.relaxed);
    const c0 = rig.hairChain[0]?.angle ?? rig.hairSpring.angle;
    const c1 = rig.hairChain[1]?.angle ?? c0 * 1.18;
    const c2 = rig.hairChain[2]?.angle ?? c0 * 1.35;
    const acc = rig.accessorySpring.angle;
    st = {
      lastPose: rig.currentPose,
      relaxed: !!opts.relaxed,
      lastPoseTime: rig.poseTime,
      lastDrawX: opts.x,
      lastDrawY: opts.y,
      smoothedSpeedX: Math.abs(opts.vx ?? 0),
      smoothedVy: initVy,
      fromPose: { ...initial },
      currentPose: { ...initial },
      transitionElapsed: 1,
      transitionDuration: CONFIG.animation.defaultTransitionSec,
      easingMode: 'smooth',
      hitStopTimer: 0,
      frozenPose: null,
      runCycle01: 0,
      prevRightShoulderRot: initial.rightShoulderRot,
      prevLeftShoulderRot: initial.leftShoulderRot,
      rightForearmLag: 0,
      rightForearmVel: 0,
      leftForearmLag: 0,
      leftForearmVel: 0,
      hairHistory: [
        { c0, c1, c2, acc },
        { c0, c1, c2, acc },
        { c0, c1, c2, acc },
        { c0, c1, c2, acc },
      ],
      wasAirborne: isAirbornePoseName(rig.currentPose),
      landingSquashTimer: 0,
      takeoffStretchTimer: 0,
    };
    RIG_ANIM_STATES.set(rig, st);
  }

  let dt = rig.poseTime - st.lastPoseTime;
  if (dt <= 0 || dt > 0.25) {
    dt = 1 / 60;
  }
  st.lastPoseTime = rig.poseTime;

  // Resolve horizontal & vertical velocities (prefer explicit opts.vx/vy, else smooth position delta)
  const instVx =
    typeof opts.vx === 'number' && Number.isFinite(opts.vx)
      ? opts.vx
      : (opts.x - st.lastDrawX) / Math.max(0.004, dt);
  const instVy =
    typeof opts.vy === 'number' && Number.isFinite(opts.vy)
      ? opts.vy
      : (opts.y - st.lastDrawY) / Math.max(0.004, dt);
  st.lastDrawX = opts.x;
  st.lastDrawY = opts.y;

  const velAlpha = 1 - Math.exp(-14 * dt);
  st.smoothedSpeedX = lerp(st.smoothedSpeedX, Math.min(520, Math.abs(instVx)), velAlpha);
  st.smoothedVy = lerp(st.smoothedVy, instVy, velAlpha);

  // Velocity-proportional run cadence: ~1.0 Hz when slow, capped at ANIM_TUNING.runCycleMaxHz (~2.2 Hz)
  if (rig.currentPose === 'run' || rig.currentPose === 'run_back_turn') {
    const speedNorm = clamp01(st.smoothedSpeedX / ANIM_TUNING.runRefMaxSpeedPx);
    const cycleHz = Math.min(
      ANIM_TUNING.runCycleMaxHz,
      lerp(ANIM_TUNING.runCycleMinHz, ANIM_TUNING.runCycleMaxHz, speedNorm)
    );
    st.runCycle01 = (st.runCycle01 + dt * cycleHz) % 1;
  }

  if (rig.currentPose !== st.lastPose || (rig.currentPose === 'idle' && st.relaxed !== !!opts.relaxed)) {
    st.relaxed = !!opts.relaxed;
    const prev = st.lastPose;
    const next = rig.currentPose;
    st.fromPose = { ...st.currentPose };
    st.transitionElapsed = 0;

    if (prev === 'spike_windup' && isContactExecutionPose(next)) {
      st.easingMode = 'execution';
      st.transitionDuration = CONFIG.animation.windupToSwingTransitionSec;
      st.hitStopTimer = (ART_QUALITY.hitStopFrames / 60) * 0.85;
    } else if (prev === 'serve_toss' && next.startsWith('serve_')) {
      st.easingMode = 'execution';
      st.transitionDuration = CONFIG.animation.tossToHitTransitionSec;
      st.hitStopTimer = (ART_QUALITY.hitStopFrames / 60) * 0.85;
    } else if (next === 'spike_windup' || next === 'serve_toss') {
      st.easingMode = 'anticipation';
      st.transitionDuration = 0.095;
    } else if (isContactExecutionPose(next)) {
      st.easingMode = 'execution';
      st.transitionDuration = 0.05;
      st.hitStopTimer = (ART_QUALITY.hitStopFrames / 60) * 0.9;
    } else if (next === 'spike_follow' || (prev.startsWith('spike_') && next === 'idle')) {
      st.easingMode = 'recovery';
      st.transitionDuration = 0.14;
    } else {
      st.easingMode = 'smooth';
      st.transitionDuration = CONFIG.animation.defaultTransitionSec;
    }

    const nowAirborne = isAirbornePoseName(next);
    if (!st.wasAirborne && nowAirborne) {
      st.takeoffStretchTimer = ANIM_TUNING.takeoffStretchDurationSec;
    } else if (st.wasAirborne && !nowAirborne) {
      st.landingSquashTimer = ANIM_TUNING.landingSquashDurationSec;
    }
    st.wasAirborne = nowAirborne;
    st.lastPose = next;
  }

  if (rig.hitFlashTimer > 0.08 && st.hitStopTimer <= 0) {
    st.hitStopTimer = ART_QUALITY.hitStopFrames / 60;
  }

  const target = computeTargetRealisticPose(
    rawPose,
    rig,
    st.runCycle01,
    st.smoothedVy,
    opts.grounded,
    opts.relaxed
  );

  if (st.hitStopTimer > 0) {
    st.hitStopTimer = Math.max(0, st.hitStopTimer - dt);
    if (!st.frozenPose) {
      st.frozenPose = { ...target };
    }
  } else {
    st.frozenPose = null;
    st.transitionElapsed = Math.min(st.transitionDuration, st.transitionElapsed + dt);
    const normT =
      st.transitionDuration > 0.0001 ? clamp01(st.transitionElapsed / st.transitionDuration) : 1;

    let easedT = normT;
    switch (st.easingMode) {
      case 'anticipation':
        easedT = easeInOutCubic(normT);
        break;
      case 'execution':
        easedT = easeOutBack(easeOutQuart(normT), ANIM_TUNING.easeOutBackOvershoot);
        break;
      case 'recovery':
        easedT = easeOutCubic(normT);
        break;
      case 'smooth':
      default:
        easedT = easeOutCubic(normT);
        break;
    }

    st.currentPose = interpolateShapedPose(st.fromPose, target, easedT);
  }

  const activePose: RealisticShapedPose = st.frozenPose
    ? { ...st.frozenPose }
    : { ...st.currentPose };

  // Subtle forearm secondary follow-through (strictly clamped via clampElbow!)
  const rShoulderVel = (activePose.rightShoulderRot - st.prevRightShoulderRot) / Math.max(0.004, dt);
  const lShoulderVel = (activePose.leftShoulderRot - st.prevLeftShoulderRot) / Math.max(0.004, dt);
  st.prevRightShoulderRot = activePose.rightShoulderRot;
  st.prevLeftShoulderRot = activePose.leftShoulderRot;

  const rTargetLag = Math.max(
    -0.28,
    Math.min(0.28, rShoulderVel * 0.014 * ANIM_TUNING.forearmLagFactor)
  );
  const lTargetLag = Math.max(
    -0.28,
    Math.min(0.28, lShoulderVel * 0.014 * ANIM_TUNING.forearmLagFactor)
  );

  st.rightForearmVel +=
    ((rTargetLag - st.rightForearmLag) * ANIM_TUNING.forearmSpringStiffness -
      st.rightForearmVel * ANIM_TUNING.forearmSpringDamping) *
    dt;
  st.rightForearmLag += st.rightForearmVel * dt;

  st.leftForearmVel +=
    ((lTargetLag - st.leftForearmLag) * ANIM_TUNING.forearmSpringStiffness -
      st.leftForearmVel * ANIM_TUNING.forearmSpringDamping) *
    dt;
  st.leftForearmLag += st.leftForearmVel * dt;

  activePose.rightElbowBend = clampElbow(activePose.rightElbowBend + st.rightForearmLag);
  activePose.leftElbowBend = clampElbow(activePose.leftElbowBend + st.leftForearmLag);

  // Subtle Squash & Stretch on takeoff, landing, and contact
  let sx = rawPose.scaleX;
  let sy = rawPose.scaleY;
  const ssMult = ANIM_TUNING.squashStretchIntensity;

  if (st.takeoffStretchTimer > 0) {
    st.takeoffStretchTimer = Math.max(0, st.takeoffStretchTimer - dt);
    const k = Math.sin(
      (st.takeoffStretchTimer / ANIM_TUNING.takeoffStretchDurationSec) * Math.PI * 0.5
    );
    sx = Math.min(sx, 1 - 0.07 * k * ssMult);
    sy = Math.max(sy, 1 + 0.08 * k * ssMult);
  }
  if (st.landingSquashTimer > 0) {
    st.landingSquashTimer = Math.max(0, st.landingSquashTimer - dt);
    const k = Math.sin((st.landingSquashTimer / ANIM_TUNING.landingSquashDurationSec) * Math.PI);
    sx = Math.max(sx, 1 + 0.08 * k * ssMult);
    sy = Math.min(sy, 1 - 0.1 * k * ssMult);
  }
  if (rig.hitFlashTimer > 0) {
    const fk = clamp01(rig.hitFlashTimer * 8);
    sx = Math.max(sx, 1 + 0.05 * fk * ssMult);
    sy = Math.min(sy, 1 - 0.04 * fk * ssMult);
  }
  activePose.scaleX = Math.max(0.86, Math.min(1.15, sx));
  activePose.scaleY = Math.max(0.86, Math.min(1.15, sy));

  // Delayed hair & skirt follow-through ring buffer (2-4 frames lag)
  const rawC0 =
    (rig.hairChain[0]?.angle ?? rig.hairSpring.angle) * ANIM_TUNING.hairSwayAmplitude;
  const rawC1 =
    (rig.hairChain[1]?.angle ?? rawC0 * 1.18) * ANIM_TUNING.hairSwayAmplitude;
  const rawC2 =
    (rig.hairChain[2]?.angle ?? rawC0 * 1.36) * ANIM_TUNING.hairSwayAmplitude;
  const rawAcc = rig.accessorySpring.angle * ANIM_TUNING.skirtSwayAmplitude;

  if (st.hitStopTimer <= 0) {
    st.hairHistory.unshift({ c0: rawC0, c1: rawC1, c2: rawC2, acc: rawAcc });
    if (st.hairHistory.length > 5) {
      st.hairHistory.pop();
    }
  }
  const lagIdx = Math.min(
    st.hairHistory.length - 1,
    Math.max(1, Math.round(ANIM_TUNING.hairLagFrames))
  );
  const delayedHair = st.hairHistory[lagIdx] ?? {
    c0: rawC0,
    c1: rawC1,
    c2: rawC2,
    acc: rawAcc,
  };

  return { pose: activePose, delayedHair };
}

// ============================================================================
// Limb & Uniform Drawing (2-Bone IK Legs, Anchored Seamless Arms, Warm Skin & Thin Outlines)
// ============================================================================

function shortsColor(data: CharacterData) {
  return data.id === 'hana' ? '#272c49' : data.shortsBase;
}

/**
 * Draws a sculpted tapered leg strictly using the solved 2-bone IK angles:
 * - Canvas thigh rotation = -ik.hipFlex (positive hipFlex lifts thigh forward +X)
 * - Canvas knee rotation = +ik.kneeBend (strictly >= 0, bends shin BACKWARD -X)
 * - Foot aligns to world ground plane via (ik.hipFlex - ik.kneeBend + footPitch)
 * - Slender ~1.1px warm skin outline, compact muted knee pad (~40% smaller), bright warm skin
 */
function drawRealisticLegIK(
  ctx: CanvasRenderingContext2D,
  hipX: number,
  hipY: number,
  ik: LegIKSolution,
  footPitch: number,
  data: CharacterData,
  app: CharacterAppearance,
  isBack: boolean,
  rim: { color: string; alpha: number } | null
): void {
  const { thighLen, shinLen, limbOutlineWidth, innerOutlineWidth, extremityOutlineWidth } =
    REALISTIC_METRICS;
  const skinTones = getWarmSkinTones(app.palette.skin);
  const skinFill = isBack ? skinTones.backBase : skinTones.base;
  const skinShadow = isBack ? skinTones.backShade : skinTones.shade;
  const skinInk = skinTones.ink;

  ctx.save();
  ctx.translate(hipX, hipY);
  // Negative hipFlex in Canvas 2D moves (0, +thighLen) to (+sin(hipFlex)*L, +cos(hipFlex)*L)
  ctx.rotate(-ik.hipFlex);
  // Scale across each bone independently so foot targets stay fixed.
  const legWidth = .84;
  ctx.scale(legWidth, 1);

  if (renderingLinelessGame && activeLinelessContext) {
    const { spec, profile, skinTones: lSkinTones, uniformColors, isGhost, isReflection } =
      activeLinelessContext;
    spec.drawLegAndFootwear(ctx, {
      data,
      app,
      profile,
      legWidth,
      thighLen,
      shinLen,
      ik,
      footPitch,
      isBack,
      skinTones: lSkinTones,
      jerseyBase: uniformColors.jerseyBase,
      jerseyAccent: uniformColors.jerseyAccent,
      shortsBase: uniformColors.shortsBase,
      accessoryColor: uniformColors.accessoryColor,
      rim,
      isGhost,
      isReflection: isReflection || renderingLinelessReflection,
    });
    ctx.restore();
    return;
  }

  // 1. Sculpted thigh (constant length thighLen, rounded hip cap -> tapered knee)
  const thighTopHalf = 6.1;
  const kneeHalf = 3.66;
  ctx.fillStyle = skinFill;
  ctx.beginPath();
  ctx.moveTo(-thighTopHalf, 0);
  ctx.bezierCurveTo(-7.6, 10, -4.25, 18, -kneeHalf, thighLen);
  ctx.quadraticCurveTo(0, thighLen + 1.8, kneeHalf, thighLen);
  ctx.bezierCurveTo(4.1, 19, 8.4, 15, thighTopHalf, 0);
  ctx.closePath();
  ctx.fill();

  // Warm skin shadow along back edge of thigh
  ctx.fillStyle = skinShadow;
  ctx.beginPath();
  ctx.moveTo(-thighTopHalf, 0);
  ctx.bezierCurveTo(-7.6, 10, -4.25, 18, -kneeHalf, thighLen);
  ctx.lineTo(-kneeHalf + 2.2, thighLen);
  ctx.quadraticCurveTo(-1.1, thighLen * 0.42, -1.0, 0);
  ctx.closePath();
  ctx.fill();

  // Subtle warm inner-thigh shade near shorts hem
  ctx.fillStyle = skinTones.deepShade;
  ctx.beginPath();
  ctx.moveTo(-thighTopHalf, 0);
  ctx.lineTo(thighTopHalf * 0.4, 0);
  ctx.quadraticCurveTo(-1.2, thighLen * 0.22, -thighTopHalf + 0.6, thighLen * 0.3);
  ctx.closePath();
  ctx.fill();

  // Sunlit front highlight on near leg
  if (!isBack) {
    ctx.fillStyle = skinTones.light;
    ctx.beginPath();
    ctx.moveTo(thighTopHalf - 1.6, 3.5);
    ctx.quadraticCurveTo(thighTopHalf + 0.4, thighLen * 0.45, kneeHalf - 0.4, thighLen - 2);
    ctx.lineTo(kneeHalf - 1.6, thighLen - 2);
    ctx.quadraticCurveTo(thighTopHalf - 1.0, thighLen * 0.45, thighTopHalf - 2.4, 3.5);
    ctx.closePath();
    ctx.fill();
  }

  // Thigh contour
  ctx.strokeStyle = skinInk;
  ctx.lineWidth = limbOutlineWidth;
  ctx.beginPath();
  ctx.moveTo(-thighTopHalf, 1);
  ctx.bezierCurveTo(-7.6, 10, -4.25, 18, -kneeHalf, thighLen);
  ctx.moveTo(thighTopHalf, 1);
  ctx.bezierCurveTo(8.4, 15, 4.1, 19, kneeHalf, thighLen);
  if (!renderingLinelessGame) ctx.stroke();

  // Male/Streetwear longer straight-cut black athletic shorts cuff with side stripe
  const hasLongShortsCuff =
    app.bodyType === 'male' || data.id === 'nishikawa' || data.id === 'cn_nghiem';
  if (hasLongShortsCuff) {
    const cuffLen = thighLen * (data.id === 'cn_nghiem' ? 0.44 : 0.48);
    const topL = -thighTopHalf - 0.85;
    const topR = thighTopHalf + 0.85;
    const botL = -kneeHalf - 1.7;
    const botR = kneeHalf + 1.85;

    ctx.fillStyle = isBack
      ? deriveGarmentShade(data.shortsBase, CONFIG.animation.farGarmentDarkTier)
      : data.shortsBase;
    ctx.beginPath();
    ctx.moveTo(topL, -1.2);
    ctx.lineTo(topR, -1.2);
    ctx.lineTo(botR, cuffLen);
    ctx.lineTo(botL, cuffLen);
    ctx.closePath();
    ctx.fill();

    // Dark cel shade along back edge of shorts leg
    ctx.fillStyle = '#07080C';
    ctx.beginPath();
    ctx.moveTo(topL, -1.2);
    ctx.lineTo(-1.2, -1.2);
    ctx.lineTo(-1.6, cuffLen);
    ctx.lineTo(botL, cuffLen);
    ctx.closePath();
    ctx.fill();

    if (data.id === 'cn_nghiem') {
      // Subtle silver #67 patch & folded cuff hem on CN_Nghiem's shorts
      if (!isBack) {
        ctx.strokeStyle = '#D8DEE9';
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.roundRect(-0.8, cuffLen - 4.4, 3.4, 2.8, 0.4);
        ctx.stroke();
      }
    } else {
      // Signature bold continuous vertical side stripe down outer thigh (gold for Nishikawa, crimson for NC_Nhan)
      ctx.fillStyle = isBack
        ? deriveGarmentShade(data.jerseyAccent, 1)
        : data.jerseyAccent;
      ctx.beginPath();
      ctx.moveTo(-1.45, -1.2);
      ctx.lineTo(1.45, -1.2);
      ctx.lineTo(1.55, cuffLen);
      ctx.lineTo(-1.35, cuffLen);
      ctx.closePath();
      ctx.fill();
    }

    // Clean shorts outline & hem seam
    ctx.strokeStyle = getInkForFill(data.shortsBase);
    ctx.lineWidth = limbOutlineWidth;
    ctx.beginPath();
    ctx.moveTo(topL, -1.0);
    ctx.lineTo(botL, cuffLen);
    ctx.lineTo(botR, cuffLen);
    ctx.lineTo(topR, -1.0);
    if (!renderingLinelessGame) ctx.stroke();
  }

  if (!hasLongShortsCuff) {
    const length = app.outfit.bottom === 'compression_mid' ? thighLen - 1 : 10.4;
    const cloth = shortsColor(data);
    ctx.fillStyle = isBack ? deriveGarmentShade(cloth, 1) : cloth;
    ctx.strokeStyle = getInkForFill(cloth);
    ctx.lineWidth = .6;
    ctx.beginPath();
    ctx.moveTo(-6.3,-.2);
    ctx.quadraticCurveTo(-1,-5,6.2,-.4);
    ctx.quadraticCurveTo(7.8, length * .45, length > 15 ? 4.15 : 6.75,length-.75);
    ctx.quadraticCurveTo(1,length - 1.8, length > 15 ? -4 : -6.55,length+.25);
    ctx.quadraticCurveTo(-7.1, length * .55,-6.3,-.2);
    ctx.closePath();
    ctx.fill();
    if (!renderingLinelessGame) ctx.stroke();
    ctx.strokeStyle = spritePalette[data.id]?.[0] ?? data.jerseyAccent;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-4.6,0);
    ctx.quadraticCurveTo(-5,length*.57,-3,length-1);
    ctx.quadraticCurveTo(1,length-2.3,length > 15 ? 3 : 5.7,length-1.35);
    ctx.stroke();
    ctx.strokeStyle = '#ffffffad';
    ctx.lineWidth = .42;
    ctx.beginPath();
    ctx.moveTo(-3.6,.3);
    ctx.quadraticCurveTo(-4,length*.55,-2,length-1.9);
    ctx.quadraticCurveTo(1,length-3,length > 15 ? 3 : 5.6,length-2.25);
    ctx.stroke();
  }
  // Seamless rounded knee joint fill
  ctx.fillStyle = skinFill;
  ctx.beginPath();
  ctx.arc(0, thighLen, kneeHalf, 0, Math.PI * 2);
  ctx.fill();

  // Translate to Knee joint & rotate by +ik.kneeBend (strictly >= 0 -> bends shin BACKWARD!)
  ctx.scale(1 / legWidth, 1);
  ctx.translate(0, thighLen);
  ctx.rotate(ik.kneeBend);
  ctx.scale(legWidth, 1);

  // 2. Sculpted Lower Leg (constant length shinLen, smooth calf curve -> slender ankle)
  const calfTopHalf = 3.5;
  const calfBellyBack = 5.95;
  const calfBellyFront = 4.25;
  const ankleHalf = 1.9;

  ctx.fillStyle = skinFill;
  ctx.beginPath();
  ctx.moveTo(-calfTopHalf, -0.5);
  ctx.bezierCurveTo(
    -calfBellyBack,
    shinLen * 0.24,
    -calfBellyBack * 0.7,
    shinLen * 0.56,
    -ankleHalf,
    shinLen
  );
  ctx.lineTo(ankleHalf, shinLen);
  ctx.bezierCurveTo(
    calfBellyFront * 0.88,
    shinLen * 0.55,
    calfBellyFront,
    shinLen * 0.25,
    calfTopHalf,
    -0.5
  );
  ctx.closePath();
  ctx.fill();

  // A short reflected-light plane rounds the leading shin without a full gradient.
  if (!isBack) {
    ctx.fillStyle = skinTones.light;
    ctx.beginPath();
    ctx.moveTo(2.9, 2);
    ctx.quadraticCurveTo(4.1, 7.8, 2.7, 17.5);
    ctx.quadraticCurveTo(1.25, 12, 2.9, 2);
    ctx.fill();
  }
  // Warm calf shadow along back edge
  ctx.fillStyle = skinShadow;
  ctx.beginPath();
  ctx.moveTo(-calfTopHalf, -0.5);
  ctx.bezierCurveTo(
    -calfBellyBack,
    shinLen * 0.24,
    -calfBellyBack * 0.7,
    shinLen * 0.56,
    -ankleHalf,
    shinLen
  );
  ctx.lineTo(-ankleHalf + 1.25, shinLen);
  ctx.bezierCurveTo(-1.4, shinLen * 0.54, -1.5, shinLen * 0.25, -1.1, -0.5);
  ctx.closePath();
  ctx.fill();

  // 3. Athletic Socks with 2-tier cel shading & cuff stripes (matte black knee-highs for CN_Nghiem)
  const sockStyle = app.outfit.socks;
  const sockRatio =
    sockStyle === 'knee_high' ? 0.82 : sockStyle === 'crew' ? 0.52 : 0.28;
  const sockTopY = shinLen * (1 - sockRatio);
  const topW =
    sockStyle === 'knee_high' ? 4.25 : sockStyle === 'crew' ? 3.98 : 2.95;

  const isDarkSock = data.id === 'cn_nghiem';
  const rawSockHex = isDarkSock ? '#1B1B23' : '#FBF9F5';
  const sockBase = isBack
    ? isDarkSock
      ? '#101118'
      : deriveGarmentShade(rawSockHex, CONFIG.animation.farGarmentDarkTier)
    : rawSockHex;
  const sockShade1 = deriveGarmentShade(rawSockHex, 1);
  const sockShade2 = deriveGarmentShade(rawSockHex, 2);

  ctx.fillStyle = sockBase;
  ctx.beginPath();
  ctx.moveTo(-topW, sockTopY);
  ctx.quadraticCurveTo(-topW * 0.96, (sockTopY + shinLen) * 0.52, -ankleHalf - 0.2, shinLen);
  ctx.lineTo(ankleHalf + 0.2, shinLen);
  ctx.quadraticCurveTo(topW * 0.92, (sockTopY + shinLen) * 0.52, topW, sockTopY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = isBack ? sockShade2 : sockShade1;
  ctx.beginPath();
  ctx.moveTo(-topW, sockTopY);
  ctx.quadraticCurveTo(-topW * 0.96, (sockTopY + shinLen) * 0.52, -ankleHalf - 0.2, shinLen);
  ctx.lineTo(-ankleHalf + 1.1, shinLen);
  ctx.lineTo(-topW + 1.7, sockTopY);
  ctx.closePath();
  ctx.fill();

  // Double sport stripes at sock cuff
  ctx.fillStyle = isBack ? deriveGarmentShade(data.jerseyAccent, 2) : data.jerseyAccent;
  ctx.fillRect(-topW + 0.2, sockTopY + 1.0, topW * 2 - 0.4, 1.6);
  ctx.fillStyle = isBack ? deriveGarmentShade(data.jerseyBase, 2) : data.jerseyBase;
  ctx.fillRect(-topW + 0.2, sockTopY + 3.1, topW * 2 - 0.4, 1.0);

  // Lower-leg outline in warm skin tone above sock, soft slate on sock
  ctx.strokeStyle = skinInk;
  ctx.lineWidth = limbOutlineWidth;
  ctx.beginPath();
  ctx.moveTo(-calfTopHalf, -0.5);
  ctx.bezierCurveTo(
    -calfBellyBack,
    shinLen * 0.24,
    -calfBellyBack * 0.7,
    shinLen * 0.56,
    -ankleHalf - 0.15,
    shinLen
  );
  ctx.moveTo(calfTopHalf, -0.5);
  ctx.bezierCurveTo(
    calfBellyFront,
    shinLen * 0.25,
    calfBellyFront * 0.88,
    shinLen * 0.55,
    ankleHalf + 0.15,
    shinLen
  );
  ctx.stroke();

  // Close the outer arc between thigh and shin when the knee flexes.
  ctx.beginPath();
  ctx.arc(0, 0, kneeHalf, -ik.kneeBend, 0);
  ctx.stroke();
  // Inner sock cuff seam
  ctx.strokeStyle = getInkForFill(sockBase);
  ctx.lineWidth = innerOutlineWidth;
  ctx.beginPath();
  ctx.moveTo(-topW, sockTopY);
  ctx.lineTo(topW, sockTopY);
  ctx.stroke();

  // 4. Fitted knee pad with a curved upper seam.
  if (app.outfit.kneePads !== 'none') {
    const isDarkProPad = app.bodyType === 'male' || data.id === 'nishikawa' || data.id === 'nc_nhan';
    const mutedPadBase = isDarkProPad ? '#191B22' : blendHexColors(data.jerseyBase, '#4A5568', 0.55);
    const padFill = isDarkProPad ? '#191B22' : blendHexColors(mutedPadBase, data.jerseyAccent, 0.18);
    const finalPad = isBack
      ? deriveGarmentShade(padFill, CONFIG.animation.farGarmentDarkTier)
      : padFill;
    const padRim = isDarkProPad ? '#E8EDF5' : blendHexColors(finalPad, '#FFF9EE', 0.48);

    ctx.save();
    // Counter-rotate half the knee bend so the pad hugs the kneecap smoothly
    ctx.rotate(-ik.kneeBend * 0.45);
    ctx.fillStyle = finalPad;
    ctx.strokeStyle = getInkForFill(finalPad);
    ctx.lineWidth = innerOutlineWidth;
    ctx.beginPath();
    ctx.moveTo(-4.25,-4.4);
    ctx.quadraticCurveTo(.2,-5.65,4.1,-4.8);
    ctx.quadraticCurveTo(5.45,-.7,4,4.4);
    ctx.quadraticCurveTo(1,5.45,-4.38,4.4);
    ctx.quadraticCurveTo(-3.74,0,-4.25,-4.4);
    ctx.closePath();
    ctx.fillStyle = isBack ? "#222438" : "#373950";
    ctx.fill();
    ctx.stroke();

    // Delicate highlight rim on kneecap edge
    ctx.strokeStyle = padRim;
    ctx.lineWidth = 0.46;
    ctx.beginPath();
    ctx.moveTo(-3.7, -3.4);
    ctx.quadraticCurveTo(.5,-4.4,3.8,-3.65);
    ctx.moveTo(-3.9, 3.35);
    ctx.quadraticCurveTo(1,4.5,3.65,3.25);
    ctx.stroke();
    ctx.restore();
  }

  // 1px warm rim light along sunlit front shin edge
  if (ART_QUALITY.rimLight && !isBack && rim) {
    ctx.save();
    ctx.strokeStyle = '#FFF3D1';
    ctx.globalAlpha *= Math.min(0.8, rim.alpha + 0.18);
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(calfTopHalf - 0.35, 2.2);
    ctx.lineTo(ankleHalf - 0.15, shinLen - 2);
    ctx.stroke();
    ctx.restore();
  }

  // 5. Ground-Aligned Court Sneaker (sole parallel to floor when footPitch = 0, toe facing forward +X)
  ctx.save();
  ctx.scale(1 / legWidth, 1);
  ctx.translate(0, shinLen);
  // Undo current limb rotation (-ik.hipFlex + ik.kneeBend) so world rotation = footPitch!
  ctx.rotate(ik.hipFlex - ik.kneeBend + footPitch);

  const isDarkCourtShoe =
    app.bodyType === 'male' ||
    data.id === 'nishikawa' ||
    data.id === 'nc_nhan' ||
    data.id === 'cn_nghiem';
  const shoeUpper = isDarkCourtShoe
    ? isBack
      ? '#11141B'
      : '#222632'
    : isBack
      ? deriveGarmentShade('#FFFFFF', CONFIG.animation.farGarmentDarkTier)
      : '#FFFFFF';
  const shoeShade = isDarkCourtShoe ? '#11141B' : deriveGarmentShade('#FFFFFF', 2);
  const shoeWingColor =
    data.id === 'nishikawa'
      ? '#EEF2F8'
      : data.id === 'nc_nhan'
        ? '#E11D48'
        : data.id === 'cn_nghiem'
          ? '#FF7EB6'
          : data.jerseyAccent;
  const soleColor =
    data.id === 'nishikawa'
      ? '#E8EDF5'
      : data.id === 'nc_nhan'
        ? '#E11D48'
        : data.id === 'cn_nghiem'
          ? '#161820'
          : blendHexColors(data.jerseyAccent, '#FFE599', 0.4);

  ctx.fillStyle = shoeUpper;
  ctx.strokeStyle = isDarkCourtShoe ? '#11151E' : getInkForFill(shoeUpper);
  ctx.lineWidth = extremityOutlineWidth;
  ctx.beginPath();
  ctx.moveTo(-2.9, -1.0);
  ctx.lineTo(-2.6,-2.45);
  ctx.quadraticCurveTo(.1,-1.25,2.5,-2.6);
  ctx.lineTo(4.65,-.58);
  ctx.quadraticCurveTo(8.4, 0.2, 8.6, 2.9);
  ctx.lineTo(8.2, 4.3);
  ctx.lineTo(-3.2, 4.3);
  ctx.quadraticCurveTo(-3.7, 1.8, -2.9, -1.0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = shoeShade;
  ctx.beginPath();
  ctx.moveTo(-2.9, -0.8);
  ctx.lineTo(0.8, -0.6);
  ctx.lineTo(0.2, 3.2);
  ctx.lineTo(-3.1, 3.2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = shoeWingColor;
  ctx.beginPath();
  ctx.moveTo(-0.3, 0.2);
  ctx.lineTo(3.3, 0.6);
  ctx.lineTo(1.7, 3.0);
  ctx.lineTo(-1.3, 3.0);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = isDarkCourtShoe ? '#f4cc7b' : '#2f385c';
  ctx.lineWidth = .55;
  ctx.beginPath();
  ctx.moveTo(-2.5, .2);
  ctx.lineTo(2.5,2.65);
  ctx.lineTo(4.6,.42);
  ctx.moveTo(1.2,-1.35);
  ctx.lineTo(3.05,-1.78);
  ctx.moveTo(2.35,-.52);
  ctx.lineTo(3.95,-.95);
  ctx.stroke();
  ctx.fillStyle = soleColor;
  ctx.fillRect(-3.1, 3.0, 11.4, 1.35);

  if (!isBack) {
    ctx.fillStyle = data.id === 'nc_nhan' ? '#F5F7FA' : '#FFFDF5';
    ctx.beginPath();
    ctx.ellipse(6.1, 1.25, 1.35, 0.6, 0.16, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = getInkForFill(shoeUpper);
  ctx.lineWidth = extremityOutlineWidth;
  ctx.beginPath();
  ctx.moveTo(-2.9, -1.0);
  ctx.lineTo(-2.6,-2.45);
  ctx.quadraticCurveTo(.1,-1.25,2.5,-2.6);
  ctx.lineTo(4.65,-.58);
  ctx.quadraticCurveTo(8.4, 0.2, 8.6, 2.9);
  ctx.lineTo(8.2, 4.3);
  ctx.lineTo(-3.2, 4.3);
  ctx.quadraticCurveTo(-3.7, 1.8, -2.9, -1.0);
  ctx.closePath();
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}

/**
 * Draws the torso, neck, and volleyball uniform with 2-tier garment shading,
 * waist/armpit tension creases, pleated skort, and ~1.6px colored silhouette outline.
 */
function drawRealisticBody(
  ctx: CanvasRenderingContext2D,
  hipX: number,
  hipY: number,
  pose: RealisticShapedPose,
  facing: 1 | -1,
  skirtSway: number,
  data: CharacterData,
  app: CharacterAppearance,
  rim: { color: string; alpha: number } | null
): void {
  const { torsoLen, neckLen, outlineWidth, innerOutlineWidth } = REALISTIC_METRICS;
  const skinTones = getWarmSkinTones(app.palette.skin);
  const jerseyBase = data.jerseyBase;
  const jerseyShade1 = deriveGarmentShade(jerseyBase, 1);
  const jerseyShade2 = deriveGarmentShade(jerseyBase, 2);
  const accent = spritePalette[data.id]?.[0] ?? data.jerseyAccent;
  const accentShade1 = deriveGarmentShade(accent, 1);
  const accentShade2 = deriveGarmentShade(accent, 2);
  const twistPx = Math.max(-4.5, Math.min(4.5, pose.torsoTwist * 0.42 + pose.torsoYaw * 2.4));
  const spineTotalRot = pose.pelvisRot + pose.waistRot + pose.chestRot;
  const spineRot = Number.isFinite(spineTotalRot) && Math.abs(spineTotalRot) > 0.0001 ? spineTotalRot : pose.torsoRot;
  const isBackTurn = pose.torsoYaw < -0.4;

  ctx.save();
  ctx.translate(hipX + pose.hipShiftX * 0.35, hipY);
  ctx.rotate(spineRot);

  const isMaleBuild = app.bodyType === 'male' || data.id === 'nishikawa';
  const isSlimBuild = app.bodyType === 'slim';

  if (renderingLinelessGame && activeLinelessContext) {
    const {
      spec,
      profile,
      skinTones: lSkinTones,
      uniformColors,
      jerseyNumber,
      isGhost,
    } = activeLinelessContext;
    const hipHalf = isMaleBuild ? 9.1 : isSlimBuild ? 8 : 8.55;
    const shoulderHalf = isMaleBuild ? 10.25 : isSlimBuild ? 8.45 : 9.15;
    const waistHalf = isMaleBuild ? 7.2 : isSlimBuild ? 5.8 : 6.25;
    const shL = -shoulderHalf + twistPx * 0.34;
    const shR = shoulderHalf + twistPx * 0.34;
    const bend = Math.max(-1, Math.min(1, pose.torsoRot * 1.65));
    const waistX = twistPx * 0.26 + bend * 0.9;
    const hem = data.id === 'cn_nghiem' ? -3.0 : 0.5;
    spec.drawTorsoOutfit(ctx, {
      data,
      app,
      profile,
      torsoLen,
      neckLen,
      twistPx,
      bend,
      waistX,
      hem,
      hipHalf,
      waistHalf,
      shoulderHalf,
      shL,
      shR,
      skirtSway,
      facing,
      isBackTurn,
      skinTones: lSkinTones,
      jerseyBase: uniformColors.jerseyBase,
      jerseyAccent: uniformColors.jerseyAccent,
      shortsBase: uniformColors.shortsBase,
      accessoryColor: uniformColors.accessoryColor,
      jerseyNumber,
      rim,
      isGhost,
    });
    ctx.restore();
    return;
  }

  // 1. Sturdy Athletic Neck with warm under-chin cast shadow
  const neckW = isMaleBuild ? 6 : isSlimBuild ? 5 : 5.4;
  ctx.fillStyle = skinTones.base;
  ctx.strokeStyle = skinTones.ink;
  ctx.lineWidth = REALISTIC_METRICS.limbOutlineWidth;
  ctx.beginPath();
  ctx.roundRect(-neckW * 0.5 + twistPx * 0.15, -torsoLen - neckLen - 2.8, neckW, neckLen + 5.3, 1.8);
  ctx.fill();
  if (!renderingLinelessGame) ctx.stroke();

  ctx.fillStyle = skinTones.deepShade;
  ctx.beginPath();
  ctx.ellipse(twistPx * 0.15, -torsoLen - neckLen + 0.6, neckW * 0.5, 1.55, 0, 0, Math.PI);
  ctx.fill();

  // 2. Shorts or Multi-Pleated Skort (`pleated_skort`)
  const swayPx = Math.max(-5.4, Math.min(5.4, skirtSway * 9.5));
  const hipHalf = isMaleBuild ? 9.1 : isSlimBuild ? 8 : 8.55;

  if (app.outfit.bottom === 'pleated_skort') {
    const skortTopW = hipHalf - 0.5;
    const skortBotW = hipHalf + 2.7;
    const skortH = 10.0;

    ctx.fillStyle = shortsColor(data);
    ctx.beginPath();
    ctx.moveTo(-skortTopW, -1.5);
    ctx.lineTo(skortTopW, -1.5);
    ctx.lineTo(skortBotW + swayPx * 0.7, skortH);
    ctx.lineTo(-skortBotW + swayPx * 0.4, skortH);
    ctx.closePath();
    ctx.fill();

    const pleatCount = 5;
    for (let i = 0; i < pleatCount; i++) {
      const t0 = i / pleatCount;
      const t1 = (i + 0.55) / pleatCount;
      const topX0 = lerp(-skortTopW, skortTopW, t0);
      const topX1 = lerp(-skortTopW, skortTopW, t1);
      const botX0 = lerp(-skortBotW + swayPx * 0.4, skortBotW + swayPx * 0.7, t0);
      const botX1 = lerp(-skortBotW + swayPx * 0.4, skortBotW + swayPx * 0.7, t1);

      ctx.fillStyle = i === 0 ? '#080e2877' : '#080e283d';
      ctx.beginPath();
      ctx.moveTo(topX0, -1.0);
      ctx.lineTo(topX1, -1.0);
      ctx.lineTo(botX1, skortH - 0.2);
      ctx.lineTo(botX0, skortH - 0.2);
      ctx.closePath();
      ctx.fill();
    }

    ctx.strokeStyle = getInkForFill(accent);
    ctx.lineWidth = outlineWidth;
    ctx.beginPath();
    ctx.moveTo(-skortTopW, -1.5);
    ctx.lineTo(skortTopW, -1.5);
    ctx.lineTo(skortBotW + swayPx * 0.7, skortH);
    ctx.lineTo(-skortBotW + swayPx * 0.4, skortH);
    ctx.closePath();
    ctx.stroke();

    ctx.lineWidth = innerOutlineWidth;
    for (let i = 1; i < pleatCount; i++) {
      const f = i / pleatCount;
      const tx = lerp(-skortTopW + 0.5, skortTopW - 0.5, f);
      const bx = lerp(-skortBotW + swayPx * 0.4 + 0.8, skortBotW + swayPx * 0.7 - 0.8, f);
      ctx.beginPath();
      ctx.moveTo(tx, -0.5);
      ctx.lineTo(bx, skortH - 0.3);
      ctx.stroke();
    }
  } else {
    // Each cuff rotates with its own femur. Only the waistband bridges the hips.
    const cloth = shortsColor(data);
    ctx.fillStyle = cloth;
    ctx.strokeStyle = getInkForFill(cloth);
    ctx.lineWidth = .68;
    ctx.beginPath();
    ctx.moveTo(-hipHalf + .6, -3.1);
    ctx.quadraticCurveTo(-hipHalf - .8, .8, -hipHalf + .5, 5.3);
    ctx.quadraticCurveTo(-3.6, 4.6, 0, 5.9);
    ctx.quadraticCurveTo(4.2, 4.1, hipHalf - .6, 5.2);
    ctx.quadraticCurveTo(hipHalf + .55, 2, hipHalf - .7, -3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = deriveGarmentShade(cloth, 2);
    ctx.beginPath();
    ctx.moveTo(-hipHalf, .1);
    ctx.quadraticCurveTo(-2.5, 2.9, hipHalf, .2);
    ctx.lineTo(1.2, 3.9);
    ctx.lineTo(-hipHalf, 1.6);
    ctx.fill();
    if (data.id === 'cn_nghiem') {
      ctx.strokeStyle = '#D8DEE9';
      ctx.beginPath();
      ctx.moveTo(-hipHalf + .6, .3);
      ctx.quadraticCurveTo(-1, 6, 3, 1);
      ctx.stroke();
    }
  }

  // 3. Jersey contour and fabric tension.
  const shoulderHalf = isMaleBuild ? 10.25 : isSlimBuild ? 8.45 : 9.15;
  const waistHalf = isMaleBuild ? 7.2 : isSlimBuild ? 5.8 : 6.25;
  const shL = -shoulderHalf + twistPx * 0.34;
  const shR = shoulderHalf + twistPx * 0.34;
  const torsoBottomY = data.id === 'cn_nghiem' ? -3.0 : 0.5;

  // Exposed midriff + fishnet mesh under CN_Nghiem's crop-top
  if (data.id === 'cn_nghiem') {
    ctx.fillStyle = skinTones.base;
    ctx.beginPath();
    ctx.moveTo(-waistHalf, -3.4);
    ctx.lineTo(waistHalf, -3.4);
    ctx.lineTo(hipHalf - 0.4, 0.2);
    ctx.lineTo(-hipHalf + 0.4, 0.2);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#231F2B';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    for (let x = -4.2; x <= 4.2; x += 2.1) {
      ctx.moveTo(x - 1.2, -3.1);
      ctx.lineTo(x + 1.2, -0.2);
      ctx.moveTo(x + 1.2, -3.1);
      ctx.lineTo(x - 1.2, -0.2);
    }
    ctx.stroke();
  }

  // A curved rib cage narrows into a flexed waist. Bunch the lower hem on
  // the side compressed by the lean, independently of the simulation joints.
  const bend = Math.max(-1, Math.min(1, pose.torsoRot * 1.65));
  const waistX = twistPx * .26 + bend * .9;
  const hem = torsoBottomY;
  const traceJersey = () => {
    ctx.beginPath();
    ctx.moveTo(shL, -torsoLen + 1.45);
    ctx.quadraticCurveTo(-3.1,-torsoLen - 1.15, .2,-torsoLen - .6);
    ctx.quadraticCurveTo(5.6,-torsoLen - .75,shR,-torsoLen + 1.5);
    ctx.bezierCurveTo(shR + 1.8,-25,shR + 1.45,-21,waistHalf + waistX + .35,-14);
    ctx.quadraticCurveTo(waistHalf + waistX - .8,-10,waistHalf + waistX + 1.25,-7.2);
    ctx.lineTo(waistHalf + waistX + .55,-6.7);
    ctx.quadraticCurveTo(hipHalf + 1.4,-3.2, hipHalf + .1,hem - bend);
    ctx.bezierCurveTo(4,hem + 1.8,-3.5,hem - .9,-hipHalf - .5,hem + 1 + bend);
    ctx.quadraticCurveTo(-hipHalf - 1,-3.3,-waistHalf + waistX - .4,-7.7);
    ctx.lineTo(-waistHalf + waistX - 1.2,-8.1);
    ctx.bezierCurveTo(-waistHalf + waistX + 1.7,-15,shL - 1,-21,shL,-torsoLen + 1.45);
    ctx.closePath();
  };
  ctx.save();
  traceJersey();
  ctx.fillStyle = jerseyBase;
  ctx.fill();
  ctx.clip();

  // Long side shadow and reflected light separate the far side from the chest.
  ctx.fillStyle = jerseyShade1;
  ctx.beginPath();
  ctx.moveTo(-16,-36);
  ctx.lineTo(shL + 5,-33);
  ctx.bezierCurveTo(-6,-24,-3,-18,-.5 + waistX,-16);
  ctx.lineTo(-3.4,-16.5);
  ctx.quadraticCurveTo(-4,-11,2,-8);
  ctx.lineTo(-4,-9.4);
  ctx.lineTo(-1,3);
  ctx.lineTo(-16,4);
  ctx.fill();
  ctx.fillStyle = jerseyShade2;
  ctx.beginPath();
  ctx.moveTo(shL,-31);
  ctx.quadraticCurveTo(-4,-22,-6.4 + waistX,-10);
  ctx.lineTo(-11,3);
  ctx.lineTo(-16,3);
  ctx.lineTo(-16,-34);
  ctx.fill();

  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.55;
  ctx.beginPath();
  ctx.moveTo(shL + 2,-30);
  ctx.bezierCurveTo(shL + 1,-21,-2.5 + waistX,-16,-5.5 + waistX,-9);
  ctx.quadraticCurveTo(-8, -4, -8, 2);
  ctx.stroke();
  ctx.strokeStyle = '#ffffff99';
  ctx.lineWidth = .48;
  ctx.stroke();
  const atlas = getSprite(data.id);
  if (atlas)
    drawUniformPanel(ctx, atlas, twistPx * .12, -torsoLen + 1, skirtSway);

  // Fabric tension follows the lower ribs and the leading hip.
  ctx.fillStyle = 'rgba(27,22,57,.21)';
  ctx.beginPath();
  ctx.moveTo(12,-21);
  ctx.quadraticCurveTo(7,-15,-1,-15);
  ctx.lineTo(7,-16);
  ctx.lineTo(3,-13);
  ctx.lineTo(12,-16);
  ctx.moveTo(-10,-9);
  ctx.quadraticCurveTo(-3,-5,5,-8);
  ctx.lineTo(-4,-5.25);
  ctx.lineTo(-1,-4.4);
  ctx.lineTo(-10,-5.9);
  ctx.moveTo(12,-6);
  ctx.lineTo(.2,-1.6);
  ctx.lineTo(7,-2.9);
  ctx.lineTo(3,1.5);
  ctx.lineTo(12,2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.45)';
  ctx.lineWidth = .65;
  ctx.beginPath();
  ctx.moveTo(shR - 1,-29);
  ctx.quadraticCurveTo(shR + .6,-22,waistHalf + waistX,-17);
  ctx.moveTo(-3,-4.4);
  ctx.lineTo(2,-5.5);
  ctx.stroke();
  ctx.restore();
  traceJersey();
  ctx.strokeStyle = getInkForFill(jerseyBase);
  ctx.lineWidth = outlineWidth;
  ctx.stroke();

  // 4. Collar / V-Neck (crimson trim for NC_Nhan, silver-white for Nishikawa, silver chain for CN_Nghiem)
  const colX = twistPx * 0.24;
  ctx.fillStyle = skinTones.base;
  ctx.beginPath();
  ctx.moveTo(-3.4 + colX, -torsoLen - 0.3);
  ctx.lineTo(3.4 + colX, -torsoLen - 0.3);
  ctx.lineTo(0.8 + colX, -torsoLen + (isMaleBuild ? 4.8 : 5.8));
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle =
    data.id === 'nishikawa'
      ? '#D8DCE4'
      : data.id === 'cn_nghiem'
        ? '#E2E8F0'
        : accent;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(-4.0 + colX, -torsoLen + 0.2);
  ctx.lineTo(0.8 + colX, -torsoLen + (isMaleBuild ? 5.2 : 6.2));
  ctx.lineTo(4.0 + colX, -torsoLen + 0.2);
  ctx.stroke();

  if (app.outfit.top === 'collared_polo') {
    ctx.fillStyle = accent;
    ctx.strokeStyle = getInkForFill(accent);
    ctx.lineWidth = innerOutlineWidth * 1.1;
    ctx.beginPath();
    ctx.moveTo(-4.6 + colX, -torsoLen - 0.5);
    ctx.lineTo(-1.0 + colX, -torsoLen + 3.6);
    ctx.lineTo(-4.2 + colX, -torsoLen + 3.0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(4.6 + colX, -torsoLen - 0.5);
    ctx.lineTo(1.6 + colX, -torsoLen + 3.6);
    ctx.lineTo(4.4 + colX, -torsoLen + 3.0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Keep the number facing the viewer when the rig flips; enlarge & center as BACK jersey number when Back-Turned!
  const jerseyNum = String(app.number || (data.id.charCodeAt(0) % 18) + 1);
  ctx.save();
  const numFontPx = isBackTurn ? (isMaleBuild ? 11.2 : 10.6) : (isMaleBuild ? 9.5 : 9.0);
  ctx.font = `900 ${numFontPx}px "Be Vietnam Pro", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isMaleBuild ? data.jerseyAccent : accent;
  ctx.strokeStyle = isMaleBuild || ['sora','yuki','kaya','akira','celeste','valkyrie'].includes(data.id) ? '#171833' : '#FFFDF7';
  ctx.lineWidth = isBackTurn ? 1.65 : (isMaleBuild ? 1.2 : 1.5);
  const numX = isBackTurn ? -twistPx * 0.15 : (pose.torsoRot > .18 ? 2.4 : 1.1) + twistPx * .22;
  const numY = isBackTurn ? -torsoLen + 14.5 : -torsoLen + 13.2;
  ctx.translate(numX, numY);
  ctx.scale(facing * (isBackTurn ? 0.96 : 0.87), 1);
  ctx.fillStyle = spritePalette[data.id]?.[1] ?? accent;
  ctx.lineWidth = isBackTurn ? 1.1 : .68;
  if (typeof ctx.strokeText === 'function') {
    ctx.strokeText(jerseyNum, 0, 0);
  }
  if (typeof ctx.fillText === 'function') {
    ctx.fillText(jerseyNum, 0, 0);
  }
  ctx.restore();

  // Short shoulder rim stays clear of the concave waist (tinted to active court lighting in Lineless mode!)
  if (ART_QUALITY.rimLight && rim) {
    ctx.save();
    ctx.strokeStyle = renderingLinelessGame ? rim.color : '#FFF4D4';
    ctx.globalAlpha *= Math.min(0.92, rim.alpha + (renderingLinelessGame ? 0.34 : 0.2));
    ctx.lineWidth = renderingLinelessGame ? 1.35 : 1.0;
    ctx.beginPath();
    ctx.moveTo(shR - 0.35, -torsoLen + 1.2);
    ctx.quadraticCurveTo(shR + .4,-24,waistHalf + waistX,-15);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Draws a seamless tapered arm anchored strictly at the torso's rotated shoulder joint:
 * - Rounded shoulder deltoid cap overlapping the jersey shoulder seamlessly (never detached/floating)
 * - One-way elbow bend (`elbowBend` clamped to 0..145 deg, applied as `-elbowBend` in Canvas 2D)
 * - Slender ~1.12px warm skin outline, warm peach-cream tone (never greenish/grayish)
 * - Natural compact rounded hand / fist (no blocky squares)
 */
function drawRealisticArm(
  ctx: CanvasRenderingContext2D,
  shoulderX: number,
  shoulderY: number,
  shoulderRot: number,
  rawElbowBend: number,
  handMode: RealisticShapedPose['handMode'],
  data: CharacterData,
  app: CharacterAppearance,
  isBack: boolean,
  rim: { color: string; alpha: number } | null,
  handRot: number = 0
): void {
  const { upperArmLen, foreArmLen, limbOutlineWidth, innerOutlineWidth, extremityOutlineWidth } =
    REALISTIC_METRICS;
  const elbowBend = clampElbow(rawElbowBend);
  const skinTones = getWarmSkinTones(app.palette.skin);
  const skinFill = isBack ? skinTones.backBase : skinTones.base;
  const skinShadow = isBack ? skinTones.backShade : skinTones.shade;
  const skinInk = skinTones.ink;

  const sleeveBase = isBack
    ? deriveGarmentShade(data.jerseyBase, CONFIG.animation.farGarmentDarkTier)
    : data.jerseyBase;
  const sleeveShade = deriveGarmentShade(data.jerseyBase, isBack ? 2 : 1);

  ctx.save();
  ctx.translate(shoulderX, shoulderY);
  ctx.rotate(shoulderRot);

  if (renderingLinelessGame && activeLinelessContext) {
    const { spec, profile, skinTones: lSkinTones, uniformColors, isGhost } = activeLinelessContext;
    spec.drawArmAndSleeve(ctx, {
      data,
      app,
      profile,
      upperArmLen,
      foreArmLen,
      elbowBend,
      handRot,
      handMode,
      isBack,
      skinTones: lSkinTones,
      jerseyBase: uniformColors.jerseyBase,
      jerseyAccent: uniformColors.jerseyAccent,
      accessoryColor: uniformColors.accessoryColor,
      rim,
      isGhost: isGhost || renderingLinelessGhost,
    });
    ctx.restore();
    return;
  }

  // 1. Seamless shoulder joint anchor + sculpted upper arm (broader athletic male arm for male bodyType)
  const isMaleArm = app.bodyType === 'male' || data.id === 'nishikawa';
  const shHalf = isMaleArm ? 3.72 : 3.18;
  const elbHalf = isMaleArm ? 2.5 : 2.17;
  ctx.fillStyle = skinFill;
  ctx.beginPath();
  ctx.arc(0, 0, shHalf, Math.PI, 0, false); // Rounded shoulder cap seated inside torso socket
  ctx.bezierCurveTo(
    shHalf + 0.5,
    upperArmLen * 0.28,
    elbHalf + 0.3,
    upperArmLen * 0.72,
    elbHalf,
    upperArmLen
  );
  ctx.arc(0, upperArmLen, elbHalf, 0, Math.PI, false); // Rounded elbow joint cap for seamless bend
  ctx.bezierCurveTo(
    -elbHalf - 0.25,
    upperArmLen * 0.72,
    -shHalf - 0.45,
    upperArmLen * 0.28,
    -shHalf,
    0
  );
  ctx.closePath();
  ctx.fill();

  // Warm peach-terracotta shading along back edge of upper arm (never gray/blue)
  ctx.fillStyle = skinShadow;
  ctx.beginPath();
  ctx.moveTo(-shHalf, 0);
  ctx.bezierCurveTo(
    -shHalf - 0.45,
    upperArmLen * 0.28,
    -elbHalf - 0.25,
    upperArmLen * 0.72,
    -elbHalf,
    upperArmLen
  );
  ctx.lineTo(-elbHalf + 1.25, upperArmLen);
  ctx.lineTo(-0.7, 0);
  ctx.closePath();
  ctx.fill();

  if (!isBack) {
    ctx.fillStyle = skinTones.light;
    ctx.beginPath();
    ctx.moveTo(shHalf - 1.2, 1.4);
    ctx.quadraticCurveTo(shHalf + .5, 7, elbHalf - .65, upperArmLen - 2);
    ctx.quadraticCurveTo(.9, 8, shHalf - 1.2, 1.4);
    ctx.fill();
  }
  // Jersey Sleeve anchored cleanly around shoulder cap (or continuous shoulder bridge when sleeveless)
  const isSleeveless = app.outfit.sleeves === 'sleeveless';
  if (!isSleeveless) {
    const sleeveLen = app.outfit.sleeves === 'short_cap' ? 6.8 : 9.8;
    const cuffW = shHalf + 0.45;
    ctx.fillStyle = sleeveBase;
    ctx.beginPath();
    ctx.arc(0, 0, cuffW, Math.PI, 0, false);
    ctx.lineTo(cuffW - 0.2, sleeveLen);
    ctx.lineTo(-cuffW + 0.2, sleeveLen);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = sleeveShade;
    ctx.beginPath();
    ctx.moveTo(-cuffW, 0);
    ctx.lineTo(-0.4, -1.6);
    ctx.lineTo(-0.7, sleeveLen);
    ctx.lineTo(-cuffW + 0.2, sleeveLen);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = isBack ? deriveGarmentShade(data.jerseyAccent, 2) : data.jerseyAccent;
    ctx.fillRect(-cuffW + 0.2, sleeveLen - 1.4, (cuffW - 0.2) * 2, 1.4);

    ctx.strokeStyle = getInkForFill(sleeveBase);
    ctx.lineWidth = REALISTIC_METRICS.outlineWidth * 0.88;
    ctx.beginPath();
    ctx.arc(0, 0, cuffW, Math.PI, 0, false);
    ctx.lineTo(cuffW - 0.2, sleeveLen);
    ctx.lineTo(-cuffW + 0.2, sleeveLen);
    ctx.closePath();
    ctx.stroke();
  }

  // Upper-arm contour, continuous all the way up into shoulder cap
  const strokeStartY = isSleeveless ? 0 : app.outfit.sleeves === 'short_cap' ? 6.8 : 9.8;
  ctx.strokeStyle = skinInk;
  ctx.lineWidth = limbOutlineWidth;
  ctx.beginPath();
  if (isSleeveless) {
    ctx.arc(0, 0, shHalf, Math.PI, 0, false);
  }
  ctx.moveTo(-shHalf, strokeStartY);
  ctx.bezierCurveTo(
    -shHalf - 0.4,
    upperArmLen * 0.3,
    -elbHalf - 0.22,
    upperArmLen * 0.72,
    -elbHalf,
    upperArmLen
  );
  ctx.moveTo(shHalf, strokeStartY);
  ctx.bezierCurveTo(
    shHalf + 0.42,
    upperArmLen * 0.3,
    elbHalf + 0.24,
    upperArmLen * 0.72,
    elbHalf,
    upperArmLen
  );
  ctx.stroke();

  // Translate to Elbow & rotate by -elbowBend (strictly one-way forward flexion 0..145 deg)
  ctx.translate(0, upperArmLen);
  ctx.beginPath();
  ctx.arc(0,0,elbHalf,Math.PI - elbowBend,Math.PI);
  ctx.strokeStyle = skinInk;
  ctx.lineWidth = limbOutlineWidth;
  ctx.stroke();
  ctx.rotate(-elbowBend);

  // 2. Seamless Tapered Forearm (elbow -> wrist; athletic male proportions for male bodyType)
  const foreTopHalf = isMaleArm ? 2.56 : 2.18;
  const wristHalf = isMaleArm ? 1.55 : 1.36;
  const hasLongSleeveCuff = app.outfit.sleeves === 'long_cuff';
  const cuffColor = data.id === 'cn_nghiem' ? '#312a39' : data.jerseyBase;

  if (hasLongSleeveCuff) {
    const armSleeveBase = isBack
      ? deriveGarmentShade(cuffColor, CONFIG.animation.farGarmentDarkTier)
      : cuffColor;
    ctx.fillStyle = armSleeveBase;
    ctx.strokeStyle = getInkForFill(armSleeveBase);
  } else {
    ctx.fillStyle = skinFill;
    ctx.strokeStyle = skinInk;
  }

  ctx.lineWidth = limbOutlineWidth;
  ctx.beginPath();
  ctx.moveTo(-foreTopHalf, 0);
  ctx.quadraticCurveTo(-foreTopHalf - 1.35, foreArmLen * 0.29, -wristHalf, foreArmLen);
  ctx.lineTo(wristHalf, foreArmLen);
  ctx.quadraticCurveTo(foreTopHalf + 1.15, foreArmLen * 0.29, foreTopHalf, 0);
  ctx.closePath();
  ctx.fill();

  // Black-and-white horizontal striped sleeve bands for CN_Nghiem
  if (hasLongSleeveCuff && data.id === 'cn_nghiem') {
    ctx.strokeStyle = isBack ? '#121218' : '#1B1B24';
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    for (let sy = 1.6; sy < foreArmLen - 0.8; sy += 2.9) {
      const wHalf = lerp(foreTopHalf, wristHalf, sy / foreArmLen);
      ctx.moveTo(-wHalf + 0.15, sy);
      ctx.lineTo(wHalf - 0.15, sy);
    }
    ctx.stroke();
  }

  ctx.fillStyle = hasLongSleeveCuff ? deriveGarmentShade(cuffColor, 1) : skinShadow;
  ctx.beginPath();
  ctx.moveTo(-foreTopHalf, 0);
  ctx.quadraticCurveTo(-foreTopHalf - 1.35, foreArmLen * 0.29, -wristHalf, foreArmLen);
  ctx.lineTo(-wristHalf + 0.85, foreArmLen);
  ctx.lineTo(-0.6, 0);
  ctx.closePath();
  ctx.fill();

  // Stroke side contours of forearm (open at elbow & wrist for seamless flow)
  ctx.strokeStyle = hasLongSleeveCuff ? getInkForFill(cuffColor) : skinInk;
  ctx.lineWidth = limbOutlineWidth;
  ctx.beginPath();
  ctx.moveTo(-foreTopHalf, 0);
  ctx.quadraticCurveTo(-foreTopHalf - 1.35, foreArmLen * 0.29, -wristHalf, foreArmLen);
  // End the inner contour at the intersection with the upper arm.
  const crease = Math.min(4.6, foreTopHalf * Math.tan(elbowBend / 2));
  ctx.moveTo(foreTopHalf + .1 * crease, crease);
  ctx.quadraticCurveTo(foreTopHalf + 1.15, foreArmLen * .29 + crease * .4, wristHalf, foreArmLen);
  ctx.stroke();

  if (hasLongSleeveCuff && data.id === 'cn_nghiem') {
    ctx.strokeStyle = '#e1d8e2';
    ctx.lineWidth = .65;
    ctx.beginPath();
    for (let y=1; y<foreArmLen; y+=2) {
      const w = lerp(foreTopHalf,wristHalf,y/foreArmLen);
      ctx.moveTo(-w,y);
      ctx.lineTo(w,y);
    }
    ctx.stroke();
  }
  if (app.outfit.accessories.includes('wristband')) {
    ctx.fillStyle = data.accessoryColor || data.jerseyAccent;
    ctx.strokeStyle = getInkForFill(data.accessoryColor || data.jerseyAccent);
    ctx.lineWidth = innerOutlineWidth * 1.1;
    ctx.beginPath();
    ctx.roundRect(-1.95, foreArmLen - 4.5, 3.9, 3.3, 1.0);
    ctx.fill();
    ctx.stroke();

    // Nishikawa yellow wristband tiny lightning bolt insignia
    if (data.id === 'nishikawa') {
      ctx.strokeStyle = '#1C1612';
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(0.45, foreArmLen - 4.0);
      ctx.lineTo(-0.55, foreArmLen - 2.95);
      ctx.lineTo(0.3, foreArmLen - 2.95);
      ctx.lineTo(-0.45, foreArmLen - 1.75);
      ctx.stroke();
    }
  }

  // Warm 1px rim highlight on leading forearm edge
  if (ART_QUALITY.rimLight && !isBack && rim) {
    ctx.save();
    ctx.strokeStyle = renderingLinelessGame ? rim.color : '#FFF4D4';
    ctx.globalAlpha *= Math.min(0.88, rim.alpha + (renderingLinelessGame ? 0.3 : 0.18));
    ctx.lineWidth = renderingLinelessGame ? 1.25 : 0.95;
    ctx.beginPath();
    ctx.moveTo(foreTopHalf - 0.25, 1.5);
    ctx.lineTo(wristHalf - 0.12, foreArmLen - 1.5);
    ctx.stroke();
    ctx.restore();
  }

  // 3. Small Natural Rounded Hand / Fist with active wrist joint rotation (`handRot`)
  ctx.save();
  ctx.translate(0, foreArmLen);
  if (handRot !== 0) {
    ctx.rotate(handRot);
  }
  ctx.scale(1.14,1.1);
  ctx.fillStyle = skinFill;
  ctx.strokeStyle = skinInk;
  ctx.lineWidth = extremityOutlineWidth;

  switch (handMode) {
    case 'fist': {
      // Compact rounded fist with subtle thumb curl
      ctx.beginPath();
      ctx.ellipse(0.1, 1.7, 2.05, 1.95, 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(1.2, 1.3, 0.95, -Math.PI * 0.3, Math.PI * 0.7);
      ctx.stroke();
      break;
    }
    case 'flat_strike':
    case 'open_spread':
    case 'cupped_set':
    case 'relaxed':
    default: {
      const spread = handMode === 'open_spread' ? 1.15 : handMode === 'cupped_set' ? .7 : .23;
      ctx.beginPath();
      ctx.moveTo(-1.46,-.4);
      ctx.quadraticCurveTo(-2.15,1,-1.75,2.9);
      for (let i=0; i<4; i++) {
        const x = -1.72 + i * .87;
        const end = x + .42 + (i - 1.5) * spread;
        const length = (i===0 ? 4.7 : i===2 ? 6.25 : 5.65) * (handMode === 'relaxed' ? .89 : 1);
        ctx.lineTo(end-.32,length-.3);
        ctx.quadraticCurveTo(end,length+.36,end+.32,length-.3);
        ctx.lineTo(x+.88,2.9);
      }
      ctx.lineTo(2.65,2.68);
      ctx.quadraticCurveTo(3.65,2.74,3.05,1.96);
      ctx.lineTo(1.42,-.4);
      ctx.fill();
      ctx.lineWidth=.38;
      ctx.stroke();
      break;
    }
  }
  ctx.restore();

  ctx.restore();
}

/**
 * Subtle Arm Motion Smear (`ART_QUALITY.smearEnabled`):
 * Strictly max 1 soft translucent arm ghost copy at `ART_QUALITY.smearAlpha` (~0.2)
 * ONLY on active overhead swing frames (no heavy thick fan wedge).
 */
function drawArmMotionSmear(
  ctx: CanvasRenderingContext2D,
  shoulderX: number,
  shoulderY: number,
  shoulderRot: number,
  elbowBend: number,
  handMode: RealisticShapedPose['handMode'],
  poseName: PoseName,
  data: CharacterData,
  app: CharacterAppearance,
  handRot: number = 0
): void {
  if (!ART_QUALITY.smearEnabled || !isSmearSwingPose(poseName)) return;

  const armReach = REALISTIC_METRICS.upperArmLen + REALISTIC_METRICS.foreArmLen * Math.cos(elbowBend * 0.45);
  // 1. Swept translucent Arm Smear Arc (The Spike whip-snap visual)
  ctx.save();
  ctx.translate(shoulderX, shoulderY);
  const startA = shoulderRot + Math.PI * 0.5 - 0.85;
  const endA = shoulderRot + Math.PI * 0.5 + 0.08;
  ctx.strokeStyle = app.palette.accent || data.jerseyAccent || '#FFF4D4';
  ctx.globalAlpha *= ART_QUALITY.smearAlpha * 1.45;
  ctx.lineWidth = poseName === 'spike_power' || poseName === 'skill_impact' ? 6.5 : 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, armReach * 0.88, startA, endA);
  ctx.stroke();

  ctx.strokeStyle = '#FFFFFF';
  ctx.globalAlpha *= 0.72;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.arc(0, 0, armReach * 0.94, startA + 0.18, endA);
  ctx.stroke();
  ctx.restore();

  // 2. Crisp single-ghost trailing arm copy
  ctx.save();
  ctx.globalAlpha *= ART_QUALITY.smearAlpha;
  const prevLinelessGhost = renderingLinelessGhost;
  renderingLinelessGhost = true;
  try {
    drawRealisticArm(
      ctx,
      shoulderX,
      shoulderY,
      shoulderRot - 0.36,
      clampElbow(elbowBend + 0.12),
      handMode,
      data,
      app,
      false,
      null,
      handRot * 0.5
    );
  } finally {
    renderingLinelessGhost = prevLinelessGhost;
  }
  ctx.restore();
}

// ============================================================================
// Hair System: 2-3 Layers, Curved Angel Ring & Separated Sharp Pointed Locks
// ============================================================================

function drawAngelRingBand(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  angelColor: string
): void {
  ctx.save();
  ctx.fillStyle = angelColor;
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.82, cy + 0.8);
  ctx.quadraticCurveTo(cx - rx * 0.42, cy - ry * 0.95, cx - rx * 0.08, cy - ry * 0.65);
  ctx.lineTo(cx - rx * 0.16, cy + 0.4);
  ctx.quadraticCurveTo(cx - rx * 0.48, cy - ry * 0.35, cx - rx * 0.82, cy + 0.8);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.02, cy - ry * 0.82);
  ctx.lineTo(cx + rx * 0.24, cy - ry * 0.68);
  ctx.lineTo(cx + rx * 0.14, cy + 0.5);
  ctx.lineTo(cx - rx * 0.08, cy + 0.25);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx + rx * 0.32, cy - ry * 0.52);
  ctx.quadraticCurveTo(cx + rx * 0.64, cy - ry * 0.22, cx + rx * 0.84, cy + 1.1);
  ctx.quadraticCurveTo(cx + rx * 0.54, cy + 0.25, cx + rx * 0.26, cy + 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawRealisticHairBack(
  ctx: CanvasRenderingContext2D,
  neckX: number,
  neckY: number,
  headRot: number,
  delayedHair: { c0: number; c1: number; c2: number; acc: number },
  data: CharacterData,
  app: CharacterAppearance
): void {
  const { outlineWidth, extremityOutlineWidth } = REALISTIC_METRICS;
  const hairBase = app.palette.hairBase || data.jerseyAccent;
  const hairShade = app.palette.hairShade || deriveShade(hairBase, 0.78, 8);
  const hairDeepShade = deriveShade(hairShade, 0.82, 6);
  const hairLight = deriveAngelRingHighlight(hairBase, app.palette.hairLight);
  const hairInk = getInkForFill(hairBase);
  const lenMult = getHairLengthMult(app.hair.length);
  const useThreeLayers = ART_QUALITY.hairLayers >= 3;

  const c0 = delayedHair.c0;
  const c1 = delayedHair.c1;
  const c2 = delayedHair.c2;

  ctx.save();
  ctx.translate(neckX, neckY - 8.5);
  ctx.rotate(headRot * 0.5 + c0 * 0.35);
  ctx.strokeStyle = hairInk;
  ctx.lineWidth = outlineWidth;

  const style = app.hair.style;

  if (style === 'twintails') {
    const tailLen = 28 * lenMult;
    for (const side of [-1, 1] as const) {
      ctx.save();
      ctx.translate(side * 8.2, -3.5);
      ctx.rotate(side * 0.28 + c1 * 0.58 + (side === -1 ? c2 * 0.24 : -c2 * 0.14));

      ctx.fillStyle = data.accessoryColor || data.jerseyAccent;
      ctx.beginPath();
      ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = hairBase;
      ctx.beginPath();
      ctx.moveTo(-2.6, 0);
      ctx.bezierCurveTo(-5.8 * side, tailLen * 0.32, -6.4 * side, tailLen * 0.68, -4.4 * side, tailLen * 0.94);
      ctx.lineTo(-1.8 * side, tailLen * 0.76);
      ctx.lineTo(-0.4 * side, tailLen * 1.12);
      ctx.lineTo(1.2 * side, tailLen * 0.8);
      ctx.lineTo(3.4 * side, tailLen * 0.98);
      ctx.bezierCurveTo(4.8 * side, tailLen * 0.58, 3.8 * side, tailLen * 0.26, 2.4, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = hairShade;
      ctx.beginPath();
      ctx.moveTo(-1.8, 1);
      ctx.quadraticCurveTo(-3.6 * side, tailLen * 0.5, -0.4 * side, tailLen * 1.08);
      ctx.lineTo(1.2 * side, tailLen * 0.8);
      ctx.lineTo(2.8 * side, tailLen * 0.92);
      ctx.quadraticCurveTo(2.2 * side, tailLen * 0.44, 1.8, 1);
      ctx.closePath();
      ctx.fill();

      if (useThreeLayers) {
        ctx.fillStyle = hairLight;
        ctx.beginPath();
        ctx.moveTo(-1.2 * side, tailLen * 0.16);
        ctx.quadraticCurveTo(-3.9 * side, tailLen * 0.42, -2.6 * side, tailLen * 0.72);
        ctx.lineTo(-1.1 * side, tailLen * 0.58);
        ctx.quadraticCurveTo(-2.1 * side, tailLen * 0.36, -0.4 * side, tailLen * 0.18);
        ctx.closePath();
        ctx.fill();
      }

      ctx.strokeStyle = hairInk;
      ctx.lineWidth = extremityOutlineWidth;
      ctx.beginPath();
      ctx.moveTo(-2.6, 0);
      ctx.bezierCurveTo(-5.8 * side, tailLen * 0.32, -6.4 * side, tailLen * 0.68, -4.4 * side, tailLen * 0.94);
      ctx.lineTo(-1.8 * side, tailLen * 0.76);
      ctx.lineTo(-0.4 * side, tailLen * 1.12);
      ctx.lineTo(1.2 * side, tailLen * 0.8);
      ctx.lineTo(3.4 * side, tailLen * 0.98);
      ctx.bezierCurveTo(4.8 * side, tailLen * 0.58, 3.8 * side, tailLen * 0.26, 2.4, 0);
      ctx.stroke();

      ctx.restore();
    }
  } else if (style === 'ponytail') {
    const tailLen = 26 * lenMult;
    const isHigh = app.hair.ponytail?.side !== 'back';
    ctx.save();
    ctx.translate(-5.8, isHigh ? -5.8 : 1.0);
    ctx.rotate(0.28 + c1 * 0.64 + c2 * 0.34);

    ctx.fillStyle = data.accessoryColor || data.jerseyAccent;
    ctx.beginPath();
    ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = hairBase;
    ctx.beginPath();
    ctx.moveTo(-2.4, -1.6);
    ctx.bezierCurveTo(-11.2, tailLen * 0.18, -14.8, tailLen * 0.58, -12.4, tailLen * 0.92);
    ctx.lineTo(-8.2, tailLen * 0.74);
    ctx.lineTo(-7.2, tailLen * 1.14);
    ctx.lineTo(-3.8, tailLen * 0.82);
    ctx.lineTo(-1.8, tailLen * 1.06);
    ctx.lineTo(0.4, tailLen * 0.76);
    ctx.lineTo(2.4, tailLen * 0.92);
    ctx.bezierCurveTo(4.2, tailLen * 0.52, 3.4, tailLen * 0.2, 2.2, 0.8);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = hairShade;
    ctx.beginPath();
    ctx.moveTo(-1.2, 0.4);
    ctx.quadraticCurveTo(-5.8, tailLen * 0.48, -7.2, tailLen * 1.12);
    ctx.lineTo(-3.8, tailLen * 0.82);
    ctx.lineTo(-1.8, tailLen * 1.05);
    ctx.lineTo(0.4, tailLen * 0.76);
    ctx.lineTo(2.4, tailLen * 0.91);
    ctx.quadraticCurveTo(3.2, tailLen * 0.46, 2.0, 0.8);
    ctx.closePath();
    ctx.fill();

    if (useThreeLayers) {
      ctx.fillStyle = hairLight;
      ctx.beginPath();
      ctx.moveTo(-3.2, tailLen * 0.12);
      ctx.quadraticCurveTo(-10.4, tailLen * 0.36, -9.6, tailLen * 0.68);
      ctx.lineTo(-6.8, tailLen * 0.54);
      ctx.quadraticCurveTo(-7.2, tailLen * 0.3, -2.0, tailLen * 0.14);
      ctx.closePath();
      ctx.fill();
    }

    ctx.strokeStyle = hairInk;
    ctx.lineWidth = extremityOutlineWidth;
    ctx.beginPath();
    ctx.moveTo(-2.4, -1.6);
    ctx.bezierCurveTo(-11.2, tailLen * 0.18, -14.8, tailLen * 0.58, -12.4, tailLen * 0.92);
    ctx.lineTo(-8.2, tailLen * 0.74);
    ctx.lineTo(-7.2, tailLen * 1.14);
    ctx.lineTo(-3.8, tailLen * 0.82);
    ctx.lineTo(-1.8, tailLen * 1.06);
    ctx.lineTo(0.4, tailLen * 0.76);
    ctx.lineTo(2.4, tailLen * 0.92);
    ctx.bezierCurveTo(4.2, tailLen * 0.52, 3.4, tailLen * 0.2, 2.2, 0.8);
    ctx.stroke();

    ctx.restore();
  } else if (style === 'high_bun' || style === 'double_bun') {
    const offsets = style === 'double_bun' ? [-6.8, 6.8] : [-4.8];
    for (const bx of offsets) {
      ctx.save();
      ctx.translate(bx, -9.8);
      ctx.rotate(c1 * 0.24);

      ctx.fillStyle = hairBase;
      ctx.beginPath();
      ctx.arc(0, 0, 5.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = hairShade;
      ctx.beginPath();
      ctx.arc(0, 0.8, 4.9, 0.15, Math.PI - 0.15);
      ctx.fill();

      if (useThreeLayers) {
        ctx.fillStyle = hairLight;
        ctx.beginPath();
        ctx.ellipse(-0.6, -2.2, 3.1, 1.35, -0.18, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = hairInk;
      ctx.lineWidth = outlineWidth;
      ctx.beginPath();
      ctx.arc(0, 0, 5.4, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = hairBase;
      ctx.lineWidth = extremityOutlineWidth;
      ctx.beginPath();
      ctx.moveTo(-2.2, 3.6);
      ctx.quadraticCurveTo(-5.6, 8.4, -6.8, 12.6);
      ctx.lineTo(-2.6, 8.8);
      ctx.lineTo(-1.4, 13.4);
      ctx.quadraticCurveTo(0.6, 8.6, 1.4, 3.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }
  } else if (style === 'side_braid') {
    const braidLen = 25 * lenMult;
    ctx.save();
    ctx.translate(-5.2, 0);
    ctx.rotate(0.16 + c1 * 0.45);
    const segments = 5;
    const segH = (braidLen * 0.72) / segments;
    for (let i = 0; i < segments; i++) {
      const sy = i * segH;
      const r = 3.8 - i * 0.34;
      ctx.fillStyle = i % 2 === 0 ? hairBase : hairShade;
      ctx.strokeStyle = hairInk;
      ctx.lineWidth = outlineWidth * 0.85;
      ctx.beginPath();
      ctx.ellipse(-i * 0.75, sy + segH * 0.5, r, segH * 0.68, 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (useThreeLayers && i % 2 === 0) {
        ctx.fillStyle = hairLight;
        ctx.beginPath();
        ctx.ellipse(-i * 0.75 - 0.8, sy + segH * 0.38, r * 0.45, segH * 0.25, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const tipX = -segments * 0.75;
    const tipY = braidLen * 0.74;
    ctx.fillStyle = data.accessoryColor || data.jerseyAccent;
    ctx.beginPath();
    ctx.arc(tipX, tipY, 2.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = hairBase;
    ctx.strokeStyle = hairInk;
    ctx.lineWidth = extremityOutlineWidth;
    ctx.beginPath();
    ctx.moveTo(tipX - 2.0, tipY + 0.5);
    ctx.lineTo(tipX - 4.8, tipY + 7.5);
    ctx.lineTo(tipX - 1.6, tipY + 5.2);
    ctx.lineTo(tipX - 0.6, tipY + 9.6);
    ctx.lineTo(tipX + 1.0, tipY + 5.4);
    ctx.lineTo(tipX + 3.2, tipY + 7.8);
    ctx.lineTo(tipX + 2.0, tipY + 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  } else if (app.bodyType === 'male' || data.id === 'nishikawa') {
    // Clean cropped male nape back hair (no feminine hanging locks below neck)
    ctx.fillStyle = hairBase;
    ctx.beginPath();
    ctx.moveTo(-8.4, -4.2);
    ctx.quadraticCurveTo(-9.6, 0.5, -7.2, 3.6);
    ctx.lineTo(-3.4, 2.2);
    ctx.lineTo(-1.0, 4.0);
    ctx.lineTo(2.4, 2.4);
    ctx.lineTo(6.6, 3.4);
    ctx.quadraticCurveTo(8.4, 0.2, 7.8, -4.2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = hairShade;
    ctx.beginPath();
    ctx.moveTo(-7.2, -0.2);
    ctx.lineTo(-7.2, 3.6);
    ctx.lineTo(-3.4, 2.2);
    ctx.lineTo(-1.0, 4.0);
    ctx.lineTo(2.4, 2.4);
    ctx.lineTo(6.6, 3.4);
    ctx.lineTo(6.8, -0.4);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = hairInk;
    ctx.lineWidth = extremityOutlineWidth;
    ctx.beginPath();
    ctx.moveTo(-8.4, -4.2);
    ctx.quadraticCurveTo(-9.6, 0.5, -7.2, 3.6);
    ctx.lineTo(-3.4, 2.2);
    ctx.lineTo(-1.0, 4.0);
    ctx.lineTo(2.4, 2.4);
    ctx.lineTo(6.6, 3.4);
    ctx.quadraticCurveTo(8.4, 0.2, 7.8, -4.2);
    ctx.stroke();
  } else {
    const dropLen =
      style === 'pixie_short'
        ? 10.5
        : style === 'bob'
          ? 16.5
          : style === 'wolf_cut'
            ? app.hair.length === 'short'
              ? 13.5
              : 23.0
            : 29.0 * lenMult;
    const flare =
      style === 'curly_waves' ? 14.2 : style === 'wolf_cut' ? 13.0 : style === 'bob' ? 10.6 : 11.8;
    const tailShift = c1 * 7.8 + c2 * 4.6;

    ctx.fillStyle = hairBase;
    ctx.beginPath();
    ctx.moveTo(-8.2, -3.5);
    if (style === 'wolf_cut') {
      ctx.lineTo(-11.8, dropLen * 0.28);
      ctx.lineTo(-9.2, dropLen * 0.34);
      ctx.lineTo(-13.4 - tailShift * 0.3, dropLen * 0.62);
      ctx.lineTo(-10.2 - tailShift * 0.4, dropLen * 0.66);
    }
    ctx.bezierCurveTo(
      -flare - 1.5,
      dropLen * 0.42,
      -flare - tailShift * 0.65,
      dropLen * 0.74,
      -flare * 0.92 - tailShift,
      dropLen * 0.94
    );
    ctx.lineTo(-flare * 0.62 - tailShift * 0.85, dropLen * 0.75);
    ctx.lineTo(-flare * 0.44 - tailShift * 0.92, dropLen * 1.08);
    ctx.lineTo(-flare * 0.16 - tailShift * 0.78, dropLen * 0.78);
    ctx.lineTo(0.0 - tailShift * 0.85, dropLen * 1.14);
    ctx.lineTo(flare * 0.22 - tailShift * 0.72, dropLen * 0.78);
    ctx.lineTo(flare * 0.48 - tailShift * 0.78, dropLen * 1.05);
    ctx.lineTo(flare * 0.66 - tailShift * 0.64, dropLen * 0.74);
    ctx.lineTo(flare * 0.88 - tailShift * 0.68, dropLen * 0.92);
    ctx.bezierCurveTo(
      flare * 0.95 - tailShift * 0.38,
      dropLen * 0.62,
      flare * 0.82,
      dropLen * 0.28,
      7.8,
      -3.5
    );
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = hairShade;
    ctx.beginPath();
    ctx.moveTo(-5.8, -1.0);
    ctx.quadraticCurveTo(
      -flare * 0.68 - tailShift * 0.5,
      dropLen * 0.52,
      -flare * 0.44 - tailShift * 0.92,
      dropLen * 1.06
    );
    ctx.lineTo(-flare * 0.16 - tailShift * 0.78, dropLen * 0.78);
    ctx.lineTo(0.0 - tailShift * 0.85, dropLen * 1.12);
    ctx.lineTo(flare * 0.22 - tailShift * 0.72, dropLen * 0.78);
    ctx.lineTo(flare * 0.48 - tailShift * 0.78, dropLen * 1.03);
    ctx.quadraticCurveTo(flare * 0.42 - tailShift * 0.3, dropLen * 0.44, 5.2, -1.0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = hairDeepShade;
    ctx.beginPath();
    ctx.moveTo(-4.0, 0);
    ctx.lineTo(4.0, 0);
    ctx.lineTo(2.4 - tailShift * 0.35, dropLen * 0.55);
    ctx.lineTo(-2.6 - tailShift * 0.35, dropLen * 0.55);
    ctx.closePath();
    ctx.fill();

    if (useThreeLayers && dropLen > 12) {
      ctx.fillStyle = hairLight;
      ctx.beginPath();
      ctx.moveTo(-6.2, dropLen * 0.18);
      ctx.quadraticCurveTo(
        -flare * 0.78 - tailShift * 0.35,
        dropLen * 0.46,
        -flare * 0.66 - tailShift * 0.65,
        dropLen * 0.74
      );
      ctx.lineTo(-flare * 0.48 - tailShift * 0.55, dropLen * 0.6);
      ctx.quadraticCurveTo(-flare * 0.52 - tailShift * 0.25, dropLen * 0.36, -4.4, dropLen * 0.18);
      ctx.closePath();
      ctx.fill();
    }

    ctx.strokeStyle = hairInk;
    ctx.lineWidth = extremityOutlineWidth;
    ctx.beginPath();
    ctx.moveTo(-8.2, -3.5);
    if (style === 'wolf_cut') {
      ctx.lineTo(-11.8, dropLen * 0.28);
      ctx.lineTo(-9.2, dropLen * 0.34);
      ctx.lineTo(-13.4 - tailShift * 0.3, dropLen * 0.62);
      ctx.lineTo(-10.2 - tailShift * 0.4, dropLen * 0.66);
    }
    ctx.bezierCurveTo(
      -flare - 1.5,
      dropLen * 0.42,
      -flare - tailShift * 0.65,
      dropLen * 0.74,
      -flare * 0.92 - tailShift,
      dropLen * 0.94
    );
    ctx.lineTo(-flare * 0.62 - tailShift * 0.85, dropLen * 0.75);
    ctx.lineTo(-flare * 0.44 - tailShift * 0.92, dropLen * 1.08);
    ctx.lineTo(-flare * 0.16 - tailShift * 0.78, dropLen * 0.78);
    ctx.lineTo(0.0 - tailShift * 0.85, dropLen * 1.14);
    ctx.lineTo(flare * 0.22 - tailShift * 0.72, dropLen * 0.78);
    ctx.lineTo(flare * 0.48 - tailShift * 0.78, dropLen * 1.05);
    ctx.lineTo(flare * 0.66 - tailShift * 0.64, dropLen * 0.74);
    ctx.lineTo(flare * 0.88 - tailShift * 0.68, dropLen * 0.92);
    ctx.bezierCurveTo(
      flare * 0.95 - tailShift * 0.38,
      dropLen * 0.62,
      flare * 0.82,
      dropLen * 0.28,
      7.8,
      -3.5
    );
    ctx.stroke();
  }

  ctx.restore();
}

// ============================================================================
// Face Drawing: Faceless In-Match ('game') vs Detailed Bust-Up ('portrait')
// ============================================================================

function drawPortraitDetailedFace(
  ctx: CanvasRenderingContext2D,
  expression: CharacterRig['expression'],
  isBlinking: boolean,
  eyeShape: EyeShape,
  lashes: LashStyle,
  eyebrows: EyebrowStyle,
  app: CharacterAppearance
): void {
  const eyeColor = app.palette.eye || '#3A5070';
  const eyeInk = getInkForFill(eyeColor);
  const hairInk = getInkForFill(app.palette.hairBase);
  const skinTones = getWarmSkinTones(app.palette.skin);
  const isMaleFace = app.bodyType === 'male' || app.id === 'nishikawa';

  // Omit feminine cheek blush on male characters
  if (!isMaleFace) {
    ctx.save();
    ctx.fillStyle = 'rgba(244, 132, 118, 0.28)';
    ctx.beginPath();
    ctx.ellipse(-3.6, -6.2, 2.1, 1.05, -0.1, 0, Math.PI * 2);
    ctx.ellipse(5.8, -6.2, 2.2, 1.1, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const eyePositions = [
    { x: -1.8, y: -8.3, scale: 0.9, side: -1 as const },
    { x: 4.1, y: -8.3, scale: 1.02, side: 1 as const },
  ];

  for (const pos of eyePositions) {
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(pos.scale, pos.scale);

    if (isBlinking || expression === 'happy') {
      ctx.strokeStyle = eyeInk;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      if (expression === 'happy') {
        ctx.arc(0, 0.5, 1.85, Math.PI * 1.1, Math.PI * 1.9);
      } else {
        ctx.moveTo(-1.8, 0.2);
        ctx.quadraticCurveTo(0, 0.85, 1.8, 0.2);
      }
      ctx.stroke();
    } else {
      const rx =
        eyeShape === 'bright_round' || eyeShape === 'sparkle_wide'
          ? 1.75
          : eyeShape === 'gentle_droop'
            ? 1.7
            : 1.65;
      const ry = isMaleFace
        ? expression === 'shocked'
          ? 1.75
          : 1.32
        : expression === 'shocked'
          ? 2.2
          : eyeShape === 'bright_round' || eyeShape === 'sparkle_wide'
            ? 2.05
            : eyeShape === 'sharp_cat' || eyeShape === 'cool_almond'
              ? 1.55
              : 1.8;

      ctx.fillStyle = '#FFFDF9';
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = eyeColor;
      ctx.beginPath();
      ctx.ellipse(0.15, 0.1, rx * (isMaleFace ? 0.68 : 0.78), ry * 0.84, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = deriveShade(eyeColor, 0.56, 4);
      ctx.beginPath();
      ctx.ellipse(0.15, -0.35, rx * 0.68, ry * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = deriveAngelRingHighlight(eyeColor);
      ctx.beginPath();
      ctx.arc(0.15, 0.42, rx * 0.44, 0.15, Math.PI - 0.15);
      ctx.fill();

      ctx.fillStyle = eyeInk;
      ctx.beginPath();
      ctx.ellipse(0.15, 0.12, rx * 0.34, ry * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-0.38, -0.45, isMaleFace ? 0.46 : 0.62, 0, Math.PI * 2);
      if (!isMaleFace) {
        ctx.arc(0.58, 0.55, 0.3, 0, Math.PI * 2);
      }
      ctx.fill();

      const lashTilt = isMaleFace
        ? -0.22
        : eyeShape === 'sharp_cat'
          ? -0.35
          : eyeShape === 'gentle_droop'
            ? 0.25
            : -0.1;
      ctx.strokeStyle = isMaleFace ? '#2A2018' : eyeInk;
      ctx.lineWidth = isMaleFace
        ? 1.45
        : lashes === 'winged' || lashes === 'bold' || lashes === 'long_sweep'
          ? 1.55
          : 1.3;
      ctx.beginPath();
      ctx.moveTo(-rx - 0.2, -ry * 0.42 - lashTilt * pos.side);
      ctx.quadraticCurveTo(0, -ry - (isMaleFace ? 0.22 : 0.4), rx + 0.3, -ry * 0.32 + lashTilt * pos.side);
      ctx.stroke();

      if (!isMaleFace && (lashes === 'winged' || lashes === 'long_sweep')) {
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(rx * pos.side, -ry * 0.38);
        ctx.lineTo((rx + 0.95) * pos.side, -ry * 0.85);
        ctx.stroke();
      }
    }

    const browSlope = isMaleFace
      ? -0.48 * pos.side
      : expression === 'determined' || expression === 'effort' || eyebrows === 'sharp_angled'
        ? -0.55 * pos.side
        : eyebrows === 'soft_straight'
          ? 0.22 * pos.side
          : -0.18 * pos.side;
    ctx.strokeStyle = hairInk;
    ctx.lineWidth = isMaleFace ? 1.85 : eyebrows === 'thick_sport' ? 1.5 : 1.1;
    ctx.beginPath();
    ctx.moveTo(-1.8, -2.55 - browSlope);
    ctx.quadraticCurveTo(0, isMaleFace ? -2.95 : -3.1, 1.8, -2.55 + browSlope);
    ctx.stroke();

    ctx.restore();
  }

  ctx.fillStyle = skinTones.deepShade;
  ctx.beginPath();
  ctx.moveTo(2.4, -7.2);
  ctx.lineTo(3.1, -5.8);
  ctx.lineTo(2.2, -5.6);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = skinTones.ink;
  ctx.lineWidth = 1.1;
  if (expression === 'happy') {
    ctx.fillStyle = '#E57A7A';
    ctx.beginPath();
    ctx.arc(1.5, -3.7, 1.4, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (expression === 'effort' || expression === 'shocked') {
    ctx.fillStyle = '#C65B63';
    ctx.beginPath();
    ctx.ellipse(1.6, -3.5, 1.15, 1.35, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(0.3, -3.4);
    ctx.quadraticCurveTo(1.5, -3.1, 2.7, -3.5);
    ctx.stroke();
  }
}

/**
 * Draws a pleated surgical / streetwear face mask over the nose and lower jaw,
 * with ear loop straps extending to the ear.
 */
function drawRealisticFaceMask(
  ctx: CanvasRenderingContext2D,
  maskStyle: NonNullable<CharacterAppearance['faceMask']>
): void {
  const { headRx, innerOutlineWidth } = REALISTIC_METRICS;
  const isBlack = maskStyle === 'black';
  const maskBase = isBlack ? '#21232C' : '#F8FAFC';
  const maskShade = isBlack ? '#13151B' : '#E2E8F0';
  const maskCrease = isBlack ? '#343846' : '#CBD5E1';
  const maskInk = isBlack ? '#0E0F14' : '#64748B';

  ctx.save();
  // Ear loop straps toward left ear (-headRx + 0.4, -7.6)
  ctx.strokeStyle = maskInk;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(-headRx + 1.0, -7.8);
  ctx.lineTo(-4.4, -6.2);
  ctx.moveTo(-headRx + 1.0, -6.2);
  ctx.lineTo(-4.0, -2.4);
  ctx.stroke();

  // Main contoured mask body covering nose bridge down to chin
  ctx.fillStyle = maskBase;
  ctx.strokeStyle = maskInk;
  ctx.lineWidth = innerOutlineWidth * 1.15;
  ctx.beginPath();
  ctx.moveTo(-4.6, -6.0);
  ctx.quadraticCurveTo(1.6, -7.8, 6.6, -5.6);
  ctx.lineTo(5.8, -1.6);
  ctx.quadraticCurveTo(1.4, 0.3, -4.2, -1.8);
  ctx.closePath();
  ctx.fill();

  // Cel shadow along left/lower jaw contour of mask
  ctx.fillStyle = maskShade;
  ctx.beginPath();
  ctx.moveTo(-4.6, -6.0);
  ctx.lineTo(-1.0, -6.2);
  ctx.lineTo(-0.4, -0.6);
  ctx.quadraticCurveTo(-2.6, -0.9, -4.2, -1.8);
  ctx.closePath();
  ctx.fill();

  // Outer mask outline
  ctx.beginPath();
  ctx.moveTo(-4.6, -6.0);
  ctx.quadraticCurveTo(1.6, -7.8, 6.6, -5.6);
  ctx.lineTo(5.8, -1.6);
  ctx.quadraticCurveTo(1.4, 0.3, -4.2, -1.8);
  ctx.closePath();
  ctx.stroke();

  // Subtle horizontal pleats & center nose bridge seam
  ctx.strokeStyle = maskCrease;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(-3.4, -4.6);
  ctx.quadraticCurveTo(1.4, -5.3, 5.6, -4.4);
  ctx.moveTo(-3.1, -3.1);
  ctx.quadraticCurveTo(1.4, -3.7, 5.2, -2.9);
  ctx.stroke();
  ctx.restore();
}

function drawRealisticBangs(
  ctx: CanvasRenderingContext2D,
  bangs: BangsStyle,
  data: CharacterData,
  app: CharacterAppearance,
  liftRevealBangs: boolean = false
): void {
  const { headRx, headRy, outlineWidth, innerOutlineWidth, extremityOutlineWidth } =
    REALISTIC_METRICS;
  const hairBase = app.palette.hairBase || data.jerseyAccent;
  const hairShade = app.palette.hairShade || deriveShade(hairBase, 0.78, 8);
  const angelColor = deriveAngelRingHighlight(hairBase, app.palette.hairLight);
  const hairInk = getInkForFill(hairBase);
  const useThreeLayers = ART_QUALITY.hairLayers >= 3;
  const isMaleHair = app.bodyType === 'male' || data.id === 'nishikawa';

  ctx.save();
  ctx.fillStyle = hairBase;
  ctx.strokeStyle = hairInk;
  ctx.lineWidth = outlineWidth;

  if (isMaleHair) {
    // Sleek layered short men's hairstyle hugging skull contour
    ctx.beginPath();
    ctx.moveTo(-headRx - 1.1, -8.8);
    ctx.bezierCurveTo(-headRx - 1.9, -17.2, -5.8, -22.2, 0.2, -22.2);
    ctx.bezierCurveTo(6.4, -22.2, headRx + 1.6, -17.6, headRx + 0.8, -10.2);
    ctx.lineTo(headRx + 0.1, -8.2);
    ctx.lineTo(headRx - 1.0, -10.4);
    ctx.quadraticCurveTo(0.8, -14.6, -headRx + 1.2, -9.8);
    ctx.lineTo(-headRx - 0.6, -6.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-headRx - 1.1, -8.5);
    ctx.bezierCurveTo(-headRx - 1.4, -17.5, -3.6, -21.2, 0.5, -21.2);
    ctx.bezierCurveTo(5.6, -21.2, headRx + 1.4, -17.4, headRx + 1.1, -8.5);
    ctx.lineTo(headRx + 1.5, -3.4);
    ctx.lineTo(headRx - 0.6, -6.8);
    ctx.quadraticCurveTo(0.5, liftRevealBangs ? -15.6 : -13.6, -headRx + 0.8, -6.6);
    ctx.lineTo(-headRx - 1.5, -2.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = hairBase;
  ctx.lineWidth = extremityOutlineWidth;
  ctx.beginPath();

  if (isMaleHair) {
    // Swept short athletic male fringe keeping eyes & thick brows crisp and unobstructed
    ctx.moveTo(-headRx + 0.2, -15.4);
    ctx.quadraticCurveTo(-5.8, -11.4, -4.4, -9.8);
    ctx.lineTo(-2.6, -12.4);
    ctx.quadraticCurveTo(-0.4, -10.2, 1.2, -9.2);
    ctx.lineTo(2.4, -12.6);
    ctx.quadraticCurveTo(4.8, -10.4, 6.2, -9.6);
    ctx.lineTo(7.4, -12.0);
    ctx.lineTo(headRx + 0.4, -10.6);
    ctx.lineTo(headRx + 0.2, -15.4);
    ctx.closePath();
  } else if (liftRevealBangs) {
    // Parted hero bangs swept softly to the sides so both eyes & brows remain completely clear on reveals
    ctx.moveTo(-headRx + 0.1, -15.2);
    ctx.quadraticCurveTo(-7.2, -10.8, -6.6, -6.2);
    ctx.lineTo(-4.6, -10.6);
    ctx.quadraticCurveTo(-2.6, -12.6, -0.8, -11.4);
    ctx.lineTo(1.2, -14.8);
    ctx.lineTo(3.2, -11.2);
    ctx.quadraticCurveTo(5.2, -12.6, 6.4, -10.4);
    ctx.lineTo(8.0, -6.4);
    ctx.quadraticCurveTo(8.2, -11.6, headRx + 0.2, -15.2);
    ctx.closePath();
  } else {
    switch (bangs) {
      case 'blunt_hime': {
        ctx.moveTo(-headRx + 0.2, -14.8);
        ctx.lineTo(-headRx + 0.1, -2.2);
        ctx.lineTo(-headRx + 2.0, -3.8);
        ctx.lineTo(-headRx + 2.2, -10.8);
        ctx.lineTo(-3.4, -10.4);
        ctx.lineTo(-2.4, -11.6);
        ctx.lineTo(-0.8, -10.3);
        ctx.lineTo(0.2, -11.6);
        ctx.lineTo(1.8, -10.3);
        ctx.lineTo(2.8, -11.6);
        ctx.lineTo(4.6, -10.4);
        ctx.lineTo(headRx - 1.6, -10.8);
        ctx.lineTo(headRx - 1.2, -4.0);
        ctx.lineTo(headRx + 0.4, -2.6);
        ctx.lineTo(headRx + 0.2, -14.8);
        ctx.closePath();
        break;
      }
      case 'spiky_sport': {
        ctx.moveTo(-headRx + 0.2, -14.6);
        ctx.lineTo(-5.8, -8.8);
        ctx.lineTo(-3.8, -12.4);
        ctx.lineTo(-1.8, -8.2);
        ctx.lineTo(-0.2, -12.6);
        ctx.lineTo(1.6, -8.0);
        ctx.lineTo(3.2, -12.4);
        ctx.lineTo(5.0, -8.6);
        ctx.lineTo(6.2, -11.8);
        ctx.lineTo(7.8, -9.2);
        ctx.lineTo(headRx + 0.2, -14.6);
        ctx.closePath();
        break;
      }
      case 'split_part':
      case 'curtain': {
        ctx.moveTo(-headRx, -15.0);
        ctx.quadraticCurveTo(-6.4, -9.8, -7.2, -5.8);
        ctx.lineTo(-4.8, -8.8);
        ctx.quadraticCurveTo(-3.2, -10.2, -2.2, -8.4);
        ctx.lineTo(-0.2, -13.8);
        ctx.lineTo(2.2, -8.4);
        ctx.quadraticCurveTo(3.8, -10.2, 4.8, -8.8);
        ctx.lineTo(7.4, -6.0);
        ctx.quadraticCurveTo(7.8, -11.2, headRx, -15.0);
        ctx.closePath();
        break;
      }
      case 'swept_side': {
        ctx.moveTo(-headRx, -14.8);
        ctx.quadraticCurveTo(-4.6, -11.4, -3.2, -8.6);
        ctx.lineTo(-1.8, -11.2);
        ctx.quadraticCurveTo(0.4, -10.2, 1.4, -8.2);
        ctx.lineTo(2.4, -11.0);
        ctx.quadraticCurveTo(4.4, -9.8, 5.4, -7.8);
        ctx.lineTo(6.2, -10.4);
        ctx.lineTo(8.0, -7.4);
        ctx.lineTo(headRx + 0.2, -14.8);
        ctx.closePath();
        break;
      }
      case 'feathered':
      default: {
        ctx.moveTo(-headRx + 0.2, -14.8);
        ctx.lineTo(-6.2, -8.8);
        ctx.lineTo(-4.4, -11.8);
        ctx.lineTo(-2.6, -8.4);
        ctx.lineTo(-1.0, -11.9);
        ctx.lineTo(0.8, -8.2);
        ctx.lineTo(2.4, -11.8);
        ctx.lineTo(4.2, -8.5);
        ctx.lineTo(5.6, -11.4);
        ctx.lineTo(7.2, -9.0);
        ctx.lineTo(headRx + 0.2, -14.8);
        ctx.closePath();
        break;
      }
    }
  }
  ctx.fill();

  const shadeLift = liftRevealBangs ? -2.4 : 0;
  ctx.fillStyle = hairShade;
  ctx.beginPath();
  ctx.moveTo(-headRx + 1.0, -11.8 + shadeLift * 0.5);
  ctx.lineTo(-4.8, -9.0 + shadeLift);
  ctx.lineTo(-2.6, -10.8 + shadeLift);
  ctx.lineTo(0.6, -8.6 + shadeLift);
  ctx.lineTo(3.2, -10.8 + shadeLift);
  ctx.lineTo(5.8, -8.9 + shadeLift);
  ctx.lineTo(headRx - 0.8, -11.8 + shadeLift * 0.5);
  ctx.quadraticCurveTo(0.5, -10.4 + shadeLift, -headRx + 1.0, -11.8 + shadeLift * 0.5);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = hairInk;
  ctx.lineWidth = extremityOutlineWidth;
  ctx.stroke();

  ctx.lineWidth = innerOutlineWidth;
  ctx.beginPath();
  ctx.moveTo(-3.2, -14.4);
  ctx.lineTo(-2.4, -10.2);
  ctx.moveTo(0.6, -14.8);
  ctx.lineTo(0.8, -9.6);
  ctx.moveTo(4.0, -14.2);
  ctx.lineTo(4.4, -10.0);
  ctx.stroke();

  if (useThreeLayers) {
    drawAngelRingBand(ctx, 0.4, -15.4, headRx * 0.74, headRy * 0.26, angelColor);
  }

  if (ART_QUALITY.rimLight) {
    ctx.save();
    ctx.strokeStyle = '#FFF5D6';
    ctx.globalAlpha *= 0.72;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.arc(0.5, -11.2, headRx + 0.4, -Math.PI * 0.72, -Math.PI * 0.18);
    ctx.stroke();
    ctx.restore();
  }

  // Male subtle swept athletic top-back feather tuft (low profile, hugs rounded head contour)
  if (isMaleHair) {
    ctx.fillStyle = hairBase;
    ctx.strokeStyle = hairInk;
    ctx.lineWidth = innerOutlineWidth * 1.15;
    ctx.beginPath();
    ctx.moveTo(-5.2, -20.2);
    ctx.quadraticCurveTo(-7.8, -22.2, -9.4, -20.6);
    ctx.quadraticCurveTo(-7.0, -19.2, -5.0, -18.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-1.4, -21.8);
    ctx.quadraticCurveTo(-3.4, -24.0, -5.6, -23.0);
    ctx.quadraticCurveTo(-2.8, -21.0, -0.4, -20.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crown highlight sweep
    ctx.fillStyle = app.palette.hairLight || '#FFE28A';
    ctx.beginPath();
    ctx.ellipse(1.2, -18.8, 4.6, 1.5, -0.14, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawRealisticHeadAccessories(
  ctx: CanvasRenderingContext2D,
  accessories: AccessoryType[],
  data: CharacterData,
  app: CharacterAppearance
): void {
  const { headRx, innerOutlineWidth } = REALISTIC_METRICS;
  const accColor = data.accessoryColor || app.palette.accent || data.jerseyAccent;
  const accShade = deriveGarmentShade(accColor, 1);
  const accInk = getInkForFill(accColor);

  ctx.save();
  ctx.strokeStyle = accInk;
  ctx.lineWidth = innerOutlineWidth * 1.35;

  // Plush Cat Ears accessory (e.g., CN_Nghiem's black cat ears with neon-pink inner triangles)
  if (app.catEars) {
    const earBase = typeof app.catEars === 'object' && app.catEars !== null && 'baseColor' in app.catEars ? (app.catEars as any).baseColor : '#1A1A1F';
    const earInner = typeof app.catEars === 'object' && app.catEars !== null && 'innerColor' in app.catEars ? (app.catEars as any).innerColor : '#FF7EB6';
    const earInk = getInkForFill(earBase);

    const drawSingleCatEar = (cx: number, cy: number, tiltRad: number, scale: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tiltRad);
      ctx.scale(scale, scale);

      // Outer plush cat ear
      ctx.fillStyle = earBase;
      ctx.strokeStyle = earInk;
      ctx.lineWidth = innerOutlineWidth * 1.25;
      ctx.beginPath();
      ctx.moveTo(-3.6, 1.2);
      ctx.quadraticCurveTo(-2.2, -4.4, 0.0, -6.4);
      ctx.quadraticCurveTo(2.4, -4.2, 3.6, 1.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner pink triangle
      ctx.fillStyle = earInner;
      ctx.beginPath();
      ctx.moveTo(-2.1, 0.6);
      ctx.quadraticCurveTo(-1.2, -2.8, 0.0, -4.3);
      ctx.quadraticCurveTo(1.3, -2.7, 2.1, 0.6);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    };

    drawSingleCatEar(-4.8, -19.2, -0.34, 0.96);
    drawSingleCatEar(5.2, -19.0, 0.36, 1.0);
  }

  if (accessories.includes('headband') || accessories.includes('visor_band')) {
    ctx.fillStyle = accColor;
    ctx.beginPath();
    ctx.moveTo(-headRx - 0.8, -14.0);
    ctx.quadraticCurveTo(0.5, -17.6, headRx + 0.8, -13.6);
    ctx.lineTo(headRx + 0.6, -16.1);
    ctx.quadraticCurveTo(0.5, -20.1, -headRx - 0.6, -16.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFFDF5';
    ctx.beginPath();
    ctx.ellipse(1.2, -16.2, 3.2, 0.55, 0.05, 0, Math.PI * 2);
    ctx.fill();
  }

  if (accessories.includes('ribbon') || accessories.includes('hair_bow')) {
    ctx.fillStyle = accColor;
    ctx.save();
    ctx.translate(-headRx + 0.4, -16.0);
    ctx.rotate(-0.22);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-5.0, -3.0);
    ctx.lineTo(-4.4, 2.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(4.8, -2.6);
    ctx.lineTo(4.2, 2.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = accShade;
    ctx.beginPath();
    ctx.arc(0, 0, 1.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  if (accessories.includes('hairpin') || accessories.includes('star_clip')) {
    ctx.fillStyle = accColor;
    ctx.save();
    ctx.translate(headRx - 1.6, -13.8);
    ctx.rotate(0.2);
    ctx.beginPath();
    ctx.roundRect(-3.0, -1.1, 5.4, 2.1, 0.8);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  if (accessories.includes('glasses')) {
    ctx.strokeStyle = '#384664';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-3.8, -10.5, 3.8, 3.3, 0.9);
    ctx.roundRect(1.8, -10.5, 4.1, 3.3, 0.9);
    ctx.moveTo(0.0, -9.0);
    ctx.lineTo(1.8, -9.0);
    ctx.stroke();
  }

  if (accessories.includes('choker_band')) {
    ctx.fillStyle = accColor;
    ctx.beginPath();
    ctx.roundRect(-2.4, -1.0, 4.8, 1.3, 0.5);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function renderRealisticHeadCore(
  ctx: CanvasRenderingContext2D,
  expression: CharacterRig['expression'],
  isBlinking: boolean,
  data: CharacterData,
  app: CharacterAppearance,
  isGhost: boolean,
  detailLevel: RealisticDetailLevel,
  liftRevealBangs: boolean = false
): void {
  const { headRx, headRy, limbOutlineWidth } = REALISTIC_METRICS;
  const skinTones = getWarmSkinTones(app.palette.skin);
  const skinInk = skinTones.ink;

  const isMaleHead = app.bodyType === 'male' || data.id === 'nishikawa';
  const traceMaleOrFemaleHead = () => {
    ctx.beginPath();
    if (isMaleHead) {
      // Sharper angular male jawline & slightly taller athletic skull contour
      ctx.moveTo(-headRx, -11.6);
      ctx.bezierCurveTo(-headRx, -18.5, -3.8, -20.2, 0.4, -20.2);
      ctx.bezierCurveTo(4.8, -20.2, headRx + 0.5, -18.2, headRx + 0.4, -11.0);
      ctx.lineTo(headRx - 0.3, -5.0);
      ctx.lineTo(4.4, -1.2);
      ctx.lineTo(1.1, 0.1);
      ctx.lineTo(-4.6, -1.5);
      ctx.lineTo(-headRx + 0.5, -5.8);
      ctx.closePath();
    } else {
      ctx.moveTo(-headRx, -11.5);
      ctx.bezierCurveTo(-headRx, -18.2, -3.8, -19.8, 0.4, -19.8);
      ctx.bezierCurveTo(4.6, -19.8, headRx + 0.4, -18.0, headRx + 0.4, -11.2);
      ctx.bezierCurveTo(headRx + 0.4, -5.8, 5.4, -1.0, 1.2, -0.4);
      ctx.bezierCurveTo(-3.2, -0.8, -headRx, -5.6, -headRx, -11.5);
      ctx.closePath();
    }
  };

  ctx.fillStyle = skinTones.base;
  traceMaleOrFemaleHead();
  ctx.fill();

  ctx.fillStyle = skinTones.shade;
  ctx.beginPath();
  ctx.moveTo(-headRx, -11.5);
  ctx.bezierCurveTo(-headRx, -5.6, -3.2, -0.8, 1.2, -0.4);
  ctx.lineTo(0.2, -2.0);
  ctx.bezierCurveTo(-4.8, -3.2, -headRx + 2.4, -7.2, -headRx + 2.2, -12.6);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-headRx + 0.6, -12.8);
  ctx.quadraticCurveTo(0.5, -9.2, headRx - 0.4, -12.2);
  ctx.lineTo(headRx - 0.4, -14.2);
  ctx.lineTo(-headRx + 0.6, -14.2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = skinTones.light;
  ctx.beginPath();
  ctx.ellipse(4.8, -6.2, 2.2, 3.1, 0.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = skinInk;
  ctx.lineWidth = limbOutlineWidth * 1.15;
  traceMaleOrFemaleHead();
  ctx.stroke();

  ctx.fillStyle = skinTones.shade;
  ctx.strokeStyle = skinInk;
  ctx.lineWidth = limbOutlineWidth * 0.9;
  ctx.beginPath();
  ctx.ellipse(-headRx + 0.4, -7.6, 1.65, 2.4, -0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!isGhost) {
    if (detailLevel === 'portrait') {
      drawPortraitDetailedFace(
        ctx,
        expression,
        isBlinking,
        app.eyes.shape,
        app.eyes.lashes,
        app.eyes.eyebrows ?? 'arched',
        app
      );
    }
    if (app.faceMask) {
      drawRealisticFaceMask(ctx, app.faceMask);
    }
  }

  drawRealisticBangs(ctx, app.hair.bangs, data, app, liftRevealBangs);
  drawRealisticHeadAccessories(ctx, app.outfit.accessories, data, app);

  void headRy;
}

function drawCachedOrDirectHead(
  ctx: CanvasRenderingContext2D,
  rig: CharacterRig,
  data: CharacterData,
  app: CharacterAppearance,
  isGhost: boolean,
  detailLevel: RealisticDetailLevel
): void {
  const liftRevealBangs =
    rig.currentPose === 'win' ||
    rig.currentPose === 'skill_impact' ||
    rig.currentPose === 'reveal_cool';

  if (isGhost || !canUseOffscreenCanvas()) {
    renderRealisticHeadCore(
      ctx,
      rig.expression,
      rig.isBlinking,
      data,
      app,
      isGhost,
      detailLevel,
      liftRevealBangs
    );
    return;
  }

  const key = `h5|${detailLevel}|${liftRevealBangs ? 1 : 0}|${buildAppearanceCacheKey(data, app)}|${rig.expression}|${
    rig.isBlinking ? 1 : 0
  }`;
  let sprite = HEAD_SPRITE_CACHE.get(key);
  if (!sprite) {
    if (HEAD_SPRITE_CACHE.size >= MAX_HEAD_CACHE_ENTRIES) {
      HEAD_SPRITE_CACHE.clear();
    }
    const dpr = 3;
    const w = 36;
    const h = 40;
    const off = document.createElement('canvas');
    off.width = w * dpr;
    off.height = h * dpr;
    const octx = off.getContext('2d');
    if (octx) {
      octx.scale(dpr, dpr);
      octx.translate(18, 29);
      renderRealisticHeadCore(
        octx,
        rig.expression,
        rig.isBlinking,
        data,
        app,
        false,
        detailLevel,
        liftRevealBangs
      );
      sprite = off;
      HEAD_SPRITE_CACHE.set(key, sprite);
    }
  }

  if (sprite) {
    ctx.drawImage(sprite, -18, -29, 36, 40);
  } else {
    renderRealisticHeadCore(
      ctx,
      rig.expression,
      rig.isBlinking,
      data,
      app,
      false,
      detailLevel,
      liftRevealBangs
    );
  }
}

/**
 * Multi-ring concentric ground shadow ellipse under the feet (darker core, softer outer rings, zero blur).
 */
export function drawMultiRingGroundShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  intensity: number = 1.0
): void {
  const rings = [
    { scale: 1.3, alpha: 0.06 * intensity },
    { scale: 1.02, alpha: 0.095 * intensity },
    { scale: 0.76, alpha: 0.135 * intensity },
    { scale: 0.46, alpha: 0.175 * intensity },
  ];
  ctx.save();
  for (let i = 0; i < rings.length; i++) {
    const r = rings[i];
    ctx.fillStyle = `rgba(38, 32, 48, ${r.alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * r.scale, ry * r.scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHardwoodFloorReflection(
  ctx: CanvasRenderingContext2D,
  pose: RealisticShapedPose,
  rightIK: LegIKSolution,
  leftIK: LegIKSolution,
  groundOffsetY: number,
  data: CharacterData,
  app: CharacterAppearance,
  opts: RealisticDrawOptions,
  s: number
): void {
  const floorY = CONFIG.court.floorY;
  const heightAboveFloor = Math.max(0, floorY - opts.y);
  if (heightAboveFloor > 110) return;

  const heightFade = Math.max(0.15, 1 - heightAboveFloor / 110);
  const reflectAlpha = ART_QUALITY.reflectionAlpha * heightFade;
  if (reflectAlpha <= 0.005) return;

  ctx.save();
  const localFloorDy = floorY - opts.y;
  ctx.translate(0, localFloorDy * 2 + 2);
  ctx.scale(opts.facing * pose.scaleX * s, -pose.scaleY * s * 0.68);

  // Clip tightly to ~30% of character height (~35px from the soles upward)
  const clipHeight = REALISTIC_METRICS.totalHeightPx * 0.3;
  ctx.beginPath();
  ctx.rect(-32, -clipHeight, 64, clipHeight + 6);
  ctx.clip();

  ctx.translate(0, groundOffsetY);
  ctx.globalAlpha *= reflectAlpha;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const hipX = pose.torsoX;
  const hipY = REALISTIC_METRICS.hipYRest + pose.torsoY;

  const prevLinelessReflection = renderingLinelessReflection;
  renderingLinelessReflection = true;
  try {
    drawRealisticLegIK(
      ctx,
      hipX + pose.hipShiftX * 0.4 - 3.25,
      hipY + 1.2,
      rightIK,
      pose.rightFootPitch,
      data,
      app,
      true,
      null
    );

    drawRealisticLegIK(
      ctx,
      hipX + pose.hipShiftX * 0.4 + 3.25,
      hipY + 1.2,
      leftIK,
      pose.leftFootPitch,
      data,
      app,
      false,
      null
    );
  } finally {
    renderingLinelessReflection = prevLinelessReflection;
  }

  ctx.restore();
}

/** Visual two-link IK with a small overlap at the ball surface. */
export function solveStrikeArm(dx: number, dy: number) {
  const upper = REALISTIC_METRICS.upperArmLen;
  const lower = REALISTIC_METRICS.foreArmLen + 4;
  const distance = Math.max(1, Math.hypot(dx,dy) - 9);
  const cosine = (distance ** 2 - upper ** 2 - lower ** 2) / (2 * upper * lower);
  const bend = clampElbow(Math.acos(Math.max(-1, Math.min(1, cosine))));
  const rotation = Math.atan2(-dx, dy) +
    Math.atan2(lower * Math.sin(bend), upper + lower * Math.cos(bend));
  return { rotation, bend };
}

const reducedMotion = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;

export function drawRealisticCharacter(
  ctx: CanvasRenderingContext2D,
  rig: CharacterRig,
  rawPose: BonePose,
  data: CharacterData,
  opts: RealisticDrawOptions
): void {
  const s = getRealisticHeightScale(data);
  const app = resolveCharacterAppearance(data);
  const isGhost = Boolean(opts.afterimageTint);
  const detailLevel: RealisticDetailLevel = opts.detailLevel ?? 'game';
  const aura = Math.max(0, Math.min(1, rig.skillAuraIntensity));
  const drawX = opts.x + (isGhost ? 0 : rig.visualPushX ?? 0);

  const { pose: source, delayedHair } = evaluateRealisticRigAnimation(rig, rawPose, opts);
  const pose = source; // evaluateRealisticRigAnimation returns a detached display pose.
  const atlas = getSprite(data.id);
  const swing = rig.animActionId ?? resolveActionIdForPose(rig.currentPose);
  const motion = !reducedMotion?.matches && !isGhost && detailLevel === 'game';
  const effort = Math.min(1, Math.abs(opts.vx ?? 0) / 340);
  const lift = Math.max(-1, Math.min(1, (opts.vy ?? 0) / 480));
  const breath = Math.sin(rig.poseTime * 3.7);
  // Visual corrections never feed the simulation or the replay record.
  if (motion) {
    if (swing === 'idle') {
      pose.headRot += breath * .027;
      pose.torsoRot += breath * .017;
      pose.leftShoulderRot += breath * .044;
      pose.rightShoulderRot -= breath * .038;
      pose.leftElbowBend += .09;
    } else if (swing === 'run') {
      pose.torsoRot += .095 * effort;
      pose.headRot -= .08 * effort;
      pose.torsoTwist *= 1.22;
      pose.leftFootPitch += Math.max(0, -pose.leftAnkleRelX) * .012;
      pose.rightFootPitch += Math.max(0, -pose.rightAnkleRelX) * .012;
    } else if (swing === 'jump' || swing === 'windup') {
      pose.headRot -= .065 * (1 - Math.abs(lift));
      pose.leftFootPitch += .14 * Math.abs(lift);
      pose.rightFootPitch += .18 * Math.abs(lift);
      pose.torsoTwist *= 1.25;
    } else if (swing === 'dive' || swing === 'receive') {
      pose.headRot -= .14 * Math.sin(pose.torsoRot);
      pose.rightFootPitch += swing === 'dive' ? .21 : .04;
    } else if (swing === 'block' || swing === 'skill_block' || swing === 'set' || swing === 'skill_set') {
      pose.headRot -= .085;
      pose.torsoTwist *= .7;
    } else if (swing === 'serve_toss' || swing === 'serve_hit' || swing === 'swing' || swing === 'power' || swing === 'skill_spike') {
      pose.torsoTwist *= 1.3;
      pose.headRot -= .06 * Math.cos(pose.torsoRot);
      pose.leftFootPitch += .12 * Math.abs(lift);
    }
  }
  const drift = motion ? delayedHair.c2 * .6 + effort * .18 - lift * .12 + breath * .022 : 0;


  // Solve 2-bone leg IK for both legs (strictly one-way knee bend 0..140 deg, hip -25..+55 deg)
  const hipX = pose.torsoX;
  const hipY = REALISTIC_METRICS.hipYRest + pose.torsoY;
  const rightHipX = hipX + pose.hipShiftX * 0.4 - 3.25;
  const leftHipX = hipX + pose.hipShiftX * 0.4 + 3.25;
  const legHipY = hipY + 1.2;

  const allowDiveLegs = Boolean(pose.allowDiveLegs);
  const rightIK = solveLegIK(
    rightHipX,
    legHipY,
    rightHipX + pose.rightAnkleRelX,
    legHipY + pose.rightAnkleRelY,
    REALISTIC_METRICS.thighLen,
    REALISTIC_METRICS.shinLen,
    allowDiveLegs
  );
  const leftIK = solveLegIK(
    leftHipX,
    legHipY,
    leftHipX + pose.leftAnkleRelX,
    legHipY + pose.leftAnkleRelY,
    REALISTIC_METRICS.thighLen,
    REALISTIC_METRICS.shinLen,
    allowDiveLegs
  );

  // Ground align lowest foot sole to y = 0 when grounded; preview lift applies ONLY inside F4 Animation Lab
  const previewLiftPx = rig.animUsePreviewLift
    ? (pose.previewLiftPx ?? 0) * CONFIG.animation.previewAirLiftScalePx
    : 0;
  const isAirborne =
    rig.animUsePreviewLift
      ? previewLiftPx > 1
      : opts.grounded === false || isAirbornePoseName(rig.currentPose);
  const lowestSoleY = Math.max(rightIK.ankleY, leftIK.ankleY) + REALISTIC_METRICS.footSoleOffset;
  const baseGroundOffsetY = allowDiveLegs ? Math.min(0, -lowestSoleY) : -lowestSoleY;
  const groundOffsetY = rig.animUsePreviewLift
    ? previewLiftPx > 1
      ? -previewLiftPx
      : baseGroundOffsetY
    : isAirborne
      ? 0
      : baseGroundOffsetY;

  const resolvedSig = resolveSkillVfxSignature(data.id, data.skill.id);
  const auraSignature: AuraSignature = {
    ...resolvedSig,
    fillAccent: app.palette.accent || resolvedSig.primaryColor,
    hairLight: app.palette.hairLight || '#FFF4D4',
  };
  const auraCtx: AuraRenderContext = {
    x: hipX,
    y: hipY - 10,
    groundY: lowestSoleY,
    width: 48,
    height: REALISTIC_BASE_HEIGHT_PX,
    facing: opts.facing,
    poseTime: rig.poseTime,
    intensity: aura,
    isAirborne,
    mode: 'realistic',
    quality: opts.vfxQuality ?? (currentArtQualityPreset === 'low' ? 'low' : 'high'),
    seed: computeCharacterAuraSeed(data.id),
    vx: opts.vx,
    vy: opts.vy,
    elevationPx:
      opts.elevationPx ??
      (opts.y === 0 ? 0 : Math.max(0, CONFIG.court.floorY - opts.y)),
    gaugeProgress: opts.gaugeProgress,
    stance: opts.stance,
    stackCount: opts.stackCount,
    overdriveActive: opts.overdriveActive,
    windupBoost: opts.windupBoost,
    backdrop: opts.vfxBackdrop ?? 'court',
  };
  const isPuppetGame = activeCharacterVisualStyle === 'the_spike_puppet' && detailLevel === 'game';
  const isLinelessGame =
    (activeCharacterVisualStyle === 'lineless_spike' || isPuppetGame) && detailLevel === 'game';
  const linelessSpec = isLinelessGame ? resolveLinelessSpec(data, app) : null;
  const linelessProfile = linelessSpec ? linelessSpec.profile : null;
  const courtRimHex = opts.courtRimColor ?? activeCourtRimColor;
  const rimParams = getAuraRimLightParams(auraCtx, auraSignature);
  const rim = isGhost
    ? { color: opts.afterimageTint!, alpha: 0.9 }
    : ART_QUALITY.rimLight
      ? isLinelessGame
        ? { color: courtRimHex, alpha: Math.max(0.45, rimParams.alpha) }
        : { color: rimParams.color, alpha: rimParams.alpha }
      : null;

  const prevLinelessFlag = renderingLinelessGame;
  const prevLinelessCtx = activeLinelessContext;
  renderingLinelessGame = isLinelessGame;
  activeLinelessContext =
    isLinelessGame && linelessSpec && linelessProfile
      ? {
          spec: linelessSpec,
          profile: linelessProfile,
          hairColors: resolveHairPalette(app, linelessProfile, data),
          skinTones: getWarmSkinTones(app.palette.skin),
          uniformColors: resolveUniformColors(data, app, linelessProfile),
          jerseyNumber: app.number || data.jerseyNumber || (data.id.charCodeAt(0) % 18) + 1,
          isGhost,
          isReflection: false,
        }
      : null;
  const useIsolatedLinelessGhost = isLinelessGame && isGhost && Boolean(opts.afterimageTint);
  const ghostW = 240;
  const ghostH = 240;
  const ghostOriginX = 120;
  const ghostOriginY = 195;
  const ghostCanvas =
    useIsolatedLinelessGhost && canUseOffscreenCanvas()
      ? getLinelessGhostCanvas(ghostW, ghostH)
      : null;
  const ghostCtx = ghostCanvas ? ghostCanvas.getContext('2d') : null;
  const targetCtx = ghostCtx ?? ctx;

  try {
  if (ghostCtx) {
    ghostCtx.setTransform(1, 0, 0, 1, 0, 0);
    ghostCtx.globalAlpha = 1;
    ghostCtx.globalCompositeOperation = 'source-over';
    ghostCtx.clearRect(0, 0, ghostW, ghostH);
    targetCtx.save();
    targetCtx.translate(ghostOriginX, ghostOriginY);
  } else {
    targetCtx.save();
    if (opts.alpha !== undefined) {
      targetCtx.globalAlpha *= Math.max(0, Math.min(1, opts.alpha));
    }
    targetCtx.translate(drawX, opts.y);
  }

  // 0a. Short subtle hardwood floor reflection (max alpha ~0.08, clipped to ~30% height)
  if (
    !isGhost &&
    detailLevel === 'game' &&
    !opts.skipFloorReflection &&
    ART_QUALITY.floorReflection
  ) {
    drawHardwoodFloorReflection(targetCtx, pose, rightIK, leftIK, groundOffsetY, data, app, opts, s);
  }

  // 0b. Elevation-scaled Contact Shadow (shrinks & fades smoothly as player jumps 3.5–4m high!)
  if (opts.drawGroundShadow && !isGhost) {
    const elev = auraCtx.elevationPx ?? 0;
    const shadow = computeContactShadowParams(elev);
    drawMultiRingGroundShadow(
      targetCtx,
      0,
      1.5 + elev,
      17.0 * s * shadow.radiusScale,
      4.3 * s * shadow.radiusScale,
      shadow.alpha
    );
  }

  targetCtx.scale(opts.facing * pose.scaleX * s, pose.scaleY * s);
  targetCtx.translate(0, groundOffsetY);
  targetCtx.lineJoin = 'round';
  targetCtx.lineCap = 'round';

  // Exact 3-segment spine kinematic chain (pelvis -> waist -> chest) + pseudo-3D torsoYaw
  const { torsoLen, neckLen } = REALISTIC_METRICS;
  const spineTotalRot = pose.pelvisRot + pose.waistRot + pose.chestRot;
  const effTorsoRot = Number.isFinite(spineTotalRot) && Math.abs(spineTotalRot) > 0.0001 ? spineTotalRot : pose.torsoRot;
  const sinT = Math.sin(effTorsoRot);
  const cosT = Math.cos(effTorsoRot);
  const yaw = Math.max(-1, Math.min(1, pose.torsoYaw));
  const isBackTurn = yaw < -0.4;
  const headYawSquash = isBackTurn ? Math.max(0.76, 1 - (-yaw - 0.4) * 0.35) : 1.0;
  const twistPx = Math.max(-4.5, Math.min(4.5, pose.torsoTwist * 0.42 + yaw * 2.4));
  const chargeVibX =
    !isGhost && rig.currentPose === 'approach_charge'
      ? acVibCurve(rig.poseTime, 1.35)
      : 0;
  const torsoBaseX = hipX + pose.hipShiftX * 0.35 + chargeVibX;
  const torsoBaseY = hipY + (chargeVibX !== 0 ? Math.abs(chargeVibX) * 0.35 : 0);
  // 3-segment C-bow curve offset at chest top so arching backward visibly bends waist/chest!
  const bowArcOffset = (pose.chestRot - pose.pelvisRot) * 5.2;
  const toTorsoWorld = (lx: number, ly: number) => ({
    x: torsoBaseX + (lx + bowArcOffset * (Math.abs(ly) / Math.max(1, torsoLen))) * cosT - ly * sinT,
    y: torsoBaseY + (lx + bowArcOffset * (Math.abs(ly) / Math.max(1, torsoLen))) * sinT + ly * cosT,
  });

  const isMaleTorso = app.bodyType === 'male' || data.id === 'nishikawa';
  const baseShoulderHalf = isMaleTorso ? 10.25 : app.bodyType === 'slim' ? 8.45 : 9.15;
  // Perspective foreshortening: 3/4 open chest widens shoulder span, side profile narrows slightly
  const shoulderHalf = baseShoulderHalf * (0.94 + Math.abs(yaw) * 0.14);
  const shL = -shoulderHalf + twistPx * 0.34;
  const shR = shoulderHalf + twistPx * 0.34;

  // Authentic 3/4 volleyball shoulder depth (matches the_spike_puppet):
  // - NEAR shoulder (tay trước / gần camera) lùi về mép sau thân (`shL + 2.4`), vẽ đè trước thân
  // - FAR shoulder (tay sau / xa camera) dịch tiến lên mép ngực trước (`shR - 2.0`), vẽ phía sau thân
  const rotationIntoHit = rig.strikeTarget && !isGhost
    ? easeOutCubic(rig.strikeTarget.remaining / .115) : 0;
  const nearShoulder = toTorsoWorld(shL + 2.4, -torsoLen + 3.0);
  const farShoulder = toTorsoWorld(lerp(shR - 2.0, shR - 0.6, rotationIntoHit), -torsoLen + 2.8);
  const neckAnchor = toTorsoWorld(twistPx * 0.15, -(torsoLen + neckLen));

  // Aim only the painted arm at the recorded ball. Never move a simulation joint.
  const strike = rig.strikeTarget;
  if (strike && !isGhost && detailLevel === 'game') {
    const dx = (strike.x - drawX) / (opts.facing * pose.scaleX * s) - farShoulder.x;
    const dy = (strike.y - opts.y) / (pose.scaleY * s) - groundOffsetY - farShoulder.y;
    const weight = rotationIntoHit;
    const arm = solveStrikeArm(dx, dy);
    const delta = arm.rotation - pose.rightShoulderRot;
    pose.rightShoulderRot += Math.atan2(Math.sin(delta), Math.cos(delta)) * weight;
    pose.rightElbowBend = lerp(pose.rightElbowBend, arm.bend, weight);
    pose.handMode = 'flat_strike';
  }

  // Standalone 14-bone Full-PNG Puppet Rig (The Spike Cross architecture) — completely independent of old procedural shapes.
  const drewPuppet =
    isPuppetGame && activeLinelessContext
      ? drawTheSpikePuppet(targetCtx, {
          characterId: data.id,
          jerseyNumber: activeLinelessContext.jerseyNumber,
          palette: {
            skinBase: activeLinelessContext.skinTones.base,
            skinShade: activeLinelessContext.skinTones.shade,
            hairBase: activeLinelessContext.hairColors.base,
            hairShade: activeLinelessContext.hairColors.shade,
            hairLight: activeLinelessContext.hairColors.light,
            jerseyBase: activeLinelessContext.uniformColors.jerseyBase,
            jerseyShade: deriveGarmentShade(activeLinelessContext.uniformColors.jerseyBase, 1),
            jerseyAccent: activeLinelessContext.uniformColors.jerseyAccent,
            shortsBase: activeLinelessContext.uniformColors.shortsBase,
            shortsShade: deriveGarmentShade(activeLinelessContext.uniformColors.shortsBase, 1),
            shoeSole: '#334155',
          },
          bodyScaleX: isMaleTorso ? 1.1 : app.bodyType === 'slim' ? 0.9 : 0.98,
          hipX: torsoBaseX,
          hipY: torsoBaseY,
          spineRot: effTorsoRot,
          neckX: neckAnchor.x,
          neckY: neckAnchor.y,
          headRot: pose.headRot,
          headYawSquash,
          hairSwayRad: motion ? delayedHair.c0 * 0.45 + drift * 0.25 : 0,
          isBackTurn,
          farHipX: rightHipX,
          nearHipX: leftHipX,
          legHipY,
          farIK: rightIK,
          nearIK: leftIK,
          farFootPitch: pose.rightFootPitch,
          nearFootPitch: pose.leftFootPitch,
          farShoulderX: farShoulder.x,
          farShoulderY: farShoulder.y,
          farShoulderRot: pose.rightShoulderRot,
          farElbowBend: pose.rightElbowBend,
          farHandRot: pose.rightHandRot,
          nearShoulderX: nearShoulder.x,
          nearShoulderY: nearShoulder.y,
          nearShoulderRot: pose.leftShoulderRot,
          nearElbowBend: pose.leftElbowBend,
          nearHandRot: pose.leftHandRot,
          handMode: pose.handMode === 'fist' ? 'fist' : 'open',
        })
      : false;

  if (!drewPuppet) {
  // Helper to draw back hair canopy (behind head normally, or layered OVER face when Back-Turned!)
  const drawBackHairLayer = (coverFace: boolean) => {
    targetCtx.save();
    if (isLinelessGame && activeLinelessContext) {
      const { spec, profile, hairColors, uniformColors } = activeLinelessContext;
      targetCtx.translate(neckAnchor.x + (coverFace ? -2.2 : 0), neckAnchor.y);
      targetCtx.rotate(effTorsoRot * 0.26 + pose.headRot);
      targetCtx.scale(0.74 * headYawSquash, 0.76);
      targetCtx.translate(0, -9.8);
      const drewSvg = coverFace
        ? drawLinelessSvgBackTurn(
            targetCtx,
            profile.id,
            hairColors,
            uniformColors.accessoryColor,
            delayedHair
          )
        : drawLinelessSvgBackHair(
            targetCtx,
            profile.id,
            hairColors,
            uniformColors.accessoryColor,
            delayedHair
          );
      if (!drewSvg) {
        spec.drawBackHair(targetCtx, {
          data,
          app,
          profile,
          coverFace,
          delayedHair,
          effTorsoRot,
          headRot: pose.headRot,
          headYawSquash,
          facing: opts.facing,
          hairColors,
          rim,
          isGhost,
        });
      }
      targetCtx.restore();
      return;
    }
    if (coverFace) {
      // Shift back hair slightly across face/nape to create crisp pseudo-3D Back-Turn silhouette
      const coverShiftX = -Math.min(1, (-yaw - 0.35) / 0.55) * 2.4;
      targetCtx.translate(coverShiftX, 0);
    }
    if (atlas) {
      drawBackLocks(targetCtx, atlas, neckAnchor.x, neckAnchor.y, effTorsoRot * .42 + pose.headRot, -drift, detailLevel === 'game');
    } else {
      targetCtx.translate(neckAnchor.x, neckAnchor.y);
      if (detailLevel === 'game') targetCtx.scale(.72,.78);
      drawRealisticHairBack(targetCtx, 0, 0, effTorsoRot * .42 + pose.headRot, delayedHair, data, app);
    }
    targetCtx.restore();
  };

  // 1. Back hair (behind head when NOT full back-turn)
  if (!isBackTurn) {
    drawBackHairLayer(false);
  }

  // Far arm (at front-chest +shR) ALWAYS draws behind body; near arm (at rear -shL) ALWAYS draws in front of body!
  const ready = false;
  // Back-Turn (torsoYaw < -0.4) automatically flips arm Z-order so the front-facing arm passes behind the back!
  const backArmIsLeft = isBackTurn && !strike;

  // 2. Far arm + whip-snap Arm Smear Arc
  if (!isGhost && detailLevel === 'game') {
    drawArmMotionSmear(
      targetCtx,
      farShoulder.x,
      farShoulder.y,
      pose.rightShoulderRot,
      pose.rightElbowBend,
      pose.handMode,
      rig.currentPose,
      data,
      app,
      pose.rightHandRot
    );
  }
  if (!ready) {
    if (backArmIsLeft) {
      drawRealisticArm(
        targetCtx,
        nearShoulder.x,
        nearShoulder.y,
        pose.leftShoulderRot,
        pose.leftElbowBend,
        pose.handMode,
        data,
        app,
        true,
        null,
        pose.leftHandRot
      );
    } else {
      drawRealisticArm(
        targetCtx,
        farShoulder.x,
        farShoulder.y,
        pose.rightShoulderRot,
        pose.rightElbowBend,
        pose.handMode,
        data,
        app,
        true,
        null,
        pose.rightHandRot
      );
    }
  }

  // 3. Far leg (solved by 2-bone IK)
  drawRealisticLegIK(
    targetCtx,
    rightHipX,
    legHipY,
    rightIK,
    pose.rightFootPitch,
    data,
    app,
    true,
    null
  );

  // 4. Near leg (solved by 2-bone IK)
  drawRealisticLegIK(
    targetCtx,
    leftHipX,
    legHipY,
    leftIK,
    pose.leftFootPitch,
    data,
    app,
    false,
    rim
  );

  // 5. Cover the hip seams with the shorts or pleated skirt & draw 3-segment curved jersey (or Back-Turn jersey)
  drawRealisticBody(
    targetCtx,
    hipX,
    hipY,
    pose,
    opts.facing,
    motion ? delayedHair.acc + drift * .45 : 0,
    data,
    app,
    rim
  );

  // 6. Head + face + bangs + accessories (7.25-head Lineless Side-Profile in-game, or Classic Anime detailed!)
  targetCtx.save();
  targetCtx.translate(neckAnchor.x, neckAnchor.y);
  targetCtx.rotate(effTorsoRot * (isLinelessGame ? 0.26 : 0.42) + pose.headRot);
  if (isLinelessGame && activeLinelessContext) {
    // Clean true side-profile anime proportions matching The Spike head scale
    const { spec, profile, hairColors, skinTones, uniformColors } = activeLinelessContext;
    targetCtx.scale(0.74 * headYawSquash, 0.76);
    targetCtx.translate(0, -9.8);
    if (isLinelessSvgHairReady(profile.id, hairColors, uniformColors.accessoryColor)) {
      drawLinelessProfileCraniumAndFace(
        targetCtx,
        { skinTones, isBackTurn, rim, isGhost, hairColors },
        { hairColors, skipCraniumCap: true, bangsShadow: !isBackTurn }
      );
      if (!isBackTurn) {
        drawLinelessSvgFrontHair(targetCtx, profile.id, hairColors, uniformColors.accessoryColor);
      }
    } else {
      spec.drawFrontHairAndExtras(targetCtx, {
        data,
        app,
        profile,
        isBackTurn,
        headYawSquash,
        facing: opts.facing,
        hairColors,
        skinTones,
        accentColor: uniformColors.accessoryColor,
        rim,
        isGhost,
      });
    }
  } else {
    if (detailLevel === 'game') targetCtx.scale(0.68 * headYawSquash, 0.74);
    else if (isBackTurn) targetCtx.scale(headYawSquash, 1);
    if (atlas) drawSpriteHead(targetCtx, atlas, rig, drift * .4, detailLevel === 'portrait');
    else drawCachedOrDirectHead(targetCtx, rig, data, app, isGhost, detailLevel);
  }

  if (detailLevel === 'portrait' && !isGhost && rig.fatigueVisual > 0.25) {
    const dropAlpha = Math.min(0.9, (rig.fatigueVisual - 0.25) * 1.4);
    const bob = Math.sin(rig.poseTime * 8) * 1.2;
    targetCtx.save();
    targetCtx.globalAlpha *= dropAlpha;
    targetCtx.fillStyle = '#9FE3FF';
    targetCtx.strokeStyle = getInkForFill('#9FE3FF');
    targetCtx.lineWidth = 1.05;
    targetCtx.beginPath();
    targetCtx.moveTo(-7.2, -13.5 + bob);
    targetCtx.quadraticCurveTo(-9.2, -9.8 + bob, -7.2, -8.2 + bob);
    targetCtx.quadraticCurveTo(-5.2, -9.8 + bob, -7.2, -13.5 + bob);
    targetCtx.closePath();
    targetCtx.fill();
    targetCtx.stroke();
    targetCtx.restore();
  }
  targetCtx.restore();

  // Back-Turn hair canopy overlays the face/nape for BOTH sprite-head and procedural-head characters!
  if (isBackTurn) {
    drawBackHairLayer(true);
  }

  if (ready) {
    drawRealisticArm(
      targetCtx,
      farShoulder.x,
      farShoulder.y,
      pose.rightShoulderRot,
      pose.rightElbowBend,
      pose.handMode,
      data,
      app,
      false,
      rim,
      pose.rightHandRot
    );
  }
  // 7. Near arm (swaps to farShoulder when Back-Turned so back-side arm renders cleanly on top!)
  if (backArmIsLeft) {
    drawRealisticArm(
      targetCtx,
      farShoulder.x,
      farShoulder.y,
      pose.rightShoulderRot,
      pose.rightElbowBend,
      pose.handMode,
      data,
      app,
      false,
      rim,
      pose.rightHandRot
    );
  } else {
    drawRealisticArm(
      targetCtx,
      nearShoulder.x,
      nearShoulder.y,
      pose.leftShoulderRot,
      pose.leftElbowBend,
      pose.handMode,
      data,
      app,
      false,
      rim,
      pose.leftHandRot
    );
  }
  } // end if (!drewPuppet)

  // 9. Hair-tinted ghost wash when rendering afterimage copy
  if (isGhost && opts.afterimageTint) {
    if (isLinelessGame) {
      if (ghostCtx && ghostCanvas) {
        ghostCtx.save();
        ghostCtx.setTransform(1, 0, 0, 1, 0, 0);
        ghostCtx.globalCompositeOperation = 'source-atop';
        ghostCtx.globalAlpha = 0.48;
        ghostCtx.fillStyle = opts.afterimageTint;
        ghostCtx.fillRect(0, 0, ghostW, ghostH);
        ghostCtx.restore();
        targetCtx.restore();

        ctx.save();
        if (opts.alpha !== undefined) {
          ctx.globalAlpha *= Math.max(0, Math.min(1, opts.alpha));
        }
        ctx.drawImage(ghostCanvas, drawX - ghostOriginX, opts.y - ghostOriginY);
        ctx.restore();
      } else {
        // Headless environment without DOM canvas: skip full-box fillRect on main ctx
        targetCtx.restore();
      }
    } else {
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      ctx.globalAlpha = 0.48;
      ctx.fillStyle = opts.afterimageTint;
      ctx.fillRect(-38, -145, 76, 155);
      ctx.restore();
      ctx.restore();
    }
  } else {
    targetCtx.restore();
  }
  } finally {
    renderingLinelessGame = prevLinelessFlag;
    activeLinelessContext = prevLinelessCtx;
  }
}

/**
 * Bust-up portrait cropped directly from the realistic anime rig using detailLevel: 'portrait'.
 */
export function drawRealisticCharacterPortrait(
  ctx: CanvasRenderingContext2D,
  data: CharacterData,
  width: number,
  height: number,
  expression: CharacterRig['expression'] = 'determined'
): void {
  const app = resolveCharacterAppearance(data);

  if (canUseOffscreenCanvas()) {
    const key = `p5|${getSprite(data.id) ? 1 : 0}|${width}x${height}|${expression}|${buildAppearanceCacheKey(data, app)}`;
    let cached = PORTRAIT_SPRITE_CACHE.get(key);
    if (!cached) {
      if (PORTRAIT_SPRITE_CACHE.size >= MAX_PORTRAIT_CACHE_ENTRIES) {
        PORTRAIT_SPRITE_CACHE.clear();
      }
      const off = document.createElement('canvas');
      off.width = width;
      off.height = height;
      const octx = off.getContext('2d');
      if (octx) {
        renderRealisticPortraitDirect(octx, data, width, height, expression);
        cached = off;
        PORTRAIT_SPRITE_CACHE.set(key, cached);
      }
    }
    if (cached) {
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(cached, 0, 0, width, height);
      return;
    }
  }

  renderRealisticPortraitDirect(ctx, data, width, height, expression);
}

function renderRealisticPortraitDirect(
  ctx: CanvasRenderingContext2D,
  data: CharacterData,
  width: number,
  height: number,
  expression: CharacterRig['expression']
): void {
  const app = resolveCharacterAppearance(data);
  ctx.save();
  ctx.clearRect(0, 0, width, height);

  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, '#FFF9EE');
  grad.addColorStop(
    0.52,
    blendHexColors(app.palette.hairBase || data.jerseyAccent, data.skill.accentColor, 0.55)
  );
  grad.addColorStop(1, data.skill.auraColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = 'rgba(255, 252, 240, 0.28)';
  ctx.beginPath();
  ctx.moveTo(width * 0.52, 0);
  ctx.lineTo(width * 0.94, 0);
  ctx.lineTo(width * 0.46, height);
  ctx.lineTo(width * 0.12, height);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 248, 224, 0.24)';
  ctx.beginPath();
  ctx.arc(width * 0.5, height * 0.44, Math.min(width, height) * 0.38, 0, Math.PI * 2);
  ctx.fill();

  const portraitRig: CharacterRig = {
    currentPose: 'idle',
    poseTime: 0.4,
    blendPose: {
      torsoX: 0,
      torsoY: 0,
      torsoRot: 0.02,
      headRot: -0.02,
      leftShoulderRot: 0.32,
      leftElbowRot: -0.45,
      rightShoulderRot: -0.22,
      rightElbowRot: -0.38,
      leftHipRot: 0.12,
      leftKneeRot: -0.18,
      rightHipRot: -0.12,
      rightKneeRot: -0.14,
      scaleX: 1,
      scaleY: 1,
    },
    hairSpring: { angle: 0.08, angularVelocity: 0 },
    hairChain: [
      { angle: 0.08, angularVelocity: 0 },
      { angle: 0.1, angularVelocity: 0 },
      { angle: 0.12, angularVelocity: 0 },
      { angle: 0.14, angularVelocity: 0 },
    ],
    accessorySpring: { angle: 0.06, angularVelocity: 0 },
    blinkTimer: 3,
    blinkDuration: 0.12,
    isBlinking: false,
    expression,
    expressionTimer: 0,
    squashX: 1,
    squashY: 1,
    visualPushX: 0,
    hitFlashTimer: 0,
    skillAuraIntensity: 0,
    fatigueVisual: 0,
  };

  const rigScale = Math.min(width, height) / 36;
  ctx.save();
  ctx.translate(width * .42, height * .5 + 105 * rigScale);
  ctx.scale(rigScale, rigScale);
  drawRealisticCharacter(
    ctx,
    portraitRig,
    portraitRig.blendPose,
    { ...data, heightCm: REALISTIC_BASE_HEIGHT_CM },
    {
      x: 0,
      y: 0,
      facing: 1,
      detailLevel: 'portrait',
      skipFloorReflection: true,
    }
  );
  ctx.restore();

  ctx.restore();
}

