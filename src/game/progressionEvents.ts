import type { SaveData } from './progression';
import type { Difficulty, GameMode, TrainingGrade } from './types';

// Pure Phase 9 Progression, Achievements, Titles, Tournament Formats & Data-Driven Event Framework.
// Strictly decoupled from DOM/Canvas so all rules can be unit-tested deterministically.

export const MAX_MATCH_HISTORY = 20;

export interface CareerStats {
  matchesPlayed: number;
  matchesWon: number;
  currentWinStreak: number;
  bestWinStreak: number;
  totalAces: number;
  totalPerfectHits: number;
  totalSpikesLanded: number;
  totalBlocksMade: number;
  totalReceivesSucceeded: number;
  characterMatchCounts: Record<string, number>;
}

export interface MatchHistoryEntry {
  id: string;
  dateIso: string;
  mode: GameMode | 'event';
  opponentName: string;
  leftScore: number;
  rightScore: number;
  playerWon: boolean;
  characterId: string;
  difficulty: Difficulty;
  eventTitle?: string;
}

export function createDefaultCareerStats(): CareerStats {
  return {
    matchesPlayed: 0,
    matchesWon: 0,
    currentWinStreak: 0,
    bestWinStreak: 0,
    totalAces: 0,
    totalPerfectHits: 0,
    totalSpikesLanded: 0,
    totalBlocksMade: 0,
    totalReceivesSucceeded: 0,
    characterMatchCounts: {},
  };
}

// === ACHIEVEMENTS & UNLOCKABLE PLAYER TITLES ===

export type AchievementCategory = 'combat' | 'streak' | 'modes' | 'club';

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  category: AchievementCategory;
  target: number;
  rewardTitleId: string;
  rewardTitleLabel: string;
  rewardCoins: number;
  rewardGems: number;
  rewardTickets: number;
  getProgress: (save: SaveData) => number;
}

export interface AchievementProgress {
  def: AchievementDef;
  progress: number;
  completed: boolean;
  claimed: boolean;
  canClaim: boolean;
}

export interface UnlockedTitleInfo {
  id: string;
  label: string;
  sourceAchievementId: string;
  sourceAchievementTitle: string;
  unlocked: boolean;
}

function countHighGradeDrills(save: SaveData): number {
  const highGrades = new Set<TrainingGrade>(['S', 'S+']);
  return Object.values(save.trainingBests).filter(
    (b) => b.bestGrade != null && highGrades.has(b.bestGrade)
  ).length;
}

