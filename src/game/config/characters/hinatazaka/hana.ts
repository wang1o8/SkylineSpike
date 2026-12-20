import type { CharacterKitConfig } from '../types.ts';

// Data-driven Characteristic kit for Hana (WS, A, 169 cm — Hinatazaka High).
export const HANA_KIT: CharacterKitConfig = {
  characterId: 'hana',
  displayName: 'Hana',
  role: 'WS',
  rarity: 'A',
  heightCm: 169,
  spikeStyle: 'standard',
  characteristics: [
    {
      id: 'hana_crimson_impact',
      name: 'Crimson Impact',
      primitive: 'quick_set_bonus',
      category: 'trigger',
      summary: 'Đập từ chuyền Quick/Fast tăng +12% lực, mở rộng nhịp Perfect và cắm góc gắt.',
      description:
        'Khi đón đường chuyền nhanh từ đồng đội, Hana vung tay bùng nổ giúp bóng đi căng hơn và chúc xuống sát vạch giữa sân.',
      triggers: ['onSpikeContact'],
      params: {
        powerBonusMult: 1.12,
        timingWindowMult: 1.15,
        quickAngleSteepenDeg: 9,
      },
      visualHints: {
        primaryColor: '#FF5C47',
        secondaryColor: '#FFD447',
        calloutText: 'CRIMSON IMPACT!',
      },
    },
    {
      id: 'hana_momentum_striker',
      name: 'Momentum Striker',
      primitive: 'rally_buff',
      category: 'passive',
      summary: 'Cộng dồn +3% Bật nhảy và +2.5% Lực đập mỗi điểm thắng liên tiếp (tối đa 3 tầng).',
      description:
        'Càng ghi điểm liên tục, Hana càng bắt nhịp hưng phấn trên không; mất điểm sẽ đặt lại tầng tích lũy.',
      triggers: ['onPointScored'],
      params: {
        triggerMode: 'consecutive_points',
        stackKey: 'momentum',
        maxStacks: 3,
        jumpPerStack: 0.03,
        attackPerStack: 0.025,
      },
      visualHints: {
        primaryColor: '#FF7D5C',
        secondaryColor: '#FFE599',
      },
    },
    {
      id: 'hana_daring_feint',
      name: 'Daring Feint',
      primitive: 'deep_feint',
      category: 'trigger',
      summary: 'Bỏ nhỏ đẩy sâu 6.5m–8.0m qua đầu hàng chắn trước về cuối sân.',
      description:
        'Khi thực hiện bỏ nhỏ (Feint), bóng bay bổng qua tầm tay chắn để rơi sâu vào khoảng trống cuối sân (6.5m–8.0m).',
      triggers: ['onSpikeContact'],
      params: {
        extraDepthPx: 285,
      },
    },
  ],
  conditionProfile: {
    engagedSensitivity: 1.2,
    workedUpSensitivity: 1.15,
    carelessSensitivity: 0.95,
    discouragedSensitivity: 0.85,
    startingState: 'engaged',
    momentumDecayPerRally: 0.14,
  },
  breakthroughs: [
    {
      level: 1,
      statCapBonus: 2,
      characteristicBonusSummary: 'Crimson Impact tăng lực từ Quick/Fast lên +14%.',
      paramOverrides: { powerBonusMult: 1.14 },
    },
    {
      level: 2,
      statCapBonus: 4,
      characteristicBonusSummary: 'Daring Feint đẩy bóng sâu thêm +315 px (cuối sân).',
      paramOverrides: { extraDepthPx: 315 },
    },
    {
      level: 3,
      statCapBonus: 6,
      characteristicBonusSummary: 'Momentum Striker tăng giới hạn lên 4 tầng cộng dồn.',
      paramOverrides: { maxStacks: 4 },
    },
    {
      level: 4,
      statCapBonus: 8,
      characteristicBonusSummary: 'Mở rộng cửa sổ Perfect khi đập nhanh lên 1.2x.',
      paramOverrides: { timingWindowMult: 1.2 },
    },
    {
      level: 5,
      statCapBonus: 10,
      characteristicBonusSummary: 'Đỉnh cao Hinatazaka: góc cắm bóng nhanh gắt hơn (+12°) và +16% lực.',
      paramOverrides: { quickAngleSteepenDeg: 12, powerBonusMult: 1.16 },
    },
  ],
  aiHints: {
    preferredAttackTypes: ['quick', 'open', 'fast'],
    prefersQuickSet: true,
    blockEvasionBias: 0.5,
    aggressionBias: 0.86,
    receiveRiskTolerance: 0.72,
  },
};
