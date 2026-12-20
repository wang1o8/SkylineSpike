// Decoupled Upgrade-Screen VFX Preview Director (`src/game/vfx/vfxPreviewDirector.ts`).
// Drives live preview choreography for 5 modes:
//   - `idle`      (Đứng)
//   - `aura`      (Aura — 3-Layer & 4-Group Tiered Aura + signature stance/gauge/stack cycling)
//   - `vfx_skill` (VFX Skill — Charge -> Activate -> Impact + Ground Decal + Exclusive Scripts + Impact Frame)
//   - `smear`     (Smear — Role strike swing + Directional Smear Arc + double-swing accents)
//   - `trail`     (Trail — Exclusive / Rank-tiered Ball Trail & Dash Trail with simulated volleyball)
// Strictly ZERO ctx.shadowBlur and pure world-space coordinates aligned to CONFIG.court.floorY.

import { CONFIG } from '../config.ts';
import { EffectsManager } from '../effects.ts';
import {
  CHARACTER_VFX_PROFILES,
  resolveSkillVfxSignature,
  type ExclusiveTrailTrigger,
  type ExclusiveVfxSkillId,
  type SkillVfxSignature,
} from '../skillVfx.ts';
import type { CharacterData, ExpressionName, PoseName } from '../types.ts';
import {
  resolveCharacterTrailDescriptor,
  type ResolvedTrailDescriptor,
} from './exclusiveTrails.ts';
import { RANK_VFX_POLICY, VFX_MATERIALS } from './vfxMaterials.ts';
import { resolveCharHeightH, vfxUnitsToPx } from '../vfxLimits.ts';

export type UpgradePreviewMode = 'idle' | 'aura' | 'vfx_skill' | 'smear' | 'trail' | 'events';

export type PreviewEventId =
  | 'floor_slam_normal'
  | 'floor_slam_heavy'
  | 'floor_slam_skill'
  | 'power_serve'
  | 'receive'
  | 'set'
  | 'block'
  | 'net_hit'
  | 'point_scored';

export const UPGRADE_PREVIEW_TABS: ReadonlyArray<{
  id: Exclude<UpgradePreviewMode, 'events'>;
  label: string;
}> = [
  { id: 'idle', label: 'Đứng' },
  { id: 'aura', label: 'Aura' },
  { id: 'vfx_skill', label: 'VFX Skill' },
  { id: 'smear', label: 'Smear' },
  { id: 'trail', label: 'Trail' },
];

export const PREVIEW_EVENT_ITEMS: ReadonlyArray<{
  id: PreviewEventId;
  label: string;
}> = [
  { id: 'floor_slam_normal', label: 'Đập Sàn Thường' },
  { id: 'floor_slam_heavy', label: 'Đập Sàn Mạnh' },
  { id: 'floor_slam_skill', label: 'Đập Sàn Skill' },
  { id: 'power_serve', label: 'Power Serve' },
  { id: 'receive', label: 'Đỡ Bóng' },
  { id: 'set', label: 'Chuyền Bóng' },
  { id: 'block', label: 'Chắn Bóng' },
  { id: 'net_hit', label: 'Chạm Lưới' },
  { id: 'point_scored', label: 'Ghi Điểm' },
];

export const PREVIEW_WORLD_ORIGIN_X = CONFIG.court.netX; // 640
export const PREVIEW_WORLD_FLOOR_Y = CONFIG.court.floorY; // 604

export interface PreviewBallState {
  visible: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  radius: number;
}

export interface PreviewFramePose {
  pose: PoseName;
  expr: ExpressionName;
  worldX: number;
  worldY: number;
  elevationPx: number;
  vx: number;
  vy: number;
  grounded: boolean;
  aura: number;
  windupBoost?: number;
  walkCycleDelta: number;
  gaugeProgress: number;
  stance: 'mirage' | 'phantom' | 'allegro' | 'adagio' | null;
  stackCount: number;
  overdriveActive: boolean;
  ball: PreviewBallState;
}

export interface PreviewModeMeta {
  title: string;
  subtitle: string;
  accentColor: string;
}

const EXCLUSIVE_TRAIL_LABELS: Record<string, string> = {
  zap_zap: 'Zap-Zap Lightning',
  starlight: 'Starlight Comet',
  crimson_afterimage: 'Crimson Afterimage',
  prism_ribbon: 'Multiverse Prism Ribbon',
  astral_comet: 'Astral Comet',
  polaris_beam: 'Polaris Beam',
  shadow_blade: 'Shadow Blade Ribbon',
  frost_crystal: 'Frost Crystal Wake',
};

