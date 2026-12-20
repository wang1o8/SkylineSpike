import { ALL_PLAYABLE_CHARACTERS, CHARACTER_UNLOCK_COSTS, getCharacterById } from './characters';
import { CONFIG } from './config';
import {
  createDefaultMobileControlSettings,
  sanitizeMobileControlSettings,
} from './mobileControls';
import {
  DEFAULT_PC_CONTROL_PRESET,
  sanitizePcControlPreset,
} from './pcControls';
import type { TournamentState } from './modes';
import type { CharacterSideStoryDef, DialogueChoice, StoryMatchDef } from './story';
import {
  BOND_TRAINING_COST_COINS,
  BOND_TRAINING_EXP_GAIN,
  MAX_RELATIONSHIP_LEVEL,
  applyTeamSynergiesToRoster,
  computeRelationshipLevel,
  evaluateTeamSynergies,
  getRelationshipPairKey,
  getRelationshipProgress,
} from './synergy';
import type {
  BallSkinId,
  BannerPityProgress,
  CharacterAttributes,
  CharacterData,
  CharacterRarity,
  CharacterTrainingProgress,
  CharacterVisualStyleId,
  CourtSkinId,
  Difficulty,
  GachaBannerId,
  GachaPityState,
  GachaPullHistoryEntry,
  GachaWeeklyState,
  GameMode,
  GameSettings,
  LocalMailItem,
  LocalMailRewards,
  MatchStats,
  PlayerRole,
  RelationshipProgress,
  ShoeCosmeticId,
  ShopCountersState,
  TeamPreset,
  TieredFragments,
  TrainingDrillId,
  TrainingGrade,
  VfxPackId,
} from './types';
import {
  BANNER_DEFINITIONS,
  DUPLICATE_FRAGMENTS_BY_RARITY,
  STAR_UP_FRAGMENT_COSTS_BY_RARITY,
  getDailyResetKey,
  getWeeklyResetKey,
} from './gacha.config';
export {
  DUPLICATE_FRAGMENTS_BY_RARITY,
  STAR_UP_FRAGMENT_COSTS_BY_RARITY,
  getDailyResetKey,
  getWeeklyResetKey,
} from './gacha.config';
import {
  ALL_TRAINING_DRILL_IDS,
  createDefaultTrainingBests,
  type TrainingBestRecord,
} from './training';
import { isCourtSkinId } from './courtThemes';
export type { TrainingBestRecord } from './training';
import {
  ACHIEVEMENTS,
  MAX_MATCH_HISTORY,
  createDefaultCareerStats,
  evaluateAchievements,
  evaluateGameEvents,
  getUnlockedTitles,
  type CareerStats,
  type GameEventId,
  type MatchHistoryEntry,
  type TournamentFormatId,
} from './progressionEvents';
import {
  RANK_TIERS,
  applyOnlineMatchToRankProgress,
  createDefaultOnlineRankProgress,
  sanitizeOnlineRankProgress,
  type OnlineRankProgress,
  type RankTierId,
  type RankedMatchDelta,
} from './ranked';
export type { OnlineRankProgress, RankTierId, RankedMatchDelta } from './ranked';
export type { CareerStats, MatchHistoryEntry } from './progressionEvents';

import { getCharacterKitById } from './config/characters/registry';
import {
  ALL_SPECIALIZATION_UNLOCK_POINT_TYPES,
  allocateNodeAP,
  calculateCharacterAPBreakdown,
  calculateCharacterAPBudget,
  createDefaultCharacterSpecializationState,
  createDefaultUnlockPointPool,
  deallocateNodeAP,
  getRoleUnlockPointTypes,
  resetPresetAP,
  resolveSpecializationModifiers,
  sanitizeCharacterSpecializationState,
  switchCharacterSpecPreset,
  unlockSpecializationNode,
  type CharacterAPBreakdown,
  type CharacterSpecializationState,
  type ResolvedSpecializationModifiers,
  type SpecializationUnlockPointPool,
  type SpecializationUnlockPointType,
} from './specialization';
export {
  ALL_SPECIALIZATION_UNLOCK_POINT_TYPES,
  calculateCharacterAPBreakdown,
  calculateCharacterAPBudget,
  createDefaultCharacterSpecializationState,
  createDefaultUnlockPointPool,
  getRoleUnlockPointTypes,
  resolveSpecializationModifiers,
  type CharacterAPBreakdown,
  type CharacterSpecializationState,
  type ResolvedSpecializationModifiers,
  type SpecializationUnlockPointPool,
  type SpecializationUnlockPointType,
} from './specialization';

// LocalStorage Progression & Save System (V4):
// - EXP & Level curve
// - Coins, Starlight Gems (Ngoc Tinh Tu), Recruit Tickets (Ve Chieu Mo), and Special SS Tickets (Ve Dac Biet SS)
// - Starter C-tier trio (mei, haru, toma), empty initial wallet + Welcome Mail (1600 Gems, 10 Tickets, 500 Coins)
// - Story scripted vs free-lineup toggle, Grit Fragments, and Breakthrough (+0..+5)
// - Role Specialization Tree (Offense / Defense / Identity / Weakness + AP Budget + 3 Presets/character)
// - Gacha pity counters (including SS 200 pity) & pull history
// - Runtime stat progression in [weakeningMinStat (45), runtimeMaxStat (115/130)]
// - Seamless V1/V2/V3 -> V4 migration & corrupted-data recovery (never throws!)

export const SAVE_VERSION = 4;
export const SAVE_STORAGE_KEY = 'spike_girls_save_v1';
export const MAX_UPGRADE_PER_STAT = 5;
export const MAX_TOTAL_UPGRADES_PER_CHAR = 15;
export const MAX_AWAKENING_LEVEL = 5;
export const MAX_BREAKTHROUGH_LEVEL = 5;
export const MAX_GACHA_HISTORY = 50;

export const STARTER_CHARACTER_IDS: readonly [string, string, string] = ['mei', 'haru', 'toma'];
export const STARTER_CONTROLLED_ID = 'mei';
export const STARTER_COINS = 0;
export const STARTER_GEMS = 0;
export const STARTER_RECRUIT_TICKETS = 0;
export const STARTER_SPECIAL_TICKETS = 0;

export const WELCOME_MAIL_ID = 'mail_welcome_starter_v1';
export const WELCOME_MAIL_REWARDS: Readonly<Required<Pick<LocalMailRewards, 'gems' | 'recruitTickets' | 'coins'>>> = {
  gems: 1600,
  recruitTickets: 10,
  coins: 500,
};

export const STORY_SCRIPTED_LINEUP_IDS: readonly [string, string, string] = ['hana', 'mio', 'rin'];
export const STORY_SCRIPTED_CONTROLLED_ID = 'hana';

export const AWAKENING_FRAGMENT_COSTS = STAR_UP_FRAGMENT_COSTS_BY_RARITY.A;

export const MAX_SKILL_UPGRADE_LEVEL = 5;
export const MAX_CHAR_TRAINING_LEVEL = 10;

export interface TournamentHistoryRecord {
  id: string;
  formatId?: TournamentFormatId;
  formatName?: string;
  dateIso: string;
  championName: string;
  playerWon: boolean;
  roundReached: 'quarter' | 'semi' | 'final' | 'champion';
}

export interface SaveData {
  version: number;
  exp: number;
  level: number;
  coins: number;
  gems: number;
  recruitTickets: number;
  specialTickets: number;
  unlockedCharacterIds: string[];
  lineupIds: [string, string, string];
  controlledCharacterId: string;
  teamPresets: TeamPreset[];
  activePresetId: string;
  relationships: Record<string, RelationshipProgress>;
  statUpgrades: Record<string, Partial<CharacterAttributes>>;
  skillUpgrades: Record<string, number>;
  characterFragments: Record<string, number>;
  tieredFragments: TieredFragments;
  characterTraining: Record<string, CharacterTrainingProgress>;
  characterAwakening: Record<string, number>;
  characterBreakthrough?: Record<string, number>;
  specializationUnlockPoints: SpecializationUnlockPointPool;
  characterSpecialization: Record<string, CharacterSpecializationState>;
  gachaPity: GachaPityState;
  gachaWeekly: GachaWeeklyState;
  shopCounters: ShopCountersState;
  unlockedBallSkins: BallSkinId[];
  equippedBallSkinId: BallSkinId;
  unlockedShoes: ShoeCosmeticId[];
  equippedShoeId: ShoeCosmeticId;
  unlockedVfxPacks: VfxPackId[];
  equippedVfxPackId: VfxPackId;
  unlockedCharStyles: CharacterVisualStyleId[];
  equippedCharStyleId: CharacterVisualStyleId;
  ownedCourtSkins: CourtSkinId[];
  equippedCourtSkin: CourtSkinId | null;
  overrideStoryCourtWithSkin: boolean;
  energyDrinkCount: number;
  claimedMissionIds: string[];
  claimedAchievementIds: string[];
  equippedTitleId: string | null;
  claimedEventIds: string[];
  eventMatchWins: Record<string, number>;
  careerStats: CareerStats;
  matchHistory: MatchHistoryEntry[];
  storyCompletedMatchIds: string[];
  storyCompletedSideStoryIds: string[];
  storyChoices: Record<string, string>;
  storyFlags?: string[];
  storyUseFreeLineup: boolean;
  localMails: LocalMailItem[];
  activeTournament: TournamentState | null;
  tournamentHistory: TournamentHistoryRecord[];
  trainingBests: Record<TrainingDrillId, TrainingBestRecord>;
  onlineRank: OnlineRankProgress;
  tutorialCompleted?: boolean;
  tutorialRewardClaimed?: boolean;
  tutorialPromptDismissed?: boolean;
  settings: GameSettings;
}

export interface BondLevelUpNotice {
  pairKey: string;
  pairLabel: string;
  newLevel: number;
}

export interface MatchRewardSummary {
  expGained: number;
  coinsGained: number;
  gemsGained?: number;
  ticketsGained?: number;
  specializationPointsEarned?: Partial<SpecializationUnlockPointPool>;
  bondLevelUps?: BondLevelUpNotice[];
  prevLevel: number;
  newLevel: number;
  leveledUp: boolean;
}

const VALID_DRILLS: readonly TrainingDrillId[] = ALL_TRAINING_DRILL_IDS;
const VALID_TRAINING_GRADES = new Set<TrainingGrade>(['C', 'B', 'A', 'S', 'S+']);
const VALID_STATS: Array<keyof CharacterAttributes> = [
  'attack',
  'defense',
  'jump',
  'speed',
  'technique',
  'serve',
  'block',
  'stamina',
];
const VALID_BANNER_IDS = new Set<GachaBannerId>([
  'starlight_legends',
  'thunder_nishikawa',
  'multiverse_paradox',
  'midori_wind',
  'kurogane_rival',
  'club_scout',
]);
const VALID_RARITIES = new Set<CharacterRarity>(['C', 'B', 'A', 'S', 'S+', 'SS']);
const VALID_BALL_SKINS = new Set<BallSkinId>([
  'default',
  'hinata_sun',
  'kurogane_crimson',
  'hoshizora_star',
]);
const VALID_SHOE_IDS = new Set<ShoeCosmeticId>(['default', 'lightning_wing', 'sakura_dash']);
const VALID_VFX_PACK_IDS = new Set<VfxPackId>(['additive_atlas', 'classic_cel']);

export function createDefaultTieredFragments(): TieredFragments {
  return { C: 0, B: 0, A: 0, S: 0, 'S+': 0, SS: 0 };
}

export function createDefaultShopCounters(now: Date = new Date()): ShopCountersState {
  return {
    dailyKey: getDailyResetKey(now),
    weeklyKey: getWeeklyResetKey(now),
    dailyCounts: {},
    weeklyCounts: {},
    weeklySFromShopAndExchange: 0,
    weeklySPlusFromExchange: 0,
  };
}

export function createDefaultGachaWeekly(now: Date = new Date()): GachaWeeklyState {
  return {
    weeklyKey: getWeeklyResetKey(now),
    nonHoshizoraTicketPulls: 0,
    ticketMilestoneClaimed: false,
    bonusSFragmentsGained: 0,
  };
}

export function createDefaultBannerPity(bannerId: GachaBannerId): BannerPityProgress {
  const def = BANNER_DEFINITIONS.find((b) => b.id === bannerId);
  return {
    pullsSinceAPlus: 0,
    pullsSinceS: 0,
    pullsSinceSPlus: 0,
    pullsSinceSS: 0,
    totalPulls: 0,
    selectedFeaturedId: def?.featuredMainPool[0],
    guaranteedFeatured: false,
  };
}

export function createWelcomeLocalMail(nowIso: string = new Date().toISOString()): LocalMailItem {
  return {
    id: WELCOME_MAIL_ID,
    title: 'Quà Chào Mừng Tân Thủ Skyline Spike',
    body: 'Chào mừng HLV mới gia nhập Skyline Spike! Hãy nhận gói quà khởi đầu gồm 1.600 Ngọc, 10 Vé chiêu mộ và 500 Vàng để chiêu mộ đồng đội và nâng cấp đội hình.',
    sender: 'Ban Quản Trị Skyline Spike',
    createdAt: nowIso,
    read: false,
    claimed: false,
    claimedAt: null,
    rewards: {
      gems: WELCOME_MAIL_REWARDS.gems,
      recruitTickets: WELCOME_MAIL_REWARDS.recruitTickets,
      coins: WELCOME_MAIL_REWARDS.coins,
    },
  };
}

export function createDefaultGachaPity(): GachaPityState {
  return {
    pullsSinceAPlus: 0,
    pullsSinceS: 0,
    pullsSinceSPlus: 0,
    pullsSinceSS: 0,
    totalPulls: 0,
    history: [],
    byBanner: {
      starlight_legends: createDefaultBannerPity('starlight_legends'),
      thunder_nishikawa: createDefaultBannerPity('thunder_nishikawa'),
      multiverse_paradox: createDefaultBannerPity('multiverse_paradox'),
      midori_wind: createDefaultBannerPity('midori_wind'),
      kurogane_rival: createDefaultBannerPity('kurogane_rival'),
      club_scout: createDefaultBannerPity('club_scout'),
    },
  };
}

export function expRequiredForLevel(level: number): number {
  return 100 + Math.max(0, level - 1) * 65;
}

export function createDefaultTeamPresets(
  lineupIds: [string, string, string] = [...STARTER_CHARACTER_IDS] as [string, string, string],
  controlledCharacterId: string = STARTER_CONTROLLED_ID
): TeamPreset[] {
  const safeCtrl = lineupIds.includes(controlledCharacterId) ? controlledCharacterId : lineupIds[0];
  return [
    {
      id: 'preset_1',
      name: 'Đội hình 1 · Chính',
      lineupIds: [...lineupIds] as [string, string, string],
      controlledCharacterId: safeCtrl,
    },
    {
      id: 'preset_2',
      name: 'Đội hình 2 · Tấn công',
      lineupIds: [...lineupIds] as [string, string, string],
      controlledCharacterId: safeCtrl,
    },
    {
      id: 'preset_3',
      name: 'Đội hình 3 · Phòng thủ',
      lineupIds: [...lineupIds] as [string, string, string],
      controlledCharacterId: safeCtrl,
    },
  ];
}

