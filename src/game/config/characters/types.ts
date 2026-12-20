import type { MatchEventName } from '../../matchEvents';
import type { AttackType, CharacterRarity, PlayerRole, SetStyle } from '../../types';

// Standardized per-character kit schema for Phase 2+ data-driven Characteristics,
// Condition profiles, Breakthrough (+1..+5) steps, and AI tactical hints.

export type CharacteristicCategory = 'passive' | 'trigger' | 'input_gauge' | 'stance' | 'visual';

// Reusable data-driven Characteristic primitive catalog (10 Input/Gauge + 26 Trigger/Passive/Stance)
export type InputGaugePrimitiveId =
  | 'energize_approach'
  | 'gust_approach'
  | 'midair_hold_charge'
  | 'ground_passive_gauge'
  | 'serve_hold_charge'
  | 'block_hold_charge'
  | 'approach_dash_boost'
  | 'double_swing'
  | 'hybrid_floater_serve'
  | 'directional_cut_spike'
  | 'full_body_spike';

export type TriggerPassivePrimitiveId =
  | 'height_threshold_spike'
  | 'jump_pressure_slow'
  | 'low_contact_bonus'
  | 'quick_set_bonus'
  | 'topspin_feint'
  | 'deep_feint'
  | 'high_3rd_ball'
  | 'tool_the_block'
  | 'block_heal_shield'
  | 'one_touch_soft_lift'
  | 'one_touch_counter_buff'
  | 'slow_block_descent'
  | 'ace_blocker_stack'
  | 'rally_buff'
  | 'stance_switch'
  | 'sweet_spot_set'
  | 'target_float_serve'
  | 'skyball_serve'
  | 'setter_dump_gap'
  | 'far_stable_toss'
  | 'soft_second_toss'
  | 'read_block'
  | 'solid_blocking'
  | 'block_evasion'
  | 'wide_wingspan'
  | 'perfect_defense'
  | 'trail_vfx_override';

export type CharacteristicPrimitiveId = InputGaugePrimitiveId | TriggerPassivePrimitiveId;

export type ConditionStateId =
  | 'normal'
  | 'engaged'
  | 'worked_up'
  | 'careless'
  | 'discouraged';

export type ConditionSensitivityLevel =
  | 'very_low'
  | 'low'
  | 'normal'
  | 'high'
  | 'very_high';

export type ConditionSensitivityValue = number | ConditionSensitivityLevel;

export interface CharacteristicSpec {
  id: string;
  name: string;
  primitive: CharacteristicPrimitiveId;
  category: CharacteristicCategory;
  summary: string;
  description: string;
  triggers?: MatchEventName[];
  minBreakthroughLevel?: number;
  params?: Record<string, number | string | boolean>;
  visualHints?: {
    primaryColor?: string;
    secondaryColor?: string;
    calloutText?: string;
    trailVfxId?: string;
  };
}

export interface ConditionProfile {
  engagedSensitivity: ConditionSensitivityValue;
  workedUpSensitivity: ConditionSensitivityValue;
  carelessSensitivity: ConditionSensitivityValue;
  discouragedSensitivity: ConditionSensitivityValue;
  startingState: ConditionStateId;
  momentumDecayPerRally: number;
  immunities?: ConditionStateId[];
}

export interface BreakthroughStep {
  level: 1 | 2 | 3 | 4 | 5;
  statCapBonus: number;
  characteristicBonusSummary: string;
  statBonus?: Partial<Record<'attack' | 'defense' | 'jump' | 'speed' | 'technique' | 'serve' | 'block' | 'stamina' | 'setting', number>>;
  paramOverrides?: Record<string, number>;
  unlockCharacteristicId?: string;
}

export interface CharacterAiHints {
  preferredAttackTypes: AttackType[];
  gaugeStrategy?: {
    triggerEtaSec: number;
    minGaugeToJump: number;
    emergencyJumpEtaMarginSec: number;
  };
  servePreference?: 'power' | 'float' | 'skyball' | 'hybrid_float';
  setStyleBias?: Partial<Record<SetStyle, number>>;
  prefersQuickSet?: boolean;
  dumpOnGap?: boolean;
  blockEvasionBias: number;
  aggressionBias: number;
  receiveRiskTolerance: number;
}

export interface CharacterKitConfig {
  characterId: string;
  displayName: string;
  role: PlayerRole;
  rarity: CharacterRarity;
  heightCm: number;
  spikeStyle: 'standard' | 'energize' | 'power_charge' | 'technical_feint';
  characteristics: CharacteristicSpec[];
  conditionProfile: ConditionProfile;
  breakthroughs: BreakthroughStep[];
  aiHints: CharacterAiHints;
  tuningConstants?: Record<string, unknown>;
}
