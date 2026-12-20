import type { CharacterKitConfig } from '../types.ts';

// Data-driven Characteristic kit for Valkyrie (MB, S+, 183 cm — Hoshizora National).
export const VALKYRIE_KIT: CharacterKitConfig = {
  characterId: 'valkyrie',
  displayName: 'Valkyrie',
  role: 'MB',
  rarity: 'S+',
  heightCm: 183,
  spikeStyle: 'standard',
  characteristics: [
    {
      id: 'valkyrie_aegis_of_polaris',
      name: 'Aegis of Polaris',
      primitive: 'block_hold_charge',
      category: 'input_gauge',
      summary: 'Giữ NHẢY gần lưới để tụ lực nhảy chắn tới 1.25x (vượt 4m); >= 78% tạo chắn KHÔNG THỂ VỠ!',
      description:
        'Dồn trọng tâm nạp năng lượng Bắc Đẩu trước khi bật nhảy chắn; gia tăng chiều cao với lưới và vô hiệu hóa Block Break.',
      triggers: ['onJumpTakeoff'],
      params: {
        chargeDurationSec: 0.54,
        minJumpBoostGauge: 0.18,
        maxJumpHeightMult: 1.25,
        unbreakableThreshold: 0.78,
        blockHeightBonus: 0.18,
      },
      visualHints: {
        primaryColor: '#4E5CE6',
        secondaryColor: '#FFE27A',
        calloutText: 'AEGIS OF POLARIS!',
      },
    },
    {
      id: 'valkyrie_north_star_resolve',
      name: 'North Star Resolve',
      primitive: 'ace_blocker_stack',
      category: 'passive',
      summary: 'Khi bị đối thủ ghi Ace hoặc Block Break, tích tầng Bắc Đẩu (tối đa 4): +5% Công, +3% Nhảy & -5% Sai số thủ/tầng.',
      description:
        'Càng gặp thử thách khắc nghiệt, chiến thần Bắc Đẩu càng trở nên đáng sợ hơn.',
      triggers: ['onPointScored', 'onBlockContact'],
      params: {
        stackKey: 'north_star',
        stackTrigger: 'opp_ace_or_block_break',
        maxStacks: 4,
        attackPerStack: 0.05,
        jumpPerStack: 0.03,
        blockHeightPerStack: 0.025,
        defenseErrorReductionPerStack: 0.05,
        reactToTeamBlockBreak: true,
      },
    },
    {
      id: 'valkyrie_polaris_counter',
      name: 'Polaris Counter',
      primitive: 'one_touch_counter_buff',
      category: 'trigger',
      summary: 'Sau Soft Block hoặc cứu bóng nặng (Heavy Dig), tăng +18% lực tấn công trong 5.5s.',
      description:
        'Phản công trung tâm sấm sét ngay sau khi khóa thành công mũi nhọn đối thủ.',
      triggers: ['onBlockContact', 'onReceiveContact'],
      params: {
        durationSec: 5.5,
        counterAttackMult: 1.18,
        triggerOnHeavyDig: true,
      },
    },
    {
      id: 'valkyrie_sovereign_wingspan',
      name: 'Sovereign Wingspan',
      primitive: 'wide_wingspan',
      category: 'passive',
      summary: 'Sải tay vượt trội tăng +22% bề rộng và +8% chiều cao vùng chắn lưới.',
      description:
        'Áp đảo hoàn toàn bầu trời trên lưới nhờ hình thể và sải tay dài nhất giải.',
      params: {
        wingspanWidthMult: 1.22,
        wingspanHeightMult: 1.08,
      },
    },
    {
      id: 'valkyrie_starlight_crush',
      name: 'Starlight Crush',
      primitive: 'block_heal_shield',
      category: 'trigger',
      summary: 'Chắn cứng (Kill/Recoil Block) bào mòn ngay 16 điểm Khiên Đội đối phương.',
      description:
        'Áp lực tâm lý cực lớn sau mỗi lần bị Valkyrie chắn bật thẳng xuống sân.',
      triggers: ['onBlockContact'],
      params: {
        mode: 'drain_opp_shield',
        onlyHardBlock: true,
        drainAmount: 16,
      },
    },
  ],
  conditionProfile: {
    engagedSensitivity: 1.1,
    workedUpSensitivity: 1.18,
    carelessSensitivity: 0.65,
    discouragedSensitivity: 0.55,
    startingState: 'engaged',
    momentumDecayPerRally: 0.08,
    immunities: ['discouraged', 'careless'],
  },
  breakthroughs: [
    {
      level: 1,
      statCapBonus: 3,
      characteristicBonusSummary: 'Aegis of Polaris tụ lực nhanh hơn (0.48s).',
      paramOverrides: { chargeDurationSec: 0.48 },
    },
    {
      level: 2,
      statCapBonus: 6,
      characteristicBonusSummary: 'Starlight Crush bào mòn 22 điểm Khiên đối phương khi chắn cứng.',
      paramOverrides: { drainAmount: 22 },
    },
    {
      level: 3,
      statCapBonus: 9,
      characteristicBonusSummary: 'Aegis of Polaris giảm ngưỡng chắn bất khả xâm phạm xuống 70%.',
      paramOverrides: { unbreakableThreshold: 0.7 },
    },
    {
      level: 4,
      statCapBonus: 12,
      characteristicBonusSummary: 'North Star Resolve tích tối đa 5 tầng Bắc Đẩu.',
      paramOverrides: { maxStacks: 5 },
    },
    {
      level: 5,
      statCapBonus: 15,
      characteristicBonusSummary: 'Chiến thần Bắc Đẩu: bật nhảy chắn tối đa 1.3x và +22% lực phản công.',
      paramOverrides: { maxJumpHeightMult: 1.3, counterAttackMult: 1.22 },
    },
  ],
  aiHints: {
    preferredAttackTypes: ['quick', 'fast', 'open'],
    blockEvasionBias: 0.55,
    aggressionBias: 0.88,
    receiveRiskTolerance: 0.7,
  },
};
