import { CONFIG } from '../config.ts';
import { getCharacterKitById } from '../config/characters/registry.ts';
import type {
  CharacterKitConfig,
  CharacteristicPrimitiveId,
  CharacteristicSpec,
  InputGaugePrimitiveId,
  TriggerPassivePrimitiveId,
} from '../config/characters/types.ts';
import type { MatchEventMap, MatchEventName } from '../matchEvents.ts';
import { adjustTeamMaxShield, healTeamShield } from '../teamShield.ts';
import type {
  AttackType,
  BallEntity,
  BallPrediction,
  CharacterRuntimeState,
  InputSnapshot,
  MatchRulesState,
  PlayerEntity,
  SpikeVariant,
  TeamShieldState,
} from '../types.ts';

// Pure, zero-DOM reusable Characteristic Primitive Library (Phase 2A + Phase 2B ready).
// Contains ALL 36 deterministic primitives (10 Input/Gauge + 26 Trigger/Passive/Stance).
// Acyclic dependency: never imports characterSystem, mechanics, jumpController, or engine.

export const INPUT_GAUGE_PRIMITIVES: readonly InputGaugePrimitiveId[] = [
  'energize_approach',
  'gust_approach',
  'midair_hold_charge',
  'ground_passive_gauge',
  'serve_hold_charge',
  'block_hold_charge',
  'approach_dash_boost',
  'double_swing',
  'hybrid_floater_serve',
  'directional_cut_spike',
  'full_body_spike',
] as const;

export const TRIGGER_PASSIVE_PRIMITIVES: readonly TriggerPassivePrimitiveId[] = [
  'height_threshold_spike',
  'jump_pressure_slow',
  'low_contact_bonus',
  'quick_set_bonus',
  'topspin_feint',
  'deep_feint',
  'high_3rd_ball',
  'tool_the_block',
  'block_heal_shield',
  'one_touch_soft_lift',
  'one_touch_counter_buff',
  'slow_block_descent',
  'ace_blocker_stack',
  'rally_buff',
  'stance_switch',
  'sweet_spot_set',
  'target_float_serve',
  'skyball_serve',
  'setter_dump_gap',
  'far_stable_toss',
  'soft_second_toss',
  'read_block',
  'solid_blocking',
  'block_evasion',
  'wide_wingspan',
  'perfect_defense',
  'trail_vfx_override',
] as const;

export const ALL_CHARACTERISTIC_PRIMITIVES: readonly CharacteristicPrimitiveId[] = [
  ...INPUT_GAUGE_PRIMITIVES,
  ...TRIGGER_PASSIVE_PRIMITIVES,
] as const;

export interface CharacteristicQueryContext {
  ballY?: number;
  floorY?: number;
  attackType?: AttackType | null;
  spikeVariant?: SpikeVariant | null;
  isTipOrFeint?: boolean;
  isThirdTouch?: boolean;
  isQuickSet?: boolean;
  isBlocking?: boolean;
  isServing?: boolean;
  moveDirX?: number;
}

export interface CharacteristicModifierAccumulator {
  attackMult: number;
  jumpMult: number;
  speedMult: number;
  spinBonus: number;
  spinMult: number;
  feintSpinOverride: number | null;
  feintDepthBonusPx: number;
  slidingPiercePower: number;
  blockBreakBonus: number;
  unbreakableBlock: boolean;
  shieldDamageMult: number;
  timingWindowMult: number;
  blockHeightMult: number;
  blockWidthMult: number;
  blockReboundMult: number;
  serveSpeedMult: number;
  serveFloatMult: number;
  defenseErrorMult: number;
  airGravityScale: number;
  auraIntensityFloor: number;
  staminaCostMult: number;
  teammateSpikeStaminaMult: number;
  quickAngleSteepenDeg: number;
  teamTempoOnSet: boolean;
  teamTempoBuffDurationSec: number;
  enableSweetSpot: boolean;
  aimTargetX: number | null;
  skyballServeActive: boolean;
  isThunderSpike: boolean;
  isDoubleSpikeLow: boolean;
  isTopspinFeint: boolean;
  isCutSpike: boolean;
  isFullBodySpike: boolean;
  isToolBlockShot: boolean;
  trailVfxId: string | null;
  activeCallouts: string[];
}

export interface CharacteristicInputOutcome {
  consumedJump?: boolean;
  requestJump?: boolean;
  toggledStance?: string | null;
  activatedRallyBuff?: boolean;
  releasedMidairChargeRatio?: number;
  releasedMidairFeint?: boolean;
  releasedBlockJumpMult?: number;
  startedApproachCharge?: boolean;
}

export interface PrimitiveEventContext {
  player: PlayerEntity;
  state: CharacterRuntimeState;
  spec: CharacteristicSpec;
  ball: BallEntity;
  players: readonly PlayerEntity[];
  teamShield?: TeamShieldState | null;
  eventName: MatchEventName;
  payload: MatchEventMap[MatchEventName];
}

export interface PrimitiveHandler {
  id: CharacteristicPrimitiveId;
  onTick?: (
    player: PlayerEntity,
    state: CharacterRuntimeState,
    spec: CharacteristicSpec,
    dt: number,
    isRallyActive: boolean
  ) => void;
  onInput?: (
    player: PlayerEntity,
    state: CharacterRuntimeState,
    spec: CharacteristicSpec,
    input: InputSnapshot,
    dt: number,
    outcome: CharacteristicInputOutcome
  ) => void;
  onEvent?: (ctx: PrimitiveEventContext) => void;
  onLanding?: (
    player: PlayerEntity,
    state: CharacterRuntimeState,
    spec: CharacteristicSpec
  ) => void;
  onRallyReset?: (
    player: PlayerEntity,
    state: CharacterRuntimeState,
    spec: CharacteristicSpec
  ) => void;
  computeModifiers?: (
    player: PlayerEntity,
    state: CharacterRuntimeState,
    spec: CharacteristicSpec,
    ctx: CharacteristicQueryContext,
    acc: CharacteristicModifierAccumulator
  ) => void;
}

export function createInitialCharacterRuntimeState(
  breakthroughLevel: number = 0
): CharacterRuntimeState {
  return {
    gauge: 0,
    maxGauge: 1,
    chargeRate: 1,
    charging: false,
    fullHoldTimer: 0,
    jumpHeightMult: 1,
    stance: null,
    rallyActive: false,
    stacks: {},
    flags: {},
    airSwingCount: 0,
    airSwingCooldown: 0,
    isSecondAirSwing: false,
    midairChargeRatio: 0,
    aimTargetX: null,
    breakthroughLevel,
  };
}

export function ensureCharState(player: PlayerEntity): CharacterRuntimeState {
  if (!player.charState) {
    player.charState = createInitialCharacterRuntimeState(0);
  }
  return player.charState;
}

export function getPlayerKit(player: PlayerEntity): CharacterKitConfig | null {
  return getCharacterKitById(player.data.id);
}

/**
 * Returns all currently unlocked characteristics on the player's kit
 * (gating by `minBreakthroughLevel` against `player.charState.breakthroughLevel`).
 */
export function getActiveCharacteristics(player: PlayerEntity): CharacteristicSpec[] {
  const kit = getPlayerKit(player);
  if (!kit) return [];
  const btLevel = Math.max(
    player.charState?.breakthroughLevel ?? 0,
    player.data.breakthroughLevel ?? 0
  );
  return kit.characteristics.filter(
    (spec) => (spec.minBreakthroughLevel ?? 0) <= btLevel
  );
}

export function findCharacteristic(
  player: PlayerEntity,
  primitive: CharacteristicPrimitiveId
): CharacteristicSpec | null {
  const active = getActiveCharacteristics(player);
  for (let i = 0; i < active.length; i++) {
    if (active[i].primitive === primitive) return active[i];
  }
  return null;
}

export function hasCharacteristic(
  player: PlayerEntity,
  primitive: CharacteristicPrimitiveId
): boolean {
  return findCharacteristic(player, primitive) !== null;
}

export function getSpecNum(
  player: PlayerEntity,
  spec: CharacteristicSpec,
  key: string,
  fallback: number,
  overrideKey?: string
): number {
  const kit = getPlayerKit(player);
  const btLevel = Math.max(
    player.charState?.breakthroughLevel ?? 0,
    player.data.breakthroughLevel ?? 0
  );
  const lookupKey = overrideKey ?? key;
  let value = typeof spec.params?.[key] === 'number' ? (spec.params[key] as number) : fallback;
  if (kit && btLevel > 0) {
    for (let i = 0; i < kit.breakthroughs.length; i++) {
      const step = kit.breakthroughs[i];
      if (step.level <= btLevel && step.paramOverrides) {
        if (typeof step.paramOverrides[lookupKey] === 'number') {
          value = step.paramOverrides[lookupKey];
        } else if (typeof step.paramOverrides[key] === 'number') {
          value = step.paramOverrides[key];
        }
      }
    }
  }
  const resolvedOverrides = player.data.resolvedParamOverrides;
  if (resolvedOverrides) {
    if (typeof resolvedOverrides[lookupKey] === 'number') {
      value = resolvedOverrides[lookupKey];
    } else if (typeof resolvedOverrides[key] === 'number') {
      value = resolvedOverrides[key];
    }
  }
  const specMods = player.data.specModifiers;
  if (specMods) {
    let explicitlyOverridden = false;
    if (typeof specMods.paramOverrides?.[lookupKey] === 'number') {
      value = specMods.paramOverrides[lookupKey];
      explicitlyOverridden = true;
    } else if (typeof specMods.paramOverrides?.[key] === 'number') {
      value = specMods.paramOverrides[key];
      explicitlyOverridden = true;
    }
    if (!explicitlyOverridden && specMods.paramDeltas) {
      const delta =
        typeof specMods.paramDeltas[lookupKey] === 'number'
          ? specMods.paramDeltas[lookupKey]
          : typeof specMods.paramDeltas[key] === 'number'
            ? specMods.paramDeltas[key]
            : 0;
      value += delta;
    }
  }
  return value;
}

export function getSpecBool(
  spec: CharacteristicSpec,
  key: string,
  fallback: boolean
): boolean {
  const v = spec.params?.[key];
  return typeof v === 'boolean' ? v : fallback;
}

