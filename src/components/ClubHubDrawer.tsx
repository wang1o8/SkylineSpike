import { useEffect, useMemo, useRef, useState } from 'react';
import { Lock, Trophy, User } from 'lucide-react';
import { RARITY_BADGE_CLASS } from '../game/characterAssets';
import { getCharacterById } from '../game/characters';
import {
  evaluateClubMissions,
  getFragmentExchangeInfo,
  getShopItemLimitStatus,
  getShopItemsByTab,
  type ClubShopItemId,
  type PurchaseShopOptions,
} from '../game/clubHub';
import { CONFIG } from '../game/config';
import { CourtRenderer, loadCourtThumbnail } from '../game/courtRenderer';
import {
  ALL_COURT_SKINS,
  getCourtThemeDef,
  type CourtSkinId,
  type CourtSkinTier,
} from '../game/courtThemes';
import {
  BALL_SKIN_PALETTES,
  FRAGMENT_SHOP_CONFIG,
  SHOE_TRAIL_PALETTES,
  CHAR_STYLE_CATALOG,
  VFX_PACK_CATALOG,
} from '../game/gacha.config';
import {
  expRequiredForLevel,
  getCharacterTrainingLevel,
  type SaveData,
} from '../game/progression';
import {
  evaluateAchievements,
  getTitleLabelById,
  getUnlockedTitles,
} from '../game/progressionEvents';
import type {
  BallSkinId,
  CharacterRarity,
  CharacterVisualStyleId,
  ShoeCosmeticId,
  ShopTabId,
  VfxPackId,
} from '../game/types';
import { CharacterPortrait } from './CharacterPortrait';
import { ShopItemSvgIcon } from './club/ShopItemSvgIcon';
import {
  MangaButton,
  MangaCard,
  MangaModal,
  MangaProgressBar,
  MangaScreenShell,
  MangaTabBar,
  MangaTag,
  MangaTopHeader,
  ResourceBar,
} from './ui';

export type ClubHubTab = 'profile' | 'missions' | 'shop';

interface ClubHubDrawerProps {
  save: SaveData;
  initialTab: ClubHubTab;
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
  onClose: () => void;
}

const SHOP_SUB_TABS: Array<{ id: ShopTabId; label: string }> = [
  { id: 'recruit', label: 'Chiêu mộ' },
  { id: 'fragments', label: 'Mảnh' },
  { id: 'training', label: 'Huấn luyện' },
  { id: 'cosmetics', label: 'Trang trí' },
  { id: 'court_skins', label: 'Skin Sân Đấu' },
];

const COURT_SKIN_TIER_VARIANT: Record<CourtSkinTier, 'primary' | 'equipped' | 'dark' | 'yellow'> = {
  'Thường': 'primary',
  'Hiếm': 'equipped',
  'Sử Thi': 'dark',
  'Huyền Thoại': 'yellow',
};

const MODE_LABELS: Record<string, string> = {
  quick: 'Đấu nhanh',
  story: 'Cốt truyện',
  tournament: 'Giải đấu',
  training: 'Luyện tập',
  event: 'Sự kiện',
  online: 'Đấu Online',
};

function CourtSkinFullPreviewModal({
  skinId,
  onClose,
}: {
  skinId: CourtSkinId;
  onClose: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const skinDef = getCourtThemeDef(skinId);
  const tierVariant = COURT_SKIN_TIER_VARIANT[skinDef.skinTier ?? 'Thường'];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const renderer = new CourtRenderer(skinId);
    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      elapsed += dt;

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const targetW = Math.round(CONFIG.canvas.width * dpr);
      const targetH = Math.round(CONFIG.canvas.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d');
      if (ctx) {
        renderer.update(dt);
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const camX = Math.sin(elapsed * 0.55) * 42;
        renderer.drawBackground(ctx, camX);
        renderer.drawNet(ctx, Math.sin(elapsed * 1.4) * 1.6);
        ctx.restore();
      }
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      renderer.releaseCaches();
    };
  }, [skinId]);

  return (
    <div
      data-testid="modal-court-skin-preview"
      className="fixed inset-0 z-[80] flex flex-col bg-[var(--ui-ink)]/96 text-white"
      role="dialog"
      aria-modal="true"
      aria-label={`Xem thử toàn cảnh ${skinDef.name}`}
    >
      <header className="flex shrink-0 items-center justify-between gap-2 border-b-[3px] border-[var(--ui-accent)] bg-[var(--ui-ink)] px-4 py-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <MangaTag variant={tierVariant}>{skinDef.skinTier ?? 'Thường'}</MangaTag>
          <span className="font-anton truncate text-lg tracking-wider text-white uppercase">
            {skinDef.name}
          </span>
          <span className="hidden truncate text-xs font-semibold text-[var(--ui-cyan)] sm:inline">
            · {skinDef.subtitle}
          </span>
        </div>

        <MangaButton
          variant="danger"
          size="sm"
          data-testid="btn-close-court-skin-preview"
          onClick={onClose}
        >
          Thoát xem thử ✕
        </MangaButton>
      </header>

      <div className="flex min-h-0 flex-1 items-center justify-center p-2 sm:p-4">
        <div className="aspect-video max-h-full max-w-full overflow-hidden border-[3px] border-[var(--ui-accent)] bg-[var(--ui-ink)] shadow-[6px_6px_0_var(--ui-primary)]">
          <canvas
            ref={canvasRef}
            data-testid="court-skin-live-preview-canvas"
            className="block h-full w-full"
          />
        </div>
      </div>
    </div>
  );
}

