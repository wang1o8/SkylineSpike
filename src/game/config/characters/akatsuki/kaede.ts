import type { CharacterKitConfig } from '../types.ts';

// Data-driven Characteristic kit for Kaede (WS, S, 172 cm — Akatsuki Fire).
export const KAEDE_KIT: CharacterKitConfig = {
  characterId: 'kaede',
  displayName: 'Kaede',
  role: 'WS',
  rarity: 'S',
  heightCm: 172,
  spikeStyle: 'power_charge',
  characteristics: [
    {
      id: 'kaede_solar_flare_serve',
      name: 'Solar Flare Serve',
      primitive: 'serve_hold_charge',
      category: 'input_gauge',
      summary: 'Giữ phím khi tung giao để tụ lực phát bóng: +26% tốc độ, +36% sát thương Khiên và xuyên trượt.',
      description:
        'Nạp hỏa lực hoàng hôn trước khi vung tay phát bóng nhảy; đạt >= 60% sẽ để lại vệt lửa rực sáng.',
      triggers: ['onServeToss'],
      params: {
        chargeDurationSec: 0.82,
        maxServeSpeedBonus: 0.26,
        maxServeShieldDamageBonus: 0.36,
        maxServePiercePower: 0.78,
        trailVfxId: 'solar_flare_trail',
      },
      visualHints: {
        primaryColor: '#F26430',
        secondaryColor: '#FFE066',
        calloutText: 'SOLAR FLARE!',
        trailVfxId: 'solar_flare_trail',
      },
    },
    {
      id: 'kaede_dusk_ignition',
      name: 'Dusk Ignition',
      primitive: 'ground_passive_gauge',
      category: 'input_gauge',
      summary: 'Tự tích nhiệt trên mặt sân (+23%/giây): tăng tối đa +19% lực đập, +10% tốc độ và +22% sát thương Khiên.',
      description:
        'Càng di chuyển tích lũy trên sân lâu, Kaede càng tích tụ hỏa lực; tung cú đập sẽ giải phóng toàn bộ nhiệt năng.',
      triggers: ['onSpikeContact'],
      params: {
        fillRatePerSec: 0.23,
        airDecayPerSec: 0.04,
        consumeOnSpike: true,
        maxAttackBonus: 0.19,
        maxSpeedBonus: 0.1,
        maxPiercePower: 0.68,
        maxShieldDamageBonus: 0.22,
      },
      visualHints: {
        primaryColor: '#FF7844',
        secondaryColor: '#FFF099',
      },
    },
    {
      id: 'kaede_crimson_hammer',
      name: 'Crimson Hammer',
      primitive: 'full_body_spike',
      category: 'input_gauge',
      summary: 'Vào đà đủ mạnh (>= 62%) tăng +16% lực đập, +24% sát thương Khiên và +14% phá chắn.',
      description:
        'Kết hợp bước chạy đà hừng hực khí thế để giáng búa tạ xuống phần sân đối thủ.',
      triggers: ['onSpikeContact'],
      params: {
        minApproachMomentum: 0.62,
        powerBonusMult: 1.16,
        shieldDamageMult: 1.24,
        blockBreakBonus: 0.14,
      },
    },
  ],
  conditionProfile: {
    engagedSensitivity: 1.25,
    workedUpSensitivity: 1.32,
    carelessSensitivity: 0.96,
    discouragedSensitivity: 0.8,
    startingState: 'engaged',
    momentumDecayPerRally: 0.14,
  },
  breakthroughs: [
    {
      level: 1,
      statCapBonus: 3,
      characteristicBonusSummary: 'Solar Flare Serve tụ lực nhanh hơn (0.72s).',
      paramOverrides: { chargeDurationSec: 0.72 },
    },
    {
      level: 2,
      statCapBonus: 5,
      characteristicBonusSummary: 'Dusk Ignition tích nhiệt nhanh hơn (+27%/giây).',
      paramOverrides: { fillRatePerSec: 0.27 },
    },
    {
      level: 3,
      statCapBonus: 8,
      characteristicBonusSummary: 'Solar Flare Serve tăng tối đa +32% tốc độ giao bóng.',
      paramOverrides: { maxServeSpeedBonus: 0.32 },
    },
    {
      level: 4,
      statCapBonus: 10,
      characteristicBonusSummary: 'Dusk Ignition tăng tối đa +24% lực đập khi đầy bình.',
      paramOverrides: { maxAttackBonus: 0.24 },
    },
    {
      level: 5,
      statCapBonus: 12,
      characteristicBonusSummary: 'Hỏa cầu Akatsuki: phát bóng tụ lực gây tới +45% sát thương Khiên.',
      paramOverrides: { maxServeShieldDamageBonus: 0.45, powerBonusMult: 1.2 },
    },
  ],
  aiHints: {
    preferredAttackTypes: ['open', 'pipe', 'fast'],
    servePreference: 'power',
    blockEvasionBias: 0.45,
    aggressionBias: 0.94,
    receiveRiskTolerance: 0.66,
  },
};
