import type { CharacterKitConfig } from '../types.ts';

// Data-driven Characteristic kit for Mei (WS, C, 165 cm — Aoba High).
export const MEI_KIT: CharacterKitConfig = {
  characterId: 'mei',
  displayName: 'Mei',
  role: 'WS',
  rarity: 'C',
  heightCm: 165,
  spikeStyle: 'standard',
  characteristics: [
    {
      id: 'mei_sprout_drive',
      name: 'Sprout Drive',
      primitive: 'full_body_spike',
      category: 'input_gauge',
      summary: 'Chạy đà đạt nhịp (>= 58% đà) tăng +14% lực đập, +18% sát thương Khiên và +12% phá chắn.',
      description:
        'Dồn toàn bộ lực chân từ bước chạy đà giúp Mei tung ra những cú đập gọn gàng và ổn định.',
      triggers: ['onSpikeContact'],
      params: {
        minApproachMomentum: 0.58,
        powerBonusMult: 1.14,
        shieldDamageMult: 1.18,
        blockBreakBonus: 0.12,
      },
      visualHints: {
        primaryColor: '#4CC488',
        secondaryColor: '#B8FFD9',
        calloutText: 'SPROUT DRIVE!',
      },
    },
    {
      id: 'mei_steady_strike',
      name: 'Steady Strike',
      primitive: 'low_contact_bonus',
      category: 'passive',
      summary: 'Chạm bóng tầm trung (< 3.7m) nhận thêm +8% lực đập ổn định.',
      description:
        'Giữ vững lực đánh kể cả khi bóng không được chuyền lên quá cao.',
      triggers: ['onSpikeContact'],
      params: {
        maxContactMeters: 3.7,
        powerBonusMult: 1.08,
        skipOnSecondSwing: false,
      },
    },
  ],
  conditionProfile: {
    engagedSensitivity: 1.05,
    workedUpSensitivity: 1.0,
    carelessSensitivity: 0.85,
    discouragedSensitivity: 0.88,
    startingState: 'normal',
    momentumDecayPerRally: 0.12,
  },
  breakthroughs: [
    {
      level: 1,
      statCapBonus: 2,
      characteristicBonusSummary: 'Giảm ngưỡng đà cần thiết cho Sprout Drive xuống 52%.',
      paramOverrides: { minApproachMomentum: 0.52 },
    },
    {
      level: 2,
      statCapBonus: 3,
      characteristicBonusSummary: 'Steady Strike tăng +10% lực đập tầm trung.',
      paramOverrides: { powerBonusMult: 1.1 },
    },
    {
      level: 3,
      statCapBonus: 5,
      characteristicBonusSummary: 'Sprout Drive tăng sát thương Khiên lên +22%.',
      paramOverrides: { shieldDamageMult: 1.22 },
    },
    {
      level: 4,
      statCapBonus: 6,
      characteristicBonusSummary: 'Sprout Drive tăng tỉ lệ phá chắn lên +16%.',
      paramOverrides: { blockBreakBonus: 0.16 },
    },
    {
      level: 5,
      statCapBonus: 8,
      characteristicBonusSummary: 'Đội trưởng Aoba: Sprout Drive đạt +18% lực khi đủ đà.',
      paramOverrides: { powerBonusMult: 1.18 },
    },
  ],
  aiHints: {
    preferredAttackTypes: ['open', 'quick'],
    blockEvasionBias: 0.4,
    aggressionBias: 0.72,
    receiveRiskTolerance: 0.72,
  },
};
