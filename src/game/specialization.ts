import type { CharacterAttributes, PlayerRole } from './types';

export type SpecializationBranch = 'offense' | 'defense' | 'identity' | 'weakness';

export type SpecializationTier = 'growth' | 'enhancement' | 'tactics' | 'core' | 'unique';

export type SpecializationUnlockPointType =
  | 'ws_offense'
  | 'ws_defense'
  | 'ws_identity'
  | 'mb_offense'
  | 'mb_defense'
  | 'mb_identity'
  | 's_offense'
  | 's_defense'
  | 's_identity';

export type SpecializationUnlockPointPool = Record<SpecializationUnlockPointType, number>;

export const ALL_SPECIALIZATION_UNLOCK_POINT_TYPES: readonly SpecializationUnlockPointType[] = [
  'ws_offense',
  'ws_defense',
  'ws_identity',
  'mb_offense',
  'mb_defense',
  'mb_identity',
  's_offense',
  's_defense',
  's_identity',
] as const;

export const SPECIALIZATION_TIER_ORDER: readonly SpecializationTier[] = [
  'growth',
  'enhancement',
  'tactics',
  'core',
  'unique',
] as const;

export const SPECIALIZATION_TIER_LABELS: Record<SpecializationTier, string> = {
  growth: 'I · Tăng Trưởng',
  enhancement: 'II · Cường Hóa',
  tactics: 'III · Chiến Thuật',
  core: 'IV · Cốt Lõi',
  unique: 'V · Độc Bản',
};

export const SPECIALIZATION_BRANCH_LABELS: Record<SpecializationBranch, string> = {
  offense: 'Tấn Công',
  defense: 'Phòng Thủ',
  identity: 'Bản Sắc',
  weakness: 'Điểm Yếu (+AP)',
};

export const SPECIALIZATION_UNLOCK_POINT_LABELS: Record<SpecializationUnlockPointType, string> = {
  ws_offense: 'Ấn Chủ Công · Công',
  ws_defense: 'Ấn Chủ Công · Thủ',
  ws_identity: 'Ấn Chủ Công · Bản Sắc',
  mb_offense: 'Ấn Phụ Công · Công',
  mb_defense: 'Ấn Phụ Công · Thủ',
  mb_identity: 'Ấn Phụ Công · Bản Sắc',
  s_offense: 'Ấn Chuyền Hai · Công',
  s_defense: 'Ấn Chuyền Hai · Thủ',
  s_identity: 'Ấn Chuyền Hai · Bản Sắc',
};

export interface SpecializationNodeEffect {
  statDeltaPerLevel?: Partial<CharacterAttributes>;
  attackPowerBonusPerLevel?: number;
  frontRowAttackPowerPenaltyPerLevel?: number;
  backRowAttackPowerBonusPerLevel?: number;
  blockBreakBonusPerLevel?: number;
  blockReachBonusPerLevel?: number;
  setPrecisionBonusPerLevel?: number;
  receiveWindowBonusPerLevel?: number;
  servePowerBonusPerLevel?: number;
  shieldMitigationBonusPerLevel?: number;
  shieldDamageBonusPerLevel?: number;
  staminaCostSaveBonusPerLevel?: number;
  gaugeChargeSpeedBonusPerLevel?: number;
  conditionEngagedWeightDeltaPerLevel?: number;
  conditionWorkedUpWeightDeltaPerLevel?: number;
  conditionDiscouragedMitigationPerLevel?: number;
  paramOverridesPerLevel?: Record<string, number>;
  paramDeltaPerLevel?: Record<string, number>;
  ignoreWorkedUpJumpPenalty?: boolean;
  convertDiscouragedToWorkedUp?: boolean;
  celestialConvertDiscouragedAtStacks?: number;
  stuffBlockDrainOpponentGaugeRatio?: number;
  silentReaperDiscouragedOnShieldBreak?: boolean;
  zeroBreathStepGustStaminaMult?: number;
  paradoxEchoTeamBuffPerStack?: number;
  paradoxEchoMaxStacks?: number;
  velvetBaitEngagedOnDump?: boolean;
}

export interface SpecializationUniqueOverride {
  name: string;
  summary: string;
  effect: SpecializationNodeEffect;
}

export interface SpecializationNodeDef {
  id: string;
  role: PlayerRole;
  branch: SpecializationBranch;
  tier: SpecializationTier;
  name: string;
  summary: string;
  maxLevel: number;
  apCostPerLevel: number;
  bonusApPerLevel?: number;
  unlockCost: {
    pointType?: SpecializationUnlockPointType;
    amount: number;
  };
  prerequisiteNodeIds: readonly string[];
  effect: SpecializationNodeEffect;
  uniqueCharacterOverrides?: Readonly<Record<string, SpecializationUniqueOverride>>;
}

export type CharacterSpecPresetId = 'spec_1' | 'spec_2' | 'spec_3';

export interface CharacterSpecPreset {
  id: CharacterSpecPresetId;
  name: string;
  allocations: Record<string, number>;
}

export interface CharacterSpecializationState {
  activePresetIndex: 0 | 1 | 2;
  unlockedNodes: string[];
  presets: [CharacterSpecPreset, CharacterSpecPreset, CharacterSpecPreset];
}

export interface CharacterAPBreakdown {
  baseAp: number;
  statScalingAp: number;
  breakthroughAp: number;
  weaknessBonusAp: number;
  totalAp: number;
}

export interface ResolvedSpecializationModifiers {
  statBonus: Partial<CharacterAttributes>;
  bonusApFromWeakness: number;
  spentAp: number;
  totalApBudget: number;
  availableAp: number;
  attackPowerBonus: number;
  frontRowAttackPowerPenalty: number;
  backRowAttackPowerBonus: number;
  blockBreakBonus: number;
  blockReachBonus: number;
  setPrecisionBonus: number;
  receiveWindowBonus: number;
  servePowerBonus: number;
  shieldMitigationBonus: number;
  shieldDamageBonus: number;
  staminaCostSaveBonus: number;
  gaugeChargeSpeedBonus: number;
  conditionEngagedWeightDelta: number;
  conditionWorkedUpWeightDelta: number;
  conditionDiscouragedMitigation: number;
  paramOverrides: Record<string, number>;
  paramDeltas: Record<string, number>;
  ignoreWorkedUpJumpPenalty: boolean;
  convertDiscouragedToWorkedUp: boolean;
  celestialConvertDiscouragedAtStacks: number;
  stuffBlockDrainOpponentGaugeRatio: number;
  silentReaperDiscouragedOnShieldBreak: boolean;
  zeroBreathStepGustStaminaMult: number;
  paradoxEchoTeamBuffPerStack: number;
  paradoxEchoMaxStacks: number;
  velvetBaitEngagedOnDump: boolean;
  activeWeaknessNodeIds: string[];
  activeUniqueNodeIds: string[];
}

export const BASE_SPECIALIZATION_AP = 41;
export const STAT_SCALING_THRESHOLD = 600;
export const STAT_SCALING_DIVISOR = 8;
export const AP_PER_BREAKTHROUGH_LEVEL = 2;

/**
 * Pure deterministic AP budget formula:
 * 41 + floor(max(0, totalStats - 600) / 8) + breakthroughLevel * 2 + activeWeaknessBonusAP
 */
export function calculateCharacterAPBreakdown(
  baseAndUpgradedTotalStats: number,
  breakthroughLevel: number,
  activeWeaknessBonusAP: number = 0
): CharacterAPBreakdown {
  const safeTotalStats = Number.isFinite(baseAndUpgradedTotalStats)
    ? Math.max(0, baseAndUpgradedTotalStats)
    : 600;
  const safeBt = Number.isFinite(breakthroughLevel)
    ? Math.max(0, Math.min(5, Math.floor(breakthroughLevel)))
    : 0;
  const safeWeakness = Number.isFinite(activeWeaknessBonusAP)
    ? Math.max(0, Math.floor(activeWeaknessBonusAP))
    : 0;

  const baseAp = BASE_SPECIALIZATION_AP;
  const statScalingAp = Math.floor(
    Math.max(0, safeTotalStats - STAT_SCALING_THRESHOLD) / STAT_SCALING_DIVISOR
  );
  const breakthroughAp = safeBt * AP_PER_BREAKTHROUGH_LEVEL;
  const weaknessBonusAp = safeWeakness;

  return {
    baseAp,
    statScalingAp,
    breakthroughAp,
    weaknessBonusAp,
    totalAp: baseAp + statScalingAp + breakthroughAp + weaknessBonusAp,
  };
}

export function calculateCharacterAPBudget(
  baseAndUpgradedTotalStats: number,
  breakthroughLevel: number,
  activeWeaknessBonusAP: number = 0
): number {
  return calculateCharacterAPBreakdown(
    baseAndUpgradedTotalStats,
    breakthroughLevel,
    activeWeaknessBonusAP
  ).totalAp;
}

export function getRoleUnlockPointTypes(role: PlayerRole): [
  SpecializationUnlockPointType,
  SpecializationUnlockPointType,
  SpecializationUnlockPointType,
] {
  if (role === 'WS') return ['ws_offense', 'ws_defense', 'ws_identity'];
  if (role === 'MB') return ['mb_offense', 'mb_defense', 'mb_identity'];
  return ['s_offense', 's_defense', 's_identity'];
}

