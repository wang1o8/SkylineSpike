import { AnimePreview } from '../game/vfx/animeNext';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ALL_PLAYABLE_CHARACTERS,
  RIGHT_TEAM_CHARACTERS,
  getCharacterById,
} from '../game/characters';
import { drawCharacter } from '../game/characterRenderer';
import { ATTRIBUTE_META, sumCharacterAttributes } from '../game/characterSystem';
import { CONFIG } from '../game/config';
import type { CourtThemeId } from '../game/courtThemes';
import {
  MAX_CHAR_TRAINING_LEVEL,
  MAX_SKILL_UPGRADE_LEVEL,
  MAX_TOTAL_UPGRADES_PER_CHAR,
  MAX_UPGRADE_PER_STAT,
  applyUpgradesToCharacter,
  getCharacterSpecAPBreakdown,
  getCharacterSpecializationState,
  getCharacterTrainingLevel,
  getSkillUpgradeCost,
  getSkillUpgradeLevel,
  getStatUpgradeCost,
  getTotalUpgradesForChar,
  type SaveData,
} from '../game/progression';
import { createInitialRig, updatePreviewRig } from '../game/rig';
import {
  SPECIALIZATION_UNLOCK_POINT_LABELS,
  getRoleSpecializationTree,
  type SpecializationBranch,
  type SpecializationTier,
  type SpecializationUnlockPointType,
} from '../game/specialization';
import type {
  CharacterAttributes,
  CharacterData,
  Difficulty,
  PlayerRole,
} from '../game/types';
import {
  PREVIEW_WORLD_FLOOR_Y,
  PREVIEW_WORLD_ORIGIN_X,
  UPGRADE_PREVIEW_TABS,
  VfxPreviewDirector,
  drawPreviewVolleyball,
  getPreviewModeMeta,
  type UpgradePreviewMode,
} from '../game/vfx/vfxPreviewDirector';
import { CharacterPortrait } from './CharacterPortrait';
import {
  MangaButton,
  MangaCard,
  MangaPillGroup,
  MangaProgressBar,
  MangaScreenShell,
  MangaTabBar,
  MangaTag,
  MangaTopHeader,
  ResourceBar,
} from './ui';

type PreviewMode = UpgradePreviewMode;

interface CharacterSelectOverlayProps {
  selectedCharacterId: string;
  difficulty: Difficulty;
  save: SaveData;
  onSelectCharacter: (id: string) => void;
  onSelectDifficulty: (diff: Difficulty) => void;
  onUpgradeStat: (charId: string, statKey: keyof CharacterAttributes) => void;
  onUpgradeSkill: (charId: string) => void;
  onUnlockSpecNode?: (charId: string, nodeId: string) => { ok: boolean; reason?: string };
  onAllocateSpecAP?: (charId: string, nodeId: string) => { ok: boolean; reason?: string };
  onDeallocateSpecAP?: (charId: string, nodeId: string) => { ok: boolean; reason?: string };
  onResetSpecAP?: (charId: string) => void;
  onSwitchSpecPreset?: (charId: string, presetIndex: 0 | 1 | 2) => void;
  onOpenRecruit?: () => void;
  selectedCourtTheme?: CourtThemeId | null;
  onSelectCourtTheme?: (themeId: CourtThemeId | null) => void;
  onStartMatch: () => void;
  onBack: () => void;
}

const PREVIEW_TABS = UPGRADE_PREVIEW_TABS;

const TRIGGER_LABELS: Record<CharacterData['skill']['trigger'], string> = {
  spike: 'Khi đập bóng',
  set: 'Khi chuyền hai',
  block: 'Khi chắn lưới',
};

const STAT_TONE_MAP: Record<keyof CharacterAttributes, 'primary' | 'cyan' | 'accent' | 'dark'> = {
  attack: 'primary',
  defense: 'cyan',
  jump: 'primary',
  speed: 'cyan',
  technique: 'cyan',
  block: 'primary',
  stamina: 'accent',
  serve: 'dark',
  setting: 'primary',
};

const SPEC_BRANCH_META: Array<{
  id: 'ALL' | SpecializationBranch;
  label: string;
}> = [
  { id: 'ALL', label: 'Tất cả nhánh' },
  { id: 'offense', label: 'Tấn công' },
  { id: 'defense', label: 'Phòng thủ' },
  { id: 'identity', label: 'Bản sắc' },
  { id: 'weakness', label: 'Điểm yếu (+AP)' },
];

const SPEC_TIER_LABELS: Record<SpecializationTier, string> = {
  growth: 'Tầng 1 · Nền tảng',
  enhancement: 'Tầng 2 · Cường hóa',
  tactics: 'Tầng 3 · Chiến thuật',
  core: 'Tầng 4 · Hạt nhân',
  unique: 'Tầng 5 · Độc bản',
};

const ROLE_UNLOCK_KEYS: Record<PlayerRole, readonly SpecializationUnlockPointType[]> = {
  WS: ['ws_offense', 'ws_defense', 'ws_identity'],
  MB: ['mb_offense', 'mb_defense', 'mb_identity'],
  S: ['s_offense', 's_defense', 's_identity'],
};