function getMaxBondLevel(save: SaveData): number {
  let maxLvl = 1;
  for (const rel of Object.values(save.relationships)) {
    if (rel && typeof rel.level === 'number' && rel.level > maxLvl) {
      maxLvl = rel.level;
    }
  }
  return maxLvl;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'ach_first_ace',
    title: 'Cú Phát Bóng Sét Đầu Tiên',
    description: 'Ghi ít nhất 1 điểm ACE trực tiếp từ giao bóng trong trận đấu.',
    category: 'combat',
    target: 1,
    rewardTitleId: 'title_first_ace',
    rewardTitleLabel: 'Tay Phát Bóng Sét',
    rewardCoins: 120,
    rewardGems: 100,
    rewardTickets: 0,
    getProgress: (save) => Math.min(1, save.careerStats.totalAces),
  },
  {
    id: 'ach_perfect_spike',
    title: 'Nhịp Đập Hoàn Hảo',
    description: 'Thực hiện tích lũy 15 cú chạm PERFECT trong các trận đấu.',
    category: 'combat',
    target: 15,
    rewardTitleId: 'title_perfect_rhythm',
    rewardTitleLabel: 'Bậc Thầy Canh Nhịp',
    rewardCoins: 160,
    rewardGems: 140,
    rewardTickets: 0,
    getProgress: (save) => Math.min(15, save.careerStats.totalPerfectHits),
  },
  {
    id: 'ach_100_receives',
    title: 'Lá Chắn Hàng Sau',
    description: 'Phòng thủ đỡ bóng thành công tích lũy 100 lần trên sân.',
    category: 'combat',
    target: 100,
    rewardTitleId: 'title_iron_libero',
    rewardTitleLabel: 'Lá Chắn Sân Sau',
    rewardCoins: 240,
    rewardGems: 220,
    rewardTickets: 1,
    getProgress: (save) => Math.min(100, save.careerStats.totalReceivesSucceeded),
  },
  {
    id: 'ach_perfect_block',
    title: 'Bức Tường Thép',
    description: 'Thực hiện thành công tích lũy 20 pha chắn bóng (Block).',
    category: 'combat',
    target: 20,
    rewardTitleId: 'title_iron_wall',
    rewardTitleLabel: 'Bức Tường Thép',
    rewardCoins: 200,
    rewardGems: 180,
    rewardTickets: 0,
    getProgress: (save) => Math.min(20, save.careerStats.totalBlocksMade),
  },
  {
    id: 'ach_serve_master',
    title: 'Nữ Hoàng Giao Bóng',
    description: 'Ghi tích lũy 15 điểm ACE trong sự nghiệp thi đấu.',
    category: 'combat',
    target: 15,
    rewardTitleId: 'title_serve_queen',
    rewardTitleLabel: 'Nữ Hoàng Giao Bóng',
    rewardCoins: 260,
    rewardGems: 240,
    rewardTickets: 1,
    getProgress: (save) => Math.min(15, save.careerStats.totalAces),
  },
  {
    id: 'ach_10_win_streak',
    title: 'Chuỗi Bất Bại Mùa Hè',
    description: 'Đạt chuỗi 10 chiến thắng liên tiếp trong các trận đấu chính thức.',
    category: 'streak',
    target: 10,
    rewardTitleId: 'title_unbeaten_summer',
    rewardTitleLabel: 'Bất Bại Mùa Hè',
    rewardCoins: 320,
    rewardGems: 320,
    rewardTickets: 2,
    getProgress: (save) => Math.min(10, save.careerStats.bestWinStreak),
  },
  {
    id: 'ach_tournament_champ',
    title: 'Nhà Vô Địch Cúp',
    description: 'Đăng quang vô địch ít nhất 1 giải đấu loại trực tiếp.',
    category: 'modes',
    target: 1,
    rewardTitleId: 'title_cup_champion',
    rewardTitleLabel: 'Nhà Vô Địch Cúp',
    rewardCoins: 260,
    rewardGems: 280,
    rewardTickets: 1,
    getProgress: (save) =>
      Math.min(1, save.tournamentHistory.filter((h) => h.playerWon).length),
  },
  {
    id: 'ach_team_chemistry',
    title: 'Đồng Đội Tri Kỷ',
    description: 'Nâng mức ăn ý (Bond) của bất kỳ cặp cầu thủ nào lên Lv.3.',
    category: 'club',
    target: 3,
    rewardTitleId: 'title_soul_partners',
    rewardTitleLabel: 'Đồng Đội Tri Kỷ',
    rewardCoins: 180,
    rewardGems: 160,
    rewardTickets: 0,
    getProgress: (save) => Math.min(3, getMaxBondLevel(save)),
  },
  {
    id: 'ach_training_master',
    title: 'Kỷ Luật Sân Tập',
    description: 'Đạt hạng S hoặc S+ ở ít nhất 3 bài Luyện tập bất kỳ.',
    category: 'modes',
    target: 3,
    rewardTitleId: 'title_iron_discipline',
    rewardTitleLabel: 'Kỷ Luật Sắt',
    rewardCoins: 220,
    rewardGems: 200,
    rewardTickets: 1,
    getProgress: (save) => Math.min(3, countHighGradeDrills(save)),
  },
  {
    id: 'ach_story_champion',
    title: 'Huyền Thoại Hinatazaka',
    description: 'Vượt qua trận Chung kết Toàn Quốc (Chương 6) trong Cốt truyện.',
    category: 'modes',
    target: 1,
    rewardTitleId: 'title_hinatazaka_legend',
    rewardTitleLabel: 'Huyền Thoại Hinatazaka',
    rewardCoins: 350,
    rewardGems: 360,
    rewardTickets: 2,
    getProgress: (save) =>
      save.storyCompletedMatchIds.includes('ch6_m15') ||
      save.storyCompletedMatchIds.includes('ch6_m2')
        ? 1
        : 0,
  },
];

