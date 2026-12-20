import type { ReactNode } from 'react';
import {
  ALL_PLAYABLE_CHARACTERS,
  ARCHETYPE_META,
  RARITY_META,
  getCharacterById,
} from '../../game/characters';
import {
  GACHA_BANNERS,
  PITY_THRESHOLDS,
  S_BANNER_PITY,
  getBannerPityProgress,
  type GachaBannerDef,
} from '../../game/gacha';
import { TICKET_BONUS_CONFIG } from '../../game/gacha.config';
import type { SaveData } from '../../game/progression';
import type {
  BannerPityProgress,
  CharacterData,
  CharacterRarity,
  GachaBannerId,
  PlayerRole,
} from '../../game/types';
import { CharacterPortrait } from '../CharacterPortrait';
import { GachaBannerRail, getRarityGlowHex } from './GachaBannerRail';

const ROLE_LABELS: Record<PlayerRole, string> = {
  WS: 'Chủ công',
  S: 'Chuyền hai',
  MB: 'Phụ công',
};

export interface PullCostSummary {
  canAfford: boolean;
  summaryLabel: string;
}

export interface GachaMainStageProps {
  save: SaveData;
  banner: GachaBannerDef;
  bannerPity: BannerPityProgress;
  showcaseChar: CharacterData;
  selectedBannerId: GachaBannerId;
  cost1: PullCostSummary;
  cost10: PullCostSummary;
  toastError: string | null;
  splashStageNode: ReactNode;
  onSelectBanner: (bannerId: GachaBannerId) => void;
  onSelectShowcaseChar: (charId: string) => void;
  onSelectBannerFeatured: (bannerId: GachaBannerId, charId: string) => void;
  onOpenDrawer: (char: CharacterData) => void;
  onOpenModal: (mode: 'rates' | 'history') => void;
  onOpenCollection: (charId?: string) => void;
  onPull: (count: 1 | 10) => void;
  onBack: () => void;
}

function formatNum(n: number): string {
  return Math.max(0, Math.floor(n)).toLocaleString('vi-VN');
}

