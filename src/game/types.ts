// Core domain types for Spike Girls 2D anime volleyball action game.
import type {
  CourtSkinCurrency,
  CourtSkinId,
  CourtSkinTier,
  CourtThemeId,
  ModeCourtThemeId,
} from './courtThemes';

export type {
  CourtSkinCurrency,
  CourtSkinId,
  CourtSkinTier,
  CourtThemeId,
  ModeCourtThemeId,
};

export type TeamSide = 'left' | 'right';
export type Difficulty = 'easy' | 'normal' | 'hard';
export type PlayerRole = 'WS' | 'S' | 'MB';

export type GameScreenState =
  | 'title'
  | 'select'
  | 'recruit'
  | 'collection'
  | 'story'
  | 'story_dialogue'
  | 'tournament'
  | 'training'
  | 'team'
  | 'settings'
  | 'online_lobby'
  | 'playing'
  | 'paused'
  | 'gameover';

export type GameMode = 'quick' | 'story' | 'tournament' | 'training' | 'online';

export type TeamPlayStyle =
  | 'balanced'
  | 'quick_tempo'
  | 'iron_wall'
  | 'power_ace'
  | 'tricky_finesse';

export type TrainingTier = 'tutorial' | 'beginner' | 'intermediate' | 'advanced' | 'expert';

export type TrainingCategory =
  | 'tutorial'
  | 'defense'
  | 'serve'
  | 'set'
  | 'attack'
  | 'block'
  | 'mastery';

export type TrainingGrade = 'C' | 'B' | 'A' | 'S' | 'S+';

export type TrainingDrillId =
  | 'tutorial_movement'
  | 'tutorial_jump'
  | 'tutorial_receive'
  | 'tutorial_set'
  | 'tutorial_spike'
  | 'tutorial_block'
  | 'tutorial_serve'
  | 'tutorial_skill'
  | 'spike'
  | 'receive'
  | 'serve'
  | 'block'
  | 'timing'
  | 'heavy_dig'
  | 'float_serve'
  | 'high_set'
  | 'cross_line_spike'
  | 'power_serve'
  | 'quick_set'
  | 'finesse_shot'
  | 'kill_soft_block'
  | 'power_spike_max'
  | 'perfect_gauntlet';

export type RallyPhase =
  | 'serve_ready'
  | 'serve_tossed'
  | 'rally'
  | 'point_scored'
  | 'match_over';

export type ServeState =
  | 'SERVE_POSITIONING'
  | 'SERVE_READY'
  | 'SERVE_TOSS'
  | 'SERVE_APPROACH'
  | 'SERVE_JUMP'
  | 'SERVE_CONTACT'
  | 'SERVE_RECOVERY'
  | 'NORMAL_GAMEPLAY';

export type FaultReason =
  | 'FLOOR_HIT'
  | 'FOUR_TOUCHES'
  | 'OUT_OF_BOUNDS'
  | 'NET_FAULT';

// 4-tier precision timing grading + signed timing bias
export type TimingGrade = 'PERFECT' | 'GOOD' | 'NORMAL' | 'BAD';
export type TimingBias = 'early' | 'perfect' | 'late';

export interface TimingEvaluation {
  grade: TimingGrade;
  timingBias: TimingBias;
}

export type AttackType = 'quick' | 'open' | 'pipe' | 'fast' | 'tip' | 'roll';

// 5 independent WASD + J human attack variants
export type SpikeVariant =
  | 'power_down'    // W + J: steep downward Power Down Spike
  | 'cross_court'   // A + J: sweeping curved Cross Court Spike
  | 'straight_line' // D + J: low, flat, fast Straight Line Spike
  | 'tip_drop'      // S + J: delicate short Tip / Drop Shot
  | 'standard';     // J (no dir): balanced Standard Spike

export type ServeType = 'standing' | 'jump' | 'power' | 'float';

export type BlockQuality = 'PERFECT' | 'NORMAL';

export type BlockOutcomeKind =
  | 'kill_block'
  | 'soft_block'
  | 'block_out'
  | 'deflect_over'
  | 'block_recoil'
  | 'block_break';

export interface TeamShieldState {
  left: number;
  right: number;
  maxLeft: number;
  maxRight: number;
  leftBrokenTimer: number;
  rightBrokenTimer: number;
  leftChanceBallActive: boolean;
  rightChanceBallActive: boolean;
  leftRallyBreakCount: number;
  rightRallyBreakCount: number;
  leftBreakCooldown: number;
  rightBreakCooldown: number;
  leftBrokenInRally: boolean;
  rightBrokenInRally: boolean;
}

export interface TeamShieldHudState {
  left: number;
  right: number;
  maxLeft: number;
  maxRight: number;
  leftBroken: boolean;
  rightBroken: boolean;
  leftChanceBall: boolean;
  rightChanceBall: boolean;
  leftRallyBreakCount: number;
  rightRallyBreakCount: number;
}

export type SetStyle = 'open' | 'quick' | 'fast' | 'pipe';

export type SkillId =
  | 'crimson_impact'
  | 'blue_tempo'
  | 'shadow_wall'
  | 'scarlet_meteor'
  | 'frost_orchestrator'
  | 'iron_aegis';

export type SkillTriggerKind = 'spike' | 'set' | 'block';

export type VfxQualityPreset = 'low' | 'medium' | 'high';

export type VfxParticleShape =
  | 'star'
  | 'ring'
  | 'spark'
  | 'dust'
  | 'slash'
  | 'flash'
  | 'arc'
  | 'shockwave'
  | 'lightning'
  | 'flame'
  | 'ice_shard'
  | 'wind_ribbon'
  | 'streak'
  | 'fragment'
  | 'plate';

export type VfxCurveKind = 'linear' | 'pulse' | 'snap_out' | 'anticipate';

export interface VfxSettings {
  quality: VfxQualityPreset;
  particleDensity: number;
  glowIntensity: number;
  trailLengthScale: number;
  impactScale: number;
  afterimageCount: number;
  reducedMotion?: boolean;
}

export type ActionAnimPhase = 'none' | 'anticipation' | 'execution' | 'recovery';