export function createDefaultSaveData(): SaveData {
  const starterLineup: [string, string, string] = [...STARTER_CHARACTER_IDS] as [string, string, string];
  return {
    version: SAVE_VERSION,
    exp: 0,
    level: 1,
    coins: STARTER_COINS,
    gems: STARTER_GEMS,
    recruitTickets: STARTER_RECRUIT_TICKETS,
    specialTickets: STARTER_SPECIAL_TICKETS,
    unlockedCharacterIds: [...STARTER_CHARACTER_IDS],
    lineupIds: starterLineup,
    controlledCharacterId: STARTER_CONTROLLED_ID,
    teamPresets: createDefaultTeamPresets(starterLineup, STARTER_CONTROLLED_ID),
    activePresetId: 'preset_1',
    relationships: {},
    statUpgrades: {},
    skillUpgrades: {},
    characterFragments: {},
    tieredFragments: createDefaultTieredFragments(),
    characterTraining: {},
    characterAwakening: {},
    characterBreakthrough: {},
    specializationUnlockPoints: createDefaultUnlockPointPool(4),
    characterSpecialization: {
      mei: createDefaultCharacterSpecializationState(),
      haru: createDefaultCharacterSpecializationState(),
      toma: createDefaultCharacterSpecializationState(),
    },
    gachaPity: createDefaultGachaPity(),
    gachaWeekly: createDefaultGachaWeekly(),
    shopCounters: createDefaultShopCounters(),
    unlockedBallSkins: ['default'],
    equippedBallSkinId: 'default',
    unlockedShoes: ['default'],
    equippedShoeId: 'default',
    unlockedVfxPacks: ['additive_atlas'],
    equippedVfxPackId: 'additive_atlas',
    unlockedCharStyles: ['the_spike_puppet'],
    equippedCharStyleId: 'the_spike_puppet',
    ownedCourtSkins: ['skin_hinatazaka'],
    equippedCourtSkin: null,
    overrideStoryCourtWithSkin: false,
    energyDrinkCount: 0,
    claimedMissionIds: [],
    claimedAchievementIds: [],
    equippedTitleId: null,
    claimedEventIds: [],
    eventMatchWins: {},
    careerStats: createDefaultCareerStats(),
    matchHistory: [],
    storyCompletedMatchIds: [],
    storyCompletedSideStoryIds: [],
    storyChoices: {},
    storyFlags: [],
    storyUseFreeLineup: false,
    localMails: [createWelcomeLocalMail()],
    activeTournament: null,
    tournamentHistory: [],
    trainingBests: createDefaultTrainingBests(),
    onlineRank: createDefaultOnlineRankProgress(),
    tutorialCompleted: false,
    tutorialRewardClaimed: false,
    tutorialPromptDismissed: false,
    settings: {
      muted: false,
      volume: 0.8,
      sfxVolume: 0.9,
      uiVolume: 0.85,
      voiceVolume: 0.85,
      bgmVolume: 0.65,
      stereoPanEnabled: true,
      courtPaLanguage: 'en',
      defaultDifficulty: 'normal',
      showAiDebug: false,
      showTouchDebug: false,
      approachMode: false,
      beginnerMode: null,
      backTurnOnRetreat: false,
      separateJumpButton: false,
      pcControlPreset: DEFAULT_PC_CONTROL_PRESET,
      touchControlsMode: 'auto',
      mobileControls: createDefaultMobileControlSettings(),
    },
  };
}

function mapLegacyBannerId(rawId: string): GachaBannerId | null {
  if (rawId === 'rising_aces') return 'midori_wind';
  if (VALID_BANNER_IDS.has(rawId as GachaBannerId)) return rawId as GachaBannerId;
  return null;
}

function sanitizeBannerPityEntry(
  bannerId: GachaBannerId,
  raw: unknown
): BannerPityProgress {
  const def = createDefaultBannerPity(bannerId);
  const bannerCfg = BANNER_DEFINITIONS.find((b) => b.id === bannerId);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return def;
  }
  const obj = raw as Record<string, unknown>;
  const maxS = bannerCfg && !bannerCfg.isHoshizora ? 49 : 79;
  const pullsSinceAPlus =
    typeof obj.pullsSinceAPlus === 'number' && Number.isFinite(obj.pullsSinceAPlus) && obj.pullsSinceAPlus >= 0
      ? Math.min(9, Math.floor(obj.pullsSinceAPlus))
      : 0;
  const pullsSinceS =
    typeof obj.pullsSinceS === 'number' && Number.isFinite(obj.pullsSinceS) && obj.pullsSinceS >= 0
      ? Math.min(maxS, Math.floor(obj.pullsSinceS))
      : 0;
  const pullsSinceSPlus =
    typeof obj.pullsSinceSPlus === 'number' && Number.isFinite(obj.pullsSinceSPlus) && obj.pullsSinceSPlus >= 0
      ? Math.min(159, Math.floor(obj.pullsSinceSPlus))
      : 0;
  const pullsSinceSS =
    typeof obj.pullsSinceSS === 'number' && Number.isFinite(obj.pullsSinceSS) && obj.pullsSinceSS >= 0
      ? Math.min(199, Math.floor(obj.pullsSinceSS))
      : 0;
  const totalPulls =
    typeof obj.totalPulls === 'number' && Number.isFinite(obj.totalPulls) && obj.totalPulls >= 0
      ? Math.floor(obj.totalPulls)
      : 0;
  const pool = bannerCfg?.featuredMainPool ?? [];
  const selectedFeaturedId =
    typeof obj.selectedFeaturedId === 'string' && pool.includes(obj.selectedFeaturedId)
      ? obj.selectedFeaturedId
      : pool[0];
  return {
    pullsSinceAPlus,
    pullsSinceS,
    pullsSinceSPlus,
    pullsSinceSS,
    totalPulls,
    selectedFeaturedId,
    guaranteedFeatured: Boolean(obj.guaranteedFeatured),
  };
}

function sanitizeGachaPity(raw: unknown, validPlayableIds: Set<string>): GachaPityState {
  const def = createDefaultGachaPity();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return def;
  }
  const obj = raw as Record<string, unknown>;
  const pullsSinceAPlus =
    typeof obj.pullsSinceAPlus === 'number' && Number.isFinite(obj.pullsSinceAPlus) && obj.pullsSinceAPlus >= 0
      ? Math.min(9, Math.floor(obj.pullsSinceAPlus))
      : 0;
  const pullsSinceS =
    typeof obj.pullsSinceS === 'number' && Number.isFinite(obj.pullsSinceS) && obj.pullsSinceS >= 0
      ? Math.min(79, Math.floor(obj.pullsSinceS))
      : 0;
  const pullsSinceSPlus =
    typeof obj.pullsSinceSPlus === 'number' && Number.isFinite(obj.pullsSinceSPlus) && obj.pullsSinceSPlus >= 0
      ? Math.min(159, Math.floor(obj.pullsSinceSPlus))
      : 0;
  const pullsSinceSS =
    typeof obj.pullsSinceSS === 'number' && Number.isFinite(obj.pullsSinceSS) && obj.pullsSinceSS >= 0
      ? Math.min(199, Math.floor(obj.pullsSinceSS))
      : 0;
  const totalPulls =
    typeof obj.totalPulls === 'number' && Number.isFinite(obj.totalPulls) && obj.totalPulls >= 0
      ? Math.floor(obj.totalPulls)
      : 0;

  const history: GachaPullHistoryEntry[] = [];
  if (Array.isArray(obj.history)) {
    for (const item of obj.history) {
      if (history.length >= MAX_GACHA_HISTORY) break;
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const rec = item as Record<string, unknown>;
      const mappedBannerId = typeof rec.bannerId === 'string' ? mapLegacyBannerId(rec.bannerId) : null;
      if (
        typeof rec.id === 'string' &&
        mappedBannerId &&
        typeof rec.characterId === 'string' &&
        validPlayableIds.has(rec.characterId) &&
        typeof rec.characterName === 'string' &&
        typeof rec.rarity === 'string' &&
        VALID_RARITIES.has(rec.rarity as CharacterRarity)
      ) {
        history.push({
          id: rec.id,
          bannerId: mappedBannerId,
          characterId: rec.characterId,
          characterName: rec.characterName,
          rarity: rec.rarity as CharacterRarity,
          isNew: Boolean(rec.isNew),
          fragmentsGained:
            typeof rec.fragmentsGained === 'number' && Number.isFinite(rec.fragmentsGained) && rec.fragmentsGained >= 0
              ? Math.floor(rec.fragmentsGained)
              : 0,
          bonusFragmentsGranted:
            typeof rec.bonusFragmentsGranted === 'number' &&
            Number.isFinite(rec.bonusFragmentsGranted) &&
            rec.bonusFragmentsGranted > 0
              ? Math.floor(rec.bonusFragmentsGranted)
              : undefined,
          bonusFragmentTier:
            typeof rec.bonusFragmentTier === 'string' &&
            VALID_RARITIES.has(rec.bonusFragmentTier as CharacterRarity)
              ? (rec.bonusFragmentTier as CharacterRarity)
              : undefined,
          timestampIso: typeof rec.timestampIso === 'string' ? rec.timestampIso : new Date().toISOString(),
        });
      }
    }
  }

  const rawByBanner =
    obj.byBanner && typeof obj.byBanner === 'object' && !Array.isArray(obj.byBanner)
      ? (obj.byBanner as Record<string, unknown>)
      : null;

  const byBanner: Partial<Record<GachaBannerId, BannerPityProgress>> = {
    starlight_legends: rawByBanner
      ? sanitizeBannerPityEntry('starlight_legends', rawByBanner.starlight_legends)
      : {
          pullsSinceAPlus,
          pullsSinceS,
          pullsSinceSPlus,
          totalPulls,
          selectedFeaturedId: 'akira',
          guaranteedFeatured: false,
        },
    thunder_nishikawa: sanitizeBannerPityEntry(
      'thunder_nishikawa',
      rawByBanner?.thunder_nishikawa
    ),
    multiverse_paradox: sanitizeBannerPityEntry(
      'multiverse_paradox',
      rawByBanner?.multiverse_paradox
    ),
    midori_wind: sanitizeBannerPityEntry(
      'midori_wind',
      rawByBanner?.midori_wind ?? rawByBanner?.rising_aces
    ),
    kurogane_rival: sanitizeBannerPityEntry('kurogane_rival', rawByBanner?.kurogane_rival),
    club_scout: sanitizeBannerPityEntry('club_scout', rawByBanner?.club_scout),
  };

  return {
    pullsSinceAPlus,
    pullsSinceS,
    pullsSinceSPlus,
    pullsSinceSS,
    totalPulls,
    history,
    byBanner,
  };
}

function sanitizeLocalMails(raw: unknown, isLegacyVersion: boolean): LocalMailItem[] {
  if (!Array.isArray(raw)) {
    // Seed welcome mail once for brand-new or migrated saves that had no localMails field yet
    return isLegacyVersion ? [createWelcomeLocalMail()] : [createWelcomeLocalMail()];
  }
  const seen = new Set<string>();
  const out: LocalMailItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const m = entry as Record<string, unknown>;
    if (typeof m.id !== 'string' || !m.id.trim() || seen.has(m.id)) continue;
    seen.add(m.id);
    const rawRew = (m.rewards && typeof m.rewards === 'object' && !Array.isArray(m.rewards)
      ? m.rewards
      : {}) as Record<string, unknown>;
    const cleanNum = (v: unknown): number | undefined =>
      typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : undefined;
    const rewards: LocalMailRewards = {};
    const gems = cleanNum(rawRew.gems);
    const recruitTickets = cleanNum(rawRew.recruitTickets);
    const specialTickets = cleanNum(rawRew.specialTickets);
    const coins = cleanNum(rawRew.coins);
    if (gems) rewards.gems = gems;
    if (recruitTickets) rewards.recruitTickets = recruitTickets;
    if (specialTickets) rewards.specialTickets = specialTickets;
    if (coins) rewards.coins = coins;

    out.push({
      id: m.id.slice(0, 80),
      title: typeof m.title === 'string' && m.title.trim() ? m.title.slice(0, 120) : 'Thư hệ thống',
      body: typeof m.body === 'string' ? m.body.slice(0, 600) : '',
      sender: typeof m.sender === 'string' ? m.sender.slice(0, 80) : 'Ban Quản Trị Skyline Spike',
      createdAt: typeof m.createdAt === 'string' ? m.createdAt : new Date().toISOString(),
      read: Boolean(m.read),
      claimed: Boolean(m.claimed),
      claimedAt: typeof m.claimedAt === 'string' ? m.claimedAt : null,
      rewards,
    });
    if (out.length >= 50) break;
  }
  return out;
}

/**
 * Safely parses, validates, and migrates raw JSON save data (V1 -> V2 seamless migration).
 * Any malformed JSON, mismatched version, or corrupted fields recover cleanly to valid defaults.
 */