export function GachaMainStage({
  save,
  banner,
  bannerPity,
  showcaseChar,
  selectedBannerId,
  cost1,
  cost10,
  toastError,
  splashStageNode,
  onSelectBanner,
  onSelectShowcaseChar,
  onSelectBannerFeatured,
  onOpenDrawer,
  onOpenModal,
  onOpenCollection,
  onPull,
  onBack,
}: GachaMainStageProps) {
  const showcaseRarityKey: CharacterRarity = showcaseChar.rarity ?? 'A';
  const showcaseRarity = RARITY_META[showcaseRarityKey];
  const showcaseArchetype = showcaseChar.archetype ? ARCHETYPE_META[showcaseChar.archetype] : null;
  const glow = getRarityGlowHex(showcaseRarityKey);

  const sHardLimit = banner.hasSPlus ? PITY_THRESHOLDS.S_HARD : S_BANNER_PITY.S_HARD;
  const inSoftPityS = banner.hasSPlus && bannerPity.pullsSinceS >= PITY_THRESHOLDS.S_SOFT_START;
  const inSoftPitySPlus =
    banner.hasSPlus && bannerPity.pullsSinceSPlus >= PITY_THRESHOLDS.S_PLUS_SOFT_START;
  const pullsSinceSS = bannerPity.pullsSinceSS ?? 0;
  const inSoftPitySS =
    Boolean(banner.hasSS) && pullsSinceSS >= PITY_THRESHOLDS.SS_SOFT_START;

  const gachaWeekly = save.gachaWeekly ?? {
    weeklyKey: '',
    nonHoshizoraTicketPulls: 0,
    ticketMilestoneClaimed: false,
    bonusSFragmentsGained: 0,
  };
  const weeklyTicketProgress = Math.min(
    TICKET_BONUS_CONFIG.weeklyMilestoneTicketsTarget,
    gachaWeekly.nonHoshizoraTicketPulls
  );

  const selectedFeaturedByBanner: Record<string, string> = {};
  for (const b of GACHA_BANNERS) {
    const p = getBannerPityProgress(save, b.id);
    selectedFeaturedByBanner[b.id] = p.selectedFeaturedId ?? b.featuredMainPool[0] ?? b.showcaseId;
  }

  const subTierHighlightIds =
    banner.rateUpAIds.length > 0
      ? [...banner.rateUpAIds, ...banner.rateUpBIds]
      : banner.rateUpBIds;

  const pityRows: Array<{
    label: string;
    cur: number;
    max: number;
    isSoft: boolean;
    barColor: string;
  }> = [
    {
      label: 'A+ (10)',
      cur: bannerPity.pullsSinceAPlus,
      max: PITY_THRESHOLDS.A_PLUS,
      isSoft: false,
      barColor: '#38BDF8',
    },
    {
      label: banner.hasSPlus ? `S/S+ (${sHardLimit})` : `S (${sHardLimit})`,
      cur: bannerPity.pullsSinceS,
      max: sHardLimit,
      isSoft: inSoftPityS,
      barColor: '#A78BFA',
    },
  ];
  if (banner.hasSPlus) {
    pityRows.push({
      label: `S+ (${PITY_THRESHOLDS.S_PLUS_HARD})`,
      cur: bannerPity.pullsSinceSPlus,
      max: PITY_THRESHOLDS.S_PLUS_HARD,
      isSoft: inSoftPitySPlus,
      barColor: '#FBBF24',
    });
  }
  if (banner.hasSS) {
    pityRows.push({
      label: `SS (${PITY_THRESHOLDS.SS_HARD})`,
      cur: pullsSinceSS,
      max: PITY_THRESHOLDS.SS_HARD,
      isSoft: inSoftPitySS,
      barColor: '#F472B6',
    });
  }

  return (
    <div
      data-testid="gacha-wuwa-zzz-stage"
      aria-label="Chiêu mộ cầu thủ Skyline Spike"
      className="relative flex h-full w-full flex-col overflow-hidden bg-slate-950 text-white select-none"
    >
      {/* 1. FULL-BLEED CINEMATIC SPLASH ART STAGE */}
      <div
        key={`${selectedBannerId}-${showcaseChar.id}`}
        className="pointer-events-none absolute inset-0 z-0 animate-[fadeIn_0.28s_ease-out]"
      >
        <div className="h-full w-full pl-[224px] lg:pl-[248px]">{splashStageNode}</div>

        {/* Left & Bottom Obsidian Vignette Scrims so UI never collides with art */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(2,6,23,0.92) 0%, rgba(2,6,23,0.72) 22%, rgba(2,6,23,0.12) 48%, rgba(2,6,23,0.06) 80%, rgba(2,6,23,0.55) 100%)',
          }}
        />
        <div
          className="absolute inset-x-0 bottom-0 h-[44%]"
          style={{
            background:
              'linear-gradient(0deg, rgba(2,6,23,0.95) 0%, rgba(2,6,23,0.72) 44%, rgba(2,6,23,0) 100%)',
          }}
        />
        {/* Subtle luminous elemental aura pulse */}
        <div
          className="absolute right-[12%] top-[14%] h-72 w-72 rounded-full opacity-20 blur-3xl"
          style={{ backgroundColor: glow }}
        />
      </div>

      {/* 2. FLOATING TRANSLUCENT TOP HUD */}
      <header className="relative z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-white/12 bg-slate-950/72 px-3.5 backdrop-blur-md sm:px-5">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="cursor-pointer rounded-lg border border-white/15 bg-white/8 px-3 py-1.5 text-xs font-extrabold text-white transition-colors hover:border-amber-300/60 hover:bg-white/15"
          >
            ← Quay lại
          </button>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-lg font-black tracking-wide text-white uppercase italic sm:text-xl">
              CHIÊU MỘ
            </h1>
            <span className="font-mono-num rounded bg-amber-400/20 px-2 py-0.5 text-[11px] font-black text-amber-300">
              {save.unlockedCharacterIds.length}/{ALL_PLAYABLE_CHARACTERS.length}
            </span>
          </div>
        </div>

        {/* Currencies & Utility Buttons */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="hidden items-center gap-1.5 rounded-xl border border-white/12 bg-slate-900/80 px-2.5 py-1 text-[11px] font-extrabold md:flex">
            <span className="font-mono-num flex items-center gap-1 text-sky-300" title="Ngọc">
              💎 {formatNum(save.gems)}
            </span>
            <span className="text-white/20">|</span>
            <span className="font-mono-num flex items-center gap-1 text-amber-300" title="Vé Chiêu Mộ">
              🎫 {formatNum(save.recruitTickets)}
            </span>
            <span className="text-white/20">|</span>
            <span className="font-mono-num flex items-center gap-1 text-fuchsia-300" title="Vé SS Đặc Biệt">
              ✦ {formatNum(save.specialTickets ?? 0)}
            </span>
            <span className="text-white/20">|</span>
            <span className="font-mono-num flex items-center gap-1 text-yellow-200" title="Xu">
              🪙 {formatNum(save.coins)}
            </span>
          </div>

          <button
            type="button"
            data-testid="gacha-btn-rates"
            onClick={() => onOpenModal('rates')}
            className="cursor-pointer rounded-lg border border-white/15 bg-white/8 px-2.5 py-1.5 text-[11px] font-extrabold text-slate-200 transition-colors hover:border-white/35 hover:bg-white/15 hover:text-white"
          >
            Tỷ lệ
          </button>
          <button
            type="button"
            data-testid="gacha-btn-history"
            onClick={() => onOpenModal('history')}
            className="cursor-pointer rounded-lg border border-white/15 bg-white/8 px-2.5 py-1.5 text-[11px] font-extrabold text-slate-200 transition-colors hover:border-white/35 hover:bg-white/15 hover:text-white"
          >
            Lịch sử
          </button>
          <button
            type="button"
            onClick={() => onOpenCollection()}
            className="cursor-pointer rounded-lg border border-amber-300/40 bg-amber-400/15 px-2.5 py-1.5 text-[11px] font-extrabold text-amber-200 transition-colors hover:bg-amber-400/25"
          >
            Sưu tập
          </button>
        </div>
      </header>

      {/* 3. MAIN BODY: FLOATING LEFT RAIL + FULL-BLEED OVERLAY CONTROLS */}
      <div className="relative z-10 flex min-h-0 flex-1 overflow-hidden">
        <GachaBannerRail
          banners={GACHA_BANNERS}
          activeBannerId={selectedBannerId}
          selectedFeaturedByBanner={selectedFeaturedByBanner}
          onSelectBanner={onSelectBanner}
          weeklyTicketsUsed={weeklyTicketProgress}
          weeklyMilestoneTarget={TICKET_BONUS_CONFIG.weeklyMilestoneTicketsTarget}
          weeklyBonusSFrags={gachaWeekly.bonusSFragmentsGained}
          weeklyBonusSCap={TICKET_BONUS_CONFIG.weeklySBonusCap}
        />

        {/* Right Full-Bleed Stage Overlay */}
        <main className="relative flex min-w-0 flex-1 flex-col justify-between p-4 sm:p-6">
          {/* Top-Right Floating Status Pill (50/50 vs 100% Guarantee) */}
          <div className="flex items-start justify-between gap-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-slate-950/65 px-3 py-1 backdrop-blur-md">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: banner.accentPrimary, boxShadow: `0 0 8px ${banner.accentPrimary}` }}
              />
              <span className="text-[11px] font-extrabold tracking-wider text-white uppercase">
                {banner.name}
              </span>
            </div>

            {banner.featuredMainPool.length > 0 && (
              <div
                className={`rounded-full border px-3.5 py-1 text-[11px] font-black tracking-wider uppercase backdrop-blur-md ${
                  bannerPity.guaranteedFeatured
                    ? 'animate-pulse border-emerald-300/80 bg-emerald-500/25 text-emerald-200 shadow-[0_0_20px_rgba(52,211,153,0.45)]'
                    : 'border-white/18 bg-slate-950/65 text-amber-200'
                }`}
              >
                {bannerPity.guaranteedFeatured ? '★ BẢO HIỂM 100% RATE-UP' : 'Tỷ lệ 50/50 · Bảo hiểm lần kế'}
              </div>
            )}
          </div>

          {/* Toast Error Banner */}
          {toastError && (
            <div className="mx-auto my-auto rounded-xl border border-rose-400/70 bg-rose-950/90 px-4 py-2 text-xs font-extrabold text-rose-100 shadow-lg backdrop-blur-md">
              ⚠ {toastError}
            </div>
          )}

          {/* Bottom Split Dock: Left Character Info & Rate-Up | Right Pity & x1/x10 Pull Buttons */}
          <div className="mt-auto flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            {/* Bottom-Left: Obsidian Glass Character Identity + Rate-Up Selector */}
            <div className="max-w-[440px] space-y-2.5">
              {/* Character Glass Card */}
              <div className="rounded-2xl border border-white/14 bg-slate-950/76 p-3.5 shadow-[0_12px_40px_rgba(0,0,0,0.55)] backdrop-blur-md">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className="inline-block -skew-x-12 px-2 py-0.5 text-[11px] font-black tracking-wider text-slate-950 uppercase"
                    style={{
                      background:
                        showcaseRarityKey === 'SS'
                          ? 'linear-gradient(90deg, #F472B6, #FBBF24, #38BDF8)'
                          : glow,
                    }}
                  >
                    <span className="inline-block skew-x-12">{showcaseRarity.tier}</span>
                  </span>
                  <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-extrabold text-slate-200">
                    {ROLE_LABELS[showcaseChar.role]}
                  </span>
                  {showcaseArchetype && (
                    <span className="rounded border border-white/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                      {showcaseArchetype.label}
                    </span>
                  )}
                </div>

                <div className="mt-1.5 flex items-end justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold tracking-widest text-slate-400 uppercase">
                      {showcaseChar.schoolName ?? 'Đội Tuyển'}
                    </div>
                    <h2 className="font-display truncate text-2xl leading-none font-black tracking-tight text-white uppercase italic sm:text-3xl">
                      {showcaseChar.name}
                    </h2>
                    <div className="mt-1 truncate text-xs font-bold text-amber-200/90">
                      ⚡ {showcaseChar.skill.name}
                    </div>
                  </div>

                  <button
                    type="button"
                    data-testid="gacha-btn-char-info"
                    onClick={() => onOpenDrawer(showcaseChar)}
                    className="shrink-0 cursor-pointer rounded-xl border border-amber-300/50 bg-amber-400/15 px-3 py-2 text-[11px] font-black tracking-wide text-amber-200 uppercase transition-all hover:bg-amber-400/30 hover:text-white"
                  >
                    Hồ sơ & Skill
                  </button>
                </div>

                {/* Main Rate-Up Target Switcher */}
                {banner.featuredMainPool.length > 1 && (
                  <div className="mt-3 border-t border-white/10 pt-2.5">
                    <div className="mb-1.5 flex items-center justify-between text-[10px] font-extrabold text-slate-400 uppercase">
                      <span>Chọn mục tiêu Rate-Up (1/{banner.featuredMainPool.length})</span>
                      <span className="text-emerald-300">Đổi giữ nguyên Pity</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {banner.featuredMainPool.map((fid) => {
                        const fc = getCharacterById(fid);
                        const isTarget =
                          (bannerPity.selectedFeaturedId ?? banner.featuredMainPool[0]) === fid;
                        const owned = save.unlockedCharacterIds.includes(fid);
                        return (
                          <button
                            key={fid}
                            type="button"
                            onClick={() => {
                              onSelectBannerFeatured(selectedBannerId, fid);
                              onSelectShowcaseChar(fid);
                            }}
                            className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1 text-left transition-all ${
                              isTarget
                                ? 'border-amber-300 bg-amber-400/20 text-white shadow-[0_0_12px_rgba(251,191,36,0.28)]'
                                : 'border-white/12 bg-white/[0.04] text-slate-300 hover:border-white/30 hover:bg-white/10'
                            }`}
                          >
                            <div className="h-6 w-6 overflow-hidden rounded border border-white/20 bg-slate-900">
                              <CharacterPortrait
                                data={fc}
                                size={24}
                                className="h-full w-full object-cover object-top"
                              />
                            </div>
                            <div className="leading-tight">
                              <div className="text-[11px] font-extrabold">{fc.name}</div>
                              <div className="text-[9px] font-bold text-slate-400">
                                {isTarget ? '★ Đang chọn' : owned ? 'Đã có' : 'Chọn'}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Rate-Up A-Tier Mini Strip */}
              {subTierHighlightIds.length > 0 && (
                <div className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-slate-950/72 px-2.5 py-1.5 backdrop-blur-md">
                  <span className="text-[10px] font-black tracking-wider text-sky-300 uppercase">
                    Rate-Up A
                  </span>
                  {subTierHighlightIds.slice(0, 5).map((aid) => {
                    const ac = getCharacterById(aid);
                    const isViewing = showcaseChar.id === aid;
                    return (
                      <button
                        key={aid}
                        type="button"
                        onClick={() => onSelectShowcaseChar(aid)}
                        className={`flex cursor-pointer items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold transition-colors ${
                          isViewing
                            ? 'border-sky-300 bg-sky-400/20 text-white'
                            : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/15 hover:text-white'
                        }`}
                      >
                        <div className="h-4 w-4 overflow-hidden rounded-sm bg-slate-900">
                          <CharacterPortrait
                            data={ac}
                            size={16}
                            className="h-full w-full object-cover object-top"
                          />
                        </div>
                        <span>{ac.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Bottom-Right: Obsidian Pity Bars (with Soft-Pity Golden Glow) + Kinetic x1 / x10 Pull Buttons */}
            <div className="flex w-full max-w-[440px] flex-col gap-2.5">
              {/* Pity Telemetry Glass Strip */}
              <div className="rounded-2xl border border-white/12 bg-slate-950/78 px-3.5 py-2.5 backdrop-blur-md">
                <div
                  className={`grid gap-2.5 ${
                    pityRows.length >= 4
                      ? 'grid-cols-2 sm:grid-cols-4'
                      : pityRows.length === 3
                        ? 'grid-cols-3'
                        : 'grid-cols-2'
                  }`}
                >
                  {pityRows.map((row) => {
                    const pct = Math.min(100, (row.cur / Math.max(1, row.max)) * 100);
                    return (
                      <div key={row.label} className="space-y-1">
                        <div className="flex items-center justify-between text-[10px] font-extrabold">
                          <span className={row.isSoft ? 'text-amber-300' : 'text-slate-300'}>
                            {row.label}
                          </span>
                          <span
                            className={`font-mono-num ${
                              row.isSoft ? 'animate-pulse font-black text-amber-300' : 'text-white'
                            }`}
                          >
                            {row.cur}/{row.max}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              row.isSoft ? 'animate-pulse' : ''
                            }`}
                            style={{
                              width: `${pct}%`,
                              backgroundColor: row.isSoft ? '#FDE047' : row.barColor,
                              boxShadow: row.isSoft
                                ? '0 0 12px rgba(253,224,71,0.9)'
                                : `0 0 6px ${row.barColor}66`,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
                {(inSoftPityS || inSoftPitySPlus || inSoftPitySS) && (
                  <div className="mt-1.5 text-[10px] font-black tracking-wide text-amber-300 uppercase">
                    ✦ Đang trong vùng Soft Pity — Tỷ lệ nổ bậc cao đang tăng mạnh!
                  </div>
                )}
              </div>

              {/* ZZZ Kinetic x1 / x10 Action Buttons */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  data-testid="gacha-pull-x1"
                  disabled={!cost1.canAfford}
                  onClick={() => onPull(1)}
                  className={`flex flex-col items-center justify-center rounded-xl border px-3 py-2.5 transition-all ${
                    cost1.canAfford
                      ? 'cursor-pointer border-white/25 bg-slate-900/88 text-white backdrop-blur-md hover:border-amber-300/70 hover:bg-slate-800/95'
                      : 'cursor-not-allowed border-white/10 bg-slate-900/50 text-slate-500'
                  }`}
                >
                  <span className="text-xs font-black tracking-wider uppercase">Chiêu mộ x1</span>
                  <span className="font-mono-num mt-0.5 text-[10px] font-bold text-amber-300">
                    {cost1.summaryLabel}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="gacha-pull-x10"
                  disabled={!cost10.canAfford}
                  onClick={() => onPull(10)}
                  className={`flex -skew-x-6 flex-col items-center justify-center rounded-xl border px-3 py-2.5 transition-all ${
                    cost10.canAfford
                      ? 'cursor-pointer border-amber-200/90 bg-gradient-to-r from-amber-400 via-yellow-300 to-orange-400 text-slate-950 shadow-[0_0_28px_rgba(251,191,36,0.42)] hover:brightness-105'
                      : 'cursor-not-allowed border-white/10 bg-white/10 text-slate-500'
                  }`}
                >
                  <span className="skew-x-6 text-xs font-black tracking-wider uppercase">
                    CHIÊU MỘ X10
                  </span>
                  <span className="font-mono-num mt-0.5 skew-x-6 text-[10px] font-black opacity-85">
                    {cost10.summaryLabel}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
