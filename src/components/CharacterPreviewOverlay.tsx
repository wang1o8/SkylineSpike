import { useEffect, useMemo, useRef, useState } from 'react';
import { resolveCharacterAppearance } from '../data/characters';
import {
  ALL_CHARACTERS,
  ARCHETYPE_META,
  RARITY_META,
  createAppearanceTunedCharacter,
  parseCharacterAppearanceJson,
  type CharacterAppearancePatch,
} from '../game/characters';
import { EXPANDED_ATTRIBUTE_META, getExpandedAttributes } from '../game/characterSystem';
import { drawCharacter } from '../game/characterRenderer';
import {
  getActiveCharacterVisualStyle,
  setActiveCharacterVisualStyle,
  type RealisticDetailLevel,
} from '../game/realisticRenderer';
import type { CharacterVisualStyleId } from '../game/types';
import {
  exportPuppetHairOffsetsJson,
  getPuppetHairBackOffset,
  getPuppetHairFrontOffset,
  resetAllPuppetHairOffsets,
  resetPuppetHairOffset,
  setPuppetHairBackOffset,
  setPuppetHairFrontOffset,
} from '../game/theSpikePuppet/puppetRenderer';
import { resolvePuppetCharacterSpec } from '../game/theSpikePuppet/registry';
import { createInitialRig, triggerSquash, updatePreviewRig } from '../game/rig';
import type {
  AccessoryType,
  BangsStyle,
  CharacterAppearance,
  CharacterRarity,
  ExpressionName,
  EyebrowStyle,
  EyeShape,
  HairLength,
  HairStyle,
  LashStyle,
  OutfitBottomCut,
  OutfitKneePadCut,
  OutfitShoeCut,
  OutfitSleeveCut,
  OutfitSockCut,
  OutfitTopCut,
  PlayerRole,
  PoseName,
} from '../game/types';
import { AnimationLabTab } from './AnimationLabTab';
import { Arena25dTab } from './Arena25dTab';
import { ArtLabTab } from './ArtLabTab';
import { CharacterPortrait } from './CharacterPortrait';
import { VfxStudioTab } from './VfxStudioTab';
import { MangaButton, MangaSectionLabel, MangaTag } from './ui';

export type AppearanceOverridesMap = Record<string, CharacterAppearancePatch>;
type StudioTabId =
  | 'character'
  | 'anim_lab'
  | 'vfx_studio'
  | 'art_lab'
  | 'arena_25d';

const STUDIO_TABS: readonly { id: StudioTabId; label: string }[] = [
  { id: 'character', label: 'Character' },
  { id: 'anim_lab', label: '18 Animation' },
  { id: 'vfx_studio', label: 'VFX Lab' },
  { id: 'art_lab', label: 'Art Lab' },
  { id: 'arena_25d', label: 'Arena 2.5D' },
];

interface CharacterPreviewOverlayProps {
  initialCharacterId?: string;
  appearanceOverrides: AppearanceOverridesMap;
  onUpdateAppearance: (charId: string, patch: CharacterAppearancePatch) => void;
  onResetCharacterAppearance: (charId: string) => void;
  onClose: () => void;
}

const PREVIEW_POSES: readonly { id: PoseName; label: string }[] = [
  { id: 'idle', label: 'Đứng (Idle)' },
  { id: 'run', label: 'Chạy (Run)' },
  { id: 'jump', label: 'Nhảy (Jump)' },
  { id: 'receive', label: 'Đỡ bóng' },
  { id: 'dive', label: 'Cứu bóng (Dive)' },
  { id: 'set', label: 'Chuyền 2 (Set)' },
  { id: 'spike_windup', label: 'Lấy đà (Windup)' },
  { id: 'spike_swing', label: 'Đập (Swing)' },
  { id: 'spike_power', label: 'Đập cắm (Power)' },
  { id: 'spike_tip', label: 'Bỏ nhỏ (Tip)' },
  { id: 'block', label: 'Chắn (Block)' },
  { id: 'serve_toss', label: 'Tung giao bóng' },
  { id: 'serve_hit', label: 'Đánh giao bóng' },
  { id: 'skill_impact', label: 'Kỹ năng Spike' },
  { id: 'skill_tempo', label: 'Kỹ năng Set' },
  { id: 'skill_wall', label: 'Kỹ năng Block' },
  { id: 'win', label: 'Thắng (Win)' },
  { id: 'lose', label: 'Thua (Lose)' },
];

const PREVIEW_EXPRESSIONS: readonly { id: ExpressionName; label: string }[] = [
  { id: 'normal', label: 'Bình thường' },
  { id: 'effort', label: 'Gắng sức' },
  { id: 'happy', label: 'Vui (Điểm)' },
  { id: 'determined', label: 'Quyết tâm' },
  { id: 'shocked', label: 'Bất ngờ' },
];

const PALETTE_FIELDS: readonly {
  key: keyof CharacterAppearance['palette'];
  label: string;
}[] = [
  { key: 'skin', label: 'Da (skin)' },
  { key: 'hairBase', label: 'Tóc nền (hairBase)' },
  { key: 'hairShade', label: 'Tóc bóng (hairShade)' },
  { key: 'hairLight', label: 'Tóc sáng (hairLight)' },
  { key: 'eye', label: 'Mắt (eye)' },
  { key: 'accent', label: 'Điểm nhấn (accent)' },
];

const HAIR_STYLE_OPTIONS: readonly { value: HairStyle; label: string }[] = [
  { value: 'bob', label: 'Bob ngắn' },
  { value: 'ponytail', label: 'Buộc đuôi ngựa' },
  { value: 'long_straight', label: 'Thẳng dài' },
  { value: 'twintails', label: 'Buộc hai bên' },
  { value: 'side_braid', label: 'Tết lệch' },
  { value: 'high_bun', label: 'Búi cao' },
  { value: 'curly_waves', label: 'Xoăn sóng dài' },
  { value: 'double_bun', label: 'Búi đôi Odango' },
  { value: 'pixie_short', label: 'Pixie ngắn' },
  { value: 'wolf_cut', label: 'Wolf Cut tỉa tầng' },
];

const HAIR_LENGTH_OPTIONS: readonly { value: HairLength; label: string }[] = [
  { value: 'short', label: 'Ngắn' },
  { value: 'medium', label: 'Vừa' },
  { value: 'long', label: 'Dài' },
  { value: 'extra_long', label: 'Rất dài' },
];

const BANGS_OPTIONS: readonly { value: BangsStyle; label: string }[] = [
  { value: 'feathered', label: 'Mái tỉa nhẹ' },
  { value: 'split_part', label: 'Rẽ ngôi' },
  { value: 'blunt_hime', label: 'Mái bằng Hime' },
  { value: 'swept_side', label: 'Chéo lệch' },
  { value: 'spiky_sport', label: 'Tỉa nhọn' },
  { value: 'curtain', label: 'Mái rèm' },
];