export function parseAndMigrateSave(raw: string | null | undefined): {
  data: SaveData;
  recoveredFromCorruption: boolean;
} {
  const fallback = createDefaultSaveData();
  if (!raw || typeof raw !== 'string') {
    return { data: fallback, recoveredFromCorruption: false };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { data: fallback, recoveredFromCorruption: true };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { data: fallback, recoveredFromCorruption: true };
  }

  const obj = parsed as Record<string, unknown>;
  const version = typeof obj.version === 'number' && Number.isFinite(obj.version) ? obj.version : 0;
  if (version < 1 || version > SAVE_VERSION) {
    // Unknown/corrupt future or legacy version -> recover safely to defaults
    return { data: fallback, recoveredFromCorruption: true };
  }

  const validPlayableIds = new Set(ALL_PLAYABLE_CHARACTERS.map((c) => c.id));

  // Sanitize unlockedCharacterIds:
  // Always guarantee free C-tier starter trio (mei, haru, toma) while preserving all existing unlocked characters.
  const unlockedSet = new Set<string>(STARTER_CHARACTER_IDS);
  if (Array.isArray(obj.unlockedCharacterIds)) {
    for (const id of obj.unlockedCharacterIds) {
      if (typeof id === 'string' && validPlayableIds.has(id)) {
        unlockedSet.add(id);
      }
    }
  }
  const unlockedCharacterIds = Array.from(unlockedSet);

  // Sanitize lineupIds (must be 3 distinct unlocked playable IDs; preserve existing lineup if valid)
  let lineupIds: [string, string, string] = [...STARTER_CHARACTER_IDS] as [string, string, string];
  if (Array.isArray(obj.lineupIds) && obj.lineupIds.length === 3) {
    const cleaned = obj.lineupIds.filter(
      (id): id is string => typeof id === 'string' && unlockedSet.has(id)
    );
    if (cleaned.length === 3 && new Set(cleaned).size === 3) {
      lineupIds = [cleaned[0], cleaned[1], cleaned[2]];
    }
  }

  const controlledCharacterId =
    typeof obj.controlledCharacterId === 'string' && lineupIds.includes(obj.controlledCharacterId)
      ? obj.controlledCharacterId
      : lineupIds[0];

  // Sanitize 3 Team Presets (always ensure preset_1..preset_3 exist with valid unlocked lineups)
  const defaultPresets = createDefaultTeamPresets(lineupIds, controlledCharacterId);
  const rawPresets = Array.isArray(obj.teamPresets) ? obj.teamPresets : [];
  const teamPresets: TeamPreset[] = defaultPresets.map((defPreset, idx) => {
    const rawP = rawPresets[idx];
    if (!rawP || typeof rawP !== 'object' || Array.isArray(rawP)) return defPreset;
    const pObj = rawP as Record<string, unknown>;
    let pLineup: [string, string, string] = defPreset.lineupIds;
    if (Array.isArray(pObj.lineupIds) && pObj.lineupIds.length === 3) {
      const cleaned = pObj.lineupIds.filter(
        (id): id is string => typeof id === 'string' && unlockedSet.has(id)
      );
      if (cleaned.length === 3 && new Set(cleaned).size === 3) {
        pLineup = [cleaned[0], cleaned[1], cleaned[2]];
      }
    }
    const pCtrl =
      typeof pObj.controlledCharacterId === 'string' && pLineup.includes(pObj.controlledCharacterId)
        ? pObj.controlledCharacterId
        : pLineup[0];
    const pName =
      typeof pObj.name === 'string' && pObj.name.trim().length > 0
        ? pObj.name.trim().slice(0, 28)
        : defPreset.name;
    return {
      id: defPreset.id,
      name: pName,
      lineupIds: pLineup,
      controlledCharacterId: pCtrl,
    };
  });

  const activePresetId =
    typeof obj.activePresetId === 'string' && teamPresets.some((p) => p.id === obj.activePresetId)
      ? obj.activePresetId
      : 'preset_1';

  // Sanitize Relationship Bond progression map
  const relationships: Record<string, RelationshipProgress> = {};
  if (
    obj.relationships &&
    typeof obj.relationships === 'object' &&
    !Array.isArray(obj.relationships)
  ) {
    for (const [rawKey, rawVal] of Object.entries(obj.relationships as Record<string, unknown>)) {
      if (!rawVal || typeof rawVal !== 'object' || Array.isArray(rawVal)) continue;
      const parts = rawKey.split('::');
      if (parts.length !== 2) continue;
      const [a, b] = parts;
      if (a === b || !validPlayableIds.has(a) || !validPlayableIds.has(b)) continue;
      const canonicalKey = getRelationshipPairKey(a, b);
      const rObj = rawVal as Record<string, unknown>;
      const exp =
        typeof rObj.exp === 'number' && Number.isFinite(rObj.exp) && rObj.exp >= 0
          ? Math.floor(rObj.exp)
          : 0;
      const matchesTogether =
        typeof rObj.matchesTogether === 'number' &&
        Number.isFinite(rObj.matchesTogether) &&
        rObj.matchesTogether >= 0
          ? Math.floor(rObj.matchesTogether)
          : 0;
      relationships[canonicalKey] = {
        pairKey: canonicalKey,
        exp,
        level: computeRelationshipLevel(exp),
        matchesTogether,
      };
    }
  }

  // Sanitize stat upgrades within strict balance caps
  const statUpgrades: Record<string, Partial<CharacterAttributes>> = {};
  if (obj.statUpgrades && typeof obj.statUpgrades === 'object' && !Array.isArray(obj.statUpgrades)) {
    for (const [charId, rawMap] of Object.entries(obj.statUpgrades as Record<string, unknown>)) {
      if (!validPlayableIds.has(charId) || !rawMap || typeof rawMap !== 'object') continue;
      const cleanMap: Partial<CharacterAttributes> = {};
      let sum = 0;
      for (const k of VALID_STATS) {
        const v = (rawMap as Record<string, unknown>)[k];
        if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
          const clamped = Math.min(MAX_UPGRADE_PER_STAT, Math.floor(v));
          if (sum + clamped <= MAX_TOTAL_UPGRADES_PER_CHAR) {
            cleanMap[k] = clamped;
            sum += clamped;
          }
        }
      }
      statUpgrades[charId] = cleanMap;
    }
  }

  // Sanitize V2 characterFragments (legacy) & tieredFragments (C/B/A/S/S+)
  const characterFragments: Record<string, number> = {};
  if (
    obj.characterFragments &&
    typeof obj.characterFragments === 'object' &&
    !Array.isArray(obj.characterFragments)
  ) {
    for (const [charId, count] of Object.entries(obj.characterFragments as Record<string, unknown>)) {
      if (validPlayableIds.has(charId) && typeof count === 'number' && Number.isFinite(count) && count > 0) {
        characterFragments[charId] = Math.floor(count);
      }
    }
  }

  const tieredFragments = createDefaultTieredFragments();
  if (obj.tieredFragments && typeof obj.tieredFragments === 'object' && !Array.isArray(obj.tieredFragments)) {
    const tf = obj.tieredFragments as Record<string, unknown>;
    for (const tier of ['C', 'B', 'A', 'S', 'S+', 'SS'] as const) {
      const val = tf[tier];
      if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
        tieredFragments[tier] = Math.floor(val);
      }
    }
  } else {
    // Seamless migration from per-character fragments -> tiered fragment pools
    for (const [charId, count] of Object.entries(characterFragments)) {
      if (count <= 0) continue;
      const char = getCharacterById(charId);
      const tier: CharacterRarity = char.rarity ?? 'A';
      tieredFragments[tier] += Math.max(1, Math.round(count / 5));
    }
  }

  // Sanitize per-character training EXP & level
  const characterTraining: Record<string, CharacterTrainingProgress> = {};
  if (
    obj.characterTraining &&
    typeof obj.characterTraining === 'object' &&
    !Array.isArray(obj.characterTraining)
  ) {
    for (const [charId, rawProg] of Object.entries(obj.characterTraining as Record<string, unknown>)) {
      if (!validPlayableIds.has(charId) || !rawProg || typeof rawProg !== 'object' || Array.isArray(rawProg)) {
        continue;
      }
      const tp = rawProg as Record<string, unknown>;
      const level =
        typeof tp.level === 'number' && Number.isFinite(tp.level) && tp.level >= 1
          ? Math.min(MAX_CHAR_TRAINING_LEVEL, Math.floor(tp.level))
          : 1;
      const exp =
        typeof tp.exp === 'number' && Number.isFinite(tp.exp) && tp.exp >= 0 ? Math.floor(tp.exp) : 0;
      characterTraining[charId] = { level, exp };
    }
  }

  const characterAwakening: Record<string, number> = {};
  const rawBreakthroughSource =
    obj.characterBreakthrough &&
    typeof obj.characterBreakthrough === 'object' &&
    !Array.isArray(obj.characterBreakthrough)
      ? {
          ...(obj.characterAwakening && typeof obj.characterAwakening === 'object'
            ? (obj.characterAwakening as Record<string, unknown>)
            : {}),
          ...(obj.characterBreakthrough as Record<string, unknown>),
        }
      : obj.characterAwakening &&
          typeof obj.characterAwakening === 'object' &&
          !Array.isArray(obj.characterAwakening)
        ? (obj.characterAwakening as Record<string, unknown>)
        : null;
  if (rawBreakthroughSource) {
    for (const [charId, stars] of Object.entries(rawBreakthroughSource)) {
      if (validPlayableIds.has(charId) && typeof stars === 'number' && Number.isFinite(stars) && stars > 0) {
        characterAwakening[charId] = Math.min(MAX_AWAKENING_LEVEL, Math.floor(stars));
      }
    }
  }

  const gachaPity = sanitizeGachaPity(obj.gachaPity, validPlayableIds);

  // Sanitize weekly gacha ticket bonus & shop counters (and roll over if period changed)
  const todayKey = getDailyResetKey();
  const thisWeekKey = getWeeklyResetKey();

  const gachaWeekly = createDefaultGachaWeekly();
  if (obj.gachaWeekly && typeof obj.gachaWeekly === 'object' && !Array.isArray(obj.gachaWeekly)) {
    const gw = obj.gachaWeekly as Record<string, unknown>;
    if (gw.weeklyKey === thisWeekKey) {
      gachaWeekly.weeklyKey = thisWeekKey;
      gachaWeekly.nonHoshizoraTicketPulls =
        typeof gw.nonHoshizoraTicketPulls === 'number' &&
        Number.isFinite(gw.nonHoshizoraTicketPulls) &&
        gw.nonHoshizoraTicketPulls >= 0
          ? Math.floor(gw.nonHoshizoraTicketPulls)
          : 0;
      gachaWeekly.ticketMilestoneClaimed = Boolean(gw.ticketMilestoneClaimed);
      gachaWeekly.bonusSFragmentsGained =
        typeof gw.bonusSFragmentsGained === 'number' &&
        Number.isFinite(gw.bonusSFragmentsGained) &&
        gw.bonusSFragmentsGained >= 0
          ? Math.min(5, Math.floor(gw.bonusSFragmentsGained))
          : 0;
    }
  }

  const shopCounters = createDefaultShopCounters();
  if (obj.shopCounters && typeof obj.shopCounters === 'object' && !Array.isArray(obj.shopCounters)) {
    const sc = obj.shopCounters as Record<string, unknown>;
    if (sc.dailyKey === todayKey && sc.dailyCounts && typeof sc.dailyCounts === 'object') {
      for (const [k, v] of Object.entries(sc.dailyCounts as Record<string, unknown>)) {
        if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
          shopCounters.dailyCounts[k] = Math.floor(v);
        }
      }
    }
    if (sc.weeklyKey === thisWeekKey) {
      if (sc.weeklyCounts && typeof sc.weeklyCounts === 'object') {
        for (const [k, v] of Object.entries(sc.weeklyCounts as Record<string, unknown>)) {
          if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
            shopCounters.weeklyCounts[k] = Math.floor(v);
          }
        }
      }
      if (
        typeof sc.weeklySFromShopAndExchange === 'number' &&
        Number.isFinite(sc.weeklySFromShopAndExchange) &&
        sc.weeklySFromShopAndExchange >= 0
      ) {
        shopCounters.weeklySFromShopAndExchange = Math.floor(sc.weeklySFromShopAndExchange);
      }
      if (
        typeof sc.weeklySPlusFromExchange === 'number' &&
        Number.isFinite(sc.weeklySPlusFromExchange) &&
        sc.weeklySPlusFromExchange >= 0
      ) {
        shopCounters.weeklySPlusFromExchange = Math.floor(sc.weeklySPlusFromExchange);
      }
    }
  }

  const skinSet = new Set<BallSkinId>(['default']);
  if (Array.isArray(obj.unlockedBallSkins)) {
    for (const id of obj.unlockedBallSkins) {
      if (typeof id === 'string' && VALID_BALL_SKINS.has(id as BallSkinId)) {
        skinSet.add(id as BallSkinId);
      }
    }
  }
  const unlockedBallSkins = Array.from(skinSet);
  const equippedBallSkinId: BallSkinId =
    typeof obj.equippedBallSkinId === 'string' && skinSet.has(obj.equippedBallSkinId as BallSkinId)
      ? (obj.equippedBallSkinId as BallSkinId)
      : 'default';

  const shoeSet = new Set<ShoeCosmeticId>(['default']);
  if (Array.isArray(obj.unlockedShoes)) {
    for (const id of obj.unlockedShoes) {
      if (typeof id === 'string' && VALID_SHOE_IDS.has(id as ShoeCosmeticId)) {
        shoeSet.add(id as ShoeCosmeticId);
      }
    }
  }
  const unlockedShoes = Array.from(shoeSet);
  const equippedShoeId: ShoeCosmeticId =
    typeof obj.equippedShoeId === 'string' && shoeSet.has(obj.equippedShoeId as ShoeCosmeticId)
      ? (obj.equippedShoeId as ShoeCosmeticId)
      : 'default';

  const vfxPackSet = new Set<VfxPackId>(['additive_atlas']);
  if (Array.isArray(obj.unlockedVfxPacks)) {
    for (const id of obj.unlockedVfxPacks) {
      if (typeof id === 'string' && VALID_VFX_PACK_IDS.has(id as VfxPackId)) {
        vfxPackSet.add(id as VfxPackId);
      }
    }
  }
  const unlockedVfxPacks = Array.from(vfxPackSet);
  const equippedVfxPackId: VfxPackId =
    typeof obj.equippedVfxPackId === 'string' && vfxPackSet.has(obj.equippedVfxPackId as VfxPackId)
      ? (obj.equippedVfxPackId as VfxPackId)
      : 'additive_atlas';

  const hasPuppetMigration =
    Array.isArray(obj.unlockedCharStyles) && obj.unlockedCharStyles.includes('the_spike_puppet');
  const charStyleSet = new Set<CharacterVisualStyleId>(['the_spike_puppet']);
  if (Array.isArray(obj.unlockedCharStyles)) {
    for (const id of obj.unlockedCharStyles) {
      if (id === 'classic_anime' || (hasPuppetMigration && id === 'lineless_spike')) {
        charStyleSet.add(id);
      }
    }
  }
  const unlockedCharStyles = Array.from(charStyleSet);
  const equippedCharStyleId: CharacterVisualStyleId =
    (obj.equippedCharStyleId === 'the_spike_puppet' ||
      obj.equippedCharStyleId === 'lineless_spike' ||
      obj.equippedCharStyleId === 'classic_anime') &&
    charStyleSet.has(obj.equippedCharStyleId)
      ? obj.equippedCharStyleId
      : 'the_spike_puppet';

  const courtSkinSet = new Set<CourtSkinId>(['skin_hinatazaka']);
  if (Array.isArray(obj.ownedCourtSkins)) {
    for (const id of obj.ownedCourtSkins) {
      if (isCourtSkinId(id)) {
        courtSkinSet.add(id);
      }
    }
  }
  const ownedCourtSkins = Array.from(courtSkinSet);
  const equippedCourtSkin: CourtSkinId | null =
    isCourtSkinId(obj.equippedCourtSkin) && courtSkinSet.has(obj.equippedCourtSkin)
      ? obj.equippedCourtSkin
      : null;
  const overrideStoryCourtWithSkin = Boolean(obj.overrideStoryCourtWithSkin);

  const energyDrinkCount =
    typeof obj.energyDrinkCount === 'number' &&
    Number.isFinite(obj.energyDrinkCount) &&
    obj.energyDrinkCount >= 0
      ? Math.min(999, Math.floor(obj.energyDrinkCount))
      : 0;

  // Sanitize claimedMissionIds
  const claimedMissionIds = Array.isArray(obj.claimedMissionIds)
    ? Array.from(new Set(obj.claimedMissionIds.filter((s): s is string => typeof s === 'string')))
    : [];

  // Sanitize storyCompletedMatchIds
  const storyCompletedMatchIds = Array.isArray(obj.storyCompletedMatchIds)
    ? Array.from(new Set(obj.storyCompletedMatchIds.filter((s): s is string => typeof s === 'string')))
    : [];

  // Sanitize storyCompletedSideStoryIds (Phase 8 backward-compatible)
  const storyCompletedSideStoryIds = Array.isArray(obj.storyCompletedSideStoryIds)
    ? Array.from(
        new Set(obj.storyCompletedSideStoryIds.filter((s): s is string => typeof s === 'string'))
      )
    : [];

  // Sanitize storyChoices (Phase 8 backward-compatible)
  const storyChoices: Record<string, string> = {};
  if (obj.storyChoices && typeof obj.storyChoices === 'object' && !Array.isArray(obj.storyChoices)) {
    for (const [k, v] of Object.entries(obj.storyChoices as Record<string, unknown>)) {
      if (typeof k === 'string' && typeof v === 'string' && k.length > 0 && v.length > 0) {
        storyChoices[k.slice(0, 64)] = v.slice(0, 64);
      }
    }
  }

  // Sanitize storyFlags (backward-compatible default [])
  const storyFlags = Array.isArray(obj.storyFlags)
    ? Array.from(
        new Set(
          obj.storyFlags
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            .map((s) => s.trim().slice(0, 64))
        )
      )
    : [];

  // Sanitize trainingBests (backward compatible with legacy 5-drill saves)
  const trainingBests = createDefaultTrainingBests();
  if (obj.trainingBests && typeof obj.trainingBests === 'object') {
    for (const d of VALID_DRILLS) {
      const rec = (obj.trainingBests as Record<string, unknown>)[d];
      if (rec && typeof rec === 'object') {
        const r = rec as Record<string, unknown>;
        const rawGrade = typeof r.bestGrade === 'string' && VALID_TRAINING_GRADES.has(r.bestGrade as TrainingGrade)
          ? (r.bestGrade as TrainingGrade)
          : null;
        trainingBests[d] = {
          bestScore: typeof r.bestScore === 'number' && r.bestScore >= 0 ? Math.floor(r.bestScore) : 0,
          bestAccuracyPct:
            typeof r.bestAccuracyPct === 'number' && r.bestAccuracyPct >= 0
              ? Math.min(100, Math.round(r.bestAccuracyPct))
              : 0,
          bestPerfects:
            typeof r.bestPerfects === 'number' && r.bestPerfects >= 0 ? Math.floor(r.bestPerfects) : 0,
          sessionsPlayed:
            typeof r.sessionsPlayed === 'number' && r.sessionsPlayed >= 0
              ? Math.floor(r.sessionsPlayed)
              : 0,
          bestGrade: rawGrade,
          bestStreak:
            typeof r.bestStreak === 'number' && r.bestStreak >= 0 ? Math.floor(r.bestStreak) : 0,
          fastestTimeSec:
            typeof r.fastestTimeSec === 'number' && Number.isFinite(r.fastestTimeSec) && r.fastestTimeSec > 0
              ? Math.round(r.fastestTimeSec * 10) / 10
              : null,
          bestPeakSpeedKmh:
            typeof r.bestPeakSpeedKmh === 'number' && r.bestPeakSpeedKmh >= 0
              ? Math.round(r.bestPeakSpeedKmh)
              : 0,
          bestTimingPct:
            typeof r.bestTimingPct === 'number' && r.bestTimingPct >= 0
              ? Math.min(100, Math.round(r.bestTimingPct))
              : 0,
        };
      }
    }
  }

  // Sanitize settings
  const defSettings = fallback.settings;
  const rawSet = (obj.settings && typeof obj.settings === 'object' ? obj.settings : {}) as Record<
    string,
    unknown
  >;
  const settings: GameSettings = {
    muted: typeof rawSet.muted === 'boolean' ? rawSet.muted : defSettings.muted,
    volume:
      typeof rawSet.volume === 'number' && Number.isFinite(rawSet.volume)
        ? Math.max(0, Math.min(1, rawSet.volume))
        : defSettings.volume,
    sfxVolume:
      typeof rawSet.sfxVolume === 'number' && Number.isFinite(rawSet.sfxVolume)
        ? Math.max(0, Math.min(1, rawSet.sfxVolume))
        : (defSettings.sfxVolume ?? 0.9),
    uiVolume:
      typeof rawSet.uiVolume === 'number' && Number.isFinite(rawSet.uiVolume)
        ? Math.max(0, Math.min(1, rawSet.uiVolume))
        : (defSettings.uiVolume ?? 0.85),
    voiceVolume:
      typeof rawSet.voiceVolume === 'number' && Number.isFinite(rawSet.voiceVolume)
        ? Math.max(0, Math.min(1, rawSet.voiceVolume))
        : (defSettings.voiceVolume ?? 0.85),
    bgmVolume:
      typeof rawSet.bgmVolume === 'number' && Number.isFinite(rawSet.bgmVolume)
        ? Math.max(0, Math.min(1, rawSet.bgmVolume))
        : (defSettings.bgmVolume ?? 0.65),
    stereoPanEnabled:
      typeof rawSet.stereoPanEnabled === 'boolean'
        ? rawSet.stereoPanEnabled
        : (defSettings.stereoPanEnabled ?? true),
    courtPaLanguage:
      rawSet.courtPaLanguage === 'ja' || rawSet.courtPaLanguage === 'en'
        ? rawSet.courtPaLanguage
        : (defSettings.courtPaLanguage ?? 'en'),
    defaultDifficulty:
      rawSet.defaultDifficulty === 'easy' ||
      rawSet.defaultDifficulty === 'normal' ||
      rawSet.defaultDifficulty === 'hard'
        ? rawSet.defaultDifficulty
        : defSettings.defaultDifficulty,
    showAiDebug:
      typeof rawSet.showAiDebug === 'boolean' ? rawSet.showAiDebug : defSettings.showAiDebug,
    showTouchDebug:
      typeof rawSet.showTouchDebug === 'boolean'
        ? rawSet.showTouchDebug
        : Boolean(defSettings.showTouchDebug),
    approachMode:
      typeof rawSet.approachMode === 'boolean'
        ? rawSet.approachMode
        : Boolean(defSettings.approachMode),
    beginnerMode:
      typeof rawSet.beginnerMode === 'boolean'
        ? rawSet.beginnerMode
        : null,
    backTurnOnRetreat:
      typeof rawSet.backTurnOnRetreat === 'boolean'
        ? rawSet.backTurnOnRetreat
        : false,
    separateJumpButton:
      typeof rawSet.separateJumpButton === 'boolean'
        ? rawSet.separateJumpButton
        : Boolean(defSettings.separateJumpButton),
    pcControlPreset: sanitizePcControlPreset(rawSet.pcControlPreset),
    touchControlsMode:
      rawSet.touchControlsMode === 'auto' ||
      rawSet.touchControlsMode === 'on' ||
      rawSet.touchControlsMode === 'off'
        ? rawSet.touchControlsMode
        : defSettings.touchControlsMode,
    mobileControls: sanitizeMobileControlSettings(rawSet.mobileControls),
  };

  // Sanitize activeTournament & history (accepts both 4-team [3 slots] and 8-team [7 slots] brackets)
  let activeTournament: TournamentState | null = null;
  if (
    obj.activeTournament &&
    typeof obj.activeTournament === 'object' &&
    Array.isArray((obj.activeTournament as TournamentState).matches) &&
    ((obj.activeTournament as TournamentState).matches.length === 7 ||
      (obj.activeTournament as TournamentState).matches.length === 3)
  ) {
    activeTournament = obj.activeTournament as TournamentState;
  }

  const tournamentHistory: TournamentHistoryRecord[] = Array.isArray(obj.tournamentHistory)
    ? obj.tournamentHistory
        .filter(
          (h): h is TournamentHistoryRecord =>
            Boolean(h) &&
            typeof h === 'object' &&
            typeof (h as TournamentHistoryRecord).id === 'string' &&
            typeof (h as TournamentHistoryRecord).championName === 'string'
        )
        .slice(0, 12)
    : [];

  // Sanitize Phase 9 skillUpgrades (level 1..MAX_SKILL_UPGRADE_LEVEL per character)
  const skillUpgrades: Record<string, number> = {};
  if (obj.skillUpgrades && typeof obj.skillUpgrades === 'object' && !Array.isArray(obj.skillUpgrades)) {
    for (const [charId, lvl] of Object.entries(obj.skillUpgrades as Record<string, unknown>)) {
      if (validPlayableIds.has(charId) && typeof lvl === 'number' && Number.isFinite(lvl) && lvl >= 1) {
        skillUpgrades[charId] = Math.min(MAX_SKILL_UPGRADE_LEVEL, Math.floor(lvl));
      }
    }
  }

  // Sanitize Phase 9 achievements, title & events
  const validAchievementIds = new Set(ACHIEVEMENTS.map((a) => a.id));
  const validTitleIds = new Set(ACHIEVEMENTS.map((a) => a.rewardTitleId));
  const claimedAchievementIds = Array.isArray(obj.claimedAchievementIds)
    ? Array.from(
        new Set(
          obj.claimedAchievementIds.filter(
            (s): s is string => typeof s === 'string' && validAchievementIds.has(s)
          )
        )
      )
    : [];
  const equippedTitleId =
    typeof obj.equippedTitleId === 'string' && validTitleIds.has(obj.equippedTitleId)
      ? obj.equippedTitleId
      : null;
  const claimedEventIds = Array.isArray(obj.claimedEventIds)
    ? Array.from(new Set(obj.claimedEventIds.filter((s): s is string => typeof s === 'string')))
    : [];
  const eventMatchWins: Record<string, number> = {};
  if (obj.eventMatchWins && typeof obj.eventMatchWins === 'object' && !Array.isArray(obj.eventMatchWins)) {
    for (const [k, v] of Object.entries(obj.eventMatchWins as Record<string, unknown>)) {
      if (typeof k === 'string' && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        eventMatchWins[k.slice(0, 64)] = Math.floor(v);
      }
    }
  }

  // Sanitize Phase 9 careerStats
  const careerStats = createDefaultCareerStats();
  if (obj.careerStats && typeof obj.careerStats === 'object' && !Array.isArray(obj.careerStats)) {
    const cs = obj.careerStats as Record<string, unknown>;
    const cleanNonNeg = (v: unknown) =>
      typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
    careerStats.matchesPlayed = cleanNonNeg(cs.matchesPlayed);
    careerStats.matchesWon = Math.min(careerStats.matchesPlayed, cleanNonNeg(cs.matchesWon));
    careerStats.currentWinStreak = cleanNonNeg(cs.currentWinStreak);
    careerStats.bestWinStreak = Math.max(careerStats.currentWinStreak, cleanNonNeg(cs.bestWinStreak));
    careerStats.totalAces = cleanNonNeg(cs.totalAces);
    careerStats.totalPerfectHits = cleanNonNeg(cs.totalPerfectHits);
    careerStats.totalSpikesLanded = cleanNonNeg(cs.totalSpikesLanded);
    careerStats.totalBlocksMade = cleanNonNeg(cs.totalBlocksMade);
    careerStats.totalReceivesSucceeded = cleanNonNeg(cs.totalReceivesSucceeded);
    if (
      cs.characterMatchCounts &&
      typeof cs.characterMatchCounts === 'object' &&
      !Array.isArray(cs.characterMatchCounts)
    ) {
      for (const [cid, count] of Object.entries(cs.characterMatchCounts as Record<string, unknown>)) {
        if (validPlayableIds.has(cid) && typeof count === 'number' && Number.isFinite(count) && count > 0) {
          careerStats.characterMatchCounts[cid] = Math.floor(count);
        }
      }
    }
  }

  // Sanitize Phase 9 matchHistory
  const validModes = new Set(['quick', 'story', 'tournament', 'training', 'event', 'online']);
  const matchHistory: MatchHistoryEntry[] = Array.isArray(obj.matchHistory)
    ? obj.matchHistory
        .filter((h): h is MatchHistoryEntry => {
          if (!h || typeof h !== 'object' || Array.isArray(h)) return false;
          const rec = h as Record<string, unknown>;
          return (
            typeof rec.id === 'string' &&
            typeof rec.opponentName === 'string' &&
            typeof rec.leftScore === 'number' &&
            typeof rec.rightScore === 'number' &&
            typeof rec.mode === 'string' &&
            validModes.has(rec.mode)
          );
        })
        .slice(0, MAX_MATCH_HISTORY)
        .map((h) => ({
          id: h.id,
          dateIso: typeof h.dateIso === 'string' ? h.dateIso : new Date().toISOString(),
          mode: h.mode,
          opponentName: h.opponentName.slice(0, 48),
          leftScore: Math.max(0, Math.floor(h.leftScore)),
          rightScore: Math.max(0, Math.floor(h.rightScore)),
          playerWon: Boolean(h.playerWon),
          characterId: validPlayableIds.has(h.characterId) ? h.characterId : 'hana',
          difficulty:
            h.difficulty === 'easy' || h.difficulty === 'normal' || h.difficulty === 'hard'
              ? h.difficulty
              : 'normal',
          eventTitle: typeof h.eventTitle === 'string' ? h.eventTitle.slice(0, 48) : undefined,
        }))
    : [];

  const gems =
    typeof obj.gems === 'number' && Number.isFinite(obj.gems) && obj.gems >= 0
      ? Math.floor(obj.gems)
      : fallback.gems;
  const recruitTickets =
    typeof obj.recruitTickets === 'number' && Number.isFinite(obj.recruitTickets) && obj.recruitTickets >= 0
      ? Math.floor(obj.recruitTickets)
      : fallback.recruitTickets;
  const specialTickets =
    typeof obj.specialTickets === 'number' && Number.isFinite(obj.specialTickets) && obj.specialTickets >= 0
      ? Math.floor(obj.specialTickets)
      : fallback.specialTickets;
  const storyUseFreeLineup = Boolean(obj.storyUseFreeLineup);
  const localMails = sanitizeLocalMails(obj.localMails, version < 4);

  // Phase 4: V1/V2 -> V3 migration for Specialization Unlock Points & Character Specialization Presets
  const specializationUnlockPoints = createDefaultUnlockPointPool(4);
  if (
    version >= 3 &&
    obj.specializationUnlockPoints &&
    typeof obj.specializationUnlockPoints === 'object' &&
    !Array.isArray(obj.specializationUnlockPoints)
  ) {
    const rawPool = obj.specializationUnlockPoints as Record<string, unknown>;
    for (const pt of ALL_SPECIALIZATION_UNLOCK_POINT_TYPES) {
      const val = rawPool[pt];
      specializationUnlockPoints[pt] =
        typeof val === 'number' && Number.isFinite(val) && val >= 0 ? Math.floor(val) : 0;
    }
  } else {
    // Migrating from V1/V2: refund legacy skillUpgrades into role Specialization Unlock Points!
    for (const [charId, skillLvl] of Object.entries(skillUpgrades)) {
      const extraLevels = Math.max(0, skillLvl - 1);
      if (extraLevels <= 0) continue;
      const charRole = getCharacterById(charId).role;
      const [offPt, defPt, idPt] = getRoleUnlockPointTypes(charRole);
      specializationUnlockPoints[offPt] += extraLevels;
      specializationUnlockPoints[idPt] += extraLevels;
      if (extraLevels >= 3) {
        specializationUnlockPoints[defPt] += 1;
      }
    }
  }

  const characterSpecialization: Record<string, CharacterSpecializationState> = {};
  for (const id of unlockedCharacterIds) {
    characterSpecialization[id] = createDefaultCharacterSpecializationState();
  }
  if (
    obj.characterSpecialization &&
    typeof obj.characterSpecialization === 'object' &&
    !Array.isArray(obj.characterSpecialization)
  ) {
    for (const [charId, rawSpec] of Object.entries(
      obj.characterSpecialization as Record<string, unknown>
    )) {
      if (!validPlayableIds.has(charId)) continue;
      characterSpecialization[charId] = sanitizeCharacterSpecializationState(rawSpec);
    }
  }

  return {
    data: {
      version: SAVE_VERSION,
      exp: typeof obj.exp === 'number' && Number.isFinite(obj.exp) && obj.exp >= 0 ? Math.floor(obj.exp) : 0,
      level:
        typeof obj.level === 'number' && Number.isFinite(obj.level) && obj.level >= 1
          ? Math.floor(obj.level)
          : 1,
      coins:
        typeof obj.coins === 'number' && Number.isFinite(obj.coins) && obj.coins >= 0
          ? Math.floor(obj.coins)
          : fallback.coins,
      gems,
      recruitTickets,
      specialTickets,
      unlockedCharacterIds,
      lineupIds,
      controlledCharacterId,
      teamPresets,
      activePresetId,
      relationships,
      statUpgrades,
      skillUpgrades,
      characterFragments,
      tieredFragments,
      characterTraining,
      characterAwakening,
      characterBreakthrough: { ...characterAwakening },
      specializationUnlockPoints,
      characterSpecialization,
      gachaPity,
      gachaWeekly,
      shopCounters,
      unlockedBallSkins,
      equippedBallSkinId,
      unlockedShoes,
      equippedShoeId,
      unlockedVfxPacks,
      equippedVfxPackId,
      unlockedCharStyles,
      equippedCharStyleId,
      ownedCourtSkins,
      equippedCourtSkin,
      overrideStoryCourtWithSkin,
      energyDrinkCount,
      claimedMissionIds,
      claimedAchievementIds,
      equippedTitleId,
      claimedEventIds,
      eventMatchWins,
      careerStats,
      matchHistory,
      storyCompletedMatchIds,
      storyCompletedSideStoryIds,
      storyChoices,
      storyFlags,
      storyUseFreeLineup,
      localMails,
      activeTournament,
      tournamentHistory,
      trainingBests,
      onlineRank: sanitizeOnlineRankProgress(obj.onlineRank),
      tutorialCompleted: Boolean(obj.tutorialCompleted),
      tutorialRewardClaimed: Boolean(obj.tutorialRewardClaimed),
      tutorialPromptDismissed: Boolean(obj.tutorialPromptDismissed),
      settings,
    },
    recoveredFromCorruption: false,
  };
}

