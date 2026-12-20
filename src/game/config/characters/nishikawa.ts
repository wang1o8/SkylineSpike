import { NISHIKAWA_CONFIG } from '../nishikawa.ts';
import type { CharacterKitConfig } from './types';

// Full data-driven kit for Nishikawa (WS, S+, 188 cm).
// All 7 signature abilities are expressed strictly via reusable Characteristic primitives
// so both offline VolleyballEngine and online AuthoritativeVolleyballSim execute identical logic
// with zero hard-coded character ID / spikeStyle branches.

export const NISHIKAWA_KIT: CharacterKitConfig = {
  characterId: NISHIKAWA_CONFIG.id,
  displayName: 'Nishikawa',
  role: 'WS',
  rarity: 'S+',
  heightCm: NISHIKAWA_CONFIG.heightCm,
  spikeStyle: 'energize',
  characteristics: [
    {
      id: 'nishikawa_energize',
      name: 'Energize',
      primitive: 'energize_approach',
      category: 'input_gauge',
      summary: 'Chạy đà nạp thanh điện năng (0→1 trong 1.2s) để bật nhảy cao tới 1.25x.',
      description:
        'Nhấn SPIKE lần 1 để lấy đà và nạp thanh Energize Gauge; nhấn lần 2 để bật nhảy với chiều cao tỉ lệ theo Gauge.',
      triggers: ['onApproachStart', 'onJumpTakeoff'],
      params: {
        chargeDurationSec: NISHIKAWA_CONFIG.energize.chargeDurationSec,
        minJumpHeightMult: NISHIKAWA_CONFIG.energize.minJumpHeightMult,
        maxJumpHeightMult: NISHIKAWA_CONFIG.energize.maxJumpHeightMult,
        approachSpeedMult: NISHIKAWA_CONFIG.energize.approachSpeedMult,
        maxEffectiveJumpVel: NISHIKAWA_CONFIG.energize.maxEffectiveJumpVel,
        maxHoldAtFullSec: NISHIKAWA_CONFIG.energize.maxHoldAtFullSec,
        aiChargeTriggerEtaSec: NISHIKAWA_CONFIG.energize.aiChargeTriggerEtaSec,
        aiMinGaugeToJump: NISHIKAWA_CONFIG.energize.aiMinGaugeToJump,
        aiEmergencyJumpEtaMarginSec: NISHIKAWA_CONFIG.energize.aiEmergencyJumpEtaMarginSec,
        auraFloor: 0.45,
      },
      visualHints: {
        primaryColor: NISHIKAWA_CONFIG.visuals.auraPrimary,
        secondaryColor: NISHIKAWA_CONFIG.visuals.auraCyanSpark,
      },
    },
    {
      id: 'nishikawa_thunder_spike',
      name: 'Thunder Spike',
      primitive: 'height_threshold_spike',
      category: 'trigger',
      summary: 'Đập ở Contact Point >= 4.0m kích hoạt cú đập sấm sét +25% lực, tăng xoáy & Sliding Pierce.',
      description:
        'Bóng sấm sét xuyên phá tay chắn và làm trượt nhịp đỡ trượt/đỡ bước 1 của đối thủ.',
      triggers: ['onSpikeContact', 'onBlockContact', 'onDiveSave'],
      params: {
        minContactMeters: NISHIKAWA_CONFIG.contactPoint.thunderThresholdMeters,
        powerBonusMult: NISHIKAWA_CONFIG.thunderSpike.powerBonusMult,
        spinMult: NISHIKAWA_CONFIG.thunderSpike.spinMult,
        spinBonus: NISHIKAWA_CONFIG.thunderSpike.spinBonus,
        slidingPiercePower: NISHIKAWA_CONFIG.thunderSpike.slidingPiercePower,
        marksThunderSpike: true,
      },
      visualHints: {
        primaryColor: NISHIKAWA_CONFIG.visuals.auraPrimary,
        secondaryColor: NISHIKAWA_CONFIG.visuals.auraSecondary,
        calloutText: 'THUNDER SPIKE!',
      },
    },
    {
      id: 'nishikawa_double_spike',
      name: 'Double Spike',
      primitive: 'double_swing',
      category: 'input_gauge',
      summary: 'Vung tay lần 2 trên không nếu lần 1 hụt; đập thấp (< 4.0m) ở lần 2 tăng +15% lực.',
      description: 'Cho phép chỉnh nhịp trên không với hồi 0.15s giữa 2 lần vung tay.',
      triggers: ['onJumpTakeoff', 'onSpikeContact'],
      params: {
        minIntervalSec: NISHIKAWA_CONFIG.doubleSpike.minIntervalSec,
        maxAirSwings: NISHIKAWA_CONFIG.doubleSpike.maxAirSwings,
        secondSwingLowPowerBonusMult: NISHIKAWA_CONFIG.doubleSpike.secondSwingLowPowerBonusMult,
        lowContactThresholdMeters: NISHIKAWA_CONFIG.contactPoint.thunderThresholdMeters,
      },
    },
    {
      id: 'nishikawa_high_third_ball',
      name: 'High 3rd Ball Play',
      primitive: 'high_3rd_ball',
      category: 'passive',
      summary: 'Bóng chạm 3 không phải đập được đưa bổng sâu về cuối sân đối phương.',
      description: 'Kéo dài thời gian rơi bóng giúp đội hình kịp tái lập phòng thủ.',
      triggers: ['onTouchRegistered'],
      params: {
        apexLiftPx: NISHIKAWA_CONFIG.highThirdBall.apexLiftPx,
        minVy: NISHIKAWA_CONFIG.highThirdBall.minVy,
        flightTimeBonusSec: NISHIKAWA_CONFIG.highThirdBall.flightTimeBonusSec,
        deepTargetOffsetFromNet: NISHIKAWA_CONFIG.highThirdBall.deepTargetOffsetFromNet,
        aimShiftPx: NISHIKAWA_CONFIG.highThirdBall.aimShiftPx,
      },
    },
    {
      id: 'nishikawa_zap_zap_trail',
      name: 'Zap Zap Trail',
      primitive: 'trail_vfx_override',
      category: 'visual',
      summary: 'Đuôi tia sét vàng-xanh đặc trưng khi tung bóng phát.',
      description: 'Hiệu ứng thị giác riêng biệt khi phát bóng, không thay đổi quỹ đạo tung.',
      triggers: ['onServeToss'],
      params: {
        trailVfxId: 'zap_zap_trail',
        setsZapZapFlag: true,
        sparkCount: NISHIKAWA_CONFIG.zapZapTrail.sparkCount,
      },
      visualHints: {
        primaryColor: NISHIKAWA_CONFIG.zapZapTrail.primaryColor,
        secondaryColor: NISHIKAWA_CONFIG.zapZapTrail.secondaryColor,
        trailVfxId: 'zap_zap_trail',
      },
    },
    {
      id: 'nishikawa_topspin_feint',
      name: 'Topspin Feint',
      primitive: 'topspin_feint',
      category: 'trigger',
      summary: 'Bỏ nhỏ tạo xoáy cắm +260% rơi gắt ngay sau lưới.',
      description: 'Đảo xoáy ngược của bỏ nhỏ thành topspin mạnh gây bất ngờ cho hàng trước.',
      triggers: ['onSpikeContact'],
      params: {
        baseSpinMagnitude: NISHIKAWA_CONFIG.topspinFeint.baseSpinMagnitude,
        spinBonusPercent: NISHIKAWA_CONFIG.topspinFeint.spinBonusPercent,
        effectiveTopspin: NISHIKAWA_CONFIG.topspinFeint.effectiveTopspin,
      },
      visualHints: {
        primaryColor: NISHIKAWA_CONFIG.topspinFeint.vortexColor,
        secondaryColor: NISHIKAWA_CONFIG.topspinFeint.vortexAccent,
        calloutText: 'TOPSPIN FEINT!',
      },
    },
    {
      id: 'nishikawa_spark',
      name: 'Spark',
      primitive: 'low_contact_bonus',
      category: 'passive',
      summary: 'Đập bóng ở Contact Point < 4.0m nhận +10% lực đập.',
      description: 'Tăng ổn định sức mạnh cho các pha đập tầm trung và bóng thấp.',
      triggers: ['onSpikeContact'],
      minBreakthroughLevel: 0,
      params: {
        maxContactMeters: NISHIKAWA_CONFIG.contactPoint.thunderThresholdMeters,
        powerBonusMult: NISHIKAWA_CONFIG.spark.powerBonusMult,
        skipOnSecondSwing: true,
      },
    },
  ],
  conditionProfile: {
    engagedSensitivity: 1.15,
    workedUpSensitivity: 1.25,
    carelessSensitivity: 0.85,
    discouragedSensitivity: 0.78,
    startingState: 'engaged',
    momentumDecayPerRally: 0.12,
  },
  breakthroughs: [
    {
      level: 1,
      statCapBonus: 3,
      characteristicBonusSummary: 'Energize nạp nhanh hơn 6%; mở trần chỉ số +3.',
      paramOverrides: { chargeDurationSec: 1.13 },
    },
    {
      level: 2,
      statCapBonus: 6,
      characteristicBonusSummary: 'Spark tăng lực +12% khi Contact Point < 4.0m.',
      paramOverrides: { sparkPowerBonusMult: 1.12 },
    },
    {
      level: 3,
      statCapBonus: 9,
      characteristicBonusSummary: 'Thunder Spike tăng lực +28% và tăng cường Sliding Pierce.',
      paramOverrides: { thunderPowerBonusMult: 1.28, slidingPiercePower: 1.15 },
    },
    {
      level: 4,
      statCapBonus: 12,
      characteristicBonusSummary: 'Double Spike hồi nhanh hơn (0.12s) và +18% lực lần 2.',
      paramOverrides: { doubleSpikeIntervalSec: 0.12, secondSwingLowPowerBonusMult: 1.18 },
    },
    {
      level: 5,
      statCapBonus: 15,
      characteristicBonusSummary: 'Đỉnh cao S+: Energize tối đa 1.28x chiều cao nhảy và xuyên chắn mạnh hơn.',
      paramOverrides: { maxJumpHeightMult: 1.28, slidingPiercePower: 1.3 },
    },
  ],
  aiHints: {
    preferredAttackTypes: ['open', 'pipe', 'fast'],
    gaugeStrategy: {
      triggerEtaSec: NISHIKAWA_CONFIG.energize.aiChargeTriggerEtaSec,
      minGaugeToJump: NISHIKAWA_CONFIG.energize.aiMinGaugeToJump,
      emergencyJumpEtaMarginSec: NISHIKAWA_CONFIG.energize.aiEmergencyJumpEtaMarginSec,
    },
    blockEvasionBias: 0.45,
    aggressionBias: 0.92,
    receiveRiskTolerance: 0.65,
  },
  tuningConstants: NISHIKAWA_CONFIG as unknown as Record<string, unknown>,
};
