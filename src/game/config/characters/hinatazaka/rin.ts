import type { CharacterKitConfig } from '../types.ts';

// Data-driven Characteristic kit for Rin (MB, A, 180 cm — Hinatazaka High).
export const RIN_KIT: CharacterKitConfig = {
  characterId: 'rin',
  displayName: 'Rin',
  role: 'MB',
  rarity: 'A',
  heightCm: 180,
  spikeStyle: 'standard',
  characteristics: [
    {
      id: 'rin_shadow_wall',
      name: 'Shadow Wall',
      primitive: 'rally_buff',
      category: 'trigger',
      summary: 'Kích hoạt cho cả pha bóng: tăng +9% Nhảy, mở rộng tầm chắn và +22% khung Perfect Block.',
      description:
        'Nhấn Kỹ năng để dựng bức tường tím than kéo dài suốt pha bóng hiện tại, tăng mạnh lực bật phản khi chắn.',
      triggers: ['onRallyStart'],
      params: {
        triggerMode: 'toggle',
        jumpMult: 1.09,
        blockHeightMult: 1.12,
        blockWidthMult: 1.14,
        blockWindowMult: 1.22,
        blockReboundMult: 1.15,
      },
      visualHints: {
        primaryColor: '#8B6CD9',
        secondaryColor: '#D6C2FF',
        calloutText: 'SHADOW WALL!',
      },
    },
    {
      id: 'rin_shadow_sentinel',
      name: 'Shadow Sentinel',
      primitive: 'ace_blocker_stack',
      category: 'passive',
      summary: 'Mỗi lần chắn chạm bóng tích 1 tầng Chắn (tối đa 4): +2.5% tầm cao chắn & +2% Nhảy.',
      description:
        'Kinh nghiệm theo bóng giúp Rin đọc nhịp vung tay chủ công chính xác hơn sau từng lần chạm lưới.',
      triggers: ['onBlockContact'],
      params: {
        stackKey: 'ace_blocker',
        stackTrigger: 'block',
        maxStacks: 4,
        blockHeightPerStack: 0.025,
        jumpPerStack: 0.02,
      },
    },
    {
      id: 'rin_hover_wall',
      name: 'Hover Wall',
      primitive: 'slow_block_descent',
      category: 'passive',
      summary: 'Rơi chậm hơn 17% khi giữ tư thế chắn trên không, kéo dài thời gian khép lưới.',
      description:
        'Giảm trọng lực khi đang rơi trong trạng thái chắn để bắt kịp những cú đập giấu tay.',
      params: {
        descentGravityScale: 0.83,
      },
    },
  ],
  conditionProfile: {
    engagedSensitivity: 1.05,
    workedUpSensitivity: 0.95,
    carelessSensitivity: 0.72,
    discouragedSensitivity: 0.8,
    startingState: 'normal',
    momentumDecayPerRally: 0.1,
  },
  breakthroughs: [
    {
      level: 1,
      statCapBonus: 2,
      characteristicBonusSummary: 'Shadow Wall tăng tầm cao chắn lên 1.15x.',
      paramOverrides: { blockHeightMult: 1.15 },
    },
    {
      level: 2,
      statCapBonus: 4,
      characteristicBonusSummary: 'Hover Wall giữ trọng lực rơi ở mức 0.80x.',
      paramOverrides: { descentGravityScale: 0.8 },
    },
    {
      level: 3,
      statCapBonus: 6,
      characteristicBonusSummary: 'Shadow Sentinel tích tối đa 5 tầng Chắn.',
      paramOverrides: { maxStacks: 5 },
    },
    {
      level: 4,
      statCapBonus: 8,
      characteristicBonusSummary: 'Shadow Wall tăng lực phản bật lên 1.2x.',
      paramOverrides: { blockReboundMult: 1.2 },
    },
    {
      level: 5,
      statCapBonus: 10,
      characteristicBonusSummary: 'Bức tường hoàn mỹ: +12% Bật nhảy khi kích hoạt Shadow Wall.',
      paramOverrides: { jumpMult: 1.12, blockWindowMult: 1.28 },
    },
  ],
  aiHints: {
    preferredAttackTypes: ['quick', 'open'],
    blockEvasionBias: 0.25,
    aggressionBias: 0.62,
    receiveRiskTolerance: 0.6,
  },
};
