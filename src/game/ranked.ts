// Pure Online Ranked Season MMR, Tier Progression & Milestone Rewards System.
// Shared cleanly between client progression saves and server authoritative leaderboard.
// Zero DOM/Canvas dependencies so all calculations are 100% deterministic and unit-testable.

export type RankTierId =
  | 'bronze'
  | 'silver'
  | 'gold'
  | 'platinum'
  | 'diamond'
  | 'master'
  | 'starlight';

export interface RankTierDef {
  id: RankTierId;
  name: string;
  shortName: string;
  minMmr: number;
  accentColor: string;
  rimColor: string;
  bgColor: string;
  rewardCoins: number;
  rewardGems: number;
  rewardTickets: number;
}

export interface OnlineRankProgress {
  mmr: number;
  peakMmr: number;
  wins: number;
  losses: number;
  winStreak: number;
  bestWinStreak: number;
  claimedTierIds: RankTierId[];
}

export interface RankedMatchDelta {
  prevMmr: number;
  nextMmr: number;
  delta: number;
  prevTier: RankTierDef;
  nextTier: RankTierDef;
  promoted: boolean;
  demoted: boolean;
  streakBonus: number;
}

export const INITIAL_ONLINE_MMR = 1000;
export const MIN_ONLINE_MMR = 600;
export const MAX_ONLINE_MMR = 3500;

export const RANK_TIERS: readonly RankTierDef[] = [
  {
    id: 'bronze',
    name: 'Đồng Tân Binh',
    shortName: 'Đồng',
    minMmr: 0,
    accentColor: '#C87D55',
    rimColor: '#8B4F30',
    bgColor: '#3B2822',
    rewardCoins: 0,
    rewardGems: 0,
    rewardTickets: 0,
  },
  {
    id: 'silver',
    name: 'Bạc Câu Lạc Bộ',
    shortName: 'Bạc',
    minMmr: 1100,
    accentColor: '#B8C7D9',
    rimColor: '#7A8EA6',
    bgColor: '#253142',
    rewardCoins: 180,
    rewardGems: 120,
    rewardTickets: 0,
  },
  {
    id: 'gold',
    name: 'Vàng Khu Vực',
    shortName: 'Vàng',
    minMmr: 1300,
    accentColor: '#F4C96B',
    rimColor: '#B88014',
    bgColor: '#3A2E1A',
    rewardCoins: 280,
    rewardGems: 200,
    rewardTickets: 1,
  },
  {
    id: 'platinum',
    name: 'Bạch Kim Quốc Gia',
    shortName: 'Bạch Kim',
    minMmr: 1550,
    accentColor: '#6FD3E8',
    rimColor: '#2E7FB5',
    bgColor: '#193244',
    rewardCoins: 420,
    rewardGems: 320,
    rewardTickets: 1,
  },
  {
    id: 'diamond',
    name: 'Kim Cương Ánh Sao',
    shortName: 'Kim Cương',
    minMmr: 1850,
    accentColor: '#90A8FF',
    rimColor: '#4E67C8',
    bgColor: '#1E2547',
    rewardCoins: 600,
    rewardGems: 480,
    rewardTickets: 2,
  },
  {
    id: 'master',
    name: 'Cao Thủ Sân Đấu',
    shortName: 'Cao Thủ',
    minMmr: 2200,
    accentColor: '#F07862',
    rimColor: '#B8422E',
    bgColor: '#3F1F24',
    rewardCoins: 850,
    rewardGems: 650,
    rewardTickets: 2,
  },
  {
    id: 'starlight',
    name: 'Huyền Thoại Tinh Tú',
    shortName: 'Huyền Thoại',
    minMmr: 2600,
    accentColor: '#FFD966',
    rimColor: '#F07862',
    bgColor: '#262044',
    rewardCoins: 1200,
    rewardGems: 1000,
    rewardTickets: 4,
  },
] as const;

export const VALID_RANK_TIER_IDS = new Set<RankTierId>(RANK_TIERS.map((t) => t.id));

export function createDefaultOnlineRankProgress(): OnlineRankProgress {
  return {
    mmr: INITIAL_ONLINE_MMR,
    peakMmr: INITIAL_ONLINE_MMR,
    wins: 0,
    losses: 0,
    winStreak: 0,
    bestWinStreak: 0,
    claimedTierIds: [],
  };
}

export function getRankTierForMmr(mmr: number): RankTierDef {
  const safeMmr = Number.isFinite(mmr) ? mmr : INITIAL_ONLINE_MMR;
  let current = RANK_TIERS[0];
  for (const tier of RANK_TIERS) {
    if (safeMmr >= tier.minMmr) {
      current = tier;
    }
  }
  return current;
}

export function getNextRankTier(tierId: RankTierId): RankTierDef | null {
  const idx = RANK_TIERS.findIndex((t) => t.id === tierId);
  if (idx === -1 || idx >= RANK_TIERS.length - 1) return null;
  return RANK_TIERS[idx + 1];
}

export function getRankProgressPct(mmr: number): number {
  const cur = getRankTierForMmr(mmr);
  const next = getNextRankTier(cur.id);
  if (!next) return 100;
  const span = Math.max(1, next.minMmr - cur.minMmr);
  return Math.max(0, Math.min(100, Math.round(((mmr - cur.minMmr) / span) * 100)));
}

/**
 * Pure ELO-inspired MMR computation with gentle win-streak acceleration and
 * a modest solo-bot modifier so real human PvP earns higher rating gain.
 */
