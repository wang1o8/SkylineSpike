import type { CharacterKitConfig } from '../types.ts';

// Data-driven Characteristic kit for Kaya (MB, S, 182 cm — Kurogane Academy).
export const KAYA_KIT: CharacterKitConfig = {
  characterId: 'kaya',
  displayName: 'Kaya',
  role: 'MB',
  rarity: 'S',
  heightCm: 182,
  spikeStyle: 'standard',
  characteristics: [
    {
      id: 'kaya_iron_aegis',
      name: 'Iron Aegis',
      primitive: 'rally_buff',
      category: 'trigger',
      summary: 'Kích hoạt cho 1 pha bóng: chắn KHÔNG THỂ VỠ, +15% cao chắn và +24% lực phản bật.',
      description:
        'Nhấn Kỹ năng để dựng pháo đài thép miễn nhiễm Block Break suốt cả pha bóng hiện tại.',
      triggers: ['onRallyStart'],
      params: {
        triggerMode: 'toggle',
        jumpMult: 1.08,
        blockHeightMult: 1.15,
        blockWidthMult: 1.16,
        blockReboundMult: 1.24,
        unbreakableBlock: true,
      },
      visualHints: {
        primaryColor: '#4B67B0',
        secondaryColor: '#A8C5FF',
        calloutText: 'IRON AEGIS!',
      },
    },
    {
      id: 'kaya_bastion_grip',
      name: 'Bastion Grip',
      primitive: 'solid_blocking',
      category: 'passive',
      summary: 'Nội tại tăng +10% chiều cao chắn, +16% lực phản bật và giảm 22% sát thương lên Khiên.',
      description:
        'Tư thế khóa cổ tay chắc chắn khiến mọi pha đập đều dội ngược mạnh về sân đối thủ.',
      params: {
        blockHeightMult: 1.1,
        blockReboundMult: 1.16,
        blockShieldDamageTakenMult: 0.78,
      },
    },
    {
      id: 'kaya_tactical_evasion',
      name: 'Tactical Feint Read',
      primitive: 'block_evasion',
      category: 'passive',
      summary: 'Nhận biết bóng bay ra ngoài để hủy chắn sớm và tăng +6% tốc độ lùi về thủ.',
      description:
        'Không bị mắc bẫy vào những pha bỏ nhỏ hay bóng quá sâu, nhanh chóng chuyển sang bọc lót.',
      params: {
        evasionSpeedMult: 1.06,
      },
    },
  ],
  conditionProfile: {
    engagedSensitivity: 1.0,
    workedUpSensitivity: 1.1,
    carelessSensitivity: 0.65,
    discouragedSensitivity: 0.7,
    startingState: 'normal',
    momentumDecayPerRally: 0.08,
  },
  breakthroughs: [
    {
      level: 1,
      statCapBonus: 3,
      characteristicBonusSummary: 'Bastion Grip tăng +13% chiều cao chắn nội tại.',
      paramOverrides: { blockHeightMult: 1.13 },
    },
    {
      level: 2,
      statCapBonus: 5,
      characteristicBonusSummary: 'Tactical Feint Read tăng tốc độ lùi thủ lên 1.1x.',
      paramOverrides: { evasionSpeedMult: 1.1 },
    },
    {
      level: 3,
      statCapBonus: 8,
      characteristicBonusSummary: 'Iron Aegis tăng lực phản bật lên 1.3x.',
      paramOverrides: { blockReboundMult: 1.3 },
    },
    {
      level: 4,
      statCapBonus: 10,
      characteristicBonusSummary: 'Bastion Grip giảm 28% sát thương Khiên khi chắn.',
      paramOverrides: { blockShieldDamageTakenMult: 0.72 },
    },
    {
      level: 5,
      statCapBonus: 12,
      characteristicBonusSummary: 'Pháo đài Kurogane: Iron Aegis tăng +12% Bật nhảy và +20% bề rộng chắn.',
      paramOverrides: { jumpMult: 1.12, blockWidthMult: 1.2 },
    },
  ],
  aiHints: {
    preferredAttackTypes: ['quick', 'open'],
    blockEvasionBias: 0.85,
    aggressionBias: 0.68,
    receiveRiskTolerance: 0.55,
  },
};
