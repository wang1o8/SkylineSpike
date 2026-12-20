import { CONFIG } from './config.ts';
import { getCharacterKitById, normalizeCharacterKitId } from './config/characters/registry.ts';
import type {
  CharacteristicSpec,
  ConditionProfile,
  ConditionSensitivityValue,
  ConditionStateId,
} from './config/characters/types.ts';
import { MATCH_CONDITION_LABELS } from './labels.en.ts';
import type { MatchEventBus, MatchEventMap, MatchEventName } from './matchEvents.ts';
import type {
  BallEntity,
  PlayerConditionKind,
  PlayerConditionMeters,
  PlayerConditionState,
  PlayerEntity,
  TeamSide,
} from './types.ts';

// Pure, deterministic psychological Condition System (Phase 3) — zero DOM/Canvas, zero Math.random().
// Shared between Offline VolleyballEngine and Online AuthoritativeVolleyballSim via MatchEventBus.

export const CONDITION_THRESHOLD = 100;

export interface ConditionMetadata {
  kind: PlayerConditionKind;
  label: string;
  shortLabel: string;
  color: string;
  bgColor: string;
  borderColor: string;
}

export const CONDITION_META: Record<PlayerConditionKind, ConditionMetadata> = {
  neutral: {
    kind: 'neutral',
    label: 'Normal',
    shortLabel: '',
    color: '#E2E8F0',
    bgColor: 'rgba(38, 51, 75, 0.85)',
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  engaged: {
    kind: 'engaged',
    label: 'Engaged',
    shortLabel: MATCH_CONDITION_LABELS.engaged,
    color: '#FFD400',
    bgColor: 'rgba(20, 16, 26, 0.9)',
    borderColor: '#FFD400',
  },
  worked_up: {
    kind: 'worked_up',
    label: 'Worked Up',
    shortLabel: MATCH_CONDITION_LABELS.worked_up,
    color: '#FB7185',
    bgColor: 'rgba(20, 16, 26, 0.9)',
    borderColor: '#FB7185',
  },
  careless: {
    kind: 'careless',
    label: 'Careless',
    shortLabel: MATCH_CONDITION_LABELS.careless,
    color: '#CBD5E1',
    bgColor: 'rgba(20, 16, 26, 0.9)',
    borderColor: '#94A3B8',
  },
  discouraged: {
    kind: 'discouraged',
    label: 'Discouraged',
    shortLabel: MATCH_CONDITION_LABELS.discouraged,
    color: '#22D3EE',
    bgColor: 'rgba(20, 16, 26, 0.9)',
    borderColor: '#22D3EE',
  },
};

export interface ConditionGameplayModifiers {
  attackMult: number;
  attackSpinBonus: number;
  jumpMult: number;
  speedMult: number;
  timingWindowMult: number;
  accuracyNoiseMult: number;
  defenseErrorMult: number;
  setPrecisionMult: number;
  serveSpeedMult: number;
  blockReboundMult: number;
  blockPerfectWindowMult: number;
  staminaDrainMult: number;
  staminaRegenMult: number;
  receiveShieldDamageMult: number;
  aiReactionDelayMult: number;
  aiPerfectChanceMult: number;
  aiMistakeRateAdd: number;
}

const SENSITIVITY_TIER_WEIGHT: Record<string, number> = {
  very_low: 0.45,
  low: 0.72,
  normal: 1.0,
  high: 1.3,
  very_high: 1.65,
};

const CONDITION_PRIORITY: Record<PlayerConditionKind, number> = {
  neutral: 0,
  careless: 1,
  engaged: 2,
  worked_up: 3,
  discouraged: 3,
};

export function resolveConditionSensitivity(val: ConditionSensitivityValue | undefined): number {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? Math.max(0.1, val) : 1.0;
  }
  if (typeof val === 'string' && val in SENSITIVITY_TIER_WEIGHT) {
    return SENSITIVITY_TIER_WEIGHT[val];
  }
  return 1.0;
}

export function toPlayerConditionKind(id: ConditionStateId | PlayerConditionKind | undefined): PlayerConditionKind {
  if (!id || id === 'normal' || id === 'neutral') return 'neutral';
  return id;
}

export function createNeutralMeters(): PlayerConditionMeters {
  return {
    engaged: 0,
    workedUp: 0,
    careless: 0,
    discouraged: 0,
  };
}

export function createInitialConditionState(
  characterId?: string,
  applyStartingState: boolean = true
): PlayerConditionState {
  const kit = characterId ? getCharacterKitById(characterId) : null;
  const starting = applyStartingState
    ? toPlayerConditionKind(kit?.conditionProfile.startingState)
    : 'neutral';
  const immune = starting !== 'neutral' && isPlayerImmuneToConditionId(characterId, starting);
  const kind = immune ? 'neutral' : starting;
  return {
    kind,
    remainingRallies: kind === 'neutral' ? 0 : 2,
    meters: createNeutralMeters(),
    idleTouchCount: 0,
    lastTransitionReason: kind === 'neutral' ? undefined : 'starting_state',
  };
}

