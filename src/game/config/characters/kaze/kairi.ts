import type { CharacterKitConfig } from '../types.ts';

// Data-driven Characteristic kit for Kairi (WS, B, 168 cm — Kaze Sports Academy).
export const KAIRI_KIT: CharacterKitConfig = {
  characterId: 'kairi',
  displayName: 'Kairi',
  role: 'WS',
  rarity: 'B',
  heightCm: 168,
  spikeStyle: 'standard',
  characteristics: [
    {
      id: 'kairi_zephyr_flash',
      name: 'Zephyr Flash',
      primitive: 'approach_dash_boost',
      category: 'input_gauge',
      summary: 'Bứt tốc chạy đà (+18% Tốc độ, +7% Nhảy) và cộng tối đa +16% lực theo đà ngang.',
      description:
        'Bước bứt tốc điền kinh giúp Kairi tiếp cận bóng nhanh chóng và chuyển quán tính thành lực đập.',
      triggers: ['onApproachStart'],
      params: {
        boostDurationSec: 0.65,
        speedBonusMult: 1.18,
        jumpBonusMult: 1.07,
        vxScaleAttackMaxBonus: 0.16,
        vxScaleRefSpeed: 370,
      },
      visualHints: {
        primaryColor: '#1FB6AA',
        secondaryColor: '#99FFF6',
        calloutText: 'ZEPHYR FLASH!',
      },
    },
    {
      id: 'kairi_razor_edge',
      name: 'Razor Edge',
      primitive: 'tool_the_block',
      category: 'trigger',
      summary: 'Tăng +24% tỉ lệ đánh sượt mép tay chắn đối thủ (Block Out / Tool).',
      description:
        'Những pha ra tay sớm và dứt khoát dễ khiến hàng chắn đối phương chạm trượt ra biên.',
      triggers: ['onSpikeContact', 'onBlockContact'],
      params: {
        toolChanceBonus: 0.24,
      },
    },
  ],
  conditionProfile: {
    engagedSensitivity: 1.15,
    workedUpSensitivity: 1.15,
    carelessSensitivity: 0.98,
    discouragedSensitivity: 0.9,
    startingState: 'engaged',
    momentumDecayPerRally: 0.15,
  },
  breakthroughs: [
    {
      level: 1,
      statCapBonus: 2,
      characteristicBonusSummary: 'Zephyr Flash tăng tốc độ chạy đà lên 1.21x.',
      paramOverrides: { speedBonusMult: 1.21 },
    },
    {
      level: 2,
      statCapBonus: 4,
      characteristicBonusSummary: 'Razor Edge tăng tỉ lệ đánh sượt chắn lên +28%.',
      paramOverrides: { toolChanceBonus: 0.28 },
    },
    {
      level: 3,
      statCapBonus: 6,
      characteristicBonusSummary: 'Zephyr Flash nâng lực cộng theo đà ngang lên +20%.',
      paramOverrides: { vxScaleAttackMaxBonus: 0.2 },
    },
    {
      level: 4,
      statCapBonus: 7,
      characteristicBonusSummary: 'Kéo dài xung lực chạy đà lên 0.78 giây.',
      paramOverrides: { boostDurationSec: 0.78 },
    },
    {
      level: 5,
      statCapBonus: 9,
      characteristicBonusSummary: 'Tia chớp Kaze: +10% Bật nhảy khi vào đà Zephyr Flash.',
      paramOverrides: { jumpBonusMult: 1.1, toolChanceBonus: 0.32 },
    },
  ],
  aiHints: {
    preferredAttackTypes: ['fast', 'quick', 'open'],
    prefersQuickSet: true,
    blockEvasionBias: 0.65,
    aggressionBias: 0.85,
    receiveRiskTolerance: 0.7,
  },
};