export function getSpecStr(
  spec: CharacteristicSpec,
  key: string,
  fallback: string
): string {
  const v = spec.params?.[key];
  return typeof v === 'string' ? v : fallback;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function contactHeightMetersFromY(ballY: number, floorY: number = CONFIG.court.floorY): number {
  return Math.max(0, (floorY - ballY) / CONFIG.units.pxPerVerticalMeter);
}

// ============================================================================
// 36 REUSABLE CHARACTERISTIC PRIMITIVE HANDLERS
// ============================================================================

export const PRIMITIVE_HANDLERS: Record<CharacteristicPrimitiveId, PrimitiveHandler> = {
  // --------------------------------------------------------------------------
  // A. INPUT / GAUGE PRIMITIVES (10)
  // --------------------------------------------------------------------------

  energize_approach: {
    id: 'energize_approach',
    onTick(player, state, spec, dt) {
      const chargeDuration = Math.max(0.1, getSpecNum(player, spec, 'chargeDurationSec', 1.2));
      const maxHoldAtFull = getSpecNum(player, spec, 'maxHoldAtFullSec', 0.9);
      const speedBonus = Math.max(0, player.data.specModifiers?.gaugeChargeSpeedBonus ?? 0);
      state.chargeRate = (1 + speedBonus) / chargeDuration;

      if (!player.grounded) {
        if (state.charging) {
          state.charging = false;
          state.fullHoldTimer = 0;
        }
        return;
      }

      if (state.charging) {
        state.gauge = clamp(state.gauge + dt * state.chargeRate, 0, state.maxGauge);
        if (state.gauge >= state.maxGauge - 0.0001) {
          state.fullHoldTimer += dt;
          if (state.fullHoldTimer >= maxHoldAtFull) {
            state.charging = false;
            state.gauge = 0;
            state.fullHoldTimer = 0;
          }
        } else {
          state.fullHoldTimer = 0;
        }
      } else if (state.gauge > 0) {
        state.gauge = Math.max(0, state.gauge - dt * 2.5);
        state.fullHoldTimer = 0;
      }
    },
    onInput(player, state, _spec, input, _dt, outcome) {
      if (!player.grounded) return;
      const useSeparateJump = Boolean(input.separateJumpMode);
      const hasExplicitSpike = useSeparateJump
        ? true
        : input.spikeJustPressed !== undefined || input.spikeHeld !== undefined;
      const chargeHeld = useSeparateJump ? input.jumpHeld : (input.spikeHeld ?? input.actionHeld);
      const chargeJustPressed = useSeparateJump
        ? input.jumpJustPressed
        : (input.spikeJustPressed ?? input.actionJustPressed);
      const chargeJustReleased = useSeparateJump
        ? Boolean(input.jumpJustReleased)
        : (input.spikeJustReleased ?? input.actionJustReleased);

      if (hasExplicitSpike) {
        if (!state.charging && chargeJustPressed && !input.down) {
          state.charging = true;
          state.gauge = 0;
          state.fullHoldTimer = 0;
          outcome.startedApproachCharge = true;
        } else if (state.charging && chargeJustReleased) {
          // Hold + Release jump/spike launches takeoff with charged Energize gauge
          outcome.requestJump = true;
        } else if (
          !useSeparateJump &&
          state.charging &&
          (input.jumpJustPressed || (chargeHeld && state.gauge >= state.maxGauge))
        ) {
          if (input.jumpJustPressed) {
            outcome.requestJump = true;
          }
        }
        return;
      }

      if (state.charging && (input.actionJustPressed || input.jumpJustPressed)) {
        // Legacy 2nd press while approach charging: launch jump with charged gauge!
        outcome.requestJump = true;
      } else if (!state.charging && input.actionJustPressed && !input.down) {
        // Direct helper trigger (also invoked when starting approach directly in headless sims/tests)
        outcome.startedApproachCharge = true;
      }
    },
    onEvent(ctx) {
      if (ctx.eventName === 'onJumpTakeoff') {
        const minMult = getSpecNum(ctx.player, ctx.spec, 'minJumpHeightMult', 1.0);
        const maxMult = getSpecNum(ctx.player, ctx.spec, 'maxJumpHeightMult', 1.25);
        const ratio = clamp(ctx.state.gauge / Math.max(0.01, ctx.state.maxGauge), 0, 1);
        ctx.state.jumpHeightMult = minMult + ratio * (maxMult - minMult);
        ctx.state.charging = false;
        ctx.state.fullHoldTimer = 0;
      }
    },
    onLanding(_player, state) {
      state.charging = false;
      state.gauge = 0;
      state.fullHoldTimer = 0;
      state.jumpHeightMult = 1;
    },
    onRallyReset(_player, state) {
      state.charging = false;
      state.gauge = 0;
      state.fullHoldTimer = 0;
      state.jumpHeightMult = 1;
    },
    computeModifiers(player, state, spec, _ctx, acc) {
      const approachSpeedMult = getSpecNum(player, spec, 'approachSpeedMult', 1.06);
      const auraFloor = getSpecNum(player, spec, 'auraFloor', 0.45);
      const gauge = clamp(state.gauge / Math.max(0.01, state.maxGauge), 0, 1);
      if (player.grounded && state.charging) {
        acc.speedMult *= approachSpeedMult;
      }
      const chargeBoost = state.charging ? 0.2 : 0;
      acc.auraIntensityFloor = Math.max(
        acc.auraIntensityFloor,
        auraFloor,
        Math.min(1, auraFloor + gauge * (1 - auraFloor) + chargeBoost)
      );
    },
  },

  gust_approach: {
    id: 'gust_approach',
    onTick(player, state, spec, dt) {
      const chargeDuration = Math.max(0.1, getSpecNum(player, spec, 'chargeDurationSec', 0.72));
      const maxHoldAtFull = getSpecNum(player, spec, 'maxHoldAtFullSec', 0.95);
      const speedBonus = Math.max(0, player.data.specModifiers?.gaugeChargeSpeedBonus ?? 0);
      state.chargeRate = (1 + speedBonus) / chargeDuration;

      if (!player.grounded) {
        if (state.charging || state.flags.gustDashing === true) {
          state.charging = false;
          state.flags.gustDashing = false;
          state.fullHoldTimer = 0;
        }
        return;
      }

      if (state.charging || state.flags.gustDashing === true) {
        const absVx = Math.abs(player.vx);
        const speedFactor = clamp(Math.max(1.0, absVx / 210), 0.9, 1.55);
        state.gauge = clamp(state.gauge + dt * state.chargeRate * speedFactor, 0, state.maxGauge);
        state.flags.gustCapturedGauge = state.gauge;
        const prevPeakVx = typeof state.flags.gustPeakVx === 'number' ? state.flags.gustPeakVx : 0;
        state.flags.gustPeakVx = Math.max(prevPeakVx, absVx);
        if (state.gauge >= state.maxGauge - 0.0001) {
          state.fullHoldTimer += dt;
          if (state.fullHoldTimer >= maxHoldAtFull) {
            state.charging = false;
            state.flags.gustDashing = false;
            state.gauge = 0;
            state.fullHoldTimer = 0;
          }
        } else {
          state.fullHoldTimer = 0;
        }
      } else if (state.gauge > 0) {
        state.gauge = Math.max(0, state.gauge - dt * 2.5);
        state.fullHoldTimer = 0;
      }
    },
    onInput(player, state, _spec, input, _dt, outcome) {
      if (!player.grounded) return;
      const useSeparateJump = Boolean(input.separateJumpMode);
      const hasExplicitSpike = useSeparateJump
        ? true
        : input.spikeJustPressed !== undefined || input.spikeHeld !== undefined;
      const held = useSeparateJump ? input.jumpHeld : (input.spikeHeld ?? input.actionHeld);
      const justPressed = useSeparateJump
        ? input.jumpJustPressed
        : (input.spikeJustPressed ?? input.actionJustPressed);
      const justReleased = useSeparateJump
        ? Boolean(input.jumpJustReleased)
        : (input.spikeJustReleased ?? input.actionJustReleased);
      const holdDur = useSeparateJump
        ? (input.jumpHoldDuration ?? 0)
        : (input.spikeHoldDuration ?? input.actionHoldDuration);

      if ((held || holdDur > 0.025) && !justReleased) {
        state.charging = true;
        state.flags.gustDashing = true;
        outcome.startedApproachCharge = true;
      } else if (justReleased && (state.charging || state.flags.gustDashing === true)) {
        const hadIntentionalHold = state.gauge >= 0.09 || holdDur >= 0.09;
        state.flags.gustDashing = false;
        if (hadIntentionalHold || hasExplicitSpike) {
          state.flags.gustLaunchedJump = hadIntentionalHold;
          state.flags.gustCapturedGauge = hadIntentionalHold ? Math.max(0.28, state.gauge) : 0;
          outcome.requestJump = true;
        } else {
          state.charging = false;
          state.gauge = 0;
        }
      } else if (!useSeparateJump && state.charging && input.jumpJustPressed) {
        state.flags.gustDashing = false;
        state.flags.gustLaunchedJump = true;
        state.flags.gustCapturedGauge = Math.max(0.28, state.gauge);
        outcome.requestJump = true;
      } else if (!state.charging && justPressed && !input.down) {
        state.charging = true;
        state.flags.gustDashing = true;
        outcome.startedApproachCharge = true;
      }
    },
    onEvent(ctx) {
      if (ctx.eventName === 'onJumpTakeoff') {
        const minMult = getSpecNum(ctx.player, ctx.spec, 'minJumpHeightMult', 1.08);
        const maxMult = getSpecNum(ctx.player, ctx.spec, 'maxJumpHeightMult', 1.34);
        const rawGauge =
          typeof ctx.state.flags.gustCapturedGauge === 'number' && ctx.state.flags.gustCapturedGauge > 0
            ? ctx.state.flags.gustCapturedGauge
            : ctx.state.gauge;
        const ratio = clamp(rawGauge / Math.max(0.01, ctx.state.maxGauge), 0, 1);
        ctx.state.jumpHeightMult = minMult + ratio * (maxMult - minMult);
        if (ratio > 0.04 || ctx.state.charging || ctx.state.flags.gustDashing === true) {
          ctx.state.flags.gustLaunchedJump = true;
          ctx.state.flags.gustCapturedGauge = Math.max(rawGauge, 0.25);
        }
        ctx.state.charging = false;
        ctx.state.flags.gustDashing = false;
        ctx.state.fullHoldTimer = 0;
      }
    },
    onLanding(_player, state) {
      state.charging = false;
      state.gauge = 0;
      state.fullHoldTimer = 0;
      state.jumpHeightMult = 1;
      state.flags.gustDashing = false;
      state.flags.gustLaunchedJump = false;
      state.flags.gustCapturedGauge = 0;
      state.flags.gustPeakVx = 0;
    },
    onRallyReset(_player, state) {
      state.charging = false;
      state.gauge = 0;
      state.fullHoldTimer = 0;
      state.jumpHeightMult = 1;
      state.flags.gustDashing = false;
      state.flags.gustLaunchedJump = false;
      state.flags.gustCapturedGauge = 0;
      state.flags.gustPeakVx = 0;
    },
    computeModifiers(player, state, spec, _ctx, acc) {
      const approachSpeedMult = getSpecNum(player, spec, 'approachSpeedMult', 1.28);
      const auraFloor = getSpecNum(player, spec, 'auraFloor', 0.5);
      const rawGauge =
        typeof state.flags.gustCapturedGauge === 'number' && state.flags.gustCapturedGauge > 0
          ? state.flags.gustCapturedGauge
          : state.gauge;
      const ratio = clamp(rawGauge / Math.max(0.01, state.maxGauge), 0, 1);

      if (player.grounded && (state.charging || state.flags.gustDashing === true)) {
        acc.speedMult *= approachSpeedMult;
      }

      const gustStaminaMult = Math.min(
        getSpecNum(player, spec, 'gustStaminaCostMult', 1.0),
        player.data.specModifiers?.zeroBreathStepGustStaminaMult ?? 1.0
      );
      if (state.charging || state.flags.gustDashing === true || state.flags.gustLaunchedJump === true) {
        acc.staminaCostMult *= gustStaminaMult;
      }

      if (ratio > 0.04 || state.flags.gustLaunchedJump === true) {
        const speedToAttackRatio = getSpecNum(player, spec, 'speedToAttackRatio', 0.24);
        const speedNorm = Math.max(0.65, player.data.attributes.speed / 96);
        const rallySpec = findCharacteristic(player, 'rally_buff');
        const doubleConv =
          state.rallyActive && rallySpec && getSpecBool(rallySpec, 'doubleGustConversion', false)
            ? 2.0
            : 1.0;
        const speedAttackBonus = Math.max(0.35, ratio) * speedToAttackRatio * speedNorm * doubleConv;
        acc.attackMult *= 1 + speedAttackBonus;
      }

      const chargeBoost = state.charging || state.flags.gustDashing === true ? 0.25 : 0;
      acc.auraIntensityFloor = Math.max(
        acc.auraIntensityFloor,
        auraFloor,
        Math.min(1, auraFloor + ratio * (1 - auraFloor) + chargeBoost)
      );
    },
  },

  midair_hold_charge: {
    id: 'midair_hold_charge',
    onTick(player, state, spec, dt) {
      if (player.grounded) {
        state.midairChargeRatio = 0;
        state.flags.midairHolding = false;
        state.flags.orbitalShift = false;
        state.flags.releasedFeint = false;
        state.aimTargetX = null;
        return;
      }
      const baseChargeSec = Math.max(0.15, getSpecNum(player, spec, 'chargeDurationSec', 0.55));
      const speedBonus = Math.max(0, player.data.specModifiers?.gaugeChargeSpeedBonus ?? 0);
      const orbitalRateMult =
        (state.flags.orbitalShift === true
          ? getSpecNum(player, spec, 'orbitalChargeSpeedMult', 1.45)
          : 1.0) *
        (1 + speedBonus);
      if (state.flags.midairHolding === true) {
        state.midairChargeRatio = clamp(
          state.midairChargeRatio + (dt * orbitalRateMult) / baseChargeSec,
          0,
          1
        );
        state.gauge = state.midairChargeRatio * state.maxGauge;
      }
    },
    onInput(player, state, spec, input, _dt, outcome) {
      if (player.grounded) return;
      const dir = player.data.team === 'left' ? 1 : -1;
      const moveX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      const holdingBack = moveX * dir < -0.25;
      if (getSpecBool(spec, 'supportsOrbitalShift', false) && holdingBack) {
        state.flags.orbitalShift = true;
      }

      const held = input.spikeHeld ?? input.actionHeld;
      const justReleased = input.spikeJustReleased ?? input.actionJustReleased;
      const holdDur = input.spikeHoldDuration ?? input.actionHoldDuration;

      if ((held || holdDur > 0.03) && !justReleased) {
        state.flags.midairHolding = true;
        state.flags.releasedFeint = false;
        if (getSpecBool(spec, 'showsAimReticle', false)) {
          const oppNear = dir === 1 ? CONFIG.court.netX + 86 : CONFIG.court.leftBoundX + 36;
          const oppFar = dir === 1 ? CONFIG.court.rightBoundX - 36 : CONFIG.court.netX - 86;
          const baseCenter = (oppNear + oppFar) * 0.5;
          const aimSpan = Math.abs(oppFar - oppNear) * 0.42;
          const defaultX = state.aimTargetX ?? baseCenter + dir * 38;
          state.aimTargetX = clamp(
            moveX !== 0 ? defaultX + moveX * 7.5 : defaultX,
            Math.min(oppNear, oppFar),
            Math.max(oppNear, oppFar)
          );
          if (input.down) {
            state.aimTargetX = clamp(
              CONFIG.court.netX + dir * (135 + (1 - state.midairChargeRatio) * 65),
              Math.min(oppNear, oppFar),
              Math.max(oppNear, oppFar)
            );
          } else if (input.up) {
            state.aimTargetX = clamp(
              baseCenter + dir * aimSpan * 0.72,
              Math.min(oppNear, oppFar),
              Math.max(oppNear, oppFar)
            );
          }
        }
      } else if (justReleased && state.flags.midairHolding === true) {
        state.flags.midairHolding = false;
        outcome.releasedMidairChargeRatio = state.midairChargeRatio;
        const feintThresh = getSpecNum(player, spec, 'feintReleaseThreshold', 0.25);
        if (getSpecBool(spec, 'feintOnLowRelease', false) && state.midairChargeRatio < feintThresh) {
          state.flags.releasedFeint = true;
          outcome.releasedMidairFeint = true;
        }
      }
    },
    onLanding(_player, state) {
      state.midairChargeRatio = 0;
      state.gauge = 0;
      state.flags.midairHolding = false;
      state.flags.orbitalShift = false;
      state.flags.releasedFeint = false;
      state.aimTargetX = null;
    },
    computeModifiers(player, state, spec, ctx, acc) {
      const maxPowerBonus = getSpecNum(player, spec, 'maxPowerBonus', 0.28);
      const hangGravityScale = getSpecNum(player, spec, 'hangGravityScale', 0.62);
      const ratio = clamp(state.midairChargeRatio, 0, 1);
      if (!player.grounded && state.flags.midairHolding === true) {
        acc.airGravityScale = Math.min(acc.airGravityScale, hangGravityScale);
      }
      if (state.aimTargetX !== null) {
        acc.aimTargetX = state.aimTargetX;
      }
      if (ratio > 0.05) {
        acc.attackMult *= 1 + ratio * maxPowerBonus;
        acc.auraIntensityFloor = Math.max(acc.auraIntensityFloor, 0.35 + ratio * 0.65);
        const steepenDeg = getSpecNum(player, spec, 'angleSteepenDeg', 0);
        if (steepenDeg > 0) {
          acc.quickAngleSteepenDeg += steepenDeg * ratio;
        }
        const fullThresh = getSpecNum(player, spec, 'fullChargeThreshold', 0.8);
        if (ratio >= fullThresh) {
          acc.blockBreakBonus += getSpecNum(player, spec, 'fullChargeBlockBreakBonus', 0);
          acc.shieldDamageMult *= getSpecNum(player, spec, 'fullChargeShieldDamageMult', 1);
          acc.slidingPiercePower = Math.max(
            acc.slidingPiercePower,
            getSpecNum(player, spec, 'fullChargePiercePower', 0)
          );
          if (spec.visualHints?.calloutText && !ctx.isTipOrFeint) {
            acc.activeCallouts.push(spec.visualHints.calloutText);
          }
        }
      }
      if (state.flags.orbitalShift === true && !ctx.isTipOrFeint) {
        acc.slidingPiercePower = Math.max(
          acc.slidingPiercePower,
          getSpecNum(player, spec, 'orbitalPiercePower', 0.75)
        );
      }
    },
  },

  ground_passive_gauge: {
    id: 'ground_passive_gauge',
    onTick(player, state, spec, dt, isRallyActive) {
      if (!isRallyActive) return;
      const speedBonus = Math.max(0, player.data.specModifiers?.gaugeChargeSpeedBonus ?? 0);
      const fillRate = getSpecNum(player, spec, 'fillRatePerSec', 0.22) * (1 + speedBonus);
      const decayAir = getSpecNum(player, spec, 'airDecayPerSec', 0.05);
      if (player.grounded) {
        state.gauge = clamp(state.gauge + fillRate * dt, 0, state.maxGauge);
      } else if (decayAir > 0) {
        state.gauge = Math.max(0, state.gauge - decayAir * dt);
      }
    },
    onEvent(ctx) {
      if (ctx.eventName === 'onSpikeContact') {
        const consumeOnSpike = getSpecBool(ctx.spec, 'consumeOnSpike', true);
        if (consumeOnSpike) {
          ctx.state.flags.lastGroundGauge = ctx.state.gauge;
          ctx.state.gauge = 0;
        }
      }
    },
    computeModifiers(player, state, spec, ctx, acc) {
      const maxAttackBonus = getSpecNum(player, spec, 'maxAttackBonus', 0.18);
      const maxSpeedBonus = getSpecNum(player, spec, 'maxSpeedBonus', 0.1);
      const ratio = clamp(state.gauge / Math.max(0.01, state.maxGauge), 0, 1);
      acc.attackMult *= 1 + ratio * maxAttackBonus;
      acc.speedMult *= 1 + ratio * maxSpeedBonus;
      if (ratio >= 0.4 && !ctx.isTipOrFeint) {
        acc.slidingPiercePower = Math.max(
          acc.slidingPiercePower,
          ratio * getSpecNum(player, spec, 'maxPiercePower', 0.65)
        );
        acc.shieldDamageMult *= 1 + ratio * getSpecNum(player, spec, 'maxShieldDamageBonus', 0.2);
      }
      if (ratio >= 0.85) {
        acc.auraIntensityFloor = Math.max(acc.auraIntensityFloor, 0.72);
      }
    },
  },

  serve_hold_charge: {
    id: 'serve_hold_charge',
    onTick(player, state, spec, dt) {
      if (state.flags.serveCharging === true) {
        const chargeSec = Math.max(0.15, getSpecNum(player, spec, 'chargeDurationSec', 0.85));
        const speedBonus = Math.max(0, player.data.specModifiers?.gaugeChargeSpeedBonus ?? 0);
        state.gauge = clamp(state.gauge + (dt * (1 + speedBonus)) / chargeSec, 0, state.maxGauge);
      }
    },
    onInput(_player, state, _spec, input) {
      const held = Boolean(input.rcvHeld || input.spikeHeld || input.actionHeld);
      const holdDur = Math.max(
        input.rcvHoldDuration ?? 0,
        input.spikeHoldDuration ?? 0,
        input.actionHoldDuration
      );
      const released = Boolean(input.rcvJustReleased || input.spikeJustReleased || input.actionJustReleased);
      if ((held || holdDur > 0.04) && !released) {
        state.flags.serveCharging = true;
      } else if (released || !held) {
        state.flags.serveCharging = false;
      }
    },
    onEvent(ctx) {
      if (ctx.eventName === 'onServeToss') {
        if (ctx.state.gauge > 0.05) {
          ctx.state.flags.serveChargeCaptured = ctx.state.gauge;
        }
        ctx.state.flags.serveCharging = false;
        ctx.state.gauge = 0;
      }
    },
    computeModifiers(player, state, spec, ctx, acc) {
      if (!ctx.isServing) return;
      const captured =
        typeof state.flags.serveChargeCaptured === 'number'
          ? state.flags.serveChargeCaptured
          : state.gauge;
      const ratio = clamp(captured / Math.max(0.01, state.maxGauge), 0, 1);
      const maxServeBonus = getSpecNum(player, spec, 'maxServeSpeedBonus', 0.24);
      acc.serveSpeedMult *= 1 + ratio * maxServeBonus;
      if (ratio >= 0.6) {
        acc.shieldDamageMult *= 1 + ratio * getSpecNum(player, spec, 'maxServeShieldDamageBonus', 0.35);
        acc.slidingPiercePower = Math.max(
          acc.slidingPiercePower,
          ratio * getSpecNum(player, spec, 'maxServePiercePower', 0.75)
        );
        if (spec.visualHints?.trailVfxId) {
          acc.trailVfxId = spec.visualHints.trailVfxId;
        }
      }
    },
  },

  block_hold_charge: {
    id: 'block_hold_charge',
    onTick(player, state, spec, dt) {
      const chargeSec = Math.max(0.15, getSpecNum(player, spec, 'chargeDurationSec', 0.55));
      const speedBonus = Math.max(0, player.data.specModifiers?.gaugeChargeSpeedBonus ?? 0);
      if (state.flags.blockHolding === true && player.grounded) {
        state.gauge = clamp(state.gauge + (dt * (1 + speedBonus)) / chargeSec, 0, state.maxGauge);
      } else if (player.grounded && state.gauge > 0) {
        state.gauge = Math.max(0, state.gauge - dt * 1.6);
      }
    },
    onInput(player, state, spec, input, _dt, outcome) {
      const nearNet = Math.abs(player.x - CONFIG.court.netX) <= 165;
      const holdingBlock = Boolean(
        input.blockHeld ||
          input.jumpHeld ||
          (input.actionHeld && input.actionHoldDuration >= 0.05)
      );
      if (player.grounded && nearNet && holdingBlock && !input.blockJustReleased) {
        state.flags.blockHolding = true;
      } else {
        if (state.flags.blockHolding === true && state.gauge >= 0.25 && player.grounded) {
          const maxJumpMult = getSpecNum(player, spec, 'maxJumpHeightMult', 1.24);
          outcome.releasedBlockJumpMult = 1 + state.gauge * (maxJumpMult - 1);
          state.jumpHeightMult = outcome.releasedBlockJumpMult;
        }
        state.flags.blockHolding = false;
      }
    },
    onEvent(ctx) {
      if (ctx.eventName === 'onJumpTakeoff') {
        const minGauge = getSpecNum(ctx.player, ctx.spec, 'minJumpBoostGauge', 0.2);
        if (ctx.state.gauge >= minGauge) {
          const maxJumpMult = getSpecNum(ctx.player, ctx.spec, 'maxJumpHeightMult', 1.24);
          const ratio = clamp(ctx.state.gauge / Math.max(0.01, ctx.state.maxGauge), 0, 1);
          ctx.state.jumpHeightMult = 1 + ratio * (maxJumpMult - 1);
          ctx.state.flags.blockBoostedJump = true;
        }
        ctx.state.flags.blockHolding = false;
      }
    },
    onLanding(_player, state) {
      state.flags.blockHolding = false;
      state.flags.blockBoostedJump = false;
      state.gauge = 0;
      state.jumpHeightMult = 1;
    },
    computeModifiers(player, state, spec, ctx, acc) {
      const threshold = getSpecNum(player, spec, 'unbreakableThreshold', 0.78);
      const heightBonus = getSpecNum(player, spec, 'blockHeightBonus', 0.16);
      const ratio = clamp(state.gauge / Math.max(0.01, state.maxGauge), 0, 1);
      if (ctx.isBlocking || player.blockingActiveTimer > 0) {
        acc.blockHeightMult *= 1 + ratio * heightBonus;
        if (ratio >= threshold || state.flags.blockBoostedJump === true) {
          acc.unbreakableBlock = true;
          acc.auraIntensityFloor = Math.max(acc.auraIntensityFloor, 0.85);
        }
      }
    },
  },

  approach_dash_boost: {
    id: 'approach_dash_boost',
    onTick(_player, state, _spec, dt) {
      const timer = typeof state.flags.dashTimer === 'number' ? state.flags.dashTimer : 0;
      if (timer > 0) {
        state.flags.dashTimer = Math.max(0, timer - dt);
      }
    },
    onEvent(ctx) {
      if (ctx.eventName === 'onApproachStart') {
        const duration = getSpecNum(ctx.player, ctx.spec, 'boostDurationSec', 0.65);
        ctx.state.flags.dashTimer = duration;
      }
    },
    computeModifiers(player, state, spec, ctx, acc) {
      const timer = typeof state.flags.dashTimer === 'number' ? state.flags.dashTimer : 0;
      if (timer > 0) {
        acc.speedMult *= getSpecNum(player, spec, 'speedBonusMult', 1.18);
        acc.jumpMult *= getSpecNum(player, spec, 'jumpBonusMult', 1.07);
      }
      // Horizontal speed scaling on airborne spike (Aoi Emerald Burst)
      const vxBonusMax = getSpecNum(player, spec, 'vxScaleAttackMaxBonus', 0);
      if (vxBonusMax > 0 && !ctx.isTipOrFeint && ctx.ballY !== undefined) {
        const dir = player.data.team === 'left' ? 1 : -1;
        const forwardVx = Math.max(0, player.vx * dir);
        const refVx = getSpecNum(player, spec, 'vxScaleRefSpeed', 380);
        const ratio = clamp(forwardVx / Math.max(80, refVx), 0, 1);
        acc.attackMult *= 1 + ratio * vxBonusMax;
      }
    },
  },

  double_swing: {
    id: 'double_swing',
    onTick(_player, state, _spec, dt) {
      if (state.airSwingCooldown > 0) {
        state.airSwingCooldown = Math.max(0, state.airSwingCooldown - dt);
      }
    },
    onLanding(_player, state) {
      state.airSwingCount = 0;
      state.airSwingCooldown = 0;
      state.isSecondAirSwing = false;
    },
    onRallyReset(_player, state) {
      state.airSwingCount = 0;
      state.airSwingCooldown = 0;
      state.isSecondAirSwing = false;
    },
    computeModifiers(player, state, spec, ctx, acc) {
      if (!state.isSecondAirSwing) return;
      if (ctx.isTipOrFeint || ctx.ballY === undefined) return;
      const floorY = ctx.floorY ?? CONFIG.court.floorY;
      const contactMeters = contactHeightMetersFromY(ctx.ballY, floorY);
      const threshold = getSpecNum(player, spec, 'lowContactThresholdMeters', 4.0);
      if (contactMeters < threshold) {
        const bonusMult = getSpecNum(
          player,
          spec,
          'secondSwingLowPowerBonusMult',
          1.15,
          'secondSwingLowPowerBonusMult'
        );
        acc.attackMult *= bonusMult;
        acc.isDoubleSpikeLow = true;
      }
    },
  },

  hybrid_floater_serve: {
    id: 'hybrid_floater_serve',
    onEvent(ctx) {
      if (ctx.eventName === 'onServeToss') {
        ctx.state.flags.hybridFloatArmed = true;
      }
    },
    computeModifiers(player, state, spec, ctx, acc) {
      if (!ctx.isServing && state.flags.hybridFloatArmed !== true) return;
      acc.serveFloatMult *= getSpecNum(player, spec, 'floatMult', 1.35);
      acc.serveSpeedMult *= getSpecNum(player, spec, 'speedMult', 1.08);
    },
  },

  directional_cut_spike: {
    id: 'directional_cut_spike',
    computeModifiers(player, _state, spec, ctx, acc) {
      if (ctx.isTipOrFeint) return;
      const cutSpinBonus = getSpecNum(player, spec, 'cutSpinBonus', 18);
      const cutPowerMult = getSpecNum(player, spec, 'cutPowerMult', 1.08);
      if (ctx.moveDirX && Math.abs(ctx.moveDirX) > 0.25) {
        acc.spinBonus += cutSpinBonus;
        acc.attackMult *= cutPowerMult;
        acc.isCutSpike = true;
      }
    },
  },

  full_body_spike: {
    id: 'full_body_spike',
    computeModifiers(player, _state, spec, ctx, acc) {
      if (typeof spec.params?.wingspanWidthMult === 'number') {
        acc.blockWidthMult *= getSpecNum(player, spec, 'wingspanWidthMult', 1.0);
      }
      if (typeof spec.params?.wingspanHeightMult === 'number') {
        acc.blockHeightMult *= getSpecNum(player, spec, 'wingspanHeightMult', 1.0);
      }
      if (ctx.isTipOrFeint) return;
      const momentum = clamp(player.approachMomentum ?? 0, 0, 1);
      const minMomentum = getSpecNum(player, spec, 'minApproachMomentum', 0.65);
      if (momentum >= minMomentum) {
        acc.attackMult *= getSpecNum(player, spec, 'powerBonusMult', 1.18);
        acc.shieldDamageMult *= getSpecNum(player, spec, 'shieldDamageMult', 1.25);
        acc.blockBreakBonus += getSpecNum(player, spec, 'blockBreakBonus', 0.15);
        acc.isFullBodySpike = true;
      }
    },
  },

  // --------------------------------------------------------------------------
  // B. TRIGGER / PASSIVE / STANCE PRIMITIVES (27)
  // --------------------------------------------------------------------------

  height_threshold_spike: {
    id: 'height_threshold_spike',
    onEvent(ctx) {
      if (ctx.eventName === 'onSpikeContact') {
        const payload = ctx.payload as MatchEventMap['onSpikeContact'];
        const minMeters = getSpecNum(ctx.player, ctx.spec, 'minContactMeters', 4.0);
        const allowGustPerfect = getSpecBool(ctx.spec, 'allowGustPerfectTrigger', false);
        const gustPerfectTriggered =
          allowGustPerfect &&
          ctx.state.flags.gustLaunchedJump === true &&
          payload.grade === 'PERFECT';
        if (payload.contactHeightMeters >= minMeters || gustPerfectTriggered) {
          ctx.state.flags.lastCrimsonExecutionTriggered = true;
          const mirrorHealFrac = getSpecNum(ctx.player, ctx.spec, 'mirrorParadoxShieldHealFraction', 0);
          if (mirrorHealFrac > 0 && ctx.teamShield) {
            const hasCnNghiem = ctx.players.some(
              (p) =>
                p.data.team === ctx.player.data.team &&
                p.data.id.replace(/^seat_\d+_/, '') === 'cn_nghiem'
            );
            if (hasCnNghiem) {
              healTeamShield(ctx.teamShield, ctx.player.data.team, mirrorHealFrac, true);
              ctx.state.flags.lastMirrorParadoxHeal = mirrorHealFrac;
            }
          }
        }
      }
    },
    computeModifiers(player, state, spec, ctx, acc) {
      if (ctx.isTipOrFeint || ctx.ballY === undefined) return;
      const floorY = ctx.floorY ?? CONFIG.court.floorY;
      const contactMeters = contactHeightMetersFromY(ctx.ballY, floorY);
      const minMeters = getSpecNum(player, spec, 'minContactMeters', 4.0);
      const allowGustPerfect = getSpecBool(spec, 'allowGustPerfectTrigger', false);
      const gustActive = allowGustPerfect && state.flags.gustLaunchedJump === true;
      if (contactMeters >= minMeters || gustActive) {
        acc.attackMult *= getSpecNum(
          player,
          spec,
          'powerBonusMult',
          1.25,
          'thunderPowerBonusMult'
        );
        acc.spinMult *= getSpecNum(player, spec, 'spinMult', 1.35);
        acc.spinBonus += getSpecNum(player, spec, 'spinBonus', 26);
        acc.blockBreakBonus += getSpecNum(player, spec, 'blockBreakBonus', 0);
        acc.shieldDamageMult *= getSpecNum(player, spec, 'shieldDamageMult', 1);
        acc.slidingPiercePower = Math.max(
          acc.slidingPiercePower,
          getSpecNum(player, spec, 'slidingPiercePower', 1.0, 'slidingPiercePower')
        );
        if (getSpecBool(spec, 'marksThunderSpike', true)) {
          acc.isThunderSpike = true;
        }
        if (spec.visualHints?.calloutText) {
          acc.activeCallouts.push(spec.visualHints.calloutText);
        }
      }
    },
  },

  jump_pressure_slow: {
    id: 'jump_pressure_slow',
    onEvent(ctx) {
      if (ctx.eventName === 'onJumpTakeoff') {
        const reqGust = getSpecBool(ctx.spec, 'requiresGustTakeoff', true);
        const gustActive =
          ctx.state.flags.gustLaunchedJump === true ||
          ctx.state.gauge > 0.05 ||
          (typeof ctx.state.flags.gustCapturedGauge === 'number' &&
            ctx.state.flags.gustCapturedGauge > 0.05);
        if (reqGust && !gustActive) return;

        const durationSec = getSpecNum(ctx.player, ctx.spec, 'durationSec', 0.65);
        const slowMult = getSpecNum(ctx.player, ctx.spec, 'slowMult', 0.78);
        for (let i = 0; i < ctx.players.length; i++) {
          const opp = ctx.players[i];
          if (opp.data.team === ctx.player.data.team) continue;
          const oppState = ensureCharState(opp);
          const prevTimer =
            typeof oppState.flags.pressureSlowTimer === 'number'
              ? oppState.flags.pressureSlowTimer
              : 0;
          oppState.flags.pressureSlowTimer = Math.max(prevTimer, durationSec);
          oppState.flags.pressureSlowMult = slowMult;
        }
      }
    },
  },

  low_contact_bonus: {
    id: 'low_contact_bonus',
    computeModifiers(player, state, spec, ctx, acc) {
      if (ctx.isTipOrFeint || ctx.ballY === undefined) return;
      if (getSpecBool(spec, 'skipOnSecondSwing', true) && state.isSecondAirSwing) {
        return;
      }
      const floorY = ctx.floorY ?? CONFIG.court.floorY;
      const contactMeters = contactHeightMetersFromY(ctx.ballY, floorY);
      const maxMeters = getSpecNum(player, spec, 'maxContactMeters', 4.0);
      if (contactMeters < maxMeters) {
        acc.attackMult *= getSpecNum(
          player,
          spec,
          'powerBonusMult',
          1.1,
          'sparkPowerBonusMult'
        );
      }
    },
  },

  quick_set_bonus: {
    id: 'quick_set_bonus',
    computeModifiers(player, _state, spec, ctx, acc) {
      if (player.data.role === 'S') {
        if (ctx.isQuickSet || ctx.attackType === 'quick' || ctx.attackType === 'fast') {
          acc.teamTempoOnSet = true;
          acc.teamTempoBuffDurationSec = Math.max(
            acc.teamTempoBuffDurationSec,
            getSpecNum(player, spec, 'teammateBuffDurationSec', 3.0)
          );
          acc.teammateSpikeStaminaMult = Math.min(
            acc.teammateSpikeStaminaMult,
            getSpecNum(player, spec, 'teammateSpikeStaminaMult', 1.0)
          );
          acc.timingWindowMult *= getSpecNum(player, spec, 'timingWindowMult', 1.12);
        }
      } else if (ctx.isQuickSet || ctx.attackType === 'quick') {
        acc.attackMult *= getSpecNum(player, spec, 'powerBonusMult', 1.14);
        acc.timingWindowMult *= getSpecNum(player, spec, 'timingWindowMult', 1.15);
        acc.quickAngleSteepenDeg += getSpecNum(player, spec, 'quickAngleSteepenDeg', 0);
      }
    },
  },

  topspin_feint: {
    id: 'topspin_feint',
    computeModifiers(player, _state, spec, ctx, acc) {
      const isTip =
        ctx.isTipOrFeint ||
        ctx.attackType === 'tip' ||
        ctx.spikeVariant === 'tip_drop';
      if (!isTip) return;
      const effectiveTopspin = getSpecNum(player, spec, 'effectiveTopspin', 36);
      acc.feintSpinOverride = effectiveTopspin;
      acc.isTopspinFeint = true;
      if (spec.visualHints?.calloutText) {
        acc.activeCallouts.push(spec.visualHints.calloutText);
      }
    },
  },

  deep_feint: {
    id: 'deep_feint',
    computeModifiers(player, _state, spec, ctx, acc) {
      const isTip =
        ctx.isTipOrFeint ||
        ctx.attackType === 'tip' ||
        ctx.spikeVariant === 'tip_drop';
      if (!isTip) return;
      acc.feintDepthBonusPx += getSpecNum(player, spec, 'extraDepthPx', 295);
    },
  },

  high_3rd_ball: {
    id: 'high_3rd_ball',
    // Parameters are consumed via getHighThirdBallParams() during computeSetLaunch(isThirdTouch=true)
    onEvent(ctx) {
      if (ctx.eventName === 'onTouchRegistered') {
        const payload = ctx.payload as MatchEventMap['onTouchRegistered'];
        if (payload.touchCount === 3 && !payload.isBlock) {
          ctx.state.flags.lastHigh3rdBallTriggered = true;
        }
      }
    },
  },

  tool_the_block: {
    id: 'tool_the_block',
    computeModifiers(player, _state, spec, ctx, acc) {
      if (ctx.isTipOrFeint) return;
      acc.blockBreakBonus += getSpecNum(player, spec, 'toolChanceBonus', 0.25);
      acc.isToolBlockShot = true;
    },
  },

  block_heal_shield: {
    id: 'block_heal_shield',
    onEvent(ctx) {
      const mode = getSpecStr(ctx.spec, 'mode', 'heal');
      if (mode === 'max_shield_on_opp_ace') {
        if (ctx.eventName === 'onPointScored') {
          const payload = ctx.payload as MatchEventMap['onPointScored'];
          if (payload.isAce && payload.pointWinner !== ctx.player.data.team) {
            const delta = getSpecNum(ctx.player, ctx.spec, 'maxShieldBonus', 10);
            ctx.state.stacks.concentration = (ctx.state.stacks.concentration ?? 0) + 1;
            if (ctx.teamShield) {
              adjustTeamMaxShield(ctx.teamShield, ctx.player.data.team, delta);
            }
          }
        }
        return;
      }

      if (ctx.eventName === 'onBlockContact') {
        const payload = ctx.payload as MatchEventMap['onBlockContact'];
        const onlyHardBlock = getSpecBool(ctx.spec, 'onlyHardBlock', false);
        if (
          onlyHardBlock &&
          payload.outcome !== 'kill_block' &&
          payload.outcome !== 'block_recoil' &&
          payload.outcome !== 'deflect_over'
        ) {
          return;
        }
        if (mode === 'drain_opp_shield') {
          const drain = getSpecNum(ctx.player, ctx.spec, 'drainAmount', 14);
          if (ctx.teamShield) {
            const oppTeam = ctx.player.data.team === 'left' ? 'right' : 'left';
            healTeamShield(ctx.teamShield, oppTeam, -drain, false);
          }
          return;
        }
        const healFraction = getSpecNum(ctx.player, ctx.spec, 'healFraction', 0);
        if (healFraction > 0) {
          ctx.state.flags.lastShieldHealFraction = healFraction;
          if (ctx.teamShield) {
            healTeamShield(ctx.teamShield, ctx.player.data.team, healFraction, true);
          }
        } else {
          const healAmount = getSpecNum(ctx.player, ctx.spec, 'healAmount', 18);
          ctx.state.flags.pendingShieldHeal =
            (typeof ctx.state.flags.pendingShieldHeal === 'number'
              ? ctx.state.flags.pendingShieldHeal
              : 0) + healAmount;
          if (ctx.teamShield) {
            healTeamShield(ctx.teamShield, ctx.player.data.team, healAmount, false);
          }
        }
      }
    },
  },

  one_touch_soft_lift: {
    id: 'one_touch_soft_lift',
    onEvent(ctx) {
      if (ctx.eventName === 'onBlockContact') {
        const payload = ctx.payload as MatchEventMap['onBlockContact'];
        if (payload.outcome === 'soft_block') {
          ctx.state.flags.oneTouchLiftTriggered = true;
        }
      }
    },
    computeModifiers(player, _state, spec, ctx, acc) {
      if (ctx.isBlocking || player.blockingActiveTimer > 0) {
        acc.blockReboundMult *= getSpecNum(player, spec, 'softLiftReboundMult', 0.82);
      }
    },
  },

  one_touch_counter_buff: {
    id: 'one_touch_counter_buff',
    onTick(_player, state, _spec, dt) {
      const t = typeof state.flags.counterBuffTimer === 'number' ? state.flags.counterBuffTimer : 0;
      if (t > 0) {
        state.flags.counterBuffTimer = Math.max(0, t - dt);
      }
    },
    onEvent(ctx) {
      if (ctx.eventName === 'onBlockContact') {
        const payload = ctx.payload as MatchEventMap['onBlockContact'];
        if (payload.outcome === 'soft_block') {
          ctx.state.flags.counterBuffTimer = getSpecNum(ctx.player, ctx.spec, 'durationSec', 5.0);
        }
      } else if (
        ctx.eventName === 'onReceiveContact' &&
        getSpecBool(ctx.spec, 'triggerOnHeavyDig', false)
      ) {
        const payload = ctx.payload as MatchEventMap['onReceiveContact'];
        if (payload.isHeavyDig) {
          ctx.state.flags.counterBuffTimer = getSpecNum(ctx.player, ctx.spec, 'durationSec', 5.5);
        }
      }
    },
    computeModifiers(player, state, spec, _ctx, acc) {
      const t = typeof state.flags.counterBuffTimer === 'number' ? state.flags.counterBuffTimer : 0;
      if (t > 0) {
        acc.attackMult *= getSpecNum(player, spec, 'counterAttackMult', 1.15);
      }
    },
  },

  slow_block_descent: {
    id: 'slow_block_descent',
    computeModifiers(player, _state, spec, ctx, acc) {
      const blockingInAir =
        !player.grounded &&
        (ctx.isBlocking || player.blockingActiveTimer > 0) &&
        player.vy > 0;
      if (blockingInAir) {
        acc.airGravityScale = Math.min(
          acc.airGravityScale,
          getSpecNum(player, spec, 'descentGravityScale', 0.85)
        );
      }
    },
  },

  ace_blocker_stack: {
    id: 'ace_blocker_stack',
    onEvent(ctx) {
      const stackKey = getSpecStr(ctx.spec, 'stackKey', 'ace_blocker');
      const maxStacks = getSpecNum(ctx.player, ctx.spec, 'maxStacks', 5);
      const mode = getSpecStr(ctx.spec, 'stackTrigger', 'block');

      if (mode === 'stance_or_point') {
        if (ctx.eventName === 'onPointScored') {
          const payload = ctx.payload as MatchEventMap['onPointScored'];
          if (payload.pointWinner === ctx.player.data.team) {
            const cur = ctx.state.stacks[stackKey] ?? 0;
            ctx.state.stacks[stackKey] = Math.min(maxStacks, cur + 1);
          }
        }
        return;
      }

      if (mode === 'opp_ace_or_block_break') {
        if (ctx.eventName === 'onPointScored') {
          const payload = ctx.payload as MatchEventMap['onPointScored'];
          if (payload.isAce && payload.pointWinner !== ctx.player.data.team) {
            const cur = ctx.state.stacks[stackKey] ?? 0;
            ctx.state.stacks[stackKey] = Math.min(maxStacks, cur + 1);
          }
        } else if (ctx.eventName === 'onBlockContact') {
          const payload = ctx.payload as MatchEventMap['onBlockContact'];
          if (payload.isBlockBreak && payload.team === ctx.player.data.team) {
            const cur = ctx.state.stacks[stackKey] ?? 0;
            ctx.state.stacks[stackKey] = Math.min(maxStacks, cur + 1);
          }
        }
        return;
      }

      if (ctx.eventName === 'onBlockContact') {
        const cur = ctx.state.stacks[stackKey] ?? 0;
        ctx.state.stacks[stackKey] = Math.min(maxStacks, cur + 1);
      }
    },
    computeModifiers(player, state, spec, _ctx, acc) {
      const stackKey = getSpecStr(spec, 'stackKey', 'ace_blocker');
      const stacks = state.stacks[stackKey] ?? 0;
      if (stacks <= 0) return;
      acc.blockHeightMult *= 1 + stacks * getSpecNum(player, spec, 'blockHeightPerStack', 0.025);
      acc.jumpMult *= 1 + stacks * getSpecNum(player, spec, 'jumpPerStack', 0.02);
      acc.attackMult *= 1 + stacks * getSpecNum(player, spec, 'attackPerStack', 0);
      acc.defenseErrorMult *= Math.max(
        0.55,
        1 - stacks * getSpecNum(player, spec, 'defenseErrorReductionPerStack', 0)
      );
    },
  },

  rally_buff: {
    id: 'rally_buff',
    onEvent(ctx) {
      const mode = getSpecStr(ctx.spec, 'triggerMode', 'toggle');
      if (mode === 'consecutive_points' && ctx.eventName === 'onPointScored') {
        const payload = ctx.payload as MatchEventMap['onPointScored'];
        const stackKey = getSpecStr(ctx.spec, 'stackKey', 'momentum');
        const maxStacks = getSpecNum(ctx.player, ctx.spec, 'maxStacks', 3);
        if (payload.pointWinner === ctx.player.data.team) {
          const condKind =
            ctx.player.condition?.kind ??
            (getPlayerKit(ctx.player)?.conditionProfile.startingState === 'engaged'
              ? 'engaged'
              : 'neutral');
          if (condKind === 'engaged' || condKind === 'worked_up') {
            ctx.state.stacks[stackKey] = Math.min(maxStacks, (ctx.state.stacks[stackKey] ?? 0) + 1);
          }
        } else {
          ctx.state.stacks[stackKey] = 0;
        }
      } else if (mode === 'trailing_comeback' && ctx.eventName === 'onRallyStart') {
        const payload = ctx.payload as MatchEventMap['onRallyStart'];
        const myScore = ctx.player.data.team === 'left' ? payload.leftScore : payload.rightScore;
        const oppScore = ctx.player.data.team === 'left' ? payload.rightScore : payload.leftScore;
        const deficitNeeded = getSpecNum(ctx.player, ctx.spec, 'trailingThreshold', 3);
        if (oppScore - myScore >= deficitNeeded && ctx.state.flags.sunshineUsedThisSet !== true) {
          ctx.state.rallyActive = true;
          ctx.state.flags.sunshineUsedThisSet = true;
        }
      } else if (mode === 'on_own_serve' && (ctx.eventName === 'onServeToss' || ctx.eventName === 'onRallyStart')) {
        const serverId =
          'serverId' in ctx.payload ? ctx.payload.serverId : 'playerId' in ctx.payload ? ctx.payload.playerId : null;
        if (serverId === ctx.player.data.id) {
          ctx.state.rallyActive = true;
        }
      }
    },
    onRallyReset(_player, state, spec) {
      const mode = getSpecStr(spec, 'triggerMode', 'toggle');
      if (mode !== 'consecutive_points') {
        state.rallyActive = false;
      }
    },
    computeModifiers(player, state, spec, ctx, acc) {
      const mode = getSpecStr(spec, 'triggerMode', 'toggle');
      if (mode === 'consecutive_points') {
        const stackKey = getSpecStr(spec, 'stackKey', 'momentum');
        const stacks = state.stacks[stackKey] ?? 0;
        if (stacks > 0) {
          acc.jumpMult *= 1 + stacks * getSpecNum(player, spec, 'jumpPerStack', 0.03);
          acc.attackMult *= 1 + stacks * getSpecNum(player, spec, 'attackPerStack', 0);
        }
        return;
      }
      if (!state.rallyActive && mode !== 'passive_tempo') return;
      acc.attackMult *= getSpecNum(player, spec, 'attackMult', 1.0);
      acc.speedMult *= getSpecNum(player, spec, 'speedMult', 1.0);
      acc.jumpMult *= getSpecNum(player, spec, 'jumpMult', 1.0);
      if (ctx.isBlocking || player.blockingActiveTimer > 0) {
        acc.blockHeightMult *= getSpecNum(player, spec, 'blockHeightMult', 1.0);
        acc.blockWidthMult *= getSpecNum(player, spec, 'blockWidthMult', 1.0);
        acc.blockReboundMult *= getSpecNum(player, spec, 'blockReboundMult', 1.0);
        acc.timingWindowMult *= getSpecNum(player, spec, 'blockWindowMult', 1.0);
        if (getSpecBool(spec, 'unbreakableBlock', false)) {
          acc.unbreakableBlock = true;
        }
      }
      if (state.rallyActive) {
        acc.auraIntensityFloor = Math.max(acc.auraIntensityFloor, 0.72);
      }
    },
  },

  stance_switch: {
    id: 'stance_switch',
    onInput(_player, state, spec) {
      const stanceA = getSpecStr(spec, 'stanceA', 'allegro');
      if (!state.stance) {
        state.stance = stanceA;
      }
    },
    onEvent(ctx) {
      if (ctx.eventName === 'onPointScored') {
        const payload = ctx.payload as MatchEventMap['onPointScored'];
        const paradoxBuff = ctx.player.data.specModifiers?.paradoxEchoTeamBuffPerStack ?? 0;
        if (paradoxBuff > 0 && payload.pointWinner === ctx.player.data.team) {
          const maxStacks = ctx.player.data.specModifiers?.paradoxEchoMaxStacks ?? 4;
          const cur = ctx.state.stacks.paradox_echo ?? 0;
          ctx.state.stacks.paradox_echo = Math.min(maxStacks, cur + 1);
        }
      }
    },
    computeModifiers(player, state, spec, _ctx, acc) {
      const stanceA = getSpecStr(spec, 'stanceA', 'allegro');
      const activeStance = state.stance ?? stanceA;
      if (activeStance === stanceA) {
        acc.speedMult *= getSpecNum(player, spec, 'stanceASpeedMult', 1.12);
        acc.attackMult *= getSpecNum(player, spec, 'stanceAAttackMult', 1.08);
        if (typeof spec.params?.stanceATeammateSpikeStaminaMult === 'number') {
          acc.teamTempoOnSet = true;
          acc.teamTempoBuffDurationSec = Math.max(acc.teamTempoBuffDurationSec, 3.2);
          acc.teammateSpikeStaminaMult = Math.min(
            acc.teammateSpikeStaminaMult,
            getSpecNum(player, spec, 'stanceATeammateSpikeStaminaMult', 0.72)
          );
        }
      } else {
        acc.defenseErrorMult *= getSpecNum(player, spec, 'stanceBDefenseErrorMult', 0.78);
        acc.timingWindowMult *= getSpecNum(player, spec, 'stanceBTimingWindowMult', 1.16);
        if (typeof spec.params?.stanceBSetApexBoostMult === 'number') {
          acc.enableSweetSpot = true;
          state.flags.phantomSetApexBoostMult = getSpecNum(
            player,
            spec,
            'stanceBSetApexBoostMult',
            1.16
          );
        }
      }
    },
  },

  sweet_spot_set: {
    id: 'sweet_spot_set',
    onEvent(ctx) {
      if (ctx.eventName === 'onTouchRegistered') {
        const payload = ctx.payload as MatchEventMap['onTouchRegistered'];
        if (payload.touchCount === 2 && !payload.isBlock) {
          ctx.state.flags.sweetSpotSetArmed = true;
          ctx.ball.sweetSpotActive = true;
          ctx.ball.lastSetPlayerId = ctx.player.data.id;
        }
      } else if (ctx.eventName === 'onPointScored') {
        const payload = ctx.payload as MatchEventMap['onPointScored'];
        if (
          payload.pointWinner === ctx.player.data.team &&
          ctx.state.flags.sweetSpotSetArmed === true &&
          ctx.state.flags.sweetSpotHealedThisRally !== true
        ) {
          const healFrac = getSpecNum(
            ctx.player,
            ctx.spec,
            'healShieldFractionOnSweetSpotScore',
            0
          );
          if (healFrac > 0 && ctx.teamShield) {
            healTeamShield(ctx.teamShield, ctx.player.data.team, healFrac, true);
            ctx.state.flags.sweetSpotHealedThisRally = true;
          }
        }
      }
    },
    onRallyReset(_player, state) {
      state.flags.sweetSpotSetArmed = false;
      state.flags.sweetSpotHealedThisRally = false;
    },
    computeModifiers(player, _state, spec, _ctx, acc) {
      acc.enableSweetSpot = true;
      acc.timingWindowMult *= getSpecNum(player, spec, 'setTimingWindowMult', 1.14);
    },
  },

  target_float_serve: {
    id: 'target_float_serve',
    onInput(player, state, _spec, input) {
      const moveX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      if (moveX !== 0) {
        const base =
          state.aimTargetX ??
          CONFIG.court.netX + (player.data.team === 'left' ? 320 : -320);
        state.aimTargetX = clamp(
          base + moveX * 6,
          CONFIG.court.leftBoundX + 36,
          CONFIG.court.rightBoundX - 36
        );
      }
    },
    onEvent(ctx) {
      if (
        ctx.eventName === 'onServeToss' &&
        getSpecBool(ctx.spec, 'targetLowestDefenseReceiver', false)
      ) {
        const opponents = ctx.players.filter((p) => p.data.team !== ctx.player.data.team);
        if (opponents.length > 0) {
          let weakest = opponents[0];
          for (let i = 1; i < opponents.length; i++) {
            if (opponents[i].data.attributes.defense < weakest.data.attributes.defense) {
              weakest = opponents[i];
            }
          }
          const dir = ctx.player.data.team === 'left' ? 1 : -1;
          const minBackX =
            dir === 1
              ? CONFIG.court.netX + CONFIG.court.attackLineOffset + 24
              : CONFIG.court.leftBoundX + 42;
          const maxBackX =
            dir === 1
              ? CONFIG.court.rightBoundX - 42
              : CONFIG.court.netX - CONFIG.court.attackLineOffset - 24;
          ctx.state.aimTargetX = clamp(
            weakest.x,
            Math.min(minBackX, maxBackX),
            Math.max(minBackX, maxBackX)
          );
        }
      }
    },
    computeModifiers(player, state, spec, ctx, acc) {
      if (ctx.isServing) {
        acc.serveFloatMult *= getSpecNum(player, spec, 'floatMult', 1.3);
        acc.serveSpeedMult *= getSpecNum(player, spec, 'serveSpeedMult', 1.0);
        acc.shieldDamageMult *= getSpecNum(player, spec, 'serveShieldDamageMult', 1.0);
        if (state.aimTargetX !== null) {
          acc.aimTargetX = state.aimTargetX;
        }
      }
    },
  },

  skyball_serve: {
    id: 'skyball_serve',
    onEvent(ctx) {
      if (ctx.eventName === 'onServeToss') {
        const payload = ctx.payload as MatchEventMap['onServeToss'];
        if (payload.serveType === 'float' || payload.serveType === 'standing') {
          ctx.state.flags.consecutiveSkyballs =
            (typeof ctx.state.flags.consecutiveSkyballs === 'number'
              ? ctx.state.flags.consecutiveSkyballs
              : 0) + 1;
        }
      } else if (ctx.eventName === 'onPointScored') {
        const payload = ctx.payload as MatchEventMap['onPointScored'];
        if (payload.pointWinner !== ctx.player.data.team) {
          ctx.state.flags.consecutiveSkyballs = 0;
        }
      }
    },
    computeModifiers(player, _state, spec, ctx, acc) {
      if (ctx.isServing) {
        acc.skyballServeActive = true;
        acc.serveFloatMult *= getSpecNum(player, spec, 'skyballFloatMult', 1.25);
        acc.spinBonus += getSpecNum(player, spec, 'skyballSpinBonus', -16);
      }
    },
  },

  setter_dump_gap: {
    id: 'setter_dump_gap',
    onEvent(ctx) {
      if (ctx.eventName === 'onSpikeContact') {
        const payload = ctx.payload as MatchEventMap['onSpikeContact'];
        const isDump =
          payload.attackType === 'tip' ||
          payload.attackType === 'roll' ||
          payload.spikeVariant === 'tip_drop' ||
          ctx.player.data.role === 'S';
        if (!isDump) return;

        ctx.state.flags.kittenDumpExecuted = true;
        const carelessPush = getSpecNum(ctx.player, ctx.spec, 'fooledBlockerCarelessMeter', 0);
        const crowdPx = getSpecNum(ctx.player, ctx.spec, 'crowdWithinNetPx', 240);
        if (carelessPush > 0) {
          for (let i = 0; i < ctx.players.length; i++) {
            const opp = ctx.players[i];
            if (opp.data.team === ctx.player.data.team) continue;
            if (Math.abs(opp.x - CONFIG.court.netX) <= crowdPx) {
              if (opp.condition) {
                opp.condition.meters.careless += carelessPush;
                const oppKit = getPlayerKit(opp);
                const immune = oppKit?.conditionProfile.immunities?.includes('careless') ?? false;
                if (
                  !immune &&
                  opp.condition.meters.careless >= 100 &&
                  opp.condition.kind === 'neutral'
                ) {
                  opp.condition.kind = 'careless';
                  opp.condition.remainingRallies = 2;
                  opp.condition.meters.careless = 0;
                  opp.condition.lastTransitionReason = 'fooled_by_kitten_dump';
                }
              }
            }
          }
        }

        if (ctx.player.data.specModifiers?.velvetBaitEngagedOnDump && ctx.player.condition) {
          ctx.player.condition.kind = 'engaged';
          ctx.player.condition.remainingRallies = Math.max(
            ctx.player.condition.remainingRallies,
            2
          );
          ctx.player.condition.lastTransitionReason = 'cn_nghiem_velvet_bait';
        }
      }
    },
    computeModifiers(player, _state, spec, ctx, acc) {
      if (ctx.isTipOrFeint || ctx.attackType === 'tip' || ctx.spikeVariant === 'tip_drop') {
        acc.attackMult *= getSpecNum(player, spec, 'dumpSpeedMult', 1.14);
        acc.feintDepthBonusPx += getSpecNum(player, spec, 'deepDumpBonusPx', 0);
      }
    },
  },

  far_stable_toss: {
    id: 'far_stable_toss',
    computeModifiers(player, _state, spec, _ctx, acc) {
      acc.timingWindowMult *= getSpecNum(player, spec, 'farTossStabilityMult', 1.12);
      if (typeof spec.params?.secondTouchErrorMult === 'number') {
        acc.defenseErrorMult *= getSpecNum(player, spec, 'secondTouchErrorMult', 1.0);
      }
    },
  },

  soft_second_toss: {
    id: 'soft_second_toss',
    onEvent(ctx) {
      if (ctx.eventName === 'onPointScored') {
        const payload = ctx.payload as MatchEventMap['onPointScored'];
        if (
          payload.pointWinner === ctx.player.data.team &&
          ctx.state.flags.sweetSpotSetArmed === true &&
          ctx.state.flags.sweetSpotHealedThisRally !== true
        ) {
          const healFrac = getSpecNum(
            ctx.player,
            ctx.spec,
            'healShieldFractionOnSweetSpotScore',
            0
          );
          if (healFrac > 0 && ctx.teamShield) {
            healTeamShield(ctx.teamShield, ctx.player.data.team, healFrac, true);
            ctx.state.flags.sweetSpotHealedThisRally = true;
          }
        }
      }
    },
    computeModifiers(player, _state, spec, _ctx, acc) {
      acc.defenseErrorMult *= getSpecNum(player, spec, 'secondTouchErrorMult', 0.85);
    },
  },

  read_block: {
    id: 'read_block',
    computeModifiers(player, _state, spec, _ctx, acc) {
      acc.timingWindowMult *= getSpecNum(player, spec, 'readBlockTimingMult', 1.18);
      acc.blockWidthMult *= getSpecNum(player, spec, 'readBlockWidthMult', 1.08);
    },
  },

  solid_blocking: {
    id: 'solid_blocking',
    computeModifiers(player, _state, spec, _ctx, acc) {
      acc.blockHeightMult *= getSpecNum(player, spec, 'blockHeightMult', 1.1);
      acc.blockReboundMult *= getSpecNum(player, spec, 'blockReboundMult', 1.15);
      acc.shieldDamageMult *= getSpecNum(player, spec, 'blockShieldDamageTakenMult', 0.82);
    },
  },

  block_evasion: {
    id: 'block_evasion',
    computeModifiers(player, _state, spec, _ctx, acc) {
      acc.speedMult *= getSpecNum(player, spec, 'evasionSpeedMult', 1.05);
    },
  },

  wide_wingspan: {
    id: 'wide_wingspan',
    computeModifiers(player, _state, spec, _ctx, acc) {
      acc.blockWidthMult *= getSpecNum(player, spec, 'wingspanWidthMult', 1.18);
      acc.blockHeightMult *= getSpecNum(player, spec, 'wingspanHeightMult', 1.06);
    },
  },

  perfect_defense: {
    id: 'perfect_defense',
    computeModifiers(player, _state, spec, _ctx, acc) {
      acc.defenseErrorMult *= getSpecNum(player, spec, 'defenseErrorMult', 0.72);
      acc.timingWindowMult *= getSpecNum(player, spec, 'receiveTimingWindowMult', 1.15);
    },
  },

  trail_vfx_override: {
    id: 'trail_vfx_override',
    onEvent(ctx) {
      if (ctx.eventName === 'onServeToss') {
        const vfxId = getSpecStr(
          ctx.spec,
          'trailVfxId',
          ctx.spec.visualHints?.trailVfxId ?? ctx.spec.id
        );
        ctx.ball.trailVfxId = vfxId;
        if (getSpecBool(ctx.spec, 'setsZapZapFlag', vfxId === 'zap_zap_trail')) {
          ctx.ball.zapZapTossActive = true;
        }
        ctx.state.flags.trailVfxActive = true;
      }
    },
    computeModifiers(_player, _state, spec, _ctx, acc) {
      acc.trailVfxId = getSpecStr(
        spec,
        'trailVfxId',
        spec.visualHints?.trailVfxId ?? spec.id
      );
    },
  },
};

// ============================================================================
// HIGH-LEVEL DETERMINISTIC QUERY HELPERS (SHARED BY ENGINE, AI, MECHANICS, JUMP)
// ============================================================================

export function canTriggerDoubleAirSwing(player: PlayerEntity): boolean {
  const spec = findCharacteristic(player, 'double_swing');
  if (!spec || player.grounded) return false;
  const state = ensureCharState(player);
  const maxAirSwings = getSpecNum(player, spec, 'maxAirSwings', 2);
  return state.airSwingCount < maxAirSwings && state.airSwingCooldown <= 0;
}

export function registerAirSwing(player: PlayerEntity): boolean {
  const spec = findCharacteristic(player, 'double_swing');
  const state = ensureCharState(player);
  state.airSwingCount += 1;
  state.isSecondAirSwing = state.airSwingCount >= 2;
  if (spec) {
    state.airSwingCooldown = getSpecNum(
      player,
      spec,
      'minIntervalSec',
      0.15,
      'doubleSpikeIntervalSec'
    );
  }
  return state.isSecondAirSwing;
}

export function computeCharacteristicJumpVelocity(
  player: PlayerEntity,
  baseJumpVel: number,
  modsJumpMult: number
): number | null {
  const approachSpec =
    findCharacteristic(player, 'energize_approach') ??
    findCharacteristic(player, 'gust_approach');
  if (approachSpec) {
    const state = ensureCharState(player);
    const rawGauge =
      approachSpec.primitive === 'gust_approach' &&
      typeof state.flags.gustCapturedGauge === 'number' &&
      state.flags.gustCapturedGauge > 0
        ? state.flags.gustCapturedGauge
        : state.gauge;
    const gauge = clamp(rawGauge / Math.max(0.01, state.maxGauge), 0, 1);
    const defaultMin = approachSpec.primitive === 'gust_approach' ? 1.08 : 1.0;
    const defaultMax = approachSpec.primitive === 'gust_approach' ? 1.34 : 1.25;
    const defaultCap = approachSpec.primitive === 'gust_approach' ? 1280 : 1240;
    const minMult = getSpecNum(player, approachSpec, 'minJumpHeightMult', defaultMin);
    const maxMult = getSpecNum(player, approachSpec, 'maxJumpHeightMult', defaultMax);
    const maxEffectiveVel = getSpecNum(player, approachSpec, 'maxEffectiveJumpVel', defaultCap);
    const heightMult = minMult + gauge * (maxMult - minMult);
    state.jumpHeightMult = heightMult;
    // Jump peak height scales with v^2, so velocity scales with sqrt(heightMult)
    const rawVel = baseJumpVel * modsJumpMult * Math.sqrt(heightMult);
    return -Math.min(maxEffectiveVel, rawVel);
  }

  const blockHoldSpec = findCharacteristic(player, 'block_hold_charge');
  if (blockHoldSpec) {
    const state = ensureCharState(player);
    const minGauge = getSpecNum(player, blockHoldSpec, 'minJumpBoostGauge', 0.18);
    const maxMult = getSpecNum(player, blockHoldSpec, 'maxJumpHeightMult', 1.25);
    const maxEffectiveVel = getSpecNum(player, blockHoldSpec, 'maxEffectiveJumpVel', 1220);
    const ratio = clamp(state.gauge / Math.max(0.01, state.maxGauge), 0, 1);
    const activeCharge =
      state.flags.blockHolding === true ||
      state.jumpHeightMult > 1.001 ||
      (Math.abs(player.x - CONFIG.court.netX) <= 170 && ratio >= minGauge);
    if (!activeCharge) return null;
    const heightMult = Math.max(state.jumpHeightMult || 1, 1 + ratio * (maxMult - 1));
    state.jumpHeightMult = heightMult;
    const rawVel = baseJumpVel * modsJumpMult * Math.sqrt(heightMult);
    return -Math.min(maxEffectiveVel, rawVel);
  }

  return null;
}

export function resetPlayerCharacteristicsOnLanding(player: PlayerEntity): void {
  const state = ensureCharState(player);
  const active = getActiveCharacteristics(player);
  if (active.length === 0) {
    state.airSwingCount = 0;
    state.airSwingCooldown = 0;
    state.isSecondAirSwing = false;
    state.charging = false;
    state.midairChargeRatio = 0;
    return;
  }
  for (let i = 0; i < active.length; i++) {
    const spec = active[i];
    PRIMITIVE_HANDLERS[spec.primitive]?.onLanding?.(player, state, spec);
  }
}

export interface HighThirdBallParams {
  apexLiftPx: number;
  minVy: number;
  flightTimeBonusSec: number;
  deepTargetOffsetFromNet: number;
  aimShiftPx: number;
}

export function getHighThirdBallParams(player: PlayerEntity): HighThirdBallParams | null {
  const spec = findCharacteristic(player, 'high_3rd_ball');
  if (!spec) return null;
  return {
    apexLiftPx: getSpecNum(player, spec, 'apexLiftPx', 92),
    minVy: getSpecNum(player, spec, 'minVy', -820),
    flightTimeBonusSec: getSpecNum(player, spec, 'flightTimeBonusSec', 0.34),
    deepTargetOffsetFromNet: getSpecNum(player, spec, 'deepTargetOffsetFromNet', 415),
    aimShiftPx: getSpecNum(player, spec, 'aimShiftPx', 95),
  };
}

export function shouldOverrideServeTossTrail(player: PlayerEntity): string | null {
  const spec = findCharacteristic(player, 'trail_vfx_override');
  if (!spec) return null;
  return getSpecStr(spec, 'trailVfxId', spec.visualHints?.trailVfxId ?? spec.id);
}

export function shouldTriggerBlockEvasion(
  player: PlayerEntity,
  prediction: BallPrediction,
  opponentBlockerNearNet: boolean
): boolean {
  if (!hasCharacteristic(player, 'block_evasion')) return false;
  return prediction.valid && opponentBlockerNearNet;
}

export function shouldTriggerSetterDumpGap(
  player: PlayerEntity,
  opponents: readonly PlayerEntity[]
): boolean {
  const spec = findCharacteristic(player, 'setter_dump_gap');
  if (!spec || player.data.role !== 'S') return false;
  const minGapPx = getSpecNum(player, spec, 'minBlockerGapPx', 150);
  const netX = CONFIG.court.netX;
  for (let i = 0; i < opponents.length; i++) {
    const opp = opponents[i];
    if (Math.abs(opp.x - netX) < minGapPx && !opp.grounded) {
      return false;
    }
  }
  return Math.abs(player.x - netX) < 155;
}

export interface AiApproachGaugeDecision {
  handled: boolean;
  shouldJumpNow: boolean;
  startedCharging: boolean;
}

export function getPlayerSkillMode(player: PlayerEntity): 'stance' | 'rally' | 'passive' {
  if (hasCharacteristic(player, 'stance_switch')) return 'stance';
  const rallySpec = findCharacteristic(player, 'rally_buff');
  if (rallySpec && getSpecStr(rallySpec, 'triggerMode', 'toggle') === 'toggle') {
    return 'rally';
  }
  return 'passive';
}

export function canTriggerCharacteristicSkill(player: PlayerEntity): boolean {
  const mode = getPlayerSkillMode(player);
  const state = ensureCharState(player);
  if (mode === 'stance') return true;
  if (mode === 'rally') return !state.rallyActive && player.stamina >= 12;
  return false;
}

export function executeCharacteristicSkillActivation(player: PlayerEntity): {
  activated: boolean;
  mode: 'stance' | 'rally' | 'passive';
  toggledStance: string | null;
  staminaCost: number;
} {
  const mode = getPlayerSkillMode(player);
  const state = ensureCharState(player);
  if (mode === 'stance') {
    const spec = findCharacteristic(player, 'stance_switch');
    const stanceA = spec ? getSpecStr(spec, 'stanceA', 'allegro') : 'allegro';
    const stanceB = spec ? getSpecStr(spec, 'stanceB', 'adagio') : 'adagio';
    const current = state.stance ?? stanceA;
    state.stance = current === stanceA ? stanceB : stanceA;
    if (spec && getSpecBool(spec, 'grantsCelestialStackOnSwitch', true)) {
      const stackKey = getSpecStr(spec, 'celestialStackKey', 'celestial');
      const maxStacks = getSpecNum(player, spec, 'celestialMaxStacks', 5);
      const nextStacks = Math.min(maxStacks, (state.stacks[stackKey] ?? 0) + 1);
      state.stacks[stackKey] = nextStacks;
      const eclipseThresh = player.data.specModifiers?.celestialConvertDiscouragedAtStacks ?? 0;
      if (eclipseThresh > 0 && nextStacks >= eclipseThresh && player.condition?.kind === 'discouraged') {
        player.condition.kind = 'engaged';
        player.condition.remainingRallies = Math.max(player.condition.remainingRallies, 2);
        player.condition.lastTransitionReason = 'celeste_celestial_eclipse';
      }
    }
    return { activated: true, mode, toggledStance: state.stance, staminaCost: 0 };
  }
  if (mode === 'rally' && !state.rallyActive && player.stamina >= 12) {
    state.rallyActive = true;
    return { activated: true, mode, toggledStance: null, staminaCost: 12 };
  }
  return { activated: false, mode, toggledStance: null, staminaCost: 0 };
}

export function getPlayerGaugeMeta(player: PlayerEntity): {
  active: boolean;
  gauge: number;
  color: string;
  label: string;
  threshold: number;
} {
  const state = ensureCharState(player);
  const ratio = clamp(state.gauge / Math.max(0.01, state.maxGauge), 0, 1);
  const gust = findCharacteristic(player, 'gust_approach');
  if (gust) {
    return {
      active: state.charging || state.flags.gustDashing === true || ratio > 0.02,
      gauge: ratio,
      color: gust.visualHints?.primaryColor ?? '#E11D48',
      label: gust.name,
      threshold: getSpecNum(player, gust, 'aiMinGaugeToJump', 0.58),
    };
  }
  const energize = findCharacteristic(player, 'energize_approach');
  if (energize) {
    return {
      active: state.charging || ratio > 0.02,
      gauge: ratio,
      color: energize.visualHints?.primaryColor ?? '#FFE135',
      label: 'Energize',
      threshold: getSpecNum(player, energize, 'aiMinGaugeToJump', 0.62),
    };
  }
  const midair = findCharacteristic(player, 'midair_hold_charge');
  if (midair) {
    return {
      active: state.flags.midairHolding === true || ratio > 0.02,
      gauge: ratio,
      color: midair.visualHints?.primaryColor ?? player.data.skill.auraColor,
      label: midair.name,
      threshold: getSpecNum(player, midair, 'fullChargeThreshold', 0.8),
    };
  }
  const blockHold = findCharacteristic(player, 'block_hold_charge');
  if (blockHold) {
    return {
      active: state.flags.blockHolding === true || ratio > 0.02,
      gauge: ratio,
      color: blockHold.visualHints?.primaryColor ?? player.data.skill.auraColor,
      label: blockHold.name,
      threshold: getSpecNum(player, blockHold, 'unbreakableThreshold', 0.78),
    };
  }
  const groundGauge = findCharacteristic(player, 'ground_passive_gauge');
  if (groundGauge) {
    return {
      active: ratio > 0.02,
      gauge: ratio,
      color: groundGauge.visualHints?.primaryColor ?? player.data.skill.auraColor,
      label: groundGauge.name,
      threshold: 0.85,
    };
  }
  const serveHold = findCharacteristic(player, 'serve_hold_charge');
  if (serveHold) {
    return {
      active: state.flags.serveCharging === true || ratio > 0.02,
      gauge: ratio,
      color: serveHold.visualHints?.primaryColor ?? player.data.skill.auraColor,
      label: serveHold.name,
      threshold: 0.85,
    };
  }
  return {
    active: false,
    gauge: 0,
    color: player.data.skill.auraColor,
    label: player.data.skill.name,
    threshold: 0.8,
  };
}

export function getPlayerActiveStacksHud(
  player: PlayerEntity
): Array<{ label: string; count: number }> {
  const state = player.charState;
  if (!state) return [];
  const entries: Array<{ label: string; count: number }> = [];
  if ((state.stacks.momentum ?? 0) > 0) {
    entries.push({ label: 'Đà', count: state.stacks.momentum });
  }
  if ((state.stacks.ace_blocker ?? 0) > 0) {
    entries.push({ label: 'Chắn', count: state.stacks.ace_blocker });
  }
  if ((state.stacks.celestial ?? 0) > 0) {
    entries.push({ label: 'Tinh Tú', count: state.stacks.celestial });
  }
  if ((state.stacks.paradox_echo ?? 0) > 0) {
    entries.push({ label: 'Nghịch Lý', count: state.stacks.paradox_echo });
  }
  if ((state.stacks.north_star ?? 0) > 0) {
    entries.push({ label: 'Bắc Đẩu', count: state.stacks.north_star });
  }
  if ((state.stacks.concentration ?? 0) > 0) {
    entries.push({ label: 'Tập Trung', count: state.stacks.concentration });
  }
  return entries;
}

export function shouldAIActivateCharacteristicSkill(
  player: PlayerEntity,
  _ball: BallEntity,
  rules: MatchRulesState,
  aiActionType: 'RECEIVE' | 'DIVE' | 'SET' | 'SPIKE' | 'BLOCK' | null
): boolean {
  const mode = getPlayerSkillMode(player);
  const state = ensureCharState(player);
  if (mode === 'rally' && !state.rallyActive && player.stamina >= 12) {
    if (player.data.role === 'S') {
      return aiActionType === 'SET' || player.aiState === 'Set';
    }
    if (player.data.role === 'WS') {
      return aiActionType === 'SPIKE' || (player.aiState === 'Spike' && !player.grounded);
    }
    return (
      aiActionType === 'BLOCK' ||
      (player.aiState === 'Block' && Math.abs(player.x - CONFIG.court.netX) < 120)
    );
  }
  if (mode === 'stance') {
    const spec = findCharacteristic(player, 'stance_switch');
    const stanceA = spec ? getSpecStr(spec, 'stanceA', 'allegro') : 'allegro';
    const stanceB = spec ? getSpecStr(spec, 'stanceB', 'adagio') : 'adagio';
    const team = player.data.team;
    const myScore = team === 'left' ? rules.leftScore : rules.rightScore;
    const oppScore = team === 'left' ? rules.rightScore : rules.leftScore;
    const desired = oppScore > myScore ? stanceB : stanceA;
    return (state.stance ?? stanceA) !== desired && (aiActionType === 'SET' || player.aiState === 'Set');
  }
  return false;
}

/**
 * Data-driven AI decision helper for `energize_approach` and `gust_approach` characters.
 * Returns `{ handled: false }` for characters without an approach gauge primitive.
 */
export function evaluateAiApproachGauge(
  player: PlayerEntity,
  airInterceptTime: number,
  ballHighEnough: boolean,
  distToJumpSpot: number,
  requiredJumpTime: number,
  dt: number
): AiApproachGaugeDecision {
  const spec =
    findCharacteristic(player, 'energize_approach') ??
    findCharacteristic(player, 'gust_approach');
  if (!spec) {
    return { handled: false, shouldJumpNow: false, startedCharging: false };
  }
  const isGust = spec.primitive === 'gust_approach';
  const state = ensureCharState(player);
  const triggerEta = getSpecNum(player, spec, 'aiChargeTriggerEtaSec', 1.35);
  const minGaugeToJump = getSpecNum(player, spec, 'aiMinGaugeToJump', isGust ? 0.58 : 0.62);
  const emergencyMargin = getSpecNum(player, spec, 'aiEmergencyJumpEtaMarginSec', 0.06);
  const chargeDuration = Math.max(0.1, getSpecNum(player, spec, 'chargeDurationSec', isGust ? 0.72 : 1.2));

  let startedCharging = false;
  let shouldJumpNow = false;

  if (
    player.grounded &&
    ballHighEnough &&
    airInterceptTime <= triggerEta &&
    airInterceptTime >= 0.08 &&
    distToJumpSpot < (isGust ? 210 : 175)
  ) {
    if (!state.charging) {
      state.charging = true;
      state.gauge = Math.max(state.gauge, 0.04);
      state.fullHoldTimer = 0;
      if (isGust) {
        state.flags.gustDashing = true;
        state.flags.gustCapturedGauge = state.gauge;
      }
      startedCharging = true;
    } else {
      const rateScale = isGust ? clamp(Math.max(1.0, Math.abs(player.vx) / 210), 0.9, 1.55) : 1;
      state.gauge = clamp(state.gauge + (dt * rateScale) / chargeDuration, 0, state.maxGauge);
      if (isGust) {
        state.flags.gustDashing = true;
        state.flags.gustCapturedGauge = state.gauge;
      }
    }

    const timeForJump = requiredJumpTime + 0.08;
    const readyByGauge = state.gauge >= minGaugeToJump && airInterceptTime <= timeForJump + 0.08;
    const mustJumpNow = airInterceptTime <= timeForJump + emergencyMargin;

    if (distToJumpSpot < (isGust ? 96 : 88) && (readyByGauge || mustJumpNow)) {
      shouldJumpNow = true;
      if (isGust) {
        state.flags.gustDashing = false;
        state.flags.gustLaunchedJump = true;
        state.flags.gustCapturedGauge = Math.max(0.28, state.gauge);
      }
    }
  }

  return { handled: true, shouldJumpNow, startedCharging };
}
