import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ARCHETYPE_META,
  RARITY_META,
  getCharacterById,
} from '../game/characters';
import {
  computePullCost,
  getBannerPityProgress,
  getGachaBanner,
} from '../game/gacha';
import { playGlobalUiSfx } from '../game/audio';
import {
  getContractFlamePalette,
  getContractImpactDurationSec,
  renderContractPullImpact,
} from '../game/gachaContractStage';
import { GachaRevealAudio } from '../game/gachaRevealAudio';
import {
  DEFAULT_REVEAL_DEBUG_LAYERS,
  REVEAL_CONFIG,
  type RevealDebugLayers,
} from '../game/gachaRevealConfig';
import {
  GachaRevealCanvasState,
  drawRevealCharacterWithSilhouette,
  getGlowOrbSprite,
  getRevealPoseForRarity,
  getSunburstSprite,
  renderParticles,
} from '../game/gachaRevealStage';
import type { SaveData } from '../game/progression';
import { createInitialRig, triggerSquash, updatePreviewRig } from '../game/rig';
import type {
  CharacterData,
  CharacterRarity,
  GachaBannerId,
  GachaPullBatchResult,
  GachaPullResultItem,
  PlayerRole,
  PoseName,
} from '../game/types';
import {
  CLUB_BACKGROUND_MAP,
  GACHA_SPLASH_BANNER_MAP,
  useProcessedCharacterCutout,
} from './LobbyCharacterFigure';
import { GachaCharacterDrawer } from './gacha/GachaCharacterDrawer';
import { GachaHistoryModal } from './gacha/GachaHistoryModal';
import { GachaMainStage } from './gacha/GachaMainStage';
import { GachaTenPullGrid } from './gacha/GachaTenPullGrid';
import { MangaButton, MangaTag } from './ui';

interface RecruitOverlayProps {
  save: SaveData;
  onExecutePull: (bannerId: GachaBannerId, count: 1 | 10) => GachaPullBatchResult;
  onSelectBannerFeatured: (bannerId: GachaBannerId, charId: string) => void;
  onOpenCollection: (focusCharId?: string) => void;
  onBack: () => void;
  initialMuted?: boolean;
  onToggleMuted?: (muted: boolean) => void;
  onSilenceDuckAudio?: (active: boolean) => void;
  externalPreviewBatch?: GachaPullBatchResult | null;
  onClearExternalPreview?: () => void;
  debugUnlocked?: boolean;
  debugLayers?: RevealDebugLayers;
  onToggleDebugLayer?: (layer: keyof RevealDebugLayers) => void;
}

const ROLE_LABELS: Record<PlayerRole, string> = {
  WS: 'Chủ công',
  S: 'Chuyền hai',
  MB: 'Phụ công',
};

/**
 * Splits a character display name cleanly into 2 contrast-colored segments
 * for HSR-style split typography (e.g., "SORA" -> ["SO", "RA"], "SHIORI" -> ["SHI", "ORI"]).
 */
function splitDisplayName(rawName: string): [string, string] {
  const upper = rawName.trim().toUpperCase();
  if (upper.includes(' ')) {
    const idx = upper.indexOf(' ');
    return [upper.slice(0, idx), upper.slice(idx + 1)];
  }
  const mid = Math.max(1, Math.ceil(upper.length * 0.5));
  return [upper.slice(0, mid), upper.slice(mid)];
}

/**
 * On x10 pulls, skips low-tier C/B cards straight to the Summary Grid so only
 * high-tier A / S / S+ / SS banner reveals fire. On x1 pulls, always reveals the pulled character.
 */
export function filterHighTierRevealQueue(batch: GachaPullBatchResult): GachaPullResultItem[] {
  if (batch.count === 10) {
    return batch.results.filter(
      (r) => r.rarity === 'A' || r.rarity === 'S' || r.rarity === 'S+' || r.rarity === 'SS'
    );
  }
  return batch.results;
}

interface CharacterGachaSplashBannerProps {
  character: CharacterData;
  accentPrimary?: string;
  accentSecondary?: string;
  backdropFrom?: string;
  backdropTo?: string;
  showBuiltInTypography?: boolean;
  className?: string;
}

