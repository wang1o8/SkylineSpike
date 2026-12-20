import type { CharacterKitConfig } from '../types.ts';

// Data-driven Characteristic kit for Shiori (WS, A, 170 cm — Shirayuki Girls).
export const SHIORI_KIT: CharacterKitConfig = {
  characterId: 'shiori',
  displayName: 'Shiori',
  role: 'WS',
  rarity: 'A',
  heightCm: 170,
  spikeStyle: 'technical_feint',
  characteristics: [
    {
      id: 'shiori_crystal_cut',
      name: 'Crystal Cut (Serene Mind)',
      primitive: 'directional_cut_spike',
      category: 'input_gauge',
      summary: 'Giữ phím trái/phải khi đập cộng +24 xoáy cắt, +12% lực và rút ngắn thời gian Discouraged.',
      description:
        'Điều khiển góc cổ tay sắc bén tạo đường bóng cắt xoáy, đồng thời giữ tâm trí tĩnh lặng để nhanh chóng thoát khỏi trạng thái nản chí.',
      params: {
        cutSpinBonus: 24,
        cutPowerMult: 1.12,
        discouragedDurationReduction: 1,
      },
      visualHints: {
        primaryColor: '#6EA8E8',
        secondaryColor: '#E3F3FF',
        calloutText: 'CRYSTAL CUT!',
      },
    },
    {
      id: 'shiori_diamond_drop',
      name: 'Diamond Drop',
      primitive: 'topspin_feint',
      category: 'trigger',
      summary: 'Bỏ nhỏ tạo xoáy cắm +34 rad/s khiến bóng lao gắt ngay sau vạch lưới.',
      description:
        'Pha giả đập tung bóng nhẹ nhưng xoáy tới mạnh, làm lỡ trớn người chắn lẫn hậu vệ.',
      triggers: ['onSpikeContact'],
      params: {
        effectiveTopspin: 34,
      },
      visualHints: {
        primaryColor: '#9AC6FA',
        secondaryColor: '#FFFFFF',
        calloutText: 'DIAMOND DROP!',
      },
    },
    {
      id: 'shiori_prism_wipe',
      name: 'Prism Wipe',
      primitive: 'tool_the_block',
      category: 'trigger',
      summary: 'Tăng +26% xác suất đánh sượt tay chắn bay ra ngoài (Block Out).',
      description:
        'Chủ động nhắm vào rìa bàn tay ngoài của hàng chắn để kiếm điểm kỹ thuật.',
      triggers: ['onSpikeContact', 'onBlockContact'],
      params: {
        toolChanceBonus: 0.26,
      },
    },
  ],
  conditionProfile: {
    engagedSensitivity: 1.05,
    workedUpSensitivity: 0.95,
    carelessSensitivity: 0.7,
    discouragedSensitivity: 0.8,
    startingState: 'normal',
    momentumDecayPerRally: 0.1,
  },
  breakthroughs: [
    {
      level: 1,
      statCapBonus: 2,
      characteristicBonusSummary: 'Crystal Cut tăng +28 xoáy cắt khi điều hướng ngang.',
      paramOverrides: { cutSpinBonus: 28 },
    },
    {
      level: 2,
      statCapBonus: 4,
      characteristicBonusSummary: 'Prism Wipe tăng xác suất Block Out lên +30%.',
      paramOverrides: { toolChanceBonus: 0.3 },
    },
    {
      level: 3,
      statCapBonus: 6,
      characteristicBonusSummary: 'Diamond Drop tăng độ xoáy bỏ nhỏ lên +38 rad/s.',
      paramOverrides: { effectiveTopspin: 38 },
    },
    {
      level: 4,
      statCapBonus: 8,
      characteristicBonusSummary: 'Crystal Cut tăng lực đập cắt góc lên +16%.',
      paramOverrides: { cutPowerMult: 1.16 },
    },
    {
      level: 5,
      statCapBonus: 10,
      characteristicBonusSummary: 'Bông tuyết Shirayuki: tăng tỉ lệ Block Out lên +35% và lực cắt +18%.',
      paramOverrides: { toolChanceBonus: 0.35, cutPowerMult: 1.18 },
    },
  ],
  aiHints: {
    preferredAttackTypes: ['tip', 'open', 'fast'],
    blockEvasionBias: 0.85,
    aggressionBias: 0.72,
    receiveRiskTolerance: 0.68,
  },
};
