import type { CharacterKitConfig } from '../types.ts';

// Data-driven Characteristic kit for Sena (S, B, 160 cm — Kaze Sports Academy).
export const SENA_KIT: CharacterKitConfig = {
  characterId: 'sena',
  displayName: 'Sena',
  role: 'S',
  rarity: 'B',
  heightCm: 160,
  spikeStyle: 'standard',
  characteristics: [
    {
      id: 'sena_tailwind_rhythm',
      name: 'Tailwind Rhythm',
      primitive: 'quick_set_bonus',
      category: 'trigger',
      summary: 'Chuyền Quick/Fast cấp buff tốc độ 3.0s và giảm 12% STA cú đập cho đồng đội.',
      description:
        'Những đường chuyền nhanh bất ngờ làm hàng chắn đối phương bị lỡ nhịp theo bóng.',
      triggers: ['onTouchRegistered'],
      params: {
        teammateBuffDurationSec: 3.0,
        teammateSpikeStaminaMult: 0.88,
        timingWindowMult: 1.13,
      },
      visualHints: {
        primaryColor: '#36C2CF',
        secondaryColor: '#C2FCFF',
      },
    },
    {
      id: 'sena_trickster_dump',
      name: 'Trickster Dump',
      primitive: 'setter_dump_gap',
      category: 'trigger',
      summary: 'Tự đẩy bóng bước 2 tốc độ cao (+15% lực) khi lưới đối phương hở > 140 px.',
      description:
        'Sena rất nhạy bén trong các pha đánh lừa chuyền hai, đẩy thẳng vào khoảng trống cận lưới.',
      triggers: ['onSpikeContact'],
      params: {
        dumpSpeedMult: 1.15,
        minBlockerGapPx: 140,
      },
    },
  ],
  conditionProfile: {
    engagedSensitivity: 1.15,
    workedUpSensitivity: 1.05,
    carelessSensitivity: 0.92,
    discouragedSensitivity: 0.85,
    startingState: 'normal',
    momentumDecayPerRally: 0.12,
  },
  breakthroughs: [
    {
      level: 1,
      statCapBonus: 2,
      characteristicBonusSummary: 'Tailwind Rhythm giảm STA cú đập đồng đội còn 84%.',
      paramOverrides: { teammateSpikeStaminaMult: 0.84 },
    },
    {
      level: 2,
      statCapBonus: 4,
      characteristicBonusSummary: 'Trickster Dump tăng lực đẩy bóng hai lên +18%.',
      paramOverrides: { dumpSpeedMult: 1.18 },
    },
    {
      level: 3,
      statCapBonus: 6,
      characteristicBonusSummary: 'Tailwind Rhythm kéo dài buff đồng đội lên 3.6 giây.',
      paramOverrides: { teammateBuffDurationSec: 3.6 },
    },
    {
      level: 4,
      statCapBonus: 7,
      characteristicBonusSummary: 'Mở rộng ngưỡng nhận diện khoảng trống chắn xuống 125 px.',
      paramOverrides: { minBlockerGapPx: 125 },
    },
    {
      level: 5,
      statCapBonus: 9,
      characteristicBonusSummary: 'Nhịp điệu Kaze: nới rộng cửa sổ Perfect lên 1.2x.',
      paramOverrides: { timingWindowMult: 1.2, dumpSpeedMult: 1.22 },
    },
  ],
  aiHints: {
    preferredAttackTypes: ['tip', 'quick', 'fast'],
    setStyleBias: { quick: 0.5, fast: 0.34, open: 0.1, pipe: 0.06 },
    prefersQuickSet: true,
    dumpOnGap: true,
    blockEvasionBias: 0.62,
    aggressionBias: 0.7,
    receiveRiskTolerance: 0.72,
  },
};