// ============================================================================
// Local Mailbox Helpers (Welcome Mail & Offline System Rewards)
// ============================================================================

export function countUnclaimedLocalMails(save: SaveData): number {
  return (save.localMails ?? []).filter((m) => !m.claimed).length;
}

export function markLocalMailReadInSave(save: SaveData, mailId: string): SaveData {
  const mails = save.localMails ?? [];
  const target = mails.find((m) => m.id === mailId);
  if (!target || target.read) return save;
  return {
    ...save,
    localMails: mails.map((m) => (m.id === mailId ? { ...m, read: true } : m)),
  };
}

export function claimLocalMailInSave(
  save: SaveData,
  mailId: string,
  nowIso: string = new Date().toISOString()
): { save: SaveData; claimed: boolean; rewards: LocalMailRewards; reason?: string } {
  const mails = save.localMails ?? [];
  const target = mails.find((m) => m.id === mailId);
  if (!target) {
    return { save, claimed: false, rewards: {}, reason: 'Không tìm thấy thư' };
  }
  if (target.claimed) {
    return { save, claimed: false, rewards: {}, reason: 'Thư này đã được nhận trước đó' };
  }
  const addGems = Math.max(0, Math.floor(target.rewards.gems ?? 0));
  const addTickets = Math.max(0, Math.floor(target.rewards.recruitTickets ?? 0));
  const addSpecialTickets = Math.max(0, Math.floor(target.rewards.specialTickets ?? 0));
  const addCoins = Math.max(0, Math.floor(target.rewards.coins ?? 0));

  return {
    save: {
      ...save,
      gems: save.gems + addGems,
      recruitTickets: save.recruitTickets + addTickets,
      specialTickets: (save.specialTickets ?? 0) + addSpecialTickets,
      coins: save.coins + addCoins,
      localMails: mails.map((m) =>
        m.id === mailId ? { ...m, read: true, claimed: true, claimedAt: nowIso } : m
      ),
    },
    claimed: true,
    rewards: {
      ...(addGems > 0 ? { gems: addGems } : {}),
      ...(addTickets > 0 ? { recruitTickets: addTickets } : {}),
      ...(addSpecialTickets > 0 ? { specialTickets: addSpecialTickets } : {}),
      ...(addCoins > 0 ? { coins: addCoins } : {}),
    },
  };
}