export function evaluateAchievements(save: SaveData): AchievementProgress[] {
  const claimedSet = new Set(save.claimedAchievementIds);
  return ACHIEVEMENTS.map((def) => {
    const progress = Math.max(0, Math.min(def.target, def.getProgress(save)));
    const completed = progress >= def.target;
    const claimed = claimedSet.has(def.id);
    return {
      def,
      progress,
      completed,
      claimed,
      canClaim: completed && !claimed,
    };
  });
}

export function countClaimableAchievements(save: SaveData): number {
  return evaluateAchievements(save).filter((a) => a.canClaim).length;
}

export function getUnlockedTitles(save: SaveData): UnlockedTitleInfo[] {
  const evals = evaluateAchievements(save);
  return evals.map((item) => ({
    id: item.def.rewardTitleId,
    label: item.def.rewardTitleLabel,
    sourceAchievementId: item.def.id,
    sourceAchievementTitle: item.def.title,
    unlocked: item.completed || item.claimed,
  }));
}

export function getTitleLabelById(titleId: string | null | undefined): string | null {
  if (!titleId) return null;
  const ach = ACHIEVEMENTS.find((a) => a.rewardTitleId === titleId);
  return ach ? ach.rewardTitleLabel : null;
}

// === EXPANDED TOURNAMENT FORMATS ===

export type TournamentFormatId = 'cup_sprint_4' | 'cup_summer_8' | 'cup_champions_8';

export interface TournamentFormatDef {
  id: TournamentFormatId;
  name: string;
  shortTag: string;
  teamCount: 4 | 8;
  subtitle: string;
  description: string;
  roundDifficulties: {
    quarter: Difficulty;
    semi: Difficulty;
    final: Difficulty;
  };
  championBonus: {
    exp: number;
    coins: number;
    gems: number;
    tickets: number;
  };
  participationBonus: {
    exp: number;
    coins: number;
    gems: number;
  };
  accentColor: string;
}

export const TOURNAMENT_FORMATS: TournamentFormatDef[] = [
  {
    id: 'cup_sprint_4',
    name: 'Cúp Giao Hữu 4 Đội',
    shortTag: '4 Đội · Nhanh',
    teamCount: 4,
    subtitle: 'Bán kết → Chung kết (2 trận)',
    description: 'Giải đấu rút gọn tốc độ cao, lý tưởng để thử đội hình mới và khởi động phong độ.',
    roundDifficulties: {
      quarter: 'easy',
      semi: 'easy',
      final: 'normal',
    },
    championBonus: {
      exp: 95,
      coins: 160,
      gems: 160,
      tickets: 1,
    },
    participationBonus: {
      exp: 25,
      coins: 40,
      gems: 35,
    },
    accentColor: '#4BA0C4',
  },
  {
    id: 'cup_summer_8',
    name: 'Cúp Mùa Hè 8 Đội',
    shortTag: '8 Đội · Tiêu chuẩn',
    teamCount: 8,
    subtitle: 'Tứ kết → Bán kết → Chung kết (3 trận)',
    description: 'Giải loại trực tiếp kinh điển quy tụ 8 trường hàng đầu với độ khó tăng dần theo từng vòng.',
    roundDifficulties: {
      quarter: 'easy',
      semi: 'normal',
      final: 'hard',
    },
    championBonus: {
      exp: 160,
      coins: 240,
      gems: 320,
      tickets: 2,
    },
    participationBonus: {
      exp: 40,
      coins: 60,
      gems: 60,
    },
    accentColor: '#F07862',
  },
  {
    id: 'cup_champions_8',
    name: 'Cúp Siêu Sao 8 Đội',
    shortTag: '8 Đội · Siêu khó',
    teamCount: 8,
    subtitle: 'Toàn cao thủ · Nhánh hạt giống mạnh',
    description: 'Giải vô địch tinh anh dành cho đội hình đã nâng cấp & kích hoạt liên kết. Phần thưởng Ngọc và Vé cao nhất!',
    roundDifficulties: {
      quarter: 'normal',
      semi: 'hard',
      final: 'hard',
    },
    championBonus: {
      exp: 240,
      coins: 380,
      gems: 480,
      tickets: 3,
    },
    participationBonus: {
      exp: 60,
      coins: 90,
      gems: 90,
    },
    accentColor: '#D99B26',
  },
];