export type ActionAnimKind = 'none' | 'receive' | 'dive' | 'set' | 'spike' | 'block' | 'serve' | 'skill';

export type ContactKind =
  | 'receive'
  | 'set'
  | 'spike'
  | 'tip'
  | 'roll'
  | 'block_perfect'
  | 'block_normal'
  | 'serve_standing'
  | 'serve_float'
  | 'serve_jump'
  | 'serve_power';

export type ContextualAction = 'SERVE_TOSS' | 'SERVE_HIT' | 'RECEIVE' | 'SET' | 'SPIKE' | 'BLOCK';

export type AIState =
  | 'Idle'
  | 'Predict'
  | 'Move'
  | 'Receive'
  | 'Dive'
  | 'Set'
  | 'Spike'
  | 'Block'
  | 'Recover';

export type TacticalPhase = 'DEFENSE' | 'RECEIVE' | 'SET' | 'ATTACK' | 'SUPPORT';

export type TacticalDuty = 'RECEIVER' | 'SETTER' | 'ATTACKER' | 'BLOCKER' | 'SUPPORT';

export type SpikeWindowPhase =
  | 'none'
  | 'windup'
  | 'contact_prep'
  | 'contact_window'
  | 'follow_through'
  | 'recovery';

export type ApproachJumpStage =
  | 'IDLE'
  | 'APPROACH_RUN'
  | 'PLANT_STEP'
  | 'JUMP_ASCEND'
  | 'HANG_APEX'
  | 'SPIKE_SWING'
  | 'DESCENT'
  | 'LANDING_RECOVERY';

export interface BallReservation {
  playerId: string;
  duty: TacticalDuty;
  targetX: number;
  timeRemaining: number;
  ballSig: string;
}

export type PoseName =
  | 'idle'
  | 'run'
  | 'run_back_turn'
  | 'approach_charge'
  | 'jump'
  | 'land_recover'
  | 'receive'
  | 'receive_knockback'
  | 'dive'
  | 'set'
  | 'jump_set'
  | 'spike_windup'
  | 'spike_swing'
  | 'spike_follow'
  | 'spike_power'
  | 'spike_cross'
  | 'spike_line'
  | 'spike_quick'
  | 'spike_pipe'
  | 'spike_fast'
  | 'spike_tip'
  | 'spike_roll'
  | 'block'
  | 'block_impact'
  | 'serve_toss'
  | 'serve_hit'
  | 'serve_float'
  | 'serve_jump'
  | 'skill_impact'
  | 'skill_tempo'
  | 'skill_wall'
  | 'stagger'
  | 'reveal_cool'
  | 'win'
  | 'lose';

export type ExpressionName =
  | 'normal'
  | 'focused'
  | 'determined'
  | 'effort'
  | 'happy'
  | 'shocked';

export type HairStyle =
  | 'bob'
  | 'ponytail'
  | 'long_straight'
  | 'twintails'
  | 'side_braid'
  | 'high_bun'
  | 'curly_waves'
  | 'double_bun'
  | 'pixie_short'
  | 'wolf_cut';

export type HairLength = 'short' | 'medium' | 'long' | 'extra_long';

export type HairPonytailSide = 'none' | 'back' | 'high' | 'twin' | 'side' | 'bun';

export interface HairPonytailSpec {
  side: HairPonytailSide;
  volume: number; // 0.7..1.4
  curl?: number; // 0..1
}

export type BangsStyle =
  | 'feathered'
  | 'split_part'
  | 'blunt_hime'
  | 'swept_side'
  | 'spiky_sport'
  | 'curtain';

export type EyeShape =
  | 'bright_round'
  | 'gentle_droop'
  | 'sharp_cat'
  | 'cool_almond'
  | 'sparkle_wide';

export type LashStyle = 'soft' | 'winged' | 'bold' | 'long_sweep';

export type EyebrowStyle = 'arched' | 'soft_straight' | 'sharp_angled' | 'thick_sport';

export type OutfitTopCut =
  | 'v_neck'
  | 'crew_stripe'
  | 'collared_polo'
  | 'raglan_cut'
  | 'zip_track'
  | 'asym_slash';

export type OutfitSleeveCut = 'short_cap' | 'raglan_mid' | 'sleeveless' | 'long_cuff';

export type OutfitBottomCut = 'spandex_short' | 'pleated_skort' | 'track_short' | 'compression_mid';

export type OutfitSockCut = 'ankle' | 'crew' | 'knee_high' | 'striped_high';

export type OutfitShoeCut = 'low_court' | 'high_ankle' | 'speed_runner';

export type OutfitKneePadCut = 'compact' | 'padded_pro' | 'sleeve_guard' | 'none';

export type AccessoryType =
  | 'headband'
  | 'glasses'
  | 'hairpin'
  | 'ribbon'
  | 'star_clip'
  | 'visor_band'
  | 'wristband'
  | 'hair_bow'
  | 'choker_band';

export type CharacterRarity = 'C' | 'B' | 'A' | 'S' | 'S+' | 'SS';

export type CharacterArchetype =
  | 'power_attacker'
  | 'technical_attacker'
  | 'speed_attacker'
  | 'defensive_specialist'
  | 'setter_specialist'
  | 'block_specialist'
  | 'all_rounder'
  | 'serve_specialist';

export type RelationshipKind =
  | 'partner'
  | 'rival'
  | 'mentor'
  | 'childhood_friend'
  | 'senpai_kouhai';

export interface CharacterRelationshipLink {
  targetId: string;
  kind: RelationshipKind;
  label: string;
  synergyHint: string;
}

export interface CharacterVoiceProfile {
  pitchMult: number;
  timbre: 'bright' | 'warm' | 'cool' | 'energetic' | 'calm';
  catchphrase: string;
}

