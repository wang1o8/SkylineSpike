import type { CharacterKitConfig } from '../types.ts';

// Data-driven Characteristic kit for Reika (MB, B, 175 cm — Kaze Sports Academy).
export const REIKA_KIT: CharacterKitConfig = {
  characterId: 'reika',
  displayName: 'Reika',
  role: 'MB',
  rarity: 'B',
  heightCm: 175,
  spikeStyle: 'standard',
  characteristics: [
    {
      id: 'reika_gale_veil',
      name: 'Gale Veil',
      primitive: 'one_touch_soft_lift',
      category: 'trigger',
      summary: 'Chắn chạm nhẹ (Soft Block) giảm 22% lực văng để đội dễ tổ chức phản công.',
      description:
        'Hấp thụ xung lực của cú đập mạnh bằng cổ tay mềm giúp bóng rơi gọn trong sân nhà.',
      triggers: ['onBlockContact'],
      params: {
        softLiftReboundMult: 0.78,
      },
      visualHints: {
        primaryColor: '#2B8FA3',
        secondaryColor: '#9CE9F7',
      },
    },
    {
      id: 'reika_wind_counter',
      name: 'Wind Counter',
      primitive: 'one_touch_counter_buff',
      category: 'trigger',
      summary: 'Sau Soft Block hoặc cứu bóng nặng (Heavy Dig), tăng +16% lực tấn công trong 5.2s.',
      description:
        'Chuyển hóa trạng thái ngay lập tức từ phòng ngự sang phản công nhanh.',
      triggers: ['onBlockContact', 'onReceiveContact'],
      params: {
        durationSec: 5.2,
        counterAttackMult: 1.16,
        triggerOnHeavyDig: true,
      },
    },
    {
      id: 'reika_breeze_cushion',
      name: 'Breeze Cushion',
      primitive: 'perfect_defense',
      category: 'passive',
      summary: 'Giảm 22% sai số đỡ bóng và mở rộng +12% khung Perfect Receive.',
      description:
        'Phản xạ phòng thủ ổn định giúp Reika bọc lót tốt cả ở tuyến sau.',
      params: {
        defenseErrorMult: 0.78,
        receiveTimingWindowMult: 1.12,
      },
    },
  ],
  conditionProfile: {
    engagedSensitivity: 1.0,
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
      characteristicBonusSummary: 'Gale Veil giảm lực văng bóng sau Soft Block còn 0.74x.',
      paramOverrides: { softLiftReboundMult: 0.74 },
    },
    {
      level: 2,
      statCapBonus: 4,
      characteristicBonusSummary: 'Breeze Cushion giảm 26% sai số đỡ bóng.',
      paramOverrides: { defenseErrorMult: 0.74 },
    },
    {
      level: 3,
      statCapBonus: 6,
      characteristicBonusSummary: 'Wind Counter tăng lực phản công lên +20%.',
      paramOverrides: { counterAttackMult: 1.2 },
    },
    {
      level: 4,
      statCapBonus: 7,
      characteristicBonusSummary: 'Kéo dài thời gian hiệu lực Wind Counter lên 6.0 giây.',
      paramOverrides: { durationSec: 6.0 },
    },
    {
      level: 5,
      statCapBonus: 9,
      characteristicBonusSummary: 'Màn gió Kaze: mở rộng khung Perfect Receive lên 1.18x.',
      paramOverrides: { receiveTimingWindowMult: 1.18, counterAttackMult: 1.23 },
    },
  ],
  aiHints: {
    preferredAttackTypes: ['quick', 'open'],
    blockEvasionBias: 0.55,
    aggressionBias: 0.58,
    receiveRiskTolerance: 0.8,
  },
};