export function claimAllLocalMailsInSave(
  save: SaveData,
  nowIso: string = new Date().toISOString()
): { save: SaveData; claimedCount: number; rewards: LocalMailRewards } {
  const mails = save.localMails ?? [];
  let claimedCount = 0;
  let addGems = 0;
  let addTickets = 0;
  let addSpecialTickets = 0;
  let addCoins = 0;

  const nextMails = mails.map((m) => {
    if (m.claimed) return m;
    claimedCount += 1;
    addGems += Math.max(0, Math.floor(m.rewards.gems ?? 0));
    addTickets += Math.max(0, Math.floor(m.rewards.recruitTickets ?? 0));
    addSpecialTickets += Math.max(0, Math.floor(m.rewards.specialTickets ?? 0));
    addCoins += Math.max(0, Math.floor(m.rewards.coins ?? 0));
    return { ...m, read: true, claimed: true, claimedAt: nowIso };
  });

  if (claimedCount === 0) {
    return { save, claimedCount: 0, rewards: {} };
  }

  return {
    save: {
      ...save,
      gems: save.gems + addGems,
      recruitTickets: save.recruitTickets + addTickets,
      specialTickets: (save.specialTickets ?? 0) + addSpecialTickets,
      coins: save.coins + addCoins,
      localMails: nextMails,
    },
    claimedCount,
    rewards: {
      ...(addGems > 0 ? { gems: addGems } : {}),
      ...(addTickets > 0 ? { recruitTickets: addTickets } : {}),
      ...(addSpecialTickets > 0 ? { specialTickets: addSpecialTickets } : {}),
      ...(addCoins > 0 ? { coins: addCoins } : {}),
    },
  };
}

export function claimTutorialRewardInSave(save: SaveData): {
  save: SaveData;
  newlyClaimed: boolean;
  coinsAwarded: number;
  specPointsAwarded: Partial<SpecializationUnlockPointPool>;
} {
  if (save.tutorialRewardClaimed) {
    return {
      save: save.tutorialCompleted ? save : { ...save, tutorialCompleted: true },
      newlyClaimed: false,
      coinsAwarded: 0,
      specPointsAwarded: {},
    };
  }
  const coinsAwarded = 350;
  const specPointsAwarded: Partial<SpecializationUnlockPointPool> = {
    ws_offense: 1,
    mb_defense: 1,
    s_identity: 1,
  };
  return {
    save: {
      ...save,
      coins: save.coins + coinsAwarded,
      specializationUnlockPoints: {
        ...save.specializationUnlockPoints,
        ws_offense: (save.specializationUnlockPoints.ws_offense ?? 0) + 1,
        mb_defense: (save.specializationUnlockPoints.mb_defense ?? 0) + 1,
        s_identity: (save.specializationUnlockPoints.s_identity ?? 0) + 1,
      },
      tutorialCompleted: true,
      tutorialRewardClaimed: true,
      tutorialPromptDismissed: true,
    },
    newlyClaimed: true,
    coinsAwarded,
    specPointsAwarded,
  };
}

export function loadSaveData(): SaveData {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createDefaultSaveData();
  }
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    const { data, recoveredFromCorruption } = parseAndMigrateSave(raw);
    if (recoveredFromCorruption) {
      persistSaveData(data);
    }
    return data;
  } catch {
    return createDefaultSaveData();
  }
}

export function persistSaveData(data: SaveData): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify({ ...data, version: SAVE_VERSION }));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function getStatUpgradeCost(currentUpgradeLevel: number): number {
  return 45 + currentUpgradeLevel * 35;
}

export function getTotalUpgradesForChar(save: SaveData, charId: string): number {
  const map = save.statUpgrades[charId];
  if (!map) return 0;
  return VALID_STATS.reduce((acc, k) => acc + (map[k] ?? 0), 0);
}

export function ensureResetPeriodCounters(save: SaveData, now: Date = new Date()): SaveData {
  const dailyKey = getDailyResetKey(now);
  const weeklyKey = getWeeklyResetKey(now);

  const curShop = save.shopCounters ?? createDefaultShopCounters(now);
  const curWeekly = save.gachaWeekly ?? createDefaultGachaWeekly(now);

  const shopDailyChanged = curShop.dailyKey !== dailyKey;
  const shopWeeklyChanged = curShop.weeklyKey !== weeklyKey;
  const gachaWeeklyChanged = curWeekly.weeklyKey !== weeklyKey;

  if (!shopDailyChanged && !shopWeeklyChanged && !gachaWeeklyChanged) {
    return save;
  }

  return {
    ...save,
    shopCounters: {
      dailyKey,
      weeklyKey,
      dailyCounts: shopDailyChanged ? {} : { ...curShop.dailyCounts },
      weeklyCounts: shopWeeklyChanged ? {} : { ...curShop.weeklyCounts },
      weeklySFromShopAndExchange: shopWeeklyChanged ? 0 : curShop.weeklySFromShopAndExchange,
      weeklySPlusFromExchange: shopWeeklyChanged ? 0 : curShop.weeklySPlusFromExchange,
    },
    gachaWeekly: gachaWeeklyChanged ? createDefaultGachaWeekly(now) : curWeekly,
  };
}

export function getTieredFragments(save: SaveData, tier: CharacterRarity): number {
  return Math.max(0, save.tieredFragments?.[tier] ?? 0);
}

export function getAwakeningLevel(save: SaveData, charId: string): number {
  const raw =
    save.characterBreakthrough?.[charId] ?? save.characterAwakening?.[charId] ?? 0;
  return Math.max(0, Math.min(MAX_AWAKENING_LEVEL, raw));
}

export function getBreakthroughLevel(save: SaveData, charId: string): number {
  return getAwakeningLevel(save, charId);
}

/**
 * Returns available Grit Fragments for a character:
 * - C, B, A characters use the shared tiered pool (tieredFragments[tier]).
 * - S, S+, SS characters use character-specific Grit Fragments (characterFragments[charId]) first,
 *   plus any shared S/S+/SS fragments in tieredFragments[tier] for backward compatibility.
 */
export function getCharacterFragments(save: SaveData, charId: string): number {
  const char = getCharacterById(charId);
  const tier: CharacterRarity = char.rarity ?? 'A';
  const charSpecific = Math.max(0, save.characterFragments?.[charId] ?? 0);
  const sharedTier = getTieredFragments(save, tier);
  if (tier === 'S' || tier === 'S+' || tier === 'SS') {
    return charSpecific + sharedTier;
  }
  return sharedTier > 0 ? sharedTier : charSpecific;
}

export function getAwakeningFragmentCost(
  currentStars: number,
  rarity: CharacterRarity = 'A'
): number | null {
  if (currentStars < 0 || currentStars >= MAX_AWAKENING_LEVEL) return null;
  const table = STAR_UP_FRAGMENT_COSTS_BY_RARITY[rarity] ?? STAR_UP_FRAGMENT_COSTS_BY_RARITY.A;
  return table[currentStars];
}

export function expRequiredForCharTraining(level: number): number {
  return 100 + Math.max(0, level - 1) * 60;
}

export function getCharacterTrainingLevel(save: SaveData, charId: string): number {
  return Math.max(
    1,
    Math.min(MAX_CHAR_TRAINING_LEVEL, save.characterTraining?.[charId]?.level ?? 1)
  );
}

export function grantCharacterTrainingExp(
  save: SaveData,
  charId: string,
  expGain: number
): { save: SaveData; prevLevel: number; newLevel: number; leveledUp: boolean } {
  const cur = save.characterTraining?.[charId] ?? { level: 1, exp: 0 };
  const prevLevel = Math.max(1, Math.min(MAX_CHAR_TRAINING_LEVEL, cur.level));
  let level = prevLevel;
  let exp = Math.max(0, cur.exp) + Math.max(0, Math.round(expGain));

  while (level < MAX_CHAR_TRAINING_LEVEL && exp >= expRequiredForCharTraining(level)) {
    exp -= expRequiredForCharTraining(level);
    level += 1;
  }
  if (level >= MAX_CHAR_TRAINING_LEVEL) {
    exp = 0;
  }

  return {
    save: {
      ...save,
      characterTraining: {
        ...(save.characterTraining ?? {}),
        [charId]: { level, exp },
      },
    },
    prevLevel,
    newLevel: level,
    leveledUp: level > prevLevel,
  };
}

export function consumeEnergyDrinkInSave(save: SaveData): { save: SaveData; consumed: boolean } {
  if ((save.energyDrinkCount ?? 0) <= 0) {
    return { save, consumed: false };
  }
  return {
    save: {
      ...save,
      energyDrinkCount: Math.max(0, save.energyDrinkCount - 1),
    },
    consumed: true,
  };
}

export function getAwakeningStatBonus(
  role: PlayerRole,
  stars: number
): Partial<CharacterAttributes> {
  const s = Math.max(0, Math.min(MAX_AWAKENING_LEVEL, Math.floor(stars)));
  if (s === 0) return {};
  if (role === 'WS') {
    return { attack: s, jump: s, speed: s, serve: s, stamina: s };
  }
  if (role === 'S') {
    return { technique: s, setting: s, speed: s, defense: s, stamina: s };
  }
  // MB
  return { block: s, jump: s, defense: s, attack: s, stamina: s };
}

/**
 * Resolves cumulative Breakthrough (+0 -> +5) scaling from CHARACTER_KIT_BY_ID:
 * - Cumulative role + kit stat bonuses from 1..L
 * - Cumulative paramOverrides from kit.breakthroughs (1..L)
 * - Breakthrough AP bonus (+2 AP per level)
 * - Next breakthrough summary for UI
 */
export function resolveCharacterBreakthroughScaling(
  charId: string,
  role: PlayerRole,
  level: number
): {
  level: number;
  statBonus: Partial<CharacterAttributes>;
  paramOverrides: Record<string, number>;
  bonusAp: number;
  activeSummaries: string[];
  nextStepSummary: string | null;
} {
  const safeLevel = Math.max(0, Math.min(MAX_BREAKTHROUGH_LEVEL, Math.floor(level)));
  const roleStatBonus = getAwakeningStatBonus(role, safeLevel);
  const statBonus: Partial<CharacterAttributes> = { ...roleStatBonus };
  const paramOverrides: Record<string, number> = {};
  const activeSummaries: string[] = [];
  let nextStepSummary: string | null = null;

  const kit = getCharacterKitById(charId);
  if (kit && Array.isArray(kit.breakthroughs)) {
    for (const step of kit.breakthroughs) {
      if (step.level <= safeLevel) {
        if (step.characteristicBonusSummary) {
          activeSummaries.push(`BT+${step.level}: ${step.characteristicBonusSummary}`);
        }
        if (step.statBonus) {
          for (const [k, delta] of Object.entries(step.statBonus)) {
            const key = k as keyof CharacterAttributes;
            if (typeof delta === 'number' && Number.isFinite(delta)) {
              statBonus[key] = (statBonus[key] ?? 0) + delta;
            }
          }
        }
        if (step.paramOverrides) {
          for (const [pk, pv] of Object.entries(step.paramOverrides)) {
            if (typeof pv === 'number' && Number.isFinite(pv)) {
              paramOverrides[pk] = pv;
            }
          }
        }
      } else if (step.level === safeLevel + 1) {
        nextStepSummary = step.characteristicBonusSummary;
      }
    }
  }

  return {
    level: safeLevel,
    statBonus,
    paramOverrides,
    bonusAp: safeLevel * 2,
    activeSummaries,
    nextStepSummary,
  };
}

