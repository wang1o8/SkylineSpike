import type { CharacterKitConfig } from '../types.ts';

// Data-driven Characteristic kit for NC_Nhan (WS, SS, 170 cm — #36 Multiverse).
// All 8 signature abilities are expressed strictly via reusable Characteristic primitives
// so both offline VolleyballEngine and online AuthoritativeVolleyballSim execute identical logic.

export const NC_NHAN_KIT: CharacterKitConfig = {
  characterId: 'nc_nhan',
  displayName: 'NC_Nhan',
  role: 'WS',
  rarity: 'SS',
  heightCm: 170,
  spikeStyle: 'energize',
  characteristics: [
    {
      id: 'phantom_gust',
      name: 'Phantom Gust',
      primitive: 'gust_approach',
      category: 'input_gauge',
      summary: 'Giữ nút Đập dưới đất lướt nhanh về điểm đón bóng X tối ưu, nạp Gauge theo tốc độ; nhả nút bật nhảy đỉnh cao và chuyển Speed → Attack Bonus.',
      description:
        'Bù đắp hoàn toàn chiều cao 170 cm để dễ dàng chạm ngưỡng 4.0m Contact Point và bùng nổ lực đập theo vận tốc lướt.',
      triggers: ['onApproachStart', 'onJumpTakeoff', 'onSpikeContact'],
      params: {
        chargeDurationSec: 0.72,
        minJumpHeightMult: 1.08,
        maxJumpHeightMult: 1.34,
        approachSpeedMult: 1.28,
        maxEffectiveJumpVel: 1280,
        speedToAttackRatio: 0.24,
        maxHoldAtFullSec: 0.95,
        aiChargeTriggerEtaSec: 1.35,
        aiMinGaugeToJump: 0.58,
        aiEmergencyJumpEtaMarginSec: 0.06,
        auraFloor: 0.5,
      },
      visualHints: {
        primaryColor: '#E11D48',
        secondaryColor: '#FBBF24',
        calloutText: 'PHANTOM GUST!',
      },
    },
    {
      id: 'silent_pressure',
      name: 'Silent Pressure',
      primitive: 'jump_pressure_slow',
      category: 'trigger',
      summary: 'Khi bật nhảy từ Phantom Gust, áp chế tinh thần làm chậm đối thủ trên sân (-22% tốc độ di chuyển trong 0.65s).',
      description:
        'Sóng áp lực đỏ-đen tỏa ra tại khoảnh khắc giậm nhảy khiến hàng chắn và hàng thủ đối phương lỡ nhịp di chuyển.',
      triggers: ['onJumpTakeoff'],
      params: {
        slowMult: 0.78,
        durationSec: 0.65,
        requiresGustTakeoff: true,
      },
      visualHints: {
        primaryColor: '#9F1239',
        secondaryColor: '#111827',
        calloutText: 'SILENT PRESSURE!',
      },
    },
    {
      id: 'crimson_execution',
      name: 'Crimson Execution',
      primitive: 'height_threshold_spike',
      category: 'trigger',
      summary: 'Chạm bóng >= 4.0m hoặc nhịp PERFECT sau Gust nhận +28% lực, Sliding Pierce 0.95, +25% Phá Chắn và +40% sát thương Khiên Đội.',
      description:
        'Cú đập sét đỏ-đen xuyên phá tay chắn và làm vỡ khiên phòng thủ của đối phương; kích hoạt hồi +10% Khiên Đội khi có cộng hưởng Mirror Paradox (#36 × #67).',
      triggers: ['onSpikeContact', 'onBlockContact', 'onDiveSave'],
      params: {
        minContactMeters: 4.0,
        allowGustPerfectTrigger: true,
        powerBonusMult: 1.28,
        spinMult: 1.38,
        spinBonus: 28,
        slidingPiercePower: 0.95,
        blockBreakBonus: 0.25,
        shieldDamageMult: 1.4,
        marksThunderSpike: true,
        mirrorParadoxShieldHealFraction: 0.1,
      },
      visualHints: {
        primaryColor: '#E11D48',
        secondaryColor: '#111827',
        calloutText: 'CRIMSON EXECUTION!',
      },
    },
    {
      id: 'red_overdrive',
      name: 'Red Overdrive',
      primitive: 'rally_buff',
      category: 'trigger',
      summary: 'Nhấn nút Kỹ năng kích hoạt trọn pha bóng: +16% Công, +8% Nhảy, +14% Tốc độ và nhân đôi tỉ lệ chuyển hóa Speed → Attack.',
      description:
        'Mở khóa trạng thái quá tải đỏ thẫm trong suốt pha bóng hiện tại.',
      triggers: ['onRallyStart', 'onSpikeContact'],
      params: {
        triggerMode: 'toggle',
        attackMult: 1.16,
        jumpMult: 1.08,
        speedMult: 1.14,
        doubleGustConversion: true,
      },
      visualHints: {
        primaryColor: '#E11D48',
        secondaryColor: '#FBBF24',
        calloutText: 'RED OVERDRIVE!',
      },
    },
    {
      id: 'tempest_lash',
      name: 'Tempest Lash',
      primitive: 'full_body_spike',
      category: 'passive',
      summary: 'Sải tay rộng (+18% bề ngang chắn) kết hợp vung người toàn thân khi đủ đà (+18% lực, +25% sát thương Khiên, +15% Phá Chắn).',
      description:
        'Tận dụng tối đa quán tính lướt đà để tạo cú đập toàn thân uy lực và mở rộng tầm khống chế trên không.',
      params: {
        minApproachMomentum: 0.6,
        powerBonusMult: 1.18,
        shieldDamageMult: 1.25,
        blockBreakBonus: 0.15,
        wingspanWidthMult: 1.18,
        wingspanHeightMult: 1.08,
      },
    },
    {
      id: 'topspin_feint',
      name: 'Topspin Feint',
      primitive: 'topspin_feint',
      category: 'trigger',
      summary: 'Bỏ nhỏ xoáy cắm +260% Spin rơi thẳng đứng ngay sau lưới.',
      description:
        'Biến động tác vung tay đập mạnh thành cú bỏ nhỏ xoáy cắm cực gắt.',
      triggers: ['onSpikeContact'],
      params: {
        baseSpinMagnitude: 10,
        spinBonusPercent: 2.6,
        effectiveTopspin: 36,
      },
      visualHints: {
        primaryColor: '#E11D48',
        secondaryColor: '#FBBF24',
        calloutText: 'TOPSPIN FEINT!',
      },
    },
    {
      id: 'masked_composure',
      name: 'Masked Composure',
      primitive: 'directional_cut_spike',
      category: 'passive',
      summary: 'Miễn nhiễm Nản Lòng & Chủ Quan; tự động vào Nhập Tâm (Engaged) khi bị dẫn điểm hoặc ở Match Point (1 lần/set), đồng thời tăng góc đập cắt chéo.',
      description:
        ' chiếc khẩu trang trắng giữ nhịp thở lạnh lùng tuyệt đối trước mọi áp lực điểm số.',
      triggers: ['onRallyStart', 'onSpikeContact'],
      params: {
        cutSpinBonus: 20,
        cutPowerMult: 1.1,
        autoEngageOnTrailingOrMatchPoint: true,
      },
    },
    {
      id: 'crimson_afterimage',
      name: 'Crimson Afterimage',
      primitive: 'trail_vfx_override',
      category: 'visual',
      summary: 'Để lại tàn ảnh đỏ thẫm khi lướt Phantom Gust và tia sét đỏ-đen khi phát/đập bóng.',
      description:
        'Hiệu ứng thị giác độc quyền bậc SS của chiến binh #36.',
      triggers: ['onServeToss', 'onSpikeContact'],
      params: {
        trailVfxId: 'crimson_afterimage_trail',
      },
      visualHints: {
        primaryColor: '#E11D48',
        secondaryColor: '#111827',
        trailVfxId: 'crimson_afterimage_trail',
      },
    },
  ],
  conditionProfile: {
    engagedSensitivity: 'very_high',
    workedUpSensitivity: 'high',
    carelessSensitivity: 'very_low',
    discouragedSensitivity: 'very_low',
    startingState: 'engaged',
    momentumDecayPerRally: 0.08,
    immunities: ['discouraged', 'careless'],
  },
  breakthroughs: [
    {
      level: 1,
      statCapBonus: 3,
      characteristicBonusSummary: 'Phantom Gust nạp nhanh hơn (0.65s) và tăng tốc lướt lên 1.32x.',
      paramOverrides: { chargeDurationSec: 0.65, approachSpeedMult: 1.32 },
    },
    {
      level: 2,
      statCapBonus: 6,
      characteristicBonusSummary: 'Silent Pressure kéo dài làm chậm lên 0.78s (-25% tốc độ đối thủ).',
      paramOverrides: { durationSec: 0.78, slowMult: 0.75 },
    },
    {
      level: 3,
      statCapBonus: 9,
      characteristicBonusSummary: 'Crimson Execution tăng lực lên 1.33x và +50% sát thương Khiên Đội.',
      paramOverrides: { thunderPowerBonusMult: 1.33, shieldDamageMult: 1.5 },
    },
    {
      level: 4,
      statCapBonus: 12,
      characteristicBonusSummary: 'Red Overdrive tăng Công 1.20x và chuyển hóa Speed → Attack lên 0.28.',
      paramOverrides: { attackMult: 1.2, speedToAttackRatio: 0.28 },
    },
    {
      level: 5,
      statCapBonus: 15,
      characteristicBonusSummary: 'Đỉnh cao SS #36: Phantom Gust bật nhảy 1.38x và Sliding Pierce 1.05.',
      paramOverrides: { maxJumpHeightMult: 1.38, slidingPiercePower: 1.05 },
    },
  ],
  aiHints: {
    preferredAttackTypes: ['open', 'fast', 'pipe'],
    gaugeStrategy: {
      triggerEtaSec: 1.35,
      minGaugeToJump: 0.58,
      emergencyJumpEtaMarginSec: 0.06,
    },
    blockEvasionBias: 0.65,
    aggressionBias: 0.96,
    receiveRiskTolerance: 0.72,
  },
};