export function ensureConditionState(player: PlayerEntity): PlayerConditionState {
  if (!player.condition) {
    player.condition = createInitialConditionState(player.data.id, false);
  }
  return player.condition;
}

export function getPlayerConditionProfile(characterId: string): ConditionProfile {
  const kit = getCharacterKitById(characterId);
  if (kit) return kit.conditionProfile;
  return {
    engagedSensitivity: 1.0,
    workedUpSensitivity: 1.0,
    carelessSensitivity: 1.0,
    discouragedSensitivity: 1.0,
    startingState: 'normal',
    momentumDecayPerRally: 0.1,
  };
}

export function isPlayerImmuneToConditionId(
  characterId: string | undefined,
  kind: PlayerConditionKind
): boolean {
  if (!characterId || kind === 'neutral') return false;
  const kit = getCharacterKitById(normalizeCharacterKitId(characterId));
  const immunities = kit?.conditionProfile.immunities;
  if (!immunities || immunities.length === 0) return false;
  return immunities.includes(kind);
}

export function isPlayerImmuneToCondition(
  player: PlayerEntity,
  kind: PlayerConditionKind
): boolean {
  return isPlayerImmuneToConditionId(player.data.id, kind);
}

export function getConditionLabel(kind: PlayerConditionKind | undefined): string | null {
  if (!kind || kind === 'neutral') return null;
  return CONDITION_META[kind].label;
}

export function getConditionGameplayModifiers(
  kind: PlayerConditionKind | undefined
): ConditionGameplayModifiers {
  switch (kind) {
    case 'engaged':
      return {
        attackMult: 1.07,
        attackSpinBonus: 2,
        jumpMult: 1.04,
        speedMult: 1.05,
        timingWindowMult: 1.12,
        accuracyNoiseMult: 0.85,
        defenseErrorMult: 0.88,
        setPrecisionMult: 1.08,
        serveSpeedMult: 1.05,
        blockReboundMult: 1.06,
        blockPerfectWindowMult: 1.1,
        staminaDrainMult: 0.92,
        staminaRegenMult: 1.08,
        receiveShieldDamageMult: 1.0,
        aiReactionDelayMult: 0.9,
        aiPerfectChanceMult: 1.12,
        aiMistakeRateAdd: -0.02,
      };
    case 'worked_up':
      return {
        attackMult: 1.14,
        attackSpinBonus: 6,
        jumpMult: 0.97,
        speedMult: 1.08,
        timingWindowMult: 0.92,
        accuracyNoiseMult: 1.16,
        defenseErrorMult: 1.15,
        setPrecisionMult: 0.94,
        serveSpeedMult: 1.09,
        blockReboundMult: 1.08,
        blockPerfectWindowMult: 0.95,
        staminaDrainMult: 1.18,
        staminaRegenMult: 0.92,
        receiveShieldDamageMult: 1.0,
        aiReactionDelayMult: 0.92,
        aiPerfectChanceMult: 0.92,
        aiMistakeRateAdd: 0.03,
      };
    case 'careless':
      return {
        attackMult: 0.95,
        attackSpinBonus: -2,
        jumpMult: 0.96,
        speedMult: 0.93,
        timingWindowMult: 0.84,
        accuracyNoiseMult: 1.24,
        defenseErrorMult: 1.25,
        setPrecisionMult: 0.88,
        serveSpeedMult: 0.95,
        blockReboundMult: 0.95,
        blockPerfectWindowMult: 0.85,
        staminaDrainMult: 1.0,
        staminaRegenMult: 0.95,
        receiveShieldDamageMult: 1.0,
        aiReactionDelayMult: 1.45,
        aiPerfectChanceMult: 0.65,
        aiMistakeRateAdd: 0.08,
      };
    case 'discouraged':
      return {
        attackMult: 0.9,
        attackSpinBonus: -4,
        jumpMult: 0.94,
        speedMult: 0.92,
        timingWindowMult: 0.88,
        accuracyNoiseMult: 1.2,
        defenseErrorMult: 1.22,
        setPrecisionMult: 0.9,
        serveSpeedMult: 0.93,
        blockReboundMult: 0.9,
        blockPerfectWindowMult: 0.88,
        staminaDrainMult: 1.14,
        staminaRegenMult: 0.86,
        receiveShieldDamageMult: 1.15,
        aiReactionDelayMult: 1.22,
        aiPerfectChanceMult: 0.82,
        aiMistakeRateAdd: 0.05,
      };
    default:
      return {
        attackMult: 1.0,
        attackSpinBonus: 0,
        jumpMult: 1.0,
        speedMult: 1.0,
        timingWindowMult: 1.0,
        accuracyNoiseMult: 1.0,
        defenseErrorMult: 1.0,
        setPrecisionMult: 1.0,
        serveSpeedMult: 1.0,
        blockReboundMult: 1.0,
        blockPerfectWindowMult: 1.0,
        staminaDrainMult: 1.0,
        staminaRegenMult: 1.0,
        receiveShieldDamageMult: 1.0,
        aiReactionDelayMult: 1.0,
        aiPerfectChanceMult: 1.0,
        aiMistakeRateAdd: 0,
      };
  }
}

