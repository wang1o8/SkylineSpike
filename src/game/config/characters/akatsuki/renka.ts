import type { CharacterKitConfig } from '../types.ts';

// Data-driven Characteristic kit for Renka (MB, A, 179 cm — Akatsuki Fire).
export const RENKA_KIT: CharacterKitConfig = {
  characterId: 'renka',
  displayName: 'Renka',
  role: 'MB',
  rarity: 'A',
  heightCm: 179,
  spikeStyle: 'standard',
  characteristics: [
    {
      id: 'renka_ember_rampart',
      name: 'Ember Rampart',
      primitive: 'block_heal_shield',
      category: 'trigger',
      summary: 'Mỗi pha chắn chạm bóng hồi phục ngay +15% Khiên Đội cho đồng đội.',
      description:
        'Những pha chắn hừng hực khí thế của Renka tiếp lửa ngay lập tức cho hệ thống phòng thủ đội nhà.',
      triggers: ['onBlockContact'],
      params: {
        mode: 'heal',
        healFraction: 0.15,
        onlyHardBlock: false,
      },
      visualHints: {
        primaryColor: '#D94336',
        secondaryColor: '#FFB37B',
        calloutText: 'EMBER RAMPART!',
      },
    },
    {
      id: 'renka_flame_slide',
      name: 'Flame Slide',
      primitive: 'quick_set_bonus',
      category: 'trigger',
      summary: 'Đánh bóng Quick/Fast ở giữa lưới tăng +15% lực và cắm góc gắt +6°.',
      description:
        'Khả năng bứt vào đập nhanh giữa lưới đầy uy lực không thua kém các chủ công thực thụ.',
      triggers: ['onSpikeContact'],
      params: {
        powerBonusMult: 1.15,
        timingWindowMult: 1.12,
        quickAngleSteepenDeg: 6,
      },
    },
    {
      id: 'renka_magma_wall',
      name: 'Magma Wall',
      primitive: 'solid_blocking',
      category: 'passive',
      summary: 'Tăng +8% chiều cao chắn, +16% lực phản bật và giảm 16% hao tổn Khiên.',
      description:
        'Áp đảo trực diện ở trục giữa lưới với đôi tay chắn cực kỳ chắc chắn.',
      params: {
        blockHeightMult: 1.08,
        blockReboundMult: 1.16,
        blockShieldDamageTakenMult: 0.84,
      },
    },
  ],
  conditionProfile: {
    engagedSensitivity: 1.12,
    workedUpSensitivity: 1.2,
    carelessSensitivity: 0.88,
    discouragedSensitivity: 0.78,
    startingState: 'engaged',
    momentumDecayPerRally: 0.12,
  },
  breakthroughs: [
    {
      level: 1,
      statCapBonus: 2,
      characteristicBonusSummary: 'Ember Rampart hồi +18% Khiên Đội khi chắn chạm bóng.',
      paramOverrides: { healFraction: 0.18 },
    },
    {
      level: 2,
      statCapBonus: 4,
      characteristicBonusSummary: 'Flame Slide tăng lực đánh nhanh giữa lưới lên +18%.',
      paramOverrides: { powerBonusMult: 1.18 },
    },
    {
      level: 3,
      statCapBonus: 6,
      characteristicBonusSummary: 'Magma Wall tăng lực phản bật lên 1.22x.',
      paramOverrides: { blockReboundMult: 1.22 },
    },
    {
      level: 4,
      statCapBonus: 8,
      characteristicBonusSummary: 'Ember Rampart hồi tới +21% Khiên Đội mỗi pha chắn.',
      paramOverrides: { healFraction: 0.21 },
    },
    {
      level: 5,
      statCapBonus: 10,
      characteristicBonusSummary: 'Thiết bích Akatsuki: Flame Slide đạt +22% lực và cắm góc +9°.',
      paramOverrides: { powerBonusMult: 1.22, quickAngleSteepenDeg: 9 },
    },
  ],
  aiHints: {
    preferredAttackTypes: ['quick', 'fast', 'open'],
    prefersQuickSet: true,
    blockEvasionBias: 0.32,
    aggressionBias: 0.84,
    receiveRiskTolerance: 0.65,
  },
};
