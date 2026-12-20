import { CourtInk } from './vfx/courtInk.ts';
import { CONFIG } from './config';
import { normalizeInMatchText } from './labels.en';
import type { SkillVfxSignature } from './skillVfx';
import type {
  TimingGrade,
  VfxCurveKind,
  VfxPackId,
  VfxParticleShape,
  VfxQualityPreset,
  VfxSettings,
} from './types';
import {
  AdditiveMultiEmitterSystem,
  makeElementalPalette,
} from './vfx/additiveMultiEmitter';
import { ImpactPostFxController } from './vfx/impactPostFx';
import { EXCLUSIVE_SKILL_OVERLAYS, type ExclusiveSkillTriggerPayload } from './vfx/exclusiveSkills';
import {
  drawCinemaBars as renderCinemaBars,
  drawSkillSpotlightOverlay as renderSkillSpotlightOverlay,
  drawSpeedLines as renderSpeedLines,
  resolveSkillTriggerKind,
  spawnDirectionalSmearArc as emitDirectionalSmearArc,
  spawnSkillActivationSignature as emitSkillActivationSignature,
  spawnSkillCharge as emitSkillCharge,
  spawnSkillChargeSignature as emitSkillChargeSignature,
  spawnSkillFlightMote as emitSkillFlightMote,
  spawnSkillImpactSignature as emitSkillImpactSignature,
  spawnSkillSetBuffMote as emitSkillSetBuffMote,
  triggerExclusiveCharacterSkillVfx,
  type SkillVfxHost,
  type SpeedLineState,
} from './vfx/skillVfxSystem';
import { drawVfxAtlasSprite, type VfxAtlasShapeKey } from './vfx/vfxAtlas';
import {
  RANK_VFX_POLICY,
  VFX_MATERIALS,
  type CharacterRank,
  type ImpactFrameMode,
  type VfxMaterialId,
} from './vfx/vfxMaterials';
import {
  drawCrescentSlash,
  drawDefensivePlate,
  drawDirectionalStreak,
  drawEnergyArc,
  drawEnergyRing,
  drawFlameTongue,
  drawFragmentParticle,
  drawIceShard,
  drawIrregularShockwave,
  drawLightningBranch,
  drawSharpImpactStar,
  drawWindRibbon,
  evaluateLifecycleEnvelope,
  hexWithAlpha,
  lerpHexColor,
  type VfxLifecycleSample,
  type VfxShapeLayer,
} from './vfxShapes';
import {
  VFX_CORE_FILL_MAX_ALPHA,
  VFX_DEFAULT_CHAR_HEIGHT_H,
  VFX_FRONT_FILL_MAX_RADIUS_H,
  VFX_OUTLINE_WIDTH_PX,
  VFX_SMALL_SPARK_MAX_RADIUS_H,
  VFX_WHITE_CORE_ACCENT_ALPHA,
  VFX_WHITE_CORE_MAX_RADIUS_H,
  evaluateVfxBboxTelemetry,
  getMaxParticleRadiusPx,
  isLighterAllowed,
  resolveVfxOutlineColor,
  type VfxBboxBounds,
  type VfxBboxDebugReport,
  type VfxRenderBackdrop,
} from './vfxLimits';
import {
  drawSpikeBlockCrescent,
  drawSpikeDustCloud,
  drawSpikeFlameSprite,
  drawSpikeFloorCrack,
  drawSpikeLineRing,
  drawSpikeOrb,
  drawSpikeShard,
  drawSpikeSmearArc,
  drawSpikeStarburst,
  drawSpikeStreak,
  evaluateSpikeStepAlpha,
  getSpikeFrameTelemetrySnapshot,
  resetSpikeFrameTelemetry,
  type SpikeComponentName,
  type SpikeLineRingMotif,
  type SpikeLineRingShape,
  type SpikeShardTemplate,
} from './vfx/vfxSpike';
import {
  SOFT_COLOR_PALETTE,
  drawSoftCalloutPlate,
  drawSoftGroundDecal,
  drawSoftImpactFrame,
  renderBaseSoftParticle,
  type BaseImpactFrameKind,
  type BaseSoftParticleKind,
  type SoftCalloutVariant,
} from './vfx/baseVfxSoftColor';
import { drawCelParticle } from './vfx/characterVfxCore';
import { drawBespokeCharacterImpact } from './vfx/characterVfxRecipes';
import { getCharacterVfxSpec, type VfxParticleType } from './vfx/characterVfxSpec';
import type { ResolvedTouchFeedbackPlan, TouchFeedbackPacket } from './touchFeedback';

export type { VfxSettings };
export type VfxParticleRenderLayer = 'back' | 'front';

// Zero-GC pooled 5-layer VFX particle system, seeded deterministic PRNG, lifecycle curves,
// quality presets (Low / Medium / High), directional speed lines, and floating athletic callouts.

/**
 * Deterministic Mulberry32 PRNG so all VFX randomness is 100% reproducible.
 */
export class SeededRng {
  private state: number;

  constructor(seed: number = 0x51a7c3d1) {
    this.state = seed >>> 0 || 1;
  }

  public setSeed(seed: number): void {
    this.state = seed >>> 0 || 1;
  }

  public getSeed(): number {
    return this.state;
  }

  public next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  public range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }
}

export interface PooledParticle {
  courtFleck?: boolean;
  active: boolean;
  kind: VfxParticleShape;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ax: number;
  ay: number;
  drag: number;
  size: number;
  endSize: number;
  aspectY: number;
  rot: number;
  vRot: number;
  life: number;
  maxLife: number;
  curve: VfxCurveKind;
  color: string;
  colorEnd: string;
  glowColor: string;
  highlightColor: string;
  glowAlpha: number;
  alphaScale: number;
  strokeColor: string;
  stretchFactor: number;
  seed: number;
  variantVal: number;
  isSecondary: boolean;
  useLighter: boolean;
  deepColor?: string;
  rank: CharacterRank;
  charHeightH: number;
  isBlockShield: boolean;
  renderLayer: VfxParticleRenderLayer;
  spikeComponent?: SpikeComponentName;
  spikeShardTemplate?: SpikeShardTemplate;
  spikeRingShape?: SpikeLineRingShape;
  spikeRingMotif?: SpikeLineRingMotif;
  spikeConcentric?: number;
  spikeSmearSweepDeg?: number;
  spikeSmearStarTip?: boolean;
  spikeRingFillAlpha?: number;
  spikeCrackBranches?: number;
  facing?: 1 | -1;
  baseSoftKind?: BaseSoftParticleKind;
  bespokeCharId?: string;
  celParticleType?: VfxParticleType;
}

export interface SpawnParticleOptions {
  courtFleck?: boolean;
  kind: VfxParticleShape;
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  ax?: number;
  ay?: number;
  drag?: number;
  size: number;
  endSize?: number;
  aspect?: number;
  aspectY?: number;
  rot?: number;
  vRot?: number;
  maxLife: number;
  curve?: VfxCurveKind;
  color: string;
  colorEnd?: string;
  glowColor?: string;
  highlightColor?: string;
  glowAlpha?: number;
  alphaScale?: number;
  strokeColor?: string;
  stretchFactor?: number;
  seed?: number;
  variantVal?: number;
  isSecondary?: boolean;
  useLighter?: boolean;
  deepColor?: string;
  rank?: CharacterRank;
  charHeightH?: number;
  isBlockShield?: boolean;
  renderLayer?: VfxParticleRenderLayer;
  spikeComponent?: SpikeComponentName;
  spikeShardTemplate?: SpikeShardTemplate;
  spikeRingShape?: SpikeLineRingShape;
  spikeRingMotif?: SpikeLineRingMotif;
  spikeConcentric?: number;
  spikeSmearSweepDeg?: number;
  spikeSmearStarTip?: boolean;
  spikeRingFillAlpha?: number;
  spikeCrackBranches?: number;
  facing?: 1 | -1;
  baseSoftKind?: BaseSoftParticleKind;
  bespokeCharId?: string;
  celParticleType?: VfxParticleType;
}

export type ParticleSpawnSpec = SpawnParticleOptions;

export interface VfxTelemetry {
  activeParticles: number;
  poolCapacity: number;
  quality: VfxQualityPreset;
  activeSpeedLines: boolean;
  activeCallouts: number;
  activeEffects: number;
}

type CalloutCategory = 'grade' | 'play';
type CalloutStyle = 'gold' | 'coral' | 'sky' | 'bad' | 'neutral';

export type FloorInteractionKind = 'step_turn' | 'jump_takeoff' | 'land' | 'dive' | 'spike_slam';

export type GroundDecalKind = 'scorch' | 'frost_patch' | 'wind_swirl' | 'crack_ring';

export interface GroundDecalState {
  active: boolean;
  kind: GroundDecalKind;
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  primaryColor: string;
  secondaryColor: string;
  deepColor: string;
  seed: number;
}

export interface ImpactFrameState {
  active: boolean;
  remainingFrames: number;
  totalFrames: number;
  cooldownSec: number;
  mode: ImpactFrameMode;
  impactKind: BaseImpactFrameKind;
  focusX: number;
  focusY: number;
  dirX: number;
  dirY: number;
  primaryColor: string;
  secondaryColor: string;
}

export const GROUND_DECAL_POOL_SIZE = 16;
export const IMPACT_FRAME_COOLDOWN_SEC = 0.8;

interface FloorDecal {
  active: boolean;
  kind: 'skid' | 'impact_ring';
  x: number;
  y: number;
  dirX: number;
  width: number;
  life: number;
  maxLife: number;
  color: string;
}

interface FloatingCallout {
  active: boolean;
  text: string;
  category: CalloutCategory;
  style: CalloutStyle;
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  scale: number;
}

export function createDefaultVfxSettings(): VfxSettings {
  const preset = CONFIG.vfx.presets[CONFIG.vfx.defaultPreset];
  return {
    quality: CONFIG.vfx.defaultPreset,
    particleDensity: 1.0,
    glowIntensity: 1.0,
    trailLengthScale: preset.trailLengthScale,
    impactScale: 1.0,
    afterimageCount: preset.afterimageCap,
  };
}