function getCharacterSpecParam(
  player: PlayerEntity,
  paramKey: string
): number | boolean | undefined {
  const kit = getCharacterKitById(normalizeCharacterKitId(player.data.id));
  if (!kit) return undefined;
  const bt = player.charState?.breakthroughLevel ?? 0;
  for (let i = 0; i < kit.characteristics.length; i++) {
    const spec: CharacteristicSpec = kit.characteristics[i];
    if (spec.minBreakthroughLevel && bt < spec.minBreakthroughLevel) continue;
    if (spec.params && paramKey in spec.params) {
      const val = spec.params[paramKey];
      if (typeof val === 'number' || typeof val === 'boolean') {
        return val;
      }
    }
  }
  return undefined;
}

function getTeamCarelessMitigation(teamPlayers: readonly PlayerEntity[]): number {
  let mult = 1.0;
  for (let i = 0; i < teamPlayers.length; i++) {
    const v = getCharacterSpecParam(teamPlayers[i], 'teammateCarelessGainMult');
    if (typeof v === 'number' && v > 0 && v < mult) {
      mult = v;
    }
  }
  return mult;
}

function getTeamDiscouragedMitigation(teamPlayers: readonly PlayerEntity[]): number {
  let mult = 1.0;
  for (let i = 0; i < teamPlayers.length; i++) {
    const v = getCharacterSpecParam(teamPlayers[i], 'teamDiscouragedGainMult');
    if (typeof v === 'number' && v > 0 && v < mult) {
      mult = v;
    }
  }
  return mult;
}

function getPersonalDiscouragedDurationReduction(player: PlayerEntity): number {
  const v = getCharacterSpecParam(player, 'discouragedDurationReduction');
  return typeof v === 'number' && v > 0 ? Math.floor(v) : 0;
}

/**
 * Forces a player's psychological Condition immediately (used by Celeste Skyball, Yuki Chilling Gaze,
 * Hinata Sunshine!, and deterministic tests). Respects immunities and Shiori's duration reduction.
 */
export function applyForcedCondition(
  player: PlayerEntity,
  targetKind: Exclude<PlayerConditionKind, 'neutral'>,
  remainingRallies: number,
  reason: string
): boolean {
  let resolvedKind = targetKind;
  let resolvedReason = reason;
  const specMods = player.data.specModifiers;
  if (resolvedKind === 'discouraged' && specMods) {
    if (specMods.convertDiscouragedToWorkedUp) {
      resolvedKind = 'worked_up';
      resolvedReason = `${reason}_kaede_iron_convert`;
    } else if ((specMods.celestialConvertDiscouragedAtStacks ?? 0) > 0) {
      const stacks =
        player.charState?.stacks?.celestial ??
        player.charState?.stacks?.celestial_alignment ??
        0;
      if (stacks >= (specMods.celestialConvertDiscouragedAtStacks ?? 5)) {
        resolvedKind = 'engaged';
        resolvedReason = `${reason}_celeste_eclipse_convert`;
      }
    }
  }
  if (isPlayerImmuneToCondition(player, resolvedKind)) {
    return false;
  }
  const state = ensureConditionState(player);
  let effectiveDuration = remainingRallies;
  if (resolvedKind === 'discouraged' && effectiveDuration > 0) {
    const reduction = getPersonalDiscouragedDurationReduction(player);
    if (reduction > 0) {
      effectiveDuration = Math.max(1, effectiveDuration - reduction);
    }
  }
  state.kind = resolvedKind;
  state.remainingRallies = effectiveDuration;
  state.lastTransitionReason = resolvedReason;
  if (resolvedKind === 'engaged') state.meters.engaged = 0;
  if (resolvedKind === 'worked_up') state.meters.workedUp = 0;
  if (resolvedKind === 'careless') state.meters.careless = 0;
  if (resolvedKind === 'discouraged') state.meters.discouraged = 0;
  return true;
}

/**
 * Adds deterministic buildup toward a Condition meter scaled by character sensitivity
 * and team support mitigations (Mio Steady Rhythm, Nana Heart of Midori).
 */
