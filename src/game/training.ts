// Pure Phase 7 Training System:
// - 8-step interactive guided tutorial + 15 graduated drills (Beginner / Intermediate / Advanced / Expert)
// - Multi-metric session evaluation (Accuracy, Timing, Power, Consistency, Reaction, Completion Time)
// - C / B / A / S / S+ grading, coaching improvement tips, and tier unlock progression
// - Zero DOM or Canvas dependencies so every rule is deterministically unit-testable.

import {
  getPcActionLabel,
  getPcMoveLabel,
  sanitizePcControlPreset,
} from './pcControls';
import type {
  PcControlPresetId,
  TouchControlMode,
  TrainingCategory,
  TrainingDrillId,
  TrainingGrade,
  TrainingTier,
} from './types';

export type TrainingEngineKind =
  | 'movement_zone'
  | 'jump_target'
  | 'receive_feed'
  | 'set_feed'
  | 'spike_feed'
  | 'serve_target'
  | 'block_feed'
  | 'gauntlet';

export interface TrainingDrillDef {
  id: TrainingDrillId;
  name: string;
  subtitle: string;
  description: string;
  controlsTip: string;
  touchTip: string;
  tier: TrainingTier;
  category: TrainingCategory;
  engineKind: TrainingEngineKind;
  variant?: string;
  order: number;
  repsTotal: number;
  rewardExpBase: number;
  rewardCoinsBase: number;
  rewardGemsBase: number;
  accentColor: string;
  /** Legacy 5 drills & tutorial/beginner drills are always unlocked for backwards compatibility */
  alwaysUnlocked?: boolean;
  /** Optional tutorial step number (1..8) */
  tutorialStep?: number;
  /** Next drill ID for seamless progression ("Bài tiếp theo") */
  nextDrillId?: TrainingDrillId;
  /** Coaching focus area shown on the drill card */
  focusMetric: 'accuracy' | 'timing' | 'power' | 'consistency' | 'reaction';
}

export interface TrainingBestRecord {
  bestScore: number;
  bestAccuracyPct: number;
  bestPerfects: number;
  sessionsPlayed: number;
  bestGrade?: TrainingGrade | null;
  bestStreak?: number;
  fastestTimeSec?: number | null;
  bestPeakSpeedKmh?: number;
  bestTimingPct?: number;
}

export interface TrainingSessionMetricsInput {
  drillId: TrainingDrillId;
  repsTotal: number;
  repsCompleted: number;
  successCount: number;
  perfectCount: number;
  goodCount: number;
  score: number;
  maxStreak: number;
  peakSpeedKmh: number;
  avgSpeedKmh: number;
  avgReactionMs: number;
  elapsedSec: number;
}

export interface TrainingEvaluationSummary {
  grade: TrainingGrade;
  compositeScore: number; // 0..100
  accuracyPct: number; // 0..100
  timingPct: number; // 0..100
  powerScore: number; // 0..100
  consistencyPct: number; // 0..100
  reactionMs: number;
  completionTimeSec: number;
  peakSpeedKmh: number;
  maxStreak: number;
  improvementTips: string[];
}

export const TRAINING_GRADE_RANK: Record<TrainingGrade, number> = {
  C: 1,
  B: 2,
  A: 3,
  S: 4,
  'S+': 5,
};

export const TRAINING_TIER_META: Record<
  TrainingTier,
  { label: string; badge: string; accent: string; description: string }
> = {
  tutorial: {
    label: 'Hướng dẫn',
    badge: '8 BƯỚC',
    accent: '#4FA9DC',
    description: 'Làm quen thực chiến từng thao tác cơ bản ngay trên sân.',
  },
  beginner: {
    label: 'Cơ bản',
    badge: 'SƠ CẤP',
    accent: '#45A29E',
    description: 'Nắm vững đỡ bước một, giao bóng và đập cơ bản.',
  },
  intermediate: {
    label: 'Trung cấp',
    badge: 'TRUNG CẤP',
    accent: '#E67E22',
    description: 'Phát bóng Float, đỡ bóng mạnh, chuyền hai, chắn lưới & đập chéo.',
  },
  advanced: {
    label: 'Nâng cao',
    badge: 'NÂNG CAO',
    accent: '#7D67C8',
    description: 'Jump Power Serve, chuyền nhanh, bỏ nhỏ vượt chắn & canh Perfect.',
  },
  expert: {
    label: 'Chuyên gia',
    badge: 'CHUYÊN GIA',
    accent: '#D95541',
    description: 'Đập cắm tốc độ cực đại và chuỗi thử thách tổng hợp cường độ cao.',
  },
};