export function createDefaultUnlockPointPool(initialAmount: number = 4): SpecializationUnlockPointPool {
  const safe = Math.max(0, Math.floor(initialAmount));
  return {
    ws_offense: safe,
    ws_defense: safe,
    ws_identity: safe,
    mb_offense: safe,
    mb_defense: safe,
    mb_identity: safe,
    s_offense: safe,
    s_defense: safe,
    s_identity: safe,
  };
}

export function createDefaultCharacterSpecializationState(): CharacterSpecializationState {
  return {
    activePresetIndex: 0,
    unlockedNodes: [],
    presets: [
      { id: 'spec_1', name: 'Preset 1', allocations: {} },
      { id: 'spec_2', name: 'Preset 2', allocations: {} },
      { id: 'spec_3', name: 'Preset 3', allocations: {} },
    ],
  };
}

// ============================================================================
// 1. Wing Spiker (WS) Specialization Tree
// ============================================================================
const WS_SPECIALIZATION_TREE: readonly SpecializationNodeDef[] = [
  // Offense Branch
  {
    id: 'ws_offense_growth',
    role: 'WS',
    branch: 'offense',
    tier: 'growth',
    name: 'Cổ Tay Đại Bác',
    summary: '+2 Tấn công & +1.5% lực đập mỗi cấp.',
    maxLevel: 3,
    apCostPerLevel: 3,
    unlockCost: { pointType: 'ws_offense', amount: 1 },
    prerequisiteNodeIds: [],
    effect: {
      statDeltaPerLevel: { attack: 2 },
      attackPowerBonusPerLevel: 0.015,
    },
  },
  {
    id: 'ws_offense_enhancement',
    role: 'WS',
    branch: 'offense',
    tier: 'enhancement',
    name: 'Đà Nhảy Bùng Nổ',
    summary: '+2 Bật nhảy & +1 Tấn công mỗi cấp.',
    maxLevel: 3,
    apCostPerLevel: 4,
    unlockCost: { pointType: 'ws_offense', amount: 1 },
    prerequisiteNodeIds: ['ws_offense_growth'],
    effect: {
      statDeltaPerLevel: { jump: 2, attack: 1 },
      attackPowerBonusPerLevel: 0.01,
    },
  },
  {
    id: 'ws_offense_tactics',
    role: 'WS',
    branch: 'offense',
    tier: 'tactics',
    name: 'Góc Đập Xuyên Chắn',
    summary: '+5% khả năng Phá Chắn & +6% sát thương Khiên Đội mỗi cấp.',
    maxLevel: 2,
    apCostPerLevel: 5,
    unlockCost: { pointType: 'ws_offense', amount: 2 },
    prerequisiteNodeIds: ['ws_offense_enhancement'],
    effect: {
      blockBreakBonusPerLevel: 0.05,
      shieldDamageBonusPerLevel: 0.06,
    },
  },
  {
    id: 'ws_offense_core',
    role: 'WS',
    branch: 'offense',
    tier: 'core',
    name: ' Pháo Kích Hàng Sau (Pipe)',
    summary: '+3 Tấn công, +2 Giao bóng & +4% uy lực đập hàng sau mỗi cấp.',
    maxLevel: 2,
    apCostPerLevel: 6,
    unlockCost: { pointType: 'ws_offense', amount: 2 },
    prerequisiteNodeIds: ['ws_offense_tactics'],
    effect: {
      statDeltaPerLevel: { attack: 3, serve: 2 },
      backRowAttackPowerBonusPerLevel: 0.04,
      servePowerBonusPerLevel: 0.025,
    },
  },
  {
    id: 'ws_offense_unique',
    role: 'WS',
    branch: 'offense',
    tier: 'unique',
    name: 'Mũi Nhọn Hủy Diệt',
    summary: '+4 Tấn công, +2 Bật nhảy, +8% Phá Chắn & mở hiệu ứng Độc Bản.',
    maxLevel: 1,
    apCostPerLevel: 10,
    unlockCost: { pointType: 'ws_offense', amount: 3 },
    prerequisiteNodeIds: ['ws_offense_core'],
    effect: {
      statDeltaPerLevel: { attack: 4, jump: 2 },
      blockBreakBonusPerLevel: 0.08,
      attackPowerBonusPerLevel: 0.04,
    },
    uniqueCharacterOverrides: {
      nishikawa: {
        name: 'Thiên Lôi Cực Đỉnh (Energize Max)',
        summary: 'Tăng trần nhảy Energize lên 1.32x (+0.07), +4 Tấn công & +14% sát thương Khiên.',
        effect: {
          statDeltaPerLevel: { attack: 4, jump: 3 },
          paramOverridesPerLevel: { maxJumpHeightMult: 1.32 },
          shieldDamageBonusPerLevel: 0.14,
          attackPowerBonusPerLevel: 0.05,
        },
      },
      akira: {
        name: 'Siêu Tân Tinh Xuyên Phá',
        summary: 'Tăng mạnh khả năng Phá Chắn khi tụ đầy (+18% Block Break) & +5 Tấn công.',
        effect: {
          statDeltaPerLevel: { attack: 5, jump: 2 },
          paramOverridesPerLevel: { fullChargeBlockBreakBonus: 0.4 },
          blockBreakBonusPerLevel: 0.18,
          attackPowerBonusPerLevel: 0.05,
        },
      },
      sora: {
        name: 'Thiên Thạch Đỏ Rực (Scarlet Meteor EX)',
        summary: 'Rút ngắn tụ lực Scarlet Meteor còn 0.42s, tăng Sliding Pierce 0.98 & +4 Tấn công.',
        effect: {
          statDeltaPerLevel: { attack: 4, jump: 2 },
          paramOverridesPerLevel: {
            chargeDurationSec: 0.42,
            slidingPiercePower: 0.98,
          },
          blockBreakBonusPerLevel: 0.12,
        },
      },
      nc_nhan: {
        name: 'Tử Thần Thầm Lặng (Silent Reaper)',
        summary: 'Trong trạng thái Red Overdrive, gây Vỡ Khiên (Shield Break) lập tức đẩy người đỡ vào Nản Lòng (Discouraged), +5 Tấn công & +15% sát thương Khiên.',
        effect: {
          statDeltaPerLevel: { attack: 5, jump: 3 },
          shieldDamageBonusPerLevel: 0.15,
          blockBreakBonusPerLevel: 0.14,
          attackPowerBonusPerLevel: 0.05,
          silentReaperDiscouragedOnShieldBreak: true,
        },
      },
    },
  },

  // Defense Branch
  {
    id: 'ws_defense_growth',
    role: 'WS',
    branch: 'defense',
    tier: 'growth',
    name: 'Bước Chân Linh Hoạt',
    summary: '+2 Phòng thủ & +1 Tốc độ mỗi cấp.',
    maxLevel: 3,
    apCostPerLevel: 3,
    unlockCost: { pointType: 'ws_defense', amount: 1 },
    prerequisiteNodeIds: [],
    effect: {
      statDeltaPerLevel: { defense: 2, speed: 1 },
      receiveWindowBonusPerLevel: 0.015,
    },
  },
  {
    id: 'ws_defense_enhancement',
    role: 'WS',
    branch: 'defense',
    tier: 'enhancement',
    name: 'Nhịp Thở Bền Bỉ',
    summary: '+2 Thể lực & giảm 4% tiêu hao thể lực mỗi cấp.',
    maxLevel: 3,
    apCostPerLevel: 4,
    unlockCost: { pointType: 'ws_defense', amount: 1 },
    prerequisiteNodeIds: ['ws_defense_growth'],
    effect: {
      statDeltaPerLevel: { stamina: 2 },
      staminaCostSaveBonusPerLevel: 0.04,
    },
  },
  {
    id: 'ws_defense_tactics',
    role: 'WS',
    branch: 'defense',
    tier: 'tactics',
    name: 'Hấp Thụ Xung Lực',
    summary: 'Giảm 6% sát thương lên Khiên Đội khi đỡ bóng mỗi cấp.',
    maxLevel: 2,
    apCostPerLevel: 5,
    unlockCost: { pointType: 'ws_defense', amount: 2 },
    prerequisiteNodeIds: ['ws_defense_enhancement'],
    effect: {
      shieldMitigationBonusPerLevel: 0.06,
      receiveWindowBonusPerLevel: 0.025,
    },
  },
  {
    id: 'ws_defense_core',
    role: 'WS',
    branch: 'defense',
    tier: 'core',
    name: 'Phản Công Nhịp Một',
    summary: '+3 Phòng thủ, +2 Tốc độ & kháng trạng thái Nản Lòng +12% mỗi cấp.',
    maxLevel: 2,
    apCostPerLevel: 6,
    unlockCost: { pointType: 'ws_defense', amount: 2 },
    prerequisiteNodeIds: ['ws_defense_tactics'],
    effect: {
      statDeltaPerLevel: { defense: 3, speed: 2 },
      conditionDiscouragedMitigationPerLevel: 0.12,
    },
  },
  {
    id: 'ws_defense_unique',
    role: 'WS',
    branch: 'defense',
    tier: 'unique',
    name: 'Pháo Đài Hàng Sau',
    summary: '+4 Phòng thủ, +4 Thể lực & +10% giảm sát thương Khiên Đội.',
    maxLevel: 1,
    apCostPerLevel: 10,
    unlockCost: { pointType: 'ws_defense', amount: 3 },
    prerequisiteNodeIds: ['ws_defense_core'],
    effect: {
      statDeltaPerLevel: { defense: 4, stamina: 4 },
      shieldMitigationBonusPerLevel: 0.1,
      staminaCostSaveBonusPerLevel: 0.06,
    },
  },

  // Identity Branch
  {
    id: 'ws_identity_growth',
    role: 'WS',
    branch: 'identity',
    tier: 'growth',
    name: 'Tập Trung Cao Độ',
    summary: '+2 Kỹ thuật & +6% tốc độ nạp Gauge mỗi cấp.',
    maxLevel: 3,
    apCostPerLevel: 3,
    unlockCost: { pointType: 'ws_identity', amount: 1 },
    prerequisiteNodeIds: [],
    effect: {
      statDeltaPerLevel: { technique: 2 },
      gaugeChargeSpeedBonusPerLevel: 0.06,
    },
  },
  {
    id: 'ws_identity_enhancement',
    role: 'WS',
    branch: 'identity',
    tier: 'enhancement',
    name: 'Nhịp Độ Hưng Phấn',
    summary: '+2 Giao bóng & tăng +10% tốc độ vào trạng thái Nhập Tâm / Hưng Phấn mỗi cấp.',
    maxLevel: 3,
    apCostPerLevel: 4,
    unlockCost: { pointType: 'ws_identity', amount: 1 },
    prerequisiteNodeIds: ['ws_identity_growth'],
    effect: {
      statDeltaPerLevel: { serve: 2 },
      conditionEngagedWeightDeltaPerLevel: 0.1,
      conditionWorkedUpWeightDeltaPerLevel: 0.1,
    },
  },
  {
    id: 'ws_identity_tactics',
    role: 'WS',
    branch: 'identity',
    tier: 'tactics',
    name: 'Nhãn Quan Sát Thủ',
    summary: '+2 Kỹ thuật, +2 Tốc độ & +8% tốc độ nạp Gauge mỗi cấp.',
    maxLevel: 2,
    apCostPerLevel: 5,
    unlockCost: { pointType: 'ws_identity', amount: 2 },
    prerequisiteNodeIds: ['ws_identity_enhancement'],
    effect: {
      statDeltaPerLevel: { technique: 2, speed: 2 },
      gaugeChargeSpeedBonusPerLevel: 0.08,
    },
  },
  {
    id: 'ws_identity_core',
    role: 'WS',
    branch: 'identity',
    tier: 'core',
    name: 'Trạng Thái Đỉnh Cao',
    summary: '+3 Bật nhảy, +2 Kỹ thuật & +15% duy trì tâm lý tích cực mỗi cấp.',
    maxLevel: 2,
    apCostPerLevel: 6,
    unlockCost: { pointType: 'ws_identity', amount: 2 },
    prerequisiteNodeIds: ['ws_identity_tactics'],
    effect: {
      statDeltaPerLevel: { jump: 3, technique: 2 },
      conditionEngagedWeightDeltaPerLevel: 0.15,
    },
  },
  {
    id: 'ws_identity_unique',
    role: 'WS',
    branch: 'identity',
    tier: 'unique',
    name: 'Bản Năng Chủ Công',
    summary: '+3 Tấn công, +3 Kỹ thuật, +12% nạp Gauge & mở hiệu ứng Độc Bản.',
    maxLevel: 1,
    apCostPerLevel: 10,
    unlockCost: { pointType: 'ws_identity', amount: 3 },
    prerequisiteNodeIds: ['ws_identity_core'],
    effect: {
      statDeltaPerLevel: { attack: 3, technique: 3 },
      gaugeChargeSpeedBonusPerLevel: 0.12,
      attackPowerBonusPerLevel: 0.03,
    },
    uniqueCharacterOverrides: {
      nishikawa: {
        name: 'Song Kích Lôi Quang (Double Spike EX)',
        summary: 'Tăng uy lực cú vung tay lần 2 trên không lên 1.27x (+12%) & +15% tốc độ nạp Energize.',
        effect: {
          statDeltaPerLevel: { attack: 3, jump: 3 },
          paramOverridesPerLevel: { secondSwingLowPowerBonusMult: 1.27 },
          gaugeChargeSpeedBonusPerLevel: 0.15,
        },
      },
      akira: {
        name: 'Quang Tâm Thần Tốc (Starlight Reticle EX)',
        summary: 'Tăng tốc độ di chuyển tâm ngắm Aiming thêm +220 px/s (lên 760) & +4 Kỹ thuật.',
        effect: {
          statDeltaPerLevel: { technique: 4, attack: 2 },
          paramDeltaPerLevel: { reticleSpeedPxPerSec: 220 },
          paramOverridesPerLevel: { reticleSpeedPxPerSec: 760 },
        },
      },
      aoi: {
        name: 'Cuồng Phong Bất Khuất (Gale Unbound)',
        summary: 'Xóa bỏ hoàn toàn phạt giảm Bật nhảy khi đang Hưng Phấn (Worked Up), +4 Bật nhảy & +4 Tốc độ.',
        effect: {
          statDeltaPerLevel: { jump: 4, speed: 4 },
          ignoreWorkedUpJumpPenalty: true,
          conditionWorkedUpWeightDeltaPerLevel: 0.25,
        },
      },
      nc_nhan: {
        name: 'Bước Chân Vô Thanh (Zero-Breath Step)',
        summary: 'Giảm -40% thể lực tiêu hao khi lướt Phantom Gust, mở rộng góc đập chéo (Cut Spike) & +4 Tốc độ.',
        effect: {
          statDeltaPerLevel: { speed: 4, technique: 4 },
          staminaCostSaveBonusPerLevel: 0.16,
          zeroBreathStepGustStaminaMult: 0.6,
          paramOverridesPerLevel: {
            gustStaminaCostMult: 0.6,
            cutSpinBonus: 28,
            cutPowerMult: 1.14,
          },
        },
      },
    },
  },

  // Weakness Branch (+AP Trade-offs)
  {
    id: 'ws_weak_serve',
    role: 'WS',
    branch: 'weakness',
    tier: 'growth',
    name: 'Hy Sinh Giao Bóng',
    summary: 'Giảm -6 Giao bóng để nhận thêm +5 AP Chuyên Hóa.',
    maxLevel: 1,
    apCostPerLevel: 0,
    bonusApPerLevel: 5,
    unlockCost: { amount: 0 },
    prerequisiteNodeIds: [],
    effect: {
      statDeltaPerLevel: { serve: -6 },
    },
  },
  {
    id: 'ws_weak_block',
    role: 'WS',
    branch: 'weakness',
    tier: 'enhancement',
    name: 'Bỏ Chắn Trên Lưới',
    summary: 'Giảm -6 Chắn bóng để nhận thêm +6 AP Chuyên Hóa.',
    maxLevel: 1,
    apCostPerLevel: 0,
    bonusApPerLevel: 6,
    unlockCost: { amount: 0 },
    prerequisiteNodeIds: [],
    effect: {
      statDeltaPerLevel: { block: -6 },
    },
  },
  {
    id: 'ws_weak_defense',
    role: 'WS',
    branch: 'weakness',
    tier: 'tactics',
    name: 'Dồn Toàn Lực Công',
    summary: 'Giảm -5 Phòng thủ để nhận thêm +5 AP Chuyên Hóa.',
    maxLevel: 1,
    apCostPerLevel: 0,
    bonusApPerLevel: 5,
    unlockCost: { amount: 0 },
    prerequisiteNodeIds: [],
    effect: {
      statDeltaPerLevel: { defense: -5 },
    },
  },
  {
    id: 'ws_weak_front_row',
    role: 'WS',
    branch: 'weakness',
    tier: 'core',
    name: 'Chuyên Gia Hàng Sau',
    summary: 'Giảm -6% lực đập hàng trước & -5 Chắn bóng, đổi lại +4% lực đập hàng sau & +8 AP.',
    maxLevel: 1,
    apCostPerLevel: 0,
    bonusApPerLevel: 8,
    unlockCost: { amount: 0 },
    prerequisiteNodeIds: [],
    effect: {
      statDeltaPerLevel: { block: -5 },
      frontRowAttackPowerPenaltyPerLevel: 0.06,
      backRowAttackPowerBonusPerLevel: 0.04,
    },
  },
];