export function accumulateConditionMeter(
  player: PlayerEntity,
  targetKind: Exclude<PlayerConditionKind, 'neutral'>,
  rawDelta: number,
  teamPlayers: readonly PlayerEntity[],
  reason: string
): boolean {
  if (rawDelta <= 0 || isPlayerImmuneToCondition(player, targetKind)) {
    return false;
  }

  const state = ensureConditionState(player);
  const profile = getPlayerPlayerProfile(player);
  const specMods = player.data.specModifiers;

  let sens = 1.0;
  let supportMult = 1.0;
  if (targetKind === 'engaged') {
    sens =
      resolveConditionSensitivity(profile.engagedSensitivity) *
      Math.max(0.25, 1 + (specMods?.conditionEngagedWeightDelta ?? 0));
  } else if (targetKind === 'worked_up') {
    sens =
      resolveConditionSensitivity(profile.workedUpSensitivity) *
      Math.max(0.25, 1 + (specMods?.conditionWorkedUpWeightDelta ?? 0));
  } else if (targetKind === 'careless') {
    sens = resolveConditionSensitivity(profile.carelessSensitivity);
    supportMult = getTeamCarelessMitigation(teamPlayers);
  } else if (targetKind === 'discouraged') {
    sens = resolveConditionSensitivity(profile.discouragedSensitivity);
    supportMult =
      getTeamDiscouragedMitigation(teamPlayers) *
      Math.max(0.25, 1 - (specMods?.conditionDiscouragedMitigation ?? 0));
  }

  const gain = rawDelta * sens * supportMult;
  if (gain <= 0) return false;

  const meterKey: keyof PlayerConditionMeters =
    targetKind === 'worked_up' ? 'workedUp' : targetKind;
  state.meters[meterKey] = Math.min(CONDITION_THRESHOLD * 1.5, state.meters[meterKey] + gain);

  if (state.meters[meterKey] < CONDITION_THRESHOLD) {
    return false;
  }

  // Enforce deterministic state override priority:
  // careless (1) cannot override engaged (2) or worked_up/discouraged (3)
  if (
    targetKind === 'careless' &&
    state.kind !== 'neutral' &&
    CONDITION_PRIORITY[state.kind] > CONDITION_PRIORITY.careless
  ) {
    return false;
  }
  // engaged (2) does not downgrade an already active worked_up (3) unless refreshing worked_up
  if (targetKind === 'engaged' && state.kind === 'worked_up') {
    state.remainingRallies = Math.max(state.remainingRallies, 2);
    state.meters.engaged = 0;
    return false;
  }

  const defaultDuration =
    targetKind === 'engaged'
      ? 2
      : targetKind === 'worked_up'
        ? 2
        : targetKind === 'careless'
          ? 2
          : 2;

  return applyForcedCondition(player, targetKind, defaultDuration, reason);
}

function getPlayerPlayerProfile(player: PlayerEntity): ConditionProfile {
  return getPlayerConditionProfile(player.data.id);
}

/**
 * Counts how many opponent players are currently near the net in a blocking posture
 * (airborne or blockingActiveTimer > 0 within 145px of netX).
 */
export function countActiveNetBlockers(
  players: readonly PlayerEntity[],
  defendingTeam: TeamSide
): number {
  let count = 0;
  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    if (p.data.team !== defendingTeam) continue;
    const nearNet = Math.abs(p.x - CONFIG.court.netX) <= 145;
    if (nearNet && (!p.grounded || p.blockingActiveTimer > 0)) {
      count += 1;
    }
  }
  return count;
}

const SUBSCRIBED_EVENTS: readonly MatchEventName[] = [
  'onServeToss',
  'onSpikeContact',
  'onBlockContact',
  'onReceiveContact',
  'onDiveSave',
  'onTouchRegistered',
  'onRallyStart',
  'onPointScored',
] as const;

/**
 * Pure deterministic MatchEventBus-driven Condition manager shared by Offline & Online simulations.
 */
export class ConditionSystem {
  private readonly unsubscribers: Array<() => void> = [];
  private touchedThisRally = new Set<string>();
  private sunshineUsedThisSetByTeam: Record<TeamSide, boolean> = {
    left: false,
    right: false,
  };
  private autoEngageUsedThisSet = new Set<string>();
  private lastSpikeAttackerId: string | null = null;
  private lastRallySetInfo: {
    setterId: string;
    team: TeamSide;
    blockerCountOnAttack: number;
    hadSpikeAfterSet: boolean;
  } | null = null;
  private rallyTeamScores = { left: 0, right: 0 };

  constructor(
    private readonly bus: MatchEventBus,
    private readonly getPlayers: () => readonly PlayerEntity[],
    private readonly getBall: () => BallEntity
  ) {
    for (let i = 0; i < SUBSCRIBED_EVENTS.length; i++) {
      const eventName = SUBSCRIBED_EVENTS[i];
      const unsub = this.bus.on(eventName, (payload) => {
        this.handleEvent(eventName, payload);
      });
      this.unsubscribers.push(unsub);
    }
  }

  public dispose(): void {
    for (let i = 0; i < this.unsubscribers.length; i++) {
      this.unsubscribers[i]();
    }
    this.unsubscribers.length = 0;
  }

  public resetForNewSet(): void {
    this.sunshineUsedThisSetByTeam.left = false;
    this.sunshineUsedThisSetByTeam.right = false;
    this.autoEngageUsedThisSet.clear();
    this.lastSpikeAttackerId = null;
    this.touchedThisRally.clear();
    this.lastRallySetInfo = null;
    const players = this.getPlayers();
    for (let i = 0; i < players.length; i++) {
      players[i].condition = createInitialConditionState(players[i].data.id, true);
    }
  }

  private getTeamPlayers(team: TeamSide): PlayerEntity[] {
    const all = this.getPlayers();
    return all.filter((p) => p.data.team === team);
  }

  private findPlayer(playerId: string): PlayerEntity | undefined {
    const all = this.getPlayers();
    for (let i = 0; i < all.length; i++) {
      if (all[i].data.id === playerId) return all[i];
    }
    return undefined;
  }