export class EffectsManager {
  private readonly pool: PooledParticle[] = [];
  private cursor: number = 0;
  private activeParticleCount: number = 0;
  private readonly floorDecals: FloorDecal[] = [];
  private floorDecalCursor: number = 0;
  private readonly groundDecals: GroundDecalState[] = [];
  private groundDecalCursor: number = 0;
  private readonly callouts: FloatingCallout[] = [];
  private readonly rng = new SeededRng(0x20261205);
  private readonly lifecycleScratch: VfxLifecycleSample = { alpha: 1, scaleMult: 1, phase: 'peak' };
  private settings: VfxSettings = createDefaultVfxSettings();

  private readonly impactFrameState: ImpactFrameState = {
    active: false,
    remainingFrames: 0,
    totalFrames: 0,
    cooldownSec: 0,
    mode: 'none',
    impactKind: 'bw',
    focusX: 640,
    focusY: 300,
    dirX: 1,
    dirY: 0,
    primaryColor: '#FFFFFF',
    secondaryColor: '#18181F',
  };

  private readonly speedLineState: SpeedLineState = {
    timer: 0,
    intensity: 0,
    originX: 640,
    originY: 300,
    dirX: 0,
    dirY: 0,
    color: '#FFFDF5',
    seed: 1,
  };
  private readonly skillVfxHost: SkillVfxHost;
  private renderBackdrop: VfxRenderBackdrop = 'court';
  private activeSpawnRank: CharacterRank = 'A';
  private activeSpawnCharHeightH: number = VFX_DEFAULT_CHAR_HEIGHT_H;
  private activeSpawnIsBlockShield: boolean = false;

  constructor() {
    this.skillVfxHost = {
      rng: this.rng,
      spawnParticle: (spec) => this.spawnParticle(spec),
      getScaledCount: (base, minCount = 1) => this.getScaledCount(base, minCount),
      getSettings: () => this.settings,
      hexWithAlpha: (hex, alpha) => hexWithAlpha(hex, alpha),
      spawnGroundDecal: (
        x,
        y,
        kind,
        rank,
        primaryColor,
        secondaryColor,
        deepColor,
        radius,
        durationSec,
      ) =>
        this.spawnGroundDecal(
          x,
          y,
          kind,
          rank,
          primaryColor,
          secondaryColor,
          deepColor,
          radius,
          durationSec,
        ),
      triggerImpactFrame: (rank, materialId, focusX, focusY, dirX, dirY) =>
        this.triggerImpactFrame(rank, materialId, focusX, focusY, dirX, dirY),
    };
    for (let i = 0; i < CONFIG.juice.particlePoolSize; i++) {
      this.pool.push({
        active: false,
        kind: 'spark',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        ax: 0,
        ay: 0,
        drag: 0,
        size: 6,
        endSize: 0,
        aspectY: 1,
        rot: 0,
        vRot: 0,
        life: 0,
        maxLife: 0.3,
        curve: 'snap_out',
        color: '#FFF7E9',
        colorEnd: '#FFF7E9',
        glowColor: '#FFD447',
        highlightColor: '#FFFFFF',
        glowAlpha: 0.65,
        alphaScale: 1,
        strokeColor: CONFIG.art.outlineColor,
        stretchFactor: 0,
        seed: i + 1,
        variantVal: 0.5,
        isSecondary: false,
        useLighter: true,
        deepColor: undefined,
        rank: 'A',
        charHeightH: VFX_DEFAULT_CHAR_HEIGHT_H,
        isBlockShield: false,
        renderLayer: 'front',
      });
    }
    for (let i = 0; i < 12; i++) {
      this.floorDecals.push({
        active: false,
        kind: 'skid',
        x: 0,
        y: CONFIG.court.floorY,
        dirX: 1,
        width: 24,
        life: 0,
        maxLife: 0.55,
        color: '#8E6240',
      });
    }
    for (let i = 0; i < GROUND_DECAL_POOL_SIZE; i++) {
      this.groundDecals.push({
        active: false,
        kind: 'scorch',
        x: 0,
        y: CONFIG.court.floorY,
        radius: 46,
        life: 0,
        maxLife: 0.75,
        primaryColor: '#FF5C47',
        secondaryColor: '#FFD447',
        deepColor: '#231820',
        seed: i + 1,
      });
    }
    // Strictly 2 dedicated slots (0 = timing grade, 1 = play/event callout) to guarantee zero rally text spam!
    for (let i = 0; i < 2; i++) {
      this.callouts.push({
        active: false,
        text: '',
        category: i === 0 ? 'grade' : 'play',
        style: 'neutral',
        x: 0,
        y: 0,
        vy: -42,
        life: 0,
        maxLife: 0.78,
        color: '#FFF7E9',
        scale: 1,
      });
    }
  }

  public getQualityPreset(): VfxQualityPreset {
    return this.settings.quality;
  }

  public setQualityPreset(preset: VfxQualityPreset): void {
    const cfg = CONFIG.vfx.presets[preset];
    this.settings.quality = preset;
    this.settings.trailLengthScale = cfg.trailLengthScale;
    this.settings.afterimageCount = cfg.afterimageCap;
  }

  public getVfxSettings(): VfxSettings {
    return { ...this.settings };
  }

  public setVfxSettings(patch: Partial<VfxSettings>): void {
    if (patch.quality && patch.quality !== this.settings.quality) {
      this.setQualityPreset(patch.quality);
    }
    if (typeof patch.particleDensity === 'number' && Number.isFinite(patch.particleDensity)) {
      this.settings.particleDensity = Math.max(0.25, Math.min(1.6, patch.particleDensity));
    }
    if (typeof patch.glowIntensity === 'number' && Number.isFinite(patch.glowIntensity)) {
      this.settings.glowIntensity = Math.max(0, Math.min(1.5, patch.glowIntensity));
    }
    if (typeof patch.trailLengthScale === 'number' && Number.isFinite(patch.trailLengthScale)) {
      this.settings.trailLengthScale = Math.max(0.25, Math.min(1.6, patch.trailLengthScale));
    }
    if (typeof patch.impactScale === 'number' && Number.isFinite(patch.impactScale)) {
      this.settings.impactScale = Math.max(0.5, Math.min(1.6, patch.impactScale));
    }
    if (typeof patch.afterimageCount === 'number' && Number.isFinite(patch.afterimageCount)) {
      this.settings.afterimageCount = Math.max(0, Math.min(4, Math.round(patch.afterimageCount)));
    }
    if (typeof patch.reducedMotion === 'boolean') {
      this.settings.reducedMotion = patch.reducedMotion;
      if (patch.reducedMotion) {
        this.impactFrameState.active = false;
        this.impactFrameState.remainingFrames = 0;
        this.speedLineState.timer = 0;
      }
    }
  }

  public isReducedMotion(): boolean {
    return Boolean(this.settings.reducedMotion);
  }

  public setReducedMotion(enabled: boolean): void {
    this.setVfxSettings({ reducedMotion: enabled });
  }

  public setRenderBackdrop(backdrop: VfxRenderBackdrop): void {
    this.renderBackdrop = backdrop;
  }

  public getRenderBackdrop(): VfxRenderBackdrop {
    return this.renderBackdrop;
  }

  public setActiveCharHeightH(charHeightH: number): void {
    this.activeSpawnCharHeightH = Math.max(64, charHeightH);
  }

  public getScaledCount(baseCount: number, minCount: number = 1): number {
    const presetCfg = CONFIG.vfx.presets[this.settings.quality];
    const scaled = Math.round(
      baseCount * presetCfg.particleCountScale * this.settings.particleDensity,
    );
    return Math.max(minCount, scaled);
  }

  public getPoolCapacity(): number {
    return this.pool.length;
  }

  public getTelemetry(): VfxTelemetry {
    let calloutCount = 0;
    for (let i = 0; i < this.callouts.length; i++) {
      if (this.callouts[i].active) calloutCount++;
    }
    const speedActive = this.speedLineState.timer > 0;
    return {
      activeParticles: this.activeParticleCount,
      poolCapacity: this.pool.length,
      quality: this.settings.quality,
      activeSpeedLines: speedActive,
      activeCallouts: calloutCount,
      activeEffects: this.activeParticleCount + calloutCount + (speedActive ? 1 : 0),
    };
  }

  public reseed(seed: number): void {
    this.rng.setSeed(seed);
  }

  public getRngSeed(): number {
    return this.rng.getSeed();
  }

  public nextRandom(): number {
    return this.rng.next();
  }