const EYE_SHAPE_OPTIONS: readonly { value: EyeShape; label: string }[] = [
  { value: 'bright_round', label: 'Tròn sáng' },
  { value: 'gentle_droop', label: 'Hiền rũ nhẹ' },
  { value: 'sharp_cat', label: 'Mắt mèo sắc' },
  { value: 'cool_almond', label: 'Hạnh nhân lạnh' },
  { value: 'sparkle_wide', label: 'To lấp lánh' },
];

const LASH_OPTIONS: readonly { value: LashStyle; label: string }[] = [
  { value: 'soft', label: 'Mi mềm' },
  { value: 'winged', label: 'Mi đuôi cánh' },
  { value: 'bold', label: 'Mi đậm' },
  { value: 'long_sweep', label: 'Mi dài vuốt' },
];

const EYEBROW_OPTIONS: readonly { value: EyebrowStyle; label: string }[] = [
  { value: 'arched', label: 'Cong thanh' },
  { value: 'soft_straight', label: 'Ngang dịu' },
  { value: 'sharp_angled', label: 'Sắc xếch' },
  { value: 'thick_sport', label: 'Đậm thể thao' },
];

const TOP_OPTIONS: readonly { value: OutfitTopCut; label: string }[] = [
  { value: 'v_neck', label: 'Cổ tim (V-neck)' },
  { value: 'crew_stripe', label: 'Cổ tròn sọc' },
  { value: 'collared_polo', label: 'Áo Polo cổ bẻ' },
  { value: 'raglan_cut', label: 'Áo Raglan' },
  { value: 'zip_track', label: 'Áo khóa kéo' },
  { value: 'asym_slash', label: 'Sọc chéo bất đối' },
];

const SLEEVE_OPTIONS: readonly { value: OutfitSleeveCut; label: string }[] = [
  { value: 'short_cap', label: 'Tay ngắn' },
  { value: 'raglan_mid', label: 'Tay lỡ Raglan' },
  { value: 'sleeveless', label: 'Sát nách' },
  { value: 'long_cuff', label: 'Tay dài bo' },
];

const BOTTOM_OPTIONS: readonly { value: OutfitBottomCut; label: string }[] = [
  { value: 'spandex_short', label: 'Quần ngắn bó' },
  { value: 'pleated_skort', label: 'Váy xếp ly' },
  { value: 'track_short', label: 'Quần đùi sọc' },
  { value: 'compression_mid', label: 'Quần lửng bó' },
];

const SOCK_OPTIONS: readonly { value: OutfitSockCut; label: string }[] = [
  { value: 'ankle', label: 'Tất cổ thấp' },
  { value: 'crew', label: 'Tất cổ trung' },
  { value: 'knee_high', label: 'Tất cao đầu gối' },
  { value: 'striped_high', label: 'Tất cao có sọc' },
];

const SHOE_OPTIONS: readonly { value: OutfitShoeCut; label: string }[] = [
  { value: 'low_court', label: 'Giày thấp sân' },
  { value: 'high_ankle', label: 'Giày cổ cao' },
  { value: 'speed_runner', label: 'Giày tốc độ' },
];

const KNEEPAD_OPTIONS: readonly { value: OutfitKneePadCut; label: string }[] = [
  { value: 'compact', label: 'Băng gối gọn' },
  { value: 'padded_pro', label: 'Đệm gối Pro' },
  { value: 'sleeve_guard', label: 'Ống bảo vệ' },
  { value: 'none', label: 'Không đeo' },
];

const ACCESSORY_OPTIONS: readonly { value: 'none' | AccessoryType; label: string }[] = [
  { value: 'none', label: 'Không có' },
  { value: 'headband', label: 'Băng đô' },
  { value: 'glasses', label: 'Kính thể thao' },
  { value: 'hairpin', label: 'Kẹp tăm vàng' },
  { value: 'ribbon', label: 'Nơ ruy băng' },
  { value: 'star_clip', label: 'Kẹp sao' },
  { value: 'visor_band', label: 'Băng trán thể thao' },
  { value: 'wristband', label: 'Băng cổ tay' },
  { value: 'hair_bow', label: 'Nơ tóc lớn' },
  { value: 'choker_band', label: 'Vòng cổ thể thao' },
];

function isValidHex6(value: string): boolean {
  return /^#[0-9A-Fa-f]{6}$/.test(value.trim());
}