export function getTournamentFormatById(
  id: TournamentFormatId | string | undefined | null
): TournamentFormatDef {
  return TOURNAMENT_FORMATS.find((f) => f.id === id) ?? TOURNAMENT_FORMATS[1];
}

const RIVAL_ENCOUNTER_NOTES: Record<string, string> = {
  aoba: 'Đối thủ thiên về phòng thủ bền bỉ — hãy đánh xen kẽ bỏ nhỏ và đập chéo góc để kéo giãn đội hình.',
  kaze: 'Tốc độ di chuyển cực nhanh, hay triển khai tấn công chồng biên. Chú ý đón điểm rơi sớm!',
  shirayuki: 'Bức tường chắn cao ở giữa lưới — tận dụng góc đập biên hoặc dùng kỹ năng phá chắn.',
  akatsuki: 'Giao bóng xoáy và tấn công dồn dập. Giữ nhịp đỡ bước 1 chuẩn PERFECT để phản công.',
  seiran: 'Phối hợp chuyền nhanh chính xác cao — theo sát phụ công đối phương khi chắn lưới.',
  hoshizora: 'Đội hình toàn diện với nhịp đập biến hóa, cực mạnh trong các pha bóng kéo dài.',
  kurogane: 'Kỳ phùng địch thủ của Hinatazaka! Tấn công uy lực và phòng thủ chặt — dồn toàn lực ở điểm quyết định.',
};

export function getRivalEncounterNote(
  rivalClubId: string,
  round: 'quarter' | 'semi' | 'final'
): string {
  const base =
    RIVAL_ENCOUNTER_NOTES[rivalClubId] ??
    'Đối thủ có kỷ luật chiến thuật tốt — phối hợp nhịp nhàng giữa đỡ, chuyền và đập bóng.';
  if (round === 'final') {
    return `TRẬN CHUNG KẾT! ${base}`;
  }
  return base;
}

// === DATA-DRIVEN EVENT MODE FRAMEWORK ===

export type GameEventId =
  | 'evt_kurogane_rivalry'
  | 'evt_starlight_recruit'
  | 'evt_autumn_cup'
  | 'evt_perfect_clinic';

export type GameEventType = 'rivalry' | 'recruitment' | 'tournament' | 'training';

export interface GameEventDef {
  id: GameEventId;
  type: GameEventType;
  badgeText: string;
  title: string;
  subtitle: string;
  description: string;
  accentColor: string;
  target: number;
  unitLabel: string;
  ctaLabel: string;
  /** Optional rival club ID when event launches a dedicated Event Showdown Match */
  showcaseClubId?: string;
  showcaseDifficulty?: Difficulty;
  rewardCoins: number;
  rewardGems: number;
  rewardTickets: number;
  getProgress: (save: SaveData) => number;
}

export interface GameEventProgress {
  def: GameEventDef;
  progress: number;
  completed: boolean;
  claimed: boolean;
  canClaim: boolean;
}

