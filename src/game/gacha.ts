import { ALL_PLAYABLE_CHARACTERS, getCharacterById } from './characters';
import {
  BANNER_DEFINITIONS,
  DUPLICATE_FRAGMENTS_BY_RARITY,
  GACHA_BASE_RATES,
  HOSHIZORA_PITY,
  SS_BANNER_RATES,
  S_BANNER_PITY,
  S_BANNER_RATES,
  TICKET_BONUS_CONFIG,
  type BannerDefinitionConfig,
} from './gacha.config';
import {
  MAX_GACHA_HISTORY,
  createDefaultBannerPity,
  createDefaultTieredFragments,
  ensureResetPeriodCounters,
  type SaveData,
} from './progression';
import type {
  BannerPityProgress,
  CharacterData,
  CharacterRarity,
  GachaBannerId,
  GachaPullBatchResult,
  GachaPullHistoryEntry,
  GachaPullResultItem,
} from './types';

// Deterministic Gacha / Recruitment Engine for Spike Girls:
// - Banners: Nghịch Lý Đa Vũ Trụ (SS), Lôi Đình Nishikawa (S+), Tuyển Chọn Hoshizora (S+), Gió Ngọc Midori (S), Học Viện Kurogane (S), Chiêu Mộ CLB (Xu)
// - Selectable main Rate-Up character with 50/50 + next-time guarantee (switching preserves pity)
// - Unified Recruit Ticket tracking: bonus S fragment (max 5/wk) & 10-ticket weekly milestone on S banners
// - Duplicate conversion into Tiered Awakening Fragments (C/B/A/S/S+/SS) and character-specific Grit Fragments for SS

export const RARITY_ORDER: Record<CharacterRarity, number> = {
  C: 0,
  B: 1,
  A: 2,
  S: 3,
  'S+': 4,
  SS: 5,
};

export const PITY_THRESHOLDS = HOSHIZORA_PITY;
export { S_BANNER_PITY, GACHA_BASE_RATES as BASE_GACHA_RATES, S_BANNER_RATES, SS_BANNER_RATES };

export type GachaBannerDef = BannerDefinitionConfig;
export const GACHA_BANNERS: readonly GachaBannerDef[] = BANNER_DEFINITIONS;

export function getGachaBanner(bannerId: GachaBannerId): GachaBannerDef {
  return GACHA_BANNERS.find((b) => b.id === bannerId) ?? GACHA_BANNERS[0];
}

export function getBannerPool(bannerId: GachaBannerId): readonly CharacterData[] {
  const banner = getGachaBanner(bannerId);
  if (banner.hasSS || bannerId === 'multiverse_paradox') {
    return ALL_PLAYABLE_CHARACTERS;
  }
  if (bannerId === 'thunder_nishikawa') {
    return ALL_PLAYABLE_CHARACTERS.filter((c) => c.rarity !== 'SS');
  }
  if (banner.hasSPlus) {
    // Preserve existing S+ banners' exact 24-character pool without dilution
    return ALL_PLAYABLE_CHARACTERS.filter((c) => c.id !== 'nishikawa' && c.rarity !== 'SS');
  }
  return ALL_PLAYABLE_CHARACTERS.filter((c) => c.rarity !== 'S+' && c.rarity !== 'SS');
}

export function getBannerCharactersByRarity(
  bannerId: GachaBannerId
): Record<CharacterRarity, CharacterData[]> {
  const pool = getBannerPool(bannerId);
  const grouped: Record<CharacterRarity, CharacterData[]> = {
    SS: [],
    'S+': [],
    S: [],
    A: [],
    B: [],
    C: [],
  };
  for (const ch of pool) {
    const r: CharacterRarity = ch.rarity ?? 'A';
    grouped[r].push(ch);
  }
  return grouped;
}

