import type { CharacterKitConfig } from '../types.ts';

// Data-driven Characteristic kit for Akira (WS, S+, 174 cm — Hoshizora National).
export const AKIRA_KIT: CharacterKitConfig = {
  characterId: 'akira',
  displayName: 'Akira',
  role: 'WS',
  rarity: 'S+',
  heightCm: 174,
  spikeStyle: 'power_charge',
  characteristics: [
    {
      id: 'akira_supernova_break',
      name: 'Supernova Break',
      primitive: 'midair_hold_charge',
      category: 'input_gauge',
      summary: 'Giữ ĐẬP trên không (lơ lửng + ngắm điểm rơi). >= 80% nổ Siêu Tân Tinh; thả < 25% thành bỏ nhỏ!',
      description:
        'Giữ ĐẬP trên không để tụ lực tối đa +32% sức mạnh và điều khiển tâm ngắm trên sân đối phương. Nhấn lùi khi đang tụ kích hoạt Orbital Shift nạp nhanh 1.45x; thả sớm dưới 25% biến thành bỏ nhỏ đánh lừa.',
      triggers: ['onSpikeContact'],
      params: {
        chargeDurationSec: 0.56,
        hangGravityScale: 0.58,
        maxPowerBonus: 0.32,
        angleSteepenDeg: 11,
        fullChargeThreshold: 0.8,
        fullChargeBlockBreakBonus: 0.24,
        fullChargeShieldDamageMult: 1.32,
        fullChargePiercePower: 0.88,
        supportsOrbitalShift: true,
        orbitalChargeSpeedMult: 1.45,
        orbitalPiercePower: 0.78,
        showsAimReticle: true,
        feintOnLowRelease: true,
        feintReleaseThreshold: 0.25,
      },
      visualHints: {
        primaryColor: '#FF4F7B',
        secondaryColor: '#FFE885',
        calloutText: 'SUPERNOVA BREAK!',
      },
    },
    {
      id: 'akira_starburst_double',
      name: 'Starburst Double Swing',
      primitive: 'double_swing',
      category: 'input_gauge',
      summary: 'Vung tay lần 2 trên không nếu nhát đầu chưa chạm bóng; đập thấp < 4.0m nhận +16% lực.',
      description:
        'Cho phép chỉnh lại nhịp vung tay trên không sau 0.14s để không bị hàng chắn đánh lừa.',
      triggers: ['onJumpTakeoff', 'onSpikeContact'],
      params: {
        minIntervalSec: 0.14,
        maxAirSwings: 2,
        secondSwingLowPowerBonusMult: 1.16,
        lowContactThresholdMeters: 4.0,
      },
    },
    {
      id: 'akira_astral_clear',
      name: 'Astral Clear',
      primitive: 'high_3rd_ball',
      category: 'passive',
      summary: 'Chạm bóng thứ 3 không phải đập được đưa bổng sâu về cuối sân đối phương.',
      description:
        'Mua thêm thời gian trên không để đội hình Hoshizora kịp tái lập thế trận.',
      triggers: ['onTouchRegistered'],
      params: {
        apexLiftPx: 88,
        minVy: -810,
        flightTimeBonusSec: 0.32,
        deepTargetOffsetFromNet: 410,
        aimShiftPx: 90,
      },
    },
    {
      id: 'akira_eclipse_feint',
      name: 'Eclipse Feint',
      primitive: 'topspin_feint',
      category: 'trigger',
      summary: 'Bỏ nhỏ (kể cả khi thả tụ lực < 25%) mang xoáy cắm +34 rad/s rơi gắt sát lưới.',
      description:
        'Kết hợp hoàn hảo với Supernova Break để trừng phạt hàng chắn bật sớm.',
      triggers: ['onSpikeContact'],
      params: {
        effectiveTopspin: 34,
      },
      visualHints: {
        primaryColor: '#FF85A6',
        secondaryColor: '#FFF3B0',
        calloutText: 'ECLIPSE FEINT!',
      },
    },
    {
      id: 'akira_starlight_trail',
      name: 'Starlight Trail',
      primitive: 'trail_vfx_override',
      category: 'visual',
      summary: 'Đuôi ánh sao hồng-vàng rực sáng khi tung bóng giao.',
      description:
        'Hiệu ứng thị giác đặc trưng của át chủ bài Hoshizora.',
      triggers: ['onServeToss'],
      params: {
        trailVfxId: 'supernova_trail',
        setsZapZapFlag: false,
      },
      visualHints: {
        primaryColor: '#FF4F7B',
        secondaryColor: '#FFE885',
        trailVfxId: 'supernova_trail',
      },
    },
  ],
  conditionProfile: {
    engagedSensitivity: 1.15,
    workedUpSensitivity: 1.25,
    carelessSensitivity: 0.8,
    discouragedSensitivity: 0.72,
    startingState: 'engaged',
    momentumDecayPerRally: 0.1,
    immunities: ['discouraged', 'careless'],
  },
  breakthroughs: [
    {
      level: 1,
      statCapBonus: 3,
      characteristicBonusSummary: 'Supernova Break tụ lực nhanh hơn (0.50s).',
      paramOverrides: { chargeDurationSec: 0.5 },
    },
    {
      level: 2,
      statCapBonus: 6,
      characteristicBonusSummary: 'Tăng lực đập tối đa khi tụ đầy trên không lên +36%.',
      paramOverrides: { maxPowerBonus: 0.36 },
    },
    {
      level: 3,
      statCapBonus: 9,
      characteristicBonusSummary: 'Orbital Shift tăng tốc nạp lên 1.6x và xuyên đỡ trượt mạnh hơn.',
      paramOverrides: { orbitalChargeSpeedMult: 1.6, orbitalPiercePower: 0.88 },
    },
    {
      level: 4,
      statCapBonus: 12,
      characteristicBonusSummary: 'Tụ >= 80% tăng +30% phá chắn và +38% sát thương Khiên.',
      paramOverrides: { fullChargeBlockBreakBonus: 0.3, fullChargeShieldDamageMult: 1.38 },
    },
    {
      level: 5,
      statCapBonus: 15,
      characteristicBonusSummary: 'Siêu Tân Tinh Tuyệt Đối: +40% lực tối đa và cắm góc +14°.',
      paramOverrides: { maxPowerBonus: 0.4, angleSteepenDeg: 14 },
    },
  ],
  aiHints: {
    preferredAttackTypes: ['open', 'pipe', 'fast', 'tip'],
    gaugeStrategy: {
      triggerEtaSec: 0.95,
      minGaugeToJump: 0.65,
      emergencyJumpEtaMarginSec: 0.07,
    },
    blockEvasionBias: 0.72,
    aggressionBias: 0.95,
    receiveRiskTolerance: 0.68,
  },
};
