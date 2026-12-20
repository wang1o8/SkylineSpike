// Unified VFX Studio Catalog Director & Shared Stage Renderer (`src/game/vfx/vfxStudioCatalog.ts`).
// Powers the F4 "VFX Studio" tab and provides shared backdrop + scale-calibration rendering
// for both "VFX Studio" and "Style Lab".
// Strictly ZERO ctx.shadowBlur, ZERO external assets, fixed-timestep friendly (Pause & Step +1F).

import { CONFIG } from '../config.ts';
import {
  EffectsManager,
  type FloorInteractionKind,
  type GroundDecalKind,
} from '../effects.ts';
import {
  CHARACTER_VFX_PROFILES,
  resolveAuthoritativeCharacterRank,
  resolveSkillVfxSignature,
  type SkillVfxSignature,
} from '../skillVfx.ts';
import type { CharacterData, ExpressionName, PoseName, VfxQualityPreset } from '../types.ts';
import { drawCharacterAuraBack, drawCharacterAuraFront, computeCharacterAuraSeed, type AuraRenderContext } from './auraSystem.ts';
import {
  PREVIEW_EVENT_ITEMS,
  PREVIEW_WORLD_FLOOR_Y,
  PREVIEW_WORLD_ORIGIN_X,
  VfxPreviewDirector,
  type PreviewEventId,
  type PreviewFramePose,
  type UpgradePreviewMode,
} from './vfxPreviewDirector.ts';
import {
  RANK_VFX_POLICY,
  VFX_MATERIALS,
  type CharacterRank,
  type MaterialDef,
  type VfxMaterialId,
} from './vfxMaterials.ts';

export type StudioBackdropId = 'gym_warm' | 'studio_cream' | 'dark_stage' | 'checker_grid';

export const STUDIO_BACKDROPS: ReadonlyArray<{
  id: StudioBackdropId;
  label: string;
}> = [
  { id: 'gym_warm', label: 'Sân Gym Ấm' },
  { id: 'studio_cream', label: 'Studio Kem' },
  { id: 'dark_stage', label: 'Sân Tối' },
  { id: 'checker_grid', label: 'Lưới Caro' },
];

export type VfxCatalogGroup = 'character' | 'combat' | 'events' | 'material';

export type CombatVfxEntryId =
  | 'spike_perfect'
  | 'spike_good'
  | 'shield_break_p1'
  | 'shield_break_p2'
  | 'shield_break_p3'
  | 'block_impact'
  | 'ground_decals'
  | 'floor_interactions'
  | 'float_serve'
  | 'speed_lines'
  | 'impact_frames'
  | 'callouts_cinema';

export interface CombatVfxCatalogEntry {
  id: CombatVfxEntryId;
  label: string;
  category: string;
  description: string;
  cycleDurationSec: number;
}

export const COMBAT_VFX_CATALOG: ReadonlyArray<CombatVfxCatalogEntry> = [
  {
    id: 'spike_perfect',
    label: 'Spike Impact (PERFECT)',
    category: 'Attack',
    description: 'Vụ nổ chạm bóng PERFECT + Flash + Speed Lines + Floor Slam',
    cycleDurationSec: 1.5,
  },
  {
    id: 'spike_good',
    label: 'Spike Impact (GOOD / NORMAL)',
    category: 'Attack',
    description: 'So sánh tia chạm bóng GOOD & NORMAL tiêu chuẩn trong trận',
    cycleDurationSec: 1.45,
  },
  {
    id: 'shield_break_p1',
    label: 'Shield Break — Phase 1',
    category: 'Defense',
    description: 'Vỡ khiên lần 1: mảnh vỡ chắn + giật nhẹ + callout SHIELD BREAK!',
    cycleDurationSec: 1.55,
  },
  {
    id: 'shield_break_p2',
    label: 'Shield Break — Phase 2',
    category: 'Defense',
    description: 'Vỡ khiên lần 2: mảnh vỡ dày + shockwave đỏ + GUARD SHATTERED!',
    cycleDurationSec: 1.55,
  },
  {
    id: 'shield_break_p3',
    label: 'Shield Break — Phase 3',
    category: 'Defense',
    description: 'Vỡ khiên lần 3: đổ vỡ mạnh + Impact Frame đỏ + GUARD COLLAPSE!',
    cycleDurationSec: 1.65,
  },
  {
    id: 'block_impact',
    label: 'Block / Kill Block',
    category: 'Defense',
    description: 'Tường chắn trên lưới + tia bật lưới + callout SHUT DOWN!',
    cycleDurationSec: 1.5,
  },
  {
    id: 'ground_decals',
    label: 'Ground Decals (4 loại)',
    category: 'Court',
    description: 'Luân phiên 4 decal mặt sân: Scorch, Frost Patch, Wind Swirl, Crack Ring',
    cycleDurationSec: 3.2,
  },
  {
    id: 'floor_interactions',
    label: 'Floor Interactions (5 loại)',
    category: 'Court',
    description: 'Luân phiên 5 bụi sân: Step Turn, Jump Takeoff, Land, Dive, Spike Slam',
    cycleDurationSec: 3.5,
  },
  {
    id: 'float_serve',
    label: 'Float Serve Wisps',
    category: 'Serve',
    description: 'Vệt gió rung lắc đặc trưng của bóng giao Float Serve trên không',
    cycleDurationSec: 1.6,
  },
  {
    id: 'speed_lines',
    label: 'Anime Speed Lines',
    category: 'Screen',
    description: 'Đường tốc độ hướng tâm khi đập bóng tốc độ cao hoặc bật kỹ năng',
    cycleDurationSec: 1.5,
  },
  {
    id: 'impact_frames',
    label: 'Impact Frames (3 chế độ)',
    category: 'Screen',
    description: 'Luân phiên 3 kiểu Impact Frame: B&W Flash, Crimson Invert, Prism Glitch',
    cycleDurationSec: 2.7,
  },
  {
    id: 'callouts_cinema',
    label: 'Callouts & Cinema Bars',
    category: 'UI / FX',
    description: 'Chữ nổi manga (PERFECT, ACE, BLOCK) kết hợp thanh điện ảnh Cinema Bars',
    cycleDurationSec: 2.0,
  },
];