const MATERIAL_GROUP_LABELS: Record<string, string> = {
  mono: 'Đơn sắc (Hạng C)',
  grad: 'Gradient 2 màu (Hạng B)',
  pool_combat: 'Chiến đấu 3 lớp',
  signature: 'Độc bản 3 lớp',
};

/**
 * Returns a concise Vietnamese caption describing what the active VFX preview mode displays
 * for a given character (material group, exclusive skill/trail ID, or rank policy).
 */
export function getPreviewModeMeta(
  ch: CharacterData,
  mode: UpgradePreviewMode
): PreviewModeMeta | null {
  if (mode === 'idle') return null;

  const sig = resolveSkillVfxSignature(ch.id, ch.skill.id);
  const profile = CHARACTER_VFX_PROFILES[ch.id];
  const rank = ch.rarity ?? profile?.rank ?? 'C';
  const mat = VFX_MATERIALS[profile?.materialId ?? sig.materialId ?? 'mono_white'];
  const policy = RANK_VFX_POLICY[rank];
  const trailDesc = resolveCharacterTrailDescriptor(ch.id);

  if (mode === 'aura') {
    const frontTxt = policy.enableFrontAura ? ' + Viền trước' : '';
    return {
      title: `AURA · HẠNG ${rank}`,
      subtitle: `${MATERIAL_GROUP_LABELS[mat.group] ?? mat.group}${frontTxt}`,
      accentColor: sig.primaryColor,
    };
  }

  if (mode === 'vfx_skill') {
    const isExclusive = sig.skillNamespace === 'exclusive';
    const detail = isExclusive
      ? 'Kịch bản độc bản + Impact Frame'
      : policy.enableGroundDecal
        ? `${sig.choreography.motionPattern} · Decal sân`
        : policy.enableLighterPass
          ? `${sig.choreography.motionPattern} · ${sig.choreography.accentGeometry}`
          : MATERIAL_GROUP_LABELS[mat.group] ?? mat.group;
    return {
      title: `VFX SKILL · ${ch.skill.name}`,
      subtitle: detail,
      accentColor: sig.primaryColor,
    };
  }

  if (mode === 'smear') {
    return {
      title: policy.enableLighterPass ? 'SMEAR ARC · VỆT VUNG TAY' : 'VUNG TAY CƠ BẢN',
      subtitle: policy.enableLighterPass
        ? `Vệt quét năng lượng ${rank} (Additive)`
        : `Hạng ${rank} dùng vệt gió nhẹ (không Additive)`,
      accentColor: sig.primaryColor,
    };
  }

  // trail
  const trailName = trailDesc.exclusiveId
    ? EXCLUSIVE_TRAIL_LABELS[trailDesc.exclusiveId] ?? trailDesc.exclusiveId
    : `Trail chuẩn Hạng ${rank}`;
  const dashSuffix =
    trailDesc.triggers.includes('dash') && ch.id === 'nc_nhan' ? ' + Dash Ghost' : '';
  return {
    title: `TRAIL · ${trailName}${dashSuffix}`,
    subtitle: `${trailDesc.afterimageCount} dư ảnh · ${trailDesc.useLighter ? 'Additive Glow' : 'Matte Ribbon'}`,
    accentColor: trailDesc.primaryColor,
  };
}

/**
 * Picks the best showcase trigger for a character's trail preview.
 */
function pickTrailTrigger(
  ch: CharacterData,
  desc: ResolvedTrailDescriptor
): ExclusiveTrailTrigger {
  if (ch.id === 'nishikawa' || ch.id === 'akira') {
    return desc.triggers.includes('serve_toss') ? 'serve_toss' : 'spike';
  }
  if (ch.role === 'S' && desc.triggers.includes('set')) return 'set';
  if (ch.role === 'MB' && desc.triggers.includes('block')) return 'block';
  if (desc.triggers.includes('spike')) return 'spike';
  return desc.triggers[0] ?? 'spike';
}

/**
 * Maps an S+/SS character to its signature Charge/Takeoff and Impact exclusive skill IDs.
 */