export const TRAINING_DRILLS: readonly TrainingDrillDef[] = [
  // === INTERACTIVE GUIDED TUTORIAL (8 CONCISE STEPS) ===
  {
    id: 'tutorial_movement',
    name: '1. Basic Movement',
    subtitle: 'Di Chuyển & Căn Vị Trí',
    description: 'Chạy vào đúng các vòng mục tiêu phát sáng trên sân để làm quen tốc độ di chuyển và phanh dừng.',
    controlsTip: 'A / D chạy trái/phải vào vòng mục tiêu vàng',
    touchTip: 'Giữ nút ◀ / ▶ để chạy vào vòng mục tiêu vàng',
    tier: 'tutorial',
    category: 'tutorial',
    engineKind: 'movement_zone',
    order: 1,
    repsTotal: 4,
    rewardExpBase: 25,
    rewardCoinsBase: 35,
    rewardGemsBase: 15,
    accentColor: '#4FA9DC',
    alwaysUnlocked: true,
    tutorialStep: 1,
    nextDrillId: 'tutorial_jump',
    focusMetric: 'reaction',
  },
  {
    id: 'tutorial_jump',
    name: '2. Jumping & Apex',
    subtitle: 'Nhảy & Giữ Nhịp Trên Không',
    description: 'Di chuyển dưới vòng mục tiêu trên cao và bật nhảy chạm đúng tầm đỉnh nhảy của nhân vật.',
    controlsTip: 'Chạy vào vị trí · Bấm J để nhảy chạm vòng sáng trên cao',
    touchTip: 'Di chuyển bằng ◀ / ▶ dưới vòng sáng · Chạm SPIKE để bật nhảy',
    tier: 'tutorial',
    category: 'tutorial',
    engineKind: 'jump_target',
    order: 2,
    repsTotal: 4,
    rewardExpBase: 25,
    rewardCoinsBase: 35,
    rewardGemsBase: 15,
    accentColor: '#4FA9DC',
    alwaysUnlocked: true,
    tutorialStep: 2,
    nextDrillId: 'tutorial_receive',
    focusMetric: 'timing',
  },
  {
    id: 'tutorial_receive',
    name: '3. Receiving',
    subtitle: 'Đỡ Bước Một Cơ Bản',
    description: 'Di chuyển đón bóng đang rơi sang sân mình và bấm nút hành động để đỡ bóng cao lên cho đồng đội.',
    controlsTip: 'Chạy tới điểm rơi · Bấm K khi bóng xuống ngang thân để đỡ bước một',
    touchTip: 'Dùng ◀ / ▶ đón bóng · Chạm RCV khi bóng hạ xuống ngang tầm tay',
    tier: 'tutorial',
    category: 'tutorial',
    engineKind: 'receive_feed',
    variant: 'tutorial',
    order: 3,
    repsTotal: 4,
    rewardExpBase: 30,
    rewardCoinsBase: 40,
    rewardGemsBase: 15,
    accentColor: '#45A29E',
    alwaysUnlocked: true,
    tutorialStep: 3,
    nextDrillId: 'tutorial_set',
    focusMetric: 'accuracy',
  },
  {
    id: 'tutorial_set',
    name: '4. Setting',
    subtitle: 'Chuyền Hai Tạo Đà',
    description: 'Đứng dưới đường bóng bổng và bấm nút Chuyền khi bóng ở ngay phía trên đầu để tung bóng cho chủ công.',
    controlsTip: 'Đứng dưới bóng · Bấm nút Đỡ/Chuyền khi bóng qua đỉnh đầu (Chạm 2 tự chuyền hai)',
    touchTip: 'Đứng dưới bóng · Chạm RCV (hoặc giữ hướng chỉnh tầm chuyền)',
    tier: 'tutorial',
    category: 'tutorial',
    engineKind: 'set_feed',
    variant: 'tutorial',
    order: 4,
    repsTotal: 4,
    rewardExpBase: 30,
    rewardCoinsBase: 40,
    rewardGemsBase: 15,
    accentColor: '#3B82A6',
    alwaysUnlocked: true,
    tutorialStep: 4,
    nextDrillId: 'tutorial_spike',
    focusMetric: 'timing',
  },
  {
    id: 'tutorial_spike',
    name: '5. Spike Approach',
    subtitle: 'Đà Nhảy & Đập Bóng',
    description: 'Lấy đà chạy tới, bật nhảy đón đường chuyền bổng và vung tay đập bóng gọn qua lưới.',
    controlsTip: 'Chạy tới gần bóng · Bấm J để nhảy · Bấm J ở đỉnh nhảy để đập bóng',
    touchTip: 'Lấy đà bằng ◀ / ▶ · Chạm SPIKE nhảy rồi chạm lại ở đỉnh nhảy để đập',
    tier: 'tutorial',
    category: 'tutorial',
    engineKind: 'spike_feed',
    variant: 'tutorial',
    order: 5,
    repsTotal: 4,
    rewardExpBase: 35,
    rewardCoinsBase: 45,
    rewardGemsBase: 20,
    accentColor: '#E85D4A',
    alwaysUnlocked: true,
    tutorialStep: 5,
    nextDrillId: 'tutorial_block',
    focusMetric: 'power',
  },
  {
    id: 'tutorial_block',
    name: '6. Blocking',
    subtitle: 'Chắn Lưới Phòng Thủ',
    description: 'Áp sát lưới, quan sát chủ công đối phương nhảy lên và bấm nhảy + chắn để cản cú đập.',
    controlsTip: 'Áp sát lưới · Bấm hoặc giữ W để nhảy dựng tường chắn cùng nhịp đối thủ',
    touchTip: 'Áp sát lưới bằng ▶ · Chạm RCV (tự chuyển CHẮN) hoặc BLOCK khi đối thủ sắp đập',
    tier: 'tutorial',
    category: 'tutorial',
    engineKind: 'block_feed',
    variant: 'tutorial',
    order: 6,
    repsTotal: 4,
    rewardExpBase: 35,
    rewardCoinsBase: 45,
    rewardGemsBase: 20,
    accentColor: '#3B5998',
    alwaysUnlocked: true,
    tutorialStep: 6,
    nextDrillId: 'tutorial_serve',
    focusMetric: 'reaction',
  },
  {
    id: 'tutorial_serve',
    name: '7. Serving',
    subtitle: 'Tung & Giao Bóng',
    description: 'Bấm một lần để tung bóng lên, canh bóng ở đỉnh đẹp rồi bấm lần nữa để giao qua sân đối thủ.',
    controlsTip: 'Chạm nhanh K (Thường) · Giữ K (Nhảy uy lực) · J (Phát lắc Float)',
    touchTip: 'Chạm nhanh RCV (Thường) · Giữ RCV (Nhảy) · Bấm FLOAT để phát lắc',
    tier: 'tutorial',
    category: 'tutorial',
    engineKind: 'serve_target',
    variant: 'tutorial',
    order: 7,
    repsTotal: 4,
    rewardExpBase: 35,
    rewardCoinsBase: 45,
    rewardGemsBase: 20,
    accentColor: '#E67E22',
    alwaysUnlocked: true,
    tutorialStep: 7,
    nextDrillId: 'tutorial_skill',
    focusMetric: 'accuracy',
  },
  {
    id: 'tutorial_skill',
    name: '8. Skill Activation',
    subtitle: 'Kích Hoạt Kỹ Năng',
    description: 'Bật kỹ năng đặc biệt của nhân vật rồi thực hiện pha đập cường hóa uy lực vượt lưới!',
    controlsTip: 'Bấm U kích hoạt Kỹ năng (nếu có) · Bấm J nhảy & đập bóng cường hóa',
    touchTip: 'Chạm nút SKILL góc trên trái (nếu có) · Nhảy SPIKE tung đòn cường hóa',
    tier: 'tutorial',
    category: 'tutorial',
    engineKind: 'spike_feed',
    variant: 'skill_tutorial',
    order: 8,
    repsTotal: 3,
    rewardExpBase: 45,
    rewardCoinsBase: 60,
    rewardGemsBase: 35,
    accentColor: '#C85A82',
    alwaysUnlocked: true,
    tutorialStep: 8,
    nextDrillId: 'receive',
    focusMetric: 'power',
  },

  // === BEGINNER DRILLS (ALWAYS UNLOCKED — INCLUDES LEGACY IDS) ===
  {
    id: 'receive',
    name: 'Receive Practice',
    subtitle: 'Luyện Đỡ Bước Một',
    description: 'Máy bắn bóng đánh các đường bóng đều tay sang sân bạn. Di chuyển đúng điểm rơi và đỡ gọn về khu vực chuyền hai.',
    controlsTip: 'A / D di chuyển vào vòng điểm rơi · K đỡ bóng (hoặc L trượt cứu)',
    touchTip: 'Nút ◀ / ▶ di chuyển đón điểm rơi · Chạm RCV đỡ bóng hoặc SLIDE cứu xa',
    tier: 'beginner',
    category: 'defense',
    engineKind: 'receive_feed',
    variant: 'standard',
    order: 10,
    repsTotal: 10,
    rewardExpBase: 45,
    rewardCoinsBase: 55,
    rewardGemsBase: 25,
    accentColor: '#45A29E',
    alwaysUnlocked: true,
    nextDrillId: 'serve',
    focusMetric: 'accuracy',
  },
  {
    id: 'serve',
    name: 'Serve Practice',
    subtitle: 'Luyện Giao Bóng',
    description: 'Thực hiện 10 pha phát bóng hợp lệ vào sân đối thủ (Thường, Nhảy uy lực hoặc Phát lắc Float).',
    controlsTip: 'Chạm nhanh Đỡ/Chuyền (Thường) · Giữ Đỡ/Chuyền (Nhảy uy lực) · Đập (Phát lắc Float)',
    touchTip: 'Chạm nhanh RCV (Thường) · Giữ RCV (Nhảy uy lực) · Bấm FLOAT để phát lắc',
    tier: 'beginner',
    category: 'serve',
    engineKind: 'serve_target',
    variant: 'standard',
    order: 11,
    repsTotal: 10,
    rewardExpBase: 45,
    rewardCoinsBase: 55,
    rewardGemsBase: 25,
    accentColor: '#E67E22',
    alwaysUnlocked: true,
    nextDrillId: 'spike',
    focusMetric: 'consistency',
  },
  {
    id: 'spike',
    name: 'Spike Practice',
    subtitle: 'Luyện Đập Bóng',
    description: 'Chuyền hai sẽ liên tục tung bóng đẹp lên lưới. Hãy nhảy đúng đỉnh và tung cú đập gọn sang sân đối phương!',
    controlsTip: 'Bấm Đập để nhảy & đập bóng (Ngắn / Vừa / Sâu theo hướng · Đỡ/Chuyền trên không để Bỏ nhỏ)',
    touchTip: 'Chạm SPIKE để nhảy & đập (+ ◀/▶ chỉnh Ngắn/Vừa/Sâu) · RCV trên không để Bỏ nhỏ',
    tier: 'beginner',
    category: 'attack',
    engineKind: 'spike_feed',
    variant: 'standard',
    order: 12,
    repsTotal: 10,
    rewardExpBase: 45,
    rewardCoinsBase: 55,
    rewardGemsBase: 25,
    accentColor: '#E85D4A',
    alwaysUnlocked: true,
    nextDrillId: 'heavy_dig',
    focusMetric: 'power',
  },

  // === INTERMEDIATE DRILLS ===
  {
    id: 'heavy_dig',
    name: 'Heavy Dig & Dive',
    subtitle: 'Đỡ Bóng Mạnh & Bay Cứu',
    description: 'Đỡ các cú đập tốc độ cao và lao người cứu bóng góc xa (Dive Save) để giữ bóng không chạm sàn.',
    controlsTip: 'A / D bứt tốc · Bấm K đỡ bóng mạnh hoặc L trượt cứu góc xa',
    touchTip: 'Chạy bằng ◀ / ▶ về hướng bóng · Chạm RCV đỡ nặng hoặc SLIDE bay cứu góc xa',
    tier: 'intermediate',
    category: 'defense',
    engineKind: 'receive_feed',
    variant: 'heavy_dive',
    order: 20,
    repsTotal: 8,
    rewardExpBase: 55,
    rewardCoinsBase: 65,
    rewardGemsBase: 30,
    accentColor: '#2B7A78',
    nextDrillId: 'float_serve',
    focusMetric: 'reaction',
  },
  {
    id: 'float_serve',
    name: 'Jump Float Serve',
    subtitle: 'Giao Bóng Lắc Float',
    description: 'Thực hiện các cú Jump Float Serve không xoáy lắc khó chịu rơi chính xác vào vùng mục tiêu giữa sân đối thủ.',
    controlsTip: 'Bấm J để tung Float Serve · Canh vùng vàng bấm J đánh bóng lắc',
    touchTip: 'Chạm FLOAT tung bóng lắc · Chạm lần 2 đúng nhịp để thả vào vùng mục tiêu',
    tier: 'intermediate',
    category: 'serve',
    engineKind: 'serve_target',
    variant: 'float',
    order: 21,
    repsTotal: 8,
    rewardExpBase: 55,
    rewardCoinsBase: 65,
    rewardGemsBase: 30,
    accentColor: '#D9822B',
    nextDrillId: 'high_set',
    focusMetric: 'accuracy',
  },
  {
    id: 'high_set',
    name: 'High Set Precision',
    subtitle: 'Chuyền Hai Chính Xác',
    description: 'Đọc điểm rơi bước một và thực hiện đường chuyền bổng chuẩn nhịp vào vùng tấn công trên đầu.',
    controlsTip: 'Di chuyển dưới bóng · Bấm K (đứng trên sân) để tung High Set chuẩn',
    touchTip: 'Đứng đúng điểm rơi · Chạm RCV khi bóng ở trên đầu để tung đường chuyền cao',
    tier: 'intermediate',
    category: 'set',
    engineKind: 'set_feed',
    variant: 'high',
    order: 22,
    repsTotal: 8,
    rewardExpBase: 55,
    rewardCoinsBase: 65,
    rewardGemsBase: 30,
    accentColor: '#2E6BB5',
    nextDrillId: 'block',
    focusMetric: 'timing',
  },
  {
    id: 'block',
    name: 'Block Practice',
    subtitle: 'Luyện Chắn Lưới',
    description:
      'Đối thủ liên tục nhảy đập sát lưới. Đọc thời điểm, nhảy sát lưới và bấm Chắn đúng nhịp để chặn đứng hoặc làm giảm tốc cú đập!',
    controlsTip: 'Tiến sát lưới · Bấm hoặc giữ W khi đối thủ vung tay để dựng tường chắn',
    touchTip: 'Đứng sát lưới · Chạm RCV (tự chuyển CHẮN) hoặc BLOCK đúng lúc đối thủ sắp đập',
    tier: 'intermediate',
    category: 'block',
    engineKind: 'block_feed',
    variant: 'standard',
    order: 23,
    repsTotal: 10,
    rewardExpBase: 55,
    rewardCoinsBase: 65,
    rewardGemsBase: 30,
    accentColor: '#3B5998',
    alwaysUnlocked: true,
    nextDrillId: 'cross_line_spike',
    focusMetric: 'reaction',
  },
  {
    id: 'cross_line_spike',
    name: 'Cross & Line Spike',
    subtitle: 'Đập Chéo & Dọc Biên',
    description: 'Điều hướng cú đập rơi trúng vùng mục tiêu thay đổi liên tục giữa góc chéo giữa sân và góc sâu cuối biên.',
    controlsTip: 'J để nhảy · Giữ D + J đánh gắt vào vùng ngắn hoặc A + J đánh sâu cuối biên',
    touchTip: 'Chạm SPIKE nhảy · Giữ ▶ (Ngắn) hoặc ◀ (Sâu) rồi chạm SPIKE ở đỉnh nhảy',
    tier: 'intermediate',
    category: 'attack',
    engineKind: 'spike_feed',
    variant: 'cross_line',
    order: 24,
    repsTotal: 8,
    rewardExpBase: 60,
    rewardCoinsBase: 70,
    rewardGemsBase: 35,
    accentColor: '#E05344',
    nextDrillId: 'power_serve',
    focusMetric: 'accuracy',
  },

  // === ADVANCED DRILLS ===
  {
    id: 'power_serve',
    name: 'Jump Power Serve',
    subtitle: 'Giao Nhảy Uy Lực',
    description: 'Tung bóng cao, lấy đà bật nhảy và tung cú Jump / Power Serve tốc độ cao cắm sâu vào cuối sân đối thủ.',
    controlsTip: 'Giữ K tung Jump/Power Serve · Chờ vùng vàng bấm K để bật nhảy đập cắm',
    touchTip: 'Nhấn giữ RCV để tung Jump/Power · Chạm lần 2 đúng vùng vàng để đập uy lực',
    tier: 'advanced',
    category: 'serve',
    engineKind: 'serve_target',
    variant: 'power',
    order: 30,
    repsTotal: 8,
    rewardExpBase: 65,
    rewardCoinsBase: 75,
    rewardGemsBase: 40,
    accentColor: '#C95A1F',
    nextDrillId: 'quick_set',
    focusMetric: 'power',
  },
  {
    id: 'quick_set',
    name: 'Quick & Pipe Set',
    subtitle: 'Chuyền Nhanh & Hàng Sau',
    description: 'Xử lý đường bóng thấp tốc độ cao để đẩy bóng chuyền nhanh (Quick/Fast) giữ nhịp tấn công dồn dập.',
    controlsTip: 'Phản xạ nhanh vào điểm rơi · Giữ D + K (Quick) hoặc A + K (Pipe/High)',
    touchTip: 'Đứng vào điểm rơi · Giữ ▶ (Chuyền nhanh) hoặc ◀ (Hàng sau) + chạm RCV',
    tier: 'advanced',
    category: 'set',
    engineKind: 'set_feed',
    variant: 'quick',
    order: 31,
    repsTotal: 8,
    rewardExpBase: 65,
    rewardCoinsBase: 75,
    rewardGemsBase: 40,
    accentColor: '#4868B2',
    nextDrillId: 'finesse_shot',
    focusMetric: 'timing',
  },
  {
    id: 'finesse_shot',
    name: 'Tip & Roll Shot',
    subtitle: 'Bỏ Nhỏ Vượt Hàng Chắn',
    description: 'Chủ động bỏ nhỏ (Tip Shot) vào khoảng trống ngay sau tay chắn lưới khi phụ công đối phương nhảy lên.',
    controlsTip: 'Nhảy J · Bấm K trên không để Bỏ nhỏ (Tip/Feint) vượt qua tay chắn lưới',
    touchTip: 'Chạm SPIKE bật nhảy · Chạm RCV trên không để Bỏ nhỏ rơi sau hàng chắn',
    tier: 'advanced',
    category: 'attack',
    engineKind: 'spike_feed',
    variant: 'finesse',
    order: 32,
    repsTotal: 8,
    rewardExpBase: 65,
    rewardCoinsBase: 75,
    rewardGemsBase: 40,
    accentColor: '#8A56B8',
    nextDrillId: 'kill_soft_block',
    focusMetric: 'accuracy',
  },
  {
    id: 'kill_soft_block',
    name: 'Kill & Soft Block',
    subtitle: 'Chắn Ép & Chắn Mềm',
    description: 'Chắn các cú đập uy lực liên hoàn từ đối thủ hạng nặng: bắt đúng đỉnh để Kill Block hoặc hãm bóng Soft Block.',
    controlsTip: 'Áp sát lưới · Bấm hoặc giữ W để nhảy Chắn đúng đỉnh (Kill/Soft Block)',
    touchTip: 'Áp sát lưới · Canh tay công đối phương bung tay để chạm RCV/BLOCK đúng đỉnh',
    tier: 'advanced',
    category: 'block',
    engineKind: 'block_feed',
    variant: 'fast',
    order: 33,
    repsTotal: 8,
    rewardExpBase: 70,
    rewardCoinsBase: 80,
    rewardGemsBase: 40,
    accentColor: '#263B70',
    nextDrillId: 'timing',
    focusMetric: 'reaction',
  },
  {
    id: 'timing',
    name: 'Timing Practice',
    subtitle: 'Luyện Canh Đỉnh Perfect',
    description: 'Bài tập chuyên sâu độ chính xác: chạm bóng ở đúng đỉnh nhảy để đạt tối đa số pha PERFECT và độ ổn định!',
    controlsTip: 'Nhảy J và canh đúng lúc nhân vật lơ lửng ở đỉnh nhảy bấm J lần 2 để đạt PERFECT',
    touchTip: 'Chạm SPIKE nhảy sớm · Chạm SPIKE lại đúng khoảnh khắc lơ lửng trên không',
    tier: 'advanced',
    category: 'mastery',
    engineKind: 'spike_feed',
    variant: 'timing',
    order: 34,
    repsTotal: 10,
    rewardExpBase: 70,
    rewardCoinsBase: 80,
    rewardGemsBase: 45,
    accentColor: '#7D67C8',
    alwaysUnlocked: true,
    nextDrillId: 'power_spike_max',
    focusMetric: 'timing',
  },

  // === EXPERT DRILLS ===
  {
    id: 'power_spike_max',
    name: 'Power Down Spike',
    subtitle: 'Đập Cắm Tốc Độ Cực Đại',
    description:
      'Lấy đà tối đa và tung các cú Power Down Spike cắm gần tốc độ trên 160 km/h xuống sân đối thủ!',
    controlsTip: 'Chạy đà tiến tới · Bấm J nhảy cao nhất · Giữ D + J đập cắm trên 160 km/h',
    touchTip: 'Chạy đà bằng ▶ · Chạm SPIKE nhảy rồi giữ ▶ + SPIKE đập cắm trên 160 km/h',
    tier: 'expert',
    category: 'attack',
    engineKind: 'spike_feed',
    variant: 'power_down',
    order: 40,
    repsTotal: 8,
    rewardExpBase: 85,
    rewardCoinsBase: 100,
    rewardGemsBase: 55,
    accentColor: '#C9382B',
    nextDrillId: 'perfect_gauntlet',
    focusMetric: 'power',
  },
  {
    id: 'perfect_gauntlet',
    name: 'Expert Gauntlet',
    subtitle: 'Thử Thách Chuyên Gia',
    description: '10 pha liên hoàn xoay vòng Đập bóng → Đỡ bóng mạnh → Chắn lưới → Canh đỉnh Perfect không ngừng nghỉ!',
    controlsTip: 'Kết hợp toàn bộ phím A/D, J, K, L, W và U tùy tình huống mỗi lượt',
    touchTip: 'Kết hợp di chuyển, RCV/BLOCK, SLIDE, SPIKE và SKILL qua từng lượt liên hoàn',
    tier: 'expert',
    category: 'mastery',
    engineKind: 'gauntlet',
    order: 41,
    repsTotal: 10,
    rewardExpBase: 100,
    rewardCoinsBase: 120,
    rewardGemsBase: 70,
    accentColor: '#B8334E',
    focusMetric: 'consistency',
  },
];