export interface EventVfxCatalogEntry {
  id: PreviewEventId;
  label: string;
  category: string;
  description: string;
  cycleDurationSec: number;
}

const EVENT_CATALOG_META: Readonly<Record<PreviewEventId, { category: string; description: string }>> = {
  floor_slam_normal: {
    category: 'Floor Slam',
    description: 'Bóng đập sàn thường: 1 vòng va chạm nhỏ + 2 cụm bụi đơn giản.',
  },
  floor_slam_heavy: {
    category: 'Floor Slam',
    description: 'Bóng đập sàn mạnh: 2 vòng đồng tâm + 4 cụm bụi + 3 vết nứt sàn dày (>= 3px).',
  },
  floor_slam_skill: {
    category: 'Floor Slam',
    description: 'Bóng đập sàn skill: nứt sàn 5 nhánh theo màu nhân vật + starburst 8 tia + bụi mạnh.',
  },
  power_serve: {
    category: 'Serve',
    description: 'Giao bóng Power Serve: nón khí + streak tăng tốc + chớp sáng đỉnh tay.',
  },
  receive: {
    category: 'Defense',
    description: 'Đỡ bóng: vòng hấp thụ lực khi nhận bóng + bụi trượt cứu bóng.',
  },
  set: {
    category: 'Playmake',
    description: 'Chuyền hai: vòng xung nhẹ quanh tay + 2 hạt ánh sáng ngắn.',
  },
  block: {
    category: 'Defense',
    description: 'Chắn bóng: 2 lưỡi liềm chắn song song + tia văng đối xứng khi chạm bóng.',
  },
  net_hit: {
    category: 'Court',
    description: 'Bóng chạm lưới: tia nảy ngắn & vòng gợn tại điểm tiếp xúc băng lưới.',
  },
  point_scored: {
    category: 'Match',
    description: 'Ghi điểm: chùm pháo hoa 8 tia + cột sáng nhẹ chúc mừng đội ghi điểm.',
  },
};

export const EVENT_VFX_CATALOG: ReadonlyArray<EventVfxCatalogEntry> = PREVIEW_EVENT_ITEMS.map((item) => ({
  id: item.id,
  label: item.label,
  category: EVENT_CATALOG_META[item.id].category,
  description: EVENT_CATALOG_META[item.id].description,
  cycleDurationSec: 1.2,
}));

export const ALL_VFX_MATERIAL_LIST: ReadonlyArray<MaterialDef> = Object.values(VFX_MATERIALS);

export interface VfxCatalogSelection {
  group: VfxCatalogGroup;
  charMode: Exclude<UpgradePreviewMode, 'idle' | 'events'>;
  combatId: CombatVfxEntryId;
  eventId?: PreviewEventId;
  materialId: VfxMaterialId;
}

export interface StudioLayerVisibility {
  showCharacter: boolean;
  showAura: boolean;
  showGroundDecals: boolean;
  showImpactFrame: boolean;
  showCalibration: boolean;
}

export interface StudioStageTransform {
  cssW: number;
  cssH: number;
  scale: number;
  originScreenX: number;
  floorScreenY: number;
}

/**
 * Computes consistent screen-to-world camera mapping aligned with match coordinates
 * (`PREVIEW_WORLD_ORIGIN_X = 640`, `PREVIEW_WORLD_FLOOR_Y = 604`).
 * When `matchScale1to1` is true, scale equals `cssH / CONFIG.canvas.height` (exact 1:1 in-match size).
 */
export function computeStudioStageTransform(
  cssW: number,
  cssH: number,
  zoom: number,
  matchScale1to1: boolean
): StudioStageTransform {
  const baseMatchScale = cssH / CONFIG.canvas.height;
  const scale = matchScale1to1 ? baseMatchScale : baseMatchScale * zoom;
  const originScreenX = cssW * 0.5;
  const floorScreenY = matchScale1to1
    ? cssH * (CONFIG.court.floorY / CONFIG.canvas.height)
    : cssH * 0.81;
  return { cssW, cssH, scale, originScreenX, floorScreenY };
}

/**
 * Draws one of the 4 inspection backdrops in screen space (pure Canvas 2D, zero shadowBlur).
 */
