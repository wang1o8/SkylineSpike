import type { GachaBannerDef } from '../../game/gacha';
import { getCharacterById } from '../../game/characters';
import type { CharacterRarity, GachaBannerId } from '../../game/types';
import { CharacterPortrait } from '../CharacterPortrait';

export interface GachaBannerRailProps {
  banners: readonly GachaBannerDef[];
  activeBannerId: GachaBannerId;
  selectedFeaturedByBanner: Record<string, string>;
  onSelectBanner: (bannerId: GachaBannerId) => void;
  weeklyTicketsUsed: number;
  weeklyMilestoneTarget: number;
  weeklyBonusSFrags: number;
  weeklyBonusSCap: number;
}

function getBannerBadgeStyle(banner: GachaBannerDef): string {
  if (banner.hasSS || banner.id === 'multiverse_paradox') {
    return 'bg-gradient-to-r from-fuchsia-500 via-amber-400 to-cyan-400 text-slate-950';
  }
  if (banner.hasSPlus) {
    return 'bg-gradient-to-r from-amber-300 to-yellow-500 text-slate-950';
  }
  if (banner.currency === 'coins') {
    return 'bg-sky-400/90 text-slate-950';
  }
  return 'bg-violet-400/90 text-slate-950';
}

export function getRarityGlowHex(rarity: CharacterRarity): string {
  switch (rarity) {
    case 'SS':
      return '#F472B6';
    case 'S+':
      return '#FBBF24';
    case 'S':
      return '#A78BFA';
    case 'A':
      return '#38BDF8';
    case 'B':
      return '#34D399';
    default:
      return '#94A3B8';
  }
}

export function GachaBannerRail({
  banners,
  activeBannerId,
  selectedFeaturedByBanner,
  onSelectBanner,
  weeklyTicketsUsed,
  weeklyMilestoneTarget,
  weeklyBonusSFrags,
  weeklyBonusSCap,
}: GachaBannerRailProps) {
  const milestonePct = Math.min(100, (weeklyTicketsUsed / Math.max(1, weeklyMilestoneTarget)) * 100);

  return (
    <aside
      aria-label="Danh sách Banner Chiêu Mộ"
      className="pointer-events-auto relative z-20 flex h-full w-[224px] shrink-0 flex-col justify-between border-r border-white/12 bg-slate-950/76 px-2.5 py-3 backdrop-blur-md lg:w-[248px]"
    >
      <div className="sg-scroll min-h-0 flex-1 space-y-2 overflow-y-auto pr-0.5">
        {banners.map((banner) => {
          const isActive = banner.id === activeBannerId;
          const featuredId =
            selectedFeaturedByBanner[banner.id] ?? banner.featuredMainPool[0] ?? banner.showcaseId;
          const featuredChar = getCharacterById(featuredId);
          const costHint = banner.usesSpecialTickets
            ? `1 Vé SS / ${banner.singleCost} Ngọc`
            : banner.currency === 'coins'
              ? `${banner.singleCost} Xu / lượt`
              : `${banner.singleCost} Ngọc / 1 Vé`;

          return (
            <button
              key={banner.id}
              type="button"
              data-testid={`gacha-banner-tab-${banner.id}`}
              onClick={() => onSelectBanner(banner.id)}
              className={`group relative flex w-full cursor-pointer items-center gap-2.5 overflow-hidden rounded-lg border px-2 py-2 text-left transition-all duration-200 ${
                isActive
                  ? 'translate-x-1 border-amber-300/80 bg-white/14 shadow-[0_0_24px_rgba(251,191,36,0.22)]'
                  : 'border-white/10 bg-white/[0.04] hover:border-white/28 hover:bg-white/[0.09]'
              }`}
            >
              {/* Left luminous resonance bar */}
              <span
                className="absolute inset-y-0 left-0 w-1 transition-all"
                style={{
                  background: isActive
                    ? `linear-gradient(180deg, ${banner.accentPrimary}, ${banner.accentSecondary})`
                    : 'rgba(255,255,255,0.14)',
                }}
              />

              {/* Mini portrait frame */}
              <div
                className="relative h-12 w-10 shrink-0 overflow-hidden rounded border border-white/20 bg-slate-900/90"
                style={{
                  boxShadow: isActive ? `0 0 12px ${banner.accentPrimary}66` : undefined,
                }}
              >
                {featuredChar && (
                  <CharacterPortrait
                    data={featuredChar}
                    size={44}
                    className="h-full w-full object-cover object-top"
                  />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <span
                  className={`inline-block -skew-x-12 px-1.5 py-0.5 text-[9px] font-black tracking-wider uppercase ${getBannerBadgeStyle(banner)}`}
                >
                  <span className="inline-block skew-x-12">{banner.badgeText}</span>
                </span>
                <div
                  className={`mt-0.5 truncate text-xs font-extrabold tracking-tight ${
                    isActive ? 'text-white' : 'text-slate-200 group-hover:text-white'
                  }`}
                >
                  {banner.name}
                </div>
                <div className="font-mono-num truncate text-[10px] font-semibold text-slate-400">
                  {costHint}
                </div>
              </div>

              {isActive && (
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{
                    backgroundColor: banner.accentPrimary,
                    boxShadow: `0 0 10px ${banner.accentPrimary}`,
                  }}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Compact Obsidian Weekly Ticket Milestone */}
      <div className="mt-2.5 shrink-0 rounded-lg border border-white/12 bg-slate-900/80 px-2.5 py-2">
        <div className="flex items-center justify-between text-[10px] font-extrabold tracking-wider text-slate-300 uppercase">
          <span>Mốc Vé Tuần (S)</span>
          <span className="font-mono-num text-emerald-300">
            {weeklyTicketsUsed}/{weeklyMilestoneTarget} Vé
          </span>
        </div>
        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-300 transition-all duration-300"
            style={{ width: `${milestonePct}%` }}
          />
        </div>
        <div className="mt-1 flex items-center justify-between text-[9px] font-semibold text-slate-400">
          <span>10 Vé S: +1 Vé thưởng</span>
          <span className="font-mono-num text-violet-300">
            +{weeklyBonusSFrags}/{weeklyBonusSCap} M.S
          </span>
        </div>
      </div>
    </aside>
  );
}