export function getBannerPityProgress(save: SaveData, bannerId: GachaBannerId): BannerPityProgress {
  const banner = getGachaBanner(bannerId);
  const fromMap = save.gachaPity?.byBanner?.[bannerId];
  if (fromMap) {
    const validSelected =
      fromMap.selectedFeaturedId && banner.featuredMainPool.includes(fromMap.selectedFeaturedId)
        ? fromMap.selectedFeaturedId
        : banner.featuredMainPool[0];
    return {
      pullsSinceAPlus: Number(fromMap.pullsSinceAPlus) || 0,
      pullsSinceS: Number(fromMap.pullsSinceS) || 0,
      pullsSinceSPlus: Number(fromMap.pullsSinceSPlus) || 0,
      pullsSinceSS: Number(fromMap.pullsSinceSS) || 0,
      totalPulls: Number(fromMap.totalPulls) || 0,
      selectedFeaturedId: validSelected,
      guaranteedFeatured: Boolean(fromMap.guaranteedFeatured),
    };
  }
  if (bannerId === 'starlight_legends') {
    return {
      pullsSinceAPlus: Number(save.gachaPity?.pullsSinceAPlus) || 0,
      pullsSinceS: Number(save.gachaPity?.pullsSinceS) || 0,
      pullsSinceSPlus: Number(save.gachaPity?.pullsSinceSPlus) || 0,
      pullsSinceSS: Number(save.gachaPity?.pullsSinceSS) || 0,
      totalPulls: Number(save.gachaPity?.totalPulls) || 0,
      selectedFeaturedId: banner.featuredMainPool[0],
      guaranteedFeatured: false,
    };
  }
  return createDefaultBannerPity(bannerId);
}

/**
 * Switches the selected Rate-Up featured character on a banner while preserving all pity
 * and 50/50 guarantee counters.
 */
export function setBannerFeaturedCharacter(
  save: SaveData,
  bannerId: GachaBannerId,
  charId: string
): SaveData {
  const banner = getGachaBanner(bannerId);
  if (!banner.featuredMainPool.includes(charId)) {
    return save;
  }
  const cur = getBannerPityProgress(save, bannerId);
  if (cur.selectedFeaturedId === charId) {
    return save;
  }
  return {
    ...save,
    gachaPity: {
      ...save.gachaPity,
      byBanner: {
        ...(save.gachaPity.byBanner ?? {}),
        [bannerId]: {
          ...cur,
          selectedFeaturedId: charId,
        },
      },
    },
  };
}

export interface PullCostBreakdown {
  canAfford: boolean;
  ticketsNeeded: number;
  specialTicketsNeeded: number;
  gemsNeeded: number;
  coinsNeeded: number;
  summaryLabel: string;
}

export function computePullCost(
  save: SaveData,
  bannerId: GachaBannerId,
  count: 1 | 10
): PullCostBreakdown {
  const banner = getGachaBanner(bannerId);
  if (banner.currency === 'coins') {
    const coinsNeeded = count === 10 ? banner.multiCost : banner.singleCost;
    return {
      canAfford: save.coins >= coinsNeeded,
      ticketsNeeded: 0,
      specialTicketsNeeded: 0,
      gemsNeeded: 0,
      coinsNeeded,
      summaryLabel: `${coinsNeeded} Xu`,
    };
  }

  // SS Banner spends Special Gacha Tickets (SS) first, then Starlight Gems (300/pull) for remaining pulls
  if (banner.usesSpecialTickets || banner.hasSS) {
    const specialAvailable = Math.max(0, save.specialTickets ?? 0);
    const specialTicketsNeeded = Math.min(specialAvailable, count);
    const remainingPulls = count - specialTicketsNeeded;
    const gemsNeeded = remainingPulls * banner.singleCost;
    const canAfford = save.gems >= gemsNeeded && specialAvailable >= specialTicketsNeeded;

    let summaryLabel = '';
    if (specialTicketsNeeded > 0 && gemsNeeded > 0) {
      summaryLabel = `${specialTicketsNeeded} Vé SS + ${gemsNeeded} Ngọc`;
    } else if (specialTicketsNeeded > 0) {
      summaryLabel = `${specialTicketsNeeded} Vé SS`;
    } else {
      summaryLabel = `${gemsNeeded} Ngọc`;
    }

    return {
      canAfford,
      ticketsNeeded: 0,
      specialTicketsNeeded,
      gemsNeeded,
      coinsNeeded: 0,
      summaryLabel,
    };
  }

  // Standard Gem banners spend Recruit Tickets first, then Starlight Gems for any remaining pulls
  const ticketsAvailable = banner.acceptsTickets ? Math.max(0, save.recruitTickets) : 0;
  const ticketsNeeded = Math.min(ticketsAvailable, count);
  const remainingPulls = count - ticketsNeeded;
  const gemsNeeded = remainingPulls * banner.singleCost;
  const canAfford = save.gems >= gemsNeeded && save.recruitTickets >= ticketsNeeded;

  let summaryLabel = '';
  if (ticketsNeeded > 0 && gemsNeeded > 0) {
    summaryLabel = `${ticketsNeeded} Vé + ${gemsNeeded} Ngọc`;
  } else if (ticketsNeeded > 0) {
    summaryLabel = `${ticketsNeeded} Vé Chiêu Mộ`;
  } else {
    summaryLabel = `${gemsNeeded} Ngọc`;
  }

  return {
    canAfford,
    ticketsNeeded,
    specialTicketsNeeded: 0,
    gemsNeeded,
    coinsNeeded: 0,
    summaryLabel,
  };
}