  public getActiveParticleState(): Array<{
    kind: VfxParticleShape;
    x: number;
    y: number;
    vx: number;
    vy: number;
    rot: number;
    color: string;
    glowColor: string;
    useLighter: boolean;
    deepColor?: string;
  }> {
    const out: Array<{
      kind: VfxParticleShape;
      x: number;
      y: number;
      vx: number;
      vy: number;
      rot: number;
      color: string;
      glowColor: string;
      useLighter: boolean;
      deepColor?: string;
    }> = [];
    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i];
      if (!p.active) continue;
      out.push({
        kind: p.kind,
        x: p.x,
        y: p.y,
        vx: p.vx,
        vy: p.vy,
        rot: p.rot,
        color: p.color,
        glowColor: p.glowColor,
        useLighter: p.useLighter,
        deepColor: p.deepColor,
      });
    }
    return out;
  }

  public getSpeedLineState(): {
    active: boolean;
    dirX: number;
    dirY: number;
    color: string;
    intensity: number;
  } {
    return {
      active: this.speedLineState.timer > 0,
      dirX: this.speedLineState.dirX,
      dirY: this.speedLineState.dirY,
      color: this.speedLineState.color,
      intensity: this.speedLineState.intensity,
    };
  }

  private courtInk = new CourtInk();
  private vfxPackId: VfxPackId = 'additive_atlas';
  private readonly additiveEmitter = new AdditiveMultiEmitterSystem();
  private readonly impactPostFx = new ImpactPostFxController();

  public setVfxPack(packId: VfxPackId): void {
    if (this.vfxPackId === packId) return;
    this.vfxPackId = packId;
    this.additiveEmitter.clear();
    this.impactPostFx.clear();
  }

  public getVfxPack(): VfxPackId {
    return this.vfxPackId;
  }

  public getAdditiveActiveCount(): number {
    return this.additiveEmitter.getActiveCount();
  }

  public isImpactPostFxActive(): boolean {
    return this.impactPostFx.isActive();
  }

  private getAdditiveDensityScale(): number {
    const presetCfg = CONFIG.vfx.presets[this.settings.quality];
    return Math.max(0.45, presetCfg.particleCountScale * this.settings.particleDensity);
  }

  public clear(): void {
    this.courtInk.clear();
    this.additiveEmitter.clear();
    this.impactPostFx.clear();
    for (let i = 0; i < this.pool.length; i++) this.pool[i].active = false;
    for (let i = 0; i < this.floorDecals.length; i++) this.floorDecals[i].active = false;
    for (let i = 0; i < this.groundDecals.length; i++) this.groundDecals[i].active = false;
    for (let i = 0; i < this.callouts.length; i++) this.callouts[i].active = false;
    this.activeParticleCount = 0;
    this.speedLineState.timer = 0;
    this.impactFrameState.active = false;
    this.impactFrameState.remainingFrames = 0;
    this.impactFrameState.cooldownSec = 0;
  }

  private alloc(): PooledParticle {
    const presetCfg = CONFIG.vfx.presets[this.settings.quality];
    const cap = Math.min(this.pool.length, presetCfg.maxActiveParticles);
    const p = this.pool[this.cursor % cap];
    this.cursor = (this.cursor + 1) % cap;
    if (!p.active) {
      p.active = true;
      this.activeParticleCount += 1;
    }
    return p;
  }

  public spawnParticle(opts: SpawnParticleOptions): void {
    const presetCfg = CONFIG.vfx.presets[this.settings.quality];
    if (opts.isSecondary && !presetCfg.secondaryLayerEnabled) return;

    const p = this.alloc();
    p.kind = opts.kind;
    p.courtFleck = opts.courtFleck;
    p.x = opts.x;
    p.y = opts.y;
    p.vx = opts.vx ?? 0;
    p.vy = opts.vy ?? 0;
    p.ax = opts.ax ?? 0;
    p.ay = opts.ay ?? 0;
    p.drag = opts.drag ?? 0;
    p.size = opts.size;
    p.endSize = opts.endSize ?? opts.size * 0.25;
    p.aspectY = opts.aspect ?? opts.aspectY ?? 1;
    p.rot = opts.rot ?? 0;
    p.vRot = opts.vRot ?? 0;
    p.life = 0;
    p.maxLife = Math.max(0.05, opts.maxLife);
    p.curve = opts.curve ?? 'snap_out';
    p.color = opts.color;
    p.colorEnd = opts.colorEnd ?? opts.color;
    p.glowColor = opts.glowColor ?? opts.color;
    p.highlightColor = opts.highlightColor ?? '#FFFFFF';
    p.glowAlpha = opts.glowAlpha ?? 0.65;
    p.alphaScale = opts.alphaScale ?? 1;
    p.strokeColor = opts.strokeColor ?? CONFIG.art.outlineColor;
    p.stretchFactor = opts.stretchFactor ?? 0;
    p.seed = opts.seed ?? ((this.rng.next() * 10000) | 0) + 1;
    p.variantVal = opts.variantVal ?? 0.5;
    p.isSecondary = Boolean(opts.isSecondary);
    p.useLighter = opts.useLighter !== undefined ? opts.useLighter : opts.kind !== 'dust';
    p.deepColor = opts.deepColor;
    p.rank = opts.rank ?? this.activeSpawnRank;
    p.charHeightH = opts.charHeightH ?? this.activeSpawnCharHeightH;
    p.isBlockShield = opts.isBlockShield ?? this.activeSpawnIsBlockShield;
    p.spikeComponent = opts.spikeComponent;
    p.spikeShardTemplate = opts.spikeShardTemplate;
    p.spikeRingShape = opts.spikeRingShape;
    p.spikeRingMotif = opts.spikeRingMotif;
    p.spikeConcentric = opts.spikeConcentric;
    p.spikeSmearSweepDeg = opts.spikeSmearSweepDeg;
    p.spikeSmearStarTip = opts.spikeSmearStarTip;
    p.spikeRingFillAlpha = opts.spikeRingFillAlpha;
    p.spikeCrackBranches = opts.spikeCrackBranches;
    p.facing = opts.facing;
    p.baseSoftKind = opts.baseSoftKind;
    p.bespokeCharId = opts.bespokeCharId;
    p.celParticleType = opts.celParticleType;

    // Rule 3: Route large fill shapes to BACK layer behind the character so the head/face (0.75H-1.0H) stays unobstructed
    if (opts.renderLayer) {
      p.renderLayer = opts.renderLayer;
    } else {
      const peakR = Math.max(p.size, p.endSize);
      const isLargeFillKind =
        p.kind === 'flash' ||
        p.kind === 'plate' ||
        p.kind === 'ring' ||
        p.kind === 'shockwave' ||
        p.kind === 'flame' ||
        p.kind === 'slash' ||
        p.kind === 'arc' ||
        p.kind === 'dust' ||
        (p.kind === 'star' && peakR > p.charHeightH * VFX_FRONT_FILL_MAX_RADIUS_H);
      p.renderLayer = isLargeFillKind ? 'back' : 'front';
    }
  }

  private withSpawnContext<T>(
    rank: CharacterRank | undefined,
    isBlockShield: boolean,
    fn: () => T,
  ): T {
    const prevRank = this.activeSpawnRank;
    const prevShield = this.activeSpawnIsBlockShield;
    this.activeSpawnRank = rank ?? 'A';
    this.activeSpawnIsBlockShield = isBlockShield;
    try {
      return fn();
    } finally {
      this.activeSpawnRank = prevRank;
      this.activeSpawnIsBlockShield = prevShield;
    }
  }

  public spawnDirectionalSmearArc(
    x: number,
    y: number,
    swingAngle: number,
    sig: SkillVfxSignature,
    radius: number = 46,
    durationSec: number = 0.15,
  ): void {
    this.withSpawnContext(sig.rank, false, () => {
      emitDirectionalSmearArc(this.skillVfxHost, x, y, swingAngle, sig, radius, durationSec);
    });
  }

  public spawnGroundDecal(
    x: number,
    y: number,
    kind: GroundDecalKind,
    rank: CharacterRank,
    primaryColor: string,
    secondaryColor: string = primaryColor,
    deepColor: string = '#231820',
    radius: number = 46,
    durationSec: number = 0.75,
  ): boolean {
    const policy = RANK_VFX_POLICY[rank];
    if (!policy || !policy.enableGroundDecal) {
      return false;
    }

    this.courtInk.add(18, x, y, 1, 0, kind, radius, durationSec);
    const slot = this.groundDecals[this.groundDecalCursor];
    this.groundDecalCursor = (this.groundDecalCursor + 1) % this.groundDecals.length;
    slot.active = true;
    slot.kind = kind;
    slot.x = x;
    slot.y = y;
    slot.radius = Math.max(22, Math.min(96, radius * this.settings.impactScale));
    slot.life = 0;
    slot.maxLife = Math.max(0.55, Math.min(1.0, durationSec));
    slot.primaryColor = primaryColor;
    slot.secondaryColor = secondaryColor;
    slot.deepColor = deepColor;
    slot.seed = ((this.rng.next() * 10000) | 0) + 1;
    return true;
  }

  public getActiveGroundDecals(): GroundDecalState[] {
    return this.groundDecals.filter((d) => d.active).map((d) => ({ ...d }));
  }

  public triggerImpactFrame(
    rank: CharacterRank,
    materialId: VfxMaterialId,
    focusX: number,
    focusY: number,
    dirX: number = 1,
    dirY: number = 0,
  ): boolean {
    const policy = RANK_VFX_POLICY[rank];
    const mat = VFX_MATERIALS[materialId];
    if (!policy || policy.impactFrameFrames <= 0 || !mat || mat.impactFrameMode === 'none') {
      return false;
    }
    if (this.impactFrameState.cooldownSec > 0) {
      return false;
    }

    const dirLen = Math.hypot(dirX, dirY);
    const isSSImpact =
      rank === 'SS' &&
      (mat.impactFrameMode === 'crimson_invert' || mat.impactFrameMode === 'prism_glitch');
    const frameCount = isSSImpact
      ? CONFIG.vfx.exclusiveOverlays.ssImpactFrameCount
      : policy.impactFrameFrames;
    const impactKind: BaseImpactFrameKind =
      mat.impactFrameMode === 'crimson_invert'
        ? 'crimson_invert'
        : mat.impactFrameMode === 'prism_glitch'
          ? 'prism_glitch'
          : 'bw';

    this.impactFrameState.active = true;
    this.courtInk.add(
      impactKind === 'bw' ? 22 : impactKind === 'crimson_invert' ? 23 : 24,
      focusX,
      focusY,
    );
    this.impactFrameState.remainingFrames = frameCount;
    this.impactFrameState.totalFrames = frameCount;
    this.impactFrameState.cooldownSec = IMPACT_FRAME_COOLDOWN_SEC;
    this.impactFrameState.mode = mat.impactFrameMode;
    this.impactFrameState.impactKind = impactKind;
    this.impactFrameState.focusX = focusX;
    this.impactFrameState.focusY = focusY;
    this.impactFrameState.dirX = dirLen > 0.01 ? dirX / dirLen : 1;
    this.impactFrameState.dirY = dirLen > 0.01 ? dirY / dirLen : 0;
    this.impactFrameState.primaryColor = mat.colorPrimary;
    this.impactFrameState.secondaryColor = mat.colorSecondary;
    if (this.vfxPackId === 'additive_atlas') {
      this.impactPostFx.trigger({
        tier: rank === 'S' || rank === 'S+' || rank === 'SS' ? 'ultimate' : 'heavy',
        x: focusX,
        y: focusY,
        accentColor: mat.colorPrimary,
        secondaryColor: mat.colorSecondary,
        intensity: rank === 'SS' ? 1.55 : rank === 'S+' ? 1.35 : 1.15,
      });
    }
    return true;
  }

  public getImpactFrameState(): ImpactFrameState {
    return { ...this.impactFrameState };
  }

  /**
   * Triggers any Base Soft Color or Board 07 SS Impact Frame (bw, invert, glitch, crimson_invert, prism_glitch).
   */
  public triggerBaseImpactFrame(
    kind: BaseImpactFrameKind,
    focusX: number,
    focusY: number,
    frames: number = 2,
    bypassCooldown: boolean = false,
  ): boolean {
    if (this.settings.reducedMotion) {
      return false;
    }
    if (!bypassCooldown && this.impactFrameState.cooldownSec > 0) {
      return false;
    }
    const mode: ImpactFrameMode =
      kind === 'bw'
        ? 'bw_flash'
        : kind === 'invert' || kind === 'crimson_invert'
          ? 'crimson_invert'
          : 'prism_glitch';
    const clampedFrames = Math.max(1, Math.min(4, Math.round(frames)));
    this.impactFrameState.active = true;
    this.courtInk.add(kind === 'bw' ? 22 : kind.includes('invert') ? 23 : 24, focusX, focusY);
    this.impactFrameState.remainingFrames = clampedFrames;
    this.impactFrameState.totalFrames = clampedFrames;
    this.impactFrameState.cooldownSec = bypassCooldown ? 0 : IMPACT_FRAME_COOLDOWN_SEC;
    this.impactFrameState.mode = mode;
    this.impactFrameState.impactKind = kind;
    this.impactFrameState.focusX = focusX;
    this.impactFrameState.focusY = focusY;
    this.impactFrameState.dirX = 1;
    this.impactFrameState.dirY = 0;
    this.impactFrameState.primaryColor =
      kind === 'bw' ? SOFT_COLOR_PALETTE.pureWhite : SOFT_COLOR_PALETTE.pureBlack;
    this.impactFrameState.secondaryColor =
      kind === 'bw' ? SOFT_COLOR_PALETTE.pureBlack : SOFT_COLOR_PALETTE.pureWhite;
    return true;
  }

  public spawnImpactFlash(x: number, y: number, color: string, radius: number = 68): void {
    const scaledR = radius * this.settings.impactScale;
    this.spawnParticle({
      kind: 'flash',
      x,
      y,
      size: scaledR * 0.48,
      endSize: scaledR * 1.28,
      rot: this.rng.next() * Math.PI,
      maxLife: 0.13,
      curve: 'snap_out',
      color: '#FFFFFF',
      colorEnd: color,
      glowColor: color,
      highlightColor: '#FFFFFF',
      glowAlpha: 0.88,
      strokeColor: color,
    });
  }

  public spawnSkillCharge(
    x: number,
    y: number,
    auraColor: string,
    accentColor: string,
    count: number = 3,
  ): void {
    if (this.vfxPackId === 'additive_atlas') {
      this.additiveEmitter.emitChargeAura(
        x,
        y,
        makeElementalPalette(auraColor, accentColor),
        Math.min(1.3, 0.75 + count * 0.1),
        this.getAdditiveDensityScale(),
      );
    }
    emitSkillCharge(this.skillVfxHost, x, y, auraColor, accentColor, count);
  }

  /**
   * Emits material-accurate windup/charge motes tailored to each character's signature skill.
   */
  public spawnSkillChargeSignature(
    x: number,
    y: number,
    sig: SkillVfxSignature,
    count: number = 3,
  ): void {
    if (this.vfxPackId === 'additive_atlas') {
      this.additiveEmitter.emitChargeAura(
        x,
        y,
        makeElementalPalette(sig.primaryColor, sig.secondaryColor, sig.coreColor),
        Math.min(1.4, 0.8 + count * 0.12),
        this.getAdditiveDensityScale(),
      );
    }
    emitSkillChargeSignature(this.skillVfxHost, x, y, sig, count);
  }

  /**
   * Emits a distinctive activation flourish around the athlete when a skill is armed.
   */
  public spawnSkillActivationSignature(x: number, y: number, sig: SkillVfxSignature): void {
    const isBlock = resolveSkillTriggerKind(sig) === 'block';
    this.withSpawnContext(sig.rank, isBlock, () => {
      emitSkillActivationSignature(this.skillVfxHost, x, y, sig);
    });
  }

  /**
   * Emits an orbital guidance ring and motes around a rising set ball buffed by a Setter skill.
   */
  public spawnSkillSetBuffMote(
    ballX: number,
    ballY: number,
    sig: SkillVfxSignature,
    ballVx: number = 0,
    ballVy: number = -120,
  ): void {
    this.withSpawnContext(sig.rank, false, () => {
      emitSkillSetBuffMote(this.skillVfxHost, ballX, ballY, sig, ballVx, ballVy);
    });
  }

  /**
   * Emits the signature contact burst for a specific character's skill material.
   * Layered across glow, body, core, and highlight passes without visual mush.
   */
  public spawnSkillImpactSignature(
    x: number,
    y: number,
    dirX: number,
    dirY: number,
    sig: SkillVfxSignature,
    forceScale: number = 1.25,
    explicitImpactAngle?: number,
  ): void {
    const isBlock = resolveSkillTriggerKind(sig) === 'block';
    if (this.vfxPackId === 'additive_atlas') {
      const palette = makeElementalPalette(sig.primaryColor, sig.secondaryColor, sig.coreColor);
      const isHighRank = sig.rank === 'S' || sig.rank === 'S+' || sig.rank === 'SS';
      if (isBlock) {
        this.additiveEmitter.emitBlockBurst(
          x,
          y,
          dirX || 1,
          palette,
          true,
          this.getAdditiveDensityScale(),
        );
      } else {
        this.additiveEmitter.emitSpikeBurst(
          x,
          y,
          dirX,
          dirY,
          palette,
          Math.max(1.15, forceScale * (isHighRank ? 1.2 : 1.0)),
          this.getAdditiveDensityScale(),
        );
      }
      this.impactPostFx.trigger({
        tier: isHighRank ? 'ultimate' : 'heavy',
        x,
        y,
        accentColor: sig.primaryColor,
        secondaryColor: sig.secondaryColor,
        intensity: sig.rank === 'SS' ? 1.55 : sig.rank === 'S+' ? 1.38 : 1.15,
      });
    }
    this.withSpawnContext(sig.rank, isBlock, () => {
      emitSkillImpactSignature(
        this.skillVfxHost,
        x,
        y,
        dirX,
        dirY,
        sig,
        forceScale,
        explicitImpactAngle,
      );
    });
  }

  /**
   * Emits a subtle, material-accurate trailing mote during active skill ball flight.
   */
  public spawnSkillFlightMote(
    x: number,
    y: number,
    vx: number,
    vy: number,
    sig: SkillVfxSignature,
  ): void {
    if (this.vfxPackId === 'additive_atlas') {
      this.additiveEmitter.emitFlightSpark(
        x,
        y,
        vx,
        vy,
        makeElementalPalette(sig.primaryColor, sig.secondaryColor, sig.coreColor),
        sig.rank === 'SS' || sig.rank === 'S+' ? 1.2 : 0.95,
      );
    }
    this.withSpawnContext(sig.rank, false, () => {
      emitSkillFlightMote(this.skillVfxHost, x, y, vx, vy, sig);
    });
  }

  /**
   * Triggers one of the 18 S+/SS exclusive skill VFX scripts (`exc_*`) and updates
   * world-space overlays (`EXCLUSIVE_SKILL_OVERLAYS`).
   */
  public triggerExclusiveSkillVfx(payload: ExclusiveSkillTriggerPayload): boolean {
    const skillId = payload.skillId ?? payload.skillVfxId;
    if (!skillId || !skillId.startsWith('exc_' + payload.characterId + '_')) return false;
    this.courtInk.special(payload);
    const isSS = payload.characterId === 'nc_nhan' || payload.characterId === 'cn_nghiem';
    if (this.vfxPackId === 'additive_atlas') {
      const spec = getCharacterVfxSpec(payload.characterId);
      const primary = spec?.palette?.[0] ?? (isSS ? '#FF3864' : '#38D9FF');
      const secondary = spec?.palette?.[1] ?? (isSS ? '#FFD447' : '#7C4DFF');
      const core = spec?.palette?.[2] ?? '#FFFDF5';
      const palette = makeElementalPalette(primary, secondary, core);
      if (payload.phase === 'impact') {
        this.additiveEmitter.emitSpikeBurst(
          payload.x,
          payload.y,
          payload.dirX ?? 1,
          payload.dirY ?? 0.25,
          palette,
          isSS ? 1.7 : 1.45,
          this.getAdditiveDensityScale(),
        );
        this.impactPostFx.trigger({
          tier: 'ultimate',
          x: payload.x,
          y: payload.y,
          accentColor: primary,
          secondaryColor: secondary,
          intensity: isSS ? 1.6 : 1.35,
        });
      } else {
        this.additiveEmitter.emitChargeAura(
          payload.x,
          payload.y,
          palette,
          1.25,
          this.getAdditiveDensityScale(),
        );
      }
    }
    if (isSS && payload.phase === 'impact') {
      const matId = payload.characterId === 'nc_nhan' ? 'crimson_eclipse' : 'multiverse_prism';
      this.triggerImpactFrame(
        'SS',
        matId,
        payload.x,
        payload.y,
        payload.dirX ?? 1,
        payload.dirY ?? 0,
      );
    }
    return true;
  }

  public drawExclusiveSkillOverlays(ctx: CanvasRenderingContext2D): void {}

  public spawnImpactBurst(
    x: number,
    y: number,
    grade: TimingGrade | 'BLOCK' | 'FLOAT' | 'ACE',
    isHeavy: boolean,
    forceScale: number = 1.0,
    customColor?: string,
    dirX: number = 0,
    dirY: number = 0,
  ): void {
    if (this.vfxPackId === 'additive_atlas') {
      const primary =
        customColor ??
        (grade === 'PERFECT' || grade === 'ACE'
          ? '#FFD447'
          : grade === 'BLOCK'
            ? '#38D9FF'
            : grade === 'GOOD'
              ? '#5CE1FF'
              : '#FFE7A8');
      const secondary =
        grade === 'PERFECT' || grade === 'ACE'
          ? '#FF6B35'
          : grade === 'BLOCK'
            ? '#2563EB'
            : '#38BDF8';
      const palette = makeElementalPalette(primary, secondary);
      if (grade === 'BLOCK') {
        this.additiveEmitter.emitBlockBurst(
          x,
          y,
          dirX || 1,
          palette,
          isHeavy,
          this.getAdditiveDensityScale(),
        );
      } else if (grade === 'FLOAT') {
        this.additiveEmitter.emitCushionBurst(x, y, palette, 0.85, this.getAdditiveDensityScale());
      } else {
        const mult =
          grade === 'PERFECT' || grade === 'ACE'
            ? Math.max(1.22, forceScale * 1.12)
            : isHeavy
              ? Math.max(1.1, forceScale)
              : Math.min(0.95, Math.max(0.65, forceScale * 0.8));
        this.additiveEmitter.emitSpikeBurst(
          x,
          y,
          dirX || 1,
          dirY || 0.25,
          palette,
          mult,
          this.getAdditiveDensityScale(),
        );
      }
      // Tier 2 Post-FX on Perfect / Heavy / Ace / Block hits; Tier 1 normal hits stay crisp with no flash
      if (grade === 'PERFECT' || grade === 'ACE' || isHeavy || forceScale >= 1.18) {
        this.impactPostFx.trigger({
          tier: grade === 'ACE' || forceScale >= 1.55 ? 'ultimate' : 'heavy',
          x,
          y,
          accentColor: primary,
          secondaryColor: secondary,
          intensity: Math.min(1.4, Math.max(0.85, forceScale)),
        });
      }
    }
    if (grade === 'PERFECT' || grade === 'GOOD' || grade === 'NORMAL')
      this.courtInk.add(grade === 'PERFECT' ? 10 : grade === 'GOOD' ? 11 : 12, x, y, dirX, dirY);
    else if (grade === 'FLOAT') this.spawnFloatWisp(x, y, dirX, dirY);
    if (grade !== 'PERFECT' && grade !== 'GOOD' && grade !== 'NORMAL') return;
    const pairs = this.settings.quality === 'low' ? 1 : this.settings.quality === 'medium' ? 2 : 3;
    for (let i = 0; i < pairs; i++)
      for (const sign of [-1, 1]) {
        const a = Math.atan2(dirY, dirX) + sign * (1.42 + i * 0.37);
        const v = (125 + i * 38) * Math.min(1.45, forceScale);
        this.spawnParticle({
          courtFleck: true,
          kind: 'slash',
          x: x + 13 * Math.cos(a),
          y: y + 13 * Math.sin(a),
          vx: v * Math.cos(a),
          vy: v * Math.sin(a),
          rot: a,
          drag: 3,
          size: 7 + i * 2,
          color: '#fffdf4',
          maxLife: 0.16 + i * 0.018,
          seed: 1 + i,
          useLighter: false,
        });
      }
  }

  /**
   * 13 SHIELD BREAK I, 14 SHIELD BREAK II, 15 SHIELD BREAK III (Soft Color anime style).
   * Supports 3 escalating visual tiers matching Panels 13–15.
   */
  public spawnShieldBreakShatter(
    x: number,
    y: number,
    recoilDir: 1 | -1 = -1,
    level: 1 | 2 | 3 = 2,
    footX?: number,
    footY?: number,
  ): void {
    if (this.vfxPackId === 'additive_atlas') {
      const palette = makeElementalPalette('#FF5C6C', '#FF9F43');
      this.additiveEmitter.emitSpikeBurst(
        x,
        y,
        recoilDir,
        -0.15,
        palette,
        0.95 + level * 0.22,
        this.getAdditiveDensityScale(),
      );
      if (level >= 2) {
        this.impactPostFx.trigger({
          tier: level === 3 ? 'ultimate' : 'heavy',
          x,
          y,
          accentColor: '#FF5C6C',
          secondaryColor: '#FFD447',
          intensity: 0.9 + level * 0.18,
        });
      }
    }
    this.courtInk.add(12 + level, x, y, -recoilDir, 0);
    if (footX !== undefined && footY !== undefined)
      this.courtInk.add(19, footX, footY, -recoilDir, 0, 'step_turn');
  }

  /**
   * 20 FLOAT SERVE: Soft wavy sinusoidal white-cream air ribbons trailing behind floating ball.
   */
  public spawnFloatWisp(x: number, y: number, dirX: number = 1, dirY: number = 0): void {
    this.courtInk.add(20, x, y, dirX, dirY);
  }

  private allocFloorDecal(): FloorDecal {
    const d = this.floorDecals[this.floorDecalCursor];
    this.floorDecalCursor = (this.floorDecalCursor + 1) % this.floorDecals.length;
    d.active = true;
    return d;
  }

  /**
   * 19 FLOOR INTERACTIONS: Differentiated Soft Color floor effects for
   * TURN ('step_turn'), JUMP ('jump_takeoff'), LAND ('land'), DIVE ('dive'), SLAM ('spike_slam').
   */
  public spawnFloorInteraction(
    x: number,
    floorY: number,
    kind: FloorInteractionKind,
    dirX: number = 0,
    intensity: number = 1.0,
    accentColor?: string,
  ): void {
    if (kind === 'spike_slam') {
      this.spawnFloorSlam(
        x,
        floorY,
        intensity >= 1.32 ? 'skill' : intensity >= 1.05 ? 'heavy' : 'normal',
        accentColor,
      );
    } else {
      if (this.vfxPackId === 'additive_atlas' && kind === 'jump_takeoff' && intensity >= 1.15) {
        // Boom Jump takeoff burst + Tier 2 post-FX
        const col = accentColor ?? '#38D9FF';
        this.additiveEmitter.emitFloorSlam(
          x,
          floorY,
          makeElementalPalette(col, '#FFD447'),
          Math.min(1.4, intensity * 0.9),
          this.getAdditiveDensityScale(),
        );
        this.impactPostFx.trigger({
          tier: 'heavy',
          x,
          y: floorY - 24,
          accentColor: col,
          intensity: 0.95,
        });
      }
      this.courtInk.add(19, x, floorY, dirX, 0, kind);
    }
  }

  /**
   * 01 NORMAL FLOOR, 02 HARD FLOOR, 03 SKILL FLOOR (Soft Color anime style).
   */
  public spawnFloorSlam(
    x: number,
    floorY: number,
    tier: 'normal' | 'heavy' | 'skill',
    accentColor: string = SOFT_COLOR_PALETTE.coreWhite,
  ): void {
    if (this.vfxPackId === 'additive_atlas') {
      const primary =
        accentColor !== SOFT_COLOR_PALETTE.coreWhite
          ? accentColor
          : tier === 'skill'
            ? '#FF6B35'
            : tier === 'heavy'
              ? '#FFD447'
              : '#FFE8B8';
      const intensity = tier === 'skill' ? 1.55 : tier === 'heavy' ? 1.2 : 0.82;
      this.additiveEmitter.emitFloorSlam(
        x,
        floorY,
        makeElementalPalette(primary, '#FF9F43'),
        intensity,
        this.getAdditiveDensityScale(),
      );
      if (tier !== 'normal') {
        this.impactPostFx.trigger({
          tier: tier === 'skill' ? 'ultimate' : 'heavy',
          x,
          y: floorY - 12,
          accentColor: primary,
          intensity: tier === 'skill' ? 1.35 : 0.95,
        });
      }
    }
    this.courtInk.add(tier === 'normal' ? 1 : tier === 'heavy' ? 2 : 3, x, floorY);
  }

  /**
   * 04 POWER SERVE: Compact crisp white starburst at hand contact + 3 parallel tapered white motion streaks.
   */
  public spawnPowerServeVfx(
    x: number,
    y: number,
    dirX: number,
    dirY: number,
    color: string = SOFT_COLOR_PALETTE.coreWhite,
  ): void {
    if (this.vfxPackId === 'additive_atlas') {
      const primary = color !== SOFT_COLOR_PALETTE.coreWhite ? color : '#FFD447';
      this.additiveEmitter.emitSpikeBurst(
        x,
        y,
        dirX || 1,
        dirY || 0.1,
        makeElementalPalette(primary, '#FF6B35'),
        1.28,
        this.getAdditiveDensityScale(),
      );
      this.impactPostFx.trigger({
        tier: 'heavy',
        x,
        y,
        accentColor: primary,
        intensity: 1.05,
      });
    }
    this.courtInk.add(4, x, y, dirX, dirY);
  }

  /**
   * 05 RECEIVE: Curved white vibration arcs hugging the ball + small heel dust puff behind bracing player.
   */
  public spawnReceiveEventVfx(
    x: number,
    y: number,
    dirX: number,
    dirY: number,
    color: string = SOFT_COLOR_PALETTE.coreWhite,
    isHeavyDig: boolean = false,
    footX?: number,
    footY?: number,
  ): void {
    if (this.vfxPackId === 'additive_atlas') {
      const primary = color !== SOFT_COLOR_PALETTE.coreWhite ? color : '#5CE1FF';
      this.additiveEmitter.emitCushionBurst(
        x,
        y,
        makeElementalPalette(primary, '#38BDF8'),
        isHeavyDig ? 1.15 : 0.82,
        this.getAdditiveDensityScale(),
      );
    }
    this.courtInk.add(5, x, y, dirX, dirY);
    if (footX !== undefined && footY !== undefined)
      this.courtInk.add(19, footX, footY, dirX, 0, 'step_turn');
  }

  /**
   * 06 SET: Clean floating white horizontal ellipse ring under ball + twin 4-point diamond sparkles.
   */
  public spawnSetEventVfx(
    x: number,
    y: number,
    color: string = SOFT_COLOR_PALETTE.coreWhite,
  ): void {
    if (this.vfxPackId === 'additive_atlas') {
      const primary = color !== SOFT_COLOR_PALETTE.coreWhite ? color : '#A5F3FC';
      this.additiveEmitter.emitCushionBurst(
        x,
        y,
        makeElementalPalette(primary, '#60A5FA'),
        0.72,
        this.getAdditiveDensityScale(),
      );
    }
    this.courtInk.add(6, x, y, 0, -1);
  }

  /**
   * 07 BLOCK CONTACT, 16 BLOCK, 17 KILL BLOCK (Soft Color anime style).
   */
  public spawnBlockEventVfx(
    x: number,
    y: number,
    facing: 1 | -1,
    color: string = SOFT_COLOR_PALETTE.coreWhite,
    isPerfect: boolean = false,
    mode?: 'contact' | 'block' | 'kill_block',
    dirX: number = facing,
    dirY: number = 0.85,
  ): void {
    if (this.vfxPackId === 'additive_atlas') {
      const primary = color !== SOFT_COLOR_PALETTE.coreWhite ? color : '#38D9FF';
      const isKill = mode === 'kill_block' || (!mode && isPerfect);
      this.additiveEmitter.emitBlockBurst(
        x,
        y,
        dirX || facing,
        makeElementalPalette(primary, isKill ? '#FFD447' : '#2563EB'),
        isKill,
        this.getAdditiveDensityScale(),
      );
      if (isKill || mode === 'block') {
        this.impactPostFx.trigger({
          tier: isKill ? 'heavy' : 'heavy',
          x,
          y,
          accentColor: primary,
          intensity: isKill ? 1.18 : 0.82,
        });
      }
    }
    this.courtInk.add(
      mode === 'contact' ? 7 : mode === 'kill_block' || (!mode && isPerfect) ? 17 : 16,
      x,
      y,
      dirX,
      dirY,
    );
  }

  /**
   * 08 NET TOUCH: 2 pairs of short curved vibration ticks flanking ball + 3 upward impact ticks above net tape.
   */
  public spawnNetHitEventVfx(
    x: number,
    impactY: number,
    _dirX: number,
    _color: string = SOFT_COLOR_PALETTE.coreWhite,
  ): void {
    this.courtInk.add(8, x, impactY, _dirX);
  }

  /**
   * 09 SCORE: Vertical bright white light-beam pillar shooting straight up from floor impact +
   * radiating pale-gold trapezoidal rays surrounding ACE!.
   */
  public spawnPointScoredVfx(
    x: number,
    floorY: number,
    _teamColor: string = SOFT_COLOR_PALETTE.softGold,
    isAce: boolean = false,
  ): void {
    this.courtInk.add(9, x, floorY);
    if (isAce) this.spawnCallout('ACE!', x, Math.max(130, floorY - 124), '#fff7de', 1.15);
  }

  public spawnFloorDust(x: number, y: number, count: number = 6): void {
    const kind: FloorInteractionKind = count >= 9 ? 'dive' : count <= 3 ? 'step_turn' : 'land';
    this.spawnFloorInteraction(x, y, kind, 1, Math.max(0.75, count / 6));
  }

  public triggerSpeedLines(
    originX: number,
    originY: number,
    intensity: number = 1,
    dirX: number = 0,
    dirY: number = 0,
    color: string = '#FFFDF5',
  ): void {
    if (this.settings.reducedMotion) return;
    this.courtInk.add(21, originX, originY, dirX, dirY);
    this.speedLineState.timer = 0.26;
  }

  private classifyCallout(text: string): { category: CalloutCategory; style: CalloutStyle } {
    const upper = text.toUpperCase();
    if (upper.includes('PERFECT') || upper.includes('ACE') || upper.includes('MATCH POINT')) {
      return {
        category: upper.includes('MATCH POINT') || upper.includes('ACE') ? 'play' : 'grade',
        style: 'gold',
      };
    }
    if (upper.includes('BAD') || upper.includes('OFF TIMING') || upper.includes('LỆCH')) {
      return { category: 'grade', style: 'bad' };
    }
    if (
      upper.includes('GREAT') ||
      upper.includes('SPIKE') ||
      upper.includes('POWER') ||
      upper.includes('CROSS') ||
      upper.includes('LINE') ||
      upper.includes('CRIMSON') ||
      upper.includes('SCARLET') ||
      upper.includes('EMERALD')
    ) {
      return {
        category:
          upper.includes('SPIKE') ||
          upper.includes('POWER') ||
          upper.includes('CROSS') ||
          upper.includes('LINE') ||
          upper.includes('CRIMSON') ||
          upper.includes('SCARLET') ||
          upper.includes('EMERALD')
            ? 'play'
            : 'grade',
        style: 'coral',
      };
    }
    if (
      upper.includes('BLOCK') ||
      upper.includes('CHẮN') ||
      upper.includes('GOOD') ||
      upper.includes('SET') ||
      upper.includes('SLIDE') ||
      upper.includes('CHUYỀN') ||
      upper.includes('FLOAT') ||
      upper.includes('TEMPO') ||
      upper.includes('FROST') ||
      upper.includes('WALL') ||
      upper.includes('AEGIS')
    ) {
      return {
        category: upper.includes('GOOD') || upper.includes('NORMAL') ? 'grade' : 'play',
        style: 'sky',
      };
    }
    return { category: 'play', style: 'neutral' };
  }

  /**
   * Emits strictly ONE offset result label near the play, replacing any stale callout
   * so callouts never stack or obscure the ball, hand, or net trajectory.
   */
  public spawnSingleTouchCallout(
    text: string,
    x: number,
    y: number,
    color: string,
    scale: number = 1
  ): void {
    for (let i = 0; i < this.callouts.length; i++) {
      this.callouts[i].active = false;
    }
    this.spawnCallout(text, x, y, color, scale);
  }

  public getActiveCalloutCount(): number {
    let count = 0;
    for (let i = 0; i < this.callouts.length; i++) {
      if (this.callouts[i].active) count++;
    }
    return count;
  }

  /**
   * Spawns H-scaled point-of-contact VFX from a resolved TouchFeedbackPlan.
   * Works reliably even under reducedMotion (disabling fullscreen flashes while preserving
   * clear point-of-contact differentiation between normal spikes, Perfect Spikes, and blocks).
   */
  public spawnTouchFeedbackCue(
    plan: ResolvedTouchFeedbackPlan,
    packet: TouchFeedbackPacket
  ): void {
    const H = Math.max(64, packet.charHeightH || VFX_DEFAULT_CHAR_HEIGHT_H);
    const angle = Math.atan2(packet.outVy, packet.outVx);
    const ux = Math.cos(angle);
    const uy = Math.sin(angle);
    const baseColor = packet.color || '#FFF8E0';

    if (plan.vfxCue === 'short_arc') {
      // Receive / Set: short luminous arc along outgoing ball direction
      this.spawnParticle({
        kind: 'arc',
        x: packet.x + ux * 8,
        y: packet.y + uy * 8,
        vx: ux * 35,
        vy: uy * 35,
        size: plan.cueRadiusPx,
        endSize: plan.cueRadiusPx * 1.18,
        rot: angle,
        maxLife: plan.cueDurationSec,
        curve: 'snap_out',
        color: baseColor,
        colorEnd: '#FFFDF5',
        alphaScale: 0.72,
        charHeightH: H,
        renderLayer: 'front',
      });
    } else if (plan.vfxCue === 'tapered_trail') {
      // Normal Spike: clean tapered directional streak (80-120 ms)
      this.spawnParticle({
        kind: 'streak',
        x: packet.x,
        y: packet.y,
        vx: ux * 110,
        vy: uy * 110,
        size: plan.cueRadiusPx * 0.9,
        endSize: plan.cueRadiusPx * 0.35,
        rot: angle,
        maxLife: plan.trailFadeSec,
        curve: 'snap_out',
        color: baseColor,
        colorEnd: '#FFF8E0',
        alphaScale: 0.85,
        charHeightH: H,
        renderLayer: 'front',
      });
    } else if (plan.vfxCue === 'hand_flash_ring') {
      // Perfect Spike: crisp hand flash + expanding shockwave ring (120-180 ms)
      this.spawnParticle({
        kind: 'flash',
        x: packet.x,
        y: packet.y,
        size: Math.min(plan.cueRadiusPx * 0.55, H * VFX_WHITE_CORE_MAX_RADIUS_H),
        endSize: Math.min(plan.cueRadiusPx * 0.72, H * VFX_WHITE_CORE_MAX_RADIUS_H),
        rot: angle,
        maxLife: 0.085,
        curve: 'snap_out',
        color: '#FFFDF5',
        colorEnd: baseColor,
        alphaScale: VFX_WHITE_CORE_ACCENT_ALPHA,
        charHeightH: H,
        renderLayer: 'front',
      });
      this.spawnParticle({
        kind: 'ring',
        x: packet.x,
        y: packet.y,
        size: plan.cueRadiusPx * 0.45,
        endSize: plan.cueRadiusPx * 1.15,
        rot: angle,
        maxLife: plan.cueDurationSec,
        curve: 'snap_out',
        color: baseColor,
        colorEnd: '#FFF8E0',
        alphaScale: 0.9,
        charHeightH: H,
        renderLayer: 'front',
      });
    } else if (plan.vfxCue === 'block_deflect') {
      // Block Success: crisp rebound deflection arc oriented along new rebound direction
      this.spawnParticle({
        kind: 'slash',
        x: packet.x,
        y: packet.y,
        vx: ux * 40,
        vy: uy * 40,
        size: plan.cueRadiusPx * 0.85,
        endSize: plan.cueRadiusPx * 1.12,
        rot: angle,
        maxLife: plan.cueDurationSec,
        curve: 'snap_out',
        color: baseColor,
        colorEnd: '#E8F7FF',
        alphaScale: 0.9,
        charHeightH: H,
        renderLayer: 'front',
      });
    } else {
      // Block Break / Special Skill: one bold signature shockwave that shrinks fast after peak
      this.spawnParticle({
        kind: 'shockwave',
        x: packet.x,
        y: packet.y,
        size: plan.cueRadiusPx * 0.65,
        endSize: plan.cueRadiusPx * 1.18,
        rot: angle,
        maxLife: plan.cueDurationSec,
        curve: 'snap_out',
        color: baseColor,
        colorEnd: '#FFF8E0',
        alphaScale: 0.92,
        charHeightH: H,
        renderLayer: 'front',
      });
      this.spawnParticle({
        kind: 'flash',
        x: packet.x,
        y: packet.y,
        size: Math.min(plan.cueRadiusPx * 0.6, H * VFX_WHITE_CORE_MAX_RADIUS_H),
        endSize: Math.min(plan.cueRadiusPx * 0.25, H * VFX_WHITE_CORE_MAX_RADIUS_H),
        rot: angle,
        maxLife: 0.095,
        curve: 'snap_out',
        color: '#FFFDF5',
        colorEnd: baseColor,
        alphaScale: VFX_WHITE_CORE_ACCENT_ALPHA,
        charHeightH: H,
        renderLayer: 'front',
      });
    }

    if (plan.calloutText) {
      this.spawnSingleTouchCallout(
        plan.calloutText,
        plan.calloutX,
        plan.calloutY,
        baseColor,
        plan.kind === 'perfect_spike' || plan.kind === 'special_skill' || plan.kind === 'block_break'
          ? 1.08
          : 0.94
      );
    }
  }

  public spawnCallout(text: string, x: number, y: number, color: string, scale: number = 1): void {
    const normalizedText = normalizeInMatchText(text) || text;
    const { category, style } = this.classifyCallout(normalizedText);
    const slotIdx = category === 'grade' ? 0 : 1;
    const otherIdx = slotIdx === 0 ? 1 : 0;
    const slot = this.callouts[slotIdx];
    const other = this.callouts[otherIdx];

    const clampedX = Math.max(120, Math.min(CONFIG.canvas.width - 120, x));
    let clampedY = Math.max(115, Math.min(CONFIG.court.floorY - 60, y));

    if (other.active && Math.abs(other.x - clampedX) < 170 && Math.abs(other.y - clampedY) < 46) {
      clampedY = Math.max(108, other.y - 46);
    }

    slot.active = true;
    slot.text = normalizedText;
    slot.category = category;
    slot.style = style;
    slot.x = clampedX;
    slot.y = clampedY;
    slot.vy = style === 'bad' ? 14 : -38;
    slot.life = 0;
    slot.maxLife = style === 'gold' ? 0.92 : 0.74;
    slot.color = color;
    slot.scale = scale;
  }

  public update(dt: number): void {
    this.courtInk.step(dt);
    this.additiveEmitter.update(dt);
    this.impactPostFx.update(dt);
    let activeCount = 0;
    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      activeCount += 1;
      p.vx += p.ax * dt;
      p.vy += p.ay * dt;
      if (p.drag > 0) {
        const damp = Math.exp(-p.drag * dt);
        p.vx *= damp;
        p.vy *= damp;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vRot * dt;
    }
    this.activeParticleCount = activeCount;

    for (let i = 0; i < this.floorDecals.length; i++) {
      const d = this.floorDecals[i];
      if (!d.active) continue;
      d.life += dt;
      if (d.life >= d.maxLife) {
        d.active = false;
      }
    }

    for (let i = 0; i < this.groundDecals.length; i++) {
      const gd = this.groundDecals[i];
      if (!gd.active) continue;
      gd.life += dt;
      if (gd.life >= gd.maxLife) {
        gd.active = false;
      }
    }

    if (this.impactFrameState.cooldownSec > 0) {
      this.impactFrameState.cooldownSec = Math.max(0, this.impactFrameState.cooldownSec - dt);
    }

    for (let i = 0; i < this.callouts.length; i++) {
      const c = this.callouts[i];
      if (!c.active) continue;
      c.life += dt;
      if (c.life >= c.maxLife) {
        c.active = false;
        continue;
      }
      c.y += c.vy * dt;
      c.vy *= 0.93;
    }

    if (this.speedLineState.timer > 0) {
      this.speedLineState.timer = Math.max(0, this.speedLineState.timer - dt);
    }
  }

  public drawFloorDecals(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    for (let i = 0; i < this.floorDecals.length; i++) {
      const d = this.floorDecals[i];
      if (!d.active) continue;
      const t = d.life / d.maxLife;
      const alpha = (1 - t) * (1 - t);
      if (alpha <= 0.02) continue;

      if (d.kind === 'skid') {
        ctx.globalAlpha = alpha * 0.42;
        ctx.strokeStyle = d.color;
        ctx.lineCap = 'round';
        ctx.lineWidth = 3.2 * (1 - t * 0.4);
        ctx.beginPath();
        ctx.moveTo(d.x - d.dirX * d.width, d.y);
        ctx.lineTo(d.x + d.dirX * 8, d.y + 1.5);
        ctx.moveTo(d.x - d.dirX * (d.width * 0.72), d.y + 4);
        ctx.lineTo(d.x + d.dirX * 4, d.y + 5);
        ctx.stroke();
      } else {
        const radius = d.width * (0.45 + t * 0.55);
        ctx.globalAlpha = alpha * 0.36;
        ctx.strokeStyle = d.color;
        ctx.lineWidth = 2.4 * (1 - t * 0.5);
        ctx.beginPath();
        ctx.ellipse(d.x, d.y, radius, radius * 0.24, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Render rank-gated S / S+ / SS Ground Decals on the court floor before characters
    this.drawGroundDecals(ctx);
  }

  /**
   * 18 GROUND DECALS: Renders the 16-slot Ground Decal pool ('scorch' | 'frost_patch' | 'wind_swirl' | 'crack_ring')
   * directly on the court surface in Soft Color style before athlete rigs are drawn.
   */
  public drawGroundDecals(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < this.groundDecals.length; i++) {
      const gd = this.groundDecals[i];
      if (!gd.active) continue;
      const t = gd.life / gd.maxLife;
      const fade = t < 0.12 ? t / 0.12 : Math.pow(1 - (t - 0.12) / 0.88, 1.45);
      if (fade <= 0.015) continue;

      const rx = gd.radius * (0.76 + Math.min(0.28, t * 0.45));
      const ry = rx * 0.28;

      ctx.save();
      ctx.translate(gd.x, gd.y);
      drawSoftGroundDecal(ctx, gd.kind, rx, ry, fade, gd.seed, t);
      ctx.restore();
    }
    ctx.restore();
  }

  /**
   * 22 B&W / 23 INVERT / 24 GLITCH: Renders 1-2 frame anime Impact Frames with a strict 0.8s cooldown.
   */
  public drawImpactFrame(ctx: CanvasRenderingContext2D, zoom = 1, offsetY = 0): boolean {
    if (this.vfxPackId === 'additive_atlas') {
      const drewPostFx = this.impactPostFx.draw(
        ctx,
        this.settings.quality,
        this.settings.glowIntensity <= 0.15,
      );
      if (this.impactFrameState.active && this.impactFrameState.remainingFrames > 0) {
        this.impactFrameState.remainingFrames -= 1;
        if (this.impactFrameState.remainingFrames <= 0) {
          this.impactFrameState.active = false;
        }
        return true;
      }
      return drewPostFx;
    }

    const st = this.impactFrameState;
    if (!st.active || st.remainingFrames <= 0 || st.mode === 'none') {
      st.active = false;
      return false;
    }

    const W = CONFIG.canvas.width;
    const H = CONFIG.canvas.height;
    const isFirstFrame = st.remainingFrames === st.totalFrames;
    const kind: BaseImpactFrameKind =
      st.impactKind ??
      (st.mode === 'bw_flash'
        ? 'bw'
        : st.mode === 'crimson_invert'
          ? 'crimson_invert'
          : 'prism_glitch');

    // Threshold the live court during the short impact beat, retaining the actual pose and ball.
    ctx.save();
    if (ctx.canvas && 'filter' in ctx && typeof ctx.drawImage === 'function') {
      ctx.filter =
        'grayscale(1) brightness(1.22) contrast(2400%)' + (kind === 'bw' ? '' : ' invert(1)');
      ctx.drawImage(ctx.canvas, 0, 0, W, H);
      ctx.filter = 'none';
      if (kind === 'glitch' || kind === 'prism_glitch') {
        const sy = ctx.canvas.height / H;
        for (let j = -4; j <= 4; j++) {
          const y = st.focusY * zoom + offsetY + j * 18 + (isFirstFrame ? 0 : 5);
          const h = 3 + Math.abs(j % 3) * 2;
          ctx.drawImage(
            ctx.canvas,
            0,
            y * sy,
            ctx.canvas.width,
            h * sy,
            (j % 2 ? 1 : -1) * (12 + Math.abs(j) * 4),
            y,
            W,
            h,
          );
        }
      }
    } else drawSoftImpactFrame(ctx, W, H, kind, st.focusX, st.focusY, isFirstFrame);
    ctx.restore();

    st.remainingFrames -= 1;
    if (st.remainingFrames <= 0) {
      st.active = false;
    }
    return true;
  }

  public drawSpeedLines(ctx: CanvasRenderingContext2D): void {
    renderSpeedLines(ctx, this.speedLineState, this.settings, this.renderBackdrop);
  }

  /**
   * Computes clamped particle radius enforcing Rule 4 rank bbox limits (`1.2H` C/B/A, `1.4H` S,
   * `1.7H` S+/SS peak <= 0.12s then shrinking to `<= 1.3H`, and `<= 1.0H` for Block/Aegis shields).
   */
  private computeClampedParticleSize(p: PooledParticle, t: number, scaleMult: number): number {
    const rawSize = (p.size + (p.endSize - p.size) * t) * scaleMult;
    const maxR = getMaxParticleRadiusPx(p.rank, p.life, p.charHeightH, p.isBlockShield);
    // For directional streaks/lightning/flames whose visual half-length is ~1.25x curSize, reserve margin
    const shapeFootprintMult =
      p.kind === 'streak' || p.kind === 'spark' || p.kind === 'lightning' || p.kind === 'flame'
        ? 1.25
        : p.kind === 'plate'
          ? 1.1
          : 1.0;
    return Math.min(rawSize, maxR / shapeFootprintMult);
  }

  public getLiveVfxBboxBounds(
    anchorX?: number,
    anchorY?: number,
    maxClusterDistPx: number = 220,
  ): VfxBboxBounds {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let count = 0;
    let highestRank: CharacterRank = 'C';
    let isBlockShieldActive = false;
    let minLife = Infinity;
    let includesOverlay = false;
    const rankWeight: Record<CharacterRank, number> = { C: 1, B: 2, A: 3, S: 4, 'S+': 5, SS: 6 };
    const sample = this.lifecycleScratch;

    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i];
      if (!p.active || p.kind === 'dust') continue;
      if (anchorX !== undefined && anchorY !== undefined) {
        if (Math.hypot(p.x - anchorX, p.y - anchorY) > maxClusterDistPx) continue;
      }
      const t = p.life / p.maxLife;
      evaluateLifecycleEnvelope(t, p.curve, sample);
      const curSize = this.computeClampedParticleSize(p, t, sample.scaleMult);
      if (curSize <= 0.25) continue;

      const rx = curSize;
      const ry = curSize * p.aspectY;
      if (p.x - rx < minX) minX = p.x - rx;
      if (p.x + rx > maxX) maxX = p.x + rx;
      if (p.y - ry < minY) minY = p.y - ry;
      if (p.y + ry > maxY) maxY = p.y + ry;
      count += 1;
      if (rankWeight[p.rank] > rankWeight[highestRank]) {
        highestRank = p.rank;
      }
      if (p.isBlockShield) isBlockShieldActive = true;
      if (p.life < minLife) minLife = p.life;
    }

    // Merge non-global exclusive world overlays (e.g. Valkyrie Polaris shield, sweetSpot, fakeSetGhost)
    const ov = EXCLUSIVE_SKILL_OVERLAYS.getActiveOverlayBbox();
    if (ov.valid) {
      const ovCx = (ov.minX + ov.maxX) * 0.5;
      const ovCy = (ov.minY + ov.maxY) * 0.5;
      const nearAnchor =
        anchorX === undefined ||
        anchorY === undefined ||
        Math.hypot(ovCx - anchorX, ovCy - anchorY) <= maxClusterDistPx * 1.4;
      if (nearAnchor) {
        if (ov.minX < minX) minX = ov.minX;
        if (ov.maxX > maxX) maxX = ov.maxX;
        if (ov.minY < minY) minY = ov.minY;
        if (ov.maxY > maxY) maxY = ov.maxY;
        count += 1;
        includesOverlay = true;
        if (ov.isBlockShield) isBlockShieldActive = true;
        if (rankWeight['S+'] > rankWeight[highestRank]) highestRank = 'S+';
      }
    }

    const spikeStats = getSpikeFrameTelemetrySnapshot();

    if (count === 0) {
      return {
        valid: false,
        minX: 0,
        minY: 0,
        maxX: 0,
        maxY: 0,
        widthPx: 0,
        heightPx: 0,
        particleCount: 0,
        activeRank: this.activeSpawnRank,
        isBlockShieldActive: false,
        peakElapsedSec: 0,
        brightAreaPx2: spikeStats.brightAreaPx2,
        drawCalls: spikeStats.drawCalls,
        activeComponents: [...spikeStats.activeComponents],
        includesOverlay: false,
        largeShapeCount: spikeStats.largeShapeCount,
        shardCount: spikeStats.shardCount,
      };
    }

    return {
      valid: true,
      minX,
      minY,
      maxX,
      maxY,
      widthPx: Math.max(0, maxX - minX),
      heightPx: Math.max(0, maxY - minY),
      particleCount: count,
      activeRank: highestRank,
      isBlockShieldActive,
      peakElapsedSec: Number.isFinite(minLife) ? minLife : 0,
      brightAreaPx2: spikeStats.brightAreaPx2,
      drawCalls: spikeStats.drawCalls,
      activeComponents: [...spikeStats.activeComponents],
      includesOverlay,
      largeShapeCount: spikeStats.largeShapeCount,
      shardCount: spikeStats.shardCount,
    };
  }

  public getLiveVfxBboxReport(
    charHeightH: number = VFX_DEFAULT_CHAR_HEIGHT_H,
    charWidthPx: number = charHeightH * 0.42,
    anchorX?: number,
    anchorY?: number,
  ): VfxBboxDebugReport {
    const bounds = this.getLiveVfxBboxBounds(anchorX, anchorY);
    return evaluateVfxBboxTelemetry(bounds, charHeightH, charWidthPx);
  }

  public beginFrameVfxTelemetry(): void {
    resetSpikeFrameTelemetry();
  }

  /**
   * Renders particles filtered by layer (`'back'` | `'front'` | `'all'`).
   * - Rule 1: Zero dark disc underlay blobs behind particles.
   * - Rule 3: Back layer renders behind characters; Front layer renders crisp accents/sparks in front.
   * - Rule 4: Every particle radius is strictly clamped in `H` units (with 0.12s S+/SS peak shrink).
   * - Rule 5: Strictly `'source-over'` on `'court'`; `'lighter'` permitted ONLY for small spark particles
   *           when `renderBackdrop === 'dark_preview'`.
   */
  public drawParticlesBack(ctx: CanvasRenderingContext2D): void {
    if (this.vfxPackId === 'additive_atlas') {
      this.additiveEmitter.drawLayer(ctx, 'back');
      return;
    }
    this.courtInk.draw(ctx, 'back');
  }

  public drawParticlesFront(ctx: CanvasRenderingContext2D): void {
    if (this.vfxPackId === 'additive_atlas') {
      this.additiveEmitter.drawLayer(ctx, 'front');
      return;
    }
    this.courtInk.draw(ctx, 'front');
    this.drawFlecks(ctx, false);
  }

  private drawFlecks(ctx: CanvasRenderingContext2D, includeGeneric: boolean): void {
    for (const p of this.pool) {
      if (!p.active || (!includeGeneric && !p.courtFleck)) continue;
      const fade = 1 - p.life / p.maxLife;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha *= fade;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(-p.size * fade, 0);
      ctx.lineTo(2, -1.2);
      ctx.lineTo(5, 0);
      ctx.lineTo(1, 1.2);
      ctx.fill();
      ctx.restore();
    }
  }

  public draw(ctx: CanvasRenderingContext2D): void {
    if (this.vfxPackId === 'additive_atlas') {
      this.additiveEmitter.drawLayer(ctx, 'back');
      this.additiveEmitter.drawLayer(ctx, 'front');
      return;
    }
    this.courtInk.draw(ctx);
    this.drawFlecks(ctx, true);
  }

  public drawParticles(ctx: CanvasRenderingContext2D): void {
    this.draw(ctx);
  }

  public drawCallouts(ctx: CanvasRenderingContext2D, compact = false): void {
    ctx.save();
    for (let i = 0; i < this.callouts.length; i++) {
      const c = this.callouts[i];
      if (!c.active) continue;
      const t = c.life / c.maxLife;
      const pop =
        c.style === 'bad'
          ? 0.96 - Math.min(0.08, t * 0.1)
          : t < 0.14
            ? 0.72 + (t / 0.14) * 0.4
            : 1.12 - Math.min(0.12, (t - 0.14) * 0.32);
      const alpha = t > 0.68 ? (1 - t) / 0.32 : 1;

      const safeHalfW = Math.min(CONFIG.canvas.width * 0.38, 128 * pop * c.scale);
      const drawX = Math.max(safeHalfW, Math.min(CONFIG.canvas.width - safeHalfW, c.x));
      const drawY = Math.max(66, Math.min(CONFIG.court.floorY - 36, c.y));

      const isScoreAceHero = c.text.trim().toUpperCase() === 'ACE!';
      const variant: SoftCalloutVariant =
        c.style === 'gold'
          ? 'gold'
          : c.style === 'bad'
            ? 'bad'
            : c.style === 'coral'
              ? 'alert'
              : 'cream';

      const plateY = compact && !isScoreAceHero ? Math.max(52, drawY - 46) : drawY;
      drawSoftCalloutPlate(
        ctx,
        c.text,
        drawX,
        plateY,
        pop * c.scale * (isScoreAceHero ? 1 : compact ? 0.7 : 0.78),
        alpha,
        variant,
        isScoreAceHero,
      );
    }
    ctx.restore();
  }

  /**
   * Renders a restrained anime spotlight dim over the background court before athletes & VFX,
   * isolating the active athlete, ball, and cel-shaded skill energy cleanly.
   */
  public drawSkillSpotlightOverlay(
    ctx: CanvasRenderingContext2D,
    dimAlpha: number,
    spotX: number,
    spotY: number,
    spotRadius: number,
    tintColor: string,
    impactSnapAlpha: number = 0,
  ): void {
    renderSkillSpotlightOverlay(
      this.skillVfxHost,
      ctx,
      dimAlpha,
      spotX,
      spotY,
      spotRadius,
      tintColor,
      impactSnapAlpha,
    );
  }

  public drawCinemaBars(
    ctx: CanvasRenderingContext2D,
    amount: number,
    accentColor?: string,
    accentAlpha: number = 0,
  ): void {
    renderCinemaBars(this.skillVfxHost, ctx, amount, accentColor, accentAlpha);
  }

  public drawPointWipe(ctx: CanvasRenderingContext2D, progress: number, accentColor: string): void {
    if (progress <= 0 || progress >= 1) return;
    const W = CONFIG.canvas.width;
    const H = CONFIG.canvas.height;
    const skew = 160;
    const bandW = W * 0.56;
    const xStart = -bandW - skew + progress * (W + bandW + skew * 2);

    ctx.save();
    ctx.fillStyle = '#26334B';
    ctx.beginPath();
    ctx.moveTo(xStart, 0);
    ctx.lineTo(xStart + bandW, 0);
    ctx.lineTo(xStart + bandW - skew, H);
    ctx.lineTo(xStart - skew, H);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.moveTo(xStart + bandW - 14, 0);
    ctx.lineTo(xStart + bandW + 8, 0);
    ctx.lineTo(xStart + bandW - skew + 8, H);
    ctx.lineTo(xStart + bandW - skew - 14, H);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#F4C96B';
    ctx.beginPath();
    ctx.moveTo(xStart - 6, 0);
    ctx.lineTo(xStart + 10, 0);
    ctx.lineTo(xStart - skew + 10, H);
    ctx.lineTo(xStart - skew - 6, H);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Standalone helper to render active Ground Decals on the court floor before athlete rigs.
 */
export function drawGroundDecals(
  ctx: CanvasRenderingContext2D,
  manager?: Pick<EffectsManager, 'drawGroundDecals'>,
): void {
  if (manager) {
    manager.drawGroundDecals(ctx);
  }
}