export function CharacterGachaSplashBanner({
  character,
  accentPrimary,
  accentSecondary,
  backdropFrom,
  backdropTo,
  showBuiltInTypography = true,
  className = '',
}: CharacterGachaSplashBannerProps) {
  const dedicatedBannerSrc = GACHA_SPLASH_BANNER_MAP[character.id];
  const { cutoutSrc: rawCutoutSrc, processedSrc } = useProcessedCharacterCutout(character.id);
  const cutoutSrc = processedSrc ?? rawCutoutSrc;
  const clubBgSrc =
    CLUB_BACKGROUND_MAP[character.schoolId ?? 'hinatazaka'] ?? CLUB_BACKGROUND_MAP.hinatazaka;
  const rarity: CharacterRarity = character.rarity ?? 'A';
  const rarityMeta = RARITY_META[rarity];
  const primaryColor = accentPrimary ?? character.jerseyBase ?? rarityMeta.cardAccent;
  const secondaryColor = accentSecondary ?? character.jerseyAccent ?? rarityMeta.borderColor;
  const bgFrom = backdropFrom ?? '#162038';
  const bgTo = backdropTo ?? '#2D3F66';

  if (dedicatedBannerSrc) {
    return (
      <div className={`relative h-full w-full overflow-hidden select-none bg-[#0B101E] ${className}`}>
        <img
          src={dedicatedBannerSrc}
          alt={`${character.name} Gacha Banner`}
          draggable={false}
          className="h-full w-full object-cover object-center"
        />
      </div>
    );
  }

  const catchphrase =
    character.voiceProfile?.catchphrase ??
    character.skill?.description ??
    `${character.title} · ${character.schoolName ?? 'CLB Hinatazaka'}`;
  const heightCm =
    character.heightCm ?? (character.role === 'MB' ? 176 : character.role === 'WS' ? 171 : 166);
  const jerseyNo = String(character.jerseyNumber ?? 1).padStart(2, '0');
  const [nameLeft, nameRight] = splitDisplayName(character.name);

  // =========================================================================
  // RANK S (and fallback S+/SS without dedicated PNG): Bright Editorial HSR Style
  // =========================================================================
  if (rarity === 'S' || rarity === 'S+' || rarity === 'SS') {
    const starPips = rarity === 'SS' ? 6 : rarity === 'S+' ? 5 : 4;
    const editorialAccent = rarity === 'S' ? character.jerseyBase || '#8B5CF6' : '#F59E0B';
    const editorialSecondary = character.jerseyAccent || '#F59E0B';
    return (
      <div
        data-testid="splash-editorial-s"
        className={`relative h-full w-full overflow-hidden select-none ${className}`}
        style={{
          background: 'linear-gradient(135deg, #FAF8F3 0%, #F1EFEA 52%, #E6ECF6 100%)',
        }}
      >
        <img
          src={clubBgSrc}
          alt=""
          draggable={false}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-[0.07] grayscale"
        />

        {/* Angled geometric corner color shards */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: `linear-gradient(145deg, ${editorialAccent} 0%, ${editorialAccent} 11%, transparent 11.2%)`,
          }}
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: `linear-gradient(325deg, ${editorialSecondary} 0%, ${editorialSecondary} 13%, ${editorialAccent} 13.2%, ${editorialAccent} 17%, transparent 17.2%)`,
          }}
        />
        <div
          className="pointer-events-none absolute top-0 right-0 h-full w-[38%]"
          style={{
            background: `linear-gradient(112deg, transparent 58%, ${editorialAccent}22 58.3%, ${editorialSecondary}33 100%)`,
          }}
        />

        {/* Crisp 4-point starburst emblem behind character */}
        <svg
          className="pointer-events-none absolute top-1/2 left-[48%] h-[78%] w-auto -translate-x-1/2 -translate-y-1/2 opacity-90"
          viewBox="0 0 240 240"
          aria-hidden="true"
        >
          <path
            d="M120 6 L142 94 L232 120 L142 146 L120 234 L98 146 L8 120 L98 94 Z"
            fill={editorialSecondary}
            opacity="0.28"
          />
          <path
            d="M120 28 L134 102 L208 120 L134 138 L120 212 L106 138 L32 120 L106 102 Z"
            fill={editorialAccent}
            opacity="0.2"
          />
        </svg>

        {/* Faint oversized monochrome close-up portrait echo in background */}
        {cutoutSrc && (
          <div className="pointer-events-none absolute inset-y-0 left-[2%] w-[44%] overflow-hidden opacity-[0.11] grayscale">
            <img
              src={cutoutSrc}
              alt=""
              draggable={false}
              className="h-full w-full origin-top scale-[1.8] object-contain object-top"
            />
          </div>
        )}

        {/* Giant Editorial Split-Color Typography layered behind portrait */}
        {showBuiltInTypography && (
          <div className="pointer-events-none absolute inset-0 z-[4] flex items-center justify-center px-6">
            <div className="flex w-full max-w-5xl items-baseline justify-between gap-4 leading-none">
              <span
                className="font-anton text-[clamp(4.4rem,11vw,9.2rem)] tracking-tight uppercase italic"
                style={{ color: '#222836' }}
              >
                {nameLeft}
              </span>
              <span
                className="font-anton text-[clamp(4.4rem,11vw,9.2rem)] tracking-tight uppercase italic"
                style={{ color: editorialAccent }}
              >
                {nameRight}
              </span>
            </div>
          </div>
        )}

        {/* Full-Body Cutout Portrait overlapping giant typography */}
        {cutoutSrc && (
          <div className="pointer-events-none absolute inset-y-0 left-[22%] right-[22%] z-[6] flex items-end justify-center pt-3">
            <img
              src={cutoutSrc}
              alt={character.name}
              draggable={false}
              className="max-h-[97%] w-auto object-contain object-bottom drop-shadow-[0_18px_28px_rgba(24,32,54,0.34)]"
            />
          </div>
        )}

        {/* Top-Left Editorial Metadata + Diamond Pips */}
        {showBuiltInTypography && (
          <div className="pointer-events-none absolute top-14 left-5 z-[8] flex flex-col gap-1.5 sm:top-16 sm:left-8">
            <div className="flex items-center gap-2">
              <span
                className="inline-block h-1.5 w-8"
                style={{ backgroundColor: editorialAccent }}
              />
              <span className="font-mono-num text-[10px] font-black tracking-[0.24em] text-[#334155] uppercase sm:text-xs">
                SKYLINE SPIKE · {character.schoolName ?? 'CLB Hinatazaka'}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {Array.from({ length: starPips }, (_, i) => (
                <span
                  key={i}
                  className="text-sm leading-none sm:text-base"
                  style={{ color: i < 2 ? '#222836' : editorialAccent }}
                >
                  ✦
                </span>
              ))}
              <span className="ml-1 text-xs font-extrabold tracking-wide text-[#475569]">
                {character.title}
              </span>
            </div>

            <p
              className="mt-1 max-w-xs border-l-[3px] pl-2.5 text-xs font-bold italic text-[#334155] sm:text-sm"
              style={{ borderColor: editorialAccent }}
            >
              “{catchphrase}”
            </p>
          </div>
        )}

        {/* Top-Right Editorial Rank Crest */}
        <div className="pointer-events-none absolute top-14 right-5 z-[8] text-right sm:top-16 sm:right-8">
          <div
            className="inline-flex flex-col items-end border-2 px-3 py-1"
            style={{
              borderColor: editorialAccent,
              backgroundColor: 'rgba(255,253,247,0.92)',
              boxShadow: `4px 4px 0 ${editorialAccent}`,
            }}
          >
            <span className="font-anton text-3xl leading-none tracking-tight text-[#1E293B] italic sm:text-5xl">
              {rarity}
            </span>
            <span
              className="font-mono-num text-[9px] font-black tracking-[0.26em] uppercase"
              style={{ color: editorialAccent }}
            >
              RANK · {ROLE_LABELS[character.role]}
            </span>
          </div>
        </div>

        {/* Bottom Center Signature Pill Badge */}
        {showBuiltInTypography && (
          <div className="pointer-events-none absolute inset-x-0 bottom-16 z-[8] flex justify-center sm:bottom-20">
            <div
              className="font-mono-num flex items-center gap-3 rounded-full border-2 border-[#1E293B] px-4 py-1 text-[11px] font-black tracking-wider text-white uppercase shadow-[0_6px_18px_rgba(15,23,42,0.28)]"
              style={{ backgroundColor: editorialAccent }}
            >
              <span>@{character.id}.spike</span>
              <span className="opacity-60">|</span>
              <span>
                #{jerseyNo} {character.role}
              </span>
              <span className="opacity-60">|</span>
              <span>{heightCm}cm</span>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // RANK A (and B/C): Vibrant Graphic Pop Anime Style
  // =========================================================================
  const popBgA = rarity === 'A' ? primaryColor : bgFrom;
  const popBgB = rarity === 'A' ? secondaryColor : bgTo;
  return (
    <div
      data-testid="splash-graphic-pop-a"
      className={`relative h-full w-full overflow-hidden select-none ${className}`}
      style={{
        background: `linear-gradient(122deg, #FFF8EC 0%, #FFF8EC 46%, ${popBgA} 46.3%, ${popBgB} 100%)`,
      }}
    >
      {/* Halftone dot graphic texture */}
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage: 'radial-gradient(#1E293B 1.25px, transparent 1.25px)',
          backgroundSize: '14px 14px',
        }}
      />

      {/* Club arena tinted inside right graphic block */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ clipPath: 'polygon(46% 0%, 100% 0%, 100% 100%, 34% 100%)' }}
      >
        <img
          src={clubBgSrc}
          alt=""
          draggable={false}
          className="h-full w-full object-cover opacity-22 mix-blend-multiply"
        />
      </div>

      {/* Diagonal comic divider ribbons */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(118deg, transparent 43.2%, #1E293B 43.4%, #1E293B 44.3%, #FFD447 44.5%, #FFD447 46%, transparent 46.2%)',
        }}
      />

      {/* Oversized background name echo */}
      {showBuiltInTypography && (
        <div className="pointer-events-none absolute top-10 left-4 z-[2] font-anton text-[clamp(4rem,10vw,8rem)] leading-none tracking-wider text-[#1E293B] uppercase italic opacity-[0.08]">
          {character.name}
        </div>
      )}

      {/* Left-Side Pop Typography + Micro-UI Sticker Cards */}
      {showBuiltInTypography && (
        <div className="pointer-events-none absolute inset-y-0 left-0 z-[8] flex w-[48%] flex-col justify-between px-4 pt-14 pb-16 sm:px-7 sm:pt-16 sm:pb-20">
          <div>
            <div className="inline-flex items-center gap-1.5 -skew-x-12 border-2 border-[#1E293B] bg-[#FFD447] px-2.5 py-0.5 text-[10px] font-black tracking-widest text-[#1E293B] uppercase shadow-[3px_3px_0_#1E293B]">
              <span className="skew-x-12">SKYLINE SPIKE · HẠNG {rarity}</span>
            </div>

            <h2
              className="font-anton mt-3 text-4xl leading-none tracking-tight text-[#172236] uppercase italic sm:text-6xl"
              style={{ textShadow: `4px 4px 0 ${popBgA}55` }}
            >
              {character.name}
            </h2>

            {/* Micro-UI Catchphrase Sticker */}
            <div className="mt-3 max-w-xs -rotate-1 border-2 border-[#1E293B] bg-white px-3 py-1.5 text-xs font-extrabold text-[#1E293B] shadow-[4px_4px_0_#1E293B] sm:text-sm">
              “{catchphrase}”
            </div>

            {/* Graphic Micro-UI Stat Chips */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <div className="border-2 border-[#1E293B] bg-[#1E293B] px-2.5 py-1 text-white shadow-[3px_3px_0_#FFD447]">
                <div className="font-mono-num text-sm leading-none font-black sm:text-base">
                  {heightCm}cm
                </div>
                <div className="text-[8px] font-bold tracking-widest text-[#FFD447] uppercase">
                  HEIGHT
                </div>
              </div>
              <div className="border-2 border-[#1E293B] bg-white px-2.5 py-1 text-[#1E293B] shadow-[3px_3px_0_#1E293B]">
                <div className="font-mono-num text-sm leading-none font-black sm:text-base">
                  #{jerseyNo}
                </div>
                <div className="text-[8px] font-bold tracking-widest text-[#475569] uppercase">
                  JERSEY
                </div>
              </div>
              <div
                className="border-2 border-[#1E293B] px-2.5 py-1 text-white shadow-[3px_3px_0_#1E293B]"
                style={{ backgroundColor: popBgA }}
              >
                <div className="font-display text-sm leading-none font-black sm:text-base">
                  {character.role}
                </div>
                <div className="text-[8px] font-bold tracking-widest text-white/90 uppercase">
                  {ROLE_LABELS[character.role]}
                </div>
              </div>
            </div>
          </div>

          <div className="inline-flex w-fit items-center gap-2 border-2 border-[#1E293B] bg-white/95 px-3 py-1 text-[10px] font-black tracking-wider text-[#1E293B] uppercase shadow-[3px_3px_0_#1E293B]">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: popBgA }} />
            <span>{character.schoolName ?? 'CLB Hinatazaka'}</span>
          </div>
        </div>
      )}

      {/* Top-Right Comic Rank Badge */}
      <div className="pointer-events-none absolute top-14 right-4 z-[8] text-right sm:top-16 sm:right-6">
        <div className="inline-flex -skew-x-6 flex-col items-center border-2 border-[#1E293B] bg-[#FFD447] px-3.5 py-1 text-[#1E293B] shadow-[4px_4px_0_#1E293B]">
          <span className="font-anton text-3xl leading-none italic sm:text-5xl">{rarity}</span>
          <span className="font-mono-num text-[9px] font-black tracking-[0.22em] uppercase">
            RANK
          </span>
        </div>
      </div>

      {/* Full-body cutout figure popped cleanly on center-right */}
      {cutoutSrc && (
        <div className="pointer-events-none absolute inset-y-0 left-[34%] right-[8%] z-[6] flex items-end justify-center pt-2">
          <img
            src={cutoutSrc}
            alt={character.name}
            draggable={false}
            className="max-h-[96%] w-auto object-contain object-bottom drop-shadow-[0_14px_24px_rgba(15,23,42,0.45)]"
          />
        </div>
      )}
    </div>
  );
}