// ============================================================================
// 2. Middle Blocker (MB) Specialization Tree
// ============================================================================
const MB_SPECIALIZATION_TREE: readonly SpecializationNodeDef[] = [
  // Offense Branch
  {
    id: 'mb_offense_growth',
    role: 'MB',
    branch: 'offense',
    tier: 'growth',
    name: 'Đập Nhanh Chớp Nhoáng',
    summary: '+2 Tấn công & +1.5% uy lực Quick Spike mỗi cấp.',
    maxLevel: 3,
    apCostPerLevel: 3,
    unlockCost: { pointType: 'mb_offense', amount: 1 },
    prerequisiteNodeIds: [],
    effect: {
      statDeltaPerLevel: { attack: 2 },
      attackPowerBonusPerLevel: 0.015,
    },
  },
  {
    id: 'mb_offense_enhancement',
    role: 'MB',
    branch: 'offense',
    tier: 'enhancement',
    name: 'Bật Cao Giữa Lưới',
    summary: '+2 Bật nhảy & +1 Tấn công mỗi cấp.',
    maxLevel: 3,
    apCostPerLevel: 4,
    unlockCost: { pointType: 'mb_offense', amount: 1 },
    prerequisiteNodeIds: ['mb_offense_growth'],
    effect: {
      statDeltaPerLevel: { jump: 2, attack: 1 },
    },
  },
  {
    id: 'mb_offense_tactics',
    role: 'MB',
    branch: 'offense',
    tier: 'tactics',
    name: 'Áp Lực Trung Tâm',
    summary: '+5% Phá Chắn & +6% sát thương Khiên Đội mỗi cấp.',
    maxLevel: 2,
    apCostPerLevel: 5,
    unlockCost: { pointType: 'mb_offense', amount: 2 },
    prerequisiteNodeIds: ['mb_offense_enhancement'],
    effect: {
      blockBreakBonusPerLevel: 0.05,
      shieldDamageBonusPerLevel: 0.06,
    },
  },
  {
    id: 'mb_offense_core',
    role: 'MB',
    branch: 'offense',
    tier: 'core',
    name: 'Mũi Giáo Phối Hợp',
    summary: '+3 Tấn công, +2 Bật nhảy & +2.5% lực đập mỗi cấp.',
    maxLevel: 2,
    apCostPerLevel: 6,
    unlockCost: { pointType: 'mb_offense', amount: 2 },
    prerequisiteNodeIds: ['mb_offense_tactics'],
    effect: {
      statDeltaPerLevel: { attack: 3, jump: 2 },
      attackPowerBonusPerLevel: 0.025,
    },
  },
  {
    id: 'mb_offense_unique',
    role: 'MB',
    branch: 'offense',
    tier: 'unique',
    name: 'Búa Tạ Trên Lưới',
    summary: '+4 Tấn công, +3 Bật nhảy & +10% sát thương Khiên Đội.',
    maxLevel: 1,
    apCostPerLevel: 10,
    unlockCost: { pointType: 'mb_offense', amount: 3 },
    prerequisiteNodeIds: ['mb_offense_core'],
    effect: {
      statDeltaPerLevel: { attack: 4, jump: 3 },
      shieldDamageBonusPerLevel: 0.1,
      attackPowerBonusPerLevel: 0.04,
    },
  },

  // Defense Branch
  {
    id: 'mb_defense_growth',
    role: 'MB',
    branch: 'defense',
    tier: 'growth',
    name: 'Bức Tường Sắt',
    summary: '+2 Chắn bóng & +3% tầm chắn trên lưới mỗi cấp.',
    maxLevel: 3,
    apCostPerLevel: 3,
    unlockCost: { pointType: 'mb_defense', amount: 1 },
    prerequisiteNodeIds: [],
    effect: {
      statDeltaPerLevel: { block: 2 },
      blockReachBonusPerLevel: 0.03,
    },
  },
  {
    id: 'mb_defense_enhancement',
    role: 'MB',
    branch: 'defense',
    tier: 'enhancement',
    name: 'Bắt Nhịp Đập Bóng',
    summary: '+2 Chắn bóng, +1 Phòng thủ & giảm 4% sát thương Khiên Đội mỗi cấp.',
    maxLevel: 3,
    apCostPerLevel: 4,
    unlockCost: { pointType: 'mb_defense', amount: 1 },
    prerequisiteNodeIds: ['mb_defense_growth'],
    effect: {
      statDeltaPerLevel: { block: 2, defense: 1 },
      shieldMitigationBonusPerLevel: 0.04,
    },
  },
  {
    id: 'mb_defense_tactics',
    role: 'MB',
    branch: 'defense',
    tier: 'tactics',
    name: 'Khóa Chặt Hành Lang',
    summary: '+5% tầm chắn & giảm 5% tiêu hao thể lực khi nhảy chắn mỗi cấp.',
    maxLevel: 2,
    apCostPerLevel: 5,
    unlockCost: { pointType: 'mb_defense', amount: 2 },
    prerequisiteNodeIds: ['mb_defense_enhancement'],
    effect: {
      blockReachBonusPerLevel: 0.05,
      staminaCostSaveBonusPerLevel: 0.05,
    },
  },
  {
    id: 'mb_defense_core',
    role: 'MB',
    branch: 'defense',
    tier: 'core',
    name: 'Pháo Đài Bất Khả Xâm',
    summary: '+3 Chắn bóng, +2 Phòng thủ & +7% bảo vệ Khiên Đội mỗi cấp.',
    maxLevel: 2,
    apCostPerLevel: 6,
    unlockCost: { pointType: 'mb_defense', amount: 2 },
    prerequisiteNodeIds: ['mb_defense_tactics'],
    effect: {
      statDeltaPerLevel: { block: 3, defense: 2 },
      shieldMitigationBonusPerLevel: 0.07,
    },
  },
  {
    id: 'mb_defense_unique',
    role: 'MB',
    branch: 'defense',
    tier: 'unique',
    name: 'Thần Hộ Vệ Trên Lưới',
    summary: '+4 Chắn bóng, +3 Bật nhảy, +10% tầm chắn & mở hiệu ứng Độc Bản.',
    maxLevel: 1,
    apCostPerLevel: 10,
    unlockCost: { pointType: 'mb_defense', amount: 3 },
    prerequisiteNodeIds: ['mb_defense_core'],
    effect: {
      statDeltaPerLevel: { block: 4, jump: 3 },
      blockReachBonusPerLevel: 0.1,
      shieldMitigationBonusPerLevel: 0.08,
    },
    uniqueCharacterOverrides: {
      valkyrie: {
        name: 'Khiên Thần Đoạt Nộ (Aegis Gauge Drain)',
        summary: 'Mỗi pha Stuff / Kill Block hút sạch 30% thanh Gauge của tay đập đối phương & +12% tầm chắn.',
        effect: {
          statDeltaPerLevel: { block: 4, jump: 3 },
          blockReachBonusPerLevel: 0.12,
          stuffBlockDrainOpponentGaugeRatio: 0.3,
        },
      },
    },
  },

  // Identity Branch
  {
    id: 'mb_identity_growth',
    role: 'MB',
    branch: 'identity',
    tier: 'growth',
    name: 'Khí Thế Áp Đảo',
    summary: '+2 Thể lực & +6% tốc độ nạp Gauge mỗi cấp.',
    maxLevel: 3,
    apCostPerLevel: 3,
    unlockCost: { pointType: 'mb_identity', amount: 1 },
    prerequisiteNodeIds: [],
    effect: {
      statDeltaPerLevel: { stamina: 2 },
      gaugeChargeSpeedBonusPerLevel: 0.06,
    },
  },
  {
    id: 'mb_identity_enhancement',
    role: 'MB',
    branch: 'identity',
    tier: 'enhancement',
    name: 'Tinh Thần Thép',
    summary: '+2 Phòng thủ & kháng trạng thái Nản Lòng +10% mỗi cấp.',
    maxLevel: 3,
    apCostPerLevel: 4,
    unlockCost: { pointType: 'mb_identity', amount: 1 },
    prerequisiteNodeIds: ['mb_identity_growth'],
    effect: {
      statDeltaPerLevel: { defense: 2 },
      conditionDiscouragedMitigationPerLevel: 0.1,
    },
  },
  {
    id: 'mb_identity_tactics',
    role: 'MB',
    branch: 'identity',
    tier: 'tactics',
    name: 'Phản Xạ Ngang Lưới',
    summary: '+2 Tốc độ, +2 Chắn bóng & +12% tốc độ vào trạng thái Nhập Tâm mỗi cấp.',
    maxLevel: 2,
    apCostPerLevel: 5,
    unlockCost: { pointType: 'mb_identity', amount: 2 },
    prerequisiteNodeIds: ['mb_identity_enhancement'],
    effect: {
      statDeltaPerLevel: { speed: 2, block: 2 },
      conditionEngagedWeightDeltaPerLevel: 0.12,
    },
  },
  {
    id: 'mb_identity_core',
    role: 'MB',
    branch: 'identity',
    tier: 'core',
    name: 'Trụ Cột Tâm Lý',
    summary: '+3 Thể lực, +2 Chắn bóng & +15% tăng tốc Hưng Phấn / Nhập Tâm mỗi cấp.',
    maxLevel: 2,
    apCostPerLevel: 6,
    unlockCost: { pointType: 'mb_identity', amount: 2 },
    prerequisiteNodeIds: ['mb_identity_tactics'],
    effect: {
      statDeltaPerLevel: { stamina: 3, block: 2 },
      conditionEngagedWeightDeltaPerLevel: 0.15,
      conditionWorkedUpWeightDeltaPerLevel: 0.15,
    },
  },
  {
    id: 'mb_identity_unique',
    role: 'MB',
    branch: 'identity',
    tier: 'unique',
    name: 'Ý Chí Bất Khuất',
    summary: '+4 Chắn bóng, +3 Thể lực & mở hiệu ứng Độc Bản.',
    maxLevel: 1,
    apCostPerLevel: 10,
    unlockCost: { pointType: 'mb_identity', amount: 3 },
    prerequisiteNodeIds: ['mb_identity_core'],
    effect: {
      statDeltaPerLevel: { block: 4, stamina: 3 },
      conditionDiscouragedMitigationPerLevel: 0.25,
    },
    uniqueCharacterOverrides: {
      kaede: {
        name: 'Ý Chí Thiết Giáp (Iron Will Conversion)',
        summary: 'Khi bị rơi vào trạng thái Nản Lòng (Discouraged), lập tức chuyển hóa thành Hưng Phấn (Worked Up), +4 Chắn bóng & +4 Tấn công.',
        effect: {
          statDeltaPerLevel: { block: 4, attack: 4 },
          convertDiscouragedToWorkedUp: true,
        },
      },
    },
  },

  // Weakness Branch (+AP Trade-offs)
  {
    id: 'mb_weak_serve',
    role: 'MB',
    branch: 'weakness',
    tier: 'growth',
    name: 'Giao Bóng An Toàn',
    summary: 'Giảm -6 Giao bóng để nhận thêm +5 AP Chuyên Hóa.',
    maxLevel: 1,
    apCostPerLevel: 0,
    bonusApPerLevel: 5,
    unlockCost: { amount: 0 },
    prerequisiteNodeIds: [],
    effect: {
      statDeltaPerLevel: { serve: -6 },
    },
  },
  {
    id: 'mb_weak_technique',
    role: 'MB',
    branch: 'weakness',
    tier: 'enhancement',
    name: 'Thuần Sức Mạnh Lưới',
    summary: 'Giảm -6 Kỹ thuật để nhận thêm +6 AP Chuyên Hóa.',
    maxLevel: 1,
    apCostPerLevel: 0,
    bonusApPerLevel: 6,
    unlockCost: { amount: 0 },
    prerequisiteNodeIds: [],
    effect: {
      statDeltaPerLevel: { technique: -6 },
    },
  },
  {
    id: 'mb_weak_speed',
    role: 'MB',
    branch: 'weakness',
    tier: 'tactics',
    name: 'Trụ Cột Cố Định',
    summary: 'Giảm -5 Tốc độ để nhận thêm +5 AP Chuyên Hóa.',
    maxLevel: 1,
    apCostPerLevel: 0,
    bonusApPerLevel: 5,
    unlockCost: { amount: 0 },
    prerequisiteNodeIds: [],
    effect: {
      statDeltaPerLevel: { speed: -5 },
    },
  },
  {
    id: 'mb_weak_stamina',
    role: 'MB',
    branch: 'weakness',
    tier: 'core',
    name: 'Bùng Nổ Ngắn Hạn',
    summary: 'Giảm -6 Thể lực & -4 Giao bóng để nhận thêm +8 AP Chuyên Hóa.',
    maxLevel: 1,
    apCostPerLevel: 0,
    bonusApPerLevel: 8,
    unlockCost: { amount: 0 },
    prerequisiteNodeIds: [],
    effect: {
      statDeltaPerLevel: { stamina: -6, serve: -4 },
    },
  },
];