export function drawStudioBackdrop(
  ctx: CanvasRenderingContext2D,
  backdrop: StudioBackdropId,
  transform: StudioStageTransform
): void {
  const { cssW, cssH, floorScreenY, originScreenX, scale } = transform;
  ctx.save();

  if (backdrop === 'gym_warm') {
    // Faithful warm school gymnasium palette matching courtRenderer.ts so VFX contrast is tested realistically
    const wallGrad = ctx.createLinearGradient(0, 0, 0, floorScreenY);
    wallGrad.addColorStop(0, '#D7E7F5');
    wallGrad.addColorStop(0.45, '#F3E9D8');
    wallGrad.addColorStop(1, '#E6CFAF');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, cssW, floorScreenY);

    // Subtle sunlit gymnasium window bands in upper wall
    ctx.fillStyle = 'rgba(255, 251, 236, 0.36)';
    const winW = Math.max(46, 84 * scale);
    const winGap = Math.max(26, 44 * scale);
    const winH = Math.max(36, 74 * scale);
    for (let wx = (originScreenX % (winW + winGap)) - winW; wx < cssW + winW; wx += winW + winGap) {
      ctx.fillRect(wx, floorScreenY * 0.14, winW, winH);
    }

    // Wainscoting trim strip along back wall
    ctx.fillStyle = '#C9A97E';
    ctx.fillRect(0, floorScreenY - Math.max(18, 36 * scale), cssW, Math.max(18, 36 * scale));
    ctx.fillStyle = '#9A7852';
    ctx.fillRect(0, floorScreenY - Math.max(18, 36 * scale), cssW, 2);

    // Warm maple hardwood floor
    const floorGrad = ctx.createLinearGradient(0, floorScreenY, 0, cssH);
    floorGrad.addColorStop(0, '#E3B073');
    floorGrad.addColorStop(0.35, '#D49A58');
    floorGrad.addColorStop(1, '#B87C3D');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, floorScreenY, cssW, cssH - floorScreenY);

    // Crisp court sideline & subtle plank lines
    ctx.strokeStyle = 'rgba(120, 74, 34, 0.22)';
    ctx.lineWidth = 1;
    const plankStep = Math.max(14, 24 * scale);
    for (let py = floorScreenY + plankStep; py < cssH; py += plankStep) {
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(cssW, py);
      ctx.stroke();
    }

    // White court boundary line at floorY
    ctx.fillStyle = 'rgba(255, 252, 244, 0.85)';
    ctx.fillRect(0, floorScreenY - 1.5, cssW, 3);

    // Subtle net post silhouette on right side for spatial context
    const netX = originScreenX + 128 * scale;
    if (netX < cssW - 12) {
      const netTop = floorScreenY - (CONFIG.court.floorY - CONFIG.court.netTopY) * scale;
      ctx.strokeStyle = 'rgba(58, 42, 42, 0.25)';
      ctx.lineWidth = Math.max(1.5, 2.2 * scale);
      ctx.beginPath();
      ctx.moveTo(netX, netTop);
      ctx.lineTo(netX, floorScreenY);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.fillRect(netX - 2 * scale, netTop, 4 * scale, 9 * scale);
    }
  } else if (backdrop === 'studio_cream') {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, cssH);
    bgGrad.addColorStop(0, '#EBF5FC');
    bgGrad.addColorStop(0.7, '#FFF7E9');
    bgGrad.addColorStop(1, '#F6E2C4');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, cssW, cssH);

    ctx.strokeStyle = 'rgba(38, 51, 75, 0.06)';
    ctx.lineWidth = 1;
    const step = 32;
    for (let gx = originScreenX % step; gx < cssW; gx += step) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, cssH);
      ctx.stroke();
    }
    for (let gy = floorScreenY % step; gy < cssH; gy += step) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(cssW, gy);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(38, 51, 75, 0.22)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(16, floorScreenY);
    ctx.lineTo(cssW - 16, floorScreenY);
    ctx.stroke();
  } else if (backdrop === 'dark_stage') {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, cssH);
    bgGrad.addColorStop(0, '#0F111A');
    bgGrad.addColorStop(0.76, '#181B28');
    bgGrad.addColorStop(1, '#0C0E16');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, cssW, cssH);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    const step = 32;
    for (let gx = originScreenX % step; gx < cssW; gx += step) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, cssH);
      ctx.stroke();
    }
    for (let gy = floorScreenY % step; gy < cssH; gy += step) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(cssW, gy);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255, 212, 0, 0.35)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(16, floorScreenY);
    ctx.lineTo(cssW - 16, floorScreenY);
    ctx.stroke();
  } else {
    // Neutral alpha-checker calibration grid
    const tile = 20;
    for (let y = 0; y < cssH; y += tile) {
      for (let x = 0; x < cssW; x += tile) {
        const even = (((x / tile) | 0) + ((y / tile) | 0)) % 2 === 0;
        ctx.fillStyle = even ? '#2B2F3A' : '#232730';
        ctx.fillRect(x, y, tile, tile);
      }
    }
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, floorScreenY);
    ctx.lineTo(cssW, floorScreenY);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws the Scale & Ratio Calibration overlay in world-aligned screen coordinates:
 * - Character 1.0xH reference bounding box (~132px * heightScale in world units)
 * - Concentric radius rings at 0.5xH, 1.0xH, 1.5xH, 2.0xH centered on character torso
 * - Floor plane baseline & vertical centerline with pixel readouts
 */
