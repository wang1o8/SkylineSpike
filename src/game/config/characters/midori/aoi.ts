import type { CharacterKitConfig } from '../types.ts';

// Data-driven Characteristic kit for Aoi (WS, S, 167 cm — Midori Wind Club).
export const AOI_KIT: CharacterKitConfig = {
  characterId: 'aoi',
  displayName: 'Aoi',
  role: 'WS',
  rarity: 'S',
  heightCm: 167,
  spikeStyle: 'standard',
  characteristics: [
    {
      id: 'aoi_emerald_burst',
      name: 'Emerald Burst',
      primitive: 'approach_dash_boost',
      category: 'input_gauge',
      summary: 'Bứt tốc chạy đà (+20% Tốc độ, +8% Nhảy) và chuyển hóa vận tốc ngang thành +22% lực đập.',
      description:
        'Tốc độ di chuyển ngang (vx) càng lớn tại thời điểm vung tay trên không, cú đập biên càng tăng mạnh uy lực.',
      triggers: ['onApproachStart'],
      params: {
        boostDurationSec: 0.7,
        speedBonusMult: 1.2,
        jumpBonusMult: 1.08,
        vxScaleAttackMaxBonus: 0.22,
        vxScaleRefSpeed: 360,
      },
      visualHints: {
        primaryColor: '#2E9E76',
        secondaryColor: '#9CF5D1',
        calloutText: 'EMERALD BURST!',
      },
    },
    {
      id: 'aoi_gale_cut',
      name: 'Gale Cut',
      primitive: 'directional_cut_spike',
      category: 'input_gauge',
      summary: 'Điều hướng trái/phải khi đập để cộng +22 xoáy cắt và +11% lực xé góc.',
      description:
        'Kỹ thuật bẻ cổ tay siêu nhanh ở cuối pha bay giúp bóng lao chéo vào góc chết.',
      params: {
        cutSpinBonus: 22,
        cutPowerMult: 1.11,
      },
    },
    {
      id: 'aoi_wind_feint',
      name: 'Wind Feint',
      primitive: 'deep_feint',
      category: 'trigger',
      summary: 'Bỏ nhỏ lướt gió đẩy sâu 6.5m–8.0m vượt qua phụ công đối thủ.',
      description:
        'Biến pha hãm đà bất ngờ thành cú đẩy bóng sâu về góc cuối sân (6.5m–8.0m).',
      triggers: ['onSpikeContact'],
      params: {
        extraDepthPx: 295,
      },
    },
  ],
  conditionProfile: {
    engagedSensitivity: 1.2,
    workedUpSensitivity: 1.18,
    carelessSensitivity: 0.92,
    discouragedSensitivity: 0.85,
    startingState: 'engaged',
    momentumDecayPerRally: 0.14,
  },
  breakthroughs: [
    {
      level: 1,
      statCapBonus: 3,
      characteristicBonusSummary: 'Emerald Burst tăng vận tốc chạy đà lên 1.24x.',
      paramOverrides: { speedBonusMult: 1.24 },
    },
    {
      level: 2,
      statCapBonus: 5,
      characteristicBonusSummary: 'Wind Feint đẩy bóng sâu thêm +325 px (cuối sân).',
      paramOverrides: { extraDepthPx: 325 },
    },
    {
      level: 3,
      statCapBonus: 8,
      characteristicBonusSummary: 'Gale Cut tăng lực cắt góc lên +14%.',
      paramOverrides: { cutPowerMult: 1.14 },
    },
    {
      level: 4,
      statCapBonus: 10,
      characteristicBonusSummary: 'Emerald Burst nâng ngưỡng lực cộng theo tốc độ ngang lên +27%.',
      paramOverrides: { vxScaleAttackMaxBonus: 0.27 },
    },
    {
      level: 5,
      statCapBonus: 12,
      characteristicBonusSummary: 'Cơn lốc Midori: kéo dài xung lực chạy đà lên 0.85s và +11% Nhảy.',
      paramOverrides: { boostDurationSec: 0.85, jumpBonusMult: 1.11 },
    },
  ],
  aiHints: {
    preferredAttackTypes: ['fast', 'quick', 'open'],
    prefersQuickSet: true,
    blockEvasionBias: 0.58,
    aggressionBias: 0.88,
    receiveRiskTolerance: 0.72,
  },
};