export interface CharacterAppearance {
  id: string;
  bodyType?: 'normal' | 'tall' | 'athletic' | 'male' | 'slim' | string;
  faceMask?: boolean | string;
  catEars?: boolean | string | { baseColor: string; innerColor: string };
  palette: {
    skin: string;
    hairBase: string;
    hairShade: string;
    hairLight: string;
    eye: string;
    accent: string;
  };
  hair: {
    style: HairStyle;
    length: HairLength;
    ponytail?: HairPonytailSpec;
    bangs: BangsStyle;
  };
  eyes: {
    shape: EyeShape;
    lashes: LashStyle;
    eyebrows?: EyebrowStyle;
  };
  outfit: {
    top: OutfitTopCut;
    sleeves: OutfitSleeveCut;
    bottom: OutfitBottomCut;
    socks: OutfitSockCut;
    shoes: OutfitShoeCut;
    kneePads: OutfitKneePadCut;
    accessories: AccessoryType[];
  };
  number: number;
}

export interface CharacterAttributes {
  attack: number;
  defense: number;
  jump: number;
  speed: number;
  technique: number;
  serve: number;
  block: number;
  stamina: number;
  // 9th RPG attribute (setting precision/tempo; defaults to technique if omitted)
  setting?: number;
}

export interface ExpandedCharacterAttributes {
  power: number;
  jump: number;
  speed: number;
  technique: number;
  stamina: number;
  reception: number;
  block: number;
  serve: number;
  setting: number;
}

export interface CharacterSkillPassiveEntry {
  title: string;
  tag?: string;
  description: string;
}

export interface CharacterSkillData {
  id: SkillId;
  name: string;
  trigger: SkillTriggerKind;
  summary: string;
  description: string;
  cooldownSec: number;
  durationSec: number;
  staminaCost: number;
  auraColor: string;
  accentColor: string;
  poseName: PoseName;
  isPassive?: boolean;
  categoryBadge?: string;
  passiveTitle?: string;
  passiveEntries?: readonly CharacterSkillPassiveEntry[];
}

export interface CharacterStats {
  speed: number;
  jump: number;
  power: number;
  control: number;
}

export interface CharacterData {
  id: string;
  name: string;
  title: string;
  team: TeamSide;
  role: PlayerRole;
  jerseyNumber: number;
  isHuman: boolean;
  heightCm: number;
  heightScale: number;
  hairStyle: HairStyle;
  hairBase: string;
  hairShadow: string;
  hairHighlight: string;
  skinBase: string;
  skinShadow: string;
  eyeColor: string;
  eyeHighlight: string;
  jerseyBase: string;
  jerseyShadow: string;
  jerseyAccent: string;
  shortsBase: string;
  shortsShadow: string;
  shoeBase: string;
  shoeAccent: string;
  accessory: AccessoryType;
  accessoryColor: string;
  appearance?: CharacterAppearance;
  attributes: CharacterAttributes;
  skill: CharacterSkillData;
  // Derived normalized multipliers kept in sync with attributes
  stats: CharacterStats;
  // Anime Volleyball RPG profile metadata (rarity, archetype, school, lore, relationships)
  rarity?: CharacterRarity;
  archetype?: CharacterArchetype;
  schoolId?: string;
  schoolName?: string;
  personality?: string;
  biography?: string;
  voiceProfile?: CharacterVoiceProfile;
  relationships?: readonly CharacterRelationshipLink[];
  // Optional character-specific spike mechanic flag (keeps non-matching characters untouched)
  spikeStyle?: 'energize';
  // Phase 4: Breakthrough (+0..+5) and Specialization resolved runtime metadata
  breakthroughLevel?: number;
  resolvedParamOverrides?: Record<string, number>;
  activeSpecPresetIndex?: 0 | 1 | 2;
  specModifiers?: {
    statBonus?: Partial<CharacterAttributes>;
    bonusApFromWeakness?: number;
    spentAp?: number;
    totalApBudget?: number;
    availableAp?: number;
    attackPowerBonus?: number;
    frontRowAttackPowerPenalty?: number;
    backRowAttackPowerBonus?: number;
    blockBreakBonus?: number;
    blockReachBonus?: number;
    setPrecisionBonus?: number;
    receiveWindowBonus?: number;
    servePowerBonus?: number;
    shieldMitigationBonus?: number;
    shieldDamageBonus?: number;
    staminaCostSaveBonus?: number;
    gaugeChargeSpeedBonus?: number;
    conditionEngagedWeightDelta?: number;
    conditionWorkedUpWeightDelta?: number;
    conditionDiscouragedMitigation?: number;
    paramOverrides?: Record<string, number>;
    paramDeltas?: Record<string, number>;
    ignoreWorkedUpJumpPenalty?: boolean;
    convertDiscouragedToWorkedUp?: boolean;
    celestialConvertDiscouragedAtStacks?: number;
    stuffBlockDrainOpponentGaugeRatio?: boolean | number;
    zeroBreathStepGustStaminaMult?: number;
    paradoxEchoTeamBuffPerStack?: number;
    paradoxEchoMaxStacks?: number;
    velvetBaitEngagedOnDump?: boolean;
    silentReaperDiscouragedOnShieldBreak?: boolean;
    autoEngageOnTrailingOrMatchPoint?: boolean;
    activeWeaknessNodeIds?: string[];
    activeUniqueNodeIds?: string[];
  };
}

export interface SpringState {
  angle: number;
  angularVelocity: number;
}

export interface BonePose {
  torsoX: number;
  torsoY: number;
  torsoRot: number;
  /** 3-segment spine: pelvis + waist + chest (radians; sum approximates torsoRot) */
  pelvisRot?: number;
  waistRot?: number;
  chestRot?: number;
  /** Pseudo-3D torso yaw: -1 = full back-turn to camera, 0 = side profile, +1 = 3/4 open chest toward camera */
  torsoYaw?: number;
  headRot: number;
  leftShoulderRot: number;
  leftElbowRot: number;
  leftHandRot?: number;
  rightShoulderRot: number;
  rightElbowRot: number;
  rightHandRot?: number;
  leftHipRot: number;
  leftKneeRot: number;
  leftFootRot?: number;
  rightHipRot: number;
  rightKneeRot: number;
  rightFootRot?: number;
  scaleX: number;
  scaleY: number;
}

export interface SkillActingData {
  windup: number;
  hitTime: number;
  hitstop: number;
  shake: number;
  push: number;
  recovery: number;
  poses: readonly PoseName[];
}