function clampUnitRng(rng: () => number): number {
  const raw = rng();
  if (!Number.isFinite(raw)) return 0.5;
  return Math.max(0, Math.min(0.9999999, raw));
}

function rollRarityForBanner(
  banner: GachaBannerDef,
  nextA: number,
  nextS: number,
  nextSPlus: number,
  nextSS: number,
  rng: () => number
): { rarity: CharacterRarity; triggeredPity: GachaPullResultItem['triggeredPity'] } {
  // S-tier banners without S+ (Gió Ngọc Midori, Học Viện Kurogane): independent 50-pull S hard pity
  if (!banner.hasSPlus) {
    if (nextS >= S_BANNER_PITY.S_HARD) {
      return { rarity: 'S', triggeredPity: 's_50' };
    }
    const sRate = S_BANNER_RATES.S;
    if (nextA >= S_BANNER_PITY.A_PLUS) {
      const r = clampUnitRng(rng);
      return {
        rarity: r < sRate ? 'S' : 'A',
        triggeredPity: 'a_plus_10',
      };
    }
    const roll = clampUnitRng(rng);
    if (roll < sRate) return { rarity: 'S', triggeredPity: 'none' };
    if (roll < sRate + S_BANNER_RATES.A) return { rarity: 'A', triggeredPity: 'none' };
    if (roll < sRate + S_BANNER_RATES.A + S_BANNER_RATES.B) {
      return { rarity: 'B', triggeredPity: 'none' };
    }
    return { rarity: 'C', triggeredPity: 'none' };
  }

  // Multiverse SS banner (10 A+, 65 soft S, 80 S/S+/SS, 140 soft S+, 160 S+/SS, 175 soft SS, 200 SS hard pity)
  if (banner.hasSS) {
    if (nextSS >= HOSHIZORA_PITY.SS_HARD) {
      return { rarity: 'SS', triggeredPity: 'ss_200' };
    }
    if (nextSPlus >= HOSHIZORA_PITY.S_PLUS_HARD) {
      const r = clampUnitRng(rng);
      return {
        rarity: r < 0.35 ? 'SS' : 'S+',
        triggeredPity: 's_plus_160',
      };
    }
    if (nextS >= HOSHIZORA_PITY.S_HARD) {
      const r = clampUnitRng(rng);
      return {
        rarity: r < 0.12 ? 'SS' : r < 0.32 ? 'S+' : 'S',
        triggeredPity: 's_80',
      };
    }
    const softSSSteps = Math.max(0, nextSS - HOSHIZORA_PITY.SS_SOFT_START + 1);
    const softSPlusSteps = Math.max(0, nextSPlus - HOSHIZORA_PITY.S_PLUS_SOFT_START + 1);
    const softSSteps = Math.max(0, nextS - HOSHIZORA_PITY.S_SOFT_START + 1);

    const ssRate = Math.min(0.65, SS_BANNER_RATES.SS + softSSSteps * 0.035);
    const sPlusRate = Math.min(0.75 - ssRate, SS_BANNER_RATES['S+'] + softSPlusSteps * 0.035);
    const sRate = Math.min(0.88 - ssRate - sPlusRate, SS_BANNER_RATES.S + softSSteps * 0.045);

    if (nextA >= HOSHIZORA_PITY.A_PLUS) {
      const r = clampUnitRng(rng);
      if (r < ssRate) return { rarity: 'SS', triggeredPity: 'a_plus_10' };
      if (r < ssRate + sPlusRate) return { rarity: 'S+', triggeredPity: 'a_plus_10' };
      if (r < ssRate + sPlusRate + sRate) return { rarity: 'S', triggeredPity: 'a_plus_10' };
      return { rarity: 'A', triggeredPity: 'a_plus_10' };
    }

    const remaining = Math.max(0, 1 - ssRate - sPlusRate - sRate);
    const baseLowerTotal = SS_BANNER_RATES.A + SS_BANNER_RATES.B + SS_BANNER_RATES.C;
    const aRate = remaining * (SS_BANNER_RATES.A / baseLowerTotal);
    const bRate = remaining * (SS_BANNER_RATES.B / baseLowerTotal);

    const roll = clampUnitRng(rng);
    if (roll < ssRate) return { rarity: 'SS', triggeredPity: 'none' };
    if (roll < ssRate + sPlusRate) return { rarity: 'S+', triggeredPity: 'none' };
    if (roll < ssRate + sPlusRate + sRate) return { rarity: 'S', triggeredPity: 'none' };
    if (roll < ssRate + sPlusRate + sRate + aRate) return { rarity: 'A', triggeredPity: 'none' };
    if (roll < ssRate + sPlusRate + sRate + aRate + bRate) return { rarity: 'B', triggeredPity: 'none' };
    return { rarity: 'C', triggeredPity: 'none' };
  }

  // Standard / Hoshizora banners with S+ pool (10 A+, 65 soft S, 80 S/S+, 140 soft S+, 160 S+)
  if (nextSPlus >= HOSHIZORA_PITY.S_PLUS_HARD) {
    return { rarity: 'S+', triggeredPity: 's_plus_160' };
  }
  if (nextS >= HOSHIZORA_PITY.S_HARD) {
    const r = clampUnitRng(rng);
    return {
      rarity: r < 0.25 ? 'S+' : 'S',
      triggeredPity: 's_80',
    };
  }

  const softSPlusSteps = Math.max(0, nextSPlus - HOSHIZORA_PITY.S_PLUS_SOFT_START + 1);
  const softSSteps = Math.max(0, nextS - HOSHIZORA_PITY.S_SOFT_START + 1);

  const sPlusRate = Math.min(0.75, GACHA_BASE_RATES['S+'] + softSPlusSteps * 0.04);
  const sRate = Math.min(0.85 - sPlusRate, GACHA_BASE_RATES.S + softSSteps * 0.045);

  if (nextA >= HOSHIZORA_PITY.A_PLUS) {
    const r = clampUnitRng(rng);
    if (r < sPlusRate) return { rarity: 'S+', triggeredPity: 'a_plus_10' };
    if (r < sPlusRate + sRate) return { rarity: 'S', triggeredPity: 'a_plus_10' };
    return { rarity: 'A', triggeredPity: 'a_plus_10' };
  }

  const remaining = Math.max(0, 1 - sPlusRate - sRate);
  const baseLowerTotal = GACHA_BASE_RATES.A + GACHA_BASE_RATES.B + GACHA_BASE_RATES.C;
  const aRate = remaining * (GACHA_BASE_RATES.A / baseLowerTotal);
  const bRate = remaining * (GACHA_BASE_RATES.B / baseLowerTotal);

  const roll = clampUnitRng(rng);
  if (roll < sPlusRate) return { rarity: 'S+', triggeredPity: 'none' };
  if (roll < sPlusRate + sRate) return { rarity: 'S', triggeredPity: 'none' };
  if (roll < sPlusRate + sRate + aRate) return { rarity: 'A', triggeredPity: 'none' };
  if (roll < sPlusRate + sRate + aRate + bRate) return { rarity: 'B', triggeredPity: 'none' };
  return { rarity: 'C', triggeredPity: 'none' };
}