export const ALL_TRAINING_DRILL_IDS: readonly TrainingDrillId[] = TRAINING_DRILLS.map((d) => d.id);

export const TUTORIAL_DRILLS: readonly TrainingDrillDef[] = TRAINING_DRILLS.filter(
  (d) => d.tier === 'tutorial'
);

export function getTrainingDrillById(id: TrainingDrillId): TrainingDrillDef {
  return TRAINING_DRILLS.find((d) => d.id === id) ?? TRAINING_DRILLS[0];
}

/**
 * Generates dynamic, zero-clutter control instructions strictly matched to
 * the active PC preset ('wasd_jkl' | 'arrows_zxc' | 'wasd_mouse') or active Mobile mode.
 */
export function getDrillControlHint(
  drill: TrainingDrillDef,
  pcPreset: PcControlPresetId,
  mobileMode: TouchControlMode,
  isTouch: boolean
): string {
  if (isTouch) {
    if (mobileMode === 'auto') {
      switch (drill.id) {
        case 'tutorial_movement':
          return 'Tự động: Nhân vật tự chạy vào vòng mục tiêu (hoặc bấm SLIDE lướt nhanh)';
        case 'tutorial_jump':
          return 'Tự động: Tự di chuyển vào vòng · Bấm GẦN hoặc XA để bật nhảy chạm mục tiêu';
        case 'tutorial_receive':
        case 'receive':
          return 'Tự động: Tự chạy đón bóng · Bấm RCV đỡ bước 1';
        case 'heavy_dig':
          return 'Tự động: Bấm RCV đỡ nặng hoặc SLIDE bay cứu góc xa';
        case 'tutorial_set':
        case 'high_set':
        case 'quick_set':
          return 'Tự động: Tự đứng dưới bóng · Bấm RCV để tung đường chuyền chuẩn';
        case 'tutorial_spike':
        case 'spike':
        case 'timing':
          return 'Tự động: Nhấn GẦN (Short) hoặc XA (Long) để nhảy & đập bóng qua lưới';
        case 'cross_line_spike':
          return 'Tự động: Chọn GẦN (Short) hoặc XA (Deep) trúng đúng dải sân mục tiêu';
        case 'finesse_shot':
          return 'Tự động: Bấm GẦN/XA nhảy lên rồi chạm RCV trên không để Bỏ nhỏ vượt chắn';
        case 'power_spike_max':
          return 'Tự động: Bấm GẦN/XA để đập uy lực đạt mốc >= 160 km/h';
        case 'tutorial_block':
        case 'block':
        case 'kill_soft_block':
          return 'Tự động: Tự áp lưới · Bấm RCV (tự chuyển CHẮN) đúng nhịp đối thủ đập';
        case 'tutorial_serve':
        case 'serve':
          return 'Tự động: Chạm nhanh RCV (Thường) · Giữ RCV (Nhảy) · Bấm FLOAT (Bóng lắc)';
        case 'float_serve':
          return 'Tự động: Bấm FLOAT để tung bóng lắc · Bấm lần 2 ở vùng vàng';
        case 'power_serve':
          return 'Tự động: Giữ RCV để tung Jump/Power Serve · Chạm lần 2 đúng vùng vàng';
        case 'tutorial_skill':
          return 'Tự động: Chạm SKILL (nếu có) · Bấm GẦN hoặc XA đập bóng cường hóa';
        case 'perfect_gauntlet':
          return 'Tự động: Phối hợp RCV/CHẮN, SLIDE, GẦN/XA và SKILL qua từng lượt liên hoàn';
      }
    }

    if (mobileMode === 'detailed') {
      switch (drill.id) {
        case 'tutorial_movement':
          return 'Chi tiết: Giữ ◀ / ▶ để chạy vào vòng mục tiêu vàng';
        case 'tutorial_jump':
          return 'Chi tiết: Dùng ◀ / ▶ tới dưới vòng · Bấm SPIKE để bật nhảy';
        case 'tutorial_receive':
        case 'receive':
          return 'Chi tiết: ◀ / ▶ đón điểm rơi · Bấm RCV đỡ bóng bước một';
        case 'heavy_dig':
          return 'Chi tiết: Chạy ◀ / ▶ · Bấm RCV đỡ mạnh hoặc SLIDE trượt cứu góc xa';
        case 'tutorial_set':
        case 'high_set':
        case 'quick_set':
          return 'Chi tiết: Đứng dưới bóng · Bấm RCV chuyền hai (+ ◀ / ▶ chỉnh tầm)';
        case 'tutorial_spike':
        case 'spike':
        case 'timing':
          return 'Chi tiết: Lấy đà ◀ / ▶ · Bấm SPIKE nhảy rồi bấm SPIKE ở đỉnh để đập';
        case 'cross_line_spike':
          return 'Chi tiết: Nhảy SPIKE · Giữ ▶ (Ngắn) hoặc ◀ (Sâu) lúc đánh trúng vùng sáng';
        case 'finesse_shot':
          return 'Chi tiết: Bấm SPIKE nhảy · Bấm RCV trên không để Bỏ nhỏ vượt chắn';
        case 'power_spike_max':
          return 'Chi tiết: Chạy đà ▶ · Bấm SPIKE đập cắm tối đa đạt >= 160 km/h';
        case 'tutorial_block':
        case 'block':
        case 'kill_soft_block':
          return 'Chi tiết: Tiến sát lưới · Nhấn giữ BLOCK dựng tường chắn đúng nhịp';
        case 'tutorial_serve':
        case 'serve':
          return 'Chi tiết: Chạm nhanh RCV (Thường) · Giữ RCV (Nhảy) · FLOAT (Phát lắc)';
        case 'float_serve':
          return 'Chi tiết: Bấm FLOAT tung bóng lắc · Bấm lần 2 ở vùng vàng';
        case 'power_serve':
          return 'Chi tiết: Giữ RCV để tung Jump/Power Serve · Chạm lần 2 ở vùng vàng';
        case 'tutorial_skill':
          return 'Chi tiết: Chạm SKILL (nếu có) · Nhảy SPIKE tung đòn cường hóa';
        case 'perfect_gauntlet':
          return 'Chi tiết: Kết hợp ◀ / ▶, RCV, SLIDE, BLOCK, SPIKE và SKILL';
      }
    }

    // Basic touch mode
    switch (drill.id) {
      case 'tutorial_movement':
        return 'Cơ bản: Giữ ◀ / ▶ để chạy vào vòng mục tiêu vàng';
      case 'tutorial_jump':
        return 'Cơ bản: Dùng ◀ / ▶ tới dưới vòng · Bấm SPIKE để bật nhảy';
      case 'tutorial_receive':
      case 'receive':
        return 'Cơ bản: ◀ / ▶ đón điểm rơi · Bấm RCV đỡ bóng bước một';
      case 'heavy_dig':
        return 'Cơ bản: Chạy ◀ / ▶ · Bấm RCV đỡ nặng hoặc SLIDE trượt cứu xa';
      case 'tutorial_set':
      case 'high_set':
      case 'quick_set':
        return 'Cơ bản: Đứng dưới bóng · Bấm RCV để tung đường chuyền hai';
      case 'tutorial_spike':
      case 'spike':
      case 'timing':
        return 'Cơ bản: Lấy đà ◀ / ▶ · Bấm SPIKE nhảy rồi bấm SPIKE ở đỉnh để đập';
      case 'cross_line_spike':
        return 'Cơ bản: Nhảy SPIKE · Giữ ▶ (Ngắn) hoặc ◀ (Sâu) lúc đánh trúng vùng sáng';
      case 'finesse_shot':
        return 'Cơ bản: Bấm SPIKE nhảy · Bấm RCV trên không để Bỏ nhỏ vượt chắn';
      case 'power_spike_max':
        return 'Cơ bản: Chạy đà ▶ · Bấm SPIKE đập cắm tối đa đạt >= 160 km/h';
      case 'tutorial_block':
      case 'block':
      case 'kill_soft_block':
        return 'Cơ bản: Tiến sát lưới · Bấm RCV (tự chuyển CHẮN) đúng nhịp đối thủ đập';
      case 'tutorial_serve':
      case 'serve':
        return 'Cơ bản: Chạm nhanh RCV (Thường) · Giữ RCV (Nhảy) · FLOAT (Phát lắc)';
      case 'float_serve':
        return 'Cơ bản: Bấm FLOAT tung bóng lắc · Bấm lần 2 ở vùng vàng';
      case 'power_serve':
        return 'Cơ bản: Giữ RCV tung Jump/Power Serve · Bấm lần 2 ở vùng vàng';
      case 'tutorial_skill':
        return 'Cơ bản: Chạm SKILL (nếu có) · Nhảy SPIKE đập bóng cường hóa';
      case 'perfect_gauntlet':
        return 'Cơ bản: Kết hợp ◀ / ▶, RCV/CHẮN, SLIDE, SPIKE và SKILL';
    }
  }

  // Desktop PC preset hints (strictly 1 key per action)
  const p = sanitizePcControlPreset(pcPreset);
  const move = getPcMoveLabel(p);
  const left = getPcActionLabel(p, 'moveLeft', true);
  const right = getPcActionLabel(p, 'moveRight', true);
  const spk = getPcActionLabel(p, 'spike');
  const rcv = getPcActionLabel(p, 'rcv');
  const sld = getPcActionLabel(p, 'slide');
  const blk = getPcActionLabel(p, 'block');
  const skl = getPcActionLabel(p, 'skill');

  switch (drill.id) {
    case 'tutorial_movement':
      return `PC: Bấm giữ ${move} để chạy trái/phải vào vòng mục tiêu vàng`;
    case 'tutorial_jump':
      return `PC: Dùng ${move} chạy tới dưới vòng · Bấm ${spk} để bật nhảy chạm mục tiêu`;
    case 'tutorial_receive':
    case 'receive':
      return `PC: ${move} đón điểm rơi · Bấm ${rcv} khi bóng xuống ngang tầm để đỡ bước 1`;
    case 'heavy_dig':
      return `PC: ${move} bứt tốc · Bấm ${rcv} đỡ bóng mạnh hoặc ${sld} trượt cứu góc xa`;
    case 'tutorial_set':
    case 'high_set':
      return `PC: Đứng dưới bóng · Bấm ${rcv} để tung đường chuyền hai chuẩn nhịp`;
    case 'quick_set':
      return `PC: Phản xạ nhanh vào điểm rơi · Giữ ${right} + ${rcv} (Nhanh) hoặc ${left} + ${rcv} (Hàng sau)`;
    case 'tutorial_spike':
    case 'spike':
      return `PC: Bấm ${spk} nhảy · Bấm ${spk} ở đỉnh nhảy để đập (${right}: Ngắn · ${left}: Sâu)`;
    case 'cross_line_spike':
      return `PC: Nhảy ${spk} · Giữ ${right} + ${spk} đánh ngắn hoặc ${left} + ${spk} đánh sâu cuối biên`;
    case 'finesse_shot':
      return `PC: Nhảy ${spk} · Bấm ${rcv} trên không để Bỏ nhỏ vượt qua tay chắn lưới`;
    case 'timing':
      return `PC: Nhảy ${spk} và canh khoảnh khắc lơ lửng ở đỉnh nhảy bấm ${spk} để đạt PERFECT`;
    case 'power_spike_max':
      return `PC: Chạy đà ${right} · Nhảy ${spk} và giữ ${right} + ${spk} đập cắm >= 160 km/h`;
    case 'tutorial_block':
    case 'block':
    case 'kill_soft_block':
      return `PC: Áp sát lưới · Bấm hoặc giữ ${blk} nhảy dựng tường chắn cùng nhịp đối thủ`;
    case 'tutorial_serve':
    case 'serve':
      return `PC: Chạm nhanh ${rcv} (Thường) · Giữ ${rcv} (Nhảy) · ${spk} (Phát lắc Float)`;
    case 'float_serve':
      return `PC: Bấm ${spk} tung bóng lắc Float · Canh vùng vàng bấm ${spk} lần 2`;
    case 'power_serve':
      return `PC: Giữ ${rcv} tung Jump/Power Serve · Canh vùng vàng bấm ${rcv} đánh uy lực`;
    case 'tutorial_skill':
      return `PC: Bấm ${skl} kích hoạt Kỹ năng (nếu có) · Nhảy ${spk} đập bóng cường hóa`;
    case 'perfect_gauntlet':
      return `PC: Kết hợp ${move}, ${spk}, ${rcv}, ${sld}, ${blk} và ${skl} qua từng lượt`;
  }
}