export function ClubHubDrawer({
  save,
  initialTab,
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
  onClose,
}: ClubHubDrawerProps) {
  const [tab, setTab] = useState<ClubHubTab>(initialTab);
  const [shopTab, setShopTab] = useState<ShopTabId>('recruit');
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});
  useEffect(() => {
    if (shopTab !== 'court_skins') return;
    let cancelled = false;
    const load = async () => {
      for (const skin of ALL_COURT_SKINS) {
        const url = await loadCourtThumbnail(skin.id as CourtSkinId);
        if (cancelled) return;
        setThumbnails(previous => ({ ...previous, [skin.id]: url }));
      }
    };
    void load();
    return () => { cancelled = true; };
  }, [shopTab]);
  const [exchangeModalOpen, setExchangeModalOpen] = useState<boolean>(false);
  const [previewCourtSkinId, setPreviewCourtSkinId] = useState<CourtSkinId | null>(null);
  const [trainingTargetId, setTrainingTargetId] = useState<string>(save.controlledCharacterId);
  const [profileRightTab, setProfileRightTab] = useState<'achievements' | 'history'>('achievements');
  const [notice, setNotice] = useState<string | null>(null);

  const missions = useMemo(() => evaluateClubMissions(save), [save]);
  const achievements = useMemo(() => evaluateAchievements(save), [save]);
  const titles = useMemo(() => getUnlockedTitles(save), [save]);

  const claimableMissions = useMemo(() => missions.filter((m) => m.canClaim), [missions]);
  const inProgressMissions = useMemo(
    () => missions.filter((m) => !m.canClaim && !m.claimed),
    [missions]
  );
  const claimedMissions = useMemo(() => missions.filter((m) => m.claimed), [missions]);

  const claimableMissionsCount = claimableMissions.length;
  const completedMissionsCount = missions.filter((m) => m.canClaim || m.claimed).length;
  const missionCompletionPct = Math.round(
    (completedMissionsCount / Math.max(1, missions.length)) * 100
  );

  const claimableAchievementsCount = achievements.filter((a) => a.canClaim).length;
  const completedAchievementsCount = achievements.filter((a) => a.completed || a.claimed).length;

  const captain = getCharacterById(save.controlledCharacterId);
  const expNeeded = expRequiredForLevel(save.level);
  const equippedTitleLabel = getTitleLabelById(save.equippedTitleId);

  const winRatePct =
    save.careerStats.matchesPlayed > 0
      ? Math.round((save.careerStats.matchesWon / save.careerStats.matchesPlayed) * 100)
      : 0;

  const favoriteCharacters = useMemo(() => {
    const entries = Object.entries(save.careerStats.characterMatchCounts)
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);
    return entries.map(([charId, count]) => ({
      char: getCharacterById(charId),
      count,
    }));
  }, [save.careerStats.characterMatchCounts]);

  const handleClaimMission = (missionId: string, title: string) => {
    const res = onClaimMission(missionId);
    if (res.claimed) {
      setNotice(`Đã nhận thưởng nhiệm vụ “${title}”!`);
    } else if (res.reason) {
      setNotice(res.reason);
    }
  };

  const handleClaimAchievement = (achievementId: string, title: string) => {
    const res = onClaimAchievement(achievementId);
    if (res.claimed) {
      setNotice(
        res.unlockedTitleLabel
          ? `Hoàn thành “${title}” — Mở khóa danh hiệu [${res.unlockedTitleLabel}]!`
          : `Đã nhận thưởng thành tựu “${title}”!`
      );
    } else if (res.reason) {
      setNotice(res.reason);
    }
  };

  const handleEquipTitle = (titleId: string | null, label?: string) => {
    const res = onEquipTitle(titleId);
    if (res.equipped) {
      setNotice(label ? `Đã trang bị danh hiệu [${label}]!` : 'Đã gỡ danh hiệu hiện tại.');
    } else if (res.reason) {
      setNotice(res.reason);
    }
  };

  const handleBuy = (itemId: ClubShopItemId, quantity: number = 1) => {
    const res = onPurchaseShopItem(itemId, { targetCharId: trainingTargetId, quantity });
    setNotice(res.message);
  };

  const handleExchange = (fromTier: 'C' | 'B' | 'A' | 'S') => {
    const res = onExchangeFragments(fromTier, 1);
    setNotice(res.message);
  };

  const shopItemsInTab = useMemo(() => getShopItemsByTab(shopTab), [shopTab]);
  const tiered = save.tieredFragments ?? { C: 0, B: 0, A: 0, S: 0, 'S+': 0, SS: 0 };
  const activeSkinPalette = BALL_SKIN_PALETTES[save.equippedBallSkinId ?? 'default'];
  const activeShoePalette = SHOE_TRAIL_PALETTES[save.equippedShoeId ?? 'default'];
  const activeVfxPackId: VfxPackId = save.equippedVfxPackId ?? 'additive_atlas';
  const activeVfxPack = VFX_PACK_CATALOG[activeVfxPackId];
  const unlockedVfxPacks: VfxPackId[] = save.unlockedVfxPacks ?? ['additive_atlas'];
  const activeCharStyleId: CharacterVisualStyleId = save.equippedCharStyleId ?? 'the_spike_puppet';
  const activeCharStyle = CHAR_STYLE_CATALOG[activeCharStyleId] ?? CHAR_STYLE_CATALOG.the_spike_puppet;
  const unlockedCharStyles: CharacterVisualStyleId[] = save.unlockedCharStyles ?? ['the_spike_puppet'];
  const validTrainingTargetId = save.unlockedCharacterIds.includes(trainingTargetId)
    ? trainingTargetId
    : save.controlledCharacterId;
  const trainingTargetChar = getCharacterById(validTrainingTargetId);
  const trainingTargetLevel = getCharacterTrainingLevel(save, validTrainingTargetId);

  const headerTitle =
    tab === 'profile' ? 'Hồ sơ' : tab === 'missions' ? 'Nhiệm vụ' : 'Cửa hàng';

  return (
    <MangaScreenShell zIndexClass="z-40" ariaLabel={`${headerTitle} Câu lạc bộ`}>
      {/* Top Header Bar */}
      <MangaTopHeader
        title={headerTitle}
        onBack={onClose}
        center={
          tab === 'missions' ? (
            <div className="hidden items-center gap-1.5 border border-white/25 bg-[var(--ui-ink-elevated)] px-2 py-0.5 text-[10px] font-extrabold text-white short:flex">
              {claimableMissionsCount > 0 && (
                <span className="bg-[var(--ui-danger)] px-1 py-0.5 text-[9px] font-black text-white">
                  {claimableMissionsCount} NHẬN
                </span>
              )}
              <span className="font-mono-num text-[var(--ui-accent)]">
                {completedMissionsCount}/{missions.length} ({missionCompletionPct}%)
              </span>
            </div>
          ) : undefined
        }
        right={
          <ResourceBar
            gems={save.gems}
            recruitTickets={save.recruitTickets}
            specialTickets={save.specialTickets ?? 0}
            coins={save.coins}
          />
        }
      />

      {/* Sub-Bar: Main ClubHub Tabs + Shop Sub-Tabs merged into single row on short screens */}
      <div
        className="ui-subbar-scroll flex shrink-0 flex-wrap items-center justify-between gap-2 px-2.5 pt-2 short:gap-1.5 short:pt-1 sm:px-4"
        style={{
          paddingLeft: 'max(0.625rem, env(safe-area-inset-left, 0px))',
          paddingRight: 'max(0.625rem, env(safe-area-inset-right, 0px))',
        }}
      >
        <div className="flex shrink-0 flex-wrap items-center gap-2 short:flex-nowrap short:gap-1.5">
          <MangaTabBar
            activeId={tab}
            onChange={(nextTab) => {
              setTab(nextTab);
              setNotice(null);
            }}
            size="sm"
            items={[
              {
                id: 'profile',
                label: 'Hồ sơ',
                badge: claimableAchievementsCount || undefined,
                badgeTone: 'danger',
              },
              {
                id: 'missions',
                label: 'Nhiệm vụ',
                badge: claimableMissionsCount || undefined,
                badgeTone: 'danger',
              },
              { id: 'shop', label: 'Cửa hàng' },
            ]}
          />

          {/* Shop 5 Sub-Tabs placed right next to ClubHub Tabs (matching 24-shop-decor.png) */}
          {tab === 'shop' && (
            <div
              role="tablist"
              aria-label="Danh mục cửa hàng"
              className="ui-ink-border ui-shadow-xs inline-flex shrink-0 flex-wrap items-center gap-1 bg-white p-1 short:flex-nowrap short:gap-0.5 short:p-0.5"
            >
              {SHOP_SUB_TABS.map((st) => {
                const active = shopTab === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-shop-tab={st.id}
                    onClick={() => setShopTab(st.id)}
                    className={`ui-pressable min-h-[30px] cursor-pointer px-2.5 py-1 text-[11px] font-extrabold whitespace-nowrap transition-colors short:min-h-[28px] short:px-2 short:py-0.5 short:text-[10px] ${
                      active
                        ? 'ui-ink-border bg-[var(--ui-accent)] text-[var(--ui-ink)]'
                        : 'border-2 border-transparent text-[var(--ui-ink)] hover:bg-[var(--ui-soft)]'
                    }`}
                  >
                    {st.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right contextual badge per tab */}
        {tab === 'profile' && (
          <div className="ui-ink-border ui-shadow-xs hidden shrink-0 items-center gap-1.5 bg-white px-3 py-1 text-xs font-extrabold short:hidden sm:flex">
            <span className="text-[var(--ui-primary)]">Mùa giải 1</span>
            <span className="text-[var(--ui-muted)]">·</span>
            <span>Học viện Hinatazaka</span>
          </div>
        )}

        {tab === 'missions' && (
          <div className="ui-ink-border ui-shadow-xs flex shrink-0 items-center gap-2 bg-white px-2.5 py-1 text-xs font-extrabold short:hidden">
            {claimableMissionsCount > 0 && (
              <MangaTag variant="danger" mono>
                {claimableMissionsCount} SẴN SÀNG
              </MangaTag>
            )}
            <span className="hidden text-[11px] text-[var(--ui-muted)] sm:inline">
              Tiến độ hoàn thành: {completedMissionsCount}/{missions.length} nhiệm vụ
            </span>
            <div className="w-24 sm:w-32">
              <MangaProgressBar
                value={completedMissionsCount}
                max={missions.length}
                tone="primary"
                heightClass="h-2"
              />
            </div>
            <span className="font-mono-num text-xs font-black text-[var(--ui-primary)]">
              {missionCompletionPct}%
            </span>
          </div>
        )}
      </div>

      {/* Feedback Notice Banner */}
      {notice && (
        <div className="mx-2.5 mt-1.5 shrink-0 sm:mx-4">
          <div className="ui-ink-border ui-shadow-xs flex items-center justify-between gap-2 bg-[var(--ui-claimable)] px-3 py-1.5 text-xs font-extrabold text-[var(--ui-ink)]">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="cursor-pointer px-1 text-[11px] font-black text-[var(--ui-muted)] hover:text-[var(--ui-ink)]"
              aria-label="Đóng thông báo"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 1: PROFILE, CAREER STATS, TITLES, ACHIEVEMENTS & MATCH HISTORY   */}
      {/* ==================================================================== */}
      {tab === 'profile' && (
        <div
          className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-hidden px-2.5 py-2 short:gap-2 short:py-1.5 land:grid-cols-[minmax(215px,38%)_minmax(0,1fr)] sm:px-4 lg:grid-cols-[minmax(300px,38%)_minmax(0,1fr)]"
          style={{
            paddingLeft: 'max(0.625rem, env(safe-area-inset-left, 0px))',
            paddingRight: 'max(0.625rem, env(safe-area-inset-right, 0px))',
          }}
        >
          {/* Left Column: Identity + Stats + Most Played + Titles */}
          <aside className="sg-scroll ui-scroll-pad flex h-full min-h-0 flex-col gap-2.5 overflow-y-auto short:gap-1.5">
            {/* Club Identity Card */}
            <MangaCard variant="white" shadow="sm" tapeColor="cyan" className="p-3 short:p-2">
              <div className="flex items-center gap-3">
                <CharacterPortrait
                  characterId={captain.id}
                  className="ui-ink-border h-14 w-14 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-anton truncate text-lg tracking-wide text-[var(--ui-ink)] uppercase">
                      CLB HINATAZAKA
                    </span>
                    <MangaTag variant="primary" mono>
                      Lv.{save.level}
                    </MangaTag>
                  </div>
                  <div className="mt-0.5 text-xs font-bold text-[var(--ui-muted)]">
                    {equippedTitleLabel ? `★ ${equippedTitleLabel}` : 'Chưa trang bị danh hiệu'}
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <div className="flex-1">
                      <MangaProgressBar
                        value={save.exp}
                        max={expNeeded}
                        tone="primary"
                        heightClass="h-2"
                      />
                    </div>
                    <span className="font-mono-num shrink-0 text-[10px] font-extrabold text-[var(--ui-muted)]">
                      XP {save.exp}/{expNeeded}
                    </span>
                  </div>
                </div>
              </div>
            </MangaCard>

            {/* 2x3 Career Stats Grid */}
            <MangaCard variant="white" shadow="sm" className="p-2.5">
              <div className="grid grid-cols-3 gap-2">
                <div className="ui-ink-border bg-[var(--ui-soft)] p-2">
                  <div className="text-[10px] font-bold text-[var(--ui-muted)]">Số trận</div>
                  <div className="font-mono-num mt-0.5 text-sm font-black text-[var(--ui-ink)]">
                    {save.careerStats.matchesPlayed}
                  </div>
                </div>
                <div className="ui-ink-border bg-[var(--ui-soft)] p-2">
                  <div className="text-[10px] font-bold text-[var(--ui-muted)]">Tỉ lệ thắng</div>
                  <div className="font-mono-num mt-0.5 text-sm font-black text-[var(--ui-primary)]">
                    {winRatePct}%
                  </div>
                </div>
                <div className="ui-ink-border bg-[var(--ui-soft)] p-2">
                  <div className="text-[10px] font-bold text-[var(--ui-muted)]">Chuỗi max</div>
                  <div className="font-mono-num mt-0.5 text-sm font-black text-[var(--ui-ink)]">
                    {save.careerStats.bestWinStreak}
                  </div>
                </div>
                <div className="ui-ink-border bg-[var(--ui-soft)] p-2">
                  <div className="text-[10px] font-bold text-[var(--ui-muted)]">ACE</div>
                  <div className="font-mono-num mt-0.5 text-sm font-black text-[var(--ui-ink)]">
                    {save.careerStats.totalAces}
                  </div>
                </div>
                <div className="ui-ink-border bg-[var(--ui-soft)] p-2">
                  <div className="text-[10px] font-bold text-[var(--ui-muted)]">PERFECT</div>
                  <div className="font-mono-num mt-0.5 text-sm font-black text-[var(--ui-cyan)]">
                    {save.careerStats.totalPerfectHits}
                  </div>
                </div>
                <div className="ui-ink-border bg-[var(--ui-soft)] p-2">
                  <div className="text-[10px] font-bold text-[var(--ui-muted)]">Chắn / Đỡ</div>
                  <div className="font-mono-num mt-0.5 text-sm font-black text-[var(--ui-ink)]">
                    {save.careerStats.totalBlocksMade}/{save.careerStats.totalReceivesSucceeded}
                  </div>
                </div>
              </div>
            </MangaCard>

            {/* Most Played Characters */}
            <MangaCard variant="white" shadow="sm" className="p-3">
              {favoriteCharacters.length === 0 ? (
                <div className="flex items-center gap-2.5">
                  <div className="ui-ink-border flex h-9 w-9 shrink-0 items-center justify-center bg-[var(--ui-soft)] text-[var(--ui-primary)]">
                    <User className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-anton text-sm tracking-wide text-[var(--ui-ink)] uppercase">
                      Cầu thủ ra sân nhiều nhất
                    </div>
                    <p className="text-[11px] font-semibold text-[var(--ui-muted)]">
                      Hoàn thành trận đầu tiên để ghi nhận thống kê cầu thủ ưa thích.
                    </p>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="font-anton text-sm tracking-wide text-[var(--ui-ink)] uppercase">
                    Cầu thủ ra sân nhiều nhất
                  </div>
                  <div className="mt-2 flex flex-col gap-1.5">
                    {favoriteCharacters.map(({ char, count }, idx) => (
                      <div
                        key={char.id}
                        className="ui-ink-border flex items-center justify-between gap-2 bg-[var(--ui-soft)] px-2.5 py-1.5"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="font-mono-num text-xs font-black text-[var(--ui-primary)]">
                            #{idx + 1}
                          </span>
                          <CharacterPortrait
                            characterId={char.id}
                            className="ui-ink-border h-7 w-7 shrink-0"
                          />
                          <span className="truncate text-xs font-extrabold text-[var(--ui-ink)]">
                            {char.name}
                          </span>
                        </div>
                        <span className="font-mono-num shrink-0 text-[11px] font-black text-[var(--ui-muted)]">
                          {count} trận
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </MangaCard>

            {/* Titles Grid */}
            <MangaCard variant="white" shadow="sm" className="p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-anton text-sm tracking-wide text-[var(--ui-ink)] uppercase">
                  Danh hiệu ({titles.filter((t) => t.unlocked).length}/{titles.length})
                </span>
                {save.equippedTitleId ? (
                  <button
                    type="button"
                    onClick={() => handleEquipTitle(null)}
                    className="cursor-pointer text-[11px] font-extrabold text-[var(--ui-primary)] underline hover:text-[var(--ui-ink)]"
                  >
                    Gỡ danh hiệu
                  </button>
                ) : (
                  <span className="text-[10px] font-bold text-[var(--ui-muted)]">Đang khóa</span>
                )}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {titles.map((t) => {
                  const isEquipped = save.equippedTitleId === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      disabled={!t.unlocked}
                      onClick={() => handleEquipTitle(t.id, t.label)}
                      title={
                        t.unlocked
                          ? `Chọn danh hiệu: ${t.label}`
                          : `Hoàn thành thành tựu “${t.sourceAchievementTitle}” để mở khóa`
                      }
                      className={`ui-pressable flex min-h-[32px] items-center justify-center gap-1 border-2 px-2 py-1 text-center text-[11px] font-extrabold transition-colors ${
                        isEquipped
                          ? 'border-[var(--ui-ink)] bg-[var(--ui-equipped)] text-white'
                          : t.unlocked
                            ? 'cursor-pointer border-[var(--ui-ink)] bg-white text-[var(--ui-ink)] hover:bg-[var(--ui-claimable)]'
                            : 'cursor-not-allowed border-[var(--ui-ink)]/30 bg-[var(--ui-soft)] text-[var(--ui-muted)] opacity-75'
                      }`}
                    >
                      {!t.unlocked && <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />}
                      <span className="truncate">
                        {isEquipped ? '★ ' : ''}
                        {t.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </MangaCard>
          </aside>

          {/* Right Column: Achievements / Match History */}
          <MangaCard variant="white" shadow="md" className="flex min-h-0 flex-col overflow-hidden p-3">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--ui-ink)] pb-2.5">
              <MangaTabBar
                size="sm"
                activeId={profileRightTab}
                onChange={setProfileRightTab}
                items={[
                  {
                    id: 'achievements',
                    label: `Thành tựu (${completedAchievementsCount}/${achievements.length})`,
                  },
                  {
                    id: 'history',
                    label: `Lịch sử đấu (${save.matchHistory.length})`,
                  },
                ]}
              />
              <div className="ui-ink-border flex items-center gap-1.5 bg-[var(--ui-ink)] px-2.5 py-1.5 text-xs font-extrabold text-[var(--ui-accent)]">
                <Trophy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="font-mono-num">
                  Cúp vô địch: {save.tournamentHistory.filter((h) => h.playerWon).length}
                </span>
              </div>
            </div>

            <div className="sg-scroll ui-scroll-pad min-h-0 flex-1 overflow-y-auto">
              {profileRightTab === 'achievements' ? (
                <div className="flex flex-col gap-2.5">
                  {achievements.map((a) => (
                    <MangaCard
                      key={a.def.id}
                      variant={a.canClaim ? 'claimable' : 'soft'}
                      shadow={a.canClaim ? 'xs' : 'none'}
                      className="flex items-center justify-between gap-3 p-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-anton text-base tracking-wide text-[var(--ui-ink)] uppercase">
                            {a.def.title}
                          </span>
                          <MangaTag variant="white" mono>
                            {a.progress}/{a.def.target}
                          </MangaTag>
                        </div>
                        <p className="mt-0.5 text-xs font-semibold text-[var(--ui-muted)]">
                          {a.def.description}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <MangaTag variant="primary">
                            Danh hiệu: {a.def.rewardTitleLabel}
                          </MangaTag>
                          <span className="font-mono-num text-[11px] font-black text-[var(--ui-primary)]">
                            +{a.def.rewardGems} Ngọc · +{a.def.rewardCoins} Xu
                            {a.def.rewardTickets > 0 ? ` · +${a.def.rewardTickets} Vé` : ''}
                          </span>
                        </div>
                        <div className="mt-2">
                          <MangaProgressBar
                            value={a.progress}
                            max={a.def.target}
                            tone={a.canClaim ? 'accent' : 'primary'}
                            heightClass="h-2"
                          />
                        </div>
                      </div>

                      <MangaButton
                        variant={a.canClaim ? 'primary' : a.claimed ? 'equipped' : 'white'}
                        size="sm"
                        disabled={!a.canClaim}
                        onClick={() => handleClaimAchievement(a.def.id, a.def.title)}
                      >
                        {a.claimed ? 'Đã nhận' : a.canClaim ? 'Nhận thưởng' : 'Chưa đạt'}
                      </MangaButton>
                    </MangaCard>
                  ))}
                </div>
              ) : save.matchHistory.length === 0 ? (
                <div className="flex h-full min-h-[180px] flex-col items-center justify-center border-2 border-dashed border-[var(--ui-ink)]/30 bg-[var(--ui-soft)] p-6 text-center">
                  <div className="font-anton text-lg tracking-wide text-[var(--ui-ink)] uppercase">
                    Chưa có lịch sử trận đấu
                  </div>
                  <p className="mt-1 max-w-sm text-xs font-semibold text-[var(--ui-muted)]">
                    Chơi một trận Đấu nhanh, Cốt truyện, Giải đấu hoặc Sự kiện để hệ thống tự động lưu
                    kết quả thi đấu gần nhất tại đây.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {save.matchHistory.map((m) => {
                    const char = getCharacterById(m.characterId);
                    return (
                      <div
                        key={m.id}
                        className="ui-ink-border flex items-center justify-between gap-2.5 bg-[var(--ui-soft)] px-3 py-2"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <CharacterPortrait
                            characterId={char.id}
                            className="ui-ink-border h-9 w-9 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <MangaTag variant={m.playerWon ? 'equipped' : 'danger'}>
                                {m.playerWon ? 'THẮNG' : 'THUA'}
                              </MangaTag>
                              <MangaTag variant="dark">
                                {MODE_LABELS[m.mode] ?? m.mode}
                              </MangaTag>
                              <span className="truncate text-xs font-extrabold text-[var(--ui-ink)]">
                                vs {m.opponentName}
                              </span>
                            </div>
                            <div className="font-mono-num mt-0.5 text-[11px] font-semibold text-[var(--ui-muted)]">
                              {char.name} · {m.eventTitle ? `${m.eventTitle} · ` : ''}
                              {m.dateIso.slice(0, 10)}
                            </div>
                          </div>
                        </div>
                        <div className="font-mono-num shrink-0 text-base font-black text-[var(--ui-ink)]">
                          {m.leftScore} – {m.rightScore}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </MangaCard>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 2: MISSIONS (2-column Claimable vs In-Progress per 15-quests.png) */}
      {/* ==================================================================== */}
      {tab === 'missions' && (
        <div
          className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-hidden px-2.5 py-2 short:gap-2 short:py-1.5 land:grid-cols-[1.28fr_1fr] sm:px-4"
          style={{
            paddingLeft: 'max(0.625rem, env(safe-area-inset-left, 0px))',
            paddingRight: 'max(0.625rem, env(safe-area-inset-right, 0px))',
          }}
        >
          {/* Left Panel: Claimable Missions */}
          <MangaCard variant="white" shadow="md" className="flex h-full min-h-0 flex-col overflow-hidden p-3 short:p-2">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b-2 border-[var(--ui-ink)] pb-2 short:pb-1">
              <span className="font-anton text-base tracking-wide text-[var(--ui-ink)] uppercase short:text-sm">
                CÓ THỂ NHẬN THƯỞNG ({claimableMissionsCount})
              </span>
              <span className="text-xs font-extrabold text-[var(--ui-primary)] short:text-[10px]">
                Hoàn thành 100%
              </span>
            </div>

            <div className="sg-scroll ui-scroll-pad h-full min-h-0 flex-1 overflow-y-auto">
              {claimableMissions.length === 0 ? (
                <div className="flex h-full min-h-[160px] flex-col items-center justify-center border-2 border-dashed border-[var(--ui-ink)]/25 bg-[var(--ui-soft)] p-6 text-center">
                  <div className="font-anton text-base tracking-wide text-[var(--ui-ink)] uppercase">
                    Chưa có phần thưởng chờ nhận
                  </div>
                  <p className="mt-1 max-w-xs text-xs font-semibold text-[var(--ui-muted)]">
                    Hoàn thành các mục tiêu ở cột bên phải để mở khóa Ngọc, Vé Chiêu Mộ và Xu CLB.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {claimableMissions.map((m) => (
                    <MangaCard
                      key={m.def.id}
                      variant="claimable"
                      shadow="xs"
                      className="flex items-center justify-between gap-3 p-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-anton text-base tracking-wide text-[var(--ui-ink)] uppercase">
                            {m.def.title}
                          </span>
                          <MangaTag variant="white" mono>
                            {m.progress}/{m.def.target}
                          </MangaTag>
                        </div>
                        <p className="mt-0.5 text-[11px] font-semibold text-[var(--ui-muted)]">
                          {m.def.description}
                        </p>
                        <div className="mt-1.5">
                          <MangaProgressBar
                            value={m.progress}
                            max={m.def.target}
                            tone="primary"
                            heightClass="h-2"
                          />
                        </div>
                        <div className="font-mono-num mt-1.5 text-[11px] font-black text-[var(--ui-primary)]">
                          {[
                            m.def.rewardGems > 0 ? `+${m.def.rewardGems} Ngọc` : null,
                            m.def.rewardTickets > 0 ? `+${m.def.rewardTickets} Vé` : null,
                            m.def.rewardCoins > 0 ? `+${m.def.rewardCoins} Xu` : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                      </div>

                      <MangaButton
                        variant="primary"
                        size="md"
                        font="anton"
                        onClick={() => handleClaimMission(m.def.id, m.def.title)}
                      >
                        NHẬN THƯỞNG
                      </MangaButton>
                    </MangaCard>
                  ))}
                </div>
              )}
            </div>
          </MangaCard>

          {/* Right Panel: In-Progress + Claimed Missions + Newbie Tip */}
          <MangaCard variant="white" shadow="md" className="flex h-full min-h-0 flex-col overflow-hidden p-3 short:p-2">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b-2 border-[var(--ui-ink)] pb-2 short:pb-1">
              <span className="font-anton text-base tracking-wide text-[var(--ui-ink)] uppercase short:text-sm">
                ĐANG THỰC HIỆN ({inProgressMissions.length})
              </span>
              <span className="text-xs font-bold text-[var(--ui-muted)] short:text-[10px]">Chưa đạt</span>
            </div>

            <div className="sg-scroll ui-scroll-pad h-full min-h-0 flex-1 overflow-y-auto">
              <div className="flex flex-col gap-2.5 short:gap-1.5">
                {inProgressMissions.map((m) => (
                  <div
                    key={m.def.id}
                    className="ui-ink-border flex items-center justify-between gap-3 bg-[var(--ui-soft)] p-3 short:gap-2 short:p-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-anton text-base tracking-wide text-[var(--ui-ink)] uppercase short:text-sm">
                          {m.def.title}
                        </span>
                        <MangaTag variant="white" mono>
                          {m.progress}/{m.def.target}
                        </MangaTag>
                      </div>
                      <p className="mt-0.5 text-[11px] font-semibold text-[var(--ui-muted)] short:line-clamp-1 short:text-[10px]">
                        {m.def.description}
                      </p>
                      <div className="mt-1.5 short:mt-1">
                        <MangaProgressBar
                          value={m.progress}
                          max={m.def.target}
                          tone="primary"
                          heightClass="h-2 short:h-1.5"
                        />
                      </div>
                      <div className="font-mono-num mt-1 text-[10px] font-extrabold text-[var(--ui-muted)]">
                        {[
                          m.def.rewardGems > 0 ? `+${m.def.rewardGems} Ngọc` : null,
                          m.def.rewardTickets > 0 ? `+${m.def.rewardTickets} Vé` : null,
                          m.def.rewardCoins > 0 ? `+${m.def.rewardCoins} Xu` : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    </div>

                    <MangaButton variant="white" size="sm" disabled className="short:px-2 short:text-[10px]">
                      Chưa đạt
                    </MangaButton>
                  </div>
                ))}

                {claimedMissions.length > 0 && (
                  <div className="mt-1 space-y-2 border-t-2 border-[var(--ui-ink)]/15 pt-2.5 short:space-y-1.5 short:pt-1.5">
                    <div className="text-[11px] font-black tracking-wider text-[var(--ui-muted)] uppercase">
                      Đã hoàn thành ({claimedMissions.length})
                    </div>
                    {claimedMissions.map((m) => (
                      <div
                        key={m.def.id}
                        className="ui-ink-border flex items-center justify-between gap-2 bg-white px-3 py-2 opacity-75 short:px-2 short:py-1.5"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-extrabold text-[var(--ui-ink)]">
                            {m.def.title}
                          </div>
                          <div className="text-[10px] font-semibold text-[var(--ui-muted)] ui-compact-hide">
                            {m.def.description}
                          </div>
                        </div>
                        <MangaTag variant="equipped">Đã nhận</MangaTag>
                      </div>
                    ))}
                  </div>
                )}

                {/* Dark Newbie Tip Card in normal document flow at bottom of right column (never overlaps list) */}
                <div className="ui-ink-border bg-[var(--ui-ink)] px-3 py-2.5 text-white short:px-2.5 short:py-1.5">
                  <div className="text-[11px] font-black text-[var(--ui-accent)] uppercase short:text-[10px]">
                    Nhiệm vụ tân thủ
                  </div>
                  <p className="mt-0.5 text-[11px] font-medium text-white/90 short:text-[10px]">
                    Nhấn nút Nhận thưởng màu vàng để nhận Ngọc, Vé Chiêu Mộ và Xu CLB ngay lập tức.
                  </p>
                </div>
              </div>
            </div>
          </MangaCard>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 3: 5-TAB SHOP & FRAGMENT EXCHANGE (matching 24-shop-decor.png)   */}
      {/* ==================================================================== */}
      {tab === 'shop' && (
        <div
          className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-hidden px-2.5 py-2 short:gap-2 short:py-1.5 land:grid-cols-[minmax(175px,28%)_minmax(0,1fr)] sm:px-4 lg:grid-cols-[minmax(250px,28%)_minmax(0,1fr)]"
          style={{
            paddingLeft: 'max(0.625rem, env(safe-area-inset-left, 0px))',
            paddingRight: 'max(0.625rem, env(safe-area-inset-right, 0px))',
          }}
        >
          {/* Left Column: Wallet + Tiered Fragment Inventory + Equipped Cosmetics */}
          <aside className="sg-scroll ui-scroll-pad flex h-full min-h-0 flex-col gap-2.5 overflow-y-auto short:gap-1.5">
            {/* Wallet Card */}
            <MangaCard variant="white" shadow="sm" className="p-3 short:p-2">
              <div className="font-anton text-sm tracking-wide text-[var(--ui-ink)] uppercase short:text-xs">
                VÍ TÀI NGUYÊN
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 short:mt-1 short:gap-1">
                <div className="ui-ink-border bg-[var(--ui-soft)] p-2 short:p-1.5">
                  <div className="text-[10px] font-bold text-[var(--ui-muted)] short:text-[9px]">Xu CLB</div>
                  <div className="font-mono-num text-sm font-black text-[var(--ui-ink)] short:text-xs">
                    {save.coins.toLocaleString('vi-VN')}
                  </div>
                </div>
                <div className="ui-ink-border bg-[var(--ui-soft)] p-2">
                  <div className="text-[10px] font-bold text-[var(--ui-muted)]">Ngọc Tinh Tú</div>
                  <div className="font-mono-num text-sm font-black text-[var(--ui-primary)]">
                    {save.gems.toLocaleString('vi-VN')}
                  </div>
                </div>
                <div className="ui-ink-border bg-[var(--ui-soft)] p-2">
                  <div className="text-[10px] font-bold text-[var(--ui-muted)]">Vé Chiêu Mộ</div>
                  <div className="font-mono-num text-sm font-black text-[var(--ui-primary)]">
                    {save.recruitTickets.toLocaleString('vi-VN')}
                  </div>
                </div>
                <div className="ui-ink-border bg-[#FFF1F2] p-2">
                  <div className="text-[10px] font-bold text-[#BE123C]">Vé Đặc Biệt (SS)</div>
                  <div className="font-mono-num text-sm font-black text-[#E11D48]">
                    {(save.specialTickets ?? 0).toLocaleString('vi-VN')}
                  </div>
                </div>
                <div className="ui-ink-border col-span-2 flex items-center justify-between bg-[var(--ui-soft)] px-2.5 py-1.5">
                  <div className="text-[10px] font-bold text-[var(--ui-muted)]">Nước Tăng Lực</div>
                  <div className="font-mono-num text-xs font-black text-[var(--ui-ink)]">
                    {save.energyDrinkCount ?? 0} bình
                  </div>
                </div>
              </div>
            </MangaCard>

            {/* Tiered Fragment Inventory Card */}
            <MangaCard variant="white" shadow="sm" className="p-3">
              <div className="font-anton text-sm tracking-wide text-[var(--ui-ink)] uppercase">
                KHO MẢNH THỨC TỈNH
              </div>
              <div className="mt-2 grid grid-cols-5 gap-1.5 text-center">
                {(['C', 'B', 'A', 'S', 'S+'] as CharacterRarity[]).map((tier) => (
                  <div
                    key={tier}
                    className={`ui-ink-border py-1.5 ${RARITY_BADGE_CLASS[tier]}`}
                  >
                    <div className="text-[10px] font-black leading-none">
                      {tier === 'S+' ? 'S+ ★' : tier}
                    </div>
                    <div className="font-mono-num mt-1 text-xs font-black leading-none">
                      {tiered[tier] ?? 0}
                    </div>
                  </div>
                ))}
              </div>
              <MangaButton
                variant="primary"
                size="sm"
                font="anton"
                fullWidth
                className="mt-2.5"
                onClick={() => setExchangeModalOpen(true)}
              >
                QUẦY ĐỔI MẢNH
              </MangaButton>
            </MangaCard>

            {/* Equipped In-Match Cosmetics Card */}
            <MangaCard variant="white" shadow="sm" className="p-3">
              <div className="font-anton text-sm tracking-wide text-[var(--ui-ink)] uppercase">
                ĐANG TRANG BỊ RA SÂN
              </div>
              <div className="mt-2 space-y-1.5">
                <div className="ui-ink-border flex items-center justify-between gap-2 bg-[var(--ui-soft)] px-2.5 py-1.5">
                  <span className="text-[11px] font-semibold text-[var(--ui-muted)]">Bóng thi đấu</span>
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-[11px] font-black text-[var(--ui-ink)]">
                      {activeSkinPalette.name}
                    </span>
                    {save.equippedBallSkinId !== 'default' && (
                      <button
                        type="button"
                        onClick={() => {
                          onEquipBallSkin('default');
                          setNotice('Đã đổi về Bóng Chuẩn Giải Đấu');
                        }}
                        className="cursor-pointer text-[10px] font-extrabold text-[var(--ui-primary)] underline"
                      >
                        Mặc định
                      </button>
                    )}
                  </div>
                </div>

                <div className="ui-ink-border flex items-center justify-between gap-2 bg-[var(--ui-soft)] px-2.5 py-1.5">
                  <span className="text-[11px] font-semibold text-[var(--ui-muted)]">Giày thi đấu</span>
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-[11px] font-black text-[var(--ui-ink)]">
                      {activeShoePalette.name}
                    </span>
                    {save.equippedShoeId !== 'default' && (
                      <button
                        type="button"
                        onClick={() => {
                          onEquipShoe('default');
                          setNotice('Đã đổi về Giày CLB Chuẩn');
                        }}
                        className="cursor-pointer text-[10px] font-extrabold text-[var(--ui-primary)] underline"
                      >
                        Mặc định
                      </button>
                    )}
                  </div>
                </div>

                <div className="ui-ink-border flex items-center justify-between gap-2 bg-[var(--ui-soft)] px-2.5 py-1.5">
                  <span className="text-[11px] font-semibold text-[var(--ui-muted)]">Skin Sân Đấu CLB</span>
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-[11px] font-black text-[var(--ui-primary)]">
                      {save.equippedCourtSkin
                        ? getCourtThemeDef(save.equippedCourtSkin).name
                        : 'Sân mặc định'}
                    </span>
                    {save.equippedCourtSkin !== null && onEquipCourtSkin && (
                      <button
                        type="button"
                        onClick={() => {
                          const res = onEquipCourtSkin(null);
                          setNotice(res.message);
                        }}
                        className="cursor-pointer text-[10px] font-extrabold text-[var(--ui-muted)] underline"
                      >
                        Mặc định
                      </button>
                    )}
                  </div>
                </div>

                <div className="ui-ink-border flex items-center justify-between gap-2 bg-[var(--ui-soft)] px-2.5 py-1.5">
                  <span className="text-[11px] font-semibold text-[var(--ui-muted)]">Hiệu ứng VFX</span>
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-[11px] font-black text-[var(--ui-cobalt)]">
                      {activeVfxPack.shortLabel}
                    </span>
                    {activeVfxPackId !== 'additive_atlas' && onEquipVfxPack && (
                      <button
                        type="button"
                        onClick={() => {
                          onEquipVfxPack('additive_atlas');
                          setNotice('Đã đổi về bộ VFX Additive Atlas + Impact Frame (Mặc định)!');
                        }}
                        className="cursor-pointer text-[10px] font-extrabold text-[var(--ui-primary)] underline"
                      >
                        Mặc định
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </MangaCard>
          </aside>

          {/* Right Column: Contextual Header + 3-Col Shop Items Grid */}
          <div className="flex min-h-0 flex-col gap-2 overflow-hidden">
            {shopTab === 'fragments' && (
              <div className="ui-ink-border ui-shadow-xs flex shrink-0 flex-wrap items-center justify-between gap-2 bg-white px-3 py-2">
                <span className="text-xs font-extrabold text-[var(--ui-ink)]">
                  Gộp mảnh bậc thấp lên bậc cao (C → B → A → S → S+) tại Quầy Đổi Mảnh.
                </span>
                <MangaButton variant="cobalt" size="xs" onClick={() => setExchangeModalOpen(true)}>
                  Đổi Mảnh C→B→A→S→S+
                </MangaButton>
              </div>
            )}

            {shopTab === 'training' && (
              <div className="ui-ink-border ui-shadow-xs flex shrink-0 flex-wrap items-center justify-between gap-2 bg-white px-3 py-2">
                <div className="flex items-center gap-2">
                  <CharacterPortrait
                    characterId={validTrainingTargetId}
                    className="ui-ink-border h-8 w-8"
                  />
                  <div>
                    <div className="text-[10px] font-bold text-[var(--ui-muted)]">
                      Cầu thủ nhận Băng Đô Tập Luyện (+120 EXP)
                    </div>
                    <div className="text-xs font-black text-[var(--ui-ink)]">
                      {trainingTargetChar.name} · Tập Lv.{trainingTargetLevel}
                    </div>
                  </div>
                </div>
                <select
                  aria-label="Chọn nhân vật nhận EXP tập luyện"
                  value={validTrainingTargetId}
                  onChange={(e) => setTrainingTargetId(e.target.value)}
                  className="ui-ink-border cursor-pointer bg-[var(--ui-soft)] px-2.5 py-1.5 text-xs font-extrabold text-[var(--ui-ink)]"
                >
                  {save.unlockedCharacterIds.map((cid) => {
                    const ch = getCharacterById(cid);
                    return (
                      <option key={cid} value={cid}>
                        {ch.name} ({ch.role}) · Lv.{getCharacterTrainingLevel(save, cid)}
                      </option>
                    );
                  })}
                </select>
              </div>
            )}

            {shopTab === 'cosmetics' && (
              <div className="ui-ink-border ui-shadow-xs flex shrink-0 flex-wrap items-center justify-between gap-2 bg-white px-3 py-2">
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-extrabold text-[var(--ui-ink)]">
                    Gói VFX đang dùng: <span className="text-[var(--ui-cobalt)]">{activeVfxPack.name}</span>
                  </div>
                  <div className="text-[11px] font-semibold text-[var(--ui-muted)]">
                    {activeVfxPack.description}
                  </div>
                </div>
                {onEquipVfxPack && (
                  <div className="flex shrink-0 items-center gap-1.5">
                    <MangaButton
                      variant={activeVfxPackId === 'additive_atlas' ? 'equipped' : 'soft'}
                      size="xs"
                      disabled={activeVfxPackId === 'additive_atlas'}
                      onClick={() => {
                        onEquipVfxPack('additive_atlas');
                        setNotice('Đã trang bị VFX Additive Atlas + Impact Frame (Mặc định)!');
                      }}
                    >
                      {activeVfxPackId === 'additive_atlas' ? '✓ Additive Atlas' : 'Dùng Additive Atlas'}
                    </MangaButton>
                    {unlockedVfxPacks.includes('classic_cel') && (
                      <MangaButton
                        variant={activeVfxPackId === 'classic_cel' ? 'equipped' : 'cobalt'}
                        size="xs"
                        disabled={activeVfxPackId === 'classic_cel'}
                        onClick={() => {
                          onEquipVfxPack('classic_cel');
                          setNotice('Đã trang bị VFX Classic Anime (Bộ Cũ)!');
                        }}
                      >
                        {activeVfxPackId === 'classic_cel' ? '✓ Classic Cũ' : 'Dùng Classic Cũ'}
                      </MangaButton>
                    )}
                  </div>
                )}
              </div>
            )}

            {shopTab === 'cosmetics' && (
              <div className="ui-ink-border ui-shadow-xs flex shrink-0 flex-wrap items-center justify-between gap-2 bg-white px-3 py-2">
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-extrabold text-[var(--ui-ink)]">
                    Phong cách nhân vật: <span className="text-[var(--ui-cobalt)]">{activeCharStyle.name}</span>
                  </div>
                  <div className="text-[11px] font-semibold text-[var(--ui-muted)]">
                    {activeCharStyle.description}
                  </div>
                </div>
                {onEquipCharStyle && (
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    {Object.values(CHAR_STYLE_CATALOG)
                      .filter((style) => unlockedCharStyles.includes(style.id))
                      .map((style) => {
                        const isEquipped = activeCharStyleId === style.id;
                        return (
                          <MangaButton
                            key={style.id}
                            variant={isEquipped ? 'equipped' : style.id === 'the_spike_puppet' ? 'soft' : 'cobalt'}
                            size="xs"
                            disabled={isEquipped}
                            onClick={() => {
                              onEquipCharStyle(style.id);
                              setNotice(`Đã trang bị ${style.name}!`);
                            }}
                          >
                            {isEquipped ? `✓ ${style.shortLabel}` : `Dùng ${style.shortLabel}`}
                          </MangaButton>
                        );
                      })}
                  </div>
                )}
              </div>
            )}

            {shopTab === 'court_skins' && (
              <div className="ui-ink-border ui-shadow-xs flex shrink-0 flex-wrap items-center justify-between gap-2 bg-white px-3 py-2">
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-extrabold text-[var(--ui-ink)]">
                    Áp dụng Skin đang trang bị cho cả Cốt truyện, Giải đấu & Sự kiện
                  </div>
                  <div className="text-[11px] font-semibold text-[var(--ui-muted)]">
                    Khi tắt: Cốt truyện, Giải đấu & Sự kiện giữ sân đặc trưng; Đấu nhanh, Luyện tập & Online luôn dùng Skin trang bị.
                  </div>
                </div>
                <MangaButton
                  role="switch"
                  data-testid="toggle-override-story-court"
                  aria-checked={Boolean(save.overrideStoryCourtWithSkin)}
                  variant={save.overrideStoryCourtWithSkin ? 'equipped' : 'soft'}
                  size="sm"
                  onClick={() => {
                    const nextVal = !save.overrideStoryCourtWithSkin;
                    onToggleOverrideStoryCourtWithSkin?.(nextVal);
                    setNotice(
                      nextVal
                        ? 'Đã bật: Dùng Skin Sân trang bị trong cả Cốt truyện, Giải đấu & Sự kiện!'
                        : 'Đã tắt: Cốt truyện, Giải đấu & Sự kiện dùng sân mặc định theo bối cảnh.'
                    );
                  }}
                >
                  {save.overrideStoryCourtWithSkin ? '✓ Đang bật ghi đè' : 'Đang tắt ghi đè'}
                </MangaButton>
              </div>
            )}

            <div className="sg-scroll ui-scroll-pad h-full min-h-0 flex-1 overflow-y-auto">
              {shopTab === 'court_skins' ? (
                <div className="grid grid-cols-1 gap-3 short:gap-1.5 land:grid-cols-3 sm:grid-cols-2 xl:grid-cols-3">
                  {ALL_COURT_SKINS.map((skin) => {
                    const skinId = skin.id as CourtSkinId;
                    const ownedList = save.ownedCourtSkins ?? ['skin_hinatazaka'];
                    const isOwned = ownedList.includes(skinId);
                    const isEquipped = save.equippedCourtSkin === skinId;
                    const price = skin.price ?? 0;
                    const currency = skin.currency ?? 'coins';
                    const canAfford =
                      currency === 'coins' ? save.coins >= price : save.gems >= price;
                    const tier = skin.skinTier ?? 'Thường';
                    const tierVariant = COURT_SKIN_TIER_VARIANT[tier];
                    const thumbUrl = thumbnails[skinId];

                    return (
                      <MangaCard
                        key={skin.id}
                        data-testid={`court-skin-card-${skin.id}`}
                        variant={isEquipped ? 'claimable' : 'white'}
                        shadow="sm"
                        className="flex flex-col justify-between p-3 short:p-2"
                      >
                        <div>
                          <div className="ui-ink-border relative overflow-hidden bg-[var(--ui-ink)]">
                            {thumbUrl ? (
                              <img
                                src={thumbUrl}
                                alt={skin.name}
                                loading="lazy"
                                draggable={false}
                                className="block aspect-video w-full object-cover"
                              />
                            ) : (
                              <div
                                className="aspect-video w-full"
                                style={{ backgroundColor: skin.swatchColor }}
                              />
                            )}
                            <div className="absolute top-1.5 left-1.5">
                              <MangaTag variant={tierVariant}>{tier}</MangaTag>
                            </div>
                            {skin.clubTag && (
                              <div className="absolute top-1.5 right-1.5">
                                <MangaTag variant="dark">{skin.clubTag}</MangaTag>
                              </div>
                            )}
                          </div>

                          <div className="mt-2 flex items-start justify-between gap-1.5 short:mt-1">
                            <span className="font-anton line-clamp-1 text-base tracking-wide text-[var(--ui-ink)] uppercase short:text-xs">
                              {skin.name}
                            </span>
                            <MangaTag variant="soft" mono>
                              {price === 0
                                ? 'Mặc định'
                                : `${price.toLocaleString('vi-VN')} ${currency === 'coins' ? 'Xu' : 'Ngọc'}`}
                            </MangaTag>
                          </div>
                          <p className="mt-1 line-clamp-2 text-xs font-medium text-[var(--ui-muted)] ui-compact-hide">
                            {skin.subtitle}
                          </p>
                        </div>

                        <div className="mt-3 flex items-center gap-1.5 short:mt-1.5 short:gap-1">
                          <MangaButton
                            variant="soft"
                            size="xs"
                            className="short:px-1.5 short:text-[10px]"
                            data-testid={`btn-preview-court-skin-${skin.id}`}
                            onClick={() => setPreviewCourtSkinId(skinId)}
                          >
                            Xem thử
                          </MangaButton>

                          {isOwned ? (
                            <MangaButton
                              variant={isEquipped ? 'equipped' : 'cobalt'}
                              size="sm"
                              className="flex-1 short:min-h-[30px] short:px-1.5 short:text-[10px]"
                              data-testid={`btn-action-court-skin-${skin.id}`}
                              onClick={() => {
                                if (!onEquipCourtSkin) return;
                                const res = onEquipCourtSkin(isEquipped ? null : skinId);
                                setNotice(res.message);
                              }}
                            >
                              {isEquipped ? '✓ Đang dùng' : 'Trang bị'}
                            </MangaButton>
                          ) : (
                            <MangaButton
                              variant="primary"
                              size="sm"
                              className="font-mono-num flex-1 short:min-h-[30px] short:px-1.5 short:text-[10px]"
                              data-testid={`btn-action-court-skin-${skin.id}`}
                              disabled={!canAfford}
                              onClick={() => {
                                if (!onPurchaseCourtSkin) return;
                                const res = onPurchaseCourtSkin(skinId);
                                setNotice(res.message);
                              }}
                            >
                              {`Mua · ${price.toLocaleString('vi-VN')} ${currency === 'coins' ? 'Xu' : 'Ngọc'}`}
                            </MangaButton>
                          )}
                        </div>
                      </MangaCard>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 short:gap-1.5 land:grid-cols-3 sm:grid-cols-2 xl:grid-cols-3">
                  {shopItemsInTab.map((item) => {
                    const status = getShopItemLimitStatus(save, item.id);
                    const canAfford =
                      item.currency === 'coins' ? save.coins >= item.cost : save.gems >= item.cost;
                    const limitReached = status.remaining !== null && status.remaining <= 0;

                    return (
                      <MangaCard
                        key={item.id}
                        variant="white"
                        shadow="sm"
                        className="flex flex-col justify-between p-3.5 short:p-2"
                      >
                        <div>
                          <div className="short:scale-90 short:origin-top-left">
                            <ShopItemSvgIcon
                              kind={item.iconKind}
                              accentColor={item.accentColor}
                              ballSkinId={item.ballSkinId}
                              shoeId={item.shoeId}
                            />
                          </div>
                          <div className="mt-2 font-anton text-base leading-tight tracking-wide text-[var(--ui-ink)] uppercase short:mt-1 short:text-xs">
                            {item.name}
                          </div>
                          <div className="mt-0.5 text-[11px] font-bold text-[var(--ui-muted)] short:text-[10px]">
                            {status.label}
                          </div>
                          <p className="mt-1.5 text-xs leading-snug font-medium text-[var(--ui-muted)] short:mt-0.5 short:line-clamp-2 short:text-[10px]">
                            {item.description}
                          </p>
                        </div>

                        {status.ownedCosmetic ? (
                          <MangaButton
                            variant={status.equippedCosmetic ? 'equipped' : 'cobalt'}
                            size="sm"
                            fullWidth
                            className="mt-3 short:mt-1.5 short:min-h-[30px] short:px-1.5 short:text-[10px]"
                            disabled={status.equippedCosmetic}
                            onClick={() => {
                              if (item.ballSkinId) {
                                onEquipBallSkin(item.ballSkinId);
                                setNotice(`Đã trang bị ${item.name}!`);
                              } else if (item.shoeId) {
                                onEquipShoe(item.shoeId);
                                setNotice(`Đã mang ${item.name}!`);
                              } else if (item.vfxPackId && onEquipVfxPack) {
                                onEquipVfxPack(item.vfxPackId);
                                setNotice(`Đã trang bị ${item.name}!`);
                              } else if (item.charStyleId && onEquipCharStyle) {
                                onEquipCharStyle(item.charStyleId);
                                setNotice(`Đã trang bị ${item.name}!`);
                              }
                            }}
                          >
                            {status.equippedCosmetic ? '✓ Đang trang bị' : 'Trang bị ngay'}
                          </MangaButton>
                        ) : item.id === 'shop_special_ticket_gems' ? (
                          <div className="mt-3 flex items-center gap-1.5 short:mt-1.5 short:gap-1">
                            <MangaButton
                              variant="primary"
                              size="sm"
                              className="font-mono-num flex-1 short:min-h-[30px] short:px-1.5 short:text-[10px]"
                              data-testid="btn-buy-special-ticket-1"
                              disabled={save.gems < item.cost}
                              onClick={() => handleBuy(item.id, 1)}
                            >
                              ×1 · {item.cost} Ngọc
                            </MangaButton>
                            <MangaButton
                              variant="dark"
                              size="sm"
                              className="font-mono-num shrink-0 short:min-h-[30px] short:px-1.5 short:text-[10px]"
                              data-testid="btn-buy-special-ticket-10"
                              disabled={save.gems < item.cost * 10}
                              onClick={() => handleBuy(item.id, 10)}
                            >
                              ×10
                            </MangaButton>
                          </div>
                        ) : (
                          <MangaButton
                            variant="primary"
                            size="sm"
                            fullWidth
                            className="font-mono-num mt-3 short:mt-1.5 short:min-h-[30px] short:px-1.5 short:text-[10px]"
                            disabled={!canAfford || limitReached}
                            onClick={() => handleBuy(item.id, 1)}
                          >
                            {limitReached
                              ? 'Hết lượt kỳ này'
                              : `Mua · ${item.cost} ${item.currency === 'coins' ? 'Xu' : 'Ngọc'}`}
                          </MangaButton>
                        )}
                      </MangaCard>
                    );
                  })}

                  {/* Gold-Accented S+ Showcase Card in Fragments Tab */}
                  {shopTab === 'fragments' && (
                    <MangaCard
                      variant="claimable"
                      border="accent"
                      shadow="sm"
                      className="flex flex-col justify-between p-3.5 short:p-2"
                    >
                      <div>
                        <ShopItemSvgIcon
                          kind="crystal_splus"
                          accentColor={FRAGMENT_SHOP_CONFIG['S+'].color}
                        />
                        <div className="mt-2 flex items-center gap-1.5">
                          <span className="font-anton text-base tracking-wide text-[var(--ui-ink)] uppercase">
                            Mảnh Thức Tỉnh S+
                          </span>
                          <MangaTag variant="rarity" rarity="S+">
                            S+
                          </MangaTag>
                        </div>
                        <div className="mt-0.5 text-[11px] font-extrabold text-[var(--ui-danger)]">
                          Hiếm · Không bán Xu
                        </div>
                        <p className="mt-1.5 text-xs leading-snug font-semibold text-[var(--ui-ink)]/85">
                          Chỉ nhận khi quay trùng Huyền thoại S+ (+3 mảnh) hoặc quy đổi từ 5 Mảnh S tại Quầy Đổi Mảnh (tối đa 2/tuần).
                        </p>
                      </div>

                      <MangaButton
                        variant="dark"
                        size="sm"
                        fullWidth
                        className="mt-3"
                        onClick={() => setExchangeModalOpen(true)}
                      >
                        Mở Quầy Đổi Mảnh ({tiered['S+'] ?? 0} S+)
                      </MangaButton>
                    </MangaCard>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* FULL-SCREEN LIVE CANVAS COURT SKIN PREVIEW MODAL */}
      {previewCourtSkinId && (
        <CourtSkinFullPreviewModal
          skinId={previewCourtSkinId}
          onClose={() => setPreviewCourtSkinId(null)}
        />
      )}

      {/* FRAGMENT EXCHANGE MODAL (Quầy Đổi Mảnh) */}
      <MangaModal
        isOpen={exchangeModalOpen}
        onClose={() => setExchangeModalOpen(false)}
        kicker="Reset thứ Hai 00:00"
        title="Quầy Đổi Mảnh Thức Tỉnh"
        maxWidthClass="max-w-lg"
        showHazard
        backdropClose
      >
        <div className="space-y-3">
          {notice && (
            <div className="ui-ink-border bg-[var(--ui-claimable)] px-3 py-1.5 text-xs font-extrabold text-[var(--ui-ink)]">
              {notice}
            </div>
          )}

          <div className="grid grid-cols-5 gap-1.5 text-center">
            {(['C', 'B', 'A', 'S', 'S+'] as CharacterRarity[]).map((tier) => (
              <div
                key={tier}
                className={`ui-ink-border py-2 ${RARITY_BADGE_CLASS[tier]}`}
              >
                <div className="text-[10px] font-black">Mảnh {tier}</div>
                <div className="font-mono-num text-sm font-black">{tiered[tier] ?? 0}</div>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            {(['C', 'B', 'A', 'S'] as const).map((fromTier) => {
              const info = getFragmentExchangeInfo(save, fromTier);
              const have = tiered[fromTier] ?? 0;
              const capReached = info.weeklyRemaining !== null && info.weeklyRemaining <= 0;
              const canExchange = have >= info.costPerOne && !capReached;

              return (
                <div
                  key={fromTier}
                  className="ui-ink-border flex items-center justify-between gap-3 bg-[var(--ui-soft)] p-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs font-black text-[var(--ui-ink)]">
                      <MangaTag variant="rarity" rarity={info.fromTier}>
                        {info.costPerOne} Mảnh {info.fromTier}
                      </MangaTag>
                      <span>→</span>
                      <MangaTag variant="rarity" rarity={info.toTier}>
                        1 Mảnh {info.toTier}
                      </MangaTag>
                    </div>
                    <div className="mt-1 text-[11px] font-semibold text-[var(--ui-muted)]">
                      Đang có <strong className="font-mono-num text-[var(--ui-ink)]">{have}</strong> Mảnh {info.fromTier}
                      {info.weeklyCap !== null && (
                        <span className="ml-1.5 font-extrabold text-[var(--ui-primary)]">
                          · Còn {info.weeklyRemaining}/{info.weeklyCap} lượt tuần
                          {fromTier === 'A' ? ' (chung với Shop S)' : ''}
                        </span>
                      )}
                    </div>
                  </div>

                  <MangaButton
                    variant="primary"
                    size="sm"
                    disabled={!canExchange}
                    onClick={() => handleExchange(fromTier)}
                  >
                    {capReached ? 'Đạt giới hạn' : 'Đổi ×1'}
                  </MangaButton>
                </div>
              );
            })}
          </div>
        </div>
      </MangaModal>
    </MangaScreenShell>
  );
}