// ============================================================================
// 3. Setter (S) Specialization Tree
// ============================================================================
const S_SPECIALIZATION_TREE: readonly SpecializationNodeDef[] = [
  // Offense Branch (Tactical Setting & Serve/Dump pressure)
  {
    id: 's_offense_growth',
    role: 'S',
    branch: 'offense',
    tier: 'growth',
    name: 'Đường Chuyền Sắc Bén',
    summary: '+2 Kỹ thuật & +2% độ chuẩn xác chuyền hai mỗi cấp.',
    maxLevel: 3,
    apCostPerLevel: 3,
    unlockCost: { pointType: 's_offense', amount: 1 },
    prerequisiteNodeIds: [],
    effect: {
      statDeltaPerLevel: { technique: 2, setting: 2 },
      setPrecisionBonusPerLevel: 0.02,
    },
  },
  {
    id: 's_offense_enhancement',
    role: 'S',
    branch: 'offense',
    tier: 'enhancement',
    name: 'Giao Bóng Áp Chế',
    summary: '+2 Giao bóng, +1 Kỹ thuật & +2.5% uy lực phát bóng mỗi cấp.',
    maxLevel: 3,
    apCostPerLevel: 4,
    unlockCost: { pointType: 's_offense', amount: 1 },
    prerequisiteNodeIds: ['s_offense_growth'],
    effect: {
      statDeltaPerLevel: { serve: 2, technique: 1 },
      servePowerBonusPerLevel: 0.025,
    },
  },
  {
    id: 's_offense_tactics',
    role: 'S',
    branch: 'offense',
    tier: 'tactics',
    name: 'Bỏ Nhỏ Bất Ngờ (Setter Dump)',
    summary: '+2 Tấn công, +2 Kỹ thuật & +2.5% lực dứt điểm mỗi cấp.',
    maxLevel: 2,
    apCostPerLevel: 5,
    unlockCost: { pointType: 's_offense', amount: 2 },
    prerequisiteNodeIds: ['s_offense_enhancement'],
    effect: {
      statDeltaPerLevel: { attack: 2, technique: 2 },
      attackPowerBonusPerLevel: 0.025,
    },
  },
  {
    id: 's_offense_core',
    role: 'S',
    branch: 'offense',
    tier: 'core',
    name: 'Nhạc Trưởng Tốc Độ Cao',
    summary: '+3 Kỹ thuật, +2 Tốc độ & +4% độ chuẩn xác chuyền hai mỗi cấp.',
    maxLevel: 2,
    apCostPerLevel: 6,
    unlockCost: { pointType: 's_offense', amount: 2 },
    prerequisiteNodeIds: ['s_offense_tactics'],
    effect: {
      statDeltaPerLevel: { technique: 3, speed: 2, setting: 3 },
      setPrecisionBonusPerLevel: 0.04,
    },
  },
  {
    id: 's_offense_unique',
    role: 'S',
    branch: 'offense',
    tier: 'unique',
    name: 'Kiến Thiết Tuyệt Đối',
    summary: '+4 Kỹ thuật, +3 Giao bóng & +8% độ chuẩn xác chuyền hai.',
    maxLevel: 1,
    apCostPerLevel: 10,
    unlockCost: { pointType: 's_offense', amount: 3 },
    prerequisiteNodeIds: ['s_offense_core'],
    effect: {
      statDeltaPerLevel: { technique: 4, serve: 3, setting: 4 },
      setPrecisionBonusPerLevel: 0.08,
    },
    uniqueCharacterOverrides: {
      cn_nghiem: {
        name: 'Tiếng Vang Nghịch Lý (Paradox Echo)',
        summary: 'Chuyển thế Multiverse Tempo và ghi điểm tích +3% Tốc độ & Công toàn đội mỗi tầng (tối đa 4 tầng), +4 Kỹ thuật & +4 Giao bóng.',
        effect: {
          statDeltaPerLevel: { technique: 4, serve: 4, setting: 4 },
          setPrecisionBonusPerLevel: 0.1,
          paradoxEchoTeamBuffPerStack: 0.03,
          paradoxEchoMaxStacks: 4,
        },
      },
    },
  },

  // Defense Branch
  {
    id: 's_defense_growth',
    role: 'S',
    branch: 'defense',
    tier: 'growth',
    name: 'Di Chuyển Bọc Lót',
    summary: '+2 Tốc độ & +1 Phòng thủ mỗi cấp.',
    maxLevel: 3,
    apCostPerLevel: 3,
    unlockCost: { pointType: 's_defense', amount: 1 },
    prerequisiteNodeIds: [],
    effect: {
      statDeltaPerLevel: { speed: 2, defense: 1 },
      receiveWindowBonusPerLevel: 0.015,
    },
  },
  {
    id: 's_defense_enhancement',
    role: 'S',
    branch: 'defense',
    tier: 'enhancement',
    name: 'Cứu Bóng Bước Một',
    summary: '+2 Phòng thủ & giảm 4% sát thương lên Khiên Đội mỗi cấp.',
    maxLevel: 3,
    apCostPerLevel: 4,
    unlockCost: { pointType: 's_defense', amount: 1 },
    prerequisiteNodeIds: ['s_defense_growth'],
    effect: {
      statDeltaPerLevel: { defense: 2 },
      shieldMitigationBonusPerLevel: 0.04,
    },
  },
  {
    id: 's_defense_tactics',
    role: 'S',
    branch: 'defense',
    tier: 'tactics',
    name: 'Điều Phối Bền Bỉ',
    summary: '+2 Thể lực & giảm 5% tiêu hao thể lực toàn pha bóng mỗi cấp.',
    maxLevel: 2,
    apCostPerLevel: 5,
    unlockCost: { pointType: 's_defense', amount: 2 },
    prerequisiteNodeIds: ['s_defense_enhancement'],
    effect: {
      statDeltaPerLevel: { stamina: 2 },
      staminaCostSaveBonusPerLevel: 0.05,
    },
  },
  {
    id: 's_defense_core',
    role: 'S',
    branch: 'defense',
    tier: 'core',
    name: 'Lá Chắn Nhịp Hai',
    summary: '+3 Phòng thủ, +2 Thể lực & +6% bảo vệ Khiên Đội mỗi cấp.',
    maxLevel: 2,
    apCostPerLevel: 6,
    unlockCost: { pointType: 's_defense', amount: 2 },
    prerequisiteNodeIds: ['s_defense_tactics'],
    effect: {
      statDeltaPerLevel: { defense: 3, stamina: 2 },
      shieldMitigationBonusPerLevel: 0.06,
    },
  },
  {
    id: 's_defense_unique',
    role: 'S',
    branch: 'defense',
    tier: 'unique',
    name: 'Trung Tâm Phòng Ngự',
    summary: '+4 Phòng thủ, +4 Tốc độ & +10% bảo vệ Khiên Đội.',
    maxLevel: 1,
    apCostPerLevel: 10,
    unlockCost: { pointType: 's_defense', amount: 3 },
    prerequisiteNodeIds: ['s_defense_core'],
    effect: {
      statDeltaPerLevel: { defense: 4, speed: 4 },
      shieldMitigationBonusPerLevel: 0.1,
    },
  },

  // Identity Branch
  {
    id: 's_identity_growth',
    role: 'S',
    branch: 'identity',
    tier: 'growth',
    name: 'Nhịp Điệu Ổn Định',
    summary: '+2 Kỹ thuật & +6% tốc độ nạp Gauge mỗi cấp.',
    maxLevel: 3,
    apCostPerLevel: 3,
    unlockCost: { pointType: 's_identity', amount: 1 },
    prerequisiteNodeIds: [],
    effect: {
      statDeltaPerLevel: { technique: 2 },
      gaugeChargeSpeedBonusPerLevel: 0.06,
    },
  },
  {
    id: 's_identity_enhancement',
    role: 'S',
    branch: 'identity',
    tier: 'enhancement',
    name: 'Điềm Tĩnh Điều Phối',
    summary: '+2 Thể lực & +12% tốc độ vào trạng thái Nhập Tâm (Engaged) mỗi cấp.',
    maxLevel: 3,
    apCostPerLevel: 4,
    unlockCost: { pointType: 's_identity', amount: 1 },
    prerequisiteNodeIds: ['s_identity_growth'],
    effect: {
      statDeltaPerLevel: { stamina: 2 },
      conditionEngagedWeightDeltaPerLevel: 0.12,
    },
  },
  {
    id: 's_identity_tactics',
    role: 'S',
    branch: 'identity',
    tier: 'tactics',
    name: 'Tâm Lý Vững Vàng',
    summary: '+2 Kỹ thuật, +2 Phòng thủ & kháng Nản Lòng +12% mỗi cấp.',
    maxLevel: 2,
    apCostPerLevel: 5,
    unlockCost: { pointType: 's_identity', amount: 2 },
    prerequisiteNodeIds: ['s_identity_enhancement'],
    effect: {
      statDeltaPerLevel: { technique: 2, defense: 2 },
      conditionDiscouragedMitigationPerLevel: 0.12,
    },
  },
  {
    id: 's_identity_core',
    role: 'S',
    branch: 'identity',
    tier: 'core',
    name: 'Cảm Hứng Toàn Đội',
    summary: '+3 Kỹ thuật, +2 Tốc độ & +15% tốc độ Nhập Tâm mỗi cấp.',
    maxLevel: 2,
    apCostPerLevel: 6,
    unlockCost: { pointType: 's_identity', amount: 2 },
    prerequisiteNodeIds: ['s_identity_tactics'],
    effect: {
      statDeltaPerLevel: { technique: 3, speed: 2, setting: 3 },
      conditionEngagedWeightDeltaPerLevel: 0.15,
    },
  },
  {
    id: 's_identity_unique',
    role: 'S',
    branch: 'identity',
    tier: 'unique',
    name: 'Nhạc Trưởng Tinh Tú',
    summary: '+4 Kỹ thuật, +3 Tốc độ, +12% nạp Gauge & mở hiệu ứng Độc Bản.',
    maxLevel: 1,
    apCostPerLevel: 10,
    unlockCost: { pointType: 's_identity', amount: 3 },
    prerequisiteNodeIds: ['s_identity_core'],
    effect: {
      statDeltaPerLevel: { technique: 4, speed: 3, setting: 4 },
      gaugeChargeSpeedBonusPerLevel: 0.12,
      setPrecisionBonusPerLevel: 0.06,
    },
    uniqueCharacterOverrides: {
      celeste: {
        name: 'Thiên Hà Ngũ Tinh (Celestial Convergence)',
        summary: 'Khi đạt đủ 5 tầng Celestial Alignment, tự động chuyển hóa trạng thái Nản Lòng (Discouraged) thành Nhập Tâm (Engaged), +5 Kỹ thuật & +10% chuẩn xác chuyền.',
        effect: {
          statDeltaPerLevel: { technique: 5, speed: 3, setting: 5 },
          setPrecisionBonusPerLevel: 0.1,
          celestialConvertDiscouragedAtStacks: 5,
        },
      },
      cn_nghiem: {
        name: 'Mồi Nhử Nhung Hồng (Velvet Bait)',
        summary: 'Mỗi pha bỏ nhỏ Kitten Dump thành công lập tức đưa CN_Nghiem vào trạng thái Nhập Tâm (Engaged), +5 Kỹ thuật & +4 Tốc độ.',
        effect: {
          statDeltaPerLevel: { technique: 5, speed: 4, setting: 5 },
          setPrecisionBonusPerLevel: 0.1,
          velvetBaitEngagedOnDump: true,
        },
      },
    },
  },

  // Weakness Branch (+AP Trade-offs)
  {
    id: 's_weak_attack',
    role: 'S',
    branch: 'weakness',
    tier: 'growth',
    name: 'Thuần Kiến Thiết',
    summary: 'Giảm -6 Tấn công để nhận thêm +6 AP Chuyên Hóa.',
    maxLevel: 1,
    apCostPerLevel: 0,
    bonusApPerLevel: 6,
    unlockCost: { amount: 0 },
    prerequisiteNodeIds: [],
    effect: {
      statDeltaPerLevel: { attack: -6 },
    },
  },
  {
    id: 's_weak_block',
    role: 'S',
    branch: 'weakness',
    tier: 'enhancement',
    name: 'Nhường Lưới Phụ Công',
    summary: 'Giảm -6 Chắn bóng để nhận thêm +6 AP Chuyên Hóa.',
    maxLevel: 1,
    apCostPerLevel: 0,
    bonusApPerLevel: 6,
    unlockCost: { amount: 0 },
    prerequisiteNodeIds: [],
    effect: {
      statDeltaPerLevel: { block: -6 },
    },
  },
  {
    id: 's_weak_jump',
    role: 'S',
    branch: 'weakness',
    tier: 'tactics',
    name: 'Chuyền Hai Mặt Đất',
    summary: 'Giảm -5 Bật nhảy để nhận thêm +5 AP Chuyên Hóa.',
    maxLevel: 1,
    apCostPerLevel: 0,
    bonusApPerLevel: 5,
    unlockCost: { amount: 0 },
    prerequisiteNodeIds: [],
    effect: {
      statDeltaPerLevel: { jump: -5 },
    },
  },
  {
    id: 's_weak_serve',
    role: 'S',
    branch: 'weakness',
    tier: 'core',
    name: 'Phát Bóng Chiến Thuật',
    summary: 'Giảm -6 Giao bóng & -4 Tấn công để nhận thêm +8 AP Chuyên Hóa.',
    maxLevel: 1,
    apCostPerLevel: 0,
    bonusApPerLevel: 8,
    unlockCost: { amount: 0 },
    prerequisiteNodeIds: [],
    effect: {
      statDeltaPerLevel: { serve: -6, attack: -4 },
    },
  },
];