function pickWeightedInTier(
  tierChars: CharacterData[],
  boostedSet: Set<string>,
  boostAmount: number,
  rng: () => number
): CharacterData {
  if (tierChars.length === 0) return ALL_PLAYABLE_CHARACTERS[0];
  let totalWeight = 0;
  const weights = tierChars.map((c) => {
    const w = boostedSet.has(c.id) ? 1 + boostAmount : 1;
    totalWeight += w;
    return w;
  });
  let target = clampUnitRng(rng) * totalWeight;
  for (let i = 0; i < tierChars.length; i++) {
    target -= weights[i];
    if (target <= 0) return tierChars[i];
  }
  return tierChars[tierChars.length - 1];
}

function pickCharacterForBanner(
  tierChars: CharacterData[],
  rarity: CharacterRarity,
  banner: GachaBannerDef,
  selectedFeaturedId: string | undefined,
  guaranteedFeatured: boolean,
  rng: () => number
): {
  char: CharacterData;
  isFeatured: boolean;
  nextGuaranteedFeatured: boolean;
} {
  const mainTargetRarity: CharacterRarity | null =
    banner.featuredMainPool.length === 0
      ? null
      : banner.hasSS
        ? 'SS'
        : banner.isHoshizora
          ? 'S+'
          : 'S';

  if (mainTargetRarity && rarity === mainTargetRarity && selectedFeaturedId) {
    const targetChar = tierChars.find((c) => c.id === selectedFeaturedId);
    if (targetChar) {
      const wonFeatured = guaranteedFeatured || clampUnitRng(rng) < banner.mainFeaturedChance;
      if (wonFeatured) {
        return {
          char: targetChar,
          isFeatured: true,
          nextGuaranteedFeatured: false,
        };
      }
      const others = tierChars.filter((c) => c.id !== selectedFeaturedId);
      const offPool = others.length > 0 ? others : tierChars;
      const idx = Math.floor(clampUnitRng(rng) * offPool.length);
      const picked = offPool[Math.min(offPool.length - 1, idx)] ?? targetChar;
      return {
        char: picked,
        isFeatured: picked.id === selectedFeaturedId,
        nextGuaranteedFeatured: picked.id !== selectedFeaturedId,
      };
    }
  }

  if (rarity === 'A' && banner.rateUpAIds.length > 0) {
    const boostedSet = new Set(banner.rateUpAIds);
    const char = pickWeightedInTier(tierChars, boostedSet, banner.subTierRateBoost, rng);
    return {
      char,
      isFeatured: boostedSet.has(char.id),
      nextGuaranteedFeatured: guaranteedFeatured,
    };
  }

  if (rarity === 'B' && banner.rateUpBIds.length > 0) {
    const boostedSet = new Set(banner.rateUpBIds);
    const char = pickWeightedInTier(tierChars, boostedSet, banner.subTierRateBoost, rng);
    return {
      char,
      isFeatured: boostedSet.has(char.id),
      nextGuaranteedFeatured: guaranteedFeatured,
    };
  }

  const idx = Math.floor(clampUnitRng(rng) * tierChars.length);
  const char = tierChars[Math.min(tierChars.length - 1, idx)] ?? ALL_PLAYABLE_CHARACTERS[0];
  return {
    char,
    isFeatured: banner.featuredMainPool.includes(char.id),
    nextGuaranteedFeatured: guaranteedFeatured,
  };
}