function CharacterPreviewCanvas({
  data,
  mode,
  backdrop,
  grayscale,
}: {
  data: CharacterData;
  mode: PreviewMode;
  backdrop: 'dark_preview' | 'court';
  grayscale: boolean;
}) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rigRef = useRef(createInitialRig(0.3));
  const directorRef = useRef<VfxPreviewDirector | null>(null);
  const modeRef = useRef<PreviewMode>(mode);
  const dataRef = useRef<CharacterData>(data);
  const backdropRef = useRef<'dark_preview' | 'court'>(backdrop);

  useEffect(() => {
    modeRef.current = mode;
    rigRef.current.poseTime = 0;
    directorRef.current?.setModeAndCharacter(mode, dataRef.current.id);
  }, [mode]);

  useEffect(() => {
    dataRef.current = data;
    rigRef.current = createInitialRig(0.2);
    directorRef.current?.setModeAndCharacter(modeRef.current, data.id);
  }, [data]);

  useEffect(() => {
    backdropRef.current = backdrop;
    directorRef.current?.effects.setRenderBackdrop(backdrop);
  }, [backdrop]);

  useEffect(() => {
    const nextPreview = new AnimePreview();
    const director = new VfxPreviewDirector();
    director.effects.setRenderBackdrop(backdropRef.current);
    director.setModeAndCharacter(modeRef.current, dataRef.current.id);
    directorRef.current = director;

    let rafId = 0;
    let lastTs = performance.now();
    let walkCycle = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const wrap = wrapRef.current;
      const canvas = canvasRef.current;
      if (wrap && canvas) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const W = Math.max(180, wrap.clientWidth);
        const H = Math.max(150, wrap.clientHeight);
        const targetW = Math.round(W * dpr);
        const targetH = Math.round(H * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const ch = dataRef.current;
          const curMode = modeRef.current;
          const rig = rigRef.current;

          const preview = director.step(ch, dt);
          walkCycle += preview.walkCycleDelta;
          updatePreviewRig(
            rig,
            preview.pose,
            dt,
            walkCycle,
            preview.vx,
            preview.vy,
            preview.aura,
            preview.expr
          );

          const activeBackdrop = backdropRef.current;
          const isDarkStage = activeBackdrop === 'dark_preview';
          director.effects.setRenderBackdrop(activeBackdrop);
          director.effects.beginFrameVfxTelemetry();

          ctx.save();
          ctx.scale(dpr, dpr);
          ctx.clearRect(0, 0, W, H);

          // Stage backdrop controlled directly by the [Tối] / [Sân gỗ] toggle button
          const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
          if (isDarkStage) {
            skyGrad.addColorStop(0, '#0C1120');
            skyGrad.addColorStop(0.62, '#141B31');
            skyGrad.addColorStop(1, '#1D2238');
          } else {
            skyGrad.addColorStop(0, '#EBF7FD');
            skyGrad.addColorStop(0.65, '#FFF7E9');
            skyGrad.addColorStop(1, '#F3DFC1');
          }
          ctx.fillStyle = skyGrad;
          ctx.fillRect(0, 0, W, H);

          // Diagonal light shaft
          ctx.fillStyle = isDarkStage
            ? 'rgba(148, 178, 255, 0.06)'
            : 'rgba(255, 255, 255, 0.55)';
          ctx.beginPath();
          ctx.moveTo(W * 0.58, 0);
          ctx.lineTo(W * 0.96, 0);
          ctx.lineTo(W * 0.48, H);
          ctx.lineTo(W * 0.14, H);
          ctx.closePath();
          ctx.fill();

          const floorY = H * 0.78;
          const charScale = Math.min((W / 245) * 0.96, (H / 240) * 1.12);

          // Court floor strip
          ctx.fillStyle = isDarkStage ? '#241F2E' : '#E1B77E';
          ctx.fillRect(0, floorY - 10, W, H - (floorY - 10));
          ctx.strokeStyle = isDarkStage ? 'rgba(255, 255, 255, 0.18)' : '#14101A';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, floorY - 10);
          ctx.lineTo(W, floorY - 10);
          ctx.stroke();

          ctx.strokeStyle = isDarkStage
            ? 'rgba(255, 247, 233, 0.24)'
            : 'rgba(255, 247, 233, 0.92)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(16, floorY + 2);
          ctx.lineTo(W - 16, floorY + 2);
          ctx.stroke();

          // World-space camera centered on (PREVIEW_WORLD_ORIGIN_X, PREVIEW_WORLD_FLOOR_Y)
          // so ground decals, 3-layer auras, exclusive skill overlays, smear arcs & trails align 1:1
          ctx.save();
          ctx.translate(W * 0.5, floorY);
          ctx.scale(charScale, charScale);
          ctx.translate(-PREVIEW_WORLD_ORIGIN_X, -PREVIEW_WORLD_FLOOR_Y);

          // 1. Ground & floor decals

          // 2. Contact floor shadow
          const shrink = Math.max(0.45, 1 - preview.elevationPx / 150);
          ctx.fillStyle = isDarkStage
            ? `rgba(6, 4, 12, ${0.42 * shrink})`
            : `rgba(20, 16, 26, ${0.22 * shrink})`;
          ctx.beginPath();
          ctx.ellipse(
            preview.worldX,
            PREVIEW_WORLD_FLOOR_Y + 2,
            26 * shrink,
            6.5 * shrink,
            0,
            0,
            Math.PI * 2
          );
          ctx.fill();


          // 4. Character with full 3-layer Aura (Layer 1 Ground Ring + Layer 2 Back Flow + Layer 3 Front Rim)
          drawCharacter(ctx, rig, rig.blendPose, ch, {
            detailLevel: 'portrait',
            x: preview.worldX,
            y: preview.worldY,
            facing: 1,
            vx: preview.vx,
            vy: preview.vy,
            grounded: preview.grounded,
            elevationPx: preview.elevationPx,
            gaugeProgress: preview.gaugeProgress,
            stance: preview.stance,
            stackCount: preview.stackCount,
            overdriveActive: preview.overdriveActive,
            vfxQuality: 'high',
            vfxBackdrop: activeBackdrop,
            windupBoost: preview.windupBoost,
          });

          // 5. Exclusive / Rank-tiered ball trail & simulated volleyball
          nextPreview.draw(ctx, ch.id, preview, dt,true,'high',ch.skill.trigger);
          if (preview.ball.visible) {
            drawPreviewVolleyball(
              ctx,
              preview.ball.x,
              preview.ball.y,
              preview.ball.radius,
              preview.ball.rotation
            );
          }


          ctx.restore();
          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      director.dispose();
      directorRef.current = null;
    };
  }, []);

  return (
    <div ref={wrapRef} className="h-full w-full overflow-hidden">
      <canvas
        ref={canvasRef}
        data-testid="character-preview-canvas"
        data-preview-mode={mode}
        className={`block h-full w-full ${grayscale ? 'grayscale' : ''}`}
      />
    </div>
  );
}