export function drawScaleCalibrationOverlay(
  ctx: CanvasRenderingContext2D,
  transform: StudioStageTransform,
  charHeightScale: number,
  backdrop: StudioBackdropId,
  charWorldX: number = PREVIEW_WORLD_ORIGIN_X,
  charWorldY: number = PREVIEW_WORLD_FLOOR_Y
): void {
  const { originScreenX, floorScreenY, scale, cssW, cssH } = transform;
  const charHWorld = 132 * charHeightScale;
  const charWWorld = 54 * charHeightScale;
  const charScreenX = originScreenX + (charWorldX - PREVIEW_WORLD_ORIGIN_X) * scale;
  const charFootY = floorScreenY + (charWorldY - PREVIEW_WORLD_FLOOR_Y) * scale;
  const charHScreen = charHWorld * scale;
  const charWScreen = charWWorld * scale;
  const torsoY = charFootY - charHScreen * 0.5;

  const isDark = backdrop === 'dark_stage' || backdrop === 'checker_grid';
  const primaryInk = isDark ? 'rgba(56, 189, 248, 0.85)' : 'rgba(20, 16, 26, 0.72)';
  const accentInk = isDark ? 'rgba(255, 212, 0, 0.88)' : 'rgba(217, 70, 39, 0.88)';
  const ringInk = isDark ? 'rgba(148, 163, 184, 0.34)' : 'rgba(38, 51, 75, 0.24)';

  ctx.save();

  // Crosshair axes through origin
  ctx.setLineDash([5, 5]);
  ctx.strokeStyle = ringInk;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(charScreenX, 12);
  ctx.lineTo(charScreenX, cssH - 12);
  ctx.moveTo(12, torsoY);
  ctx.lineTo(cssW - 12, torsoY);
  ctx.stroke();

  // Concentric calibration rings (0.5xH, 1.0xH, 1.5xH, 2.0xH diameter -> radius = 0.25..1.0 * H)
  const ringRatios = [0.5, 1.0, 1.5, 2.0];
  ctx.font = '700 10px "JetBrains Mono", monospace';
  ctx.textBaseline = 'middle';

  for (const ratio of ringRatios) {
    const r = (charHScreen * ratio) * 0.5;
    ctx.setLineDash(ratio === 1.0 ? [] : [4, 4]);
    ctx.strokeStyle = ratio === 1.0 ? accentInk : ringInk;
    ctx.lineWidth = ratio === 1.0 ? 1.5 : 1;
    ctx.beginPath();
    ctx.arc(charScreenX, torsoY, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = ratio === 1.0 ? accentInk : primaryInk;
    ctx.textAlign = 'left';
    ctx.fillText(`${ratio.toFixed(1)}xH`, charScreenX + r + 4, torsoY - 5);
  }

  // Character 1.0xH Bounding Box
  ctx.setLineDash([]);
  ctx.strokeStyle = primaryInk;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(
    charScreenX - charWScreen * 0.5,
    charFootY - charHScreen,
    charWScreen,
    charHScreen
  );

  // Height caliper tick on left of bbox
  const caliperX = charScreenX - charWScreen * 0.5 - 10;
  ctx.beginPath();
  ctx.moveTo(caliperX, charFootY - charHScreen);
  ctx.lineTo(caliperX, charFootY);
  ctx.moveTo(caliperX - 4, charFootY - charHScreen);
  ctx.lineTo(caliperX + 4, charFootY - charHScreen);
  ctx.moveTo(caliperX - 4, charFootY);
  ctx.lineTo(caliperX + 4, charFootY);
  ctx.stroke();

  ctx.fillStyle = primaryInk;
  ctx.textAlign = 'right';
  ctx.fillText(
    `1.0xH (${Math.round(charHWorld)}px)`,
    caliperX - 6,
    charFootY - charHScreen * 0.5
  );

  // Floor line tag
  ctx.fillStyle = accentInk;
  ctx.textAlign = 'left';
  ctx.fillText(`floorY=${CONFIG.court.floorY} · scale=${scale.toFixed(2)}x`, 12, floorScreenY - 10);

  ctx.restore();
}

/**
 * Helper to synthesize a SkillVfxSignature for any of the 28 VFX_MATERIALS so the Material Showcase
 * can render authentic Charge + Activation + Impact + Aura previews directly from material data.
 */
function buildSignatureFromMaterial(mat: MaterialDef): SkillVfxSignature {
  const rankForGroup: CharacterRank =
    mat.group === 'mono'
      ? 'C'
      : mat.group === 'grad'
        ? 'B'
        : mat.group === 'pool_combat'
          ? 'S'
          : 'SS';
  const base = resolveSkillVfxSignature('nishikawa', 'crimson_impact');
  return {
    ...base,
    key: `mat_${mat.id}`,
    skillId: 'crimson_impact',
    skillName: mat.id.replace(/_/g, ' ').toUpperCase(),
    characterId: 'material_showcase',
    rank: rankForGroup,
    materialId: mat.id,
    skillNamespace: mat.group === 'signature' ? 'exclusive' : 'pool',
    primaryColor: mat.colorPrimary,
    secondaryColor: mat.colorSecondary,
    coreColor: mat.colorCore,
    deepColor: mat.colorDeep,
    material: mat.legacyMaterial,
    choreography: {
      motionPattern:
        mat.group === 'signature'
          ? 'eclipse_execution'
          : mat.group === 'pool_combat'
            ? 'helical_vortex'
            : 'radial_burst',
      accentGeometry: mat.group === 'mono' ? 'simple_ring' : 'constellation_star',
      aftermathDecal: mat.id.includes('frost')
        ? 'frost_rime'
        : mat.group === 'signature'
          ? 'crater_crack'
          : 'scorch_ring',
    },
  };
}

/**
 * Unified Catalog Director driving Character VFX, Combat/Court VFX, and 28-Material Showcase
 * with deterministic fixed-timestep stepping (60Hz), Pause, Step +1F, and live telemetry.
 */
export class VfxStudioCatalogDirector {
  public readonly charDirector: VfxPreviewDirector;
  public readonly combatEffects: EffectsManager;

  private selection: VfxCatalogSelection = {
    group: 'character',
    charMode: 'vfx_skill',
    combatId: 'spike_perfect',
    eventId: 'floor_slam_skill',
    materialId: 'thunder_sovereign',
  };
  private elapsed: number = 0;
  private frameIndex: number = 0;
  private lastCycleIdx: number = -1;
  private lastSubStep: number = -1;
  private cinemaBarAmount: number = 0;
  private cinemaBarColor: string = '#FF4D2D';
  private activeSubLabel: string = '';

  constructor() {
    this.charDirector = new VfxPreviewDirector();
    this.combatEffects = new EffectsManager();
    this.combatEffects.setQualityPreset('high');
  }

  public setQualityPreset(preset: VfxQualityPreset): void {
    this.charDirector.effects.setQualityPreset(preset);
    this.combatEffects.setQualityPreset(preset);
  }

  public setSelection(next: VfxCatalogSelection, characterId: string): void {
    const resolvedEventId = next.eventId ?? this.selection.eventId ?? 'floor_slam_skill';
    const changed =
      this.selection.group !== next.group ||
      this.selection.charMode !== next.charMode ||
      this.selection.combatId !== next.combatId ||
      this.selection.eventId !== resolvedEventId ||
      this.selection.materialId !== next.materialId;
    this.selection = { ...next, eventId: resolvedEventId };
    if (next.group === 'character') {
      this.charDirector.setModeAndCharacter(next.charMode, characterId);
    } else if (next.group === 'events') {
      this.charDirector.setModeAndCharacter('events', characterId);
      this.charDirector.setPreviewEventId(resolvedEventId);
    }
    if (changed) {
      this.reset();
    }
  }

  public reset(): void {
    this.elapsed = 0;
    this.frameIndex = 0;
    this.lastCycleIdx = -1;
    this.lastSubStep = -1;
    this.cinemaBarAmount = 0;
    this.activeSubLabel = '';
    this.charDirector.reset();
    this.combatEffects.clear();
  }

  public getFrameIndex(): number {
    return this.frameIndex;
  }

  public getElapsedSec(): number {
    return this.elapsed;
  }

  public getActiveSubLabel(): string {
    return this.activeSubLabel;
  }

  public getActiveEffectsManager(): EffectsManager {
    return this.selection.group === 'character' || this.selection.group === 'events'
      ? this.charDirector.effects
      : this.combatEffects;
  }

  public getTelemetrySummary(): {
    activeParticles: number;
    poolCapacity: number;
    activeDecals: number;
    impactFrameActive: boolean;
  } {
    const fx = this.getActiveEffectsManager();
    const tel = fx.getTelemetry();
    return {
      activeParticles: tel.activeParticles,
      poolCapacity: tel.poolCapacity,
      activeDecals: fx.getActiveGroundDecals().length,
      impactFrameActive: fx.getImpactFrameState().active,
    };
  }

  public step(ch: CharacterData, dt: number, loop: boolean): PreviewFramePose {
    this.elapsed += dt;
    this.frameIndex += 1;

    if (this.selection.group === 'character') {
      this.charDirector.setModeAndCharacter(this.selection.charMode, ch.id);
      this.cinemaBarAmount = 0;
      this.activeSubLabel = '';
      return this.charDirector.step(ch, dt);
    }

    if (this.selection.group === 'events') {
      const activeEventId = this.selection.eventId ?? 'floor_slam_skill';
      this.charDirector.setModeAndCharacter('events', ch.id);
      this.charDirector.setPreviewEventId(activeEventId);
      this.cinemaBarAmount = 0;
      const evEntry = EVENT_VFX_CATALOG.find((e) => e.id === activeEventId);
      this.activeSubLabel = evEntry ? evEntry.label.toUpperCase() : activeEventId.toUpperCase();
      return this.charDirector.step(ch, dt);
    }

    const baseFrame: PreviewFramePose = {
      pose: 'idle',
      expr: 'normal',
      worldX: PREVIEW_WORLD_ORIGIN_X,
      worldY: PREVIEW_WORLD_FLOOR_Y,
      elevationPx: 0,
      vx: 0,
      vy: 0,
      grounded: true,
      aura: 0,
      walkCycleDelta: 0,
      gaugeProgress: 0.9,
      stance: null,
      stackCount: 0,
      overdriveActive: false,
      ball: {
        visible: false,
        x: PREVIEW_WORLD_ORIGIN_X + 34,
        y: PREVIEW_WORLD_FLOOR_Y - 102,
        vx: 0,
        vy: 0,
        rotation: this.elapsed * 10,
        radius: 12.5,
      },
    };

    if (this.selection.group === 'material') {
      const mat = VFX_MATERIALS[this.selection.materialId] ?? VFX_MATERIALS.thunder_sovereign;
      const sig = buildSignatureFromMaterial(mat);
      const cycleDur = 1.9;
      const cycleIdx = loop ? Math.floor(this.elapsed / cycleDur) : 0;
      const localT = loop ? this.elapsed % cycleDur : Math.min(cycleDur, this.elapsed);

      if (cycleIdx !== this.lastCycleIdx) {
        this.lastCycleIdx = cycleIdx;
        this.lastSubStep = -1;
      }

      baseFrame.aura = 1.0;
      baseFrame.expr = 'determined';
      baseFrame.vx = Math.sin(this.elapsed * 2.0) * 180;
      baseFrame.pose = localT < 0.5 ? 'spike_windup' : localT < 1.05 ? 'spike_swing' : 'idle';
      this.activeSubLabel = `${mat.id} (${mat.group.toUpperCase()})`;

      if (localT >= 0.08 && this.lastSubStep < 0) {
        this.lastSubStep = 0;
        this.combatEffects.spawnSkillChargeSignature(
          PREVIEW_WORLD_ORIGIN_X,
          PREVIEW_WORLD_FLOOR_Y - 68,
          sig,
          6
        );
      }
      if (localT >= 0.56 && this.lastSubStep < 1) {
        this.lastSubStep = 1;
        this.combatEffects.spawnSkillActivationSignature(
          PREVIEW_WORLD_ORIGIN_X,
          PREVIEW_WORLD_FLOOR_Y - 68,
          sig
        );
        this.combatEffects.spawnSkillImpactSignature(
          PREVIEW_WORLD_ORIGIN_X + 28,
          PREVIEW_WORLD_FLOOR_Y - 96,
          620,
          210,
          sig,
          1.15
        );
        const rankPolicy = RANK_VFX_POLICY[sig.rank ?? 'C'];
        if (rankPolicy.enableGroundDecal) {
          const decalKind: GroundDecalKind = mat.id.includes('frost')
            ? 'frost_patch'
            : mat.id.includes('wind')
              ? 'wind_swirl'
              : mat.group === 'signature'
                ? 'crack_ring'
                : 'scorch';
          this.combatEffects.spawnGroundDecal(
            PREVIEW_WORLD_ORIGIN_X,
            PREVIEW_WORLD_FLOOR_Y,
            decalKind,
            sig.rank ?? 'S',
            mat.colorPrimary,
            mat.colorSecondary,
            mat.colorDeep,
            54,
            0.9
          );
        }
      }

      this.combatEffects.update(dt);
      return baseFrame;
    }

    // Group: 'combat'
    const entry =
      COMBAT_VFX_CATALOG.find((e) => e.id === this.selection.combatId) ?? COMBAT_VFX_CATALOG[0];
    const cycleDur = entry.cycleDurationSec;
    const cycleIdx = loop ? Math.floor(this.elapsed / cycleDur) : 0;
    const localT = loop ? this.elapsed % cycleDur : Math.min(cycleDur, this.elapsed);

    if (cycleIdx !== this.lastCycleIdx) {
      this.lastCycleIdx = cycleIdx;
      this.lastSubStep = -1;
    }

    const sig = resolveSkillVfxSignature(ch.id, ch.skill.id);
    const hitX = PREVIEW_WORLD_ORIGIN_X + 26;
    const hitY = PREVIEW_WORLD_FLOOR_Y - 96 * ch.heightScale;

    this.cinemaBarAmount = 0;

    switch (entry.id) {
      case 'spike_perfect': {
        baseFrame.pose = localT < 0.25 ? 'spike_windup' : localT < 0.72 ? 'spike_swing' : 'spike_follow';
        baseFrame.expr = 'effort';
        baseFrame.elevationPx = localT < 0.85 ? Math.sin((localT / 0.85) * Math.PI) * 44 : 0;
        baseFrame.worldY = PREVIEW_WORLD_FLOOR_Y - baseFrame.elevationPx;
        baseFrame.grounded = baseFrame.elevationPx < 2;
        baseFrame.ball.visible = localT >= 0.22 && localT < 0.72;
        baseFrame.ball.x = hitX + Math.max(0, (localT - 0.28) * 340);
        baseFrame.ball.y = hitY + Math.max(0, (localT - 0.28) * 145);
        this.activeSubLabel = 'PERFECT SPIKE BURST';

        if (localT >= 0.28 && this.lastSubStep < 0) {
          this.lastSubStep = 0;
          this.combatEffects.spawnImpactBurst(hitX, hitY, 'PERFECT', true, 1.25, sig.primaryColor, 740, 290);
          this.combatEffects.spawnImpactFlash(hitX, hitY, '#FFD447', 66);
          this.combatEffects.triggerSpeedLines(hitX, hitY, 1.0, 740, 290, '#FFD447');
          this.combatEffects.spawnCallout('PERFECT!', hitX, hitY - 40, '#FFD447', 1.12);
        }
        if (localT >= 0.54 && this.lastSubStep < 1) {
          this.lastSubStep = 1;
          this.combatEffects.spawnFloorInteraction(
            PREVIEW_WORLD_ORIGIN_X + 95,
            PREVIEW_WORLD_FLOOR_Y,
            'spike_slam',
            680,
            1.25,
            sig.primaryColor
          );
        }
        break;
      }

      case 'spike_good': {
        const isGood = cycleIdx % 2 === 0;
        baseFrame.pose = localT < 0.28 ? 'spike_windup' : localT < 0.7 ? 'spike_swing' : 'idle';
        baseFrame.expr = 'focused';
        baseFrame.elevationPx = localT < 0.8 ? Math.sin((localT / 0.8) * Math.PI) * 36 : 0;
        baseFrame.worldY = PREVIEW_WORLD_FLOOR_Y - baseFrame.elevationPx;
        baseFrame.grounded = baseFrame.elevationPx < 2;
        this.activeSubLabel = isGood ? 'GOOD CONTACT' : 'NORMAL CONTACT';

        if (localT >= 0.3 && this.lastSubStep < 0) {
          this.lastSubStep = 0;
          this.combatEffects.spawnImpactBurst(
            hitX,
            hitY,
            isGood ? 'GOOD' : 'NORMAL',
            false,
            isGood ? 1.0 : 0.82,
            undefined,
            560,
            180
          );
          this.combatEffects.spawnCallout(
            isGood ? 'GOOD!' : 'SPIKE!',
            hitX,
            hitY - 36,
            isGood ? '#7CE0F9' : '#FFFDF8',
            0.96
          );
        }
        break;
      }

      case 'shield_break_p1':
      case 'shield_break_p2':
      case 'shield_break_p3': {
        const tier = entry.id === 'shield_break_p1' ? 1 : entry.id === 'shield_break_p2' ? 2 : 3;
        baseFrame.pose = localT < 0.22 ? 'receive' : localT < 0.82 ? 'stagger' : 'idle';
        baseFrame.expr = localT < 0.85 ? 'shocked' : 'normal';
        baseFrame.worldX =
          localT >= 0.24 && localT < 0.78
            ? PREVIEW_WORLD_ORIGIN_X - Math.sin(((localT - 0.24) / 0.54) * Math.PI) * (12 + tier * 8)
            : PREVIEW_WORLD_ORIGIN_X;
        this.activeSubLabel =
          tier === 1 ? 'PHASE 1 · SHIELD BREAK' : tier === 2 ? 'PHASE 2 · GUARD SHATTERED' : 'PHASE 3 · GUARD COLLAPSE';

        if (localT >= 0.24 && this.lastSubStep < 0) {
          this.lastSubStep = 0;
          this.combatEffects.spawnShieldBreakShatter(hitX - 10, PREVIEW_WORLD_FLOOR_Y - 68, -1);
          if (tier >= 2) {
            this.combatEffects.spawnImpactBurst(hitX - 10, PREVIEW_WORLD_FLOOR_Y - 68, 'PERFECT', true, 0.9 + tier * 0.2, '#FF4D2D', -480, -240);
            this.combatEffects.spawnGroundDecal(
              PREVIEW_WORLD_ORIGIN_X,
              PREVIEW_WORLD_FLOOR_Y,
              'crack_ring',
              'S',
              tier === 3 ? '#E11D48' : '#FF4D2D',
              '#FFD400',
              '#2A0A12',
              42 + tier * 12,
              0.9
            );
          }
          if (tier === 3) {
            this.combatEffects.triggerImpactFrame('SS', 'crimson_eclipse', hitX - 10, PREVIEW_WORLD_FLOOR_Y - 68, -1, -0.35);
          }
          const callout =
            tier === 1 ? 'SHIELD BREAK!' : tier === 2 ? 'GUARD SHATTERED!' : 'GUARD COLLAPSE!';
          const color = tier === 1 ? '#F97316' : tier === 2 ? '#FF2A4B' : '#FF1744';
          this.combatEffects.spawnCallout(callout, hitX, PREVIEW_WORLD_FLOOR_Y - 118, color, 1.0 + tier * 0.08);
        }
        break;
      }

      case 'block_impact': {
        baseFrame.pose = localT < 0.85 ? 'block' : 'idle';
        baseFrame.expr = 'determined';
        baseFrame.elevationPx = localT < 0.85 ? Math.sin((localT / 0.85) * Math.PI) * 52 : 0;
        baseFrame.worldY = PREVIEW_WORLD_FLOOR_Y - baseFrame.elevationPx;
        baseFrame.grounded = baseFrame.elevationPx < 2;
        this.activeSubLabel = 'SHUT DOWN KILL BLOCK';

        if (localT >= 0.34 && this.lastSubStep < 0) {
          this.lastSubStep = 0;
          this.combatEffects.spawnImpactBurst(hitX + 8, hitY - 10, 'PERFECT', true, 1.1, '#38BDF8', 420, 360);
          this.combatEffects.spawnImpactFlash(hitX + 8, hitY - 10, '#A6F4FF', 56);
          this.combatEffects.spawnCallout('SHUT DOWN!', hitX + 8, hitY - 52, '#38BDF8', 1.1);
        }
        break;
      }

      case 'ground_decals': {
        const decals: readonly { kind: GroundDecalKind; label: string; c1: string; c2: string }[] = [
          { kind: 'scorch', label: 'SCORCH (Hỏa lực)', c1: '#FF4D2D', c2: '#FFD400' },
          { kind: 'frost_patch', label: 'FROST PATCH (Băng giá)', c1: '#38BDF8', c2: '#E0F2FE' },
          { kind: 'wind_swirl', label: 'WIND SWIRL (Gió xoáy)', c1: '#34D399', c2: '#A7F3D0' },
          { kind: 'crack_ring', label: 'CRACK RING (Chấn động)', c1: '#FACC15', c2: '#FF4D2D' },
        ];
        const stepIdx = Math.min(3, Math.floor((localT / cycleDur) * 4));
        const item = decals[stepIdx];
        this.activeSubLabel = item.label;
        baseFrame.pose = 'spike_follow';

        if (stepIdx !== this.lastSubStep) {
          this.lastSubStep = stepIdx;
          this.combatEffects.spawnGroundDecal(
            PREVIEW_WORLD_ORIGIN_X,
            PREVIEW_WORLD_FLOOR_Y,
            item.kind,
            'SS',
            item.c1,
            item.c2,
            '#22161E',
            64,
            0.95
          );
        }
        break;
      }

      case 'floor_interactions': {
        const kinds: readonly { kind: FloorInteractionKind; label: string; pose: PoseName }[] = [
          { kind: 'step_turn', label: 'STEP TURN (Đổi hướng)', pose: 'run' },
          { kind: 'jump_takeoff', label: 'JUMP TAKEOFF (Bật nhảy)', pose: 'jump' },
          { kind: 'land', label: 'LAND (Tiếp đất)', pose: 'receive' },
          { kind: 'dive', label: 'DIVE (Trượt cứu)', pose: 'dive' },
          { kind: 'spike_slam', label: 'SPIKE SLAM (Bóng dội sàn)', pose: 'spike_follow' },
        ];
        const stepIdx = Math.min(4, Math.floor((localT / cycleDur) * 5));
        const item = kinds[stepIdx];
        this.activeSubLabel = item.label;
        baseFrame.pose = item.pose;

        if (stepIdx !== this.lastSubStep) {
          this.lastSubStep = stepIdx;
          this.combatEffects.spawnFloorInteraction(
            PREVIEW_WORLD_ORIGIN_X,
            PREVIEW_WORLD_FLOOR_Y,
            item.kind,
            1,
            1.2,
            sig.primaryColor
          );
        }
        break;
      }

      case 'float_serve': {
        const u = Math.min(1, localT / 1.25);
        baseFrame.pose = localT < 0.35 ? 'serve_hit' : 'idle';
        baseFrame.ball.visible = true;
        baseFrame.ball.x = PREVIEW_WORLD_ORIGIN_X - 75 + u * 210;
        baseFrame.ball.y =
          PREVIEW_WORLD_FLOOR_Y - 122 + Math.sin(u * Math.PI * 3.5) * 14 - Math.sin(u * Math.PI) * 32;
        this.activeSubLabel = 'FLOAT SERVE WISP WAKE';

        if (this.frameIndex % 2 === 0 && u < 0.92) {
          this.combatEffects.spawnFloatWisp(baseFrame.ball.x, baseFrame.ball.y);
        }
        break;
      }

      case 'speed_lines': {
        baseFrame.pose = 'spike_swing';
        baseFrame.expr = 'effort';
        this.activeSubLabel = 'RADIAL ANIME SPEED LINES';

        if (localT >= 0.12 && this.lastSubStep < 0) {
          this.lastSubStep = 0;
          this.combatEffects.triggerSpeedLines(hitX, hitY, 1.0, 720, 160, sig.primaryColor);
        }
        break;
      }

      case 'impact_frames': {
        const modes: readonly { label: string; mat: VfxMaterialId }[] = [
          { label: 'B&W FLASH (Nishikawa / S+)', mat: 'thunder_sovereign' },
          { label: 'CRIMSON INVERT (NC_Nhan / SS)', mat: 'crimson_eclipse' },
          { label: 'PRISM GLITCH (CN_Nghiem / SS)', mat: 'multiverse_prism' },
        ];
        const stepIdx = Math.min(2, Math.floor((localT / cycleDur) * 3));
        const item = modes[stepIdx];
        this.activeSubLabel = item.label;
        baseFrame.pose = 'spike_swing';
        baseFrame.expr = 'effort';

        if (stepIdx !== this.lastSubStep) {
          this.lastSubStep = stepIdx;
          // Clear cooldown so all 3 impact frame styles fire crisply in sequence
          this.combatEffects.clear();
          this.combatEffects.triggerImpactFrame('SS', item.mat, hitX, hitY, 1, 0.25);
          this.combatEffects.spawnImpactBurst(hitX, hitY, 'PERFECT', true, 1.15, VFX_MATERIALS[item.mat].colorPrimary, 660, 220);
        }
        break;
      }

      case 'callouts_cinema': {
        baseFrame.pose = 'skill_impact';
        baseFrame.expr = 'determined';
        this.cinemaBarAmount = localT < 1.35 ? Math.min(1, localT * 5) : Math.max(0, 1 - (localT - 1.35) * 3);
        this.cinemaBarColor = sig.primaryColor;
        this.activeSubLabel = 'CINEMA BARS + MANGA CALLOUTS';

        if (localT >= 0.14 && this.lastSubStep < 0) {
          this.lastSubStep = 0;
          this.combatEffects.spawnCallout('PERFECT!', hitX - 24, hitY - 48, '#FFD447', 1.12);
          this.combatEffects.spawnCallout('POWER SPIKE!', hitX + 12, hitY - 12, '#FF4D2D', 1.06);
        }
        break;
      }
    }

    this.combatEffects.update(dt);
    return baseFrame;
  }

  /**
   * Renders back-aura when browsing Material Showcase directly.
   */
  public drawMaterialAuraBack(
    ctx: CanvasRenderingContext2D,
    ch: CharacterData,
    frame: PreviewFramePose
  ): void {
    if (this.selection.group !== 'material') return;
    const mat = VFX_MATERIALS[this.selection.materialId];
    if (!mat) return;
    const sig = buildSignatureFromMaterial(mat);
    const auraCtx: AuraRenderContext = {
      x: frame.worldX,
      y: frame.worldY - 64 * ch.heightScale,
      groundY: PREVIEW_WORLD_FLOOR_Y,
      width: 56 * ch.heightScale,
      height: 128 * ch.heightScale,
      facing: 1,
      poseTime: this.elapsed,
      intensity: 1,
      isAirborne: !frame.grounded,
      mode: 'realistic',
      quality: 'high',
      seed: computeCharacterAuraSeed(mat.id),
      vx: frame.vx,
      vy: frame.vy,
      elevationPx: frame.elevationPx,
      gaugeProgress: 0.9,
      overdriveActive: mat.id === 'crimson_eclipse',
    };
    drawCharacterAuraBack(ctx, auraCtx, sig);
  }

  public drawMaterialAuraFront(
    ctx: CanvasRenderingContext2D,
    ch: CharacterData,
    frame: PreviewFramePose
  ): void {
    if (this.selection.group !== 'material') return;
    const mat = VFX_MATERIALS[this.selection.materialId];
    if (!mat) return;
    const sig = buildSignatureFromMaterial(mat);
    const auraCtx: AuraRenderContext = {
      x: frame.worldX,
      y: frame.worldY - 64 * ch.heightScale,
      groundY: PREVIEW_WORLD_FLOOR_Y,
      width: 56 * ch.heightScale,
      height: 128 * ch.heightScale,
      facing: 1,
      poseTime: this.elapsed,
      intensity: 1,
      isAirborne: !frame.grounded,
      mode: 'realistic',
      quality: 'high',
      seed: computeCharacterAuraSeed(mat.id),
      vx: frame.vx,
      vy: frame.vy,
      elevationPx: frame.elevationPx,
      gaugeProgress: 0.9,
      overdriveActive: mat.id === 'crimson_eclipse',
    };
    drawCharacterAuraFront(ctx, auraCtx, sig);
  }

  public drawScreenOverlays(ctx: CanvasRenderingContext2D, showImpactFrame: boolean): void {
    const fx = this.getActiveEffectsManager();
    if (showImpactFrame) {
      fx.drawImpactFrame(ctx);
    }
    if (this.cinemaBarAmount > 0.01) {
      fx.drawCinemaBars(ctx, this.cinemaBarAmount, this.cinemaBarColor, 0.85);
    }
  }
}

export function getCharacterMaterialMeta(ch: CharacterData): {
  rank: CharacterRank;
  material: MaterialDef;
  hasExclusive: boolean;
} {
  const sig = resolveSkillVfxSignature(ch.id, ch.skill.id);
  const profile = CHARACTER_VFX_PROFILES[ch.id];
  const rank = resolveAuthoritativeCharacterRank(ch.id, ch.rarity ?? profile?.rank ?? 'C');
  const material = VFX_MATERIALS[profile?.materialId ?? sig.materialId ?? 'mono_white'];
  return {
    rank,
    material,
    hasExclusive: sig.skillNamespace === 'exclusive',
  };
}
