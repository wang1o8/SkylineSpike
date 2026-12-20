import type { CharacterKitConfig } from '../types.ts';

// Data-driven Characteristic kit for Tsubaki (S, B, 165 cm — Shirayuki Girls).
export const TSUBAKI_KIT: CharacterKitConfig = {
  characterId: 'tsubaki',
  displayName: 'Tsubaki',
  role: 'S',
  rarity: 'B',
  heightCm: 165,
  spikeStyle: 'standard',
  characteristics: [
    {
      id: 'tsubaki_snowdrop_float',
      name: 'Snowdrop Float',
      primitive: 'target_float_serve',
      category: 'input_gauge',
      summary: 'Điều chỉnh điểm rơi phát bóng trái/phải và tăng +38% độ lắc Float Serve.',
      description:
        'Giữ phím điều hướng trước khi phát để nhắm vào góc yếu của đội bạn với quỹ đạo rung lắc khó đoán.',
      triggers: ['onServeToss'],
      params: {
        floatMult: 1.38,
      },
      visualHints: {
        primaryColor: '#909CE8',
        secondaryColor: '#E5E8FF',
        calloutText: 'SNOWDROP FLOAT!',
      },
    },
    {
      id: 'tsubaki_mirage_spin',
      name: 'Mirage Spin',
      primitive: 'hybrid_floater_serve',
      category: 'input_gauge',
      summary: 'Pha trộn lực phát (+9% tốc độ) kèm +28% độ nhiễu rung lắc trên không.',
      description:
        'Tung bóng như phát xoáy mạnh nhưng chạm lòng bàn tay phẳng khiến bóng đổi hướng đột ngột.',
      triggers: ['onServeToss'],
      params: {
        floatMult: 1.28,
        speedMult: 1.09,
      },
    },
    {
      id: 'tsubaki_frost_precision',
      name: 'Frost Precision',
      primitive: 'far_stable_toss',
      category: 'passive',
      summary: 'Chuyền từ xa vẫn ổn định, tăng +12% khung căn nhịp cho chủ công.',
      description:
        'Giữ phong độ chuyền hai lạnh lùng ngay cả sau khi bước một đi lệch tâm.',
      params: {
        farTossStabilityMult: 1.12,
      },
    },
  ],
  conditionProfile: {
    engagedSensitivity: 0.95,
    workedUpSensitivity: 0.88,
    carelessSensitivity: 0.68,
    discouragedSensitivity: 0.78,
    startingState: 'normal',
    momentumDecayPerRally: 0.1,
  },
  breakthroughs: [
    {
      level: 1,
      statCapBonus: 2,
      characteristicBonusSummary: 'Snowdrop Float tăng độ lắc phát bóng lên 1.44x.',
      paramOverrides: { floatMult: 1.44 },
    },
    {
      level: 2,
      statCapBonus: 4,
      characteristicBonusSummary: 'Mirage Spin tăng tốc độ phát bóng lên 1.13x.',
      paramOverrides: { speedMult: 1.13 },
    },
    {
      level: 3,
      statCapBonus: 6,
      characteristicBonusSummary: 'Frost Precision tăng ổn định chuyền xa lên 1.16x.',
      paramOverrides: { farTossStabilityMult: 1.16 },
    },
    {
      level: 4,
      statCapBonus: 7,
      characteristicBonusSummary: 'Snowdrop Float đạt độ lắc 1.50x.',
      paramOverrides: { floatMult: 1.5 },
    },
    {
      level: 5,
      statCapBonus: 9,
      characteristicBonusSummary: 'Hoa tuyết Shirayuki: Mirage Spin đạt +16% tốc độ phát bóng.',
      paramOverrides: { speedMult: 1.16, farTossStabilityMult: 1.2 },
    },
  ],
  aiHints: {
    preferredAttackTypes: ['open', 'tip'],
    servePreference: 'hybrid_float',
    setStyleBias: { open: 0.4, fast: 0.3, pipe: 0.2, quick: 0.1 },
    blockEvasionBias: 0.55,
    aggressionBias: 0.52,
    receiveRiskTolerance: 0.65,
  },
};