export function createEmptyTrainingRecord(): TrainingBestRecord {
  return {
    bestScore: 0,
    bestAccuracyPct: 0,
    bestPerfects: 0,
    sessionsPlayed: 0,
    bestGrade: null,
    bestStreak: 0,
    fastestTimeSec: null,
    bestPeakSpeedKmh: 0,
    bestTimingPct: 0,
  };
}

export function createDefaultTrainingBests(): Record<TrainingDrillId, TrainingBestRecord> {
  const map = {} as Record<TrainingDrillId, TrainingBestRecord>;
  for (const drill of TRAINING_DRILLS) {
    map[drill.id] = createEmptyTrainingRecord();
  }
  return map;
}

export function getHigherTrainingGrade(
  a: TrainingGrade | null | undefined,
  b: TrainingGrade | null | undefined
): TrainingGrade | null {
  if (!a) return b ?? null;
  if (!b) return a;
  return TRAINING_GRADE_RANK[a] >= TRAINING_GRADE_RANK[b] ? a : b;
}

export function computeTrainingGrade(compositeScore: number, accuracyPct: number): TrainingGrade {
  if (compositeScore >= 92 && accuracyPct >= 90) return 'S+';
  if (compositeScore >= 82 && accuracyPct >= 80) return 'S';
  if (compositeScore >= 70 && accuracyPct >= 65) return 'A';
  if (compositeScore >= 52 && accuracyPct >= 45) return 'B';
  return 'C';
}