export function CharacterPreviewOverlay({
  initialCharacterId,
  appearanceOverrides,
  onUpdateAppearance,
  onResetCharacterAppearance,
  onClose,
}: CharacterPreviewOverlayProps) {
  const [activeTab, setActiveTab] = useState<StudioTabId>('character');
  const [selectedId, setSelectedId] = useState<string>(() => {
    const exists = ALL_CHARACTERS.some((c) => c.id === initialCharacterId);
    return exists && initialCharacterId ? initialCharacterId : ALL_CHARACTERS[0].id;
  });
  const [roleFilter, setRoleFilter] = useState<'ALL' | PlayerRole>('ALL');
  const [rarityFilter, setRarityFilter] = useState<'ALL' | CharacterRarity>('ALL');
  const [pose, setPose] = useState<PoseName>('idle');
  const [expression, setExpression] = useState<ExpressionName>('normal');
  const [zoom, setZoom] = useState<number>(1.7);
  const [facing, setFacing] = useState<1 | -1>(1);
  const [simulateMotion, setSimulateMotion] = useState<boolean>(false);
  const [showAura, setShowAura] = useState<boolean>(false);
  const [focusMode, setFocusMode] = useState<'full' | 'head'>('full');
  const [previewStyle, setPreviewStyle] = useState<CharacterVisualStyleId>(() =>
    getActiveCharacterVisualStyle()
  );
  const [detailLevel, setDetailLevel] = useState<RealisticDetailLevel>(() =>
    getActiveCharacterVisualStyle() === 'classic_anime' ? 'portrait' : 'game'
  );

  // Sync preview style to renderer while F4 Preview Studio is open, and restore saved style on close
  useEffect(() => {
    const prev = getActiveCharacterVisualStyle();
    setActiveCharacterVisualStyle(previewStyle);
    return () => {
      setActiveCharacterVisualStyle(prev);
    };
  }, [previewStyle]);
  const [copiedJson, setCopiedJson] = useState<boolean>(false);
  const [copiedPuppetOffsets, setCopiedPuppetOffsets] = useState<boolean>(false);
  const [, setPuppetHairRev] = useState<number>(0);
  const [showImportBox, setShowImportBox] = useState<boolean>(false);
  const [importDraft, setImportDraft] = useState<string>('');
  const [importStatus, setImportStatus] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const stageWrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const filteredCharacters = useMemo(() => {
    return ALL_CHARACTERS.filter((c) => {
      if (roleFilter !== 'ALL' && c.role !== roleFilter) return false;
      if (rarityFilter !== 'ALL' && (c.rarity ?? 'A') !== rarityFilter) return false;
      return true;
    });
  }, [roleFilter, rarityFilter]);

  const baseChar = useMemo(
    () => ALL_CHARACTERS.find((c) => c.id === selectedId) ?? ALL_CHARACTERS[0],
    [selectedId]
  );

  const activeOverride = appearanceOverrides[baseChar.id];
  const tunedChar = useMemo(
    () => (activeOverride ? createAppearanceTunedCharacter(baseChar, activeOverride) : baseChar),
    [baseChar, activeOverride]
  );
  const appearance = useMemo(() => resolveCharacterAppearance(tunedChar), [tunedChar]);
  const rarityInfo = RARITY_META[tunedChar.rarity ?? 'A'];
  const archetypeInfo = tunedChar.archetype ? ARCHETYPE_META[tunedChar.archetype] : null;
  const expandedAttrs = useMemo(() => getExpandedAttributes(tunedChar.attributes), [tunedChar.attributes]);

  const [hexDrafts, setHexDrafts] = useState<Record<string, string>>({});

  // Clear temporary text drafts whenever selected character or saved palette changes
  useEffect(() => {
    setHexDrafts({});
  }, [tunedChar.id, appearance.palette]);

  // Ref for 60fps preview loop to read live controls without restarting RAF
  const stateRef = useRef({
    activeTab,
    tunedChar,
    pose,
    expression,
    zoom,
    facing,
    simulateMotion,
    showAura,
    focusMode,
    detailLevel,
  });
  stateRef.current = {
    activeTab,
    tunedChar,
    pose,
    expression,
    zoom,
    facing,
    simulateMotion,
    showAura,
    focusMode,
    detailLevel,
  };

  const rigRef = useRef(createInitialRig(0));

  useEffect(() => {
    rigRef.current = createInitialRig(0);
    setImportStatus(null);
  }, [baseChar.id]);

  // Trigger brief squash/stretch feedback when switching into jump or spike poses
  useEffect(() => {
    if (pose === 'jump' || pose === 'spike_windup' || pose === 'block') {
      triggerSquash(rigRef.current, 0.88, 1.14);
    } else if (pose === 'dive' || pose === 'receive') {
      triggerSquash(rigRef.current, 1.12, 0.88);
    }
  }, [pose]);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let walkClock = 0;

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (stateRef.current.activeTab !== 'character') {
        rafId = requestAnimationFrame(renderFrame);
        return;
      }

      const wrap = stageWrapRef.current;
      const canvas = canvasRef.current;
      if (wrap && canvas) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const cssW = Math.max(240, wrap.clientWidth);
        const cssH = Math.max(180, wrap.clientHeight);
        const targetW = Math.round(cssW * dpr);
        const targetH = Math.round(cssH * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          const s = stateRef.current;
          const isMoving = s.simulateMotion || s.pose === 'run';
          walkClock += dt * (s.pose === 'run' ? 9.2 : s.simulateMotion ? 6.0 : 1.5);
          const simVx = isMoving ? Math.sin(walkClock * 0.75) * 320 : 0;
          const simVy = s.pose === 'jump' ? Math.sin(walkClock * 1.4) * 240 : 0;
          const auraTarget =
            s.showAura ||
            s.pose === 'skill_impact' ||
            s.pose === 'skill_tempo' ||
            s.pose === 'skill_wall'
              ? 0.95
              : 0;

          updatePreviewRig(
            rigRef.current,
            s.pose,
            dt,
            walkClock,
            simVx,
            simVy,
            auraTarget,
            s.expression
          );

          ctx.save();
          ctx.scale(dpr, dpr);
          ctx.clearRect(0, 0, cssW, cssH);

          // Studio cream-to-sky floor backdrop
          const bgGrad = ctx.createLinearGradient(0, 0, 0, cssH);
          bgGrad.addColorStop(0, '#EBF5FC');
          bgGrad.addColorStop(0.68, '#FFF7E9');
          bgGrad.addColorStop(1, '#F6E2C4');
          ctx.fillStyle = bgGrad;
          ctx.fillRect(0, 0, cssW, cssH);

          // Subtle studio calibration grid lines
          ctx.strokeStyle = 'rgba(38, 51, 75, 0.06)';
          ctx.lineWidth = 1;
          const gridStep = 32;
          for (let gx = (cssW * 0.5) % gridStep; gx < cssW; gx += gridStep) {
            ctx.beginPath();
            ctx.moveTo(gx, 0);
            ctx.lineTo(gx, cssH);
            ctx.stroke();
          }
          for (let gy = (cssH * 0.5) % gridStep; gy < cssH; gy += gridStep) {
            ctx.beginPath();
            ctx.moveTo(0, gy);
            ctx.lineTo(cssW, gy);
            ctx.stroke();
          }

          const charPixelScale = (cssH / 260) * s.zoom;
          const groundY =
            s.focusMode === 'head'
              ? cssH * 0.5 + 88 * s.tunedChar.heightScale * charPixelScale
              : cssH * 0.865;
          const centerX = cssW * 0.5;

          // Studio ground line & soft contact ellipse shadow
          ctx.strokeStyle = 'rgba(38, 51, 75, 0.16)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(24, groundY);
          ctx.lineTo(cssW - 24, groundY);
          ctx.stroke();

          ctx.fillStyle = 'rgba(38, 51, 75, 0.16)';
          ctx.beginPath();
          ctx.ellipse(
            centerX,
            groundY + 2,
            24 * s.tunedChar.heightScale * charPixelScale,
            5.5 * charPixelScale,
            0,
            0,
            Math.PI * 2
          );
          ctx.fill();

          // Render tuned character using the unified data-driven drawCharacter function
          ctx.save();
          ctx.translate(centerX, groundY);
          ctx.scale(charPixelScale, charPixelScale);
          drawCharacter(ctx, rigRef.current, rigRef.current.blendPose, s.tunedChar, {
            detailLevel: s.detailLevel,
            x: 0,
            y: 0,
            facing: s.facing,
          });
          ctx.restore();

          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const currentAppearanceJson = useMemo(
    () =>
      JSON.stringify(
        {
          id: appearance.id,
          palette: appearance.palette,
          hair: appearance.hair,
          eyes: appearance.eyes,
          outfit: appearance.outfit,
          number: appearance.number,
        },
        null,
        2
      ),
    [appearance]
  );

  const handleCopyJson = async () => {
    setImportDraft(currentAppearanceJson);
    try {
      await navigator.clipboard?.writeText(currentAppearanceJson);
    } catch {
      // Clipboard may be blocked in headless contexts; still flash feedback cleanly
    }
    setCopiedJson(true);
    window.setTimeout(() => setCopiedJson(false), 1400);
  };

  const handleApplyImportJson = () => {
    const res = parseCharacterAppearanceJson(importDraft);
    if (!res.ok) {
      setImportStatus({ kind: 'err', text: res.error });
      return;
    }
    onUpdateAppearance(baseChar.id, res.patch);
    setImportStatus({ kind: 'ok', text: 'Đã áp dụng JSON tạo hình!' });
    setShowImportBox(false);
  };

  const activeAccessory: 'none' | AccessoryType = appearance.outfit.accessories[0] ?? 'none';

  return (
    <div
      className="ui-grid-bg pointer-events-auto absolute inset-0 z-[60] flex flex-col overflow-hidden text-[var(--ui-ink)]"
      role="dialog"
      aria-label="Character Preview Dev Tool"
    >
      {/* Top Neo-Brutalist Dark Studio Bar */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b-[3px] border-[var(--ui-accent)] bg-[var(--ui-ink)] px-3 text-white sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="font-anton whitespace-nowrap text-base tracking-wide text-[var(--ui-accent)] uppercase sm:text-lg">
            Preview Studio
          </span>
          <nav
            aria-label="Chế độ Preview Studio"
            className="flex shrink-0 items-center gap-1 border-2 border-white/25 bg-black/35 p-0.5"
          >
            {STUDIO_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                data-testid={`studio-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`cursor-pointer whitespace-nowrap px-2.5 py-1 text-[11px] font-black uppercase transition-colors ${
                  activeTab === tab.id
                    ? 'bg-[var(--ui-accent)] text-[var(--ui-ink)]'
                    : 'text-white/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div className="hidden items-center gap-1.5 lg:flex">
            <MangaTag variant="rarity" rarity={tunedChar.rarity ?? 'A'} size="xs">
              {rarityInfo.tier}
            </MangaTag>
            <span className="font-mono-num whitespace-nowrap text-xs font-bold text-white">
              #{appearance.number} · {tunedChar.name} · {tunedChar.role} · {tunedChar.heightCm}cm
            </span>
          </div>
          <MangaButton
            type="button"
            size="sm"
            shadow="none"
            variant="primary"
            font="anton"
            onClick={onClose}
          >
            ĐÓNG (F4)
          </MangaButton>
        </div>
      </header>

      {/* Main Active Tab Body */}
      {activeTab === 'anim_lab' ? (
        <AnimationLabTab character={tunedChar} />
      ) : activeTab === 'vfx_studio' ? (
        <VfxStudioTab
          selectedId={selectedId}
          onSelectCharacter={setSelectedId}
          tunedChar={tunedChar}
          appearanceOverrides={appearanceOverrides}
        />
      ) : activeTab === 'art_lab' ? (
        <ArtLabTab />
      ) : activeTab === 'arena_25d' ? (
        <Arena25dTab />
      ) : (
      <div className="grid min-h-0 flex-1 grid-cols-[152px_1fr_242px] overflow-hidden sm:grid-cols-[184px_1fr_268px] lg:grid-cols-[216px_1fr_310px]">
        {/* Left Column: All 24 Characters with Role & Rarity Filter */}
        <aside className="flex min-h-0 flex-col border-r-2 border-[var(--ui-ink)] bg-white">
          <div className="shrink-0 space-y-1.5 border-b-2 border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] px-2 py-2">
            <div className="flex items-center justify-between text-[11px] font-extrabold text-[var(--ui-ink)] uppercase">
              <span>Danh sách</span>
              <span className="font-mono-num text-[var(--ui-primary)]">
                {filteredCharacters.length}/{ALL_CHARACTERS.length}
              </span>
            </div>
            <div className="flex gap-1">
              <select
                aria-label="Lọc vị trí"
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as 'ALL' | PlayerRole)}
                className="w-1/2 cursor-pointer border-2 border-[var(--ui-ink)] bg-white px-1 py-0.5 text-[10px] font-extrabold text-[var(--ui-ink)]"
              >
                <option value="ALL">Mọi vị trí</option>
                <option value="WS">WS</option>
                <option value="S">S</option>
                <option value="MB">MB</option>
              </select>
              <select
                aria-label="Lọc độ hiếm"
                value={rarityFilter}
                onChange={(e) => setRarityFilter(e.target.value as 'ALL' | CharacterRarity)}
                className="w-1/2 cursor-pointer border-2 border-[var(--ui-ink)] bg-white px-1 py-0.5 text-[10px] font-extrabold text-[var(--ui-ink)]"
              >
                <option value="ALL">Mọi bậc</option>
                <option value="S+">S+</option>
                <option value="S">S</option>
                <option value="A">A</option>
                <option value="B">B</option>
                <option value="C">C</option>
              </select>
            </div>
          </div>
          <div className="sg-scroll ui-scroll-pad min-h-0 flex-1 space-y-1 overflow-y-auto p-1.5">
            {filteredCharacters.map((char) => {
              const ov = appearanceOverrides[char.id];
              const previewData = ov ? createAppearanceTunedCharacter(char, ov) : char;
              const isSelected = char.id === tunedChar.id;
              const charRarity = RARITY_META[char.rarity ?? 'A'];
              return (
                <button
                  key={char.id}
                  type="button"
                  data-testid={`preview-char-${char.id}`}
                  onClick={() => setSelectedId(char.id)}
                  className={`flex w-full cursor-pointer items-center gap-2 border-2 px-1.5 py-1 text-left transition-all ${
                    isSelected
                      ? 'border-[var(--ui-ink)] bg-[var(--ui-accent)] ui-shadow-xs'
                      : 'border-transparent bg-[var(--ui-surface-soft)]/50 hover:border-[var(--ui-ink)] hover:bg-[var(--ui-surface-soft)]'
                  }`}
                >
                  <CharacterPortrait
                    data={previewData}
                    size={30}
                    ringColor={isSelected ? '#14101A' : charRarity.borderColor}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate text-xs font-extrabold text-[var(--ui-ink)]">
                        {char.name}
                      </span>
                      <MangaTag variant="rarity" rarity={char.rarity ?? 'A'} size="xs">
                        {charRarity.tier}
                      </MangaTag>
                    </div>
                    <div className="truncate text-[10px] font-semibold text-[var(--ui-muted)]">
                      {char.role} ·{' '}
                      {char.schoolName ?? (char.team === 'left' ? 'Hinatazaka' : 'Kurogane')}
                      {ov ? ' · Đã chỉnh' : ''}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Center Column: Live Canvas Stage & Zoom/Motion Controls */}
        <section className="flex min-h-0 min-w-0 flex-col bg-[var(--ui-bg)]">
          <div ref={stageWrapRef} className="relative min-h-0 flex-1 overflow-hidden">
            <canvas
              ref={canvasRef}
              data-testid="character-preview-canvas"
              className="block h-full w-full"
            />
            <div className="pointer-events-none absolute top-2.5 left-2.5 flex max-w-[92%] flex-wrap items-center gap-1.5 border-2 border-[var(--ui-ink)] bg-white/95 px-2.5 py-1 text-[10px] font-bold text-[var(--ui-ink)] ui-shadow-xs">
              <MangaTag variant="rarity" rarity={tunedChar.rarity ?? 'A'} size="xs">
                {rarityInfo.tier}
              </MangaTag>
              <span className="font-anton text-xs tracking-wide uppercase">{tunedChar.name}</span>
              <span>· {tunedChar.schoolName ?? 'Hinatazaka'}</span>
              {archetypeInfo && <span className="text-[var(--ui-primary)]">· {archetypeInfo.label}</span>}
              <span className="text-[var(--ui-muted)]">
                ({appearance.hair.style} / {appearance.outfit.top})
              </span>
            </div>
            {tunedChar.biography && (
              <div className="pointer-events-none absolute right-2.5 bottom-2.5 left-2.5 flex flex-col gap-1 border-2 border-[var(--ui-ink)] bg-white/95 px-2.5 py-1.5 text-[10px] text-[var(--ui-ink)] ui-shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="font-extrabold text-[var(--ui-ink)]">
                    {tunedChar.title} —{' '}
                    <span className="font-semibold text-[var(--ui-muted)]">
                      {tunedChar.personality}
                    </span>
                  </span>
                  <MangaTag variant="dark" size="xs" mono>
                    Skill: {tunedChar.skill.name}
                  </MangaTag>
                </div>
                <div className="grid grid-cols-9 gap-1 pt-0.5">
                  {EXPANDED_ATTRIBUTE_META.map((m) => (
                    <div
                      key={m.key}
                      className="border border-[var(--ui-ink)]/25 bg-[var(--ui-surface-soft)] px-1 py-0.5 text-center"
                    >
                      <div className="text-[8px] font-bold text-[var(--ui-muted)]">
                        {m.shortLabel}
                      </div>
                      <div className="font-mono-num text-[10px] font-black text-[var(--ui-ink)]">
                        {expandedAttrs[m.key]}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Bottom Stage Control Bar */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t-2 border-[var(--ui-ink)] bg-white px-3 py-2">
            <div className="flex min-w-[130px] flex-1 items-center gap-2">
              <label
                htmlFor="preview-zoom-slider"
                className="text-[11px] font-extrabold text-[var(--ui-ink)] uppercase"
              >
                Zoom
              </label>
              <input
                id="preview-zoom-slider"
                type="range"
                min={0.8}
                max={4.0}
                step={0.05}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="w-full max-w-[180px] cursor-pointer accent-[var(--ui-primary)]"
              />
              <span className="font-mono-num w-10 text-right text-[11px] font-black text-[var(--ui-primary)]">
                {zoom.toFixed(2)}x
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'the_spike_puppet', label: 'The Spike' },
                  { id: 'lineless_spike', label: 'Lineless' },
                  { id: 'classic_anime', label: 'Anime' },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  data-testid={`preview-style-${st.id}`}
                  onClick={() => {
                    setPreviewStyle(st.id);
                    setDetailLevel(st.id === 'classic_anime' ? 'portrait' : 'game');
                  }}
                  className={`cursor-pointer border-2 border-[var(--ui-ink)] px-2 py-1 text-[11px] font-extrabold transition-colors ${
                    previewStyle === st.id
                      ? 'bg-[var(--ui-ink)] text-[var(--ui-accent)]'
                      : 'bg-[var(--ui-surface-soft)] text-[var(--ui-ink)] hover:bg-[var(--ui-bg)]'
                  }`}
                >
                  {st.label}
                </button>
              ))}
              <button
                type="button"
                data-testid="preview-detail-level-toggle"
                onClick={() => setDetailLevel((d) => (d === 'game' ? 'portrait' : 'game'))}
                className={`cursor-pointer border-2 border-[var(--ui-ink)] px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                  detailLevel === 'game'
                    ? 'bg-[var(--ui-ink)] text-[var(--ui-accent)]'
                    : 'bg-[var(--ui-surface-soft)] text-[var(--ui-ink)] hover:bg-[var(--ui-bg)]'
                }`}
              >
                LOD: {detailLevel === 'game' ? 'Game' : 'Portrait'}
              </button>
              <button
                type="button"
                onClick={() => setFocusMode((f) => (f === 'full' ? 'head' : 'full'))}
                className={`cursor-pointer border-2 border-[var(--ui-ink)] px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                  focusMode === 'head'
                    ? 'bg-[var(--ui-ink)] text-[var(--ui-accent)]'
                    : 'bg-[var(--ui-surface-soft)] text-[var(--ui-ink)] hover:bg-[var(--ui-bg)]'
                }`}
              >
                {focusMode === 'head' ? 'Cận mặt' : 'Toàn thân'}
              </button>
              <button
                type="button"
                onClick={() => setFacing((f) => (f === 1 ? -1 : 1))}
                className="cursor-pointer border-2 border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] px-2.5 py-1 text-[11px] font-extrabold text-[var(--ui-ink)] hover:bg-[var(--ui-bg)]"
              >
                Hướng: {facing === 1 ? 'Phải' : 'Trái'}
              </button>
              <button
                type="button"
                onClick={() => setSimulateMotion((m) => !m)}
                className={`cursor-pointer border-2 border-[var(--ui-ink)] px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                  simulateMotion
                    ? 'bg-[var(--ui-primary)] text-white'
                    : 'bg-[var(--ui-surface-soft)] text-[var(--ui-ink)] hover:bg-[var(--ui-bg)]'
                }`}
              >
                Tóc chuyển động
              </button>
              <button
                type="button"
                onClick={() => setShowAura((a) => !a)}
                className={`cursor-pointer border-2 border-[var(--ui-ink)] px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                  showAura
                    ? 'bg-[var(--ui-accent)] text-[var(--ui-ink)]'
                    : 'bg-[var(--ui-surface-soft)] text-[var(--ui-ink)] hover:bg-[var(--ui-bg)]'
                }`}
              >
                Aura
              </button>
            </div>
          </div>
        </section>

        {/* Right Column: Pose, Expression, Modular Parts & Palette/JSON Editor */}
        <aside className="flex min-h-0 flex-col border-l-2 border-[var(--ui-ink)] bg-white">
          <div className="sg-scroll min-h-0 flex-1 space-y-3 overflow-y-auto p-2.5">
            {/* Live Manual Hair Tuner for The Spike Puppet */}
            {previewStyle === 'the_spike_puppet' && (() => {
              const puppetSpec = resolvePuppetCharacterSpec(tunedChar.id);
              const hf = getPuppetHairFrontOffset(puppetSpec.hairFront);
              const hb = getPuppetHairBackOffset(puppetSpec.hairBack);
              const bump = () => setPuppetHairRev((v) => v + 1);

              const renderAxisRow = (
                label: string,
                val: number,
                min: number,
                max: number,
                step: number,
                onChange: (nextVal: number) => void
              ) => (
                <div className="flex items-center gap-1">
                  <span className="w-8 shrink-0 text-[10px] font-extrabold text-[var(--ui-ink)]">
                    {label}
                  </span>
                  <button
                    type="button"
                    onClick={() => onChange(Math.max(min, val - step))}
                    className="h-5 w-5 shrink-0 cursor-pointer border border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] text-[11px] font-black leading-none text-[var(--ui-ink)] hover:bg-[var(--ui-accent)]"
                  >
                    -
                  </button>
                  <input
                    type="range"
                    min={min}
                    max={max}
                    step={step}
                    value={val}
                    onChange={(e) => onChange(Number(e.target.value))}
                    className="h-1.5 min-w-0 flex-1 cursor-pointer accent-[var(--ui-primary)]"
                  />
                  <button
                    type="button"
                    onClick={() => onChange(Math.min(max, val + step))}
                    className="h-5 w-5 shrink-0 cursor-pointer border border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] text-[11px] font-black leading-none text-[var(--ui-ink)] hover:bg-[var(--ui-accent)]"
                  >
                    +
                  </button>
                  <span className="font-mono-num w-10 shrink-0 text-right text-[10px] font-bold text-[var(--ui-ink)]">
                    {val.toFixed(step < 0.05 ? 2 : 1)}
                  </span>
                </div>
              );

              return (
                <div
                  data-testid="puppet-hair-tuner"
                  className="border-2 border-[var(--ui-ink)] bg-white"
                >
                  <MangaSectionLabel
                    variant="dark-bar"
                    right={
                      <span className="font-mono-num text-[9px] font-bold text-[var(--ui-accent)]">
                        TỰ LƯU
                      </span>
                    }
                  >
                    Căn tóc The Spike
                  </MangaSectionLabel>
                  <div className="space-y-2 p-2">
                    <div className="space-y-1 border-b border-[var(--ui-ink)]/20 pb-2">
                      <div className="flex items-center justify-between text-[10px] font-extrabold uppercase text-[var(--ui-primary)]">
                        <span>Tóc trước</span>
                        <span className="font-mono-num text-[9px] text-[var(--ui-muted)]">
                          {puppetSpec.hairFront}
                        </span>
                      </div>
                      {renderAxisRow('X', hf.dx, -12, 12, 0.1, (dx) => {
                        setPuppetHairFrontOffset(puppetSpec.hairFront, { ...hf, dx });
                        bump();
                      })}
                      {renderAxisRow('Y', hf.dy, -12, 12, 0.1, (dy) => {
                        setPuppetHairFrontOffset(puppetSpec.hairFront, { ...hf, dy });
                        bump();
                      })}
                      {renderAxisRow('Cỡ', hf.scale, 0.7, 1.45, 0.01, (scale) => {
                        setPuppetHairFrontOffset(puppetSpec.hairFront, { ...hf, scale });
                        bump();
                      })}
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[10px] font-extrabold uppercase text-[var(--ui-primary)]">
                        <span>Tóc sau</span>
                        <span className="font-mono-num text-[9px] text-[var(--ui-muted)]">
                          {puppetSpec.hairBack}
                        </span>
                      </div>
                      {renderAxisRow('X', hb.dx, -35, 10, 0.2, (dx) => {
                        setPuppetHairBackOffset(puppetSpec.hairBack, { ...hb, dx });
                        bump();
                      })}
                      {renderAxisRow('Y', hb.dy, -10, 25, 0.2, (dy) => {
                        setPuppetHairBackOffset(puppetSpec.hairBack, { ...hb, dy });
                        bump();
                      })}
                      {renderAxisRow('Cỡ', hb.scale, 0.6, 1.6, 0.02, (scale) => {
                        setPuppetHairBackOffset(puppetSpec.hairBack, { ...hb, scale });
                        bump();
                      })}
                    </div>

                    <div className="grid grid-cols-3 gap-1 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          resetPuppetHairOffset('front', puppetSpec.hairFront);
                          resetPuppetHairOffset('back', puppetSpec.hairBack);
                          bump();
                        }}
                        className="cursor-pointer border border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] px-1 py-1 text-[10px] font-extrabold text-[var(--ui-ink)] hover:bg-[var(--ui-bg)]"
                      >
                        Reset kiểu
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const txt = exportPuppetHairOffsetsJson();
                          if (navigator.clipboard?.writeText) {
                            void navigator.clipboard.writeText(txt);
                          }
                          setCopiedPuppetOffsets(true);
                          window.setTimeout(() => setCopiedPuppetOffsets(false), 1600);
                        }}
                        className="cursor-pointer border border-[var(--ui-ink)] bg-[var(--ui-accent)] px-1 py-1 text-[10px] font-extrabold text-[var(--ui-ink)] hover:brightness-95"
                      >
                        {copiedPuppetOffsets ? 'Đã copy!' : 'Copy JSON'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          resetAllPuppetHairOffsets();
                          bump();
                        }}
                        className="cursor-pointer border border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] px-1 py-1 text-[10px] font-extrabold text-[var(--ui-danger)] hover:bg-[var(--ui-bg)]"
                      >
                        Reset hết
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Pose Selector */}
            <div className="border-2 border-[var(--ui-ink)] bg-white">
              <MangaSectionLabel
                variant="dark-bar"
                right={
                  <span className="font-mono-num text-[10px] font-bold text-[var(--ui-accent)]">
                    {pose}
                  </span>
                }
              >
                Tư thế (Pose)
              </MangaSectionLabel>
              <div className="p-2">
                <select
                  id="preview-pose-select"
                  aria-label="Tư thế"
                  value={pose}
                  onChange={(e) => setPose(e.target.value as PoseName)}
                  className="mb-1.5 w-full cursor-pointer border-2 border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] px-2 py-1 text-xs font-extrabold text-[var(--ui-ink)]"
                >
                  {PREVIEW_POSES.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-3 gap-1">
                  {(['idle', 'run', 'jump', 'receive', 'set', 'spike_windup', 'spike_swing', 'block', 'win'] as PoseName[]).map(
                    (quickPose) => (
                      <button
                        key={quickPose}
                        type="button"
                        onClick={() => setPose(quickPose)}
                        className={`cursor-pointer truncate border border-[var(--ui-ink)] px-1.5 py-1 text-[10px] font-extrabold transition-colors ${
                          pose === quickPose
                            ? 'bg-[var(--ui-accent)] text-[var(--ui-ink)]'
                            : 'bg-[var(--ui-surface-soft)] text-[var(--ui-muted)] hover:bg-[var(--ui-bg)] hover:text-[var(--ui-ink)]'
                        }`}
                      >
                        {quickPose.replace('spike_', '')}
                      </button>
                    )
                  )}
                </div>
              </div>
            </div>

            {/* Expression Selector */}
            <div className="border-2 border-[var(--ui-ink)] bg-white">
              <MangaSectionLabel variant="dark-bar">Biểu cảm (Expression)</MangaSectionLabel>
              <div className="grid grid-cols-2 gap-1 p-2">
                {PREVIEW_EXPRESSIONS.map((exp) => (
                  <button
                    key={exp.id}
                    type="button"
                    onClick={() => setExpression(exp.id)}
                    className={`cursor-pointer truncate border border-[var(--ui-ink)] px-1.5 py-1 text-[10px] font-extrabold transition-colors ${
                      expression === exp.id
                        ? 'bg-[var(--ui-primary)] text-white'
                        : 'bg-[var(--ui-surface-soft)] text-[var(--ui-muted)] hover:bg-[var(--ui-bg)] hover:text-[var(--ui-ink)]'
                    }`}
                  >
                    {exp.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Modular Appearance Parts Selector */}
            <div className="border-2 border-[var(--ui-ink)] bg-white">
              <MangaSectionLabel
                variant="dark-bar"
                right={
                  <label className="flex items-center gap-1 text-[10px] font-bold text-white">
                    Số áo
                    <input
                      type="number"
                      aria-label="Số áo"
                      min={0}
                      max={99}
                      value={appearance.number}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (Number.isFinite(val)) {
                          onUpdateAppearance(baseChar.id, { number: val });
                        }
                      }}
                      className="font-mono-num w-11 border border-white/40 bg-white px-1 py-0.5 text-center text-[10px] font-black text-[var(--ui-ink)]"
                    />
                  </label>
                }
              >
                Bộ phận tạo hình
              </MangaSectionLabel>

              <div className="grid grid-cols-2 gap-1.5 p-2">
                <label className="block text-[10px] font-bold text-[var(--ui-muted)]">
                  Kiểu tóc
                  <select
                    aria-label="Kiểu tóc"
                    value={appearance.hair.style}
                    onChange={(e) =>
                      onUpdateAppearance(baseChar.id, {
                        hair: { style: e.target.value as HairStyle },
                      })
                    }
                    className="mt-0.5 w-full cursor-pointer border border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] px-1 py-0.5 text-[10px] font-extrabold text-[var(--ui-ink)]"
                  >
                    {HAIR_STYLE_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-[10px] font-bold text-[var(--ui-muted)]">
                  Độ dài tóc
                  <select
                    aria-label="Độ dài tóc"
                    value={appearance.hair.length}
                    onChange={(e) =>
                      onUpdateAppearance(baseChar.id, {
                        hair: { length: e.target.value as HairLength },
                      })
                    }
                    className="mt-0.5 w-full cursor-pointer border border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] px-1 py-0.5 text-[10px] font-extrabold text-[var(--ui-ink)]"
                  >
                    {HAIR_LENGTH_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-[10px] font-bold text-[var(--ui-muted)]">
                  Tóc mái
                  <select
                    aria-label="Tóc mái"
                    value={appearance.hair.bangs}
                    onChange={(e) =>
                      onUpdateAppearance(baseChar.id, {
                        hair: { bangs: e.target.value as BangsStyle },
                      })
                    }
                    className="mt-0.5 w-full cursor-pointer border border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] px-1 py-0.5 text-[10px] font-extrabold text-[var(--ui-ink)]"
                  >
                    {BANGS_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-[10px] font-bold text-[var(--ui-muted)]">
                  Dáng mắt
                  <select
                    aria-label="Dáng mắt"
                    value={appearance.eyes.shape}
                    onChange={(e) =>
                      onUpdateAppearance(baseChar.id, {
                        eyes: { shape: e.target.value as EyeShape },
                      })
                    }
                    className="mt-0.5 w-full cursor-pointer border border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] px-1 py-0.5 text-[10px] font-extrabold text-[var(--ui-ink)]"
                  >
                    {EYE_SHAPE_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-[10px] font-bold text-[var(--ui-muted)]">
                  Mi mắt
                  <select
                    aria-label="Mi mắt"
                    value={appearance.eyes.lashes}
                    onChange={(e) =>
                      onUpdateAppearance(baseChar.id, {
                        eyes: { lashes: e.target.value as LashStyle },
                      })
                    }
                    className="mt-0.5 w-full cursor-pointer border border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] px-1 py-0.5 text-[10px] font-extrabold text-[var(--ui-ink)]"
                  >
                    {LASH_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-[10px] font-bold text-[var(--ui-muted)]">
                  Chân mày
                  <select
                    aria-label="Chân mày"
                    value={appearance.eyes.eyebrows ?? 'arched'}
                    onChange={(e) =>
                      onUpdateAppearance(baseChar.id, {
                        eyes: { eyebrows: e.target.value as EyebrowStyle },
                      })
                    }
                    className="mt-0.5 w-full cursor-pointer border border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] px-1 py-0.5 text-[10px] font-extrabold text-[var(--ui-ink)]"
                  >
                    {EYEBROW_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-[10px] font-bold text-[var(--ui-muted)]">
                  Kiểu áo
                  <select
                    aria-label="Kiểu áo"
                    value={appearance.outfit.top}
                    onChange={(e) =>
                      onUpdateAppearance(baseChar.id, {
                        outfit: { top: e.target.value as OutfitTopCut },
                      })
                    }
                    className="mt-0.5 w-full cursor-pointer border border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] px-1 py-0.5 text-[10px] font-extrabold text-[var(--ui-ink)]"
                  >
                    {TOP_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-[10px] font-bold text-[var(--ui-muted)]">
                  Tay áo
                  <select
                    aria-label="Tay áo"
                    value={appearance.outfit.sleeves}
                    onChange={(e) =>
                      onUpdateAppearance(baseChar.id, {
                        outfit: { sleeves: e.target.value as OutfitSleeveCut },
                      })
                    }
                    className="mt-0.5 w-full cursor-pointer border border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] px-1 py-0.5 text-[10px] font-extrabold text-[var(--ui-ink)]"
                  >
                    {SLEEVE_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-[10px] font-bold text-[var(--ui-muted)]">
                  Quần / Váy
                  <select
                    aria-label="Quần hoặc váy"
                    value={appearance.outfit.bottom}
                    onChange={(e) =>
                      onUpdateAppearance(baseChar.id, {
                        outfit: { bottom: e.target.value as OutfitBottomCut },
                      })
                    }
                    className="mt-0.5 w-full cursor-pointer border border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] px-1 py-0.5 text-[10px] font-extrabold text-[var(--ui-ink)]"
                  >
                    {BOTTOM_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-[10px] font-bold text-[var(--ui-muted)]">
                  Tất
                  <select
                    aria-label="Tất"
                    value={appearance.outfit.socks}
                    onChange={(e) =>
                      onUpdateAppearance(baseChar.id, {
                        outfit: { socks: e.target.value as OutfitSockCut },
                      })
                    }
                    className="mt-0.5 w-full cursor-pointer border border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] px-1 py-0.5 text-[10px] font-extrabold text-[var(--ui-ink)]"
                  >
                    {SOCK_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-[10px] font-bold text-[var(--ui-muted)]">
                  Giày
                  <select
                    aria-label="Giày"
                    value={appearance.outfit.shoes}
                    onChange={(e) =>
                      onUpdateAppearance(baseChar.id, {
                        outfit: { shoes: e.target.value as OutfitShoeCut },
                      })
                    }
                    className="mt-0.5 w-full cursor-pointer border border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] px-1 py-0.5 text-[10px] font-extrabold text-[var(--ui-ink)]"
                  >
                    {SHOE_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-[10px] font-bold text-[var(--ui-muted)]">
                  Băng gối
                  <select
                    aria-label="Băng gối"
                    value={appearance.outfit.kneePads}
                    onChange={(e) =>
                      onUpdateAppearance(baseChar.id, {
                        outfit: { kneePads: e.target.value as OutfitKneePadCut },
                      })
                    }
                    className="mt-0.5 w-full cursor-pointer border border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] px-1 py-0.5 text-[10px] font-extrabold text-[var(--ui-ink)]"
                  >
                    {KNEEPAD_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-[10px] font-bold text-[var(--ui-muted)]">
                  Phụ kiện
                  <select
                    aria-label="Phụ kiện"
                    value={activeAccessory}
                    onChange={(e) => {
                      const val = e.target.value as 'none' | AccessoryType;
                      onUpdateAppearance(baseChar.id, {
                        outfit: { accessories: val === 'none' ? [] : [val] },
                      });
                    }}
                    className="mt-0.5 w-full cursor-pointer border border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] px-1 py-0.5 text-[10px] font-extrabold text-[var(--ui-ink)]"
                  >
                    {ACCESSORY_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            {/* Palette & JSON Export/Import */}
            <div className="border-2 border-[var(--ui-ink)] bg-white">
              <MangaSectionLabel
                variant="dark-bar"
                right={
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        onResetCharacterAppearance(baseChar.id);
                        setImportStatus(null);
                      }}
                      disabled={!activeOverride}
                      className="cursor-pointer border border-white/30 bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-white disabled:cursor-default disabled:opacity-40"
                    >
                      Reset
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyJson}
                      className="cursor-pointer border border-[var(--ui-accent)] bg-[var(--ui-accent)] px-1.5 py-0.5 text-[10px] font-black text-[var(--ui-ink)]"
                    >
                      {copiedJson ? 'Đã chép' : 'Copy JSON'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowImportBox((v) => !v);
                        setImportStatus(null);
                        if (!importDraft) {
                          setImportDraft(currentAppearanceJson);
                        }
                      }}
                      className={`cursor-pointer border px-1.5 py-0.5 text-[10px] font-bold transition-colors ${
                        showImportBox
                          ? 'border-[var(--ui-primary)] bg-[var(--ui-primary)] text-white'
                          : 'border-white/30 bg-white/10 text-white'
                      }`}
                    >
                      Nhập JSON
                    </button>
                  </div>
                }
              >
                Bảng màu &amp; JSON
              </MangaSectionLabel>

              <div className="p-2">
                {showImportBox && (
                  <div className="mb-2 space-y-1.5 border-2 border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] p-2">
                    <label
                      htmlFor="preview-json-import"
                      className="block text-[10px] font-extrabold text-[var(--ui-ink)]"
                    >
                      Dán JSON CharacterAppearance
                    </label>
                    <textarea
                      id="preview-json-import"
                      rows={5}
                      value={importDraft}
                      onChange={(e) => {
                        setImportDraft(e.target.value);
                        if (importStatus) setImportStatus(null);
                      }}
                      placeholder='{"hair":{"style":"twintails"},"palette":{"accent":"#1E6BFF"}}'
                      className="font-mono-num w-full border border-[var(--ui-ink)] bg-white p-1.5 text-[10px] leading-snug text-[var(--ui-ink)]"
                    />
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setShowImportBox(false);
                          setImportStatus(null);
                        }}
                        className="cursor-pointer border border-[var(--ui-ink)] bg-white px-2 py-0.5 text-[10px] font-bold text-[var(--ui-ink)]"
                      >
                        Đóng
                      </button>
                      <button
                        type="button"
                        onClick={handleApplyImportJson}
                        className="cursor-pointer border border-[var(--ui-ink)] bg-[var(--ui-accent)] px-2 py-0.5 text-[10px] font-black text-[var(--ui-ink)]"
                      >
                        Áp dụng JSON
                      </button>
                    </div>
                  </div>
                )}

                {importStatus && (
                  <div
                    role="status"
                    className={`mb-2 border-2 px-2 py-1 text-[10px] font-bold ${
                      importStatus.kind === 'err'
                        ? 'border-[var(--ui-danger)] bg-red-50 text-[var(--ui-danger)]'
                        : 'border-[var(--ui-equipped)] bg-emerald-50 text-[var(--ui-equipped)]'
                    }`}
                  >
                    {importStatus.text}
                  </div>
                )}

                <div className="space-y-1.5">
                  {PALETTE_FIELDS.map(({ key, label }) => {
                    const colorVal = appearance.palette[key];
                    const draft = hexDrafts[key] ?? colorVal;
                    return (
                      <div key={key} className="flex items-center justify-between gap-1.5">
                        <span className="truncate text-[10px] font-bold text-[var(--ui-muted)]">
                          {label}
                        </span>
                        <div className="flex shrink-0 items-center gap-1">
                          <input
                            type="color"
                            aria-label={`${label} color`}
                            value={isValidHex6(colorVal) ? colorVal : '#FFFFFF'}
                            onChange={(e) => {
                              const val = e.target.value.toUpperCase();
                              setHexDrafts((prev) => ({ ...prev, [key]: val }));
                              onUpdateAppearance(baseChar.id, { palette: { [key]: val } });
                            }}
                            className="h-5 w-6 cursor-pointer border border-[var(--ui-ink)] bg-transparent p-0"
                          />
                          <input
                            type="text"
                            aria-label={`${label} hex`}
                            value={draft}
                            maxLength={7}
                            onChange={(e) => {
                              const nextVal = e.target.value;
                              setHexDrafts((prev) => ({ ...prev, [key]: nextVal }));
                              if (isValidHex6(nextVal)) {
                                onUpdateAppearance(baseChar.id, {
                                  palette: { [key]: nextVal.toUpperCase() },
                                });
                              }
                            }}
                            className="font-mono-num w-[68px] border border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--ui-ink)]"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
      )}
    </div>
  );
}