export function CharacterSelectOverlay({
  selectedCharacterId,
  save,
  onSelectCharacter,
  onUpgradeStat,
  onUpgradeSkill,
  onUnlockSpecNode,
  onAllocateSpecAP,
  onDeallocateSpecAP,
  onResetSpecAP,
  onSwitchSpecPreset,
  onOpenRecruit,
  onStartMatch,
  onBack,
}: CharacterSelectOverlayProps) {
  const [rosterTab, setRosterTab] = useState<'left' | 'right'>('left');
  const [inspectedId, setInspectedId] = useState<string>(selectedCharacterId);
  const [previewMode, setPreviewMode] = useState<PreviewMode>('idle');
  const [previewBackdrop, setPreviewBackdrop] = useState<'dark_preview' | 'court'>('court');
  const [previewGrayscale, setPreviewGrayscale] = useState<boolean>(false);

  const [upgradeTab, setUpgradeTab] = useState<'stats' | 'specialization'>('stats');
  const [specBranchFilter, setSpecBranchFilter] = useState<'ALL' | SpecializationBranch>('ALL');
  const [specFeedback, setSpecFeedback] = useState<string | null>(null);

  useEffect(() => {
    setSpecFeedback(null);
  }, [inspectedId]);

  const roster = rosterTab === 'left' ? ALL_PLAYABLE_CHARACTERS : RIGHT_TEAM_CHARACTERS;
  const isPlayable = rosterTab === 'left';
  const inspectedBase = getCharacterById(inspectedId);
  const inspected =
    isPlayable ? applyUpgradesToCharacter(inspectedBase, save) : inspectedBase;
  const roleInfo = CONFIG.roles[inspected.role];
  const totalStats = sumCharacterAttributes(inspected.attributes);
  const isUnlocked = !isPlayable || save.unlockedCharacterIds.includes(inspected.id);
  const totalUpgradesUsed = getTotalUpgradesForChar(save, inspected.id);
  const skillLevel = isPlayable ? getSkillUpgradeLevel(save, inspected.id) : 1;
  const trainingLevel = isPlayable ? getCharacterTrainingLevel(save, inspected.id) : 1;
  const skillUpgradeCost = isPlayable ? getSkillUpgradeCost(skillLevel) : null;

  const specState = useMemo(
    () => getCharacterSpecializationState(save, inspectedBase.id),
    [save, inspectedBase.id]
  );
  const specAPBreakdown = useMemo(
    () => getCharacterSpecAPBreakdown(save, inspectedBase.id),
    [save, inspectedBase.id]
  );
  const roleTree = useMemo(
    () => getRoleSpecializationTree(inspectedBase.role),
    [inspectedBase.role]
  );
  const filteredSpecNodes = useMemo(
    () =>
      roleTree.filter((n) =>
        specBranchFilter === 'ALL' ? true : n.branch === specBranchFilter
      ),
    [roleTree, specBranchFilter]
  );
  const unlockedNodesSet = useMemo(
    () => new Set(specState.unlockedNodes),
    [specState.unlockedNodes]
  );
  const activeSpecPreset =
    specState.presets[specState.activePresetIndex] ?? specState.presets[0];

  const handleCardClick = (char: CharacterData) => {
    setInspectedId(char.id);
    if (rosterTab === 'left' && save.unlockedCharacterIds.includes(char.id)) {
      onSelectCharacter(char.id);
    }
  };

  const handleSwitchRosterTab = (tab: 'left' | 'right') => {
    setRosterTab(tab);
    const list = tab === 'left' ? ALL_PLAYABLE_CHARACTERS : RIGHT_TEAM_CHARACTERS;
    if (tab === 'left') {
      setInspectedId(selectedCharacterId);
    } else {
      setInspectedId(list[0].id);
    }
  };

  return (
    <MangaScreenShell
      ariaLabel="Màn hình nhân vật và nâng cấp"
      header={
        <MangaTopHeader
          title="Nâng cấp"
          onBack={onBack}
          center={
            <div className="hidden short:flex">
              <MangaTabBar
                ariaLabel="Chọn đội để xem"
                size="sm"
                activeId={rosterTab}
                onChange={(id) => handleSwitchRosterTab(id as 'left' | 'right')}
                items={[
                  {
                    id: 'left',
                    label: `CLB (${save.unlockedCharacterIds.length}/${ALL_PLAYABLE_CHARACTERS.length})`,
                  },
                  { id: 'right', label: 'Đối thủ' },
                ]}
              />
            </div>
          }
          right={
            <div className="flex items-center gap-1.5 short:gap-1">
              <ResourceBar
                gems={save.gems}
                recruitTickets={save.recruitTickets}
                specialTickets={save.specialTickets ?? 0}
                coins={save.coins}
              />
              <MangaButton
                variant="primary"
                font="anton"
                size="sm"
                shadow="xs"
                className="short:h-7 short:min-h-[28px] short:px-2 short:text-[11px]"
                data-start="true"
                onClick={onStartMatch}
              >
                VÀO TRẬN →
              </MangaButton>
            </div>
          }
        />
      }
      subBar={
        <div className="flex flex-wrap items-center justify-between gap-2 short:hidden">
          <MangaTabBar
            ariaLabel="Chọn đội để xem"
            activeId={rosterTab}
            onChange={(id) => handleSwitchRosterTab(id as 'left' | 'right')}
            items={[
              {
                id: 'left',
                label: `CLB (${save.unlockedCharacterIds.length}/${ALL_PLAYABLE_CHARACTERS.length})`,
              },
              { id: 'right', label: 'Đối thủ' },
            ]}
          />
        </div>
      }
    >
      {/* 3-Column Layout: Roster (28%) | Framed Live Stage (30-33%) | Skill + Stats / Spec */}
      <div
        className="grid min-h-0 flex-1 grid-cols-1 gap-2.5 overflow-hidden px-2.5 pt-2 pb-2 short:gap-1.5 short:pt-1.5 short:pb-1.5 land:grid-cols-[minmax(175px,28%)_minmax(175px,30%)_minmax(0,1fr)] sm:px-4 lg:grid-cols-[minmax(250px,28%)_minmax(260px,33%)_minmax(0,1fr)]"
        style={{
          paddingLeft: 'max(0.625rem, env(safe-area-inset-left, 0px))',
          paddingRight: 'max(0.625rem, env(safe-area-inset-right, 0px))',
        }}
      >
        {/* Column 1: Roster (1-col on phone landscape, 2-col on PC lg+) */}
        <MangaCard
          variant="white"
          shadow="md"
          className="flex h-full min-h-0 flex-col overflow-hidden"
        >
          <div className="sg-scroll ui-scroll-pad h-full min-h-0 flex-1 overflow-y-auto p-2.5 short:p-1.5">
            <div className="grid grid-cols-1 gap-2 short:gap-1 lg:grid-cols-2">
              {roster.map((char) => {
                const isInspected = char.id === inspected.id;
                const isControlled = rosterTab === 'left' && char.id === selectedCharacterId;
                const unlocked =
                  rosterTab === 'right' || save.unlockedCharacterIds.includes(char.id);

                return (
                  <button
                    key={char.id}
                    type="button"
                    data-character-id={char.id}
                    aria-pressed={isInspected}
                    onClick={() => handleCardClick(char)}
                    className={`sg-tap flex cursor-pointer items-center gap-2 border-[1.5px] p-2 text-left transition-all ${
                      isInspected
                        ? 'border-[var(--ui-accent)] bg-[var(--ui-surface)] ring-2 ring-[var(--ui-ink)] ui-shadow-xs'
                        : 'border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] hover:bg-[var(--ui-surface)]'
                    } ${!unlocked ? 'opacity-80' : ''}`}
                  >
                    <CharacterPortrait
                      data={char}
                      className={`h-10 w-10 shrink-0 ${!unlocked ? 'grayscale-[60%]' : ''}`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px] leading-tight font-black text-[var(--ui-ink)]">
                        {char.name}
                      </div>
                      <div className="font-mono-num text-[10px] leading-tight font-extrabold text-[var(--ui-primary)]">
                        {char.role} #{char.jerseyNumber}
                      </div>
                      <div
                        className={`mt-0.5 truncate text-[10px] leading-tight font-bold ${
                          !unlocked
                            ? 'text-[var(--ui-danger)]'
                            : isControlled
                              ? 'text-[var(--ui-equipped)]'
                              : 'text-[var(--ui-ink-muted)]'
                        }`}
                      >
                        {!unlocked
                          ? 'Khóa · Chiêu mộ'
                          : isControlled
                            ? '★ Đang điều khiển'
                            : char.skill.name}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </MangaCard>

        {/* Column 2: Framed Live Character Canvas Stage */}
        <div className="relative flex h-full min-h-0 max-h-[calc(100dvh-52px)] flex-col border-[3px] border-[var(--ui-accent)] bg-[var(--ui-surface)] ring-2 ring-[var(--ui-ink)] ui-shadow-md short:border-2">
          <div className="relative min-h-0 flex-1 overflow-hidden">
            <CharacterPreviewCanvas
              data={inspected}
              mode={previewMode}
              backdrop={previewBackdrop}
              grayscale={previewGrayscale}
            />

            {/* Top-left White Ink Nameplate */}
            <div className="pointer-events-none absolute top-2.5 left-2.5 border-2 border-[var(--ui-ink)] bg-[var(--ui-surface)] px-2.5 py-1 ui-shadow-xs short:top-1.5 short:left-1.5 short:px-1.5 short:py-0.5">
              <div className="font-anton text-[18px] leading-none tracking-wide text-[var(--ui-ink)] uppercase short:text-[14px]">
                {inspected.name}
              </div>
              <div className="font-mono-num mt-0.5 text-[11px] font-extrabold text-[var(--ui-primary)] short:text-[9px]">
                {inspected.heightCm} cm · {inspected.role} #{inspected.jerseyNumber}
              </div>
            </div>

            {/* Top-right Rarity Tag + [Màu]/[Thang xám] + [Tối]/[Sân gỗ] Toggles */}
            <div className="absolute top-2.5 right-2.5 flex flex-wrap items-center justify-end gap-1 short:top-1.5 short:right-1.5">
              <button
                type="button"
                data-preview-grayscale={previewGrayscale ? 'true' : 'false'}
                aria-pressed={previewGrayscale}
                onClick={() => setPreviewGrayscale((g) => !g)}
                className={`cursor-pointer border-2 border-[var(--ui-ink)] px-1.5 py-0.5 text-[10px] font-black whitespace-nowrap ui-shadow-xs transition-colors ${
                  previewGrayscale
                    ? 'bg-neutral-800 text-white'
                    : 'bg-[var(--ui-surface)] text-[var(--ui-ink)] hover:bg-[var(--ui-surface-soft)]'
                }`}
              >
                {previewGrayscale ? 'Thang xám' : 'Màu'}
              </button>
              <div
                className="flex border-2 border-[var(--ui-ink)] bg-[var(--ui-surface)] p-0.5 ui-shadow-xs"
                role="group"
                aria-label="Chọn nền xem trước VFX"
              >
                <button
                  type="button"
                  data-preview-backdrop="dark_preview"
                  aria-pressed={previewBackdrop === 'dark_preview'}
                  onClick={() => setPreviewBackdrop('dark_preview')}
                  className={`cursor-pointer px-1.5 py-0.5 text-[10px] font-black whitespace-nowrap transition-colors ${
                    previewBackdrop === 'dark_preview'
                      ? 'bg-[#141B31] text-white'
                      : 'text-[var(--ui-ink-muted)] hover:text-[var(--ui-ink)]'
                  }`}
                >
                  Tối
                </button>
                <button
                  type="button"
                  data-preview-backdrop="court"
                  aria-pressed={previewBackdrop === 'court'}
                  onClick={() => setPreviewBackdrop('court')}
                  className={`cursor-pointer px-1.5 py-0.5 text-[10px] font-black whitespace-nowrap transition-colors ${
                    previewBackdrop === 'court'
                      ? 'bg-[#E1B77E] text-[var(--ui-ink)]'
                      : 'text-[var(--ui-ink-muted)] hover:text-[var(--ui-ink)]'
                  }`}
                >
                  Sân gỗ
                </button>
              </div>
              <div className="pointer-events-none">
                <MangaTag variant="rarity" rarity={inspected.rarity ?? 'A'} size="sm">
                  {inspected.rarity ?? 'A'}
                </MangaTag>
              </div>
            </div>

            {/* Compact VFX Preview Caption Banner (only visible in VFX review modes) */}
            {(() => {
              const previewMeta = getPreviewModeMeta(inspected, previewMode);
              if (!previewMeta) return null;
              return (
                <div className="pointer-events-none absolute right-2.5 bottom-14 left-2.5 flex items-center gap-2 border-2 border-[var(--ui-ink)] bg-[#14101A]/90 px-2 py-1 text-white ui-shadow-xs short:hidden">
                  <span
                    className="h-2.5 w-2.5 shrink-0 border border-white/80"
                    style={{ backgroundColor: previewMeta.accentColor }}
                  />
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="font-anton truncate text-[11px] tracking-wide uppercase">
                      {previewMeta.title}
                    </div>
                    <div className="truncate text-[10px] font-semibold text-white/75">
                      {previewMeta.subtitle}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Bottom Floating White VFX Review Bar (Đứng + Aura / VFX Skill / Smear / Trail) */}
            <div
              className="absolute right-2.5 bottom-2.5 left-2.5 grid grid-cols-5 gap-1 border-2 border-[var(--ui-ink)] bg-[var(--ui-surface)] p-1 ui-shadow-xs short:right-1.5 short:bottom-1.5 short:left-1.5 short:gap-0.5 short:p-0.5"
              role="group"
              aria-label="Xem trước hiệu ứng nhân vật"
            >
              {PREVIEW_TABS.map((tab) => {
                const active = previewMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-preview-mode={tab.id}
                    aria-pressed={active}
                    onClick={() => setPreviewMode(tab.id)}
                    className={`sg-tap cursor-pointer border px-1 py-1 text-[11px] font-black whitespace-nowrap transition-colors short:min-h-[26px] short:px-0.5 short:py-0.5 short:text-[9px] ${
                      active
                        ? 'border-[var(--ui-ink)] bg-[var(--ui-accent)] text-[var(--ui-ink)]'
                        : 'border-transparent bg-transparent text-[var(--ui-ink-muted)] hover:bg-[var(--ui-surface-soft)] hover:text-[var(--ui-ink)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Column 3: Scrollable Upgrade Content + 2 Bottom Tabs (Stats vs Specialization) */}
        <div className="flex h-full min-h-0 flex-col gap-2 overflow-hidden short:gap-1">
          <div className="sg-scroll ui-scroll-pad flex h-full min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto short:gap-1.5">
            {upgradeTab === 'stats' ? (
              <>
                {/* Card 1: Skill & Gacha Redirect if Locked */}
                <MangaCard variant="white" shadow="sm" className="shrink-0 p-3 short:p-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-1.5">
                        <h2 className="font-anton text-[20px] leading-none tracking-wide text-[var(--ui-ink)]">
                          {inspected.skill.name}
                          {isPlayable && ` Lv.${skillLevel}/${MAX_SKILL_UPGRADE_LEVEL}`}
                        </h2>
                      </div>
                      <div className="font-mono-num mt-1 text-[11px] font-extrabold text-[var(--ui-primary)]">
                        {inspected.skill.isPassive
                          ? `Đặc tính · ${inspected.skill.categoryBadge ?? 'Nội tại'}`
                          : `${TRIGGER_LABELS[inspected.skill.trigger]} · Hồi ${inspected.skill.cooldownSec}s · ${inspected.skill.staminaCost} STA`}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {isPlayable && !isUnlocked && (
                        onOpenRecruit ? (
                          <MangaButton
                            variant="primary"
                            size="xs"
                            shadow="xs"
                            onClick={onOpenRecruit}
                          >
                            Đi Chiêu mộ
                          </MangaButton>
                        ) : (
                          <MangaTag variant="dark" size="xs">
                            Chỉ qua Chiêu mộ
                          </MangaTag>
                        )
                      )}

                      {isPlayable && isUnlocked &&
                        (skillUpgradeCost !== null ? (
                          <MangaButton
                            variant="primary"
                            size="xs"
                            shadow="xs"
                            data-upgrade-skill={inspected.id}
                            disabled={save.coins < skillUpgradeCost}
                            onClick={() => onUpgradeSkill(inspected.id)}
                          >
                            Nâng Lv.{skillLevel + 1} ({skillUpgradeCost} Xu)
                          </MangaButton>
                        ) : (
                          <MangaTag variant="yellow" mono size="sm">
                            MAX
                          </MangaTag>
                        ))}
                    </div>
                  </div>

                  {inspected.skill.passiveEntries && inspected.skill.passiveEntries.length > 0 ? (
                    <div className="mt-2 space-y-1">
                      <div className="text-[10px] font-black tracking-wider text-[var(--ui-primary)] uppercase">
                        {inspected.skill.passiveTitle ?? 'Energize'}
                      </div>
                      <ul className="sg-scroll max-h-28 space-y-1 overflow-y-auto pr-1 text-[11px] leading-snug text-[var(--ui-ink)]">
                        {inspected.skill.passiveEntries.map((entry, idx) => (
                          <li
                            key={entry.title}
                            className="border border-[var(--ui-ink)]/20 bg-[var(--ui-surface-soft)] px-2 py-1"
                          >
                            <span className="font-black text-[var(--ui-ink)]">
                              {idx + 1}. {entry.title}
                            </span>
                            {entry.tag && (
                              <span className="ml-1 border border-[var(--ui-ink)] bg-[var(--ui-accent)] px-1 py-0.5 text-[9px] font-black text-[var(--ui-ink)]">
                                {entry.tag}
                              </span>
                            )}
                            <span className="text-[var(--ui-ink-muted)]">: {entry.description}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <p className="mt-1.5 text-[12px] leading-snug font-medium text-[var(--ui-ink-muted)]">
                      {inspected.skill.description}
                    </p>
                  )}

                  <p className="mt-1.5 border-t border-[var(--ui-ink)]/12 pt-1.5 text-[11px] font-semibold text-[var(--ui-ink-muted)] ui-compact-hide">
                    <strong className="text-[var(--ui-ink)]">{inspected.title}</strong> — {roleInfo.summary}
                  </p>
                </MangaCard>

                {/* Card 2: 8 Attributes Upgrade List */}
                <MangaCard variant="white" shadow="sm" className="flex flex-1 flex-col p-3 short:p-2">
                  <div className="mb-2 flex flex-wrap items-baseline justify-between gap-1 border-b border-[var(--ui-ink)]/15 pb-1.5 short:mb-1.5 short:pb-1">
                    <div>
                      <h3 className="font-anton text-[16px] leading-none tracking-wide text-[var(--ui-ink)] short:text-[14px]">
                        Chỉ số (8 thuộc tính)
                      </h3>
                      <div className="font-mono-num mt-0.5 text-[11px] font-extrabold text-[var(--ui-primary)] short:text-[10px]">
                        {isPlayable && isUnlocked && `Nâng ${totalUpgradesUsed}/${MAX_TOTAL_UPGRADES_PER_CHAR} · `}
                        Tổng {totalStats}
                        {isPlayable && isUnlocked && trainingLevel > 1 && (
                          <span className="ml-1 text-[var(--ui-equipped)]">
                            · Tập Lv.{trainingLevel}/{MAX_CHAR_TRAINING_LEVEL}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 short:gap-1.5 xl:grid-cols-2">
                    {ATTRIBUTE_META.map((meta) => {
                      const val = inspected.attributes[meta.key];
                      const baseVal = inspectedBase.attributes[meta.key];
                      const upgLvl = save.statUpgrades[inspected.id]?.[meta.key] ?? 0;
                      const cost = getStatUpgradeCost(upgLvl);
                      const isMaxed =
                        upgLvl >= MAX_UPGRADE_PER_STAT ||
                        baseVal + upgLvl >= CONFIG.characterBalance.maxStat ||
                        val >= CONFIG.characterBalance.maxStat;
                      const canUpgrade =
                        isPlayable &&
                        isUnlocked &&
                        !isMaxed &&
                        totalUpgradesUsed < MAX_TOTAL_UPGRADES_PER_CHAR &&
                        save.coins >= cost;

                      return (
                        <div key={meta.key} className="flex items-center gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="mb-0.5 flex items-baseline justify-between gap-1 text-[11px]">
                              <span className="truncate font-extrabold text-[var(--ui-ink)]">
                                {meta.label}
                              </span>
                              <span className="font-mono-num shrink-0 font-black text-[var(--ui-primary)]">
                                {val}
                                {upgLvl > 0 && (
                                  <span className="ml-0.5 text-[10px] text-[var(--ui-equipped)]">
                                    +{upgLvl}
                                  </span>
                                )}
                              </span>
                            </div>
                            <MangaProgressBar
                              value={Math.min(100, val)}
                              max={100}
                              tone={STAT_TONE_MAP[meta.key]}
                              heightClass="h-2"
                            />
                          </div>

                          {isPlayable && isUnlocked && (
                            <button
                              type="button"
                              data-upgrade-stat={meta.key}
                              disabled={!canUpgrade}
                              onClick={() => onUpgradeStat(inspected.id, meta.key)}
                              title={isMaxed ? 'Đã tối đa (95)' : `Nâng +1 (${cost} Xu)`}
                              className={`font-mono-num sg-tap flex h-8 min-w-[44px] shrink-0 cursor-pointer items-center justify-center border-2 px-1.5 text-[11px] font-black transition-all ${
                                canUpgrade
                                  ? 'border-[var(--ui-ink)] bg-[var(--ui-accent)] text-[var(--ui-ink)] ui-shadow-xs ui-pressable hover:bg-[var(--ui-accent-hover)]'
                                  : 'cursor-not-allowed border-[var(--ui-ink)]/30 bg-[var(--ui-surface-soft)] text-[var(--ui-ink-muted)]/60'
                              }`}
                            >
                              {isMaxed ? 'MAX' : `+${cost}`}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </MangaCard>
              </>
            ) : (
              /* Tab 2: Specialization Tree (AP) moved from Collection */
              <MangaCard variant="white" shadow="sm" className="flex flex-1 flex-col gap-2.5 p-3">
                <div className="border-2 border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] p-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1" role="group" aria-label="Preset Chuyên hóa">
                      {([0, 1, 2] as const).map((pIdx) => {
                        const active = specState.activePresetIndex === pIdx;
                        return (
                          <button
                            key={pIdx}
                            type="button"
                            disabled={!isPlayable || !isUnlocked}
                            onClick={() => {
                              onSwitchSpecPreset?.(inspectedBase.id, pIdx);
                              setSpecFeedback(`Đã chuyển sang Preset ${pIdx + 1} của ${inspectedBase.name}`);
                            }}
                            className={`sg-tap cursor-pointer border px-2.5 py-1 text-[11px] font-black transition-colors ${
                              active
                                ? 'border-[var(--ui-ink)] bg-[var(--ui-accent)] text-[var(--ui-ink)]'
                                : 'border-[var(--ui-ink)]/35 bg-[var(--ui-surface)] text-[var(--ui-ink-muted)] hover:text-[var(--ui-ink)]'
                            } disabled:cursor-not-allowed disabled:opacity-50`}
                          >
                            Preset {pIdx + 1}
                          </button>
                        );
                      })}
                    </div>

                    <MangaButton
                      variant="white"
                      size="xs"
                      shadow="none"
                      disabled={!isPlayable || !isUnlocked || specAPBreakdown.spentAP === 0}
                      onClick={() => {
                        onResetSpecAP?.(inspectedBase.id);
                        setSpecFeedback(
                          `Đã hoàn trả toàn bộ AP trong Preset ${specState.activePresetIndex + 1}!`
                        );
                      }}
                    >
                      Reset AP (Miễn phí)
                    </MangaButton>
                  </div>

                  <div className="font-mono-num mt-2 flex flex-wrap items-center justify-between gap-1 border border-[var(--ui-ink)]/25 bg-[var(--ui-surface)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--ui-ink)]">
                    <span>
                      AP Khả dụng:{' '}
                      <strong className="text-[var(--ui-equipped)]">
                        {specAPBreakdown.availableAP}
                      </strong>{' '}
                      / {specAPBreakdown.totalBudgetAP}
                    </span>
                    <span className="text-[10px] text-[var(--ui-ink-muted)]">
                      41 gốc +{specAPBreakdown.statTierBonusAP} chỉ số +
                      {specAPBreakdown.breakthroughBonusAP} ★
                      {specAPBreakdown.weaknessBonusAP > 0
                        ? ` +${specAPBreakdown.weaknessBonusAP} điểm yếu`
                        : ''}
                    </span>
                  </div>

                  <div className="font-mono-num mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] text-[var(--ui-ink-muted)]">
                    <span className="font-extrabold text-[var(--ui-ink)]">
                      Điểm mở khóa ({inspectedBase.role}):
                    </span>
                    {ROLE_UNLOCK_KEYS[inspectedBase.role].map((uKey) => (
                      <MangaTag key={uKey} variant="soft" mono size="xs">
                        {SPECIALIZATION_UNLOCK_POINT_LABELS[uKey]}:{' '}
                        {save.specializationUnlockPoints?.[uKey] ?? 0}
                      </MangaTag>
                    ))}
                  </div>
                </div>

                {(!isPlayable || !isUnlocked) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-2 border-dashed border-[var(--ui-ink)]/35 bg-[var(--ui-surface-soft)] px-2.5 py-2 text-[11px] font-bold text-[var(--ui-ink-muted)]">
                    <span>
                      {!isPlayable
                        ? 'Cầu thủ thuộc đội đối thủ — chỉ xem trước cây chuyên hóa.'
                        : 'Cần chiêu mộ nhân vật này để mở khóa và phân bổ điểm AP Chuyên hóa.'}
                    </span>
                    {isPlayable && !isUnlocked && onOpenRecruit && (
                      <MangaButton variant="primary" size="xs" shadow="xs" onClick={onOpenRecruit}>
                        Đi Chiêu mộ
                      </MangaButton>
                    )}
                  </div>
                )}

                {/* Branch Filter */}
                <MangaPillGroup
                  ariaLabel="Lọc nhánh chuyên hóa"
                  shape="square"
                  activeStyle="dark"
                  size="xs"
                  value={specBranchFilter}
                  onChange={(v) => setSpecBranchFilter(v as 'ALL' | SpecializationBranch)}
                  options={SPEC_BRANCH_META.map((b) => ({ id: b.id, label: b.label }))}
                />

                {specFeedback && (
                  <div className="border-2 border-[var(--ui-ink)] bg-[var(--ui-claimable-bg)] px-2.5 py-1 text-[11px] font-extrabold text-[var(--ui-ink)]">
                    {specFeedback}
                  </div>
                )}

                {/* Specialization Node List */}
                <div className="space-y-2">
                  {filteredSpecNodes.map((node) => {
                    const override = node.uniqueCharacterOverrides?.[inspectedBase.id];
                    const nodeTitle = override?.name ?? node.name;
                    const nodeSummary = override?.summary ?? node.summary;
                    const isWeakness = node.branch === 'weakness';
                    const isNodeUnlocked =
                      isWeakness ||
                      node.unlockCost.amount <= 0 ||
                      unlockedNodesSet.has(node.id);
                    const currentLv = activeSpecPreset?.allocations[node.id] ?? 0;
                    const prereqUnlocked = node.prerequisiteNodeIds.every((pid) =>
                      unlockedNodesSet.has(pid)
                    );
                    const prereqAllocated = node.prerequisiteNodeIds.every(
                      (pid) => (activeSpecPreset?.allocations[pid] ?? 0) >= 1
                    );
                    const unlockHave = node.unlockCost.pointType
                      ? save.specializationUnlockPoints?.[node.unlockCost.pointType] ?? 0
                      : 0;
                    const apDisplay = isWeakness
                      ? `+${node.bonusApPerLevel ?? 0} AP`
                      : `${node.apCostPerLevel} AP/cấp · Lv.${currentLv}/${node.maxLevel}`;
                    const canEditSpec = isPlayable && isUnlocked;

                    return (
                      <div
                        key={node.id}
                        className={`flex items-center justify-between gap-2 border-[1.5px] p-2.5 transition-colors ${
                          currentLv > 0
                            ? isWeakness
                              ? 'border-[var(--ui-accent)] bg-[var(--ui-claimable-bg)]'
                              : 'border-[var(--ui-equipped)] bg-[#EBF9F2]'
                            : isNodeUnlocked
                              ? 'border-[var(--ui-ink)] bg-[var(--ui-surface)]'
                              : 'border-[var(--ui-ink)]/35 bg-[var(--ui-surface-soft)] opacity-85'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[12px] font-black text-[var(--ui-ink)]">
                              {nodeTitle}
                            </span>
                            <MangaTag
                              variant={
                                isWeakness
                                  ? 'yellow'
                                  : node.tier === 'unique'
                                    ? 'primary'
                                    : 'dark'
                              }
                              size="xs"
                            >
                              {isWeakness ? 'Điểm yếu (+AP)' : SPEC_TIER_LABELS[node.tier]}
                            </MangaTag>
                            <span className="font-mono-num text-[10px] font-black text-[var(--ui-primary)]">
                              {apDisplay}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] font-medium text-[var(--ui-ink-muted)]">
                            {nodeSummary}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          {!isNodeUnlocked ? (
                            <MangaButton
                              variant="dark"
                              size="xs"
                              shadow="none"
                              disabled={
                                !canEditSpec ||
                                !prereqUnlocked ||
                                unlockHave < node.unlockCost.amount
                              }
                              onClick={() => {
                                const res = onUnlockSpecNode?.(inspectedBase.id, node.id);
                                if (res && !res.ok && res.reason) {
                                  setSpecFeedback(res.reason);
                                } else if (res?.ok) {
                                  setSpecFeedback(
                                    `Đã mở khóa Node "${nodeTitle}" (dùng chung cho cả 3 Preset)!`
                                  );
                                }
                              }}
                            >
                              Mở ({node.unlockCost.amount} Đ)
                            </MangaButton>
                          ) : (
                            <>
                              <button
                                type="button"
                                aria-label={`Giảm cấp ${nodeTitle}`}
                                disabled={!canEditSpec || currentLv <= 0}
                                onClick={() => {
                                  const res = onDeallocateSpecAP?.(inspectedBase.id, node.id);
                                  if (res && !res.ok && res.reason) {
                                    setSpecFeedback(res.reason);
                                  }
                                }}
                                className="font-mono-num flex h-8 w-8 cursor-pointer items-center justify-center border-2 border-[var(--ui-ink)] bg-[var(--ui-surface)] text-[14px] font-black text-[var(--ui-ink)] hover:bg-[var(--ui-surface-soft)] disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                −
                              </button>
                              <span className="font-mono-num w-8 text-center text-[11px] font-black text-[var(--ui-ink)]">
                                {currentLv}/{node.maxLevel}
                              </span>
                              <button
                                type="button"
                                aria-label={`Tăng cấp ${nodeTitle}`}
                                disabled={
                                  !canEditSpec ||
                                  currentLv >= node.maxLevel ||
                                  !prereqAllocated ||
                                  (!isWeakness &&
                                    specAPBreakdown.availableAP < node.apCostPerLevel)
                                }
                                onClick={() => {
                                  const res = onAllocateSpecAP?.(inspectedBase.id, node.id);
                                  if (res && !res.ok && res.reason) {
                                    setSpecFeedback(res.reason);
                                  }
                                }}
                                className="font-mono-num flex h-8 w-8 cursor-pointer items-center justify-center border-2 border-[var(--ui-ink)] bg-[var(--ui-accent)] text-[14px] font-black text-[var(--ui-ink)] hover:bg-[var(--ui-accent-hover)] disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                +
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </MangaCard>
            )}
          </div>

          {/* 2 Bottom Tabs: Nâng cấp chỉ số | Nâng cấp chuyên hóa */}
          <div
            role="tablist"
            aria-label="Chuyển mục nâng cấp"
            className="grid shrink-0 grid-cols-2 gap-1.5 border-2 border-[var(--ui-ink)] bg-[var(--ui-surface)] p-1 ui-shadow-sm short:gap-1 short:p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={upgradeTab === 'stats'}
              data-testid="upgrade-tab-stats"
              onClick={() => setUpgradeTab('stats')}
              className={`sg-tap flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 border-2 px-2.5 py-1.5 text-[12px] font-black transition-all short:min-h-[30px] short:px-1.5 short:py-0.5 short:text-[10.5px] ${
                upgradeTab === 'stats'
                  ? 'border-[var(--ui-ink)] bg-[var(--ui-accent)] text-[var(--ui-ink)] ui-shadow-xs'
                  : 'border-transparent bg-[var(--ui-surface-soft)] text-[var(--ui-ink-muted)] hover:border-[var(--ui-ink)]/40 hover:text-[var(--ui-ink)]'
              }`}
            >
              <span>Nâng cấp chỉ số</span>
              <span className="font-mono-num border border-[var(--ui-ink)]/40 bg-white/80 px-1 py-0.5 text-[10px] font-black text-[var(--ui-ink)] short:text-[9px]">
                {totalUpgradesUsed}/{MAX_TOTAL_UPGRADES_PER_CHAR}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={upgradeTab === 'specialization'}
              data-testid="upgrade-tab-specialization"
              data-spec-tab="true"
              onClick={() => setUpgradeTab('specialization')}
              className={`sg-tap flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 border-2 px-2.5 py-1.5 text-[12px] font-black transition-all short:min-h-[30px] short:px-1.5 short:py-0.5 short:text-[10.5px] ${
                upgradeTab === 'specialization'
                  ? 'border-[var(--ui-ink)] bg-[var(--ui-accent)] text-[var(--ui-ink)] ui-shadow-xs'
                  : 'border-transparent bg-[var(--ui-surface-soft)] text-[var(--ui-ink-muted)] hover:border-[var(--ui-ink)]/40 hover:text-[var(--ui-ink)]'
              }`}
            >
              <span>Nâng cấp chuyên hóa</span>
              <span className="font-mono-num border border-[var(--ui-ink)]/40 bg-white/80 px-1 py-0.5 text-[10px] font-black text-[var(--ui-primary)]">
                {specAPBreakdown.availableAP}/{specAPBreakdown.totalBudgetAP} AP
              </span>
            </button>
          </div>
        </div>
      </div>
    </MangaScreenShell>
  );
}