export interface CharacterRig {
  /** World target for the drawn arm only. Expires during follow-through. */
  strikeTarget?: { x: number; y: number; remaining: number };
  currentPose: PoseName;
  poseTime: number;
  blendPose: BonePose;
  hairSpring: SpringState;
  hairChain: SpringState[];
  accessorySpring: SpringState;
  blinkTimer: number;
  blinkDuration: number;
  isBlinking: boolean;
  expression: ExpressionName;
  expressionTimer: number;
  squashX: number;
  squashY: number;
  visualPushX: number;
  hitFlashTimer: number;
  skillAuraIntensity: number;
  fatigueVisual: number;
  // Event-driven skeletal animation timers (land_recover, receive_knockback, block_impact)
  landRecoverTimer?: number;
  knockbackAnimTimer?: number;
  blockImpactKind?: 'shutdown' | 'break' | null;
  blockImpactTimer?: number;
  // Optional 24-action 6-keyframe playback overrides (used by F4 Animation Lab & event-synced playback)
  animActionId?: string | null;
  animFrameCursor?: number | null; // Explicit 0..5.999 keyframe cursor when scrubbing/rendering reference sheets
  animInterpMode?: 'smooth_snap' | 'smooth' | 'stepped';
  animUsePreviewLift?: boolean; // True ONLY in F4 reference sheet/stage preview (match physics owns real elevation)
  animPreviewLiftPx?: number; // Computed preview-only vertical lift above 85% baseline
}

export type HitboxKind =
  | 'body'
  | 'spikeHand'
  | 'setHands'
  | 'receivePlatform'
  | 'diveReach'
  | 'block'
  | 'serveHand';

export type PendingActionIntent = 'none' | 'receive' | 'dive' | 'set' | 'serve';

export interface CircleHitbox {
  x: number;
  y: number;
  radius: number;
}

export interface CapsuleHitbox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  radius: number;
}

export interface BlockHitbox {
  active: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  handTopY: number;
}

export interface PlayerHitboxes {
  body: CapsuleHitbox;
  spikeHand: CircleHitbox;
  setHands: CircleHitbox;
  receivePlatform: CircleHitbox;
  diveReach: CircleHitbox;
  block: BlockHitbox;
}

export interface DebugHitEvent {
  hitboxKind: HitboxKind;
  playerId: string;
  playerName: string;
  team: TeamSide;
  centerDistPx: number;
  combinedRadiusPx: number;
  ballX: number;
  ballY: number;
  hitboxX: number;
  hitboxY: number;
  ageSec: number;
}

export interface PlayerEntity {
  data: CharacterData;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  jumpPeakY: number;
  jumpTime: number;
  coyoteTimer: number;
  jumpBufferTimer: number;
  actionBufferTimer: number;
  actionCooldown: number;
  staggerTimer?: number;
  animLockTimer: number;
  lockedPose: PoseName | null;
  spikePhase: 'none' | 'windup' | 'swing' | 'follow';
  spikePhaseTimer: number;
  actionAnimKind: ActionAnimKind;
  actionAnimPhase: ActionAnimPhase;
  actionAnimTimer: number;
  activeAttackType: AttackType | null;
  blockingActiveTimer: number;
  blockAimX?: number;
  blockAimY?: number;
  // Stamina & unique skill runtime state
  stamina: number;
  maxStamina: number;
  skillCooldown: number;
  skillActiveTimer: number;
  skillArmed: boolean;
  teamTempoBuffTimer: number;
  aiState: AIState;
  aiTargetX: number;
  aiReactionTimer: number;
  /** Per-player AI slide-dig cooldown (seconds); prevents consecutive dive spamming. */
  aiDiveCooldown?: number;
  aiShouldJump: boolean;
  aiJumpDelay: number;
  aiAssigned: boolean;
  aiPlannedAttack: AttackType;
  aiPlannedSet: SetStyle;
  netFaultCooldown: number;
  walkCycle: number;
  rig: CharacterRig;
  // Render interpolation snapshots (anti-jitter between 60Hz ticks)
  prevX?: number;
  prevY?: number;
  // Tactical AI assigned duty & separation steering memory
  aiDuty?: TacticalDuty;
  aiSepBias?: number;
  // Independent Spike Contact Window state machine (strictly one impulse per swing)
  spikeWindowPhase?: SpikeWindowPhase;
  spikeWindowTimer?: number;
  spikeContactApplied?: boolean;
  spikeAimX?: number;
  spikeAimY?: number;
  spikePowerScale?: number;
  spikeDesiredAttackType?: AttackType | null;
  spikeVariant?: SpikeVariant | null;
  spikeInputLocked?: boolean;
  spikeDirHoldNorm?: number;
  spikeForcedGrade?: TimingGrade | null;
  spikeBufferTimer?: number;
  spikeDepthOverride?: 'short' | 'deep' | null;
  pendingIsFeint?: boolean;
  lastSpikePower?: number;
  lastSpikeAngleDeg?: number;
  // Pending action window evaluated inside ball physics substeps after movement & rig update
  pendingActionIntent?: PendingActionIntent | null;
  pendingActionTimer?: number;
  pendingActionAimX?: number;
  pendingActionAimY?: number;
  pendingActionSetStyle?: SetStyle;
  pendingActionGrade?: TimingGrade | null;
  pendingServeType?: ServeType | null;
  // 8-stage Spike Approach, Extreme Jump & Aerial Movement controller state
  approachStage?: ApproachJumpStage;
  approachStageTimer?: number;
  approachMomentum?: number;
  takeoffVx?: number;
  jumpTakeoffBoost?: number;
  landingRecoveryTimer?: number;
  jumpHeldThisJump?: boolean;
  // Universal Charge Jump ("Hold to charge -> Release to takeoff + Boom Jump")
  jumpChargeActive?: boolean;
  jumpChargeRatio?: number; // 0..1
  jumpChargeHoldSec?: number;
  jumpChargePeakBoom?: boolean;
  // Hold-to-Receive defensive stance ("Hold K/RCV")
  receiveStanceActive?: boolean;
  receiveStanceHoldSec?: number;
  // Brief floor highlight pulse when switching human control to this player
  switchHighlightTimer?: number;
  // F3 AI tactical telemetry (air intercept target & jump/swing trigger indicators)
  aiInterceptX?: number;
  aiInterceptY?: number;
  aiTimeToIntercept?: number;
  aiLastTriggerKind?: 'JUMP' | 'SWING' | 'RECEIVE' | 'DIVE' | 'SET' | null;
  aiLastTriggerTimer?: number;
  // Generalized data-driven Characteristic runtime state (Phase 2A+)
  charState?: CharacterRuntimeState;
  // Deterministic psychological Condition state (Phase 3)
  condition?: PlayerConditionState;
}