export function computeOnlineRankedDelta(params: {
  currentMmr: number;
  opponentMmr?: number;
  won: boolean;
  currentWinStreak: number;
  scoreMargin?: number;
  isPvpHumanMatch?: boolean;
}): RankedMatchDelta {
  const prevMmr = Math.max(MIN_ONLINE_MMR, Math.min(MAX_ONLINE_MMR, Math.round(params.currentMmr)));
  const oppMmr = Math.max(
    MIN_ONLINE_MMR,
    Math.min(MAX_ONLINE_MMR, Math.round(params.opponentMmr ?? prevMmr))
  );
  const expected = 1 / (1 + Math.pow(10, (oppMmr - prevMmr) / 400));
  const kFactor = params.isPvpHumanMatch === false ? 24 : 38;
  const actual = params.won ? 1 : 0;

  const rawDelta = Math.round(kFactor * (actual - expected));
  const marginBonus = params.won ? Math.min(5, Math.max(0, Math.floor((params.scoreMargin ?? 0) / 2))) : 0;
  const streakBonus = params.won
    ? Math.min(12, Math.max(0, params.currentWinStreak) * 3)
    : 0;

  let delta: number;
  if (params.won) {
    delta = Math.max(10, rawDelta + marginBonus + streakBonus);
  } else {
    // Softer loss penalty at beginner MMR so new players aren't discouraged
    const lossScale = prevMmr < 1150 ? 0.65 : 0.85;
    delta = Math.min(-6, Math.round(rawDelta * lossScale));
  }

  const nextMmr = Math.max(MIN_ONLINE_MMR, Math.min(MAX_ONLINE_MMR, prevMmr + delta));
  const prevTier = getRankTierForMmr(prevMmr);
  const nextTier = getRankTierForMmr(nextMmr);

  const prevIdx = RANK_TIERS.findIndex((t) => t.id === prevTier.id);
  const nextIdx = RANK_TIERS.findIndex((t) => t.id === nextTier.id);

  return {
    prevMmr,
    nextMmr,
    delta: nextMmr - prevMmr,
    prevTier,
    nextTier,
    promoted: nextIdx > prevIdx,
    demoted: nextIdx < prevIdx,
    streakBonus,
  };
}

export function applyOnlineMatchToRankProgress(
  current: OnlineRankProgress,
  params: {
    won: boolean;
    opponentMmr?: number;
    scoreMargin?: number;
    isPvpHumanMatch?: boolean;
  }
): { next: OnlineRankProgress; result: RankedMatchDelta } {
  const result = computeOnlineRankedDelta({
    currentMmr: current.mmr,
    opponentMmr: params.opponentMmr,
    won: params.won,
    currentWinStreak: current.winStreak,
    scoreMargin: params.scoreMargin,
    isPvpHumanMatch: params.isPvpHumanMatch,
  });

  const nextStreak = params.won ? current.winStreak + 1 : 0;
  const next: OnlineRankProgress = {
    mmr: result.nextMmr,
    peakMmr: Math.max(current.peakMmr, result.nextMmr),
    wins: current.wins + (params.won ? 1 : 0),
    losses: current.losses + (params.won ? 0 : 1),
    winStreak: nextStreak,
    bestWinStreak: Math.max(current.bestWinStreak, nextStreak),
    claimedTierIds: [...current.claimedTierIds],
  };

  return { next, result };
}

export function getClaimableRankTiers(progress: OnlineRankProgress): RankTierDef[] {
  const claimed = new Set(progress.claimedTierIds);
  return RANK_TIERS.filter(
    (tier) =>
      (tier.rewardCoins > 0 || tier.rewardGems > 0 || tier.rewardTickets > 0) &&
      progress.peakMmr >= tier.minMmr &&
      !claimed.has(tier.id)
  );
}

export function sanitizeOnlineRankProgress(raw: unknown): OnlineRankProgress {
  const def = createDefaultOnlineRankProgress();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return def;
  const obj = raw as Record<string, unknown>;
  const mmr =
    typeof obj.mmr === 'number' && Number.isFinite(obj.mmr)
      ? Math.max(MIN_ONLINE_MMR, Math.min(MAX_ONLINE_MMR, Math.round(obj.mmr)))
      : def.mmr;
  const peakMmr =
    typeof obj.peakMmr === 'number' && Number.isFinite(obj.peakMmr)
      ? Math.max(mmr, Math.min(MAX_ONLINE_MMR, Math.round(obj.peakMmr)))
      : Math.max(mmr, def.peakMmr);
  const wins =
    typeof obj.wins === 'number' && Number.isFinite(obj.wins) && obj.wins >= 0
      ? Math.floor(obj.wins)
      : 0;
  const losses =
    typeof obj.losses === 'number' && Number.isFinite(obj.losses) && obj.losses >= 0
      ? Math.floor(obj.losses)
      : 0;
  const winStreak =
    typeof obj.winStreak === 'number' && Number.isFinite(obj.winStreak) && obj.winStreak >= 0
      ? Math.floor(obj.winStreak)
      : 0;
  const bestWinStreak =
    typeof obj.bestWinStreak === 'number' &&
    Number.isFinite(obj.bestWinStreak) &&
    obj.bestWinStreak >= 0
      ? Math.max(winStreak, Math.floor(obj.bestWinStreak))
      : winStreak;
  const claimedTierIds = Array.isArray(obj.claimedTierIds)
    ? Array.from(
        new Set(
          obj.claimedTierIds.filter(
            (id): id is RankTierId => typeof id === 'string' && VALID_RANK_TIER_IDS.has(id as RankTierId)
          )
        )
      )
    : [];

  return {
    mmr,
    peakMmr,
    wins,
    losses,
    winStreak,
    bestWinStreak,
    claimedTierIds,
  };
}
