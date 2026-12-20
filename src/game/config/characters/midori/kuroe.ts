import type { CharacterKitConfig } from '../types.ts';

// Data-driven Characteristic kit for Kuroe (MB, S, 181 cm — Midori Wind Club).
export const KUROE_KIT: CharacterKitConfig = {
  characterId: 'kuroe',
  displayName: 'Kuroe',
  role: 'MB',
  rarity: 'S',
  heightCm: 181,
  spikeStyle: 'standard',
  characteristics: [
    {
      id: 'kuroe_astral_wall',
      name: 'Astral Wall',
      primitive: 'rally_buff',
      category: 'trigger',
      summary: 'Kích hoạt cho 1 pha bóng: +10% Nhảy, mở rộng tầm chắn và +22% khung Perfect Block.',
      description:
        'Nhấn Kỹ năng để dựng bức tường ngân hà suốt pha bóng, bắt trọn các góc đập chéo sân.',
      triggers: ['onRallyStart'],
      params: {
        triggerMode: 'toggle',
        jumpMult: 1.1,
        blockHeightMult: 1.14,
        blockWidthMult: 1.15,
        blockWindowMult: 1.22,
      },
      visualHints: {
        primaryColor: '#4B67B0',
        secondaryColor: '#B8D4FF',
        calloutText: 'ASTRAL WALL!',
      },
    },
    {
      id: 'kuroe_nebula_span',
      name: 'Nebula Span',
      primitive: 'wide_wingspan',
      category: 'passive',
      summary: 'Nội tại sải tay rộng: tăng +20% bề rộng và +8% chiều cao vùng chắn bóng.',
      description:
        'Độ sải tay dài tự nhiên giúp Kuroe che kín đường bóng chéo của đối phương.',
      params: {
        wingspanWidthMult: 1.2,
        wingspanHeightMult: 1.08,
      },
    },
    {
      id: 'kuroe_starlight_read',
      name: 'Starlight Read',
      primitive: 'read_block',
      category: 'passive',
      summary: 'Đọc quỹ đạo bóng để mở rộng +20% cửa sổ Perfect Block và +10% bề rộng chắn.',
      description:
        'Quan sát chuyển động vai chuyền hai để bắt bài hướng tấn công từ sớm.',
      params: {
        readBlockTimingMult: 1.2,
        readBlockWidthMult: 1.1,
      },
    },
  ],
  conditionProfile: {
    engagedSensitivity: 0.96,
    workedUpSensitivity: 0.9,
    carelessSensitivity: 0.7,
    discouragedSensitivity: 0.78,
    startingState: 'normal',
    momentumDecayPerRally: 0.1,
  },
  breakthroughs: [
    {
      level: 1,
      statCapBonus: 3,
      characteristicBonusSummary: 'Nebula Span tăng bề rộng chắn lên 1.24x.',
      paramOverrides: { wingspanWidthMult: 1.24 },
    },
    {
      level: 2,
      statCapBonus: 5,
      characteristicBonusSummary: 'Starlight Read nâng cửa sổ Perfect Block lên 1.25x.',
      paramOverrides: { readBlockTimingMult: 1.25 },
    },
    {
      level: 3,
      statCapBonus: 8,
      characteristicBonusSummary: 'Astral Wall tăng tầm cao chắn lên 1.18x.',
      paramOverrides: { blockHeightMult: 1.18 },
    },
    {
      level: 4,
      statCapBonus: 10,
      characteristicBonusSummary: 'Nebula Span tăng chiều cao chắn nội tại lên 1.12x.',
      paramOverrides: { wingspanHeightMult: 1.12 },
    },
    {
      level: 5,
      statCapBonus: 12,
      characteristicBonusSummary: 'Lá chắn Ngân Hà: Astral Wall tăng +13% Bật nhảy và +28% Perfect Block.',
      paramOverrides: { jumpMult: 1.13, blockWindowMult: 1.28 },
    },
  ],
  aiHints: {
    preferredAttackTypes: ['quick', 'open'],
    blockEvasionBias: 0.48,
    aggressionBias: 0.65,
    receiveRiskTolerance: 0.62,
  },
};
