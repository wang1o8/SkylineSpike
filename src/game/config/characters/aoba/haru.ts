import type { CharacterKitConfig } from '../types.ts';

// Data-driven Characteristic kit for Haru (S, C, 159 cm — Aoba High).
export const HARU_KIT: CharacterKitConfig = {
  characterId: 'haru',
  displayName: 'Haru',
  role: 'S',
  rarity: 'C',
  heightCm: 159,
  spikeStyle: 'standard',
  characteristics: [
    {
      id: 'haru_clear_breeze',
      name: 'Clear Breeze',
      primitive: 'perfect_defense',
      category: 'passive',
      summary: 'Giảm 28% sai số đỡ bước 1 và nới rộng +16% khung Perfect Receive.',
      description:
        'Xuất thân từ vị trí Libero giúp Haru đón đỡ cực kỳ chắc chắn trước các cú đập mạnh.',
      params: {
        defenseErrorMult: 0.72,
        receiveTimingWindowMult: 1.16,
      },
      visualHints: {
        primaryColor: '#48B8D0',
        secondaryColor: '#C4F5FF',
      },
    },
    {
      id: 'haru_second_wind_toss',
      name: 'Second Wind Toss',
      primitive: 'soft_second_toss',
      category: 'passive',
      summary: 'Giảm 20% sai số khi thực hiện chuyền hai giải vây sau các pha cứu bóng gấp.',
      description:
        'Đưa bóng êm ái lên cao giúp đồng đội có thời gian lấy đà phản công.',
      params: {
        secondTouchErrorMult: 0.8,
      },
    },
  ],
  conditionProfile: {
    engagedSensitivity: 1.0,
    workedUpSensitivity: 0.9,
    carelessSensitivity: 0.75,
    discouragedSensitivity: 0.82,
    startingState: 'normal',
    momentumDecayPerRally: 0.1,
  },
  breakthroughs: [
    {
      level: 1,
      statCapBonus: 2,
      characteristicBonusSummary: 'Clear Breeze giảm 32% sai số đỡ bước 1.',
      paramOverrides: { defenseErrorMult: 0.68 },
    },
    {
      level: 2,
      statCapBonus: 3,
      characteristicBonusSummary: 'Second Wind Toss giảm 24% sai số chuyền giải vây.',
      paramOverrides: { secondTouchErrorMult: 0.76 },
    },
    {
      level: 3,
      statCapBonus: 5,
      characteristicBonusSummary: 'Mở rộng khung Perfect Receive lên 1.2x.',
      paramOverrides: { receiveTimingWindowMult: 1.2 },
    },
    {
      level: 4,
      statCapBonus: 6,
      characteristicBonusSummary: 'Clear Breeze giảm tới 36% sai số đỡ bước 1.',
      paramOverrides: { defenseErrorMult: 0.64 },
    },
    {
      level: 5,
      statCapBonus: 8,
      characteristicBonusSummary: 'Lá chắn hậu phương: khung Perfect Receive đạt 1.24x.',
      paramOverrides: { receiveTimingWindowMult: 1.24, secondTouchErrorMult: 0.72 },
    },
  ],
  aiHints: {
    preferredAttackTypes: ['open', 'tip'],
    setStyleBias: { open: 0.55, fast: 0.25, quick: 0.12, pipe: 0.08 },
    blockEvasionBias: 0.45,
    aggressionBias: 0.45,
    receiveRiskTolerance: 0.82,
  },
};