  private handleEvent<K extends MatchEventName>(
    eventName: K,
    payload: MatchEventMap[K]
  ): void {
    switch (eventName) {
      case 'onRallyStart':
        this.onRallyStart(payload as MatchEventMap['onRallyStart']);
        break;
      case 'onServeToss':
        this.onServeToss(payload as MatchEventMap['onServeToss']);
        break;
      case 'onTouchRegistered':
        this.onTouchRegistered(payload as MatchEventMap['onTouchRegistered']);
        break;
      case 'onReceiveContact':
        this.onReceiveContact(payload as MatchEventMap['onReceiveContact']);
        break;
      case 'onDiveSave':
        this.onDiveSave(payload as MatchEventMap['onDiveSave']);
        break;
      case 'onSpikeContact':
        this.onSpikeContact(payload as MatchEventMap['onSpikeContact']);
        break;
      case 'onBlockContact':
        this.onBlockContact(payload as MatchEventMap['onBlockContact']);
        break;
      case 'onPointScored':
        this.onPointScored(payload as MatchEventMap['onPointScored']);
        break;
    }
  }

  private onRallyStart(payload: MatchEventMap['onRallyStart']): void {
    this.touchedThisRally.clear();
    this.lastRallySetInfo = null;
    this.lastSpikeAttackerId = null;
    this.rallyTeamScores = { left: payload.leftScore, right: payload.rightScore };

    const players = this.getPlayers();
    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      ensureConditionState(p);
      // NC_Nhan Masked Composure: auto-enter Engaged once per set when trailing or on Match Point
      if (
        !this.autoEngageUsedThisSet.has(p.data.id) &&
        getCharacterSpecParam(p, 'autoEngageOnTrailingOrMatchPoint') === true
      ) {
        const myScore = p.data.team === 'left' ? payload.leftScore : payload.rightScore;
        const oppScore = p.data.team === 'left' ? payload.rightScore : payload.leftScore;
        const target = Math.max(CONFIG.rules.baseTargetScore, payload.leftScore, payload.rightScore);
        const isTrailing = oppScore > myScore;
        const isMatchPoint = oppScore >= target - 1 || myScore >= target - 1;
        if (isTrailing || isMatchPoint) {
          this.autoEngageUsedThisSet.add(p.data.id);
          applyForcedCondition(p, 'engaged', 2, 'nc_nhan_masked_composure');
        }
      }
    }

    // Hinata (Sunshine!): once per set when trailing by >= threshold (default 3), force whole team Engaged for 2 points
    for (const team of ['left', 'right'] as const) {
      if (this.sunshineUsedThisSetByTeam[team]) continue;
      const myScore = team === 'left' ? payload.leftScore : payload.rightScore;
      const oppScore = team === 'left' ? payload.rightScore : payload.leftScore;
      const deficit = oppScore - myScore;
      if (deficit <= 0) continue;

      const teamPlayers = this.getTeamPlayers(team);
      for (let i = 0; i < teamPlayers.length; i++) {
        const hinataCandidate = teamPlayers[i];
        const kit = getCharacterKitById(normalizeCharacterKitId(hinataCandidate.data.id));
        const sunshineSpec = kit?.characteristics.find(
          (c) => c.primitive === 'rally_buff' && c.params?.triggerMode === 'trailing_comeback'
        );
        if (!sunshineSpec) continue;
        const bt = hinataCandidate.charState?.breakthroughLevel ?? 0;
        const btOverride =
          bt > 0
            ? kit?.breakthroughs.find((b) => b.level === bt)?.paramOverrides?.trailingThreshold
            : undefined;
        const threshold =
          typeof btOverride === 'number'
            ? btOverride
            : typeof sunshineSpec.params?.trailingThreshold === 'number'
              ? sunshineSpec.params.trailingThreshold
              : 3;
        if (deficit >= threshold) {
          this.sunshineUsedThisSetByTeam[team] = true;
          for (let k = 0; k < teamPlayers.length; k++) {
            applyForcedCondition(teamPlayers[k], 'engaged', 2, 'hinata_sunshine');
          }
          break;
        }
      }
    }

