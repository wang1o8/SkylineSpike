import type { CharacterKitConfig } from '../types.ts';

// Data-driven Characteristic kit for Fuyumi (MB, A, 181 cm — Shirayuki Girls).
export const FUYUMI_KIT: CharacterKitConfig = {
  characterId: 'fuyumi',
  displayName: 'Fuyumi',
  role: 'MB',
  rarity: 'A',
  heightCm: 181,
  spikeStyle: 'standard',
  characteristics: [
    {
      id: 'fuyumi_glacier_bulwark',
      name: 'Glacier Bulwark',
      primitive: 'ace_blocker_stack',
      category: 'passive',
      summary: 'Mỗi lần chắn chạm bóng tích 1 tầng Chắn (tối đa 5): +3% tầm cao chắn & +2.2% Nhảy.',
      description:
        'Càng về cuối trận, tường băng của Fuyumi càng cao lớn và khó bị vượt qua.',
      triggers: ['onBlockContact'],
      params: {
        stackKey: 'ace_blocker',
        stackTrigger: 'block',
        maxStacks: 5,
        blockHeightPerStack: 0.03,
        jumpPerStack: 0.022,
      },
      visualHints: {
        primaryColor: '#5A8AC4',
        secondaryColor: '#D4ECFF',
      },
    },
    {
      id: 'fuyumi_permafrost_hang',
      name: 'Permafrost Hang',
      primitive: 'slow_block_descent',
      category: 'passive',
      summary: 'Giảm 18% tốc độ rơi trên không khi đang giữ tư thế chắn lưới.',
      description:
        'Giữ thăng bằng trên không lâu hơn để đón chặn cả những cú đập trễ nhịp.',
      params: {
        descentGravityScale: 0.82,
      },
    },
    {
      id: 'fuyumi_ice_foresight',
      name: 'Ice Foresight',
      primitive: 'read_block',
      category: 'passive',
      summary: 'Tăng +18% cửa sổ Perfect Block và +8% bề rộng chắn.',
      description:
        'Đọc ý đồ chuyền hai giúp Fuyumi ít khi nhảy hụt trước các bài đánh giả.',
      params: {
        readBlockTimingMult: 1.18,
        readBlockWidthMult: 1.08,
      },
    },
  ],
  conditionProfile: {
    engagedSensitivity: 0.9,
    workedUpSensitivity: 0.85,
    carelessSensitivity: 0.6,
    discouragedSensitivity: 0.72,
    startingState: 'normal',
    momentumDecayPerRally: 0.08,
  },
  breakthroughs: [
    {
      level: 1,
      statCapBonus: 2,
      characteristicBonusSummary: 'Glacier Bulwark tăng +3.5% chiều cao chắn mỗi tầng.',
      paramOverrides: { blockHeightPerStack: 0.035 },
    },
    {
      level: 2,
      statCapBonus: 4,
      characteristicBonusSummary: 'Permafrost Hang giảm trọng lực rơi khi chắn xuống 0.78x.',
      paramOverrides: { descentGravityScale: 0.78 },
    },
    {
      level: 3,
      statCapBonus: 6,
      characteristicBonusSummary: 'Ice Foresight nâng cửa sổ Perfect Block lên 1.24x.',
      paramOverrides: { readBlockTimingMult: 1.24 },
    },
    {
      level: 4,
      statCapBonus: 8,
      characteristicBonusSummary: 'Glacier Bulwark tích tối đa 6 tầng Chắn.',
      paramOverrides: { maxStacks: 6 },
    },
    {
      level: 5,
      statCapBonus: 10,
      characteristicBonusSummary: 'Pháo đài Băng Hà: mỗi tầng tăng +2.8% Nhảy và +12% bề rộng chắn.',
      paramOverrides: { jumpPerStack: 0.028, readBlockWidthMult: 1.12 },
    },
  ],
  aiHints: {
    preferredAttackTypes: ['quick', 'open'],
    blockEvasionBias: 0.3,
    aggressionBias: 0.56,
    receiveRiskTolerance: 0.58,
  },
};