export function awakenCharacterInSave(
  save: SaveData,
  charId: string
): {
  save: SaveData;
  awakened: boolean;
  newLevel: number;
  reason?: string;
} {
  const curLevel = getAwakeningLevel(save, charId);
  if (!save.unlockedCharacterIds.includes(charId)) {
    return { save, awakened: false, newLevel: curLevel, reason: 'Chưa sở hữu nhân vật' };
  }
  const char = getCharacterById(charId);
  const tier: CharacterRarity = char.rarity ?? 'A';
  const cost = getAwakeningFragmentCost(curLevel, tier);
  if (cost === null) {
    return { save, awakened: false, newLevel: curLevel, reason: 'Đã đạt Đột phá tối đa (+5)' };
  }
  const have = getCharacterFragments(save, charId);
  if (have < cost) {
    return {
      save,
      awakened: false,
      newLevel: curLevel,
      reason: `Cần ${cost} Mảnh ${tier} (đang có ${have})`,
    };
  }

  const nextLevel = curLevel + 1;
  const nextCharFrags = { ...(save.characterFragments ?? {}) };
  const nextTiered: TieredFragments = {
    ...(save.tieredFragments ?? createDefaultTieredFragments()),
  };

  if (tier === 'S' || tier === 'S+' || tier === 'SS') {
    // S, S+, and SS spend character-specific Grit Fragments first, then fall back to shared S/S+/SS tier pool
    const charHave = Math.max(0, nextCharFrags[charId] ?? 0);
    const fromChar = Math.min(charHave, cost);
    const rem = cost - fromChar;
    nextCharFrags[charId] = charHave - fromChar;
    if (rem > 0) {
      nextTiered[tier] = Math.max(0, (nextTiered[tier] ?? 0) - rem);
    }
  } else {
    // C, B, A spend shared tiered Grit Fragments first
    const tierHave = Math.max(0, nextTiered[tier] ?? 0);
    const fromTier = Math.min(tierHave, cost);
    const rem = cost - fromTier;
    nextTiered[tier] = tierHave - fromTier;
    if (rem > 0) {
      nextCharFrags[charId] = Math.max(0, (nextCharFrags[charId] ?? 0) - rem);
    }
  }

  const nextAwakening = { ...save.characterAwakening, [charId]: nextLevel };

  return {
    save: {
      ...save,
      characterFragments: nextCharFrags,
      tieredFragments: nextTiered,
      characterAwakening: nextAwakening,
      characterBreakthrough: { ...(save.characterBreakthrough ?? {}), ...nextAwakening },
    },
    awakened: true,
    newLevel: nextLevel,
  };
}

export const breakthroughCharacterInSave = awakenCharacterInSave;

export function getSkillUpgradeLevel(save: SaveData, charId: string): number {
  return Math.max(1, Math.min(MAX_SKILL_UPGRADE_LEVEL, save.skillUpgrades[charId] ?? 1));
}

export function getSkillUpgradeCost(currentSkillLevel: number): number | null {
  if (currentSkillLevel < 1 || currentSkillLevel >= MAX_SKILL_UPGRADE_LEVEL) return null;
  return 90 + (currentSkillLevel - 1) * 70; // Lv1->2: 90, Lv2->3: 160, Lv3->4: 230, Lv4->5: 300
}

export function upgradeCharacterSkillInSave(
  save: SaveData,
  charId: string
): { save: SaveData; upgraded: boolean; newLevel: number; reason?: string } {
  const curLevel = getSkillUpgradeLevel(save, charId);
  if (!save.unlockedCharacterIds.includes(charId)) {
    return { save, upgraded: false, newLevel: curLevel, reason: 'Chưa mở khóa nhân vật' };
  }
  const cost = getSkillUpgradeCost(curLevel);
  if (cost === null) {
    return {
      save,
      upgraded: false,
      newLevel: curLevel,
      reason: `Kỹ năng đã đạt tối đa (Lv.${MAX_SKILL_UPGRADE_LEVEL})`,
    };
  }
  if (save.coins < cost) {
    return { save, upgraded: false, newLevel: curLevel, reason: `Cần ${cost} Xu` };
  }
  const nextLevel = curLevel + 1;
  return {
    save: {
      ...save,
      coins: save.coins - cost,
      skillUpgrades: {
        ...save.skillUpgrades,
        [charId]: nextLevel,
      },
    },
    upgraded: true,
    newLevel: nextLevel,
  };
}

/**
 * Returns a character copy with sequentially combined upgrades:
 * BaseStats + StatUpgrades + TrainingBonus + BreakthroughStats + SpecializationStats
 * clamped in [CONFIG.characterBalance.weakeningMinStat (45), CONFIG.characterBalance.runtimeMaxStat (115)],
 * plus resolved Breakthrough & Specialization parameter overrides and modifiers.
 */
export function applyUpgradesToCharacter(base: CharacterData, save: SaveData): CharacterData {
  const upg = save.statUpgrades?.[base.id];
  const btLevel = getAwakeningLevel(save, base.id);
  const skillLvl = getSkillUpgradeLevel(save, base.id);
  const trainLvl = getCharacterTrainingLevel(save, base.id);
  const specState = save.characterSpecialization?.[base.id];

  const btResolved = resolveCharacterBreakthroughScaling(base.id, base.role, btLevel);
  const awake = btResolved.statBonus;
  const trainSteps = Math.max(0, trainLvl - 1);
  const trainAllBonus = Math.floor(trainSteps / 2);
  const trainFocusBonus = Math.ceil(trainSteps / 2);

  const isSS = base.rarity === 'SS';
  const baseMax = isSS ? CONFIG.characterBalance.ssBaseMaxStat : CONFIG.characterBalance.baseMaxStat;
  const runtimeMax = isSS
    ? CONFIG.characterBalance.ssRuntimeMaxStat
    : CONFIG.characterBalance.runtimeMaxStat;
  const weakeningMin = CONFIG.characterBalance.weakeningMinStat;
  const clampBaseStat = (val: number) => Math.max(weakeningMin, Math.min(baseMax, Math.round(val)));
  const clampStat = (val: number) => Math.max(weakeningMin, Math.min(runtimeMax, Math.round(val)));

  const baseSetting = base.attributes.setting ?? base.attributes.technique;

  // Pre-specialization total stats (Base + StatUpgrades + TrainingBonus, capped at baseMaxStat = 95)
  const preSpecAttrs: CharacterAttributes = {
    attack: clampBaseStat(
      base.attributes.attack +
        (upg?.attack ?? 0) +
        trainAllBonus +
        (base.role === 'WS' ? trainFocusBonus : 0)
    ),
    defense: clampBaseStat(
      base.attributes.defense +
        (upg?.defense ?? 0) +
        trainAllBonus +
        (base.role === 'MB' ? trainFocusBonus : 0)
    ),
    jump: clampBaseStat(
      base.attributes.jump +
        (upg?.jump ?? 0) +
        trainAllBonus +
        (base.role === 'WS' ? trainFocusBonus : 0)
    ),
    speed: clampBaseStat(base.attributes.speed + (upg?.speed ?? 0) + trainAllBonus),
    technique: clampBaseStat(
      base.attributes.technique +
        (upg?.technique ?? 0) +
        trainAllBonus +
        (base.role === 'S' ? trainFocusBonus : 0)
    ),
    serve: clampBaseStat(base.attributes.serve + (upg?.serve ?? 0) + trainAllBonus),
    block: clampBaseStat(
      base.attributes.block +
        (upg?.block ?? 0) +
        trainAllBonus +
        (base.role === 'MB' ? trainFocusBonus : 0)
    ),
    stamina: clampBaseStat(base.attributes.stamina + (upg?.stamina ?? 0) + trainAllBonus),
    setting: clampBaseStat(
      baseSetting +
        (upg?.setting ?? 0) +
        trainAllBonus +
        (base.role === 'S' ? trainFocusBonus : 0)
    ),
  };

  const preSpecTotalStats =
    preSpecAttrs.attack +
    preSpecAttrs.defense +
    preSpecAttrs.jump +
    preSpecAttrs.speed +
    preSpecAttrs.technique +
    preSpecAttrs.serve +
    preSpecAttrs.block +
    preSpecAttrs.stamina;

  const specMods = resolveSpecializationModifiers(
    base.role,
    base.id,
    specState,
    preSpecTotalStats,
    btLevel
  );
  const specStat = specMods.statBonus;

  const hasAnyModification =
    Boolean(upg) ||
    btLevel > 0 ||
    skillLvl > 1 ||
    trainLvl > 1 ||
    specMods.spentAp > 0 ||
    specMods.bonusApFromWeakness > 0 ||
    (specState && specState.unlockedNodes.length > 0);

  if (!hasAnyModification) {
    return base;
  }

  const attrs: CharacterAttributes = {
    attack: clampStat(preSpecAttrs.attack + (awake.attack ?? 0) + (specStat.attack ?? 0)),
    defense: clampStat(preSpecAttrs.defense + (awake.defense ?? 0) + (specStat.defense ?? 0)),
    jump: clampStat(preSpecAttrs.jump + (awake.jump ?? 0) + (specStat.jump ?? 0)),
    speed: clampStat(preSpecAttrs.speed + (awake.speed ?? 0) + (specStat.speed ?? 0)),
    technique: clampStat(
      preSpecAttrs.technique + (awake.technique ?? 0) + (specStat.technique ?? 0)
    ),
    serve: clampStat(preSpecAttrs.serve + (awake.serve ?? 0) + (specStat.serve ?? 0)),
    block: clampStat(preSpecAttrs.block + (awake.block ?? 0) + (specStat.block ?? 0)),
    stamina: clampStat(preSpecAttrs.stamina + (awake.stamina ?? 0) + (specStat.stamina ?? 0)),
    setting: clampStat(
      (preSpecAttrs.setting ?? preSpecAttrs.technique) +
        (awake.setting ?? 0) +
        (specStat.setting ?? specStat.technique ?? 0)
    ),
  };

  const skillBonusSteps = Math.max(0, skillLvl - 1);
  const upgradedSkill =
    skillBonusSteps > 0 && !base.skill.isPassive
      ? {
          ...base.skill,
          cooldownSec: Number(
            Math.max(4.5, base.skill.cooldownSec - skillBonusSteps * 0.35).toFixed(2)
          ),
          durationSec:
            base.skill.durationSec > 0
              ? Number((base.skill.durationSec + skillBonusSteps * 0.2).toFixed(2))
              : 0,
        }
      : base.skill;

  const resolvedParamOverrides: Record<string, number> = {
    ...btResolved.paramOverrides,
    ...specMods.paramOverrides,
  };

  return {
    ...base,
    skill: upgradedSkill,
    attributes: attrs,
    stats: {
      speed: Number((0.74 + (attrs.speed / 100) * 0.34).toFixed(3)),
      jump: Number((0.76 + (attrs.jump / 100) * 0.33).toFixed(3)),
      power: Number((0.74 + (attrs.attack / 100) * 0.35).toFixed(3)),
      control: Number((0.76 + (attrs.technique / 100) * 0.36).toFixed(3)),
    },
    breakthroughLevel: btLevel,
    resolvedParamOverrides,
    activeSpecPresetIndex: specState?.activePresetIndex ?? 0,
    specModifiers: specMods,
  };
}

export function buildPlayerTeamRoster(save: SaveData): CharacterData[] {
  const rolesOrder: Array<'WS' | 'S' | 'MB'> = ['WS', 'S', 'MB'];
  const upgradedRoster = save.lineupIds.map((id, idx) => {
    const base = getCharacterById(id);
    const upgraded = applyUpgradesToCharacter(base, save);
    return {
      ...upgraded,
      team: 'left' as const,
      // Ensure distinct formation slot if user picks two characters of same role
      role:
        save.lineupIds.filter((x) => getCharacterById(x).role === upgraded.role).length > 1
          ? rolesOrder[idx]
          : upgraded.role,
      isHuman: upgraded.id === save.controlledCharacterId,
    };
  });

  // Automatically evaluate and apply Team Synergies (strictly clamped to maxStat = 95)
  const synergyEval = evaluateTeamSynergies(save.lineupIds, save.relationships);
  return applyTeamSynergiesToRoster(upgradedRoster, synergyEval);
}

/**
 * Returns the canonical scripted player-side lineup for a Story Campaign match.
 * Defaults to CLB Hinatazaka's protagonist trio (Hana, Mio, Rin).
 */
export function getStoryScriptedLineup(
  _match?: Pick<StoryMatchDef, 'id' | 'chapterId' | 'matchNumber' | 'clubId'> | null
): {
  lineupIds: [string, string, string];
  controlledCharacterId: string;
  teamName: string;
} {
  return {
    lineupIds: [...STORY_SCRIPTED_LINEUP_IDS] as [string, string, string],
    controlledCharacterId: STORY_SCRIPTED_CONTROLLED_ID,
    teamName: 'CLB Hinatazaka',
  };
}

/**
 * Builds the left-side roster for a scripted Story match:
 * - When `useFreeLineup` is TRUE: deploys the player's current custom lineup (`save.lineupIds`).
 * - When `useFreeLineup` is FALSE (default): deploys the scripted story trio; any unowned
 *   story character is temporarily lent for the match WITHOUT unlocking them in `save.unlockedCharacterIds`.
 */
export function buildStoryMatchRoster(
  save: SaveData,
  match?: Pick<StoryMatchDef, 'id' | 'chapterId' | 'matchNumber' | 'clubId'> | null,
  useFreeLineup: boolean = Boolean(save.storyUseFreeLineup)
): {
  leftTeam: CharacterData[];
  controlledCharacterId: string;
  leftTeamName: string;
  isScripted: boolean;
  borrowedIds: string[];
} {
  if (useFreeLineup) {
    return {
      leftTeam: buildPlayerTeamRoster(save),
      controlledCharacterId: save.controlledCharacterId,
      leftTeamName: 'CLB Skyline',
      isScripted: false,
      borrowedIds: [],
    };
  }

  const scripted = getStoryScriptedLineup(match);
  const ownedSet = new Set(save.unlockedCharacterIds);
  const borrowedIds: string[] = [];
  const rolesOrder: Array<'WS' | 'S' | 'MB'> = ['WS', 'S', 'MB'];

  const rawRoster = scripted.lineupIds.map((id, idx) => {
    const base = getCharacterById(id);
    const isOwned = ownedSet.has(id);
    if (!isOwned) borrowedIds.push(id);
    const resolved = isOwned ? applyUpgradesToCharacter(base, save) : base;
    return {
      ...resolved,
      team: 'left' as const,
      role:
        scripted.lineupIds.filter((x) => getCharacterById(x).role === resolved.role).length > 1
          ? rolesOrder[idx]
          : resolved.role,
      isHuman: resolved.id === scripted.controlledCharacterId,
    };
  });

  const synergyEval = evaluateTeamSynergies(scripted.lineupIds, save.relationships);
  return {
    leftTeam: applyTeamSynergiesToRoster(rawRoster, synergyEval),
    controlledCharacterId: scripted.controlledCharacterId,
    leftTeamName: scripted.teamName,
    isScripted: true,
    borrowedIds,
  };
}