    // Mild careless drift at start of rally when comfortably leading by >= 3 points
    for (const team of ['left', 'right'] as const) {
      const myScore = team === 'left' ? payload.leftScore : payload.rightScore;
      const oppScore = team === 'left' ? payload.rightScore : payload.leftScore;
      if (myScore - oppScore >= 3) {
        const mates = this.getTeamPlayers(team);
        for (let i = 0; i < mates.length; i++) {
          accumulateConditionMeter(mates[i], 'careless', 18, mates, 'comfortable_lead');
        }
      }
    }
  }

  private onServeToss(payload: MatchEventMap['onServeToss']): void {
    this.touchedThisRally.add(payload.playerId);
    const server = this.findPlayer(payload.playerId);
    if (!server) return;
    const c = ensureConditionState(server);
    c.idleTouchCount = 0;
  }

  private onTouchRegistered(payload: MatchEventMap['onTouchRegistered']): void {
    this.touchedThisRally.add(payload.playerId);
    const actor = this.findPlayer(payload.playerId);
    if (!actor) return;
    const state = ensureConditionState(actor);
    state.idleTouchCount = 0;

    // Celeste Unique Node (celeste_s_unique_celestial_eclipse):
    // When Celestial Alignment is at >= 5 stacks and Celeste is Discouraged, convert Discouraged -> Engaged
    const celestialThresh = actor.data.specModifiers?.celestialConvertDiscouragedAtStacks ?? 0;
    if (celestialThresh > 0 && state.kind === 'discouraged') {
      const stacks =
        actor.charState?.stacks?.celestial ??
        actor.charState?.stacks?.celestial_alignment ??
        0;
      if (stacks >= celestialThresh) {
        applyForcedCondition(actor, 'engaged', 2, 'celeste_celestial_eclipse');
      }
    }

    // Record Setter touch (touchCount === 2, non-block) for Yuki's Chilling Gaze tracking
    if (!payload.isBlock && payload.touchCount === 2) {
      const oppTeam: TeamSide = actor.data.team === 'left' ? 'right' : 'left';
      const blockersNow = countActiveNetBlockers(this.getPlayers(), oppTeam);
      const ball = this.getBall();
      ball.lastSetPlayerId = actor.data.id;
      ball.lastSetBlockerCount = blockersNow;
      this.lastRallySetInfo = {
        setterId: actor.data.id,
        team: actor.data.team,
        blockerCountOnAttack: blockersNow,
        hadSpikeAfterSet: false,
      };
    } else if (!payload.isBlock && actor.data.team !== this.lastRallySetInfo?.team) {
      // Opponent touched the ball cleanly, breaking direct set->spike kill attribution unless block-out
      if (payload.touchCount >= 2 && this.lastRallySetInfo) {
        this.lastRallySetInfo = null;
      }
    }
  }

  private onReceiveContact(payload: MatchEventMap['onReceiveContact']): void {
    const receiver = this.findPlayer(payload.playerId);
    if (!receiver) return;
    const teamPlayers = this.getTeamPlayers(receiver.data.team);
    const ball = this.getBall();

    // Celeste (Skyball Symphony): normal Bump (not Dive) on a Skyball Serve immediately inflicts Discouraged for this rally
    if (ball.isSkyballServe) {
      ball.isSkyballServe = false;
      applyForcedCondition(receiver, 'discouraged', -1, 'celeste_skyball_serve');
      return;
    }

    if (payload.shieldBroken) {
      const attacker = this.lastSpikeAttackerId ? this.findPlayer(this.lastSpikeAttackerId) : undefined;
      const silentReaperActive = Boolean(
        attacker &&
          attacker.data.specModifiers?.silentReaperDiscouragedOnShieldBreak &&
          attacker.charState?.rallyActive === true
      );
      const breakLevel = payload.shieldBreakLevel ?? 1;
      const tiers = CONFIG.teamShield.breakTiers;

      if (silentReaperActive) {
        applyForcedCondition(receiver, 'discouraged', 2, 'nc_nhan_silent_reaper');
      } else if (breakLevel >= 3) {
        accumulateConditionMeter(
          receiver,
          'discouraged',
          tiers.tier3.discouragedReceiver,
          teamPlayers,
          'guard_collapse'
        );
      } else if (breakLevel === 2) {
        accumulateConditionMeter(
          receiver,
          'discouraged',
          tiers.tier2.discouragedReceiver,
          teamPlayers,
          'shield_break_t2'
        );
      } else {
        accumulateConditionMeter(
          receiver,
          'discouraged',
          tiers.tier1.discouragedReceiver,
          teamPlayers,
          'shield_break_t1'
        );
      }

      const teammateDiscouraged =
        breakLevel >= 3
          ? tiers.tier3.discouragedTeam
          : breakLevel === 2
            ? tiers.tier2.discouragedTeam
            : tiers.tier1.discouragedTeam;
      if (teammateDiscouraged > 0) {
        const teammateReason = breakLevel >= 3 ? 'team_guard_collapse' : 'team_shield_break_t2';
        for (let i = 0; i < teamPlayers.length; i++) {
          if (teamPlayers[i].data.id !== receiver.data.id) {
            accumulateConditionMeter(
              teamPlayers[i],
              'discouraged',
              teammateDiscouraged,
              teamPlayers,
              teammateReason
            );
          }
        }
      }
      return;
    }

    if (payload.grade === 'PERFECT') {
      accumulateConditionMeter(
        receiver,
        'engaged',
        payload.isHeavyDig ? 62 : 48,
        teamPlayers,
        'perfect_receive'
      );
    } else if (payload.isHeavyDig || payload.isChanceBall) {
      accumulateConditionMeter(receiver, 'engaged', 36, teamPlayers, 'clutch_dig');
    } else if (payload.grade === 'BAD') {
      accumulateConditionMeter(receiver, 'discouraged', 32, teamPlayers, 'bad_receive');
    }
  }

  private onDiveSave(payload: MatchEventMap['onDiveSave']): void {
    const diver = this.findPlayer(payload.playerId);
    if (!diver) return;
    const teamPlayers = this.getTeamPlayers(diver.data.team);
    const ball = this.getBall();
    // Dive saves DO NOT trigger Skyball Serve discouraged penalty (only normal Bump does)
    if (ball.isSkyballServe) {
      ball.isSkyballServe = false;
    }

    if (payload.grade === 'PERFECT') {
      accumulateConditionMeter(diver, 'engaged', 54, teamPlayers, 'perfect_dive');
    } else if (payload.grade === 'GOOD') {
      accumulateConditionMeter(diver, 'engaged', 36, teamPlayers, 'good_dive');
    }
  }

  private onSpikeContact(payload: MatchEventMap['onSpikeContact']): void {
    this.lastSpikeAttackerId = payload.playerId;
    const spiker = this.findPlayer(payload.playerId);
    if (!spiker) return;
    const teamPlayers = this.getTeamPlayers(spiker.data.team);
    const oppTeam: TeamSide = spiker.data.team === 'left' ? 'right' : 'left';
    const currentState = ensureConditionState(spiker);

    // Update Chilling Gaze blocker snapshot right at the moment the spiker attacks after a set
    if (this.lastRallySetInfo && this.lastRallySetInfo.team === spiker.data.team) {
      const blockersAtAttack = countActiveNetBlockers(this.getPlayers(), oppTeam);
      this.lastRallySetInfo.blockerCountOnAttack = blockersAtAttack;
      this.lastRallySetInfo.hadSpikeAfterSet = true;
      const ball = this.getBall();
      ball.lastSetBlockerCount = blockersAtAttack;
    }

    if (payload.grade === 'PERFECT') {
      if (currentState.kind === 'engaged' || payload.isThunderSpike) {
        accumulateConditionMeter(spiker, 'worked_up', 56, teamPlayers, 'fired_up_spike');
      } else {
        accumulateConditionMeter(spiker, 'engaged', 55, teamPlayers, 'perfect_spike');
      }
      if (payload.isChanceBallCounter) {
        accumulateConditionMeter(spiker, 'worked_up', 32, teamPlayers, 'counter_spike');
      }
    } else if (payload.grade === 'GOOD') {
      accumulateConditionMeter(spiker, 'engaged', 32, teamPlayers, 'good_spike');
    } else if (payload.grade === 'BAD') {
      const myScore = spiker.data.team === 'left' ? this.rallyTeamScores.left : this.rallyTeamScores.right;
      const oppScore = spiker.data.team === 'left' ? this.rallyTeamScores.right : this.rallyTeamScores.left;
      if (myScore > oppScore + 1) {
        accumulateConditionMeter(spiker, 'careless', 36, teamPlayers, 'sloppy_lead_spike');
      } else {
        accumulateConditionMeter(spiker, 'discouraged', 34, teamPlayers, 'bad_spike');
      }
    }
  }

  private onBlockContact(payload: MatchEventMap['onBlockContact']): void {
    const blocker = this.findPlayer(payload.playerId);
    if (!blocker) return;
    const teamPlayers = this.getTeamPlayers(blocker.data.team);

    if (payload.isBlockBreak) {
      accumulateConditionMeter(blocker, 'discouraged', 58, teamPlayers, 'block_broken');
      accumulateConditionMeter(blocker, 'worked_up', 26, teamPlayers, 'block_break_frustration');
      for (let i = 0; i < teamPlayers.length; i++) {
        if (teamPlayers[i].data.id !== blocker.data.id) {
          accumulateConditionMeter(teamPlayers[i], 'discouraged', 28, teamPlayers, 'team_block_broken');
        }
      }
      return;
    }

    if (payload.outcome === 'kill_block') {
      accumulateConditionMeter(blocker, 'engaged', 64, teamPlayers, 'kill_block');
      accumulateConditionMeter(blocker, 'worked_up', 38, teamPlayers, 'kill_block_hype');

      // Valkyrie Unique Node (valkyrie_mb_unique_aegis_rebound):
      // Stuff Block (kill_block) drains 30% of opponent spikers' charge gauge
      const rawDrainRatio = blocker.data.specModifiers?.stuffBlockDrainOpponentGaugeRatio;
      const drainRatio = typeof rawDrainRatio === 'number' ? rawDrainRatio : 0;
      if (drainRatio > 0) {
        const oppTeam: TeamSide = blocker.data.team === 'left' ? 'right' : 'left';
        const opponents = this.getTeamPlayers(oppTeam);
        for (let i = 0; i < opponents.length; i++) {
          const opp = opponents[i];
          if (opp.charState) {
            const maxG = Math.max(0.01, opp.charState.maxGauge);
            opp.charState.gauge = Math.max(0, opp.charState.gauge - maxG * drainRatio);
            opp.charState.midairChargeRatio = Math.max(
              0,
              opp.charState.midairChargeRatio - drainRatio
            );
          }
        }
      }
    } else if (payload.outcome === 'soft_block' || payload.outcome === 'deflect_over') {
      accumulateConditionMeter(blocker, 'engaged', 38, teamPlayers, 'soft_block');
    } else if (payload.outcome === 'block_recoil') {
      accumulateConditionMeter(blocker, 'worked_up', 34, teamPlayers, 'block_recoil');
    }
  }

  private onPointScored(payload: MatchEventMap['onPointScored']): void {
    const allPlayers = this.getPlayers();
    const ball = this.getBall();
    ball.isSkyballServe = false;

    // 1. First expire/decrement previously active Conditions so new end-of-point triggers (like Yuki Chilling Gaze) persist into next rally!
    for (let i = 0; i < allPlayers.length; i++) {
      const p = allPlayers[i];
      const state = ensureConditionState(p);
      if (state.kind !== 'neutral') {
        if (state.remainingRallies === -1) {
          state.kind = 'neutral';
          state.remainingRallies = 0;
          state.lastTransitionReason = 'rally_expired';
        } else if (state.remainingRallies > 0) {
          state.remainingRallies -= 1;
          if (state.remainingRallies <= 0) {
            state.kind = 'neutral';
            state.remainingRallies = 0;
            state.lastTransitionReason = 'duration_expired';
          }
        }
      }

      // Apply momentumDecayPerRally to meters
      const decay = Math.max(0, Math.min(0.6, getPlayerPlayerProfile(p).momentumDecayPerRally));
      const keep = 1 - decay;
      state.meters.engaged *= keep;
      state.meters.workedUp *= keep;
      state.meters.careless *= keep;
      state.meters.discouraged *= keep;
    }

    // 2. Apply point-scored psychological reactions & idle-touch careless checks
    const winners = this.getTeamPlayers(payload.pointWinner);
    const losingTeam: TeamSide = payload.pointWinner === 'left' ? 'right' : 'left';
    const losers = this.getTeamPlayers(losingTeam);

    const winScore = payload.pointWinner === 'left' ? payload.leftScore : payload.rightScore;
    const loseScore = payload.pointWinner === 'left' ? payload.rightScore : payload.leftScore;
    const closePoint = Math.abs(winScore - loseScore) <= 2;

    for (let i = 0; i < winners.length; i++) {
      const p = winners[i];
      const state = ensureConditionState(p);
      if (!this.touchedThisRally.has(p.data.id)) {
        state.idleTouchCount += 1;
      } else {
        state.idleTouchCount = 0;
      }

      if (payload.isAce && ball.lastTouchPlayerId === p.data.id) {
        accumulateConditionMeter(p, 'engaged', 55, winners, 'serve_ace');
        accumulateConditionMeter(p, 'worked_up', 42, winners, 'serve_ace_hype');
      } else if (closePoint) {
        accumulateConditionMeter(p, 'engaged', 36, winners, 'clutch_point_won');
        accumulateConditionMeter(p, 'worked_up', 28, winners, 'clutch_hype');
      } else {
        accumulateConditionMeter(p, 'engaged', 24, winners, 'point_won');
      }

      if (winScore - loseScore >= 3) {
        accumulateConditionMeter(p, 'careless', 26, winners, 'lead_complacency');
      }
      if (state.idleTouchCount >= 2) {
        accumulateConditionMeter(
          p,
          'careless',
          34 * Math.min(3, state.idleTouchCount),
          winners,
          'idle_without_touch'
        );
      }
    }

    for (let i = 0; i < losers.length; i++) {
      const p = losers[i];
      const state = ensureConditionState(p);
      if (!this.touchedThisRally.has(p.data.id)) {
        state.idleTouchCount += 1;
      } else {
        state.idleTouchCount = 0;
      }

      const deficit = winScore - loseScore;
      if (payload.isAce) {
        accumulateConditionMeter(
          p,
          'discouraged',
          deficit >= 2 ? 64 : 46,
          losers,
          'suffered_ace'
        );
      } else if (deficit >= 2) {
        accumulateConditionMeter(p, 'discouraged', 32, losers, 'trailing_point_lost');
      } else if (closePoint) {
        accumulateConditionMeter(p, 'worked_up', 26, losers, 'tight_point_frustration');
      }
    }

    // 3. Yuki (Chilling Gaze): When a setter with chillingGazeDiscouraged sets an attack that scores
    //    against <= 1 opponent blocker, the deceived opponent MB becomes Discouraged on the next rally.
    if (
      this.lastRallySetInfo &&
      this.lastRallySetInfo.team === payload.pointWinner &&
      this.lastRallySetInfo.hadSpikeAfterSet
    ) {
      const setter = this.findPlayer(this.lastRallySetInfo.setterId);
      if (setter) {
        const hasChillingGaze = getCharacterSpecParam(setter, 'chillingGazeDiscouraged') === true;
        const maxBlockersRaw = getCharacterSpecParam(setter, 'chillingGazeMaxBlockers');
        const maxBlockers = typeof maxBlockersRaw === 'number' ? maxBlockersRaw : 1;
        const ralliesRaw = getCharacterSpecParam(setter, 'chillingGazeRallies');
        const duration = typeof ralliesRaw === 'number' ? ralliesRaw : 1;
        if (hasChillingGaze && this.lastRallySetInfo.blockerCountOnAttack <= maxBlockers) {
          const oppMb = losers.find((p) => p.data.role === 'MB') ?? losers[0];
          if (oppMb) {
            applyForcedCondition(oppMb, 'discouraged', duration, 'yuki_chilling_gaze');
          }
        }
      }
    }

    this.lastRallySetInfo = null;
    this.touchedThisRally.clear();
  }
}