export type PlayerConditionKind =
  | 'neutral'
  | 'engaged'
  | 'worked_up'
  | 'careless'
  | 'discouraged';

export interface PlayerConditionMeters {
  engaged: number;
  workedUp: number;
  careless: number;
  discouraged: number;
}

export interface PlayerConditionState {
  kind: PlayerConditionKind;
  remainingRallies: number; // -1 = active until end of current rally, >0 = rallies left
  meters: PlayerConditionMeters;
  idleTouchCount: number; // Consecutive team-attack/rally cycles without touching the ball
  lastTransitionReason?: string;
}

export interface CharacterRuntimeState {
  gauge: number; // 0..maxGauge (Energize, Midair Hold, Ground Passive, Block Hold, Serve Hold)
  maxGauge: number; // Default 1.0
  chargeRate: number; // Units per second
  charging: boolean; // Active approach / hold charging state
  fullHoldTimer: number; // Time held at maxGauge
  jumpHeightMult: number; // Captured jump height multiplier on current jump (1.0 = normal)
  stance: string | null; // Active stance id (e.g. 'allegro' | 'adagio')
  rallyActive: boolean; // Active full-rally buff toggle
  stacks: Record<string, number>; // Stacking counters (e.g. Ace Blocker / Celestial Alignment)
  flags: Record<string, boolean | number>; // Primitive-specific runtime flags & timers
  airSwingCount: number; // Swings performed during current jump
  airSwingCooldown: number; // Cooldown between consecutive air swings
  isSecondAirSwing: boolean; // True when executing 2nd+ air swing in the same jump
  midairChargeRatio: number; // 0..1 midair hold charge progress
  aimTargetX: number | null; // Optional world-space landing aim indicator X
  breakthroughLevel: number; // 0..5 character breakthrough tier
}

export interface BallEntity {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  radius: number;
  rotation: number;
  angularVelocity: number;
  spin: number; // Aerodynamic Magnus spin (+ = topspin dipping down, - = backspin floating)
  dragFactor: number; // Linear aerodynamic drag per second
  isFloatServe: boolean;
  floatPhase: number;
  floatSeed: number;
  isServeBall: boolean; // True from serve contact until opponent first touches or ball hits floor (for Ace)
  active: boolean;
  inPlay: boolean;
  contactLockTimer: number; // Prevents duplicate impulses within the same contact window
  impulseSeq: number; // Monotonically increments on every valid strike/block impulse
  lastTouchTeam: TeamSide | null;
  lastTouchPlayerId: string | null;
  lastActionWasSpike: boolean;
  lastActionWasBlock: boolean;
  lastAttackType: AttackType | null;
  lastSpikeVariant?: SpikeVariant | null;
  lastServeType: ServeType | null;
  lastSetStyle: SetStyle | null;
  lastActionGrade: TimingGrade | null;
  lastSkillId: SkillId | null;
  lastSkillCharId?: string | null;
  lastSkillColor?: string | null;
  lastSpikePower?: number;
  lastSpikeAngleDeg?: number;
  lastSpikeTargetX?: number;
  trail: Array<{ x: number; y: number; speed: number; alpha: number; color: string }>;
  hitFlash: number;
  // Data-driven Characteristic ball flags (Thunder Spike, Topspin Feint, Trail VFX Override)
  isThunderSpike?: boolean;
  thunderPierceActive?: boolean;
  isTopspinFeint?: boolean;
  zapZapTossActive?: boolean;
  trailVfxId?: string | null;
  sweetSpotActive?: boolean;
  // Phase 1/2B generalized pierce, shield multiplier & attacker power metadata
  slidingPiercePower?: number;
  shieldDamageMult?: number;
  lastAttackerAttack?: number;
  // Phase 3 psychological tracking metadata (Skyball Serve & Chilling Gaze)
  isSkyballServe?: boolean;
  lastSetPlayerId?: string | null;
  lastSetBlockerCount?: number;
  // Phase 2C ball trajectory & trail metadata
  straightFlightActive?: boolean;
  straightFlightOrigTeam?: TeamSide | null;
  postPointBlastBounce?: boolean;
  floorSquashTimer?: number;
  lastActionWasShutDownBlock?: boolean;
  ballTrailElement?: 'lightning' | 'fire' | 'wind' | 'ice' | 'star' | 'none';
}

export interface BallPrediction {
  valid: boolean;
  landX: number;
  landY: number;
  timeToLand: number;
  netCrossX: number;
  netCrossY: number;
  timeToNet: number;
  landingSide: TeamSide | 'out_left' | 'out_right';
  points: Array<{ x: number; y: number; t?: number }>;
}

export interface MatchRulesState {
  leftScore: number;
  rightScore: number;
  targetScore: number;
  servingTeam: TeamSide;
  leftServerIndex: number;
  rightServerIndex: number;
  touchTeam: TeamSide | null;
  touchCount: number;
  lastPointWinner: TeamSide | null;
  lastFaultReason: FaultReason | null;
  winner: TeamSide | null;
}

export interface InputSnapshot {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  jumpJustReleased?: boolean;
  jumpHoldDuration?: number;
  separateJumpMode?: boolean;
  actionHeld: boolean;
  actionJustPressed: boolean;
  actionHoldDuration: number;
  actionJustReleased: boolean;
  skillJustPressed: boolean;
  // Explicit dual PC & 3-mode mobile input channels (optional so legacy callers/tests stay valid)
  spikeHeld?: boolean;
  spikeJustPressed?: boolean;
  spikeJustReleased?: boolean;
  spikeHoldDuration?: number;
  rcvHeld?: boolean;
  rcvJustPressed?: boolean;
  rcvJustReleased?: boolean;
  rcvHoldDuration?: number;
  slideJustPressed?: boolean;
  blockHeld?: boolean;
  blockJustPressed?: boolean;
  blockJustReleased?: boolean;
  blockHoldDuration?: number;
  feintJustPressed?: boolean;
  spikeDepthOverride?: 'short' | 'deep' | null;
}

