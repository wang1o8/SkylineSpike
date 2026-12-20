import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  BookOpen,
  CheckSquare,
  ChevronsUpDown,
  CircleDollarSign,
  Download,
  Gem,
  Globe,
  GraduationCap,
  Layers,
  Mail,
  Maximize2,
  Minimize2,
  Settings,
  Store,
  Target,
  Ticket,
  TrendingUp,
  Trophy,
  User,
  Users,
  Zap,
} from 'lucide-react';
import { RARITY_META, getCharacterById } from '../game/characters';
import { countClaimableMissions, type ClubShopItemId, type PurchaseShopOptions } from '../game/clubHub';
import {
  getSelectableCourtThemes,
  type CourtSkinId,
  type CourtThemeId,
} from '../game/courtThemes';
import {
  PITY_THRESHOLDS,
  getBannerPityProgress,
  getGachaBanner,
} from '../game/gacha';
import { ALL_STORY_MATCHES, TRAINING_DRILLS } from '../game/modes';
import { expRequiredForLevel, type SaveData } from '../game/progression';
import {
  GAME_EVENTS,
  countClaimableAchievements,
  countClaimableEvents,
  getTitleLabelById,
  type GameEventDef,
} from '../game/progressionEvents';
import { getClaimableRankTiers, getRankTierForMmr } from '../game/ranked';
import type {
  BallSkinId,
  CharacterRarity,
  CharacterVisualStyleId,
  Difficulty,
  PlayerRole,
  ShoeCosmeticId,
  VfxPackId,
} from '../game/types';
import { CharacterPortrait } from './CharacterPortrait';
import { ClubHubDrawer, type ClubHubTab } from './ClubHubDrawer';
import { LobbyCharacterFigure } from './LobbyCharacterFigure';
import { PwaInstallGuideModal, detectStandalonePwa } from './PwaInstallHint';

interface TitleOverlayProps {
  difficulty: Difficulty;
  selectedCharacterId: string;
  save: SaveData;
  isTouchDevice?: boolean;
  canInstallPwa?: boolean;
  onInstallPwa?: () => void;
  onSelectDifficulty: (diff: Difficulty) => void;
  onCycleCaptain: (nextCharId: string) => void;
  onClaimMission: (missionId: string) => { claimed: boolean; reason?: string };
  onClaimAchievement: (achievementId: string) => {
    claimed: boolean;
    unlockedTitleLabel?: string;
    reason?: string;
  };
  onEquipTitle: (titleId: string | null) => { equipped: boolean; reason?: string };
  onPurchaseShopItem: (
    itemId: ClubShopItemId,
    options?: PurchaseShopOptions
  ) => { purchased: boolean; message: string };
  onExchangeFragments: (
    fromTier: 'C' | 'B' | 'A' | 'S',
    count?: number
  ) => { exchanged: boolean; message: string };
  onEquipBallSkin: (skinId: BallSkinId) => void;
  onEquipShoe: (shoeId: ShoeCosmeticId) => void;
  onEquipVfxPack?: (vfxPackId: VfxPackId) => void;
  onEquipCharStyle?: (charStyleId: CharacterVisualStyleId) => void;
  onPurchaseCourtSkin?: (skinId: CourtSkinId) => { purchased: boolean; message: string };
  onEquipCourtSkin?: (skinId: CourtSkinId | null) => { equipped: boolean; message: string };
  onToggleOverrideStoryCourtWithSkin?: (enabled: boolean) => void;
  selectedCourtTheme?: CourtThemeId | null;
  onSelectCourtTheme?: (themeId: CourtThemeId | null) => void;
  onPlayQuick: () => void;
  onOpenOnline: () => void;
  onOpenStory: () => void;
  onOpenTournament: () => void;
  onOpenTraining: () => void;
  onStartTutorial?: () => void;
  onOpenRecruit: () => void;
  onOpenCollection: () => void;
  onOpenCharacters: () => void;
  onOpenTeam: () => void;
  onOpenSettings: () => void;
  cloudUsername?: string | null;
  unclaimedMailCount?: number;
  hasDebugFeature?: boolean;
  onOpenAuth?: () => void;
  onOpenMailbox?: () => void;
  onDownloadSave?: () => { ok: boolean; message: string } | void;
  isFullscreen?: boolean;
  fullscreenSupported?: boolean;
  onToggleFullscreen?: () => void;
}

const DIFFICULTIES: Array<{ id: Difficulty; label: string }> = [
  { id: 'easy', label: 'Dễ' },
  { id: 'normal', label: 'Vừa' },
  { id: 'hard', label: 'Khó' },
];

const ROLE_LABELS: Record<PlayerRole, string> = {
  WS: 'Chủ công',
  S: 'Chuyền hai',
  MB: 'Phụ công',
};

const RARITY_BADGE_CLASS: Record<CharacterRarity, string> = {
  C: 'ui-rarity-c',
  B: 'ui-rarity-b',
  A: 'ui-rarity-a',
  S: 'ui-rarity-s',
  'S+': 'ui-rarity-s-plus',
  SS: 'ui-rarity-s-plus',
};

const EVENT_SHORT_LABELS: Record<string, string> = {
  evt_kurogane_rivalry: 'Đại Chiến Kurogane',
  evt_starlight_recruit: 'Chiêu Mộ Tinh Tú',
  evt_autumn_cup: 'Cúp Mùa Thu',
  evt_perfect_clinic: 'Trại Huấn Luyện',
};

function formatCompactNumber(value: number): string {
  return value.toLocaleString('vi-VN');
}

