import { getCharacterById } from '../game/characters';
import { getCourtThemeDef, isCourtSkinId } from '../game/courtThemes';
import {
  createDefaultSaveData,
  parseAndMigrateSave,
  type SaveData,
} from '../game/progression';

// 1:1 adapter between existing SaveData (localStorage cache) and Firestore players/{uid}.
// Preserves the exact game economy (gems <-> diamonds, coins <-> gold, recruitTickets <-> recruitTickets)
// with zero secondary currency or inventory systems.

export type CloudRewardItem =
  | { type: 'diamonds'; amount: number }
  | { type: 'gold'; amount: number }
  | { type: 'recruitTickets'; amount: number }
  | { type: 'specialTickets'; amount: number }
  | { type: 'character'; characterId: string }
  | { type: 'tieredFragments'; fragments: Partial<Record<'C' | 'B' | 'A' | 'S' | 'S+' | 'SS', number>> }
  | { type: 'courtSkin'; skinId: string }
  | { type: 'feature'; feature: string };

export interface CloudPlayerProfile {
  uid: string;
  username: string;
  level: number;
  exp: number;
  diamonds: number;
  gold: number;
  recruitTickets: number;
  specialTickets?: number;
  roster: {
    unlockedCharacterIds: string[];
    characterFragments: Record<string, number>;
    tieredFragments?: Record<string, number>;
    characterTraining?: Record<string, { level: number; exp: number }>;
    characterAwakening: Record<string, number>;
    statUpgrades: Record<string, Record<string, number>>;
    skillUpgrades: Record<string, number>;
    relationships: Record<string, unknown>;
    gachaPity: Record<string, unknown>;
    gachaWeekly?: Record<string, unknown>;
  };
  inventory: {
    equippedTitleId: string | null;
    shopCounters?: Record<string, unknown>;
    energyDrinkCount?: number;
    unlockedBallSkins?: string[];
    equippedBallSkinId?: string;
    unlockedShoes?: string[];
    equippedShoeId?: string;
    ownedCourtSkins?: string[];
    equippedCourtSkin?: string | null;
    overrideStoryCourtWithSkin?: boolean;
  };
  formation: {
    lineupIds: [string, string, string];
    controlledCharacterId: string;
    teamPresets: unknown[];
    activePresetId: string;
  };
  progress: {
    version: number;
    claimedMissionIds: string[];
    claimedAchievementIds: string[];
    claimedEventIds: string[];
    eventMatchWins: Record<string, number>;
    careerStats: Record<string, unknown>;
    matchHistory: unknown[];
    storyCompletedMatchIds: string[];
    storyCompletedSideStoryIds: string[];
    storyChoices: Record<string, string>;
    storyFlags?: string[];
    storyUseFreeLineup?: boolean;
    localMails?: unknown[];
    activeTournament: unknown;
    tournamentHistory: unknown[];
    trainingBests: Record<string, unknown>;
    onlineRank: Record<string, unknown>;
    settings: Record<string, unknown>;
  };
  unlockedFeatures: string[];
  hasCloudProgress: boolean;
  lastMailClaimId?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CloudMailItem {
  id: string;
  uid: string;
  title: string;
  source?: string;
  sourceCode?: string | null;
  rewards: CloudRewardItem[];
  createdAt: string;
  read: boolean;
  claimed: boolean;
  claimedAt?: string | null;
}

export interface CloudGrantedSummary {
  diamondsAdded: number;
  goldAdded: number;
  recruitTicketsAdded: number;
  unlockedCharacters: string[];
  convertedFragments: Record<string, number>;
  unlockedFeatures: string[];
  unlockedCourtSkins?: string[];
}

export function cloudProfileToSaveData(
  profile: CloudPlayerProfile,
  localFallbackSettings?: SaveData['settings']
): SaveData {
  const flatCandidate = {
    version: profile.progress?.version ?? 4,
    level: profile.level,
    exp: profile.exp,
    coins: profile.gold,
    gems: profile.diamonds,
    recruitTickets: profile.recruitTickets,
    specialTickets: profile.specialTickets ?? 0,
    unlockedCharacterIds: profile.roster?.unlockedCharacterIds,
    lineupIds: profile.formation?.lineupIds,
    controlledCharacterId: profile.formation?.controlledCharacterId,
    teamPresets: profile.formation?.teamPresets,
    activePresetId: profile.formation?.activePresetId,
    relationships: profile.roster?.relationships,
    statUpgrades: profile.roster?.statUpgrades,
    skillUpgrades: profile.roster?.skillUpgrades,
    characterFragments: profile.roster?.characterFragments,
    tieredFragments: profile.roster?.tieredFragments,
    characterTraining: profile.roster?.characterTraining,
    characterAwakening: profile.roster?.characterAwakening,
    gachaPity: profile.roster?.gachaPity,
    gachaWeekly: profile.roster?.gachaWeekly,
    shopCounters: profile.inventory?.shopCounters,
    energyDrinkCount: profile.inventory?.energyDrinkCount,
    unlockedBallSkins: profile.inventory?.unlockedBallSkins,
    equippedBallSkinId: profile.inventory?.equippedBallSkinId,
    unlockedShoes: profile.inventory?.unlockedShoes,
    equippedShoeId: profile.inventory?.equippedShoeId,
    ownedCourtSkins: profile.inventory?.ownedCourtSkins,
    equippedCourtSkin: profile.inventory?.equippedCourtSkin,
    overrideStoryCourtWithSkin: profile.inventory?.overrideStoryCourtWithSkin,
    claimedMissionIds: profile.progress?.claimedMissionIds,
    claimedAchievementIds: profile.progress?.claimedAchievementIds,
    equippedTitleId: profile.inventory?.equippedTitleId ?? null,
    claimedEventIds: profile.progress?.claimedEventIds,
    eventMatchWins: profile.progress?.eventMatchWins,
    careerStats: profile.progress?.careerStats,
    matchHistory: profile.progress?.matchHistory,
    storyCompletedMatchIds: profile.progress?.storyCompletedMatchIds,
    storyCompletedSideStoryIds: profile.progress?.storyCompletedSideStoryIds,
    storyChoices: profile.progress?.storyChoices,
    storyFlags: profile.progress?.storyFlags,
    storyUseFreeLineup: profile.progress?.storyUseFreeLineup,
    localMails: profile.progress?.localMails,
    activeTournament: profile.progress?.activeTournament,
    tournamentHistory: profile.progress?.tournamentHistory,
    trainingBests: profile.progress?.trainingBests,
    onlineRank: profile.progress?.onlineRank,
    settings:
      profile.progress?.settings && Object.keys(profile.progress.settings).length > 0
        ? profile.progress.settings
        : localFallbackSettings,
  };

  // Run through the existing SaveData parser so every nested structure matches runtime invariants
  return parseAndMigrateSave(JSON.stringify(flatCandidate)).data;
}

export function hasMeaningfulLocalProgress(save: SaveData): boolean {
  const def = createDefaultSaveData();
  if (save.level > def.level || save.exp > 0) return true;
  if (save.unlockedCharacterIds.length > def.unlockedCharacterIds.length) return true;
  if (
    save.coins !== def.coins ||
    save.gems !== def.gems ||
    save.recruitTickets !== def.recruitTickets ||
    (save.specialTickets ?? 0) !== (def.specialTickets ?? 0)
  ) {
    return true;
  }
  if (save.careerStats.matchesPlayed > 0) return true;
  if (save.storyCompletedMatchIds.length > 0) return true;
  if (save.claimedAchievementIds.length > 0 || save.claimedMissionIds.length > 0) return true;
  if (Object.keys(save.statUpgrades).length > 0 || Object.keys(save.characterAwakening).length > 0) {
    return true;
  }
  if ((save.ownedCourtSkins?.length ?? 1) > def.ownedCourtSkins.length || save.equippedCourtSkin !== null) {
    return true;
  }
  return false;
}

export function formatRewardItemLabel(item: CloudRewardItem): string {
  switch (item.type) {
    case 'diamonds':
      return `+${item.amount.toLocaleString('vi-VN')} Kim cương`;
    case 'gold':
      return `+${item.amount.toLocaleString('vi-VN')} Vàng`;
    case 'recruitTickets':
      return `+${item.amount.toLocaleString('vi-VN')} Vé chiêu mộ`;
    case 'specialTickets':
      return `+${item.amount.toLocaleString('vi-VN')} Vé Đặc Biệt (SS)`;
    case 'character':
      if (item.characterId === 'ALL') return 'Mở khóa toàn bộ 24 nhân vật';
      return `Nhân vật: ${getCharacterById(item.characterId).name}`;
    case 'tieredFragments': {
      const entries = Object.entries(item.fragments)
        .filter(([, v]) => typeof v === 'number' && v > 0)
        .map(([k, v]) => `${v} Mảnh ${k}`);
      return entries.length > 0 ? `Mảnh Thức Tỉnh: ${entries.join(', ')}` : 'Mảnh Thức Tỉnh';
    }
    case 'courtSkin':
      if (item.skinId === 'ALL') return 'Mở khóa toàn bộ 8 Skin Sân Đấu CLB';
      if (isCourtSkinId(item.skinId)) return `Skin Sân: ${getCourtThemeDef(item.skinId).name}`;
      return `Skin Sân: ${item.skinId}`;
    case 'feature':
      if (item.feature === 'debug') return 'Quyền Debug (F3 / F4)';
      return `Tính năng: ${item.feature}`;
    default:
      return 'Phần thưởng';
  }
}

export function formatGrantedSummaryText(summary: CloudGrantedSummary): string {
  const parts: string[] = [];
  if (summary.diamondsAdded > 0) {
    parts.push(`+${summary.diamondsAdded.toLocaleString('vi-VN')} Kim cương`);
  }
  if (summary.goldAdded > 0) {
    parts.push(`+${summary.goldAdded.toLocaleString('vi-VN')} Vàng`);
  }
  if (summary.recruitTicketsAdded > 0) {
    parts.push(`+${summary.recruitTicketsAdded.toLocaleString('vi-VN')} Vé`);
  }
  if (summary.unlockedCharacters.length > 0) {
    parts.push(`+${summary.unlockedCharacters.length} Nhân vật mới`);
  }
  if (summary.unlockedCourtSkins && summary.unlockedCourtSkins.length > 0) {
    parts.push(`+${summary.unlockedCourtSkins.length} Skin Sân mới`);
  }
  const fragTotal = Object.values(summary.convertedFragments).reduce((a, b) => a + b, 0);
  if (fragTotal > 0) {
    parts.push(`+${fragTotal} Mảnh thức tỉnh`);
  }
  if (summary.unlockedFeatures.includes('debug')) {
    parts.push('Mở khóa Debug F3/F4');
  }
  return parts.length > 0 ? parts.join(' · ') : 'Đã nhận thư';
}