export type AIMissReason =
  | 'early_jump'
  | 'late_jump'
  | 'out_of_reach'
  | 'ignored_as_out'
  | 'wrong_hitbox_height'
  | 'reaction_late'
  | 'float_drift'
  | 'whiff_swing';

export interface AIMissRecord {
  team: TeamSide;
  playerId: string | null;
  playerName: string;
  phase: TacticalPhase;
  reason: AIMissReason;
  detail: string;
  ballX: number;
  ballY: number;
}

export interface TeamTacticalDebugInfo {
  team: TeamSide;
  tacticalPhase: TacticalPhase;
  receiverId: string | null;
  blockerId: string | null;
  attackerId: string | null;
  reservationOwnerId: string | null;
  reservationDuty: TacticalDuty | null;
  reservationTimeLeft: number;
  setterTargetX: number;
  predictedLandX: number;
  plannedAttack: AttackType;
  plannedSet: SetStyle;
  tacticNote: string;
  lastMissReason?: string;
}

export interface PlayerContribution {
  playerId: string;
  name: string;
  role: PlayerRole;
  team: TeamSide;
  points: number;
  spikes: number;
  blocks: number;
  aces: number;
  receives: number;
  perfects: number;
}

export interface MatchStats {
  perfectHits: number;
  goodHits: number;
  spikesLanded: number;
  blocksMade: number;
  aces: number;
  receivesSucceeded: number;
  divesMade: number;
  skillsUsed: number;
  ralliesPlayed: number;
  longestRally: number;
  currentRallyTouches: number;
  mvpId: string;
  mvpName: string;
  mvpRole: PlayerRole;
  mvpScore: number;
}

export interface TrainingHudState {
  drillId: TrainingDrillId;
  drillName: string;
  tier?: TrainingTier;
  repsCompleted: number;
  repsTotal: number;
  successCount: number;
  perfectCount: number;
  goodCount?: number;
  currentStreak?: number;
  maxStreak?: number;
  peakSpeedKmh?: number;
  avgSpeedKmh?: number;
  avgReactionMs?: number;
  elapsedSec?: number;
  score: number;
  accuracyPct: number;
  feedbackText: string;
  objectiveHint?: string;
  grade?: TrainingGrade;
  timingPct?: number;
  powerScore?: number;
  consistencyPct?: number;
  improvementTips?: string[];
  completed: boolean;
}

export interface MatchConfig {
  mode: GameMode;
  difficulty: Difficulty;
  controlledCharacterId: string;
  leftTeam: CharacterData[];
  rightTeam: CharacterData[];
  leftTeamName: string;
  rightTeamName: string;
  rightPlayStyle: TeamPlayStyle;
  trainingDrill?: TrainingDrillId;
  ballSkinId?: BallSkinId;
  shoeCosmeticId?: ShoeCosmeticId;
  vfxPackId?: VfxPackId;
  energyDrinkActive?: boolean;
  courtTheme?: CourtThemeId;
}

export type MobileControlSlotId =
  | 'joystick'
  | 'jump'
  | 'primary'
  | 'secondary'
  | 'block'
  | 'skill';

export type TouchControlMode = 'basic' | 'detailed' | 'auto';

export type TouchMovementStyle = 'buttons' | 'joystick' | 'slider';

export type TouchJumpPlacement = 'right' | 'left';

export type TouchAttackSelectMode = 'swipe' | 'sub_buttons';

export type TouchSwipeDirection = 'up' | 'down' | 'left' | 'right';

export type PcControlPresetId = 'wasd_jkl' | 'arrows_zxc' | 'wasd_mouse';

export type BasicControlSlotId = 'joystick' | 'action' | 'rcv' | 'slide' | 'block' | 'jump' | 'skill';

export type DetailedControlSlotId =
  | 'joystick'
  | 'spike'
  | 'rcv'
  | 'slide'
  | 'block'
  | 'jump'
  | 'skill';

export type AutoControlSlotId = 'slide' | 'short_spike' | 'rcv' | 'long_spike' | 'jump' | 'skill';

export type MobileControlPresetId = 'standard_right' | 'left_handed' | 'compact_pro' | 'custom';

export type MobilePerformanceMode = 'auto' | 'balanced' | 'battery';

export interface MobileControlButtonPos {
  xPct: number; // 0..100 safe-area X percentage (center of control)
  yPct: number; // 0..100 safe-area Y percentage (center of control)
}

export interface MobileModeLayoutProfile<TSlot extends string = string> {
  preset: MobileControlPresetId;
  handedness: 'right' | 'left';
  opacity: number; // 0.35..1.0
  buttonScale: number; // 0.75..1.35
  joystickSize: number; // 0.75..1.35
  positions: Record<TSlot, MobileControlButtonPos>;
}

export interface MobileInputAssistSettings {
  contactLeniencyBonusPx: number; // 0..8 px extra contact window for touch play
  assistedMovement: boolean; // smooth steering assist toward ball landings
  autoPositioning: boolean; // gentle auto-glide when joystick is idle during rally
  joystickSensitivity: number; // 0.65..1.5
}

export interface MobileControlSettings {
  controlMode?: TouchControlMode;
  movementStyle?: TouchMovementStyle;
  jumpPlacement?: TouchJumpPlacement;
  attackSelectMode?: TouchAttackSelectMode;
  showBasicJumpButton?: boolean;
  onboardingDismissed?: boolean;
  preset: MobileControlPresetId;
  handedness: 'right' | 'left';
  opacity: number; // 0.35..1.0
  buttonScale: number; // 0.75..1.35
  joystickSize: number; // 0.75..1.35
  hapticFeedback: boolean;
  mobilePerformanceMode: MobilePerformanceMode;
  positions: Record<MobileControlSlotId, MobileControlButtonPos>;
  modeProfiles?: {
    basic: MobileModeLayoutProfile<BasicControlSlotId>;
    detailed: MobileModeLayoutProfile<DetailedControlSlotId>;
    auto?: MobileModeLayoutProfile<AutoControlSlotId>;
  };
  assist: MobileInputAssistSettings;
}