interface GachaRevealStageProps {
  batch: GachaPullBatchResult;
  audio: GachaRevealAudio;
  muted: boolean;
  onToggleMute: () => void;
  onSilenceDuckAudio?: (active: boolean) => void;
  isPreviewMode?: boolean;
  debugEnabled?: boolean;
  showDebugBar?: boolean;
  onToggleDebugBar?: () => void;
  debugLayers: RevealDebugLayers;
  onToggleDebugLayer: (layer: keyof RevealDebugLayers) => void;
  onPreviewRarity?: (rarity: CharacterRarity) => void;
  onReplayCurrent?: () => void;
  onPullAgain: (count: 1 | 10) => void;
  canAfford1: boolean;
  canAfford10: boolean;
  costLabel1: string;
  costLabel10: string;
  onOpenCollection: (charId?: string) => void;
  onClose: () => void;
}

type RevealStagePhase = 'impact' | 'reveal' | 'summary';

function GachaRevealStage({
  batch,
  audio,
  muted,
  onToggleMute,
  onSilenceDuckAudio,
  isPreviewMode = false,
  debugLayers,
  onPullAgain,
  canAfford10,
  costLabel10,
  onOpenCollection,
  onClose,
}: GachaRevealStageProps) {
  // On 10x pulls: skip C & B cards completely -> explode straight into A / S / S+ / SS banners!
  const revealQueue = useMemo<GachaPullResultItem[]>(
    () => filterHighTierRevealQueue(batch),
    [batch]
  );

  // Highest-rarity character drives the contract flame color & vortex silhouette
  const leadHighItem = useMemo<GachaPullResultItem>(() => {
    const rankScore: Record<CharacterRarity, number> = { C: 0, B: 1, A: 2, S: 3, 'S+': 4, SS: 5 };
    let best = batch.results[0];
    for (const r of batch.results) {
      if (rankScore[r.rarity] > rankScore[best.rarity] || (r.rarity === best.rarity && r.isFeatured)) {
        best = r;
      }
    }
    return best;
  }, [batch]);

  const [stage, setStage] = useState<RevealStagePhase>('impact');
  const [revealIndex, setRevealIndex] = useState<number>(0);
  const [infoLineStep, setInfoLineStep] = useState<number>(0);
  const [starsVisible, setStarsVisible] = useState<number>(0);
  const [contractCaption, setContractCaption] = useState<string>('Đang ký hợp đồng chiêu mộ...');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef(createInitialRig(0));
  const impactSpikerRigRef = useRef(createInitialRig(0));
  const fxStateRef = useRef(new GachaRevealCanvasState());

  const stageTimeRef = useRef<number>(0);
  const stageRef = useRef<RevealStagePhase>(stage);
  const revealIndexRef = useRef<number>(revealIndex);
  const infoLineStepRef = useRef<number>(0);
  const starsVisibleRef = useRef<number>(0);
  const captionRef = useRef<string>('Đang ký hợp đồng chiêu mộ...');
  const debugLayersRef = useRef<RevealDebugLayers>(debugLayers);

  stageRef.current = stage;
  revealIndexRef.current = revealIndex;
  debugLayersRef.current = debugLayers;

  const currentItem: GachaPullResultItem | null =
    revealQueue[revealIndex] ?? batch.results[0] ?? null;

  const enterPostImpactStage = useCallback(() => {
    onSilenceDuckAudio?.(false);
    if (revealQueue.length > 0) {
      setRevealIndex(0);
      setStage('reveal');
    } else {
      setStage('summary');
    }
  }, [revealQueue.length, onSilenceDuckAudio]);

  // Reset entire animation whenever a new pull batch arrives
  useEffect(() => {
    audio.stopAll();
    onSilenceDuckAudio?.(false);
    fxStateRef.current.resetForStage();
    stageTimeRef.current = 0;
    infoLineStepRef.current = 0;
    starsVisibleRef.current = 0;
    captionRef.current = 'Đang ký hợp đồng chiêu mộ...';
    setContractCaption('Đang ký hợp đồng chiêu mộ...');
    setInfoLineStep(0);
    setStarsVisible(0);
    setRevealIndex(0);
    setStage('impact');
    rigRef.current = createInitialRig(0);
    impactSpikerRigRef.current = createInitialRig(0);
  }, [batch, audio, onSilenceDuckAudio]);

  // Reset per-stage timers & trigger entrance squash on reveal
  useEffect(() => {
    fxStateRef.current.resetForStage();
    stageTimeRef.current = 0;
    if (stage === 'reveal') {
      const item = revealQueue[revealIndex] ?? batch.results[0];
      const rCfg = REVEAL_CONFIG.rarities[item?.rarity ?? 'A'].reveal;
      infoLineStepRef.current = rCfg.immediateInfo ? 3 : 0;
      starsVisibleRef.current = 0;
      setInfoLineStep(infoLineStepRef.current);
      setStarsVisible(0);
      rigRef.current = createInitialRig(0);
      triggerSquash(rigRef.current, 0.86, 1.15);
    } else if (stage === 'summary') {
      audio.stopAll();
      onSilenceDuckAudio?.(false);
    }
  }, [stage, revealIndex, revealQueue, batch.results, audio, onSilenceDuckAudio]);

  useEffect(() => {
    return () => {
      audio.stopAll();
      onSilenceDuckAudio?.(false);
    };
  }, [audio, onSilenceDuckAudio]);

  const handleSkipToSummary = useCallback(() => {
    audio.stopAll();
    onSilenceDuckAudio?.(false);
    setStage('summary');
  }, [audio, onSilenceDuckAudio]);

  const handleAdvance = useCallback(() => {
    if (stageRef.current === 'impact') {
      audio.stopAll();
      enterPostImpactStage();
      return;
    }
    if (stageRef.current === 'reveal') {
      audio.stopAll();
      if (revealIndexRef.current + 1 < revealQueue.length) {
        setRevealIndex((i) => i + 1);
      } else {
        setStage('summary');
      }
    }
  }, [audio, enterPostImpactStage, revealQueue.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (stageRef.current === 'summary') return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        handleAdvance();
      } else if (e.code === 'Escape') {
        e.preventDefault();
        handleSkipToSummary();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleAdvance, handleSkipToSummary]);

  // 60fps Canvas 2D Reveal Animation Loop (Contract Signing -> Burn -> Vortex -> Reveal)
  useEffect(() => {
    if (stage === 'summary') return;

    let rafId = 0;
    let last = performance.now();

    const frame = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;

      const fxState = fxStateRef.current;
      const curStage = stageRef.current;
      const highestRarity = batch.highestRarity;
      const contractDur = getContractImpactDurationSec(highestRarity);

      stageTimeRef.current += rawDt;
      const t = stageTimeRef.current;
      fxState.update(rawDt);

      if (curStage === 'impact' && t >= contractDur) {
        enterPostImpactStage();
      }

      const wrap = wrapRef.current;
      const canvas = canvasRef.current;
      if (wrap && canvas) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const cssW = Math.max(320, wrap.clientWidth);
        const cssH = Math.max(200, wrap.clientHeight);
        const targetW = Math.round(cssW * dpr);
        const targetH = Math.round(cssH * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);

          if (fxState.shakeTimeLeft > 0 && fxState.shakeDuration > 0) {
            const decay = fxState.shakeTimeLeft / fxState.shakeDuration;
            const amp = fxState.shakeAmp * decay;
            ctx.translate((Math.random() - 0.5) * 2 * amp, (Math.random() - 0.5) * 2 * amp);
          }

          if (curStage === 'impact') {
            updatePreviewRig(
              impactSpikerRigRef.current,
              'spike_swing',
              rawDt,
              t * 3.2,
              30,
              -90,
              1,
              'determined'
            );
            const res = renderContractPullImpact(
              ctx,
              cssW,
              cssH,
              t,
              highestRarity,
              leadHighItem.character,
              impactSpikerRigRef.current,
              fxState,
              {
                onPenSign: () => audio.playContractPenSign(),
                onStampSlam: () => audio.playContractStampSlam(),
                onFlameIgnite: () => audio.playContractFlameIgnite(highestRarity),
              }
            );
            if (res.phaseLabel !== captionRef.current) {
              captionRef.current = res.phaseLabel;
              setContractCaption(res.phaseLabel);
            }
          } else if (curStage === 'reveal') {
            const activeItem = revealQueue[revealIndexRef.current] ?? batch.results[0];
            if (activeItem) {
              const activeRarity = activeItem.rarity;
              const cfg = REVEAL_CONFIG.rarities[activeRarity];
              const pal = cfg.palette;
              const rCfg = cfg.reveal;

              const bg = ctx.createLinearGradient(0, 0, 0, cssH);
              bg.addColorStop(0, pal.bgTop);
              bg.addColorStop(1, pal.bgBottom);
              ctx.fillStyle = bg;
              ctx.fillRect(0, 0, cssW, cssH);

              const pose: PoseName = getRevealPoseForRarity(activeRarity);
              const aura = activeRarity === 'S+' || activeRarity === 'SS' ? 1.0 : activeRarity === 'S' ? 0.78 : 0.35;
              updatePreviewRig(rigRef.current, pose, rawDt, t * 1.5, 0, 0, aura, 'happy');

              if (!fxState.revealChimeFired && t >= 0.02) {
                fxState.revealChimeFired = true;
                const charMeta = getCharacterById(activeItem.characterId);
                audio.playRevealChime(activeRarity, activeItem.characterId, charMeta.role);
              }

              const nextInfoStep = rCfg.immediateInfo
                ? 3
                : Math.min(
                    3,
                    Math.floor(
                      (t - rCfg.silhouetteDurationSec * 0.65) / Math.max(0.05, rCfg.infoStaggerSec)
                    ) + 1
                  );
              if (nextInfoStep > infoLineStepRef.current) {
                infoLineStepRef.current = nextInfoStep;
                setInfoLineStep(nextInfoStep);
              }

              const nextStars =
                t < rCfg.starStartSec
                  ? 0
                  : Math.min(
                      rCfg.starCount,
                      Math.floor((t - rCfg.starStartSec) / Math.max(0.04, rCfg.starIntervalSec)) + 1
                    );
              if (nextStars > starsVisibleRef.current) {
                for (let sIdx = starsVisibleRef.current; sIdx < nextStars; sIdx++) {
                  audio.playStarTing(sIdx);
                }
                starsVisibleRef.current = nextStars;
                setStarsVisible(nextStars);
              }

              const cx = cssW * 0.5;
              const pedestalY = cssH * 0.69;
              const haloCenterY = cssH * 0.43;
              const layers = debugLayersRef.current;
              const silDur = rCfg.silhouetteDurationSec;
              const flashDur = rCfg.flashDurationSec;
              const inSilhouette = layers.silhouette && t < silDur;

              if (layers.halo) {
                const sunSprite = getSunburstSprite(activeRarity);
                if (sunSprite) {
                  const sunSize = Math.max(cssW, cssH) * 1.25;
                  ctx.save();
                  ctx.globalCompositeOperation = 'lighter';
                  ctx.globalAlpha = inSilhouette ? 0.4 : 0.75;
                  ctx.translate(cx, haloCenterY);
                  ctx.rotate(t * rCfg.rayRotSpeed);
                  ctx.drawImage(sunSprite, -sunSize * 0.5, -sunSize * 0.5, sunSize, sunSize);
                  ctx.restore();
                }
                const haloOrb = getGlowOrbSprite(pal.glow);
                if (haloOrb) {
                  const haloSize = cssH * 0.8;
                  ctx.save();
                  ctx.globalCompositeOperation = 'lighter';
                  ctx.globalAlpha = 0.52;
                  ctx.drawImage(haloOrb, cx - haloSize * 0.5, haloCenterY - haloSize * 0.5, haloSize, haloSize);
                  ctx.restore();
                }
              }

              const snapTwoFrames =
                layers.flash && rCfg.flashAlpha > 0 && t >= silDur && t < silDur + 0.032;
              drawRevealCharacterWithSilhouette(
                ctx,
                rigRef.current,
                activeItem.character,
                cx,
                pedestalY,
                (cssH / 252) * 1.12,
                1,
                inSilhouette ? 1 : 0,
                snapTwoFrames ? 0.45 : 0,
                pal.trail
              );

              renderParticles(ctx, fxState);

              const flashElapsed = t - (layers.silhouette ? silDur : 0);
              if (
                layers.flash &&
                rCfg.flashAlpha > 0 &&
                flashDur > 0 &&
                flashElapsed >= 0 &&
                flashElapsed < flashDur
              ) {
                const u = flashElapsed / flashDur;
                const f = u < 0.28 ? 1 : Math.pow(Math.max(0, 1 - (u - 0.28) / 0.72), 1.4);
                ctx.fillStyle = '#FFFFFF';
                ctx.globalAlpha = f * rCfg.flashAlpha;
                ctx.fillRect(0, 0, cssW, cssH);
                ctx.globalAlpha = 1;
              }
            }
          }

          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [stage, batch, revealQueue, leadHighItem, audio, enterPostImpactStage]);

  if (stage === 'summary') {
    return (
      <GachaTenPullGrid
        batch={batch}
        onInspectCharacter={(char) => onOpenCollection(char.id)}
        onClose={onClose}
        onPullAgain={!isPreviewMode ? () => onPullAgain(10) : undefined}
        pullAgainLabel={`QUAY TIẾP X10 · ${costLabel10}`}
        canPullAgain={canAfford10}
      />
    );
  }

  const activeRarityMeta = currentItem ? RARITY_META[currentItem.rarity] : RARITY_META.A;
  const activeRevealCfg = currentItem
    ? REVEAL_CONFIG.rarities[currentItem.rarity].reveal
    : REVEAL_CONFIG.rarities.A.reveal;
  const maxStars = activeRevealCfg.starCount;
  const contractPal = getContractFlamePalette(batch.highestRarity);

  return (
    <div
      className="pointer-events-auto absolute inset-0 z-30 flex flex-col justify-between overflow-hidden select-none"
      onClick={handleAdvance}
      role="dialog"
      aria-modal="true"
      aria-label="Hiệu ứng ký hợp đồng chiêu mộ Skyline Spike"
    >
      <div ref={wrapRef} className="absolute inset-0">
        <canvas ref={canvasRef} className="block h-full w-full" />
      </div>

      {/* Full-Screen Editorial (S) / Graphic Pop (A) / Dedicated (S+/SS) Splash Banner */}
      {stage === 'reveal' && currentItem && (
        <div
          data-testid="gacha-reveal-splash-banner"
          className={`pointer-events-none absolute inset-0 z-[5] transition-all duration-300 ease-out ${
            infoLineStep >= 1 || !debugLayers.silhouette
              ? 'scale-100 opacity-100'
              : 'scale-105 opacity-0'
          }`}
        >
          <CharacterGachaSplashBanner
            character={currentItem.character}
            accentPrimary={activeRarityMeta.cardAccent}
            accentSecondary={activeRarityMeta.borderColor}
            showBuiltInTypography={true}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(10,15,28,0.28) 0%, rgba(10,15,28,0) 16%, rgba(10,15,28,0) 80%, rgba(10,15,28,0.58) 100%)',
            }}
          />
        </div>
      )}

      {/* Top Bar: Progress, Mute Toggle & Skip */}
      <div className="relative z-10 flex flex-col gap-2 px-4 py-3 sm:px-5">
        <div className="flex items-center justify-between gap-2">
          <div className="font-mono-num border-2 border-white/25 bg-[var(--ui-ink)]/90 px-3 py-1 text-[12px] font-black text-[var(--ui-accent)]">
            {stage === 'impact'
              ? contractPal.label
              : `Hồ sơ nổi bật ${revealIndex + 1} / ${revealQueue.length}`}
          </div>

          <div className="flex items-center gap-2">
            <MangaButton
              variant="dark"
              size="xs"
              shadow="none"
              aria-label={muted ? 'Bật âm thanh chiêu mộ' : 'Tắt âm thanh chiêu mộ'}
              onClick={(e) => {
                e.stopPropagation();
                onToggleMute();
              }}
            >
              {muted ? 'Tắt tiếng' : 'Âm thanh'}
            </MangaButton>
            <MangaButton
              variant="white"
              size="xs"
              shadow="xs"
              onClick={(e) => {
                e.stopPropagation();
                handleSkipToSummary();
              }}
            >
              Bỏ qua (Skip)
            </MangaButton>
          </div>
        </div>
      </div>

      {/* Bottom Info Bar */}
      <div className="relative z-10 flex flex-col items-center px-4 pb-3 text-center">
        {stage === 'reveal' && currentItem ? (
          <div className="flex flex-wrap items-center justify-center gap-2 border-2 border-[var(--ui-accent)] bg-[var(--ui-ink)]/92 px-4 py-2 text-white ui-shadow-md">
            <div
              className="flex items-center gap-0.5 text-sm leading-none"
              aria-label={`${maxStars} sao`}
            >
              {Array.from({ length: maxStars }, (_, i) => {
                const shown = i < starsVisible;
                return (
                  <span
                    key={i}
                    className={`inline-block transition-all duration-200 ${
                      shown
                        ? 'scale-100 text-[var(--ui-accent)] opacity-100'
                        : 'scale-50 text-white/20 opacity-30'
                    }`}
                  >
                    ★
                  </span>
                );
              })}
            </div>

            {currentItem.isNew ? (
              <MangaTag variant="yellow" size="xs" className="animate-pulse">
                CẦU THỦ MỚI!
              </MangaTag>
            ) : (
              <MangaTag variant="primary" mono size="xs">
                +{currentItem.fragmentsGained} Mảnh {currentItem.rarity}
              </MangaTag>
            )}

            {(currentItem.bonusFragmentsGranted ?? 0) > 0 && (
              <MangaTag variant="equipped" mono size="xs">
                +{currentItem.bonusFragmentsGranted} M.{currentItem.bonusFragmentTier ?? 'S'} (Vé)
              </MangaTag>
            )}

            <span className="font-anton text-[18px] leading-none tracking-wide text-white uppercase">
              {currentItem.character.name}
            </span>

            <MangaTag variant="rarity" rarity={currentItem.rarity} size="xs">
              {activeRarityMeta.label} · {ROLE_LABELS[currentItem.character.role]}
            </MangaTag>

            <span className="hidden text-[11px] font-bold text-[var(--ui-accent)] sm:inline">
              · {currentItem.character.title}
            </span>

            <span className="text-[10px] font-semibold text-white/70">
              — Chạm hoặc Space để tiếp tục
            </span>
          </div>
        ) : (
          <p className="border-2 border-white/25 bg-[var(--ui-ink)]/90 px-3.5 py-1.5 text-[12px] font-bold text-white/95">
            {contractCaption} · Chạm hoặc Space để mở ngay
          </p>
        )}
      </div>
    </div>
  );
}