export const ROLE_SPECIALIZATION_TREES: Record<PlayerRole, readonly SpecializationNodeDef[]> = {
  WS: WS_SPECIALIZATION_TREE,
  MB: MB_SPECIALIZATION_TREE,
  S: S_SPECIALIZATION_TREE,
};

/**
 * Resolves the specialization tree for a given role and applies any character-specific
 * unique node overrides (e.g., Nishikawa, Akira, Sora, Aoi, Kaede, Celeste, Valkyrie).
 */
export function getRoleSpecializationTree(
  role: PlayerRole,
  characterId?: string
): SpecializationNodeDef[] {
  const baseTree = ROLE_SPECIALIZATION_TREES[role] ?? WS_SPECIALIZATION_TREE;
  const cleanId = characterId ? characterId.replace(/^seat_\d+_/, '') : '';
  return baseTree.map((node) => {
    const override = cleanId ? node.uniqueCharacterOverrides?.[cleanId] : undefined;
    if (!override) return node;
    return {
      ...node,
      name: override.name,
      summary: override.summary,
      effect: override.effect,
    };
  });
}

export function getSpecializationNodeById(
  role: PlayerRole,
  nodeId: string,
  characterId?: string
): SpecializationNodeDef | null {
  const tree = getRoleSpecializationTree(role, characterId);
  return tree.find((n) => n.id === nodeId) ?? null;
}