function resolveExclusivePreviewIds(
  charId: string
): { setup?: ExclusiveVfxSkillId; impact?: ExclusiveVfxSkillId; secondSwing?: ExclusiveVfxSkillId } {
  switch (charId) {
    case 'nc_nhan':
      return {
        setup: 'exc_nc_nhan_phantom_gust',
        impact: 'exc_nc_nhan_crimson_execution',
      };
    case 'cn_nghiem':
      return {
        setup: 'exc_cn_nghiem_multiverse_tempo',
        impact: 'exc_cn_nghiem_sweet_spot',
      };
    case 'nishikawa':
      return {
        setup: 'exc_nishikawa_energize',
        impact: 'exc_nishikawa_thunder_spike',
        secondSwing: 'exc_nishikawa_double_spike',
      };
    case 'akira':
      return {
        setup: 'exc_akira_supernova_break',
        impact: 'exc_akira_supernova_break',
        secondSwing: 'exc_akira_starburst_swing',
      };
    case 'celeste':
      return {
        setup: 'exc_celeste_symphony_stance',
        impact: 'exc_celeste_skyball',
      };
    case 'valkyrie':
      return {
        setup: 'exc_valkyrie_aegis_polaris',
        impact: 'exc_valkyrie_starlight_crush',
      };
    default:
      return {};
  }
}

/**
 * Stateful preview director driving EffectsManager + ExclusiveTrailSystem + simulated ball
 * for the Upgrade screen canvas.
 */
export class VfxPreviewDirector {
  public readonly effects: EffectsManager;
  private readonly samples: {x:number;y:number}[] = [];
  public readonly trails = {
    getActiveBallTrail: () => ({sampleCount:this.samples.length, points:this.samples})
  };

  private mode: UpgradePreviewMode = 'idle';
  private eventId: PreviewEventId = 'floor_slam_skill';
  private characterId: string = '';
  private elapsed: number = 0;
  private lastCycleIndex: number = -1;
  private firedStepA: boolean = false;
  private firedStepB: boolean = false;
  private firedStepC: boolean = false;
  private ballRot: number = 0;

  constructor() {
    this.effects = new EffectsManager();
    this.effects.setQualityPreset('high');

  }

  public setModeAndCharacter(mode: UpgradePreviewMode, characterId: string): void {
    if (this.mode === mode && this.characterId === characterId) return;
    this.mode = mode;
    this.characterId = characterId;
    this.reset();
  }

  public setPreviewEventId(eventId: PreviewEventId): void {
    if (this.eventId === eventId) return;
    this.eventId = eventId;
    if (this.mode === 'events') {
      this.reset();
    }
  }

  public reset(): void {
    this.elapsed = 0;
    this.lastCycleIndex = -1;
    this.firedStepA = false;
    this.firedStepB = false;
    this.firedStepC = false;
    this.ballRot = 0;
    this.samples.length=0;
    this.effects.clear();
  }

  public dispose(): void {
    this.samples.length=0;
    this.effects.clear();
  }

