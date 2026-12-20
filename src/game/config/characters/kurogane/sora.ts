import type { CharacterKitConfig } from '../types.ts';

// Data-driven Characteristic kit for Sora (WS, S, 171 cm — Kurogane Academy).
export const SORA_KIT: CharacterKitConfig = {
  characterId: 'sora',
  displayName: 'Sora',
  role: 'WS',
  rarity: 'S',
  heightCm: 171,
  spikeStyle: 'power_charge',
  characteristics: [
    {
      id: 'sora_scarlet_meteor',
      name: 'Scarlet Meteor',
      primitive: 'midair_hold_charge',
      category: 'input_gauge',
      summary: 'Giữ ĐẬP trên không để tụ lực tới +24% sức mạnh và cắm góc gắt +10°.',
      description:
        'Làm chậm rơi trên không trong lúc gồng lực; nạp >= 80% giúp tăng sát thương khiên và xuyên đỡ trượt.',
      triggers: ['onSpikeContact'],
      params: {
        chargeDurationSec: 0.58,
        hangGravityScale: 0.64,
        maxPowerBonus: 0.24,
        angleSteepenDeg: 10,
        fullChargeThreshold: 0.8,
        fullChargeBlockBreakBonus: 0.16,
        fullChargeShieldDamageMult: 1.22,
        fullChargePiercePower: 0.72,
      },
      visualHints: {
        primaryColor: '#D63858',
        secondaryColor: '#FF9EAB',
        calloutText: 'SCARLET METEOR!',
      },
    },
    {
      id: 'sora_comet_descent',
      name: 'Comet Descent',
      primitive: 'height_threshold_spike',
      category: 'trigger',
      summary: 'Chạm bóng >= 3.85m gây +35% sát thương Khiên Đội và +14% lực đập.',
      description:
        'Những pha dứt điểm tầm cao của Sora ép nặng lực lên hệ thống phòng thủ và dễ làm trượt bước một đối thủ.',
      triggers: ['onSpikeContact', 'onBlockContact'],
      params: {
        minContactMeters: 3.85,
        powerBonusMult: 1.14,
        spinMult: 1.22,
        spinBonus: 20,
        shieldDamageMult: 1.35,
        slidingPiercePower: 0.82,
        marksThunderSpike: false,
      },
      visualHints: {
        primaryColor: '#B8334E',
        secondaryColor: '#FFD0D8',
        calloutText: 'COMET DESCENT!',
      },
    },
    {
      id: 'sora_crimson_cross',
      name: 'Crimson Cross',
      primitive: 'directional_cut_spike',
      category: 'input_gauge',
      summary: 'Giữ trái/phải khi đập để tăng +20 xoáy cắt và +9% uy lực chéo sân.',
      description:
        'Điều hướng cổ tay cắt chéo đánh sượt mép chắn đối phương.',
      params: {
        cutSpinBonus: 20,
        cutPowerMult: 1.09,
      },
    },
  ],
  conditionProfile: {
    engagedSensitivity: 1.15,
    workedUpSensitivity: 1.3,
    carelessSensitivity: 0.9,
    discouragedSensitivity: 0.75,
    startingState: 'engaged',
    momentumDecayPerRally: 0.12,
    immunities: ['discouraged', 'careless'],
  },
  breakthroughs: [
    {
      level: 1,
      statCapBonus: 3,
      characteristicBonusSummary: 'Scarlet Meteor tụ lực nhanh hơn (0.52s).',
      paramOverrides: { chargeDurationSec: 0.52 },
    },
    {
      level: 2,
      statCapBonus: 5,
      characteristicBonusSummary: 'Crimson Cross tăng +12% uy lực chéo sân.',
      paramOverrides: { cutPowerMult: 1.12 },
    },
    {
      level: 3,
      statCapBonus: 8,
      characteristicBonusSummary: 'Comet Descent hạ ngưỡng chạm xuống 3.78m và +42% sát thương Khiên.',
      paramOverrides: { minContactMeters: 3.78, shieldDamageMult: 1.42 },
    },
    {
      level: 4,
      statCapBonus: 10,
      characteristicBonusSummary: 'Scarlet Meteor tăng tối đa +28% lực đập trên không.',
      paramOverrides: { maxPowerBonus: 0.28 },
    },
    {
      level: 5,
      statCapBonus: 12,
      characteristicBonusSummary: 'Nữ hoàng Kurogane: tăng góc cắm +13°, phá chắn +22% và xuyên lưới Sliding Pierce 0.96.',
      paramOverrides: {
        angleSteepenDeg: 13,
        fullChargeBlockBreakBonus: 0.22,
        slidingPiercePower: 0.96,
      },
    },
  ],
  aiHints: {
    preferredAttackTypes: ['open', 'pipe', 'fast'],
    gaugeStrategy: {
      triggerEtaSec: 0.9,
      minGaugeToJump: 0.6,
      emergencyJumpEtaMarginSec: 0.08,
    },
    blockEvasionBias: 0.5,
    aggressionBias: 0.92,
    receiveRiskTolerance: 0.62,
  },
};
