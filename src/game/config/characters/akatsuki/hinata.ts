import type { CharacterKitConfig } from '../types.ts';

// Data-driven Characteristic kit for Hinata (S, A, 163 cm — Akatsuki Fire).
export const HINATA_KIT: CharacterKitConfig = {
  characterId: 'hinata',
  displayName: 'Hinata',
  role: 'S',
  rarity: 'A',
  heightCm: 163,
  spikeStyle: 'standard',
  characteristics: [
    {
      id: 'hinata_sunshine',
      name: 'Sunshine!',
      primitive: 'rally_buff',
      category: 'trigger',
      summary: 'Khi đội bị dẫn >= 3 điểm, tự động bùng nổ 1 lần/set: +12% Sức đập & +8% Tốc độ toàn đội.',
      description:
        'Tinh thần rực cháy giúp Hinata kéo cả đội bứt lên mạnh mẽ trong thời khắc bị dẫn điểm sâu.',
      triggers: ['onRallyStart'],
      params: {
        triggerMode: 'trailing_comeback',
        trailingThreshold: 3,
        teamWide: true,
        teamAttackMult: 1.12,
        teamSpeedMult: 1.08,
        attackMult: 1.08,
      },
      visualHints: {
        primaryColor: '#F59342',
        secondaryColor: '#FFE6A8',
        calloutText: 'SUNSHINE!',
      },
    },
    {
      id: 'hinata_excellent_concentration',
      name: 'Excellent Concentration',
      primitive: 'block_heal_shield',
      category: 'passive',
      summary: 'Mỗi khi đối thủ ghi điểm Ace, tăng vĩnh viễn +10 Max Khiên Đội trong trận và tích Tập Trung.',
      description:
        'Không bao giờ gục ngã trước giao bóng mạnh; sau mỗi Ace của đối thủ, hàng thủ càng siết chặt hơn.',
      triggers: ['onPointScored'],
      params: {
        mode: 'max_shield_on_opp_ace',
        maxShieldBonus: 10,
      },
    },
    {
      id: 'hinata_sunrise_dump',
      name: 'Sunrise Dump',
      primitive: 'setter_dump_gap',
      category: 'trigger',
      summary: 'Đẩy bóng bước hai tốc độ cao (+14% lực) khi phụ công đối thủ đứng hở > 145 px.',
      description:
        'Chuyền hai năng nổ luôn sẵn sàng tự mình dứt điểm nếu hàng chắn bỏ quên trung tâm.',
      triggers: ['onSpikeContact'],
      params: {
        dumpSpeedMult: 1.14,
        minBlockerGapPx: 145,
      },
    },
  ],
  conditionProfile: {
    engagedSensitivity: 1.3,
    workedUpSensitivity: 1.2,
    carelessSensitivity: 0.9,
    discouragedSensitivity: 0.65,
    startingState: 'engaged',
    momentumDecayPerRally: 0.12,
    immunities: ['discouraged'],
  },
  breakthroughs: [
    {
      level: 1,
      statCapBonus: 2,
      characteristicBonusSummary: 'Excellent Concentration tăng +13 Max Khiên Đội mỗi Ace đối thủ.',
      paramOverrides: { maxShieldBonus: 13 },
    },
    {
      level: 2,
      statCapBonus: 4,
      characteristicBonusSummary: 'Sunrise Dump tăng lực đẩy bóng hai lên +18%.',
      paramOverrides: { dumpSpeedMult: 1.18 },
    },
    {
      level: 3,
      statCapBonus: 6,
      characteristicBonusSummary: 'Sunshine! kích hoạt sớm hơn khi bị dẫn >= 2 điểm.',
      paramOverrides: { trailingThreshold: 2 },
    },
    {
      level: 4,
      statCapBonus: 8,
      characteristicBonusSummary: 'Sunshine! tăng buff Sức đập toàn đội lên +15%.',
      paramOverrides: { teamAttackMult: 1.15 },
    },
    {
      level: 5,
      statCapBonus: 10,
      characteristicBonusSummary: 'Bình minh Akatsuki: +16 Max Khiên/Ace và +12% tốc độ khi Sunshine! bật.',
      paramOverrides: { maxShieldBonus: 16, teamSpeedMult: 1.12 },
    },
  ],
  aiHints: {
    preferredAttackTypes: ['tip', 'open', 'quick'],
    setStyleBias: { open: 0.35, quick: 0.3, fast: 0.25, pipe: 0.1 },
    dumpOnGap: true,
    blockEvasionBias: 0.55,
    aggressionBias: 0.72,
    receiveRiskTolerance: 0.78,
  },
};