export const GAME_EVENTS: GameEventDef[] = [
  {
    id: 'evt_kurogane_rivalry',
    type: 'rivalry',
    badgeText: 'SỰ KIỆN ĐỐI ĐẦU',
    title: 'Đại Chiến Học Viện Kurogane',
    subtitle: 'Trận giao hữu đặc biệt · Đấu trường Rực Nắng',
    description:
      'Thách đấu đội hình mạnh nhất của Học Viện Kurogane trong trận đặc biệt để giành quà tri ân mùa giải.',
    accentColor: '#E85D4A',
    target: 1,
    unitLabel: 'trận thắng',
    ctaLabel: 'Đấu trận Sự kiện ▸',
    showcaseClubId: 'kurogane',
    showcaseDifficulty: 'normal',
    rewardCoins: 240,
    rewardGems: 260,
    rewardTickets: 2,
    getProgress: (save) => Math.min(1, save.eventMatchWins.evt_kurogane_rivalry ?? 0),
  },
  {
    id: 'evt_starlight_recruit',
    type: 'recruitment',
    badgeText: 'SỰ KIỆN CHIÊU MỘ',
    title: 'Lễ Hội Chiêu Mộ Tinh Tú',
    subtitle: 'Tích lũy lượt chiêu mộ nhận thêm Vé & Ngọc',
    description:
      'Thực hiện tổng cộng 10 lượt chiêu mộ ở bất kỳ banner nào để nhận gói thưởng hoàn trả Tinh Tú.',
    accentColor: '#6E5AE0',
    target: 10,
    unitLabel: 'lượt chiêu mộ',
    ctaLabel: 'Mở Chiêu mộ ▸',
    rewardCoins: 180,
    rewardGems: 320,
    rewardTickets: 2,
    getProgress: (save) => Math.min(10, save.gachaPity.totalPulls),
  },
  {
    id: 'evt_autumn_cup',
    type: 'tournament',
    badgeText: 'GIẢI ĐẤU MÙA GIẢI',
    title: 'Cúp Mùa Thu Giới Hạn',
    subtitle: 'Hoàn thành giải đấu bất kỳ để nhận thưởng mùa',
    description:
      'Tham gia và hoàn thành ít nhất 1 mùa giải (Cúp 4 đội hoặc Cúp 8 đội) để mở rương thưởng Cúp Mùa Thu.',
    accentColor: '#D99B26',
    target: 1,
    unitLabel: 'giải hoàn thành',
    ctaLabel: 'Vào Giải đấu ▸',
    rewardCoins: 220,
    rewardGems: 240,
    rewardTickets: 1,
    getProgress: (save) => Math.min(1, save.tournamentHistory.length),
  },
  {
    id: 'evt_perfect_clinic',
    type: 'training',
    badgeText: 'THỬ THÁCH LUYỆN TẬP',
    title: 'Trại Huấn Luyện Hoàn Hảo',
    subtitle: 'Nâng chuẩn kỹ thuật đỡ — chuyền — đập',
    description:
      'Hoàn thành tổng cộng 5 buổi tập luyện bất kỳ trong Học viện Luyện tập để nhận gói Xu nâng cấp.',
    accentColor: '#2E7FB5',
    target: 5,
    unitLabel: 'buổi tập',
    ctaLabel: 'Mở Luyện tập ▸',
    rewardCoins: 260,
    rewardGems: 180,
    rewardTickets: 1,
    getProgress: (save) => {
      const total = Object.values(save.trainingBests).reduce(
        (sum, b) => sum + (b.sessionsPlayed ?? 0),
        0
      );
      return Math.min(5, total);
    },
  },
];

export function getGameEventById(id: GameEventId | string): GameEventDef | undefined {
  return GAME_EVENTS.find((e) => e.id === id);
}

export function evaluateGameEvents(save: SaveData): GameEventProgress[] {
  const claimedSet = new Set(save.claimedEventIds);
  return GAME_EVENTS.map((def) => {
    const progress = Math.max(0, Math.min(def.target, def.getProgress(save)));
    const completed = progress >= def.target;
    const claimed = claimedSet.has(def.id);
    return {
      def,
      progress,
      completed,
      claimed,
      canClaim: completed && !claimed,
    };
  });
}

export function countClaimableEvents(save: SaveData): number {
  return evaluateGameEvents(save).filter((e) => e.canClaim).length;
}