export function selectTeamPresetInSave(save: SaveData, presetId: string): SaveData {
  const preset = save.teamPresets.find((p) => p.id === presetId);
  if (!preset) return save;
  const unlockedSet = new Set(save.unlockedCharacterIds);
  const validLineup = preset.lineupIds.every((id) => unlockedSet.has(id))
    ? preset.lineupIds
    : save.lineupIds;
  const validCtrl = validLineup.includes(preset.controlledCharacterId)
    ? preset.controlledCharacterId
    : validLineup[0];
  return {
    ...save,
    activePresetId: preset.id,
    lineupIds: [...validLineup] as [string, string, string],
    controlledCharacterId: validCtrl,
  };
}

export function updateActiveLineupAndPresetInSave(
  save: SaveData,
  nextLineup: [string, string, string],
  nextControlledId: string
): SaveData {
  const safeCtrl = nextLineup.includes(nextControlledId) ? nextControlledId : nextLineup[0];
  const nextPresets = save.teamPresets.map((p) =>
    p.id === save.activePresetId
      ? {
          ...p,
          lineupIds: [...nextLineup] as [string, string, string],
          controlledCharacterId: safeCtrl,
        }
      : p
  );
  return {
    ...save,
    lineupIds: [...nextLineup] as [string, string, string],
    controlledCharacterId: safeCtrl,
    teamPresets: nextPresets,
  };
}

export function renameTeamPresetInSave(
  save: SaveData,
  presetId: string,
  newName: string
): SaveData {
  const trimmed = newName.trim().slice(0, 28);
  if (!trimmed) return save;
  return {
    ...save,
    teamPresets: save.teamPresets.map((p) => (p.id === presetId ? { ...p, name: trimmed } : p)),
  };
}

export function grantMatchRelationshipExp(
  save: SaveData,
  lineupIds: readonly string[],
  playerWon: boolean
): { save: SaveData; levelUps: BondLevelUpNotice[] } {
  if (lineupIds.length < 2) return { save, levelUps: [] };
  const expGain = playerWon ? 15 : 8;
  const nextRel: Record<string, RelationshipProgress> = { ...save.relationships };
  const levelUps: BondLevelUpNotice[] = [];

  for (let i = 0; i < lineupIds.length; i++) {
    for (let j = i + 1; j < lineupIds.length; j++) {
      const a = lineupIds[i];
      const b = lineupIds[j];
      if (!a || !b || a === b) continue;
      const cur = getRelationshipProgress(nextRel, a, b);
      const nextExp = cur.exp + expGain;
      const nextLevel = computeRelationshipLevel(nextExp);
      nextRel[cur.pairKey] = {
        pairKey: cur.pairKey,
        exp: nextExp,
        level: nextLevel,
        matchesTogether: cur.matchesTogether + 1,
      };
      if (nextLevel > cur.level) {
        const nameA = getCharacterById(a).name;
        const nameB = getCharacterById(b).name;
        levelUps.push({
          pairKey: cur.pairKey,
          pairLabel: `${nameA} × ${nameB}`,
          newLevel: nextLevel,
        });
      }
    }
  }

  return {
    save: {
      ...save,
      relationships: nextRel,
    },
    levelUps,
  };
}

export function trainPairBondInSave(
  save: SaveData,
  idA: string,
  idB: string
): { save: SaveData; trained: boolean; leveledUp: boolean; newLevel: number; reason?: string } {
  if (idA === idB) {
    return { save, trained: false, leveledUp: false, newLevel: 1, reason: 'Cặp cầu thủ không hợp lệ' };
  }
  if (!save.unlockedCharacterIds.includes(idA) || !save.unlockedCharacterIds.includes(idB)) {
    return { save, trained: false, leveledUp: false, newLevel: 1, reason: 'Cần mở khóa cả hai cầu thủ' };
  }
  const cur = getRelationshipProgress(save.relationships, idA, idB);
  if (cur.level >= MAX_RELATIONSHIP_LEVEL) {
    return {
      save,
      trained: false,
      leveledUp: false,
      newLevel: cur.level,
      reason: `Đã đạt ăn ý tối đa (Lv.${MAX_RELATIONSHIP_LEVEL})`,
    };
  }
  if (save.coins < BOND_TRAINING_COST_COINS) {
    return {
      save,
      trained: false,
      leveledUp: false,
      newLevel: cur.level,
      reason: `Cần ${BOND_TRAINING_COST_COINS} Xu`,
    };
  }

  const nextExp = cur.exp + BOND_TRAINING_EXP_GAIN;
  const nextLevel = computeRelationshipLevel(nextExp);
  const nextRel: Record<string, RelationshipProgress> = {
    ...save.relationships,
    [cur.pairKey]: {
      pairKey: cur.pairKey,
      exp: nextExp,
      level: nextLevel,
      matchesTogether: cur.matchesTogether,
    },
  };

  return {
    save: {
      ...save,
      coins: save.coins - BOND_TRAINING_COST_COINS,
      relationships: nextRel,
    },
    trained: true,
    leveledUp: nextLevel > cur.level,
    newLevel: nextLevel,
  };
}

/**
 * Direct character purchases with Gold/Coins are disabled:
 * Characters can only be obtained via Gacha recruitment (except the 3 free C-tier starters).
 */
export function unlockCharacterInSave(save: SaveData, charId: string): {
  save: SaveData;
  unlocked: boolean;
  reason?: string;
} {
  if (!ALL_PLAYABLE_CHARACTERS.some((c) => c.id === charId)) {
    return { save, unlocked: false, reason: 'Nhân vật không hợp lệ' };
  }
  if (save.unlockedCharacterIds.includes(charId)) {
    return { save, unlocked: false, reason: 'Nhân vật đã mở khóa' };
  }
  return {
    save,
    unlocked: false,
    reason: 'Nhân vật chỉ nhận qua Chiêu mộ (Gacha), không thể mua bằng Vàng',
  };
}

export function upgradeCharacterStatInSave(
  save: SaveData,
  charId: string,
  statKey: keyof CharacterAttributes
): { save: SaveData; upgraded: boolean; reason?: string } {
  if (!save.unlockedCharacterIds.includes(charId)) {
    return { save, upgraded: false, reason: 'Chưa mở khóa nhân vật' };
  }
  const baseChar = getCharacterById(charId);
  const existing = save.statUpgrades[charId] ?? {};
  const curLvl = existing[statKey] ?? 0;

  if (curLvl >= MAX_UPGRADE_PER_STAT) {
    return { save, upgraded: false, reason: 'Đã tối đa (+5)' };
  }
  const baseMax =
    baseChar.rarity === 'SS'
      ? CONFIG.characterBalance.ssBaseMaxStat
      : CONFIG.characterBalance.baseMaxStat;
  const baseStatVal = baseChar.attributes[statKey] ?? baseChar.attributes.technique;
  if (baseStatVal + curLvl >= baseMax) {
    return { save, upgraded: false, reason: `Đã đạt trần nâng xu (${baseMax})` };
  }
  if (getTotalUpgradesForChar(save, charId) >= MAX_TOTAL_UPGRADES_PER_CHAR) {
    return { save, upgraded: false, reason: `Tối đa ${MAX_TOTAL_UPGRADES_PER_CHAR} điểm nâng cấp/nhân vật` };
  }

  const cost = getStatUpgradeCost(curLvl);
  if (save.coins < cost) {
    return { save, upgraded: false, reason: `Cần ${cost} xu` };
  }

  const next: SaveData = {
    ...save,
    coins: save.coins - cost,
    statUpgrades: {
      ...save.statUpgrades,
      [charId]: {
        ...existing,
        [statKey]: curLvl + 1,
      },
    },
  };
  return { save: next, upgraded: true };
}

export function grantExpAndCoins(
  save: SaveData,
  expGained: number,
  coinsGained: number,
  gemsGained: number = 0,
  ticketsGained: number = 0
): { save: SaveData; reward: MatchRewardSummary } {
  const prevLevel = save.level;
  let level = save.level;
  let exp = save.exp + Math.max(0, Math.round(expGained));

  while (exp >= expRequiredForLevel(level)) {
    exp -= expRequiredForLevel(level);
    level += 1;
  }

  const cleanCoins = Math.max(0, Math.round(coinsGained));
  const cleanGems = Math.max(0, Math.round(gemsGained));
  const cleanTickets = Math.max(0, Math.round(ticketsGained));

  // Level-up bonus: +80 Starlight Gems per club level gained
  const levelUpGems = Math.max(0, level - prevLevel) * 80;
  const totalGems = cleanGems + levelUpGems;

  const next: SaveData = {
    ...save,
    exp,
    level,
    coins: save.coins + cleanCoins,
    gems: save.gems + totalGems,
    recruitTickets: save.recruitTickets + cleanTickets,
  };

  return {
    save: next,
    reward: {
      expGained: Math.max(0, Math.round(expGained)),
      coinsGained: cleanCoins,
      gemsGained: totalGems,
      ticketsGained: cleanTickets,
      prevLevel,
      newLevel: level,
      leveledUp: level > prevLevel,
    },
  };
}

export function calculateMatchRewards(
  mode: GameMode,
  playerWon: boolean,
  difficulty: Difficulty,
  stats: MatchStats,
  bonusExp: number = 0,
  bonusCoins: number = 0,
  bonusGems: number = 0,
  bonusTickets: number = 0
): { expGained: number; coinsGained: number; gemsGained: number; ticketsGained: number } {
  const diffMult = difficulty === 'hard' ? 1.45 : difficulty === 'normal' ? 1.15 : 0.9;
  const baseExp = playerWon ? 65 : 28;
  const baseCoins = playerWon ? 75 : 30;
  const perfBonus =
    stats.perfectHits * 5 +
    stats.spikesLanded * 4 +
    stats.blocksMade * 6 +
    stats.aces * 8 +
    stats.receivesSucceeded * 2;

  const modeBonus =
    mode === 'tournament'
      ? 1.25
      : mode === 'online'
        ? 1.2
        : mode === 'story'
          ? 1.15
          : 1.0;

  const baseGems = playerWon
    ? mode === 'tournament'
      ? 90
      : mode === 'story'
        ? 75
        : mode === 'online'
          ? 65
          : 45
    : 15;
  const perfGems = Math.min(35, stats.perfectHits * 2 + stats.aces * 5 + stats.blocksMade * 3);

  return {
    expGained: Math.round((baseExp + perfBonus) * diffMult * modeBonus + bonusExp),
    coinsGained: Math.round((baseCoins + perfBonus * 0.9) * diffMult * modeBonus + bonusCoins),
    gemsGained: Math.round((baseGems + perfGems) * (difficulty === 'hard' ? 1.25 : 1) + bonusGems),
    ticketsGained: Math.max(0, Math.round(bonusTickets)),
  };
}

/**
 * Records a Visual Novel dialogue choice into SaveData.
 * Awards Bond EXP (into save.relationships) and optional Coins/EXP only on the first time
 * this choice node is answered so replaying scenes cannot farm infinite rewards while still
 * allowing players to explore alternate dialogue branches freely.
 */
export function recordStoryChoiceInSave(
  save: SaveData,
  choiceKey: string,
  choice: DialogueChoice
): {
  save: SaveData;
  firstTimeReward: boolean;
  bondLeveledUp: BondLevelUpNotice | null;
} {
  const alreadyAnswered = Boolean(save.storyChoices[choiceKey]);
  const existingFlags = Array.isArray(save.storyFlags) ? save.storyFlags : [];
  const nextFlag = choice.setsFlag ?? choice.effect.setsFlag;
  const nextStoryFlags =
    nextFlag && !existingFlags.includes(nextFlag)
      ? [...existingFlags, nextFlag]
      : existingFlags;

  let working: SaveData = {
    ...save,
    storyChoices: {
      ...save.storyChoices,
      [choiceKey]: choice.id,
    },
    storyFlags: nextStoryFlags,
  };

  if (alreadyAnswered) {
    return { save: working, firstTimeReward: false, bondLeveledUp: null };
  }

  let bondLeveledUp: BondLevelUpNotice | null = null;
  if (choice.effect.bondPair && (choice.effect.bondExp ?? 0) > 0) {
    const [idA, idB] = choice.effect.bondPair;
    if (idA !== idB) {
      const pairKey = getRelationshipPairKey(idA, idB);
      const cur = getRelationshipProgress(working.relationships, idA, idB);
      const nextExp = cur.exp + Math.round(choice.effect.bondExp ?? 0);
      const nextLevel = computeRelationshipLevel(nextExp);
      working = {
        ...working,
        relationships: {
          ...working.relationships,
          [pairKey]: {
            pairKey,
            exp: nextExp,
            level: nextLevel,
            matchesTogether: cur.matchesTogether,
          },
        },
      };
      if (nextLevel > cur.level) {
        const nameA = getCharacterById(idA).name;
        const nameB = getCharacterById(idB).name;
        bondLeveledUp = {
          pairKey,
          pairLabel: `${nameA} × ${nameB}`,
          newLevel: nextLevel,
        };
      }
    }
  }

  if (
    (choice.effect.bonusExp ?? 0) > 0 ||
    (choice.effect.bonusCoins ?? 0) > 0 ||
    (choice.effect.bonusGems ?? 0) > 0
  ) {
    const granted = grantExpAndCoins(
      working,
      choice.effect.bonusExp ?? 0,
      choice.effect.bonusCoins ?? 0,
      choice.effect.bonusGems ?? 0,
      0
    );
    working = granted.save;
  }

  return { save: working, firstTimeReward: true, bondLeveledUp };
}

/**
 * Completes a Character Side Story episode, awarding first-clear Bond EXP into save.relationships
 * plus Starlight Gems and Coins. Replayable anytime without duplicating rewards.
 */
export function completeSideStoryInSave(
  save: SaveData,
  sideStory: CharacterSideStoryDef
): {
  save: SaveData;
  firstClear: boolean;
  bondLeveledUp: BondLevelUpNotice | null;
} {
  const firstClear = !save.storyCompletedSideStoryIds.includes(sideStory.id);
  if (!firstClear) {
    return { save, firstClear: false, bondLeveledUp: null };
  }

  let working: SaveData = {
    ...save,
    storyCompletedSideStoryIds: [...save.storyCompletedSideStoryIds, sideStory.id],
  };

  let bondLeveledUp: BondLevelUpNotice | null = null;
  const [bondA, bondB] = sideStory.bondPair ?? [sideStory.characterId, sideStory.partnerId];
  if (bondA !== bondB && sideStory.rewardBondExp > 0) {
    const pairKey = getRelationshipPairKey(bondA, bondB);
    const cur = getRelationshipProgress(working.relationships, bondA, bondB);
    const nextExp = cur.exp + sideStory.rewardBondExp;
    const nextLevel = computeRelationshipLevel(nextExp);
    working = {
      ...working,
      relationships: {
        ...working.relationships,
        [pairKey]: {
          pairKey,
          exp: nextExp,
          level: nextLevel,
          matchesTogether: cur.matchesTogether,
        },
      },
    };
    if (nextLevel > cur.level) {
      bondLeveledUp = {
        pairKey,
        pairLabel: `${getCharacterById(bondA).name} × ${getCharacterById(bondB).name}`,
        newLevel: nextLevel,
      };
    }
  }

  const granted = grantExpAndCoins(
    working,
    30,
    sideStory.rewardCoins,
    sideStory.rewardGems,
    0
  );
  return { save: granted.save, firstClear: true, bondLeveledUp };
}

