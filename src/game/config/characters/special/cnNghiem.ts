import type { CharacterKitConfig } from '../types.ts';

// Data-driven Characteristic kit for CN_Nghiem (S, SS, 170 cm — #67 Multiverse Femboy Counterpart).
// All 7 signature abilities are expressed strictly via reusable Characteristic primitives
// so both offline VolleyballEngine and online AuthoritativeVolleyballSim execute identical logic.

export const CN_NGHIEM_KIT: CharacterKitConfig = {
  characterId: 'cn_nghiem',
  displayName: 'CN_Nghiem',
  role: 'S',
  rarity: 'SS',
  heightCm: 170,
  spikeStyle: 'technical_feint',
  characteristics: [
    {
      id: 'multiverse_tempo',
      name: 'Multiverse Tempo (Mirage / Phantom)',
      primitive: 'stance_switch',
      category: 'stance',
      summary: 'Nút Kỹ năng đổi giữa Mirage (chuyền thấp siêu tốc + giảm 28% thể lực vung đập cho đồng đội) và Phantom (chuyền bổng cao tạo Sweet Spot giúp đồng đội đạt >= 4.0m).',
      description:
        'Điều khiển hai dòng thời gian chuyền bóng: Mirage xé toạc hàng chắn bằng tốc độ, Phantom nâng tầm quỹ đạo giúp chủ công chạm ngưỡng 4.0m.',
      params: {
        stanceA: 'mirage',
        stanceB: 'phantom',
        stanceASpeedMult: 1.16,
        stanceAAttackMult: 1.12,
        stanceATeammateSpikeStaminaMult: 0.72,
        stanceBDefenseErrorMult: 0.74,
        stanceBTimingWindowMult: 1.22,
        stanceBSetApexBoostMult: 1.16,
        grantsCelestialStackOnSwitch: true,
        celestialStackKey: 'paradox_echo',
        celestialMaxStacks: 4,
      },
      visualHints: {
        primaryColor: '#FF4DA6',
        secondaryColor: '#FFFFFF',
        calloutText: 'MULTIVERSE TEMPO!',
      },
    },
    {
      id: 'sweet_spot_mirage',
      name: 'Sweet Spot Mirage',
      primitive: 'sweet_spot_set',
      category: 'trigger',
      summary: 'Tạo vòng tâm hồng-trắng trên quỹ đạo chuyền; đồng đội đập trúng nhận PERFECT tự động +15% Power.',
      description:
        'Đường chuyền ảo ảnh khóa chính xác điểm rơi trên không trung cho tay đập.',
      triggers: ['onTouchRegistered', 'onPointScored'],
      params: {
        setTimingWindowMult: 1.2,
        sweetSpotPowerBonusMult: 1.15,
        healShieldFractionOnSweetSpotScore: 0.08,
      },
      visualHints: {
        primaryColor: '#FF7EB6',
        secondaryColor: '#FFFFFF',
        calloutText: 'SWEET SPOT MIRAGE!',
      },
    },
    {
      id: 'kitten_dump',
      name: 'Kitten Dump',
      primitive: 'setter_dump_gap',
      category: 'trigger',
      summary: 'Khi đối thủ dồn lên trong phạm vi 4m quanh lưới, tự động bỏ nhỏ chạm 2 sâu về cuối sân và đẩy thanh Careless của hàng chắn bị lừa.',
      description:
        'Cú gẩy bóng chạm 2 tinh quái kèm hiệu ứng nhiễu glitch khiến hàng chắn đối phương mất cảnh giác.',
      triggers: ['onTouchRegistered', 'onSpikeContact'],
      params: {
        minBlockerGapPx: 145,
        crowdWithinNetPx: 240,
        dumpSpeedMult: 1.24,
        deepDumpBonusPx: 135,
        fooledBlockerCarelessMeter: 56,
      },
      visualHints: {
        primaryColor: '#FF4DA6',
        secondaryColor: '#1A1A1F',
        calloutText: 'KITTEN DUMP!',
      },
    },
    {
      id: 'chaos_float_serve',
      name: 'Chaos Float Serve',
      primitive: 'target_float_serve',
      category: 'input_gauge',
      summary: 'Giả đà Jump Serve rồi chuyển thành Float Serve nhắm thẳng vào người có Defense thấp nhất sau vạch 3m, gây thêm +28% sát thương Khiên Đội.',
      description:
        'Quỹ đạo bóng lắc lư hỗn loạn rơi đúng điểm yếu phòng ngự hàng sau của đối phương.',
      triggers: ['onServeToss'],
      params: {
        floatMult: 1.42,
        serveSpeedMult: 1.1,
        serveShieldDamageMult: 1.28,
        targetLowestDefenseReceiver: true,
      },
      visualHints: {
        primaryColor: '#FF4DA6',
        secondaryColor: '#38BDF8',
        calloutText: 'CHAOS FLOAT!',
      },
    },
    {
      id: 'far_stable_toss',
      name: 'Far Stable Toss',
      primitive: 'far_stable_toss',
      category: 'passive',
      summary: 'Kết hợp Soft Second Toss (-24% sai số chạm 2, +24% cửa sổ căn nhịp): luôn kéo mọi bóng bước 1 xấu về sạch đẹp giữa vạch 3m và lưới.',
      description:
        'Bàn tay mềm mại biến cả những pha đỡ bước 1 văng xa thành đường chuyền chuẩn mực.',
      params: {
        farTossStabilityMult: 1.24,
        secondTouchErrorMult: 0.76,
      },
    },
    {
      id: 'masked_trickster',
      name: 'Masked Trickster',
      primitive: 'soft_second_toss',
      category: 'passive',
      summary: 'Miễn nhiễm Nản Lòng (Discouraged), độ nhạy Engaged rất cao; hồi +8% Khiên Đội mỗi khi đồng đội ghi điểm từ đường chuyền Sweet Spot.',
      description:
        'Nụ cười bí ẩn sau lớp khẩu trang trắng luôn làm chủ thế trận tâm lý và hồi phục nhuệ khí cho toàn đội.',
      triggers: ['onPointScored'],
      params: {
        secondTouchErrorMult: 0.82,
        healShieldFractionOnSweetSpotScore: 0.08,
      },
    },
    {
      id: 'neon_ribbon_trail',
      name: 'Neon Ribbon Trail',
      primitive: 'trail_vfx_override',
      category: 'visual',
      summary: 'Vệt sao hồng-đen-trắng và hiệu ứng glitch nhẹ khi chuyền hai, phát bóng hoặc bỏ nhỏ.',
      description:
        'Hiệu ứng thị giác độc quyền bậc SS của phù thủy chuyền hai #67.',
      triggers: ['onServeToss'],
      params: {
        trailVfxId: 'neon_ribbon_trail',
      },
      visualHints: {
        primaryColor: '#FF4DA6',
        secondaryColor: '#FFFFFF',
        trailVfxId: 'neon_ribbon_trail',
      },
    },
  ],
  conditionProfile: {
    engagedSensitivity: 'very_high',
    workedUpSensitivity: 'normal',
    carelessSensitivity: 'low',
    discouragedSensitivity: 'very_low',
    startingState: 'engaged',
    momentumDecayPerRally: 0.08,
    immunities: ['discouraged'],
  },
  breakthroughs: [
    {
      level: 1,
      statCapBonus: 3,
      characteristicBonusSummary: 'Multiverse Tempo: Mirage tăng +19% Tốc độ; Phantom tăng +26% cửa sổ căn nhịp.',
      paramOverrides: { stanceASpeedMult: 1.19, stanceBTimingWindowMult: 1.26 },
    },
    {
      level: 2,
      statCapBonus: 6,
      characteristicBonusSummary: 'Far Stable Toss tăng độ ổn định chuyền xa lên 1.30x và giảm sai số chạm 2 còn 0.72x.',
      paramOverrides: { farTossStabilityMult: 1.3, secondTouchErrorMult: 0.72 },
    },
    {
      level: 3,
      statCapBonus: 9,
      characteristicBonusSummary: 'Kitten Dump tăng tốc độ bỏ nhỏ 1.30x và đẩy mạnh thanh Careless của hàng chắn bị lừa.',
      paramOverrides: { dumpSpeedMult: 1.3, fooledBlockerCarelessMeter: 68 },
    },
    {
      level: 4,
      statCapBonus: 12,
      characteristicBonusSummary: 'Chaos Float Serve tăng độ lắc lên 1.52x và +35% sát thương Khiên Đội.',
      paramOverrides: { floatMult: 1.52, serveShieldDamageMult: 1.35 },
    },
    {
      level: 5,
      statCapBonus: 15,
      characteristicBonusSummary: 'Đỉnh cao SS #67: Ghi điểm từ Sweet Spot hồi +11% Khiên Đội; Mirage giảm 34% thể lực đập của đồng đội.',
      paramOverrides: {
        healShieldFractionOnSweetSpotScore: 0.11,
        stanceATeammateSpikeStaminaMult: 0.66,
      },
    },
  ],
  aiHints: {
    preferredAttackTypes: ['quick', 'fast', 'open', 'tip'],
    servePreference: 'hybrid_float',
    setStyleBias: { fast: 0.35, quick: 0.3, open: 0.25, pipe: 0.1 },
    prefersQuickSet: true,
    dumpOnGap: true,
    blockEvasionBias: 0.78,
    aggressionBias: 0.82,
    receiveRiskTolerance: 0.78,
  },
};