export function RecruitOverlay({
  save,
  onExecutePull,
  onSelectBannerFeatured,
  onOpenCollection,
  onBack,
  initialMuted = false,
  onToggleMuted,
  onSilenceDuckAudio,
  externalPreviewBatch = null,
  onClearExternalPreview,
  debugLayers: externalDebugLayers,
}: RecruitOverlayProps) {
  const [selectedBannerId, setSelectedBannerId] = useState<GachaBannerId>('thunder_nishikawa');
  const [showcaseCharId, setShowcaseCharId] = useState<string>('nishikawa');
  const [infoModal, setInfoModal] = useState<'none' | 'rates' | 'history'>('none');
  const [drawerChar, setDrawerChar] = useState<CharacterData | null>(null);
  const [activeBatch, setActiveBatch] = useState<GachaPullBatchResult | null>(null);
  const [isActivePreview, setIsActivePreview] = useState<boolean>(false);
  const [toastError, setToastError] = useState<string | null>(null);
  const [revealMuted, setRevealMuted] = useState<boolean>(initialMuted);

  const activeDebugLayers = externalDebugLayers ?? DEFAULT_REVEAL_DEBUG_LAYERS;

  const audioRef = useRef<GachaRevealAudio | null>(null);
  if (!audioRef.current) {
    audioRef.current = new GachaRevealAudio();
  }

  useEffect(() => {
    setRevealMuted(initialMuted);
    audioRef.current?.setMuted(initialMuted);
  }, [initialMuted]);

  useEffect(() => {
    return () => {
      audioRef.current?.dispose();
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (externalPreviewBatch) {
      audioRef.current?.unlock();
      setActiveBatch(externalPreviewBatch);
      setIsActivePreview(true);
    }
  }, [externalPreviewBatch]);

  const banner = useMemo(() => getGachaBanner(selectedBannerId), [selectedBannerId]);
  const rawBannerPity = useMemo(
    () => getBannerPityProgress(save, selectedBannerId),
    [save, selectedBannerId]
  );
  const bannerPity = useMemo(
    () => ({
      pullsSinceAPlus: Number(rawBannerPity.pullsSinceAPlus) || 0,
      pullsSinceS: Number(rawBannerPity.pullsSinceS) || 0,
      pullsSinceSPlus: Number(rawBannerPity.pullsSinceSPlus) || 0,
      pullsSinceSS: Number(rawBannerPity.pullsSinceSS) || 0,
      totalPulls: Number(rawBannerPity.totalPulls) || 0,
      selectedFeaturedId: rawBannerPity.selectedFeaturedId,
      guaranteedFeatured: Boolean(rawBannerPity.guaranteedFeatured),
    }),
    [rawBannerPity]
  );

  useEffect(() => {
    const initialShowcase = bannerPity.selectedFeaturedId ?? banner.showcaseId;
    setShowcaseCharId(initialShowcase);
    setToastError(null);
  }, [banner, bannerPity.selectedFeaturedId]);

  const showcaseChar = useMemo(() => getCharacterById(showcaseCharId), [showcaseCharId]);
  void ARCHETYPE_META;

  const cost1 = useMemo(() => computePullCost(save, selectedBannerId, 1), [save, selectedBannerId]);
  const cost10 = useMemo(() => computePullCost(save, selectedBannerId, 10), [save, selectedBannerId]);

  const handlePull = useCallback(
    (count: 1 | 10) => {
      audioRef.current?.unlock();
      setToastError(null);
      const batch = onExecutePull(selectedBannerId, count);
      if (!batch.ok) {
        playGlobalUiSfx('error');
        setToastError(batch.error ?? 'Không đủ tài nguyên để chiêu mộ');
        return;
      }
      setIsActivePreview(false);
      setActiveBatch(batch);
    },
    [onExecutePull, selectedBannerId]
  );

  const handleToggleRevealMute = useCallback(() => {
    setRevealMuted((prev) => {
      const next = !prev;
      audioRef.current?.setMuted(next);
      onToggleMuted?.(next);
      return next;
    });
  }, [onToggleMuted]);

  const pity = save.gachaPity;

  return (
    <div className="pointer-events-auto fixed inset-0 z-40 h-screen w-screen overflow-hidden bg-slate-950">
      <GachaMainStage
        save={save}
        banner={banner}
        bannerPity={bannerPity}
        showcaseChar={showcaseChar}
        selectedBannerId={selectedBannerId}
        cost1={cost1}
        cost10={cost10}
        toastError={toastError}
        splashStageNode={
          <CharacterGachaSplashBanner
            character={showcaseChar}
            accentPrimary={banner.accentPrimary}
            accentSecondary={banner.accentSecondary}
            backdropFrom={banner.backdropFrom}
            backdropTo={banner.backdropTo}
            showBuiltInTypography={false}
          />
        }
        onSelectBanner={(bid) => {
          setSelectedBannerId(bid);
          setToastError(null);
        }}
        onSelectShowcaseChar={(cid) => setShowcaseCharId(cid)}
        onSelectBannerFeatured={onSelectBannerFeatured}
        onOpenDrawer={(ch) => setDrawerChar(ch)}
        onOpenModal={(mode) => setInfoModal(mode)}
        onOpenCollection={onOpenCollection}
        onPull={handlePull}
        onBack={onBack}
      />

      <GachaCharacterDrawer
        character={drawerChar}
        owned={drawerChar ? save.unlockedCharacterIds.includes(drawerChar.id) : false}
        onClose={() => setDrawerChar(null)}
        onOpenCollection={(cid) => {
          setDrawerChar(null);
          onOpenCollection(cid);
        }}
      />

      {infoModal !== 'none' && (
        <GachaHistoryModal
          mode={infoModal}
          activeBanner={banner}
          history={pity.history}
          onClose={() => setInfoModal('none')}
          onSwitchMode={(m) => setInfoModal(m)}
        />
      )}

      {activeBatch && audioRef.current && (
        <GachaRevealStage
          batch={activeBatch}
          audio={audioRef.current}
          muted={revealMuted}
          onToggleMute={handleToggleRevealMute}
          onSilenceDuckAudio={onSilenceDuckAudio}
          isPreviewMode={isActivePreview}
          debugLayers={activeDebugLayers}
          onToggleDebugLayer={() => {}}
          onPullAgain={(cnt) => handlePull(cnt)}
          canAfford1={cost1.canAfford}
          canAfford10={cost10.canAfford}
          costLabel1={cost1.summaryLabel}
          costLabel10={cost10.summaryLabel}
          onOpenCollection={(charId) => {
            audioRef.current?.stopAll();
            setActiveBatch(null);
            setIsActivePreview(false);
            onClearExternalPreview?.();
            onOpenCollection(charId);
          }}
          onClose={() => {
            audioRef.current?.stopAll();
            setActiveBatch(null);
            setIsActivePreview(false);
            onClearExternalPreview?.();
          }}
        />
      )}
    </div>
  );
}