  /**
   * Advances the preview choreography by `dt` seconds and returns the exact character pose,
   * live aura telemetry, and simulated ball state in world coordinates (`originX = 640`, `floorY = 604`).
   */
  public step(ch: CharacterData, dt: number): PreviewFramePose {
    if (this.characterId !== ch.id) {
      this.characterId = ch.id;
      this.reset();
    }

    this.elapsed += dt;
    const t = this.elapsed;
    const charH = resolveCharHeightH(ch.heightScale, 'realistic');
    this.effects.setActiveCharHeightH(charH);
    const sig: SkillVfxSignature = resolveSkillVfxSignature(ch.id, ch.skill.id);
    const rank = ch.rarity ?? sig.rank ?? 'C';
    const policy = RANK_VFX_POLICY[rank];

    const frame: PreviewFramePose = {
      pose: 'idle',
      expr: 'normal',
      worldX: PREVIEW_WORLD_ORIGIN_X,
      worldY: PREVIEW_WORLD_FLOOR_Y,
      elevationPx: 0,
      vx: 0,
      vy: 0,
      grounded: true,
      aura: 0,
      windupBoost: 1.0,
      walkCycleDelta: 0,
      gaugeProgress: 0,
      stance: null,
      stackCount: 0,
      overdriveActive: false,
      ball: {
        visible: false,
        x: PREVIEW_WORLD_ORIGIN_X,
        y: PREVIEW_WORLD_FLOOR_Y - 90,
        vx: 0,
        vy: 0,
        rotation: this.ballRot,
        radius: 12.5,
      },
    };

    if (this.mode === 'idle') {
      this.effects.update(dt);
      return frame;
    }

    // -------------------------------------------------------------------------
    // MODE 1: AURA — Pure 3-Layer / 4-Group Aura Showcase + Signature Mechanics
    // -------------------------------------------------------------------------
    if (this.mode === 'aura') {
      frame.aura = 1.0;
      frame.expr = 'determined';
      frame.pose = ch.role === 'S' ? 'set' : ch.skill.poseName;
      // Gentle rhythmic horizontal flow velocity so Layer 2 flow ribbons sway visibly
      frame.vx = Math.sin(t * 2.1) * 260;
      frame.vy = Math.cos(t * 1.6) * 45;
      // Stay grounded with subtle rhythmic low rise so Layer 1 Ground Perspective Ring shines
      frame.elevationPx = 0;
      frame.worldY = PREVIEW_WORLD_FLOOR_Y;
      frame.grounded = true;

      // Cycle bespoke signature states for the 6 S+ / SS characters
      const gaugeWave = (t * 0.45) % 1;
      frame.gaugeProgress =
        ch.id === 'nishikawa' || ch.id === 'akira' || ch.id === 'valkyrie'
          ? Math.min(1, gaugeWave * 1.18)
          : 0.92;
      if (ch.id === 'nc_nhan') {
        frame.overdriveActive = Math.floor(t / 2.2) % 2 === 1;
      } else if (ch.id === 'cn_nghiem') {
        frame.stance = Math.floor(t / 2.2) % 2 === 0 ? 'mirage' : 'phantom';
      } else if (ch.id === 'celeste') {
        frame.stance = Math.floor(t / 2.4) % 2 === 0 ? 'allegro' : 'adagio';
        frame.stackCount = 1 + (Math.floor(t * 1.1) % 5);
      } else if (ch.id === 'valkyrie') {
        frame.stackCount = 1 + (Math.floor(t * 1.1) % 4);
      }

      this.effects.update(dt);
      return frame;
    }

    // -------------------------------------------------------------------------
    // MODE 2: VFX SKILL — Phase 2C 4-Beat Cadence (Windup -> Release -> Flight -> Impact)
    // -------------------------------------------------------------------------
    if (this.mode === 'vfx_skill') {
      const cycleDur = 1.38;
      const cycleIdx = Math.floor(t / cycleDur);
      const localT = t % cycleDur;
      if (cycleIdx !== this.lastCycleIndex) {
        this.lastCycleIndex = cycleIdx;
        this.firedStepA = false;
        this.firedStepB = false;
        this.firedStepC = false;
      }

      const isAirSkill = ch.skill.trigger === 'spike' || ch.skill.trigger === 'block';
      const jumpFrac =
        localT < 0.86
          ? Math.sin(Math.min(1, localT / 0.84) * Math.PI)
          : 0;
      const liftPx = isAirSkill ? jumpFrac * 48 : Math.sin(Math.min(1, localT / 0.72) * Math.PI) * 10;
      const baseCharX = PREVIEW_WORLD_ORIGIN_X - 36;
      frame.worldX = baseCharX;
      frame.elevationPx = liftPx;
      frame.worldY = PREVIEW_WORLD_FLOOR_Y - liftPx;
      frame.grounded = liftPx < 2;
      frame.aura = localT < 0.98 ? 1.0 : Math.max(0, 1 - (localT - 0.98) / 0.35);
      frame.windupBoost = localT < 0.18 ? 1.5 : 1.0;
      frame.gaugeProgress = Math.min(1, localT / 0.45);
      frame.overdriveActive = ch.id === 'nc_nhan';
      frame.stance =
        ch.id === 'cn_nghiem'
          ? cycleIdx % 2 === 0
            ? 'mirage'
            : 'phantom'
          : ch.id === 'celeste'
            ? cycleIdx % 2 === 0
              ? 'allegro'
              : 'adagio'
            : null;
      frame.stackCount = ch.id === 'celeste' ? 5 : ch.id === 'valkyrie' ? 4 : 0;

      const excIds = resolveExclusivePreviewIds(ch.id);
      const handX = frame.worldX + 26;
      const handY = frame.worldY - 92 * ch.heightScale;
      const impactX = PREVIEW_WORLD_ORIGIN_X + 76;
      const impactY = ch.role === 'S' ? PREVIEW_WORLD_FLOOR_Y - 128 : PREVIEW_WORLD_FLOOR_Y - 8;

      let ballFlightActive = false;

      if (localT < 0.18) {
        // Beat 1: Windup (0.13-0.19s): 1.5x aura + hand Orb + 2-3 inward shards
        frame.pose = ch.role === 'WS' ? 'spike_windup' : ch.role === 'S' ? 'receive' : 'block';
        frame.expr = 'determined';
        frame.vy = -210;
        if (!this.firedStepA) {
          this.firedStepA = true;
          this.effects.spawnSkillChargeSignature(handX - 6, handY + 6, sig, 3);
          if (excIds.setup) {
            this.effects.triggerExclusiveSkillVfx({
              skillId: excIds.setup,
              characterId: ch.id,
              phase: 'takeoff',
              x: frame.worldX,
              y: ch.id === 'akira' ? handY : frame.worldY,
              vx: ch.id === 'akira' ? 0 : 320,
              vy: ch.id === 'akira' ? 0 : -140,
              floorY: PREVIEW_WORLD_FLOOR_Y,
              netX: PREVIEW_WORLD_ORIGIN_X + 28,
              netTopY: PREVIEW_WORLD_FLOOR_Y - 120,
              chargeRatio: ch.id === 'akira' ? 0.52 : 0.88,
              stance: frame.stance,
              stackCount: frame.stackCount,
              overdriveActive: frame.overdriveActive,
              team: 'left',
            });
          }
        }
      } else if (localT < 0.34) {
        // Beat 2: Release (SmearArc + activation)
        frame.pose = ch.role === 'WS' ? 'spike_swing' : ch.skill.poseName;
        frame.expr = 'effort';
        if (!this.firedStepB) {
          this.firedStepB = true;
          const releaseAngle = ch.role === 'S' ? -0.58 : 0.42;
          this.effects.spawnSkillActivationSignature(frame.worldX, frame.worldY - 66, sig);
          this.effects.spawnDirectionalSmearArc(
            frame.worldX + 6,
            handY + 12,
            releaseAngle,
            sig,
            vfxUnitsToPx(0.75, charH),
            0.18
          );
          const trailDesc = resolveCharacterTrailDescriptor(ch.id);
          const trig = pickTrailTrigger(ch, trailDesc);
        }
      } else if (localT < 0.62) {
        // Beat 3: Ball Flight along elemental trail
        const u = (localT - 0.34) / 0.28;
        frame.pose = ch.role === 'WS' ? 'spike_follow' : ch.role === 'S' ? 'set' : 'block';
        frame.expr = 'effort';
        frame.vy = 180;
        ballFlightActive = true;
        this.ballRot += dt * 18;
        frame.ball.visible = true;
        frame.ball.x = handX + (impactX - handX) * u;
        frame.ball.y = handY + (impactY - handY) * u - Math.sin(u * Math.PI) * (ch.role === 'S' ? 28 : 0);
        frame.ball.vx = (impactX - handX) / 0.28;
        frame.ball.vy = (impactY - handY) / 0.28;
        frame.ball.rotation = this.ballRot;
      } else {
        // Beat 4: Impact (Starburst >= 0.5H + Stamp + 5-8 Shards)
        frame.pose = localT < 0.85 && ch.role === 'WS' ? 'spike_follow' : 'idle';
        frame.expr = 'focused';
        if (!this.firedStepC) {
          this.firedStepC = true;
          const dirX = ch.role === 'S' ? 280 : 620;
          const dirY = ch.role === 'S' ? -360 : 280;
          this.effects.spawnSkillImpactSignature(
            impactX,
            impactY,
            dirX,
            dirY,
            sig,
            1.0
          );
          if (excIds.impact) {
            this.effects.triggerExclusiveSkillVfx({
              skillId: excIds.impact,
              characterId: ch.id,
              phase: 'impact',
              x: impactX,
              y: impactY,
              dirX,
              dirY,
              targetX: impactX,
              targetY: impactY,
              chargeRatio: 0.95,
              stance: frame.stance,
              stackCount: frame.stackCount,
              overdriveActive: frame.overdriveActive,
              isSweetSpot: ch.id === 'cn_nghiem',
            });
          }
        }
      }

      this.effects.update(dt);
      return frame;
    }

    // -------------------------------------------------------------------------
    // MODE 3: SMEAR — Phase 2C Crescent SmearArc Across ALL Ranks (C -> SS)
    // -------------------------------------------------------------------------
    if (this.mode === 'smear') {
      const cycleDur = 1.1;
      const cycleIdx = Math.floor(t / cycleDur);
      const localT = t % cycleDur;
      if (cycleIdx !== this.lastCycleIndex) {
        this.lastCycleIndex = cycleIdx;
        this.firedStepA = false;
        this.firedStepB = false;
      }

      const lift =
        localT < 0.74
          ? Math.sin(Math.min(1, localT / 0.74) * Math.PI) * (ch.role === 'S' ? 18 : 48)
          : 0;
      frame.elevationPx = lift;
      frame.worldY = PREVIEW_WORLD_FLOOR_Y - lift;
      frame.grounded = lift < 2;
      frame.aura = localT < 0.72 ? 0.58 : 0.15;
      frame.windupBoost = localT < 0.24 ? 1.5 : 1.0;

      const shoulderX = frame.worldX + 6;
      const shoulderY = frame.worldY - 78 * ch.heightScale;
      const handX = frame.worldX + 20;
      const handY = frame.worldY - 94 * ch.heightScale;
      const swingAngle = ch.role === 'S' ? -0.62 : ch.role === 'MB' ? -0.25 : 0.36;

      if (localT < 0.24) {
        frame.pose = ch.role === 'WS' ? 'spike_windup' : 'receive';
        frame.expr = 'determined';
        frame.vy = -210;
      } else if (localT < 0.56) {
        frame.pose = ch.role === 'WS' ? 'spike_swing' : ch.role === 'S' ? 'set' : 'block';
        frame.expr = 'effort';
        frame.vx = 140;
        frame.vy = 60;
        if (!this.firedStepA) {
          this.firedStepA = true;
          // Phase 2C: ALL ranks C..SS render true shoulder-pivoted SmearArc scaled cleanly by rank
          this.effects.spawnDirectionalSmearArc(
            shoulderX,
            shoulderY,
            swingAngle,
            sig,
            vfxUnitsToPx(0.76, charH),
            0.18
          );
        }
        if (localT >= 0.42 && !this.firedStepB) {
          this.firedStepB = true;
          const excIds = resolveExclusivePreviewIds(ch.id);
          if (excIds.secondSwing) {
            this.effects.triggerExclusiveSkillVfx({
              skillId: excIds.secondSwing,
              characterId: ch.id,
              phase: 'second_swing',
              x: handX + 6,
              y: handY - 4,
            });
          }
        }
      } else if (localT < 0.84) {
        frame.pose = ch.role === 'WS' ? 'spike_follow' : 'idle';
        frame.expr = 'focused';
        frame.vy = 200;
      } else {
        frame.pose = 'idle';
        frame.expr = 'normal';
      }

      this.effects.update(dt);
      return frame;
    }

    // -------------------------------------------------------------------------
    // MODE 5: EVENTS — Phase 2C Match Events Showcase
    // -------------------------------------------------------------------------
    if (this.mode === 'events') {
      const cycleDur = 1.2;
      const cycleIdx = Math.floor(t / cycleDur);
      const localT = t % cycleDur;
      if (cycleIdx !== this.lastCycleIndex) {
        this.lastCycleIndex = cycleIdx;
        this.firedStepA = false;
        this.firedStepB = false;
      }

      const ev = this.eventId;
      frame.worldX = PREVIEW_WORLD_ORIGIN_X - 42;
      frame.aura = 0.55;
      const contactX = PREVIEW_WORLD_ORIGIN_X + 38;
      const floorY = PREVIEW_WORLD_FLOOR_Y;

      if (ev === 'floor_slam_normal' || ev === 'floor_slam_heavy' || ev === 'floor_slam_skill') {
        const tier =
          ev === 'floor_slam_normal' ? 'normal' : ev === 'floor_slam_heavy' ? 'heavy' : 'skill';
        frame.pose = localT < 0.25 ? 'spike_swing' : 'idle';
        frame.expr = 'effort';
        if (localT < 0.24) {
          const u = localT / 0.24;
          frame.ball.visible = true;
          frame.ball.x = frame.worldX + 26 + (contactX - (frame.worldX + 26)) * u;
          frame.ball.y = floorY - 120 + (floorY - 14 - (floorY - 120)) * u;
        }
        if (localT >= 0.24 && !this.firedStepA) {
          this.firedStepA = true;
          this.effects.spawnFloorSlam(contactX, floorY, tier, sig.primaryColor);
        }
      } else if (ev === 'power_serve') {
        const lift = localT < 0.55 ? Math.sin((localT / 0.55) * Math.PI) * 34 : 0;
        frame.elevationPx = lift;
        frame.worldY = floorY - lift;
        frame.grounded = lift < 2;
        frame.pose = localT < 0.2 ? 'spike_windup' : localT < 0.5 ? 'spike_swing' : 'spike_follow';
        frame.expr = 'determined';
        if (localT >= 0.22 && !this.firedStepA) {
          this.firedStepA = true;
          this.effects.spawnPowerServeVfx(frame.worldX + 24, frame.worldY - 96, 680, 110, sig.primaryColor);
        }
      } else if (ev === 'receive') {
        frame.pose = 'receive';
        frame.expr = 'determined';
        if (localT >= 0.16 && !this.firedStepA) {
          this.firedStepA = true;
          this.effects.spawnReceiveEventVfx(frame.worldX + 18, floorY - 48, 220, -480, sig.primaryColor, true);
        }
      } else if (ev === 'set') {
        frame.pose = 'set';
        frame.expr = 'focused';
        if (localT >= 0.16 && !this.firedStepA) {
          this.firedStepA = true;
          this.effects.spawnSetEventVfx(frame.worldX + 14, floorY - 96, sig.primaryColor);
        }
      } else if (ev === 'block') {
        const lift = localT < 0.6 ? Math.sin((localT / 0.6) * Math.PI) * 46 : 0;
        frame.elevationPx = lift;
        frame.worldY = floorY - lift;
        frame.grounded = lift < 2;
        frame.pose = 'block';
        frame.expr = 'effort';
        if (localT >= 0.22 && !this.firedStepA) {
          this.firedStepA = true;
          this.effects.spawnBlockEventVfx(frame.worldX + 26, frame.worldY - 92, 1, sig.primaryColor, true);
        }
      } else if (ev === 'net_hit') {
        frame.pose = 'idle';
        if (localT >= 0.18 && !this.firedStepA) {
          this.firedStepA = true;
          this.effects.spawnNetHitEventVfx(PREVIEW_WORLD_ORIGIN_X, floorY - 82, 1);
        }
      } else if (ev === 'point_scored') {
        frame.pose = 'jump';
        frame.expr = 'happy';
        if (localT >= 0.15 && !this.firedStepA) {
          this.firedStepA = true;
          this.effects.spawnPointScoredVfx(contactX, floorY, sig.primaryColor, true);
        }
      }

      this.effects.update(dt);
      return frame;
    }

    // -------------------------------------------------------------------------
    // MODE 4: TRAIL — Exclusive / Rank-Tiered Ball & Dash Trail Showcase
    // -------------------------------------------------------------------------
    const cycleDur = 1.55;
    const cycleIdx = Math.floor(t / cycleDur);
    const localT = t % cycleDur;
    if (cycleIdx !== this.lastCycleIndex) {
      this.lastCycleIndex = cycleIdx;
      this.firedStepA = false;
      this.firedStepB = false;
    }

    const trailDesc = resolveCharacterTrailDescriptor(ch.id);
    const hasDashShowcase = trailDesc.triggers.includes('dash') && ch.id === 'nc_nhan';

    // Character stands slightly left so the arcing ball trail sweeps cleanly across the stage
    const baseCharX = PREVIEW_WORLD_ORIGIN_X - 42;
    let charX = baseCharX;
    let charY = PREVIEW_WORLD_FLOOR_Y;

    if (localT < 0.22) {
      const p = localT / 0.22;
      if (hasDashShowcase) {
        charX = baseCharX - 42 * (1 - p);
        frame.pose = 'run';
        frame.walkCycleDelta = dt * 11;
        frame.vx = 320;
        frame.expr = 'determined';
        if (!this.firedStepA) {
          this.firedStepA = true;
        }
      } else {
        frame.pose = ch.role === 'WS' ? 'spike_windup' : ch.role === 'S' ? 'receive' : 'block';
        frame.expr = 'determined';
      }
      frame.aura = 0.65;
    } else if (localT < 0.65) {
      const lift = Math.sin(Math.min(1, (localT - 0.12) / 0.58) * Math.PI) * (ch.role === 'S' ? 14 : 34);
      charY = PREVIEW_WORLD_FLOOR_Y - lift;
      frame.elevationPx = lift;
      frame.grounded = lift < 2;
      frame.pose = ch.role === 'WS' ? 'spike_swing' : ch.role === 'S' ? 'set' : 'block';
      frame.expr = 'effort';
      frame.aura = 0.85;
    } else {
      frame.pose = localT < 0.92 && ch.role === 'WS' ? 'spike_follow' : 'idle';
      frame.expr = 'focused';
      frame.aura = 0.35;
    }

    frame.worldX = charX;
    frame.worldY = charY;

    // Launch & guide simulated volleyball along a sweeping dramatic curve across the preview stage
    const launchStart = 0.2;
    const flightDur = 0.92;
    let ballActive = false;

    if (localT >= launchStart && localT <= launchStart + flightDur) {
      const u = (localT - launchStart) / flightDur; // 0..1
      // Quadratic Bezier arc from character's hand -> high center-right -> far right descent
      const p0x = baseCharX + 24;
      const p0y = PREVIEW_WORLD_FLOOR_Y - 102;
      const p1x = PREVIEW_WORLD_ORIGIN_X + 18;
      const p1y =
        ch.role === 'S' || ch.id === 'nishikawa' || ch.id === 'akira' || ch.id === 'celeste'
          ? PREVIEW_WORLD_FLOOR_Y - 192
          : PREVIEW_WORLD_FLOOR_Y - 148;
      const p2x = PREVIEW_WORLD_ORIGIN_X + 94;
      const p2y =
        ch.role === 'S'
          ? PREVIEW_WORLD_FLOOR_Y - 120
          : PREVIEW_WORLD_FLOOR_Y - 26;

      const inv = 1 - u;
      const bx = inv * inv * p0x + 2 * inv * u * p1x + u * u * p2x;
      const by = inv * inv * p0y + 2 * inv * u * p1y + u * u * p2y;
      const bvx = (2 * inv * (p1x - p0x) + 2 * u * (p2x - p1x)) / flightDur;
      const bvy = (2 * inv * (p1y - p0y) + 2 * u * (p2y - p1y)) / flightDur;

      this.ballRot += dt * 15;
      ballActive = true;
      frame.ball.visible = true;
      const prev=this.samples.at(-1);
      if(prev && Math.hypot(bx-prev.x,by-prev.y)>85) this.samples.length=0;
      this.samples.push({x:bx,y:by});
      if(this.samples.length>24) this.samples.shift();
      frame.ball.x = bx;
      frame.ball.y = by;
      frame.ball.vx = bvx;
      frame.ball.vy = bvy;
      frame.ball.rotation = this.ballRot;

      if (!this.firedStepB) {
        this.firedStepB = true;
        const trigger = pickTrailTrigger(ch, trailDesc);
      }
    }

    this.effects.update(dt);

    return frame;
  }
}

/**
 * Draws a crisp cel-shaded procedural volleyball for the Trail preview (Zero external assets).
 */
export function drawPreviewVolleyball(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rotation: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);

  // Base cream ball body
  ctx.fillStyle = '#FFF9EC';
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  // Cel panels (blue + warm gold)
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.clip();

  ctx.fillStyle = '#2563EB';
  ctx.beginPath();
  ctx.arc(-radius * 0.55, -radius * 0.15, radius * 0.72, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.arc(radius * 0.58, radius * 0.25, radius * 0.68, 0, Math.PI * 2);
  ctx.fill();

  // Shading crescent
  ctx.fillStyle = 'rgba(20, 16, 26, 0.16)';
  ctx.beginPath();
  ctx.arc(radius * 0.25, radius * 0.3, radius * 0.92, 0, Math.PI * 2);
  ctx.fill();

  // Specular highlight dot
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.beginPath();
  ctx.ellipse(-radius * 0.32, -radius * 0.34, radius * 0.22, radius * 0.14, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Dark anime ink outline
  ctx.strokeStyle = CONFIG.art.outlineColor;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}