export function isSpecializationNodeUnlocked(
  specState: CharacterSpecializationState | undefined,
  node: SpecializationNodeDef
): boolean {
  // Weakness nodes have 0 unlock cost and are always unlocked by default
  if (node.branch === 'weakness' || node.unlockCost.amount <= 0) {
    return true;
  }
  return Boolean(specState?.unlockedNodes.includes(node.id));
}

export function canUnlockSpecializationNode(
  specState: CharacterSpecializationState,
  unlockPool: SpecializationUnlockPointPool,
  role: PlayerRole,
  nodeId: string,
  characterId?: string
): { canUnlock: boolean; reason?: string } {
  const node = getSpecializationNodeById(role, nodeId, characterId);
  if (!node) {
    return { canUnlock: false, reason: 'Không tìm thấy Node Chuyên Hóa.' };
  }
  if (isSpecializationNodeUnlocked(specState, node)) {
    return { canUnlock: false, reason: 'Node này đã được mở khóa.' };
  }
  for (const prereqId of node.prerequisiteNodeIds) {
    const prereqNode = getSpecializationNodeById(role, prereqId, characterId);
    if (prereqNode && !isSpecializationNodeUnlocked(specState, prereqNode)) {
      return {
        canUnlock: false,
        reason: `Cần mở khóa "${prereqNode.name}" trước.`,
      };
    }
  }
  const pt = node.unlockCost.pointType;
  const cost = node.unlockCost.amount;
  if (pt && cost > 0) {
    const have = unlockPool[pt] ?? 0;
    if (have < cost) {
      return {
        canUnlock: false,
        reason: `Không đủ ${SPECIALIZATION_UNLOCK_POINT_LABELS[pt]} (cần ${cost}, hiện có ${have}).`,
      };
    }
  }
  return { canUnlock: true };
}