export type TutorialHighlightKey =
  | 'move'
  | 'jump'
  | 'spike'
  | 'rcv'
  | 'slide'
  | 'block'
  | 'skill'
  | 'short_spike'
  | 'long_spike';

export interface TutorialHudState {
  active: boolean;
  stepIndex: number; // 0..5
  totalSteps: number; // 6
  title: string;
  instruction: string;
  controlHint: string;
  repsCompleted: number;
  repsRequired: number;
  slowMoCueActive: boolean;
  highlightKeys: TutorialHighlightKey[];
  feedbackText: string | null;
  completedAll: boolean;
  rewardClaimedThisRun?: boolean;
}

export type CourtPaLanguage = 'en' | 'ja';

export interface GameSettings {
  muted: boolean;
  volume: number; // Master 0..1
  sfxVolume?: number; // Match & Skill SFX 0..1
  uiVolume?: number; // Dedicated UI bus volume 0..1
  voiceVolume?: number; // Character Kiai Voice 0..1
  bgmVolume?: number; // Music & Gym Ambience 0..1
  stereoPanEnabled?: boolean;
  /** Stadium PA / NPC court voice language ('en' = English Sports PA, 'ja' = Japanese Anime Volleyball) */
  courtPaLanguage?: CourtPaLanguage;
  defaultDifficulty: Difficulty;
  showAiDebug: boolean;
  showTouchDebug?: boolean;
  approachMode?: boolean;
  /** Beginner Mode (Auto approach assist + softer aerial contact). null/undefined = ON on Mobile/touch, OFF (Pro) on PC. */
  beginnerMode?: boolean | null;
  /** Default OFF: Full-Body Turn on Run & Slide (The Spike style). ON: enables run_back_turn torsoYaw retreat. */
  backTurnOnRetreat?: boolean;
  separateJumpButton?: boolean;
  pcControlPreset?: PcControlPresetId;
  touchControlsMode: 'auto' | 'on' | 'off';
  mobileControls: MobileControlSettings;
}

export interface SpecialCalloutHud {
  characterId: string;
  playerName: string;
  role: PlayerRole;
  team: TeamSide;
  moveLabel: string;
  accentColor: string;
}

export interface HudSnapshot {
  screen: GameScreenState;
  mode: GameMode;
  difficulty: Difficulty;
  pcControlPreset?: PcControlPresetId;
  separateJumpButton?: boolean;
  selectedCharacterId: string;
  leftTeamName: string;
  rightTeamName: string;
  leftTeamShortName?: string;
  rightTeamShortName?: string;
  humanName: string;
  humanRole: PlayerRole;
  humanStamina: number;
  humanMaxStamina: number;
  humanSkillName: string;
  humanSkillReady: boolean;
  humanSkillActive: boolean;
  humanSkillCooldownRatio: number;
  humanSkillCooldownSec: number;
  humanSkillColor: string;
  humanSkillIsPassive?: boolean;
  humanHasActiveSkill?: boolean;
  humanSkillMode?: 'stance' | 'rally' | 'passive';
  humanSpikeStyle?: 'energize';
  humanEnergizeCharging?: boolean;
  humanEnergizeGauge?: number;
  humanJumpCharging?: boolean;
  humanJumpChargeRatio?: number;
  humanJumpBoomZone?: boolean;
  humanReceiveStance?: boolean;
  beginnerModeActive?: boolean;
  backTurnOnRetreat?: boolean;
  canSwitchCharacter?: boolean;
  switchCooldownActive?: boolean;
  teamLineupRoles?: Array<{ id: string; name: string; role: PlayerRole; active: boolean }>;
  humanGaugeColor?: string;
  humanGaugeLabel?: string;
  humanActiveStance?: string | null;
  humanActiveStacks?: Array<{ label: string; count: number }>;
  humanCondition?: PlayerConditionKind;
  humanConditionLabel?: string | null;
  humanGrounded?: boolean;
  humanNearNet?: boolean;
  opponentAttacking?: boolean;
  ballHighNearHead?: boolean;
  ballInSpikeZone?: boolean;
  recommendedMobileAction?: ContextualAction;
  leftScore: number;
  rightScore: number;
  targetScore: number;
  isMatchPoint: boolean;
  matchPointTeam: TeamSide | 'both' | null;
  servingTeam: TeamSide;
  touchTeam: TeamSide | null;
  touchCount: number;
  rallyPhase: RallyPhase;
  serveState?: ServeState;
  serveStyle?: ServeType;
  serveSkillEnhanced?: boolean;
  bannerText: string | null;
  bannerSubtext: string | null;
  contextualHint: string;
  isHumanServing: boolean;
  serveMeter: number | null;
  serveChargeMeter?: number | null;
  serveChargeType?: 'standing' | 'jump' | 'power' | 'float' | null;
  approachJumpReady?: boolean;
  timingQuality: number | null; // 0..1 live airborne/serve timing needle when active
  lastTimingGrade: TimingGrade | null;
  lastTimingLabel: string | null;
  lastAttackLabel: string | null;
  lastBallSpeedKmh?: number | null;
  lastBallSpeedMps?: number | null;
  liveBallSpeedKmh?: number;
  isReplayActive: boolean;
  replayLabel: string | null;
  specialCallout: SpecialCalloutHud | null;
  winner: TeamSide | null;
  muted: boolean;
  debugEnabled: boolean;
  debugCollapsed?: boolean;
  aiDebugEnabled: boolean;
  hitboxScale?: number;
  hitLeniency?: number;
  lastDebugHit?: DebugHitEvent | null;
  previewSkillId?: SkillId | null;
  previewSkillCharId?: string | null;
  previewSkillLoop?: boolean;
  previewSpeedScale?: number;
  hitstopScale?: number;
  shakeScale?: number;
  vfxSettings?: VfxSettings;
  vfxTelemetry?: {
    activeParticles: number;
    poolCapacity: number;
    quality: VfxQualityPreset;
    activeSpeedLines: boolean;
    activeCallouts: number;
    activeEffects: number;
  };
  rightCaptainId?: string;
  courtTheme?: CourtThemeId;
  courtLayerVisibility?: {
    farSky: boolean;
    interior: boolean;
    beams: boolean;
  };
  activeSynergy?: {
    count: number;
    primaryName: string;
    comboName: string | null;
    accentColor: string;
  } | null;
  onlineMeta?: {
    roomCode: string;
    mode: '1v1' | '2v2' | '3v3';
    localTeam: TeamSide;
    isSpectator?: boolean;
    spectatorCount?: number;
    pingMs: number;
    quality: 'excellent' | 'good' | 'fair' | 'poor' | 'offline';
    connectionState: 'disconnected' | 'connecting' | 'connected' | 'reconnecting';
    humanCount: number;
    reconnectingCount: number;
  } | null;
  teamShield?: TeamShieldHudState;
  feverHud?: {
    left: number;
    right: number;
    leftActive: boolean;
    rightActive: boolean;
    leftRemainingSec: number;
    rightRemainingSec: number;
  };
  training: TrainingHudState | null;
  tutorialState?: TutorialHudState | null;
  stats: MatchStats;
}