/**
 * Evaluates a completed training session across 6 metrics (Accuracy, Timing, Power,
 * Consistency, Reaction, Completion Time) and generates concrete Vietnamese improvement tips.
 */
export function evaluateTrainingSession(
  input: TrainingSessionMetricsInput
): TrainingEvaluationSummary {
  const drill = getTrainingDrillById(input.drillId);
  const total = Math.max(1, input.repsTotal);
  const completed = Math.max(1, input.repsCompleted);

  const accuracyPct = Math.max(0, Math.min(100, Math.round((input.successCount / total) * 100)));

  // Timing score rewards PERFECT heavily and GOOD solidly; movement/jump drills scale with accuracy & speed
  const rawTiming =
    drill.engineKind === 'movement_zone' || drill.engineKind === 'jump_target'
      ? Math.round(accuracyPct * 0.7 + Math.max(0, 100 - Math.max(0, input.avgReactionMs - 450) / 14) * 0.3)
      : Math.round(
          ((input.perfectCount * 1.0 + input.goodCount * 0.72 + Math.max(0, input.successCount - input.perfectCount - input.goodCount) * 0.42) /
            completed) *
            100
        );
  const timingPct = Math.max(0, Math.min(100, rawTiming));

  // Power score scales from peak & average speed (km/h) for striking drills, or clean form for defense/movement
  let powerScore: number;
  if (
    drill.engineKind === 'spike_feed' ||
    drill.engineKind === 'serve_target' ||
    drill.engineKind === 'gauntlet'
  ) {
    const targetKmh = drill.variant === 'power_down' || drill.variant === 'power' ? 165 : 135;
    const blendedSpeed = input.peakSpeedKmh * 0.55 + input.avgSpeedKmh * 0.45;
    powerScore =
      input.successCount === 0
        ? 0
        : Math.max(20, Math.min(100, Math.round((blendedSpeed / targetKmh) * 100)));
  } else if (drill.engineKind === 'block_feed') {
    powerScore = Math.max(
      0,
      Math.min(100, Math.round(accuracyPct * 0.65 + (input.perfectCount / total) * 35))
    );
  } else {
    powerScore = Math.max(
      0,
      Math.min(100, Math.round(accuracyPct * 0.75 + timingPct * 0.25))
    );
  }

  const consistencyPct = Math.max(0, Math.min(100, Math.round((input.maxStreak / total) * 100)));
  const reactionMs = Math.max(0, Math.round(input.avgReactionMs));
  const completionTimeSec = Math.max(0.1, Math.round(input.elapsedSec * 10) / 10);

  // Reaction score: <= 380ms is elite (100), >= 1600ms drops toward 30
  const reactionScore =
    reactionMs <= 0
      ? accuracyPct
      : Math.max(25, Math.min(100, Math.round(100 - Math.max(0, reactionMs - 380) / 16)));

  const compositeScore = Math.round(
    accuracyPct * 0.36 +
      timingPct * 0.24 +
      consistencyPct * 0.16 +
      powerScore * 0.14 +
      reactionScore * 0.1
  );

  const grade = computeTrainingGrade(compositeScore, accuracyPct);

  // Generate 1–2 concrete, actionable coaching tips based on weakest dimension
  const tips: string[] = [];
  if (accuracyPct < 70) {
    if (drill.engineKind === 'spike_feed') {
      tips.push('Đứng lùi nhẹ sau đường chuyền 1 bước để lấy đà rồi mới bật nhảy đập.');
    } else if (drill.engineKind === 'receive_feed') {
      tips.push('Di chuyển vào vòng điểm rơi trước khi bóng hạ ngang đầu rồi hãy bấm Đỡ.');
    } else if (drill.engineKind === 'serve_target') {
      tips.push('Canh bóng đạt đỉnh tung rồi mới bấm đánh lần 2 để bóng không ra ngoài hoặc chạm lưới.');
    } else if (drill.engineKind === 'block_feed') {
      tips.push('Áp sát lưới và bật nhảy ngay khi chủ công đối phương vừa nhấc chân.');
    } else if (drill.engineKind === 'set_feed') {
      tips.push('Đứng thẳng dưới tâm bóng và chờ bóng chạm gần đỉnh đầu hãy bấm Chuyền.');
    } else {
      tips.push('Quan sát vòng mục tiêu sáng trên sân và giữ nhịp di chuyển đều tay.');
    }
  }
  if (timingPct < 70 && drill.engineKind !== 'movement_zone') {
    tips.push('Chờ khoảnh khắc lơ lửng gần đỉnh nhảy (APEX) để tăng tỷ lệ PERFECT.');
  }
  if (
    powerScore < 72 &&
    (drill.engineKind === 'spike_feed' || drill.engineKind === 'serve_target')
  ) {
    tips.push('Kết hợp chạy đà tiến về trước và giữ hướng tiến về lưới khi đánh để tăng tốc độ bóng (km/h).');
  }
  if (consistencyPct < 60 && accuracyPct >= 50) {
    tips.push('Giữ nhịp thở đều sau mỗi lượt thành công để kéo dài chuỗi liên tiếp (Streak).');
  }
  if (tips.length === 0) {
    tips.push(
      grade === 'S+'
        ? 'Phong độ đỉnh cao! Bạn đã làm chủ hoàn toàn bài tập này.'
        : 'Rất ổn định! Hãy thử đẩy thêm số pha PERFECT liên tiếp để chạm mốc S+.'
    );
  }

  return {
    grade,
    compositeScore,
    accuracyPct,
    timingPct,
    powerScore,
    consistencyPct,
    reactionMs,
    completionTimeSec,
    peakSpeedKmh: Math.round(input.peakSpeedKmh),
    maxStreak: input.maxStreak,
    improvementTips: tips.slice(0, 2),
  };
}