/**
 * Updates lifetime Career Stats (win/loss, streak, cumulative combat metrics, character usage)
 * and prepends a capped Match History entry after a completed match.
 */
export function recordMatchCareerInSave(
  save: SaveData,
  entry: Omit<MatchHistoryEntry, 'id' | 'dateIso'> & { id?: string; dateIso?: string },
  matchStats: MatchStats
): SaveData {
  const prev = save.careerStats;
  const nextStreak = entry.playerWon ? prev.currentWinStreak + 1 : 0;
  const nextCharCounts: Record<string, number> = {
    ...prev.characterMatchCounts,
    [entry.characterId]: (prev.characterMatchCounts[entry.characterId] ?? 0) + 1,
  };

  const nextCareer: CareerStats = {
    matchesPlayed: prev.matchesPlayed + 1,
    matchesWon: prev.matchesWon + (entry.playerWon ? 1 : 0),
    currentWinStreak: nextStreak,
    bestWinStreak: Math.max(prev.bestWinStreak, nextStreak),
    totalAces: prev.totalAces + Math.max(0, Math.floor(matchStats.aces)),
    totalPerfectHits: prev.totalPerfectHits + Math.max(0, Math.floor(matchStats.perfectHits)),
    totalSpikesLanded: prev.totalSpikesLanded + Math.max(0, Math.floor(matchStats.spikesLanded)),
    totalBlocksMade: prev.totalBlocksMade + Math.max(0, Math.floor(matchStats.blocksMade)),
    totalReceivesSucceeded:
      prev.totalReceivesSucceeded + Math.max(0, Math.floor(matchStats.receivesSucceeded)),
    characterMatchCounts: nextCharCounts,
  };

  const fullEntry: MatchHistoryEntry = {
    id: entry.id ?? `mh_${Date.now()}_${nextCareer.matchesPlayed}`,
    dateIso: entry.dateIso ?? new Date().toISOString(),
    mode: entry.mode,
    opponentName: entry.opponentName,
    leftScore: Math.max(0, Math.floor(entry.leftScore)),
    rightScore: Math.max(0, Math.floor(entry.rightScore)),
    playerWon: entry.playerWon,
    characterId: entry.characterId,
    difficulty: entry.difficulty,
    eventTitle: entry.eventTitle,
  };

  return {
    ...save,
    careerStats: nextCareer,
    matchHistory: [fullEntry, ...save.matchHistory].slice(0, MAX_MATCH_HISTORY),
  };
}

export function claimAchievementInSave(
  save: SaveData,
  achievementId: string
): { save: SaveData; claimed: boolean; unlockedTitleLabel?: string; reason?: string } {
  const evalItem = evaluateAchievements(save).find((a) => a.def.id === achievementId);
  if (!evalItem) {
    return { save, claimed: false, reason: 'Thành tựu không tồn tại' };
  }
  if (evalItem.claimed) {
    return { save, claimed: false, reason: 'Thành tựu này đã được nhận thưởng' };
  }
  if (!evalItem.completed) {
    return { save, claimed: false, reason: 'Chưa hoàn thành điều kiện thành tựu' };
  }

  const nextSave: SaveData = {
    ...save,
    coins: save.coins + evalItem.def.rewardCoins,
    gems: save.gems + evalItem.def.rewardGems,
    recruitTickets: save.recruitTickets + evalItem.def.rewardTickets,
    claimedAchievementIds: [...save.claimedAchievementIds, evalItem.def.id],
    // Auto-equip the player's very first earned title if none is equipped yet
    equippedTitleId: save.equippedTitleId ?? evalItem.def.rewardTitleId,
  };
  return {
    save: nextSave,
    claimed: true,
    unlockedTitleLabel: evalItem.def.rewardTitleLabel,
  };
}

export function equipTitleInSave(
  save: SaveData,
  titleId: string | null
): { save: SaveData; equipped: boolean; reason?: string } {
  if (titleId === null) {
    return { save: { ...save, equippedTitleId: null }, equipped: true };
  }
  const titleInfo = getUnlockedTitles(save).find((t) => t.id === titleId);
  if (!titleInfo || !titleInfo.unlocked) {
    return { save, equipped: false, reason: 'Danh hiệu chưa mở khóa' };
  }
  return {
    save: {
      ...save,
      equippedTitleId: titleId,
    },
    equipped: true,
  };
}

export function recordEventMatchWinInSave(save: SaveData, eventId: GameEventId): SaveData {
  return {
    ...save,
    eventMatchWins: {
      ...save.eventMatchWins,
      [eventId]: (save.eventMatchWins[eventId] ?? 0) + 1,
    },
  };
}

export function claimEventRewardInSave(
  save: SaveData,
  eventId: GameEventId | string
): { save: SaveData; claimed: boolean; reason?: string } {
  const evalItem = evaluateGameEvents(save).find((e) => e.def.id === eventId);
  if (!evalItem) {
    return { save, claimed: false, reason: 'Sự kiện không tồn tại' };
  }
  if (evalItem.claimed) {
    return { save, claimed: false, reason: 'Đã nhận thưởng sự kiện này' };
  }
  if (!evalItem.completed) {
    return { save, claimed: false, reason: 'Chưa đạt mục tiêu sự kiện' };
  }
  return {
    save: {
      ...save,
      coins: save.coins + evalItem.def.rewardCoins,
      gems: save.gems + evalItem.def.rewardGems,
      recruitTickets: save.recruitTickets + evalItem.def.rewardTickets,
      claimedEventIds: [...save.claimedEventIds, evalItem.def.id],
    },
    claimed: true,
  };
}

export function recordOnlineRankedMatchInSave(
  save: SaveData,
  params: {
    won: boolean;
    opponentMmr?: number;
    scoreMargin?: number;
    isPvpHumanMatch?: boolean;
  }
): { save: SaveData; delta: RankedMatchDelta } {
  const { next, result } = applyOnlineMatchToRankProgress(save.onlineRank, params);
  return {
    save: {
      ...save,
      onlineRank: next,
    },
    delta: result,
  };
}

export function claimOnlineRankMilestoneInSave(
  save: SaveData,
  tierId: RankTierId
): { save: SaveData; claimed: boolean; reason?: string } {
  const tier = RANK_TIERS.find((t) => t.id === tierId);
  if (!tier) {
    return { save, claimed: false, reason: 'Mốc hạng không tồn tại' };
  }
  if (tier.rewardCoins <= 0 && tier.rewardGems <= 0 && tier.rewardTickets <= 0) {
    return { save, claimed: false, reason: 'Mốc khởi đầu không có phần thưởng riêng' };
  }
  if (save.onlineRank.peakMmr < tier.minMmr) {
    return { save, claimed: false, reason: `Cần đạt ${tier.minMmr} RP để nhận` };
  }
  if (save.onlineRank.claimedTierIds.includes(tier.id)) {
    return { save, claimed: false, reason: 'Đã nhận thưởng mốc hạng này' };
  }

  return {
    save: {
      ...save,
      coins: save.coins + tier.rewardCoins,
      gems: save.gems + tier.rewardGems,
      recruitTickets: save.recruitTickets + tier.rewardTickets,
      onlineRank: {
        ...save.onlineRank,
        claimedTierIds: [...save.onlineRank.claimedTierIds, tier.id],
      },
    },
    claimed: true,
  };
}

// ============================================================================
// Phase 4: Save-Level Specialization & Character Spec Preset Helpers
// ============================================================================

export function getCharacterSpecializationInSave(
  save: SaveData,
  charId: string
): CharacterSpecializationState {
  return (
    save.characterSpecialization?.[charId] ?? createDefaultCharacterSpecializationState()
  );
}

export const getCharacterSpecializationState = getCharacterSpecializationInSave;

export function getCharacterSpecAPBreakdown(
  save: SaveData,
  charId: string,
  presetIndexOverride?: 0 | 1 | 2
): {
  baseAP: number;
  statTierBonusAP: number;
  breakthroughBonusAP: number;
  weaknessBonusAP: number;
  totalBudgetAP: number;
  spentAP: number;
  availableAP: number;
} {
  const base = getCharacterById(charId);
  const specState = getCharacterSpecializationInSave(save, charId);
  const preSpecTotal = computeCharacterPreSpecTotalStats(save, charId);
  const btLevel = getAwakeningLevel(save, charId);
  const resolved = resolveSpecializationModifiers(
    base.role,
    charId,
    specState,
    preSpecTotal,
    btLevel,
    presetIndexOverride
  );
  const breakdown = calculateCharacterAPBreakdown(
    preSpecTotal,
    btLevel,
    resolved.bonusApFromWeakness
  );
  return {
    baseAP: breakdown.baseAp,
    statTierBonusAP: breakdown.statScalingAp,
    breakthroughBonusAP: breakdown.breakthroughAp,
    weaknessBonusAP: breakdown.weaknessBonusAp,
    totalBudgetAP: breakdown.totalAp,
    spentAP: resolved.spentAp,
    availableAP: resolved.availableAp,
  };
}

export function computeCharacterPreSpecTotalStats(save: SaveData, charId: string): number {
  const base = getCharacterById(charId);
  const upg = save.statUpgrades?.[charId];
  const trainLvl = getCharacterTrainingLevel(save, charId);
  const trainSteps = Math.max(0, trainLvl - 1);
  const trainAllBonus = Math.floor(trainSteps / 2);
  const trainFocusBonus = Math.ceil(trainSteps / 2);

  return (
    base.attributes.attack +
    (upg?.attack ?? 0) +
    trainAllBonus +
    (base.role === 'WS' ? trainFocusBonus : 0) +
    base.attributes.defense +
    (upg?.defense ?? 0) +
    trainAllBonus +
    (base.role === 'MB' ? trainFocusBonus : 0) +
    base.attributes.jump +
    (upg?.jump ?? 0) +
    trainAllBonus +
    (base.role === 'WS' ? trainFocusBonus : 0) +
    base.attributes.speed +
    (upg?.speed ?? 0) +
    trainAllBonus +
    base.attributes.technique +
    (upg?.technique ?? 0) +
    trainAllBonus +
    (base.role === 'S' ? trainFocusBonus : 0) +
    base.attributes.serve +
    (upg?.serve ?? 0) +
    trainAllBonus +
    base.attributes.block +
    (upg?.block ?? 0) +
    trainAllBonus +
    (base.role === 'MB' ? trainFocusBonus : 0) +
    base.attributes.stamina +
    (upg?.stamina ?? 0) +
    trainAllBonus
  );
}

export function unlockSpecializationNodeInSave(
  save: SaveData,
  charId: string,
  nodeId: string
): { save: SaveData; ok: boolean; reason?: string } {
  if (!save.unlockedCharacterIds.includes(charId)) {
    return { save, ok: false, reason: 'Chưa sở hữu nhân vật này.' };
  }
  const base = getCharacterById(charId);
  const curState = getCharacterSpecializationInSave(save, charId);
  const pool = save.specializationUnlockPoints ?? createDefaultUnlockPointPool(4);
  const res = unlockSpecializationNode(curState, pool, base.role, nodeId, charId);
  if (!res.ok) {
    return { save, ok: false, reason: res.reason };
  }
  return {
    ok: true,
    save: {
      ...save,
      specializationUnlockPoints: res.unlockPool,
      characterSpecialization: {
        ...(save.characterSpecialization ?? {}),
        [charId]: res.state,
      },
    },
  };
}

export function allocateSpecializationNodeAPInSave(
  save: SaveData,
  charId: string,
  nodeId: string
): { save: SaveData; ok: boolean; reason?: string } {
  if (!save.unlockedCharacterIds.includes(charId)) {
    return { save, ok: false, reason: 'Chưa sở hữu nhân vật này.' };
  }
  const base = getCharacterById(charId);
  const curState = getCharacterSpecializationInSave(save, charId);
  const preSpecTotal = computeCharacterPreSpecTotalStats(save, charId);
  const btLevel = getAwakeningLevel(save, charId);
  const res = allocateNodeAP(curState, base.role, charId, nodeId, preSpecTotal, btLevel);
  if (!res.ok) {
    return { save, ok: false, reason: res.reason };
  }
  return {
    ok: true,
    save: {
      ...save,
      characterSpecialization: {
        ...(save.characterSpecialization ?? {}),
        [charId]: res.state,
      },
    },
  };
}

export function deallocateSpecializationNodeAPInSave(
  save: SaveData,
  charId: string,
  nodeId: string
): { save: SaveData; ok: boolean; reason?: string } {
  if (!save.unlockedCharacterIds.includes(charId)) {
    return { save, ok: false, reason: 'Chưa sở hữu nhân vật này.' };
  }
  const base = getCharacterById(charId);
  const curState = getCharacterSpecializationInSave(save, charId);
  const preSpecTotal = computeCharacterPreSpecTotalStats(save, charId);
  const btLevel = getAwakeningLevel(save, charId);
  const res = deallocateNodeAP(curState, base.role, charId, nodeId, preSpecTotal, btLevel);
  if (!res.ok) {
    return { save, ok: false, reason: res.reason };
  }
  return {
    ok: true,
    save: {
      ...save,
      characterSpecialization: {
        ...(save.characterSpecialization ?? {}),
        [charId]: res.state,
      },
    },
  };
}

export function resetCharacterSpecPresetAPInSave(
  save: SaveData,
  charId: string,
  presetIndexOverride?: 0 | 1 | 2
): SaveData {
  const curState = getCharacterSpecializationInSave(save, charId);
  const nextState = resetPresetAP(curState, presetIndexOverride);
  return {
    ...save,
    characterSpecialization: {
      ...(save.characterSpecialization ?? {}),
      [charId]: nextState,
    },
  };
}

export function switchCharacterSpecPresetInSave(
  save: SaveData,
  charId: string,
  presetIndex: 0 | 1 | 2
): SaveData {
  const curState = getCharacterSpecializationInSave(save, charId);
  const nextState = switchCharacterSpecPreset(curState, presetIndex);
  return {
    ...save,
    characterSpecialization: {
      ...(save.characterSpecialization ?? {}),
      [charId]: nextState,
    },
  };
}

/**
 * Grants Specialization Unlock Points after winning a match or tournament round,
 * targeting the roles present in the player's active lineup.
 */
export function grantMatchSpecializationPointsInSave(
  save: SaveData,
  mode: GameMode,
  playerWon: boolean
): {
  save: SaveData;
  earned: Partial<SpecializationUnlockPointPool>;
} {
  if (!playerWon) {
    return { save, earned: {} };
  }
  const nextPool: SpecializationUnlockPointPool = {
    ...(save.specializationUnlockPoints ?? createDefaultUnlockPointPool(4)),
  };
  const earned: Partial<SpecializationUnlockPointPool> = {};

  const ctrlRole = getCharacterById(save.controlledCharacterId).role;
  const [offPt, defPt, idPt] = getRoleUnlockPointTypes(ctrlRole);
  const matchCount = (save.careerStats?.matchesWon ?? 0) + 1;
  const primaryPt =
    matchCount % 3 === 1 ? offPt : matchCount % 3 === 2 ? idPt : defPt;

  const bonusAmount = mode === 'tournament' || mode === 'story' ? 2 : 1;
  nextPool[primaryPt] = (nextPool[primaryPt] ?? 0) + bonusAmount;
  earned[primaryPt] = bonusAmount;

  return {
    save: {
      ...save,
      specializationUnlockPoints: nextPool,
    },
    earned,
  };
}





