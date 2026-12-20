import type { CharacterKitConfig } from '../types.ts';

// Data-driven Characteristic kit for Yuki (S, S, 161 cm — Kurogane Academy).
export const YUKI_KIT: CharacterKitConfig = {
  characterId: 'yuki',
  displayName: 'Yuki',
  role: 'S',
  rarity: 'S',
  heightCm: 161,
  spikeStyle: 'standard',
  characteristics: [
    {
      id: 'yuki_frost_orchestrator',
      name: 'Frost Orchestrator',
      primitive: 'far_stable_toss',
      category: 'passive',
      summary: 'Chuyền xa ổn định tuyệt đối, nới rộng +18% cửa sổ căn nhịp đập cho toàn đội.',
      description:
        'Dù bóng ở xa lưới, đường chuyền của Yuki vẫn giữ đúng đỉnh rơi để chủ công dứt điểm thoải mái.',
      params: {
        farTossStabilityMult: 1.18,
      },
      visualHints: {
        primaryColor: '#7DA8F0',
        secondaryColor: '#DCEEFF',
      },
    },
    {
      id: 'yuki_glacial_tempo',
      name: 'Glacial Tempo',
      primitive: 'quick_set_bonus',
      category: 'trigger',
      summary: 'Chuyền Quick/Fast cấp buff tốc độ 3.6s và giảm 12% STA cú đập đồng đội.',
      description:
        'Tối ưu nhịp đánh nhanh-lạnh lùng giúp chủ công bứt tốc ra tay gọn lẹ.',
      triggers: ['onTouchRegistered'],
      params: {
        teammateBuffDurationSec: 3.6,
        teammateSpikeStaminaMult: 0.88,
        timingWindowMult: 1.14,
      },
    },
    {
      id: 'yuki_ice_read',
      name: 'Ice Read (Chilling Gaze)',
      primitive: 'read_block',
      category: 'passive',
      summary: 'Tăng +20% cửa sổ Perfect Block, +10% bề rộng chắn; chuyền tạo điểm trước 0-1 chắn khiến MB đối thủ Discouraged.',
      description:
        'Khả năng đọc chiến thuật của Yuki giúp cô đóng góp đáng kể vào hàng chắn biên và gây áp lực tâm lý lạnh buốt lên phụ công đối phương.',
      params: {
        readBlockTimingMult: 1.2,
        readBlockWidthMult: 1.1,
        chillingGazeDiscouraged: true,
        chillingGazeMaxBlockers: 1,
        chillingGazeRallies: 1,
      },
    },
  ],
  conditionProfile: {
    engagedSensitivity: 0.92,
    workedUpSensitivity: 0.82,
    carelessSensitivity: 0.65,
    discouragedSensitivity: 0.72,
    startingState: 'normal',
    momentumDecayPerRally: 0.08,
  },
  breakthroughs: [
    {
      level: 1,
      statCapBonus: 3,
      characteristicBonusSummary: 'Frost Orchestrator tăng ổn định chuyền xa lên 1.21x.',
      paramOverrides: { farTossStabilityMult: 1.21 },
    },
    {
      level: 2,
      statCapBonus: 5,
      characteristicBonusSummary: 'Ice Read mở rộng bề rộng chắn lên 1.14x.',
      paramOverrides: { readBlockWidthMult: 1.14 },
    },
    {
      level: 3,
      statCapBonus: 8,
      characteristicBonusSummary: 'Glacial Tempo giảm tiêu hao STA cú đập đồng đội còn 82%.',
      paramOverrides: { teammateSpikeStaminaMult: 0.82 },
    },
    {
      level: 4,
      statCapBonus: 10,
      characteristicBonusSummary: 'Ice Read nâng cửa sổ Perfect Block lên 1.26x.',
      paramOverrides: { readBlockTimingMult: 1.26 },
    },
    {
      level: 5,
      statCapBonus: 12,
      characteristicBonusSummary: 'Bộ não Kurogane: duy trì buff Glacial Tempo tới 4.4 giây.',
      paramOverrides: { teammateBuffDurationSec: 4.4, timingWindowMult: 1.2 },
    },
  ],
  aiHints: {
    preferredAttackTypes: ['tip', 'pipe', 'fast'],
    setStyleBias: { fast: 0.42, pipe: 0.28, quick: 0.2, open: 0.1 },
    dumpOnGap: true,
    blockEvasionBias: 0.68,
    aggressionBias: 0.65,
    receiveRiskTolerance: 0.58,
  },
};