/**
 * Executes a 1x or 10x Gacha pull cleanly:
 * - Deducts tickets first, then gems/coins
 * - Updates per-banner pity & 50/50 guarantee
 * - Converts duplicates into tiered Awakening Fragments (C/B/A/S/S+/SS)
 * - Grants unified ticket bonuses (+1 S fragment max 5/wk & 10-ticket milestone +1 ticket) on non-Hoshizora Gem banners
 */
export function executeGachaPull(
  rawSave: SaveData,
  bannerId: GachaBannerId,
  count: 1 | 10,
  rng: () => number = Math.random,
  now: Date = new Date()
): { save: SaveData; batch: GachaPullBatchResult } {
  const save = ensureResetPeriodCounters(rawSave, now);
  const banner = getGachaBanner(bannerId);
  const cost = computePullCost(save, bannerId, count);

  if (!cost.canAfford) {
    return {
      save,
      batch: {
        ok: false,
        bannerId,
        count,
        results: [],
        highestRarity: 'C',
        ticketsSpent: 0,
        specialTicketsSpent: 0,
        gemsSpent: 0,
        coinsSpent: 0,
        error:
          banner.currency === 'coins'
            ? `Không đủ Xu (cần ${cost.coinsNeeded} Xu)`
            : banner.usesSpecialTickets || banner.hasSS
              ? `Không đủ Vé Đặc Biệt (SS) / Ngọc (cần ${cost.summaryLabel})`
              : `Không đủ Ngọc Tinh Tú / Vé (cần ${cost.summaryLabel})`,
      },
    };
  }

  const poolByRarity = getBannerCharactersByRarity(bannerId);
  const unlockedSet = new Set(save.unlockedCharacterIds);
  const nextTiered = { ...(save.tieredFragments ?? createDefaultTieredFragments()) };
  const nextCharFragments = { ...(save.characterFragments ?? {}) };

  const bannerPity = getBannerPityProgress(save, bannerId);
  let pullsSinceAPlus = bannerPity.pullsSinceAPlus;
  let pullsSinceS = bannerPity.pullsSinceS;
  let pullsSinceSPlus = bannerPity.pullsSinceSPlus;
  let pullsSinceSS = bannerPity.pullsSinceSS ?? 0;
  let bannerTotalPulls = bannerPity.totalPulls;
  let guaranteedFeatured = Boolean(bannerPity.guaranteedFeatured);
  const selectedFeaturedId = bannerPity.selectedFeaturedId ?? banner.featuredMainPool[0];

  let nextTotalPulls = save.gachaPity.totalPulls;
  const nextWeekly = { ...save.gachaWeekly };
  let milestoneTicketsRewarded = 0;
  let bonusFragmentsTotal = 0;
  const bonusTargetChar = selectedFeaturedId ? getCharacterById(selectedFeaturedId) : null;

  const results: GachaPullResultItem[] = [];
  const newHistoryEntries: GachaPullHistoryEntry[] = [];
  let highestRarity: CharacterRarity = 'C';
  const nowIso = now.toISOString();

  for (let i = 0; i < count; i++) {
    const nextA = pullsSinceAPlus + 1;
    const nextS = pullsSinceS + 1;
    const nextSPlus = pullsSinceSPlus + 1;
    const nextSS = pullsSinceSS + 1;
    bannerTotalPulls += 1;
    nextTotalPulls += 1;

    const { rarity, triggeredPity } = rollRarityForBanner(
      banner,
      nextA,
      nextS,
      nextSPlus,
      nextSS,
      rng
    );

    if (rarity === 'SS') {
      pullsSinceSS = 0;
      pullsSinceSPlus = 0;
      pullsSinceS = 0;
      pullsSinceAPlus = 0;
    } else if (rarity === 'S+') {
      pullsSinceSPlus = 0;
      pullsSinceS = 0;
      pullsSinceAPlus = 0;
      pullsSinceSS = nextSS;
    } else if (rarity === 'S') {
      pullsSinceS = 0;
      pullsSinceAPlus = 0;
      pullsSinceSPlus = nextSPlus;
      pullsSinceSS = nextSS;
    } else if (rarity === 'A') {
      pullsSinceAPlus = 0;
      pullsSinceS = nextS;
      pullsSinceSPlus = nextSPlus;
      pullsSinceSS = nextSS;
    } else {
      pullsSinceAPlus = nextA;
      pullsSinceS = nextS;
      pullsSinceSPlus = nextSPlus;
      pullsSinceSS = nextSS;
    }

    const tierPool =
      poolByRarity[rarity].length > 0 ? poolByRarity[rarity] : [...getBannerPool(bannerId)];
    const { char, isFeatured, nextGuaranteedFeatured } = pickCharacterForBanner(
      tierPool,
      rarity,
      banner,
      selectedFeaturedId,
      guaranteedFeatured,
      rng
    );
    guaranteedFeatured = nextGuaranteedFeatured;

    const isNew = !unlockedSet.has(char.id);
    let fragmentsGained = 0;
    if (isNew) {
      unlockedSet.add(char.id);
    } else {
      fragmentsGained = DUPLICATE_FRAGMENTS_BY_RARITY[rarity];
      nextTiered[rarity] = (nextTiered[rarity] ?? 0) + fragmentsGained;
      if (rarity === 'SS') {
        nextCharFragments[char.id] = (nextCharFragments[char.id] ?? 0) + fragmentsGained;
      }
    }

    // Unified Ticket Bonus: only on non-Hoshizora Gem banners and only for pulls paid with tickets
    let bonusFragmentsGranted = 0;
    let bonusFragmentTier: CharacterRarity | undefined;
    let bonusTargetName: string | undefined;
    const paidByTicket = i < cost.ticketsNeeded;

    if (paidByTicket && !banner.isHoshizora && banner.acceptsTickets) {
      nextWeekly.nonHoshizoraTicketPulls += 1;
      if (
        !nextWeekly.ticketMilestoneClaimed &&
        nextWeekly.nonHoshizoraTicketPulls >= TICKET_BONUS_CONFIG.weeklyMilestoneTicketsTarget
      ) {
        nextWeekly.ticketMilestoneClaimed = true;
        milestoneTicketsRewarded += TICKET_BONUS_CONFIG.weeklyMilestoneRewardTickets;
      }

      if (nextWeekly.bonusSFragmentsGained < TICKET_BONUS_CONFIG.weeklySBonusCap) {
        nextWeekly.bonusSFragmentsGained += TICKET_BONUS_CONFIG.nonHoshizoraBonusFragPerTicket;
        nextTiered.S = (nextTiered.S ?? 0) + TICKET_BONUS_CONFIG.nonHoshizoraBonusFragPerTicket;
        bonusFragmentsGranted = TICKET_BONUS_CONFIG.nonHoshizoraBonusFragPerTicket;
        bonusFragmentTier = 'S';
        bonusTargetName = bonusTargetChar?.name ?? banner.name;
        bonusFragmentsTotal += bonusFragmentsGranted;
      }
    }

    if (RARITY_ORDER[rarity] > RARITY_ORDER[highestRarity]) {
      highestRarity = rarity;
    }

    results.push({
      characterId: char.id,
      character: getCharacterById(char.id),
      rarity,
      isNew,
      isDuplicate: !isNew,
      fragmentsGained,
      isFeatured,
      triggeredPity,
      ...(bonusFragmentsGranted > 0
        ? {
            bonusFragmentsGranted,
            bonusFragmentTier,
            bonusTargetName,
          }
        : {}),
    });

    newHistoryEntries.push({
      id: `pull_${nextTotalPulls}_${char.id}_${i}`,
      bannerId,
      characterId: char.id,
      characterName: char.name,
      rarity,
      isNew,
      fragmentsGained,
      ...(bonusFragmentsGranted > 0
        ? {
            bonusFragmentsGranted,
            bonusFragmentTier,
          }
        : {}),
      timestampIso: nowIso,
    });
  }

  const nextByBanner = {
    ...(save.gachaPity.byBanner ?? {}),
    [bannerId]: {
      pullsSinceAPlus,
      pullsSinceS,
      pullsSinceSPlus,
      pullsSinceSS,
      totalPulls: bannerTotalPulls,
      selectedFeaturedId,
      guaranteedFeatured,
    },
  };

  const hoshizoraState =
    bannerId === 'starlight_legends'
      ? nextByBanner.starlight_legends!
      : getBannerPityProgress(save, 'starlight_legends');

  const multiverseState =
    bannerId === 'multiverse_paradox'
      ? nextByBanner.multiverse_paradox!
      : getBannerPityProgress(save, 'multiverse_paradox');

  const nextSave: SaveData = {
    ...save,
    coins: save.coins - cost.coinsNeeded,
    gems: save.gems - cost.gemsNeeded,
    recruitTickets: save.recruitTickets - cost.ticketsNeeded + milestoneTicketsRewarded,
    specialTickets: Math.max(0, (save.specialTickets ?? 0) - cost.specialTicketsNeeded),
    unlockedCharacterIds: Array.from(unlockedSet),
    characterFragments: nextCharFragments,
    tieredFragments: nextTiered,
    gachaWeekly: nextWeekly,
    gachaPity: {
      pullsSinceAPlus: hoshizoraState.pullsSinceAPlus,
      pullsSinceS: hoshizoraState.pullsSinceS,
      pullsSinceSPlus: hoshizoraState.pullsSinceSPlus,
      pullsSinceSS: multiverseState.pullsSinceSS ?? 0,
      totalPulls: nextTotalPulls,
      history: [...newHistoryEntries.reverse(), ...save.gachaPity.history].slice(
        0,
        MAX_GACHA_HISTORY
      ),
      byBanner: nextByBanner,
    },
  };

  return {
    save: nextSave,
    batch: {
      ok: true,
      bannerId,
      count,
      results,
      highestRarity,
      ticketsSpent: cost.ticketsNeeded,
      specialTicketsSpent: cost.specialTicketsNeeded,
      gemsSpent: cost.gemsNeeded,
      coinsSpent: cost.coinsNeeded,
      ticketMilestoneClaimed: milestoneTicketsRewarded > 0,
      bonusFragmentsTotal,
      bonusFragmentTier: bonusFragmentsTotal > 0 ? 'S' : undefined,
    },
  };
}