/**
 * Pure function to unlock a specialization node at the character level.
 * Unlocked nodes are shared across all 3 presets of that character.
 */
export function unlockSpecializationNode(
  specState: CharacterSpecializationState,
  unlockPool: SpecializationUnlockPointPool,
  role: PlayerRole,
  nodeId: string,
  characterId?: string
): {
  ok: boolean;
  state: CharacterSpecializationState;
  unlockPool: SpecializationUnlockPointPool;
  reason?: string;
} {
  const check = canUnlockSpecializationNode(specState, unlockPool, role, nodeId, characterId);
  if (!check.canUnlock) {
    return {
      ok: false,
      state: specState,
      unlockPool,
      reason: check.reason,
    };
  }
  const node = getSpecializationNodeById(role, nodeId, characterId)!;
  const nextPool = { ...unlockPool };
  if (node.unlockCost.pointType && node.unlockCost.amount > 0) {
    nextPool[node.unlockCost.pointType] = Math.max(
      0,
      (nextPool[node.unlockCost.pointType] ?? 0) - node.unlockCost.amount
    );
  }
  const nextUnlocked = Array.from(new Set([...specState.unlockedNodes, node.id]));
  return {
    ok: true,
    state: {
      ...specState,
      unlockedNodes: nextUnlocked,
    },
    unlockPool: nextPool,
  };
}

/**
 * Computes pure resolved specialization modifiers and AP budget for the active (or specified) preset.
 */
export function resolveSpecializationModifiers(
  role: PlayerRole,
  characterId: string,
  specState?: CharacterSpecializationState,
  baseAndUpgradedTotalStats: number = 600,
  breakthroughLevel: number = 0,
  presetIndexOverride?: 0 | 1 | 2
): ResolvedSpecializationModifiers {
  const tree = getRoleSpecializationTree(role, characterId);
  const state = specState ?? createDefaultCharacterSpecializationState();
  const idx = presetIndexOverride ?? state.activePresetIndex ?? 0;
  const preset = state.presets[idx] ?? state.presets[0];
  const allocations = preset?.allocations ?? {};

  const statBonus: Partial<CharacterAttributes> = {};
  const paramOverrides: Record<string, number> = {};
  const paramDeltas: Record<string, number> = {};
  const activeWeaknessNodeIds: string[] = [];
  const activeUniqueNodeIds: string[] = [];

  let bonusApFromWeakness = 0;
  let spentAp = 0;
  let attackPowerBonus = 0;
  let frontRowAttackPowerPenalty = 0;
  let backRowAttackPowerBonus = 0;
  let blockBreakBonus = 0;
  let blockReachBonus = 0;
  let setPrecisionBonus = 0;
  let receiveWindowBonus = 0;
  let servePowerBonus = 0;
  let shieldMitigationBonus = 0;
  let shieldDamageBonus = 0;
  let staminaCostSaveBonus = 0;
  let gaugeChargeSpeedBonus = 0;
  let conditionEngagedWeightDelta = 0;
  let conditionWorkedUpWeightDelta = 0;
  let conditionDiscouragedMitigation = 0;
  let ignoreWorkedUpJumpPenalty = false;
  let convertDiscouragedToWorkedUp = false;
  let celestialConvertDiscouragedAtStacks = 0;
  let stuffBlockDrainOpponentGaugeRatio = 0;
  let silentReaperDiscouragedOnShieldBreak = false;
  let zeroBreathStepGustStaminaMult = 1;
  let paradoxEchoTeamBuffPerStack = 0;
  let paradoxEchoMaxStacks = 0;
  let velvetBaitEngagedOnDump = false;

  for (const node of tree) {
    const rawLevel = allocations[node.id] ?? 0;
    if (rawLevel <= 0) continue;
    if (!isSpecializationNodeUnlocked(state, node)) continue;
    const level = Math.max(0, Math.min(node.maxLevel, Math.floor(rawLevel)));
    if (level <= 0) continue;

    if (node.branch === 'weakness') {
      bonusApFromWeakness += (node.bonusApPerLevel ?? 0) * level;
      activeWeaknessNodeIds.push(node.id);
    } else {
      spentAp += node.apCostPerLevel * level;
    }

    if (node.tier === 'unique') {
      activeUniqueNodeIds.push(node.id);
    }

    const eff = node.effect;
    if (eff.statDeltaPerLevel) {
      for (const [k, delta] of Object.entries(eff.statDeltaPerLevel)) {
        const key = k as keyof CharacterAttributes;
        if (typeof delta === 'number' && Number.isFinite(delta)) {
          statBonus[key] = (statBonus[key] ?? 0) + delta * level;
        }
      }
    }

    if (eff.attackPowerBonusPerLevel) attackPowerBonus += eff.attackPowerBonusPerLevel * level;
    if (eff.frontRowAttackPowerPenaltyPerLevel) {
      frontRowAttackPowerPenalty += eff.frontRowAttackPowerPenaltyPerLevel * level;
    }
    if (eff.backRowAttackPowerBonusPerLevel) {
      backRowAttackPowerBonus += eff.backRowAttackPowerBonusPerLevel * level;
    }
    if (eff.blockBreakBonusPerLevel) blockBreakBonus += eff.blockBreakBonusPerLevel * level;
    if (eff.blockReachBonusPerLevel) blockReachBonus += eff.blockReachBonusPerLevel * level;
    if (eff.setPrecisionBonusPerLevel) setPrecisionBonus += eff.setPrecisionBonusPerLevel * level;
    if (eff.receiveWindowBonusPerLevel) receiveWindowBonus += eff.receiveWindowBonusPerLevel * level;
    if (eff.servePowerBonusPerLevel) servePowerBonus += eff.servePowerBonusPerLevel * level;
    if (eff.shieldMitigationBonusPerLevel) {
      shieldMitigationBonus += eff.shieldMitigationBonusPerLevel * level;
    }
    if (eff.shieldDamageBonusPerLevel) shieldDamageBonus += eff.shieldDamageBonusPerLevel * level;
    if (eff.staminaCostSaveBonusPerLevel) {
      staminaCostSaveBonus += eff.staminaCostSaveBonusPerLevel * level;
    }
    if (eff.gaugeChargeSpeedBonusPerLevel) {
      gaugeChargeSpeedBonus += eff.gaugeChargeSpeedBonusPerLevel * level;
    }
    if (eff.conditionEngagedWeightDeltaPerLevel) {
      conditionEngagedWeightDelta += eff.conditionEngagedWeightDeltaPerLevel * level;
    }
    if (eff.conditionWorkedUpWeightDeltaPerLevel) {
      conditionWorkedUpWeightDelta += eff.conditionWorkedUpWeightDeltaPerLevel * level;
    }
    if (eff.conditionDiscouragedMitigationPerLevel) {
      conditionDiscouragedMitigation += eff.conditionDiscouragedMitigationPerLevel * level;
    }

    if (eff.paramOverridesPerLevel) {
      for (const [pk, pv] of Object.entries(eff.paramOverridesPerLevel)) {
        if (typeof pv === 'number' && Number.isFinite(pv)) {
          paramOverrides[pk] = pv;
        }
      }
    }
    if (eff.paramDeltaPerLevel) {
      for (const [pk, pv] of Object.entries(eff.paramDeltaPerLevel)) {
        if (typeof pv === 'number' && Number.isFinite(pv)) {
          paramDeltas[pk] = (paramDeltas[pk] ?? 0) + pv * level;
        }
      }
    }

    if (eff.ignoreWorkedUpJumpPenalty) ignoreWorkedUpJumpPenalty = true;
    if (eff.convertDiscouragedToWorkedUp) convertDiscouragedToWorkedUp = true;
    if (eff.celestialConvertDiscouragedAtStacks) {
      celestialConvertDiscouragedAtStacks = eff.celestialConvertDiscouragedAtStacks;
    }
    if (eff.stuffBlockDrainOpponentGaugeRatio) {
      stuffBlockDrainOpponentGaugeRatio = Math.max(
        stuffBlockDrainOpponentGaugeRatio,
        eff.stuffBlockDrainOpponentGaugeRatio
      );
    }
    if (eff.silentReaperDiscouragedOnShieldBreak) {
      silentReaperDiscouragedOnShieldBreak = true;
    }
    if (typeof eff.zeroBreathStepGustStaminaMult === 'number') {
      zeroBreathStepGustStaminaMult = Math.min(
        zeroBreathStepGustStaminaMult,
        eff.zeroBreathStepGustStaminaMult
      );
    }
    if (typeof eff.paradoxEchoTeamBuffPerStack === 'number') {
      paradoxEchoTeamBuffPerStack = Math.max(
        paradoxEchoTeamBuffPerStack,
        eff.paradoxEchoTeamBuffPerStack
      );
    }
    if (typeof eff.paradoxEchoMaxStacks === 'number') {
      paradoxEchoMaxStacks = Math.max(paradoxEchoMaxStacks, eff.paradoxEchoMaxStacks);
    }
    if (eff.velvetBaitEngagedOnDump) {
      velvetBaitEngagedOnDump = true;
    }
  }

  const totalApBudget = calculateCharacterAPBudget(
    baseAndUpgradedTotalStats,
    breakthroughLevel,
    bonusApFromWeakness
  );
  const availableAp = totalApBudget - spentAp;

  return {
    statBonus,
    bonusApFromWeakness,
    spentAp,
    totalApBudget,
    availableAp,
    attackPowerBonus,
    frontRowAttackPowerPenalty,
    backRowAttackPowerBonus,
    blockBreakBonus,
    blockReachBonus,
    setPrecisionBonus,
    receiveWindowBonus,
    servePowerBonus,
    shieldMitigationBonus,
    shieldDamageBonus,
    staminaCostSaveBonus,
    gaugeChargeSpeedBonus,
    conditionEngagedWeightDelta,
    conditionWorkedUpWeightDelta,
    conditionDiscouragedMitigation,
    paramOverrides,
    paramDeltas,
    ignoreWorkedUpJumpPenalty,
    convertDiscouragedToWorkedUp,
    celestialConvertDiscouragedAtStacks,
    stuffBlockDrainOpponentGaugeRatio,
    silentReaperDiscouragedOnShieldBreak,
    zeroBreathStepGustStaminaMult,
    paradoxEchoTeamBuffPerStack,
    paradoxEchoMaxStacks,
    velvetBaitEngagedOnDump,
    activeWeaknessNodeIds,
    activeUniqueNodeIds,
  };
}