export interface TrainingUnlockStatus {
  unlockedTiers: Record<TrainingTier, boolean>;
  unlockedDrillIds: Set<TrainingDrillId>;
  tutorialCompleted: number;
  tutorialTotal: number;
  nextTutorialDrillId: TrainingDrillId | null;
  totalDrillsCleared: number;
  totalDrills: number;
  tierRequirementText: Record<TrainingTier, string>;
}

/**
 * Computes progressive tier unlocks:
 * - Tutorial & Beginner: always open
 * - Intermediate: clear >= 2 Tutorial/Beginner drills
 * - Advanced: reach grade >= B on >= 2 Intermediate drills
 * - Expert: reach grade >= A on >= 2 Advanced drills
 * Legacy 5 drills always remain unlocked so existing saves never regress.
 */
export function getTrainingUnlockStatus(
  bests: Record<TrainingDrillId, TrainingBestRecord>
): TrainingUnlockStatus {
  const tutorialDrills = TRAINING_DRILLS.filter((d) => d.tier === 'tutorial');
  const beginnerDrills = TRAINING_DRILLS.filter((d) => d.tier === 'beginner');
  const intermediateDrills = TRAINING_DRILLS.filter((d) => d.tier === 'intermediate');
  const advancedDrills = TRAINING_DRILLS.filter((d) => d.tier === 'advanced');

  const isCleared = (id: TrainingDrillId) => {
    const rec = bests[id];
    return Boolean(rec && rec.sessionsPlayed > 0 && rec.bestAccuracyPct >= 40);
  };
  const hasMinGrade = (id: TrainingDrillId, minGrade: TrainingGrade) => {
    const rec = bests[id];
    if (!rec || rec.sessionsPlayed <= 0) return false;
    if (rec.bestGrade) {
      return TRAINING_GRADE_RANK[rec.bestGrade] >= TRAINING_GRADE_RANK[minGrade];
    }
    // Fallback for pre-Phase-7 saves without stored bestGrade
    const inferred = computeTrainingGrade(rec.bestAccuracyPct, rec.bestAccuracyPct);
    return TRAINING_GRADE_RANK[inferred] >= TRAINING_GRADE_RANK[minGrade];
  };

  const tutorialCompleted = tutorialDrills.filter((d) => isCleared(d.id)).length;
  const nextTutorialDrill = tutorialDrills.find((d) => !isCleared(d.id)) ?? null;

  const starterCleared =
    tutorialCompleted + beginnerDrills.filter((d) => isCleared(d.id)).length;
  const intermediateBCount = intermediateDrills.filter((d) => hasMinGrade(d.id, 'B')).length;
  const advancedACount = advancedDrills.filter((d) => hasMinGrade(d.id, 'A')).length;

  const unlockedTiers: Record<TrainingTier, boolean> = {
    tutorial: true,
    beginner: true,
    intermediate: starterCleared >= 2,
    advanced: starterCleared >= 2 && intermediateBCount >= 2,
    expert: starterCleared >= 2 && intermediateBCount >= 2 && advancedACount >= 2,
  };

  const unlockedDrillIds = new Set<TrainingDrillId>();
  for (const drill of TRAINING_DRILLS) {
    if (drill.alwaysUnlocked || unlockedTiers[drill.tier]) {
      unlockedDrillIds.add(drill.id);
    }
  }

  const totalDrillsCleared = TRAINING_DRILLS.filter((d) => isCleared(d.id)).length;

  return {
    unlockedTiers,
    unlockedDrillIds,
    tutorialCompleted,
    tutorialTotal: tutorialDrills.length,
    nextTutorialDrillId: nextTutorialDrill?.id ?? null,
    totalDrillsCleared,
    totalDrills: TRAINING_DRILLS.length,
    tierRequirementText: {
      tutorial: 'Mở sẵn · Hoàn thành 8 bước cơ bản',
      beginner: 'Mở sẵn cho người mới',
      intermediate: unlockedTiers.intermediate
        ? 'Đã mở khóa'
        : `Hoàn thành ${Math.min(2, starterCleared)}/2 bài Hướng dẫn hoặc Cơ bản`,
      advanced: unlockedTiers.advanced
        ? 'Đã mở khóa'
        : `Đạt hạng B trở lên ở ${Math.min(2, intermediateBCount)}/2 bài Trung cấp`,
      expert: unlockedTiers.expert
        ? 'Đã mở khóa'
        : `Đạt hạng A trở lên ở ${Math.min(2, advancedACount)}/2 bài Nâng cao`,
    },
  };
}
