import type { CharacterKitConfig } from '../types.ts';

// Data-driven Characteristic kit for Nana (S, S, 164 cm — Midori Wind Club).
export const NANA_KIT: CharacterKitConfig = {
  characterId: 'nana',
  displayName: 'Nana',
  role: 'S',
  rarity: 'S',
  heightCm: 164,
  spikeStyle: 'standard',
  characteristics: [
    {
      id: 'nana_sunlit_sweet_spot',
      name: 'Sunlit Tempo (Sweet Spot)',
      primitive: 'sweet_spot_set',
      category: 'trigger',
      summary: 'Mỗi đường chuyền tạo quầng sáng vàng Sweet Spot giúp tay đập dễ đạt PERFECT và +15% lực.',
      description:
        'Bóng được chuyền bởi Nana tỏa quầng vàng ấm áp; đồng đội đập trúng sẽ tự động nâng nhịp thành PERFECT và tăng uy lực.',
      triggers: ['onTouchRegistered'],
      params: {
        setTimingWindowMult: 1.16,
      },
      visualHints: {
        primaryColor: '#E5A93B',
        secondaryColor: '#FFF0B3',
        calloutText: 'SUNLIT SWEET SPOT!',
      },
    },
    {
      id: 'nana_upper_hand',
      name: 'Upper Hand (Heart of Midori)',
      primitive: 'rally_buff',
      category: 'passive',
      summary: 'Nội tại toàn đội: +6% Công, +12% Perfect và giảm 50% tích tụ Discouraged cho cả đội.',
      description:
        'Nụ cười tỏa nắng của Nana tiếp thêm tự tin, giúp đồng đội ổn định tâm lý và không dễ suy sụp suốt trận.',
      params: {
        triggerMode: 'passive_tempo',
        teamWide: true,
        teamAttackMult: 1.06,
        teamTimingWindowMult: 1.12,
        teamDiscouragedGainMult: 0.5,
      },
    },
    {
      id: 'nana_velvet_touch',
      name: 'Velvet Touch',
      primitive: 'soft_second_toss',
      category: 'passive',
      summary: 'Giảm 18% sai số khi thực hiện chuyền hai từ những pha bóng khó.',
      description:
        'Cảm giác tay mềm mại giúp hóa giải độ xoáy hỗn loạn của bóng bước một.',
      params: {
        secondTouchErrorMult: 0.82,
      },
    },
  ],
  conditionProfile: {
    engagedSensitivity: 1.25,
    workedUpSensitivity: 1.1,
    carelessSensitivity: 0.85,
    discouragedSensitivity: 0.75,
    startingState: 'engaged',
    momentumDecayPerRally: 0.12,
  },
  breakthroughs: [
    {
      level: 1,
      statCapBonus: 3,
      characteristicBonusSummary: 'Sunlit Tempo mở rộng cửa sổ chuyền chuẩn lên 1.2x.',
      paramOverrides: { setTimingWindowMult: 1.2 },
    },
    {
      level: 2,
      statCapBonus: 5,
      characteristicBonusSummary: 'Velvet Touch giảm 22% sai số chuyền bước hai.',
      paramOverrides: { secondTouchErrorMult: 0.78 },
    },
    {
      level: 3,
      statCapBonus: 8,
      characteristicBonusSummary: 'Upper Hand tăng buff Sức đập toàn đội lên +8%.',
      paramOverrides: { teamAttackMult: 1.08 },
    },
    {
      level: 4,
      statCapBonus: 10,
      characteristicBonusSummary: 'Upper Hand mở rộng cửa sổ Perfect toàn đội lên +16%.',
      paramOverrides: { teamTimingWindowMult: 1.16 },
    },
    {
      level: 5,
      statCapBonus: 12,
      characteristicBonusSummary: 'Ánh dương Midori: toàn đội nhận +10% Sức đập từ Upper Hand.',
      paramOverrides: { teamAttackMult: 1.1, setTimingWindowMult: 1.25 },
    },
  ],
  aiHints: {
    preferredAttackTypes: ['open', 'fast', 'quick'],
    setStyleBias: { open: 0.36, fast: 0.32, quick: 0.22, pipe: 0.1 },
    blockEvasionBias: 0.55,
    aggressionBias: 0.65,
    receiveRiskTolerance: 0.75,
  },
};