export type GachaBannerId =
  | 'starlight_legends'
  | 'thunder_nishikawa'
  | 'midori_wind'
  | 'kurogane_rival'
  | 'club_scout'
  | 'multiverse_paradox';

export type GachaCurrencyType = 'gems' | 'coins';

export type FragmentTier = CharacterRarity;

export type TieredFragments = Record<CharacterRarity, number>;

export type BallSkinId = 'default' | 'hinata_sun' | 'kurogane_crimson' | 'hoshizora_star';

export type ShoeCosmeticId = 'default' | 'lightning_wing' | 'sakura_dash';

export type VfxPackId = 'additive_atlas' | 'classic_cel';
export type CharacterVisualStyleId = 'the_spike_puppet' | 'lineless_spike' | 'classic_anime';

export type ShopTabId = 'recruit' | 'fragments' | 'training' | 'cosmetics' | 'court_skins';

export interface ShopCountersState {
  dailyKey: string;
  weeklyKey: string;
  dailyCounts: Record<string, number>;
  weeklyCounts: Record<string, number>;
  weeklySFromShopAndExchange: number;
  weeklySPlusFromExchange: number;
}

export interface GachaWeeklyState {
  weeklyKey: string;
  nonHoshizoraTicketPulls: number;
  ticketMilestoneClaimed: boolean;
  bonusSFragmentsGained: number;
}

export interface CharacterTrainingProgress {
  level: number;
  exp: number;
}

export interface BannerPityProgress {
  pullsSinceAPlus: number;
  pullsSinceS: number;
  pullsSinceSPlus: number;
  pullsSinceSS?: number;
  totalPulls: number;
  selectedFeaturedId?: string;
  guaranteedFeatured?: boolean;
}

export interface GachaPullHistoryEntry {
  id: string;
  bannerId: GachaBannerId;
  characterId: string;
  characterName: string;
  rarity: CharacterRarity;
  isNew: boolean;
  fragmentsGained: number;
  bonusFragmentsGranted?: number;
  bonusFragmentTier?: CharacterRarity;
  timestampIso: string;
}

export interface GachaPityState {
  pullsSinceAPlus: number;
  pullsSinceS: number;
  pullsSinceSPlus: number;
  pullsSinceSS?: number;
  totalPulls: number;
  history: GachaPullHistoryEntry[];
  byBanner?: Partial<Record<GachaBannerId, BannerPityProgress>>;
}

export interface GachaPullResultItem {
  characterId: string;
  character: CharacterData;
  rarity: CharacterRarity;
  isNew: boolean;
  isDuplicate: boolean;
  fragmentsGained: number;
  isFeatured: boolean;
  triggeredPity: 'none' | 'a_plus_10' | 's_50' | 's_80' | 's_plus_160' | 'ss_200';
  bonusFragmentsGranted?: number;
  bonusFragmentTier?: CharacterRarity;
  bonusTargetName?: string;
}

export interface GachaPullBatchResult {
  ok: boolean;
  bannerId: GachaBannerId;
  count: 1 | 10;
  results: GachaPullResultItem[];
  highestRarity: CharacterRarity;
  ticketsSpent: number;
  specialTicketsSpent?: number;
  gemsSpent: number;
  coinsSpent: number;
  ticketMilestoneClaimed?: boolean;
  bonusFragmentsTotal?: number;
  bonusFragmentTier?: CharacterRarity;
  error?: string;
}

export interface LocalMailRewards {
  gems?: number;
  recruitTickets?: number;
  specialTickets?: number;
  coins?: number;
}

export interface LocalMailItem {
  id: string;
  title: string;
  body: string;
  sender?: string;
  createdAt: string;
  read: boolean;
  claimed: boolean;
  claimedAt?: string | null;
  rewards: LocalMailRewards;
}

export interface TeamPreset {
  id: string;
  name: string;
  lineupIds: [string, string, string];
  controlledCharacterId: string;
}

export interface RelationshipProgress {
  pairKey: string;
  exp: number;
  level: number; // 1..5
  matchesTogether: number;
}

export type SynergyCategory = 'duo' | 'school' | 'role_balance' | 'archetype';

export interface ActiveTeamSynergy {
  id: string;
  name: string;
  category: SynergyCategory;
  memberIds: string[];
  description: string;
  comboSkillName: string | null;
  statBonus: Partial<CharacterAttributes>;
  accentColor: string;
  relationshipLevel?: number;
}

export interface TeamSynergyEvaluation {
  synergies: ActiveTeamSynergy[];
  totalStatBonus: Partial<CharacterAttributes>;
  teamPower: number;
  hasFullRoleBalance: boolean;
  primaryCombo: ActiveTeamSynergy | null;
}


