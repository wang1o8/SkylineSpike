import type { CharacterKitConfig } from '../types.ts';

// Data-driven Characteristic kit for Celeste (S, S+, 166 cm — Hoshizora National).
export const CELESTE_KIT: CharacterKitConfig = {
  characterId: 'celeste',
  displayName: 'Celeste',
  role: 'S',
  rarity: 'S+',
  heightCm: 166,
  spikeStyle: 'standard',
  characteristics: [
    {
      id: 'celeste_starlight_symphony',
      name: 'Starlight Symphony (Allegro / Adagio)',
      primitive: 'stance_switch',
      category: 'stance',
      summary: 'Chuyển thế tự do bằng phím Kỹ năng: Allegro (+14% Tốc độ, +10% Công) ↔ Adagio (-24% Sai số, +18% Perfect).',
      description:
        'Mỗi lần đổi thế tích 1 tầng Tinh Tú (tối đa 5) cho đồng đội; Allegro đẩy nhịp phản công thần tốc, Adagio gia cố phòng thủ và căn nhịp.',
      params: {
        stanceA: 'allegro',
        stanceB: 'adagio',
        stanceASpeedMult: 1.14,
        stanceAAttackMult: 1.1,
        stanceBDefenseErrorMult: 0.76,
        stanceBTimingWindowMult: 1.18,
        grantsCelestialStackOnSwitch: true,
        celestialStackKey: 'celestial',
        celestialMaxStacks: 5,
      },
      visualHints: {
        primaryColor: '#7F6BFF',
        secondaryColor: '#FFEFA8',
        calloutText: 'STARLIGHT SYMPHONY!',
      },
    },
    {
      id: 'celeste_celestial_alignment',
      name: 'Celestial Alignment',
      primitive: 'ace_blocker_stack',
      category: 'passive',
      summary: 'Tầng Tinh Tú (tối đa 5) buff toàn đội +2.2% Công & +2.0% Bật nhảy mỗi tầng khi ghi điểm hoặc đổi thế.',
      description:
        'Cộng hưởng toàn bộ 3 vị trí trên sân Hoshizora mỗi khi Celeste điều phối nhịp trận đấu.',
      triggers: ['onPointScored'],
      params: {
        stackKey: 'celestial',
        stackTrigger: 'stance_or_point',
        maxStacks: 5,
        teamWide: true,
        teamAttackPerStack: 0.022,
        teamJumpPerStack: 0.02,
        blockHeightPerStack: 0.01,
        jumpPerStack: 0.02,
      },
    },
    {
      id: 'celeste_skyball_symphony',
      name: 'Skyball Symphony',
      primitive: 'skyball_serve',
      category: 'trigger',
      summary: 'Phát bóng bổng cao (Skyball) với quỹ đạo lắc +28% và xoáy lơ lửng cực khó bắt bước một.',
      description:
        'Tung bóng vọt lên trần nhà thi đấu để rơi thẳng xuống cuối sân kèm dao động bất thường.',
      triggers: ['onServeToss', 'onPointScored'],
      params: {
        skyballFloatMult: 1.28,
        skyballSpinBonus: -16,
      },
    },
    {
      id: 'celeste_orbit_precision',
      name: 'Orbit Precision',
      primitive: 'far_stable_toss',
      category: 'passive',
      summary: 'Chuyền từ mọi vị trí trên sân đều đạt độ ổn định tối đa (+20% nhịp Perfect).',
      description:
        'Biến mọi pha cứu bóng vất vả thành đường chuyền hoàn mỹ cho chủ công.',
      params: {
        farTossStabilityMult: 1.2,
      },
    },
  ],
  conditionProfile: {
    engagedSensitivity: 1.1,
    workedUpSensitivity: 1.0,
    carelessSensitivity: 0.65,
    discouragedSensitivity: 0.68,
    startingState: 'engaged',
    momentumDecayPerRally: 0.08,
  },
  breakthroughs: [
    {
      level: 1,
      statCapBonus: 3,
      characteristicBonusSummary: 'Allegro tăng +17% Tốc độ; Adagio giảm 28% sai số phòng thủ.',
      paramOverrides: { stanceASpeedMult: 1.17, stanceBDefenseErrorMult: 0.72 },
    },
    {
      level: 2,
      statCapBonus: 6,
      characteristicBonusSummary: 'Orbit Precision tăng ổn định chuyền lên 1.24x.',
      paramOverrides: { farTossStabilityMult: 1.24 },
    },
    {
      level: 3,
      statCapBonus: 9,
      characteristicBonusSummary: 'Celestial Alignment tăng giới hạn lên 6 tầng Tinh Tú.',
      paramOverrides: { maxStacks: 6, celestialMaxStacks: 6 },
    },
    {
      level: 4,
      statCapBonus: 12,
      characteristicBonusSummary: 'Skyball Symphony tăng độ lắc lên 1.38x.',
      paramOverrides: { skyballFloatMult: 1.38 },
    },
    {
      level: 5,
      statCapBonus: 15,
      characteristicBonusSummary: 'Nữ hoàng Giao Hưởng: mỗi tầng Tinh Tú buff +2.8% Công & +2.5% Nhảy toàn đội.',
      paramOverrides: { teamAttackPerStack: 0.028, teamJumpPerStack: 0.025 },
    },
  ],
  aiHints: {
    preferredAttackTypes: ['open', 'pipe', 'tip'],
    servePreference: 'skyball',
    setStyleBias: { open: 0.45, pipe: 0.3, fast: 0.15, quick: 0.1 },
    dumpOnGap: true,
    blockEvasionBias: 0.7,
    aggressionBias: 0.72,
    receiveRiskTolerance: 0.75,
  },
};
