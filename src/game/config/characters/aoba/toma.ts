import type { CharacterKitConfig } from '../types.ts';

// Data-driven Characteristic kit for Toma (MB, C, 177 cm — Aoba High).
export const TOMA_KIT: CharacterKitConfig = {
  characterId: 'toma',
  displayName: 'Toma',
  role: 'MB',
  rarity: 'C',
  heightCm: 177,
  spikeStyle: 'standard',
  characteristics: [
    {
      id: 'toma_cedar_guard',
      name: 'Cedar Guard',
      primitive: 'solid_blocking',
      category: 'passive',
      summary: 'Tăng +10% chiều cao chắn, +14% lực phản bật và giảm 18% hao tổn Khiên khi chắn.',
      description:
        'Giữ chắc khung tay chắn cơ bản để ngăn chặn các pha đánh nhanh trực diện.',
      params: {
        blockHeightMult: 1.1,
        blockReboundMult: 1.14,
        blockShieldDamageTakenMult: 0.82,
      },
      visualHints: {
        primaryColor: '#3A8F6B',
        secondaryColor: '#A2F0C9',
      },
    },
    {
      id: 'toma_pine_cushion',
      name: 'Pine Cushion',
      primitive: 'one_touch_soft_lift',
      category: 'passive',
      summary: 'Chắn chạm nhẹ (Soft Block) giảm 20% vận tốc bật để đồng đội dễ đỡ phản công.',
      description:
        'Chủ động ngửa cổ tay làm bóng dựng bổng nhẹ về phía sân nhà.',
      params: {
        softLiftReboundMult: 0.8,
      },
    },
  ],
  conditionProfile: {
    engagedSensitivity: 0.95,
    workedUpSensitivity: 0.9,
    carelessSensitivity: 0.78,
    discouragedSensitivity: 0.85,
    startingState: 'normal',
    momentumDecayPerRally: 0.1,
  },
  breakthroughs: [
    {
      level: 1,
      statCapBonus: 2,
      characteristicBonusSummary: 'Cedar Guard tăng chiều cao chắn lên 1.13x.',
      paramOverrides: { blockHeightMult: 1.13 },
    },
    {
      level: 2,
      statCapBonus: 3,
      characteristicBonusSummary: 'Pine Cushion giảm thêm vận tốc bóng sau Soft Block (0.76x).',
      paramOverrides: { softLiftReboundMult: 0.76 },
    },
    {
      level: 3,
      statCapBonus: 5,
      characteristicBonusSummary: 'Cedar Guard tăng lực phản bật lên 1.18x.',
      paramOverrides: { blockReboundMult: 1.18 },
    },
    {
      level: 4,
      statCapBonus: 6,
      characteristicBonusSummary: 'Giảm hao tổn Khiên Đội khi chắn xuống còn 76%.',
      paramOverrides: { blockShieldDamageTakenMult: 0.76 },
    },
    {
      level: 5,
      statCapBonus: 8,
      characteristicBonusSummary: 'Tán Tùng kiên cố: chiều cao chắn 1.16x và lực phản bật 1.22x.',
      paramOverrides: { blockHeightMult: 1.16, blockReboundMult: 1.22 },
    },
  ],
  aiHints: {
    preferredAttackTypes: ['quick', 'open'],
    blockEvasionBias: 0.35,
    aggressionBias: 0.56,
    receiveRiskTolerance: 0.64,
  },
};