export function TitleOverlay({
  difficulty,
  selectedCharacterId,
  save,
  canInstallPwa = false,
  onInstallPwa,
  onSelectDifficulty,
  onCycleCaptain,
  onClaimMission,
  onClaimAchievement,
  onEquipTitle,
  onPurchaseShopItem,
  onExchangeFragments,
  onEquipBallSkin,
  onEquipShoe,
  onEquipVfxPack,
  onEquipCharStyle,
  onPurchaseCourtSkin,
  onEquipCourtSkin,
  onToggleOverrideStoryCourtWithSkin,
  selectedCourtTheme = null,
  onSelectCourtTheme,
  onPlayQuick,
  onOpenOnline,
  onOpenStory,
  onOpenTournament,
  onOpenTraining,
  onStartTutorial,
  onOpenRecruit,
  onOpenCollection,
  onOpenCharacters,
  onOpenTeam,
  onOpenSettings,
  cloudUsername = null,
  unclaimedMailCount = 0,
  onOpenAuth,
  onOpenMailbox,
  onDownloadSave,
  isFullscreen = false,
  fullscreenSupported = false,
  onToggleFullscreen,
}: TitleOverlayProps) {
  const [hubDrawer, setHubDrawer] = useState<'none' | ClubHubTab>('none');
  const [topToast, setTopToast] = useState<string | null>(null);
  const [showPwaGuideModal, setShowPwaGuideModal] = useState(false);

  useEffect(() => {
    if (!topToast) return;
    const t = setTimeout(() => setTopToast(null), 2600);
    return () => clearTimeout(t);
  }, [topToast]);

  const handleDownloadClick = () => {
    if (detectStandalonePwa()) {
      setTopToast('Ứng dụng Skyline Spike (PWA) đã được cài đặt trên máy!');
      return;
    }
    if (canInstallPwa && onInstallPwa) {
      onInstallPwa();
      return;
    }
    setShowPwaGuideModal(true);
  };

  const handleFullscreenClick = () => {
    if (!fullscreenSupported || !onToggleFullscreen) {
      setTopToast('Trình duyệt này không hỗ trợ chế độ toàn màn hình.');
      return;
    }
    onToggleFullscreen();
  };

  const selectedChar = getCharacterById(selectedCharacterId);
  const rarityTier: CharacterRarity = selectedChar.rarity ?? 'A';
  const rarityInfo = RARITY_META[rarityTier];
  const expNeeded = expRequiredForLevel(save.level);
  const expPct = Math.min(100, Math.round((save.exp / Math.max(1, expNeeded)) * 100));
  const claimableMissions = useMemo(() => countClaimableMissions(save), [save]);
  const claimableAchievements = useMemo(() => countClaimableAchievements(save), [save]);
  const claimableEvents = useMemo(() => countClaimableEvents(save), [save]);
  const onlineRankTier = useMemo(() => getRankTierForMmr(save.onlineRank.mmr), [save.onlineRank.mmr]);
  const claimableRankCount = useMemo(
    () => getClaimableRankTiers(save.onlineRank).length,
    [save.onlineRank]
  );
  const equippedTitleLabel = getTitleLabelById(save.equippedTitleId);
  const selectableCourts = useMemo(
    () => getSelectableCourtThemes(save.ownedCourtSkins ?? ['skin_hinatazaka']),
    [save.ownedCourtSkins]
  );

  // Resolve active 3-player lineup in stable orbital order: [Setter(S), Ace(WS), Middle Blocker(MB)]
  const carouselMembers = useMemo(() => {
    const members = save.lineupIds.map((id) => getCharacterById(id));
    const used = new Set<string>();
    const pickByRole = (role: PlayerRole, fallbackIdx: number) => {
      const match = members.find((m) => m.role === role && !used.has(m.id));
      if (match) {
        used.add(match.id);
        return match;
      }
      const fallback = members.find((m) => !used.has(m.id)) ?? members[fallbackIdx] ?? selectedChar;
      used.add(fallback.id);
      return fallback;
    };

    const ws = pickByRole('WS', 0);
    const s = pickByRole('S', 1);
    const mb = pickByRole('MB', 2);
    return [s, ws, mb] as const;
  }, [save.lineupIds, selectedChar]);

  const activeCarouselIdx = useMemo(() => {
    const idx = carouselMembers.findIndex((m) => m.id === selectedCharacterId);
    return idx >= 0 ? idx : 1;
  }, [carouselMembers, selectedCharacterId]);

  const [prevActiveCharId, setPrevActiveCharId] = useState<string>(selectedCharacterId);

  const handleSelectStageCharacter = (nextCharId: string) => {
    if (nextCharId === selectedCharacterId) return;
    setPrevActiveCharId(selectedCharacterId);
    onCycleCaptain(nextCharId);
  };

  // Featured S+ Rate-Up banner info & real pity progress from SaveData
  const featuredBanner = useMemo(() => getGachaBanner('starlight_legends'), []);
  const rawFeaturedBannerPity = useMemo(
    () => getBannerPityProgress(save, featuredBanner.id),
    [save, featuredBanner.id]
  );
  const featuredBannerPity = useMemo(() => ({
    pullsSinceAPlus: Number(rawFeaturedBannerPity.pullsSinceAPlus) || 0,
    pullsSinceS: Number(rawFeaturedBannerPity.pullsSinceS) || 0,
    pullsSinceSPlus: Number(rawFeaturedBannerPity.pullsSinceSPlus) || 0,
    pullsSinceSS: Number(rawFeaturedBannerPity.pullsSinceSS) || 0,
    totalPulls: Number(rawFeaturedBannerPity.totalPulls) || 0,
    selectedFeaturedId: rawFeaturedBannerPity.selectedFeaturedId,
    guaranteedFeatured: Boolean(rawFeaturedBannerPity.guaranteedFeatured),
  }), [rawFeaturedBannerPity]);
  const featuredChar = useMemo(
    () => getCharacterById(featuredBannerPity.selectedFeaturedId ?? featuredBanner.showcaseId),
    [featuredBannerPity.selectedFeaturedId, featuredBanner.showcaseId]
  );
  const pityHard = PITY_THRESHOLDS.S_PLUS_HARD;
  const pityCount = Math.min(pityHard, featuredBannerPity.pullsSinceSPlus);
  const pityPct = Math.min(100, Math.round((pityCount / Math.max(1, pityHard)) * 100));

  const handleCycleStarter = () => {
    const nextMember = carouselMembers[(activeCarouselIdx + 1) % carouselMembers.length];
    handleSelectStageCharacter(nextMember.id);
  };

  const handleEventChipClick = (evt: GameEventDef) => {
    if (evt.type === 'recruitment') {
      onOpenRecruit();
    } else if (evt.type === 'training') {
      onOpenTraining();
    } else {
      onOpenTournament();
    }
  };

  return (
    <div className="pointer-events-auto fixed inset-0 z-20 flex h-dvh w-screen flex-col overflow-hidden ui-manga-grid-bg text-[var(--ui-ink)]">
      {/* 1. TOP BAR (#14101a, crisp #ffd400 bottom border) */}
      <header className="relative z-30 flex h-[max(44px,3.15rem)] shrink-0 items-center justify-between gap-2 border-b-[3px] border-[var(--ui-accent)] bg-[var(--ui-ink)] px-3 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] text-white sm:px-4 short:h-[38px] short:gap-1.5 short:border-b-2 short:px-2">
        {/* Left: Avatar + Level/EXP + SKYLINE SPIKE Emblem */}
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3.5 short:gap-2">
          <button
            type="button"
            data-menu="profile"
            onClick={() => setHubDrawer('profile')}
            aria-label="Mở Hồ sơ và Thành tựu câu lạc bộ"
            className="group flex cursor-pointer items-center gap-2 rounded-sm py-0.5 pr-1.5 text-left transition-opacity hover:opacity-95 active:scale-[0.98] short:gap-1.5 short:pr-1"
          >
            <div className="relative h-8 w-8 shrink-0 overflow-hidden border-2 border-[var(--ui-accent)] bg-[#231d2d] sm:h-9 sm:w-9 short:h-7 short:w-7">
              <CharacterPortrait
                characterId={selectedCharacterId}
                className="h-full w-full rounded-none"
              />
            </div>
            <div className="flex w-[max(84px,5.6rem)] flex-col gap-1 short:w-[74px] short:gap-0.5">
              <div className="flex items-baseline justify-between gap-1 leading-none">
                <span className="font-mono-num text-xs font-extrabold tracking-tight text-white short:text-[11px]">
                  Lv.{save.level}
                </span>
                {claimableAchievements > 0 ? (
                  <span className="font-mono-num bg-[var(--ui-danger)] px-1 text-[10px] font-extrabold text-white">
                    +{claimableAchievements}
                  </span>
                ) : equippedTitleLabel ? (
                  <span className="truncate text-[10px] font-bold text-[var(--ui-accent)]">
                    {equippedTitleLabel}
                  </span>
                ) : (
                  <span className="font-mono-num text-[10px] font-semibold text-white/60">
                    {save.exp}/{expNeeded}
                  </span>
                )}
              </div>
              <div className="h-2 w-full overflow-hidden border border-white/25 bg-[#2d2838]">
                <div
                  className="h-full bg-[var(--ui-accent)] transition-[width] duration-300"
                  style={{ width: `${Math.max(4, expPct)}%` }}
                />
              </div>
            </div>
          </button>

          {/* SKYLINE SPIKE Manga Title Sticker */}
          <div
            className="hidden shrink-0 -skew-x-6 items-center gap-1.5 border-2 border-[var(--ui-ink)] bg-white px-2.5 py-0.5 text-[var(--ui-ink)] shadow-[3px_3px_0_var(--ui-accent)] sm:flex short:px-1.5 short:py-0 short:shadow-[2px_2px_0_var(--ui-accent)]"
            aria-label="Skyline Spike"
          >
            <span className="h-4 w-1.5 shrink-0 bg-[var(--ui-primary)] short:h-3 short:w-1" aria-hidden="true" />
            <span className="font-anton text-base leading-none tracking-wider uppercase sm:text-lg short:text-sm">
              SKYLINE SPIKE
            </span>
          </div>
        </div>

        {/* Right: Resources (Gems, Tickets, Coins) + Account + Mailbox + PWA Install + Fullscreen + Settings */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 short:gap-1">

          <div
            className="font-mono-num flex h-8 items-center gap-1.5 border border-white/20 bg-[#1e1a27] px-2 text-xs font-extrabold text-white sm:h-9 sm:gap-2.5 sm:px-3 short:h-7 short:gap-1 short:px-1.5 short:text-[10.5px]"
            aria-label="Tài nguyên câu lạc bộ"
          >
            <button
              type="button"
              onClick={onOpenRecruit}
              title="Ngọc Tinh Tú"
              className="flex cursor-pointer items-center gap-1 whitespace-nowrap text-white transition-colors hover:text-[#67e8f9]"
            >
              <Gem className="h-3.5 w-3.5 shrink-0 text-[#38bdf8]" aria-hidden="true" />
              <span>{formatCompactNumber(save.gems)}</span>
            </button>

            <span className="h-3.5 w-px bg-white/20" aria-hidden="true" />

            <button
              type="button"
              onClick={onOpenRecruit}
              title="Vé Chiêu Mộ"
              className="flex cursor-pointer items-center gap-1 whitespace-nowrap text-white transition-colors hover:text-[#93c5fd]"
            >
              <Ticket className="h-3.5 w-3.5 shrink-0 text-[#3b82f6]" aria-hidden="true" />
              <span>{formatCompactNumber(save.recruitTickets)}</span>
            </button>

            <span className="h-3.5 w-px bg-white/20" aria-hidden="true" />

            <button
              type="button"
              onClick={onOpenRecruit}
              title="Vé Gacha Đặc Biệt (SS)"
              data-testid="top-special-tickets"
              className="flex cursor-pointer items-center gap-1 whitespace-nowrap text-white transition-colors hover:text-[#fda4af]"
            >
              <span className="inline-flex items-center gap-0.5 border border-[#f59e0b]/70 bg-[#b91c1c] px-1 py-0.5 text-[9px] leading-none font-black tracking-tight text-[#fef08a]">
                SS
              </span>
              <span>{formatCompactNumber(save.specialTickets ?? 0)}</span>
            </button>

            <span className="h-3.5 w-px bg-white/20" aria-hidden="true" />

            <button
              type="button"
              onClick={() => setHubDrawer('shop')}
              title="Xu Câu Lạc Bộ"
              className="flex cursor-pointer items-center gap-1 whitespace-nowrap text-white transition-colors hover:text-[var(--ui-accent)]"
            >
              <CircleDollarSign className="h-3.5 w-3.5 shrink-0 text-[var(--ui-accent)]" aria-hidden="true" />
              <span>{formatCompactNumber(save.coins)}</span>
            </button>
          </div>

          {/* Cloud Account Login / Profile */}
          {onOpenAuth && (
            <button
              type="button"
              data-menu="account"
              onClick={onOpenAuth}
              aria-label={cloudUsername ? `Tài khoản ${cloudUsername}` : 'Đăng nhập tài khoản'}
              title={
                cloudUsername
                  ? `Đã đăng nhập @${cloudUsername}`
                  : 'Đăng nhập / Đăng ký tài khoản Cloud'
              }
              className={`ui-pressable flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap border-2 px-2 text-xs font-extrabold sm:h-9 sm:px-2.5 short:h-7 short:px-1.5 short:text-[10.5px] ${
                cloudUsername
                  ? 'border-[var(--ui-equipped)] bg-[#1e1a27] text-white hover:bg-[#2a2436]'
                  : 'border-[var(--ui-ink)] bg-[var(--ui-accent)] text-[var(--ui-ink)] hover:brightness-105'
              }`}
            >
              <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden max-w-24 truncate md:inline short:hidden">
                {cloudUsername ? `@${cloudUsername}` : 'Đăng nhập'}
              </span>
            </button>
          )}

          {/* Mailbox Square Button */}
          {onOpenMailbox && (
            <button
              type="button"
              data-menu="mailbox"
              onClick={onOpenMailbox}
              aria-label="Hòm thư và Giftcode"
              title="Hòm thư & Giftcode"
              className="ui-pressable relative flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center border-2 border-[var(--ui-ink)] bg-white text-[var(--ui-ink)] hover:bg-[var(--ui-claimable)] sm:h-9 sm:w-9 short:h-7 short:w-7"
            >
              <Mail className="h-4 w-4 short:h-3.5 short:w-3.5" strokeWidth={2.3} aria-hidden="true" />
              {unclaimedMailCount > 0 && (
                <span className="font-mono-num absolute -top-1.5 -right-1.5 flex min-w-4 items-center justify-center border border-[var(--ui-ink)] bg-[var(--ui-danger)] px-1 text-[10px] font-black text-white">
                  {unclaimedMailCount > 9 ? '9+' : unclaimedMailCount}
                </span>
              )}
            </button>
          )}

          {/* Mini Icon 1: Install PWA App */}
          <button
            type="button"
            data-menu="download-save"
            data-testid="btn-download-save"
            onClick={handleDownloadClick}
            aria-label="Tải ứng dụng PWA"
            title="Tải ứng dụng (Cài đặt PWA)"
            className={`ui-pressable flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center border-2 border-[var(--ui-ink)] sm:h-9 sm:w-9 short:h-7 short:w-7 ${
              canInstallPwa
                ? 'bg-[var(--ui-accent)] text-[var(--ui-ink)] hover:brightness-105'
                : 'bg-white text-[var(--ui-ink)] hover:bg-[var(--ui-claimable)]'
            }`}
          >
            <Download className="h-4 w-4 short:h-3.5 short:w-3.5" strokeWidth={2.3} aria-hidden="true" />
          </button>

          {/* Mini Icon 2: Fullscreen Toggle */}
          <button
            type="button"
            data-menu="fullscreen"
            data-testid="btn-toggle-fullscreen"
            aria-pressed={isFullscreen}
            onClick={handleFullscreenClick}
            aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Full màn hình'}
            title={isFullscreen ? 'Thoát toàn màn hình' : 'Full màn hình'}
            className={`ui-pressable flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center border-2 border-[var(--ui-ink)] sm:h-9 sm:w-9 short:h-7 short:w-7 ${
              isFullscreen
                ? 'bg-[var(--ui-accent)] text-[var(--ui-ink)]'
                : 'bg-white text-[var(--ui-ink)] hover:bg-[var(--ui-claimable)]'
            }`}
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4 short:h-3.5 short:w-3.5" strokeWidth={2.3} aria-hidden="true" />
            ) : (
              <Maximize2 className="h-4 w-4 short:h-3.5 short:w-3.5" strokeWidth={2.3} aria-hidden="true" />
            )}
          </button>

          {/* Settings Square Button */}
          <button
            type="button"
            data-menu="settings"
            onClick={onOpenSettings}
            aria-label="Cài đặt"
            title="Cài đặt"
            className="ui-pressable flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center border-2 border-[var(--ui-ink)] bg-white text-[var(--ui-ink)] hover:bg-[var(--ui-claimable)] sm:h-9 sm:w-9 short:h-7 short:w-7"
          >
            <Settings className="h-4 w-4 short:h-3.5 short:w-3.5" strokeWidth={2.3} aria-hidden="true" />
          </button>
        </div>

        {/* Non-blocking status toast for Download / Fullscreen feedback */}
        {topToast && (
          <div
            role="status"
            className="ui-ink-border ui-shadow-sm absolute top-full right-3 z-40 mt-2 bg-[var(--ui-accent)] px-3 py-1.5 text-xs font-black text-[var(--ui-ink)]"
          >
            {topToast}
          </div>
        )}
      </header>

      {/* 2. MAIN LOBBY STAGE & MODE COLUMNS (Responsive full-viewport 3-column manga layout) */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Background Court Blueprint, Skewed Cobalt Slash, Vertical Net & Curved Trajectory Arc */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 overflow-hidden ui-manga-speedlines"
        >
          {/* Outer Court Blueprint Frame */}
          <div className="absolute inset-x-4 top-4 bottom-4 border-2 border-[#1e6fe8]/85 sm:inset-x-7 sm:top-5 sm:bottom-5 short:hidden">
            {/* Subtle outer ink line along top/left */}
            <div className="absolute -inset-1 border border-[var(--ui-ink)]/18" />
          </div>

          {/* Top-left registration crosshair + barcode + short hazard strip */}
          <div className="absolute top-2.5 left-2 flex flex-col items-center gap-1.5 opacity-80 sm:top-3 sm:left-3 short:hidden">
            <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 text-[var(--ui-ink)]">
              <circle cx="10" cy="10" r="5" fill="none" stroke="currentColor" strokeWidth="1.4" />
              <line x1="10" y1="1" x2="10" y2="19" stroke="currentColor" strokeWidth="1.2" />
              <line x1="1" y1="10" x2="19" y2="10" stroke="currentColor" strokeWidth="1.2" />
            </svg>
            <div className="flex h-4 items-stretch gap-[1.5px]">
              {[2, 1, 2, 1, 3, 1, 1, 2].map((w, idx) => (
                <span
                  key={idx}
                  className="bg-[var(--ui-ink)]/70"
                  style={{ width: `${w}px` }}
                />
              ))}
            </div>
          </div>
          <div className="ui-hazard-stripe absolute top-3.5 left-7 h-2 w-20 border border-[var(--ui-ink)] sm:top-4 sm:left-9 sm:w-28 short:hidden" />

          {/* Bold Skewed Cobalt Blue Polygon Behind Team Trio Stage */}
          <div
            className="absolute top-0 bottom-0 left-[4%] w-[36%] -skew-x-[11deg] border-x-[3px] border-[var(--ui-ink)] bg-[var(--ui-primary)] shadow-[7px_0_0_var(--ui-ink)] sm:left-[5%] sm:w-[33%]"
          />

          {/* Vertical Volleyball Net Dashed Line separating Stage & Modes */}
          <div className="absolute top-3 bottom-4 left-[48.2%] hidden flex-col items-center lg:flex">
            <span className="h-3.5 w-3.5 shrink-0 rounded-full border-2 border-[var(--ui-accent)] bg-[var(--ui-ink)] shadow-[0_0_0_1.5px_var(--ui-ink)]" />
            <div
              className="w-[4px] flex-1 border-x border-[var(--ui-ink)]"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(to bottom, #ffd400 0px, #ffd400 9px, #14101a 9px, #14101a 18px)',
              }}
            />
            <span className="h-3.5 w-3.5 shrink-0 rounded-full border-2 border-[var(--ui-accent)] bg-[var(--ui-ink)] shadow-[0_0_0_1.5px_var(--ui-ink)]" />
          </div>

          {/* Curved Yellow-Black Dashed Volleyball Flight Arc from Stage to Quick Match */}
          <svg
            viewBox="0 0 1440 820"
            preserveAspectRatio="none"
            className="absolute inset-0 hidden h-full w-full lg:block"
          >
            <path
              d="M 415 280 Q 565 128 730 120"
              fill="none"
              stroke="#14101a"
              strokeWidth="4.5"
              strokeDasharray="11 8"
              strokeLinecap="round"
            />
            <path
              d="M 415 280 Q 565 128 730 120"
              fill="none"
              stroke="#ffd400"
              strokeWidth="2.2"
              strokeDasharray="11 8"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {/* Foreground 3-Column Interactive Grid */}
        <div className="relative z-10 grid h-full w-full min-h-0 grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(158px,0.4fr)] gap-2.5 px-3 py-2.5 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:gap-3.5 sm:px-5 sm:py-3 lg:grid-cols-[minmax(0,1.24fr)_minmax(0,1fr)_minmax(188px,0.41fr)] lg:gap-4 short:grid-cols-[minmax(0,1.06fr)_minmax(0,1.16fr)_minmax(136px,0.4fr)] short:gap-1.5 short:px-2 short:py-1">
          {/* COLUMN 1: TEAM TRIO STAGE (Smooth 3-slot orbital carousel lifted cleanly above bottom-left captain card) */}
          <section
            aria-label="Sân khấu đội hình ra sân"
            className="relative flex min-h-0 flex-col justify-between gap-2 overflow-visible pb-0.5 sm:gap-2.5 short:gap-1 short:pb-0"
          >
            {/* 3 Real Lineup Characters in an Orbital Turntable Stage (selected character rotates smoothly to center) */}
            <div
              data-testid="lobby-carousel-stage"
              className="relative min-h-0 w-full flex-1 overflow-visible"
            >
              {/* Subtle Manga Orbital Floor Track & Center Spotlight Halo */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-5 left-1/2 h-8 w-[84%] -translate-x-1/2 rounded-[50%] border-2 border-dashed border-[var(--ui-ink)]/25 bg-[var(--ui-ink)]/8 sm:bottom-6 sm:h-10"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-4 left-1/2 h-6 w-[38%] -translate-x-1/2 rounded-[50%] border-2 border-[var(--ui-ink)]/50 bg-[var(--ui-accent)]/35 blur-[1px] sm:bottom-5 sm:h-7"
              />

              {carouselMembers.map((member, idx) => {
                const rel = (idx - activeCarouselIdx + 3) % 3;
                const slot: 'center' | 'right' | 'left' =
                  rel === 0 ? 'center' : rel === 1 ? 'right' : 'left';
                const isCenter = slot === 'center';
                const isLeavingCenter = !isCenter && member.id === prevActiveCharId;

                // Keep front center highest, previous center mid-depth, and back-crossing member behind both
                const zIndex = isCenter ? 25 : isLeavingCenter ? 16 : 10;
                const leftPct = slot === 'center' ? '50%' : slot === 'left' ? '20%' : '80%';
                const slotTransform = isCenter
                  ? 'translateX(-50%) translateY(0px) scale(1)'
                  : 'translateX(-50%) translateY(-14px) scale(0.79)';
                const nameplateClasses = isCenter
                  ? 'ui-ink-border ui-shadow-sm bg-[var(--ui-accent)] px-3 py-0.5 text-[var(--ui-ink)]'
                  : slot === 'right'
                    ? 'ui-ink-border bg-white px-2.5 py-0.5 shadow-[3px_3px_0_#22d3ee,3px_3px_0_1.5px_#14101a] group-hover:bg-[var(--ui-claimable)]'
                    : 'ui-ink-border ui-shadow-xs bg-white px-2.5 py-0.5 group-hover:bg-[var(--ui-claimable)]';

                return (
                  <button
                    key={member.id}
                    type="button"
                    data-testid={`lobby-stage-char-${member.id}`}
                    data-carousel-slot={slot}
                    aria-pressed={isCenter}
                    onClick={() => handleSelectStageCharacter(member.id)}
                    title={
                      isCenter
                        ? `Đang điều khiển ${member.name} (${ROLE_LABELS[member.role]})`
                        : `Xoay ${member.name} (${ROLE_LABELS[member.role]}) ra giữa`
                    }
                    className="group absolute bottom-1 flex h-[93%] w-[44%] cursor-pointer flex-col items-center justify-end focus:outline-none transition-[left,transform,opacity,filter] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:bottom-1.5"
                    style={{
                      left: leftPct,
                      transform: slotTransform,
                      zIndex,
                      opacity: isCenter ? 1 : 0.9,
                      filter: isCenter ? 'brightness(1)' : 'brightness(0.92)',
                    }}
                  >
                    <div className="flex h-full w-full flex-col items-center justify-end transition-transform duration-150 group-hover:-translate-y-1.5">
                      <LobbyCharacterFigure
                        characterId={member.id}
                        pose="idle"
                        facing={slot === 'right' ? -1 : 1}
                        variant="stage"
                        className="min-h-0 w-full flex-1"
                      />
                      <div
                        className={`-mt-2 flex shrink-0 flex-col items-center text-center leading-tight transition-colors duration-300 ${nameplateClasses}`}
                      >
                        <span
                          className={`whitespace-nowrap ${
                            isCenter
                              ? 'text-xs font-black text-[var(--ui-ink)] sm:text-[13px]'
                              : 'text-[11px] font-extrabold text-[var(--ui-ink)] sm:text-xs'
                          }`}
                        >
                          {ROLE_LABELS[member.role]}
                        </span>
                        <span
                          className={`text-[9px] whitespace-nowrap ${
                            isCenter
                              ? 'font-extrabold text-[var(--ui-ink)]/80'
                              : 'font-bold text-[var(--ui-muted)]'
                          }`}
                        >
                          {member.name}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Bottom-Left Controlled Character Card (placed in normal flex flow so it NEVER covers characters/nameplates) */}
            <div className="relative z-30 flex w-fit max-w-full shrink-0 items-center gap-2 border-[2.5px] border-[var(--ui-ink)] bg-white p-1.5 pr-2 ui-shadow-md sm:gap-2.5 sm:p-2 short:gap-1.5 short:border-2 short:p-1 short:pr-1.5">
              <div className="h-10 w-10 shrink-0 overflow-hidden border-2 border-[var(--ui-ink)] bg-[var(--ui-soft)] sm:h-11 sm:w-11 short:h-8 short:w-8">
                <CharacterPortrait
                  characterId={selectedChar.id}
                  className="h-full w-full rounded-none"
                />
              </div>

              <div className="flex min-w-0 items-center gap-1.5 pr-0.5 sm:gap-2 short:gap-1">
                <span className="truncate text-sm font-extrabold text-[var(--ui-ink)] sm:text-[15px] short:text-xs">
                  {selectedChar.name}
                </span>
                <span
                  className={`font-mono-num shrink-0 border-[1.5px] border-[var(--ui-ink)] px-1.5 py-0.5 text-[10px] leading-none font-black short:px-1 short:text-[9px] ${RARITY_BADGE_CLASS[rarityTier]}`}
                  title={`Bậc ${rarityInfo.tier}`}
                >
                  {rarityInfo.tier}
                </span>
                <span className="hidden text-xs font-bold text-[var(--ui-muted)] sm:inline short:hidden" aria-hidden="true">
                  ·
                </span>
                <span className="hidden whitespace-nowrap text-xs font-bold text-[var(--ui-muted)] sm:inline short:hidden">
                  {ROLE_LABELS[selectedChar.role]}
                </span>
              </div>

              <button
                type="button"
                onClick={handleCycleStarter}
                aria-label="Đổi cầu thủ ra sân"
                title="Xoay nhanh sang nhân vật tiếp theo"
                className="ui-ink-border ui-shadow-xs ui-pressable flex h-8 shrink-0 cursor-pointer items-center gap-1 bg-[var(--ui-primary)] px-2.5 text-xs font-extrabold whitespace-nowrap text-white hover:brightness-105 sm:h-9 sm:px-3 short:h-7 short:px-2 short:text-[10.5px]"
              >
                <ArrowLeftRight className="h-3.5 w-3.5 shrink-0 short:h-3 short:w-3" aria-hidden="true" />
                <span>Đổi</span>
              </button>
            </div>
          </section>

          {/* COLUMN 2: CENTER-RIGHT GAME MODES, EVENTS & BOTTOM DOCK */}
          <section
            aria-label="Chế độ chơi và điều hướng"
            className="flex min-h-0 flex-col justify-between gap-2 sm:gap-2.5 short:gap-1"
          >
            {/* 2A. QUICK MATCH 3V3 CARD */}
            <div className="ui-ink-border-thick ui-shadow-md flex shrink-0 items-center gap-2.5 bg-white p-2 sm:gap-3 sm:p-2.5 short:gap-1.5 short:border-2 short:p-1.5">
              {/* Left: Volleyball Badge + Skewed Yellow Ribbon Play CTA */}
              <button
                type="button"
                data-start="true"
                data-menu="play"
                onClick={onPlayQuick}
                className="group relative flex w-[44%] min-w-[138px] shrink-0 cursor-pointer items-center justify-center py-1 transition-transform duration-150 hover:scale-[1.03] active:scale-[0.98] short:min-w-[114px] short:py-0"
              >
                {/* Illustrated Manga Volleyball Emblem */}
                <svg
                  viewBox="0 0 116 116"
                  className="h-[max(68px,5.2rem)] w-[max(68px,5.2rem)] drop-shadow-[3px_3px_0_#14101a] short:h-[46px] short:w-[46px] short:drop-shadow-[2px_2px_0_#14101a]"
                  aria-hidden="true"
                >
                  <circle cx="58" cy="58" r="52" fill="#ffffff" stroke="#14101a" strokeWidth="4.5" />
                  <clipPath id="lobby-vball-clip">
                    <circle cx="58" cy="58" r="49.5" />
                  </clipPath>
                  <g clipPath="url(#lobby-vball-clip)">
                    <path d="M 6 38 Q 58 10 112 36 L 112 58 Q 58 32 6 58 Z" fill="#1e6fe8" />
                    <path d="M 10 74 Q 44 96 64 112 L 26 114 Q 6 96 10 74 Z" fill="#ffd400" />
                    <path d="M 76 60 Q 98 76 112 56 L 112 96 Q 88 102 72 82 Z" fill="#1e6fe8" />
                    <path d="M 8 40 Q 58 14 110 38" fill="none" stroke="#14101a" strokeWidth="3.2" />
                    <path d="M 22 96 Q 48 58 46 8" fill="none" stroke="#14101a" strokeWidth="3" />
                    <path d="M 68 108 Q 84 62 72 10" fill="none" stroke="#14101a" strokeWidth="3" />
                  </g>
                  <circle cx="58" cy="58" r="52" fill="none" stroke="#14101a" strokeWidth="4.5" />
                </svg>

                {/* Skewed Yellow Ribbon Overlay */}
                <div className="ui-ink-border ui-shadow-xs absolute inset-x-0 top-1/2 -translate-y-1/2 -rotate-[2deg] bg-[var(--ui-accent)] px-2 py-1 text-center transition-colors group-hover:bg-[#ffe033] short:px-1.5 short:py-0.5">
                  <div className="font-anton text-base leading-none tracking-wide whitespace-nowrap text-[var(--ui-ink)] sm:text-lg short:text-[13px]">
                    CHƠI NHANH 3V3
                  </div>
                  <div className="mt-0.5 truncate text-[10px] leading-none font-extrabold text-[var(--ui-ink)] short:hidden">
                    {selectedChar.name} ra sân ngay
                  </div>
                </div>
              </button>

              {/* Right: 3 Rounded Difficulty Buttons + Court Selector Dropdown */}
              <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:gap-2 short:gap-1">
                <div
                  className="grid grid-cols-3 gap-1.5 short:gap-1"
                  role="group"
                  aria-label="Chọn độ khó"
                >
                  {DIFFICULTIES.map((item) => {
                    const active = difficulty === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectDifficulty(item.id)}
                        aria-pressed={active}
                        className={`ui-pressable cursor-pointer rounded-full py-1 text-xs font-extrabold whitespace-nowrap sm:py-1.5 short:py-0.5 short:text-[10.5px] ${
                          active
                            ? 'border-2 border-[var(--ui-accent)] bg-[var(--ui-ink)] text-[var(--ui-accent)] shadow-[0_0_0_2px_var(--ui-ink),2px_2px_0_2px_var(--ui-ink)] short:shadow-[0_0_0_1.5px_var(--ui-ink),1px_1px_0_1.5px_var(--ui-ink)]'
                            : 'ui-ink-border ui-shadow-xs bg-white text-[var(--ui-ink)] hover:bg-[var(--ui-soft)]'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                {onSelectCourtTheme && (
                  <div className="ui-ink-border ui-shadow-xs relative flex items-center bg-white px-2 py-1 sm:py-1.5 short:px-1.5 short:py-0.5">
                    <span className="shrink-0 text-[11px] font-extrabold text-[var(--ui-muted)] short:text-[10px]">
                      Sân:&nbsp;
                    </span>
                    <select
                      aria-label="Chọn sân đấu nhanh"
                      data-testid="select-quick-court-theme"
                      value={selectedCourtTheme ?? ''}
                      onChange={(e) =>
                        onSelectCourtTheme(
                          e.target.value ? (e.target.value as CourtThemeId) : null
                        )
                      }
                      className="min-w-0 flex-1 cursor-pointer appearance-none truncate bg-transparent pr-5 text-[11px] font-extrabold text-[var(--ui-ink)] focus:outline-none sm:text-xs short:pr-4 short:text-[10.5px]"
                    >
                      <option value="">
                        {save.equippedCourtSkin
                          ? `Trang bị (${selectableCourts.find((t) => t.id === save.equippedCourtSkin)?.shortLabel ?? 'Skin'})`
                          : 'Mặc định (Sân Sáng)'}
                      </option>
                      {selectableCourts.map((theme) => (
                        <option key={theme.id} value={theme.id}>
                          {theme.category === 'club_skin' ? `★ ${theme.name}` : theme.name}
                        </option>
                      ))}
                    </select>
                    <ChevronsUpDown
                      className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-[var(--ui-ink)] short:right-1 short:h-3 short:w-3"
                      aria-hidden="true"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* 2B. ONLINE MATCH + INTERACTIVE 6-STEP TUTORIAL BAR */}
            <div className="flex shrink-0 items-stretch gap-2 short:gap-1.5">
              <button
                type="button"
                data-menu="online"
                data-testid="btn-open-online"
                onClick={onOpenOnline}
                className="ui-ink-border ui-pressable flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 bg-[var(--ui-ink)] px-3 py-2 text-left text-white shadow-[4px_4px_0_rgba(20,16,26,0.28)] hover:bg-[#221c2c] short:gap-1.5 short:px-2 short:py-1 short:shadow-[2px_2px_0_rgba(20,16,26,0.28)]"
              >
                <div className="flex min-w-0 items-center gap-2 short:gap-1.5">
                  <Globe className="h-4 w-4 shrink-0 text-[#38bdf8] short:h-3.5 short:w-3.5" aria-hidden="true" />
                  <span className="font-anton truncate text-sm leading-tight tracking-wide sm:text-[15px] short:text-[11.5px]">
                    Đấu Online · {onlineRankTier.shortName} ·{' '}
                    <span className="font-mono-num">{save.onlineRank.mmr} RP</span>
                  </span>
                  {claimableRankCount > 0 && (
                    <span className="font-mono-num shrink-0 border border-white/25 bg-[var(--ui-danger)] px-1.5 py-0.5 text-[10px] leading-none font-black text-white short:px-1 short:text-[9px]">
                      +{claimableRankCount}
                    </span>
                  )}
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[var(--ui-accent)] short:h-3.5 short:w-3.5" strokeWidth={2.6} aria-hidden="true" />
              </button>

              {onStartTutorial && (
                <button
                  type="button"
                  data-menu="tutorial"
                  data-testid="btn-start-tutorial"
                  onClick={onStartTutorial}
                  className="ui-ink-border ui-pressable flex shrink-0 cursor-pointer items-center gap-1.5 bg-[var(--ui-accent)] px-2.5 py-2 text-left text-[var(--ui-ink)] shadow-[4px_4px_0_var(--ui-ink)] hover:brightness-105 short:gap-1 short:px-2 short:py-1 short:shadow-[2px_2px_0_var(--ui-ink)]"
                >
                  <GraduationCap className="h-4 w-4 shrink-0 short:h-3.5 short:w-3.5" strokeWidth={2.4} aria-hidden="true" />
                  <span className="font-anton text-xs tracking-wide whitespace-nowrap sm:text-sm short:text-[11px]">
                    Hướng dẫn
                  </span>
                  <span
                    className={`font-mono-num shrink-0 border border-[var(--ui-ink)] px-1 py-0.5 text-[9px] leading-none font-black short:px-1 short:text-[8.5px] ${
                      save.tutorialCompleted
                        ? 'bg-[#22c55e] text-white'
                        : 'bg-white text-[var(--ui-ink)]'
                    }`}
                  >
                    {save.tutorialCompleted ? '6/6 ✓' : '+350 Xu'}
                  </span>
                </button>
              )}
            </div>

            {/* 2C. 2x2 TILTED MANGA MODE CARDS GRID (Numbered 1–4 with corner tape accents) */}
            <div className="grid min-h-0 flex-1 grid-cols-2 gap-2.5 py-0.5 short:gap-1.5 short:py-0">
              {/* (1) Story */}
              <button
                type="button"
                data-menu="story"
                onClick={onOpenStory}
                className="ui-ink-border-thick ui-shadow-md ui-pressable relative flex -rotate-[0.6deg] cursor-pointer flex-col justify-between bg-white px-3 py-2 text-left hover:bg-[var(--ui-claimable)] short:rotate-0 short:border-2 short:px-2 short:py-1"
              >
                {/* Cyan masking tape */}
                <span
                  aria-hidden="true"
                  className="ui-ink-border absolute -top-2 left-3 h-2.5 w-8 -rotate-3 bg-[#22d3ee] short:hidden"
                />
                {/* Circle index 1 */}
                <span
                  aria-hidden="true"
                  className="font-mono-num absolute -top-2.5 -right-2 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[var(--ui-ink)] text-xs font-black text-white ring-2 ring-[var(--ui-ink)] short:-top-1.5 short:-right-1 short:h-4 short:w-4 short:border short:text-[9px] short:ring-1"
                >
                  1
                </span>

                <div className="flex items-center gap-1.5 pt-0.5 short:gap-1 short:pt-0">
                  <BookOpen className="h-4 w-4 shrink-0 text-[var(--ui-primary)] short:h-3.5 short:w-3.5" strokeWidth={2.4} aria-hidden="true" />
                  <span className="font-anton text-base leading-none text-[var(--ui-ink)] sm:text-lg short:text-[13px]">
                    Cốt truyện
                  </span>
                </div>
                <span className="font-mono-num text-xs leading-tight font-bold text-[var(--ui-muted)] short:text-[10px]">
                  {save.storyCompletedMatchIds.length}/{ALL_STORY_MATCHES.length} trận
                </span>
              </button>

              {/* (2) Tournament */}
              <button
                type="button"
                data-menu="tournament"
                onClick={onOpenTournament}
                className="ui-ink-border-thick ui-shadow-md ui-pressable relative flex rotate-[0.6deg] cursor-pointer flex-col justify-between bg-white px-3 py-2 text-left hover:bg-[var(--ui-claimable)] short:rotate-0 short:border-2 short:px-2 short:py-1"
              >
                {/* Yellow masking tape */}
                <span
                  aria-hidden="true"
                  className="ui-ink-border absolute -top-2 right-8 h-2.5 w-8 rotate-2 bg-[var(--ui-accent)] short:hidden"
                />
                {/* Circle index 2 */}
                <span
                  aria-hidden="true"
                  className="font-mono-num absolute -top-2.5 -right-2 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[var(--ui-ink)] text-xs font-black text-white ring-2 ring-[var(--ui-ink)] short:-top-1.5 short:-right-1 short:h-4 short:w-4 short:border short:text-[9px] short:ring-1"
                >
                  2
                </span>

                <div className="flex items-center gap-1.5 pt-0.5 short:gap-1 short:pt-0">
                  <Trophy className="h-4 w-4 shrink-0 text-[var(--ui-primary)] short:h-3.5 short:w-3.5" strokeWidth={2.4} aria-hidden="true" />
                  <span className="font-anton text-base leading-none text-[var(--ui-ink)] sm:text-lg short:text-[13px]">
                    Giải đấu
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate text-xs leading-tight font-bold text-[var(--ui-muted)] short:text-[10px]">
                    {save.activeTournament && save.activeTournament.currentRound !== 'complete'
                      ? 'Đang thi đấu'
                      : 'Cúp & Sự kiện'}
                  </span>
                  {claimableEvents > 0 && (
                    <span className="font-mono-num shrink-0 bg-[var(--ui-danger)] px-1.5 text-[10px] font-black text-white short:px-1 short:text-[9px]">
                      +{claimableEvents}
                    </span>
                  )}
                </div>
              </button>

              {/* (3) Training */}
              <button
                type="button"
                data-menu="training"
                onClick={onOpenTraining}
                className="ui-ink-border-thick ui-shadow-md ui-pressable relative flex rotate-[0.5deg] cursor-pointer flex-col justify-between bg-white px-3 py-2 text-left hover:bg-[var(--ui-claimable)] short:rotate-0 short:border-2 short:px-2 short:py-1"
              >
                {/* Circle index 3 */}
                <span
                  aria-hidden="true"
                  className="font-mono-num absolute -top-2.5 -right-2 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[var(--ui-ink)] text-xs font-black text-white ring-2 ring-[var(--ui-ink)] short:-top-1.5 short:-right-1 short:h-4 short:w-4 short:border short:text-[9px] short:ring-1"
                >
                  3
                </span>

                <div className="flex items-center gap-1.5 pt-0.5 short:gap-1 short:pt-0">
                  <Target className="h-4 w-4 shrink-0 text-[var(--ui-primary)] short:h-3.5 short:w-3.5" strokeWidth={2.4} aria-hidden="true" />
                  <span className="font-anton text-base leading-none text-[var(--ui-ink)] sm:text-lg short:text-[13px]">
                    Luyện tập
                  </span>
                </div>
                <span className="font-mono-num text-xs leading-tight font-bold text-[var(--ui-muted)] short:text-[10px]">
                  {TRAINING_DRILLS.length} bài tập
                </span>
              </button>

              {/* (4) Missions (Dark #14101a card with red badge + yellow Nhận thưởng!) */}
              <button
                type="button"
                data-menu="missions"
                onClick={() => setHubDrawer('missions')}
                className="ui-ink-border-thick ui-pressable relative flex -rotate-[0.6deg] cursor-pointer flex-col justify-between bg-[var(--ui-ink)] px-3 py-2 text-left text-white shadow-[4px_4px_0_rgba(20,16,26,0.3)] hover:bg-[#211b2c] short:rotate-0 short:border-2 short:px-2 short:py-1 short:shadow-[2px_2px_0_rgba(20,16,26,0.3)]"
              >
                {/* Yellow circle index 4 */}
                <span
                  aria-hidden="true"
                  className="font-mono-num absolute -top-2.5 -right-2 flex h-6 w-6 items-center justify-center rounded-full border-2 border-[var(--ui-ink)] bg-[var(--ui-accent)] text-xs font-black text-[var(--ui-ink)] short:-top-1.5 short:-right-1 short:h-4 short:w-4 short:border short:text-[9px]"
                >
                  4
                </span>

                <div className="flex items-center gap-1.5 pt-0.5 short:gap-1 short:pt-0">
                  <CheckSquare className="h-4 w-4 shrink-0 text-[var(--ui-accent)] short:h-3.5 short:w-3.5" strokeWidth={2.4} aria-hidden="true" />
                  <span className="font-anton text-base leading-none text-white sm:text-lg short:text-[13px]">
                    Nhiệm vụ
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1.5 short:gap-1">
                  {claimableMissions > 0 ? (
                    <span className="font-mono-num shrink-0 bg-[var(--ui-danger)] px-1.5 py-0.5 text-[10px] leading-none font-black text-white short:px-1 short:text-[9px]">
                      +{claimableMissions}
                    </span>
                  ) : (
                    <span className="font-mono-num truncate text-[11px] font-bold text-white/55 short:text-[9.5px]">
                      Hàng ngày
                    </span>
                  )}
                  <span className="truncate text-xs leading-tight font-extrabold whitespace-nowrap text-[var(--ui-accent)] short:text-[10px]">
                    {claimableMissions > 0 ? 'Nhận thưởng!' : 'Mốc thưởng'}
                  </span>
                </div>
              </button>
            </div>

            {/* 2D. EVENTS STRIP (Dark #14101a with yellow-black hazard top border + real event chips) */}
            <div className="ui-ink-border-thick ui-shadow-sm shrink-0 overflow-hidden bg-[var(--ui-ink)] text-white short:border-2">
              <div className="ui-hazard-stripe h-2 w-full border-b border-[var(--ui-ink)] short:h-1" />
              <div className="flex items-center justify-between px-2.5 pt-1.5 pb-1 short:px-2 short:pt-0.5 short:pb-0.5">
                <div className="flex items-center gap-1.5 short:gap-1">
                  <Zap className="h-3.5 w-3.5 shrink-0 fill-[var(--ui-accent)] text-[var(--ui-accent)] short:h-3 short:w-3" aria-hidden="true" />
                  <span className="font-anton text-sm tracking-wide text-[var(--ui-accent)] short:text-xs">
                    SỰ KIỆN
                  </span>
                  <span className="-skew-x-12 bg-[var(--ui-danger)] px-1.5 py-0.5 text-[9px] leading-none font-black tracking-wider text-white short:px-1 short:text-[8px]">
                    HOT
                  </span>
                  <span className="font-mono-num bg-white px-1.5 py-0.5 text-[10px] leading-none font-black text-[var(--ui-ink)] short:px-1 short:text-[9px]">
                    {GAME_EVENTS.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onOpenTournament}
                  aria-label="Xem tất cả sự kiện"
                  className="cursor-pointer text-[var(--ui-accent)] transition-transform hover:translate-x-0.5"
                >
                  <ArrowRight className="h-3.5 w-3.5 short:h-3 short:w-3" strokeWidth={2.6} aria-hidden="true" />
                </button>
              </div>
              <div className="sg-scroll-x ui-fade-x flex items-center gap-1.5 overflow-x-auto px-2.5 pr-6 pb-2 short:gap-1 short:px-2 short:pr-6 short:pb-1">
                {GAME_EVENTS.map((evt, idx) => {
                  const chipTone =
                    idx % 3 === 1
                      ? 'bg-[var(--ui-accent)] text-[var(--ui-ink)]'
                      : idx % 3 === 2
                        ? 'bg-[#22d3ee] text-[var(--ui-ink)]'
                        : 'bg-white text-[var(--ui-ink)]';
                  return (
                    <button
                      key={evt.id}
                      type="button"
                      onClick={() => handleEventChipClick(evt)}
                      title={evt.title}
                      className={`shrink-0 cursor-pointer border border-[var(--ui-ink)] px-2 py-0.5 text-[11px] font-extrabold whitespace-nowrap transition-transform hover:-translate-y-0.5 short:px-1.5 short:py-0 short:text-[10px] ${chipTone}`}
                    >
                      {EVENT_SHORT_LABELS[evt.id] ?? evt.title}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2E. BOTTOM 4-BUTTON DOCK BAR (Sưu tập highlighted yellow, Đội hình, Nâng cấp, Cửa hàng) */}
            <nav
              aria-label="Thanh điều hướng câu lạc bộ"
              className="ui-ink-border-thick ui-shadow-md grid shrink-0 grid-cols-4 gap-1.5 bg-white p-1.5 short:gap-1 short:border-2 short:p-1"
            >
              <button
                type="button"
                data-menu="collection"
                onClick={onOpenCollection}
                className="ui-ink-border ui-shadow-xs ui-pressable flex h-9 cursor-pointer items-center justify-center gap-1.5 bg-[var(--ui-accent)] px-1.5 text-xs font-extrabold whitespace-nowrap text-[var(--ui-ink)] hover:brightness-105 sm:h-10 short:h-7 short:gap-1 short:px-1 short:text-[10.5px]"
              >
                <Layers className="h-4 w-4 shrink-0 short:h-3.5 short:w-3.5" strokeWidth={2.3} aria-hidden="true" />
                <span>Sưu tập</span>
              </button>

              <button
                type="button"
                data-menu="team"
                onClick={onOpenTeam}
                className="ui-pressable flex h-9 cursor-pointer items-center justify-center gap-1.5 border border-[var(--ui-ink)]/20 bg-[var(--ui-soft)] px-1.5 text-xs font-bold whitespace-nowrap text-[var(--ui-ink)] hover:border-[var(--ui-ink)] hover:bg-white sm:h-10 short:h-7 short:gap-1 short:px-1 short:text-[10.5px]"
              >
                <Users className="h-4 w-4 shrink-0 short:h-3.5 short:w-3.5" strokeWidth={2.2} aria-hidden="true" />
                <span>Đội hình</span>
              </button>

              <button
                type="button"
                data-menu="character"
                onClick={onOpenCharacters}
                className="ui-pressable flex h-9 cursor-pointer items-center justify-center gap-1.5 border border-[var(--ui-ink)]/20 bg-[var(--ui-soft)] px-1.5 text-xs font-bold whitespace-nowrap text-[var(--ui-ink)] hover:border-[var(--ui-ink)] hover:bg-white sm:h-10 short:h-7 short:gap-1 short:px-1 short:text-[10.5px]"
              >
                <TrendingUp className="h-4 w-4 shrink-0 short:h-3.5 short:w-3.5" strokeWidth={2.2} aria-hidden="true" />
                <span>Nâng cấp</span>
              </button>

              <button
                type="button"
                data-menu="shop"
                onClick={() => setHubDrawer('shop')}
                className="ui-pressable flex h-9 cursor-pointer items-center justify-center gap-1.5 border border-[var(--ui-ink)]/20 bg-[var(--ui-soft)] px-1.5 text-xs font-bold whitespace-nowrap text-[var(--ui-ink)] hover:border-[var(--ui-ink)] hover:bg-white sm:h-10 short:h-7 short:gap-1 short:px-1 short:text-[10.5px]"
              >
                <Store className="h-4 w-4 shrink-0 short:h-3.5 short:w-3.5" strokeWidth={2.2} aria-hidden="true" />
                <span>Cửa hàng</span>
              </button>
            </nav>
          </section>

          {/* COLUMN 3: FAR-RIGHT VERTICAL S+ RATE-UP RECRUIT BANNER */}
          <aside
            aria-label="Banner Chiêu mộ S+ Rate Up"
            className="flex min-h-0 items-stretch py-0.5 pr-1 short:py-0 short:pr-0.5"
          >
            <div className="ui-ink-border-thick relative flex h-full w-full -rotate-[1.1deg] flex-col justify-between overflow-hidden bg-white p-2.5 shadow-[5px_5px_0_var(--ui-ink),-2px_3px_0_#22d3ee] sm:p-3 short:rotate-0 short:border-2 short:p-1.5 short:shadow-[3px_3px_0_var(--ui-ink)]">
              {/* Crisp Manga Sunburst Rays (SVG for zero software-compositor lag) */}
              <svg
                viewBox="0 0 240 600"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                <polygon points="120,290 0,0 75,0" fill="#fff3bf" />
                <polygon points="120,290 155,0 240,0" fill="#d8f2ff" />
                <polygon points="120,290 240,90 240,210" fill="#fff3bf" />
                <polygon points="120,290 240,340 240,460" fill="#d8f2ff" />
                <polygon points="120,290 210,600 120,600" fill="#fff3bf" />
                <polygon points="120,290 45,600 0,520" fill="#d8f2ff" />
                <polygon points="120,290 0,360 0,240" fill="#fff3bf" />
                <polygon points="120,290 0,140 0,60" fill="#d8f2ff" />
              </svg>
              {/* Top Header: S+ RATE UP / CHIÊU MỘ / Banner Name */}
              <div className="relative z-10 shrink-0">
                <div className="flex items-start justify-between gap-1">
                  <span className="-skew-x-6 bg-[var(--ui-ink)] px-2 py-0.5 text-[10px] leading-none font-black tracking-wider text-[var(--ui-accent)] uppercase short:px-1.5 short:text-[8.5px]">
                    S+ RATE UP
                  </span>
                  {/* Crisp 4-point manga star sparkle */}
                  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 short:h-3 short:w-3" aria-hidden="true">
                    <path
                      d="M12 2 L14.4 9.6 L22 12 L14.4 14.4 L12 22 L9.6 14.4 L2 12 L9.6 9.6 Z"
                      fill="#ffd400"
                      stroke="#14101a"
                      strokeWidth="1.6"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>

                <h2 className="font-anton mt-1 text-2xl leading-none tracking-wide text-[var(--ui-ink)] uppercase sm:text-[1.75rem] short:mt-0.5 short:text-base">
                  CHIÊU MỘ
                </h2>
                <p className="mt-0.5 truncate text-[11px] font-extrabold text-[var(--ui-ink)]/85 short:text-[9.5px]">
                  {featuredBanner.name}
                </p>
              </div>

              {/* Center Real Rate-Up Character Showcase Frame (Nishikawa + Raiden Backdrop) */}
              <button
                type="button"
                onClick={onOpenRecruit}
                aria-label={`Xem nhân vật Rate-Up ${featuredChar.name}`}
                className="group ui-ink-border relative my-2 min-h-0 flex-1 -rotate-1 cursor-pointer overflow-hidden bg-[#14101a] shadow-[3px_3px_0_var(--ui-ink)] focus:outline-none short:my-1 short:rotate-0 short:shadow-[2px_2px_0_var(--ui-ink)]"
              >
                {/* Raiden Gymnasium Background + Electric Golden Accents */}
                <img
                  src="/assets/aistudio/raiden_38a4ee33.png"
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-85 brightness-90 contrast-110 transition-transform duration-300 group-hover:scale-105"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#14101a]/90 via-transparent to-[#ffd400]/15"
                />
                <div className="relative z-10 h-full w-full transition-transform duration-200 group-hover:scale-[1.04]">
                  <LobbyCharacterFigure
                    characterId={featuredChar.id}
                    pose="idle"
                    facing={1}
                    variant="banner"
                    className="h-full w-full drop-shadow-[0_6px_14px_rgba(0,0,0,0.75)]"
                  />
                </div>
                {/* Character Name & S+ Tag Overlay */}
                <div className="absolute inset-x-1.5 bottom-1.5 z-20 flex items-center justify-between gap-1 border border-[var(--ui-ink)] bg-white/95 px-2 py-0.5 short:inset-x-1 short:bottom-1 short:px-1">
                  <span className="truncate text-[11px] font-black text-[var(--ui-ink)] short:text-[9.5px]">
                    {featuredChar.name}
                  </span>
                  <span className="ui-rarity-s-plus font-mono-num shrink-0 border border-[var(--ui-ink)] px-1 text-[9px] leading-tight font-black short:text-[8px]">
                    {featuredChar.rarity ?? 'S+'}
                  </span>
                </div>
              </button>

              {/* Bottom: Cost Tag + Real Pity Progress Bar + Yellow CHIÊU MỘ CTA */}
              <div className="relative z-10 flex shrink-0 flex-col gap-1.5 short:gap-1">
                <div className="-skew-x-6 self-start bg-[var(--ui-ink)] px-2 py-0.5 text-[10px] font-extrabold text-white short:hidden">
                  1 vé · {featuredBanner.singleCost} ngọc
                </div>

                <div>
                  <div className="font-mono-num mb-0.5 flex items-center justify-between text-[11px] font-extrabold text-[var(--ui-ink)] short:text-[9.5px]">
                    <span>Bảo hiểm</span>
                    <span>
                      {pityCount}/{pityHard}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden border-2 border-[var(--ui-ink)] bg-white short:h-1.5 short:border">
                    <div
                      className="h-full bg-[var(--ui-primary)] transition-[width] duration-300"
                      style={{ width: `${Math.max(pityCount > 0 ? 4 : 0, pityPct)}%` }}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  data-menu="recruit"
                  onClick={onOpenRecruit}
                  className="ui-ink-border-thick ui-shadow-sm ui-pressable mt-0.5 w-full cursor-pointer bg-[var(--ui-accent)] py-2 font-anton text-lg leading-none tracking-wider text-[var(--ui-ink)] uppercase hover:brightness-105 short:mt-0 short:border-2 short:py-1 short:text-sm"
                >
                  CHIÊU MỘ
                </button>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Profile, Missions & Club Exchange Shop Drawer */}
      {hubDrawer !== 'none' && (
        <ClubHubDrawer
          save={save}
          initialTab={hubDrawer}
          onClaimMission={onClaimMission}
          onClaimAchievement={onClaimAchievement}
          onEquipTitle={onEquipTitle}
          onPurchaseShopItem={onPurchaseShopItem}
          onExchangeFragments={onExchangeFragments}
          onEquipBallSkin={onEquipBallSkin}
          onEquipShoe={onEquipShoe}
          onEquipVfxPack={onEquipVfxPack}
          onEquipCharStyle={onEquipCharStyle}
          onPurchaseCourtSkin={onPurchaseCourtSkin}
          onEquipCourtSkin={onEquipCourtSkin}
          onToggleOverrideStoryCourtWithSkin={onToggleOverrideStoryCourtWithSkin}
          onClose={() => setHubDrawer('none')}
        />
      )}

      {/* PWA Install Guide Modal (when beforeinstallprompt is unavailable / iOS / iframe) */}
      <PwaInstallGuideModal
        isOpen={showPwaGuideModal}
        onClose={() => setShowPwaGuideModal(false)}
        canInstallPwa={canInstallPwa}
        onInstallPwa={onInstallPwa}
      />
    </div>
  );
}