/**
 * Pure function to allocate +1 level to an unlocked specialization node in the active preset.
 */
export function allocateNodeAP(
  specState: CharacterSpecializationState,
  role: PlayerRole,
  characterId: string,
  nodeId: string,
  baseAndUpgradedTotalStats: number,
  breakthroughLevel: number
): { ok: boolean; state: CharacterSpecializationState; reason?: string } {
  const node = getSpecializationNodeById(role, nodeId, characterId);
  if (!node) {
    return { ok: false, state: specState, reason: 'Không tìm thấy Node Chuyên Hóa.' };
  }
  if (!isSpecializationNodeUnlocked(specState, node)) {
    return { ok: false, state: specState, reason: 'Cần mở khóa Node này trước khi cộng AP.' };
  }

  const idx = specState.activePresetIndex;
  const activePreset = specState.presets[idx];
  const currentLevel = activePreset.allocations[node.id] ?? 0;
  if (currentLevel >= node.maxLevel) {
    return { ok: false, state: specState, reason: 'Node đã đạt cấp tối đa.' };
  }

  // Require prerequisite nodes to have at least 1 level allocated in the active preset
  for (const prereqId of node.prerequisiteNodeIds) {
    const prereqLevel = activePreset.allocations[prereqId] ?? 0;
    if (prereqLevel <= 0) {
      const prereqNode = getSpecializationNodeById(role, prereqId, characterId);
      return {
        ok: false,
        state: specState,
        reason: `Cần cộng ít nhất 1 cấp cho "${prereqNode?.name ?? prereqId}" ở Preset hiện tại.`,
      };
    }
  }

  const resolved = resolveSpecializationModifiers(
    role,
    characterId,
    specState,
    baseAndUpgradedTotalStats,
    breakthroughLevel
  );

  if (node.branch !== 'weakness' && resolved.availableAp < node.apCostPerLevel) {
    return {
      ok: false,
      state: specState,
      reason: `Không đủ AP khả dụng (cần ${node.apCostPerLevel} AP, còn ${resolved.availableAp} AP).`,
    };
  }

  const nextPresets = [...specState.presets] as [
    CharacterSpecPreset,
    CharacterSpecPreset,
    CharacterSpecPreset,
  ];
  nextPresets[idx] = {
    ...activePreset,
    allocations: {
      ...activePreset.allocations,
      [node.id]: currentLevel + 1,
    },
  };

  return {
    ok: true,
    state: {
      ...specState,
      presets: nextPresets,
    },
  };
}

/**
 * Pure function to deallocate -1 level from a specialization node in the active preset.
 * Blocks deallocating a Weakness node if doing so would drop available AP below 0,
 * and blocks reducing a node to 0 if a child node in the active preset depends on it.
 */
export function deallocateNodeAP(
  specState: CharacterSpecializationState,
  role: PlayerRole,
  characterId: string,
  nodeId: string,
  baseAndUpgradedTotalStats: number,
  breakthroughLevel: number
): { ok: boolean; state: CharacterSpecializationState; reason?: string } {
  const node = getSpecializationNodeById(role, nodeId, characterId);
  if (!node) {
    return { ok: false, state: specState, reason: 'Không tìm thấy Node Chuyên Hóa.' };
  }

  const idx = specState.activePresetIndex;
  const activePreset = specState.presets[idx];
  const currentLevel = activePreset.allocations[node.id] ?? 0;
  if (currentLevel <= 0) {
    return { ok: false, state: specState, reason: 'Node chưa có cấp nào để giảm.' };
  }

  // If reducing to 0, ensure no dependent child node is currently allocated in this preset
  if (currentLevel === 1) {
    const tree = getRoleSpecializationTree(role, characterId);
    const dependent = tree.find(
      (child) =>
        child.prerequisiteNodeIds.includes(node.id) &&
        (activePreset.allocations[child.id] ?? 0) > 0
    );
    if (dependent) {
      return {
        ok: false,
        state: specState,
        reason: `Không thể hạ về 0 khi Node "${dependent.name}" đang được cộng điểm.`,
      };
    }
  }

  const nextAllocations = { ...activePreset.allocations };
  if (currentLevel - 1 <= 0) {
    delete nextAllocations[node.id];
  } else {
    nextAllocations[node.id] = currentLevel - 1;
  }

  const nextPresets = [...specState.presets] as [
    CharacterSpecPreset,
    CharacterSpecPreset,
    CharacterSpecPreset,
  ];
  nextPresets[idx] = {
    ...activePreset,
    allocations: nextAllocations,
  };
  const candidateState: CharacterSpecializationState = {
    ...specState,
    presets: nextPresets,
  };

  // Strict guard: deallocating a Weakness node must never cause availableAp to become negative!
  if (node.branch === 'weakness') {
    const candidateResolved = resolveSpecializationModifiers(
      role,
      characterId,
      candidateState,
      baseAndUpgradedTotalStats,
      breakthroughLevel
    );
    if (candidateResolved.availableAp < 0) {
      return {
        ok: false,
        state: specState,
        reason: `Không thể gỡ Node Điểm Yếu "${node.name}" vì AP khả dụng sẽ bị âm (${candidateResolved.availableAp} AP)! Hãy giảm AP ở các nhánh khác trước.`,
      };
    }
  }

  return {
    ok: true,
    state: candidateState,
  };
}

/**
 * Pure function to reset 100% of allocated AP (and Weakness toggles) in the active preset
 * while preserving all unlockedNodes across the character.
 */
export function resetPresetAP(
  specState: CharacterSpecializationState,
  presetIndexOverride?: 0 | 1 | 2
): CharacterSpecializationState {
  const idx = presetIndexOverride ?? specState.activePresetIndex;
  const nextPresets = [...specState.presets] as [
    CharacterSpecPreset,
    CharacterSpecPreset,
    CharacterSpecPreset,
  ];
  nextPresets[idx] = {
    ...nextPresets[idx],
    allocations: {},
  };
  return {
    ...specState,
    presets: nextPresets,
  };
}

/**
 * Pure function to switch between the 3 Character Specialization Presets (0, 1, 2).
 */
export function switchCharacterSpecPreset(
  specState: CharacterSpecializationState,
  nextPresetIndex: 0 | 1 | 2
): CharacterSpecializationState {
  const safeIndex: 0 | 1 | 2 =
    nextPresetIndex === 1 ? 1 : nextPresetIndex === 2 ? 2 : 0;
  return {
    ...specState,
    activePresetIndex: safeIndex,
  };
}

/**
 * Sanitizes an untrusted CharacterSpecializationState loaded from JSON save data.
 */
export function sanitizeCharacterSpecializationState(
  raw: unknown
): CharacterSpecializationState {
  const fallback = createDefaultCharacterSpecializationState();
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;

  const rawIdx = Number(obj.activePresetIndex);
  const activePresetIndex: 0 | 1 | 2 = rawIdx === 1 ? 1 : rawIdx === 2 ? 2 : 0;

  const unlockedNodes = Array.isArray(obj.unlockedNodes)
    ? Array.from(
        new Set(
          obj.unlockedNodes.filter(
            (id): id is string => typeof id === 'string' && id.trim().length > 0
          )
        )
      )
    : [];

  const rawPresets = Array.isArray(obj.presets) ? obj.presets : [];
  const presetIds: [CharacterSpecPresetId, CharacterSpecPresetId, CharacterSpecPresetId] = [
    'spec_1',
    'spec_2',
    'spec_3',
  ];

  const presets = presetIds.map((pid, idx) => {
    const item = rawPresets[idx];
    if (!item || typeof item !== 'object') {
      return fallback.presets[idx];
    }
    const pObj = item as Record<string, unknown>;
    const name =
      typeof pObj.name === 'string' && pObj.name.trim().length > 0
        ? pObj.name.trim().slice(0, 24)
        : `Preset ${idx + 1}`;
    const allocations: Record<string, number> = {};
    if (pObj.allocations && typeof pObj.allocations === 'object') {
      for (const [k, v] of Object.entries(pObj.allocations as Record<string, unknown>)) {
        const lvl = Number(v);
        if (typeof k === 'string' && Number.isFinite(lvl) && lvl > 0) {
          allocations[k] = Math.min(5, Math.floor(lvl));
        }
      }
    }
    return {
      id: pid,
      name,
      allocations,
    };
  }) as [CharacterSpecPreset, CharacterSpecPreset, CharacterSpecPreset];

  return {
    activePresetIndex,
    unlockedNodes,
    presets,
  };
}
