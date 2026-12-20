import {
  computeCharacteristicJumpVelocity,
  getCharacteristicModifiers,
  resetPlayerCharacteristicsOnLanding,
} from './characteristics/index.ts';
import { getCharacterGameplayModifiers } from './characterSystem.ts';
import { CONFIG } from './config.ts';
import { isMirrorParadoxSynergyActive, MIRROR_PARADOX_JUMP_MULT } from './synergy.ts';
import type { ApproachJumpStage, BallEntity, PlayerEntity } from './types.ts';

// Pure 8-stage Spike Approach, Extreme Jump Height & Aerial Movement controller.
// Decoupled from rendering and Canvas state so it can be deterministically unit-tested.
// Stages:
// IDLE -> APPROACH_RUN -> PLANT_STEP -> JUMP_ASCEND -> HANG_APEX -> SPIKE_SWING -> DESCENT -> LANDING_RECOVERY

export interface ApproachStepInput {
  moveDir: number;
  jumpJustPressed: boolean;
  jumpHeld: boolean;
  nearNetBlock?: boolean;
  dt: number;
}

export interface ApproachStepResult {
  stage: ApproachJumpStage;
  triggerTakeoff: boolean;
  enteredStage: ApproachJumpStage | null;
}

// Universal Charge Jump ("Hold to crouch/charge -> Release to jump + Boom Jump") constants
export const UNIVERSAL_CHARGE_DURATION_SEC = 0.52;
export const UNIVERSAL_BOOM_ZONE_MIN = 0.72;
export const UNIVERSAL_BOOM_ZONE_MAX = 0.96;
export const UNIVERSAL_QUICK_TAP_SEC = 0.08;
export const UNIVERSAL_OVERHOLD_SEC = 1.15;

export interface UniversalJumpChargeInput {
  chargeHeld: boolean;
  chargeJustPressed: boolean;
  chargeJustReleased: boolean;
  dt: number;
  /** True for characters whose dedicated characteristic (energize_approach / gust_approach) drives jump velocity */
  hasSpecialApproach?: boolean;
}

export interface UniversalJumpChargeResult {
  charging: boolean;
  ratio: number;
  inBoomZone: boolean;
  shouldLaunch: boolean;
  launchedBoomJump: boolean;
  quickTapLaunch: boolean;
}

/**
 * Pure state-machine step for Universal Charge Jump (The Spike Cross feel):
 * - Hold Jump/Spike on ground -> crouch/charge up to 1.0 in ~0.52s
 * - Release in Gold Boom Zone [0.72..0.96] -> BOOM JUMP! (+10% vertical takeoff velocity)
 * - Quick tap (< 0.08s) -> crisp quick hop (0.94x base) so reactive plays never stall
 */
export function stepUniversalJumpCharge(
  player: PlayerEntity,
  input: UniversalJumpChargeInput
): UniversalJumpChargeResult {
  const dt = Math.max(0, input.dt);

  if (!player.grounded) {
    player.jumpChargeActive = false;
    player.jumpChargeHoldSec = 0;
    return {
      charging: false,
      ratio: player.jumpChargeRatio ?? 0,
      inBoomZone: false,
      shouldLaunch: false,
      launchedBoomJump: false,
      quickTapLaunch: false,
    };
  }

  let active = Boolean(player.jumpChargeActive);
  let ratio = Math.max(0, Math.min(1, player.jumpChargeRatio ?? 0));
  let holdSec = Math.max(0, player.jumpChargeHoldSec ?? 0);

  if (!active && input.chargeJustPressed) {
    active = true;
    ratio = 0.14;
    holdSec = dt;
    player.jumpChargePeakBoom = false;
  } else if (active && input.chargeHeld) {
    holdSec += dt;
    if (holdSec <= UNIVERSAL_OVERHOLD_SEC) {
      ratio = Math.min(1, ratio + dt / UNIVERSAL_CHARGE_DURATION_SEC);
    } else {
      // Gentle fatigue settle if held way past full so player feels sweet-spot timing
      ratio = Math.max(0.78, ratio - dt * 0.35);
    }
  }

  if (active && (input.chargeJustReleased || !input.chargeHeld)) {
    const quickTap = holdSec <= UNIVERSAL_QUICK_TAP_SEC;
    const inBoom =
      !quickTap && ratio >= UNIVERSAL_BOOM_ZONE_MIN && ratio <= UNIVERSAL_BOOM_ZONE_MAX;
    player.jumpChargeActive = false;
    player.jumpChargeHoldSec = 0;
    player.jumpChargeRatio = quickTap ? 0.35 : ratio;
    player.jumpChargePeakBoom = inBoom;
    return {
      charging: false,
      ratio: player.jumpChargeRatio,
      inBoomZone: inBoom,
      shouldLaunch: true,
      launchedBoomJump: inBoom,
      quickTapLaunch: quickTap,
    };
  }

  if (!active && ratio > 0) {
    ratio = Math.max(0, ratio - dt * 3.2);
  }

  player.jumpChargeActive = active;
  player.jumpChargeRatio = ratio;
  player.jumpChargeHoldSec = active ? holdSec : 0;

  return {
    charging: active,
    ratio,
    inBoomZone: active && ratio >= UNIVERSAL_BOOM_ZONE_MIN && ratio <= UNIVERSAL_BOOM_ZONE_MAX,
    shouldLaunch: false,
    launchedBoomJump: false,
    quickTapLaunch: false,
  };
}

/**
 * Computes extreme volleyball vertical takeoff velocity from character Jump stat,
 * active skills, stamina fatigue, captured forward approach momentum, and Mirror Paradox set synergy.
 */
export function computeSpikeJumpVelocity(
  player: PlayerEntity,
  teamPlayers?: readonly PlayerEntity[],
  ball?: Pick<BallEntity, 'lastSetPlayerId' | 'lastTouchTeam'>
): number {
  const mods = getCharacterGameplayModifiers(player, teamPlayers);
  const cleanId = player.data.id.replace(/^seat_\d+_/, '');
  const setterCleanId = ball?.lastSetPlayerId?.replace(/^seat_\d+_/, '') ?? null;
  const mirrorParadoxBoost =
    cleanId === 'nc_nhan' &&
    setterCleanId === 'cn_nghiem' &&
    ball?.lastTouchTeam === player.data.team &&
    teamPlayers !== undefined &&
    isMirrorParadoxSynergyActive(teamPlayers, player.data.team);
  const synergyVelScale = mirrorParadoxBoost ? Math.sqrt(MIRROR_PARADOX_JUMP_MULT) : 1;

  const charJumpVel = computeCharacteristicJumpVelocity(
    player,
    CONFIG.physics.playerBaseJumpVel,
    mods.jumpMult
  );
  if (charJumpVel !== null) {
    if (mirrorParadoxBoost && player.charState) {
      player.charState.jumpHeightMult = (player.charState.jumpHeightMult || 1) * MIRROR_PARADOX_JUMP_MULT;
    }
    const specialBoomBonus = player.jumpChargePeakBoom ? 1.035 : 1.0;
    return charJumpVel * synergyVelScale * specialBoomBonus;
  }
  const momentum = Math.max(0, Math.min(1, player.approachMomentum ?? 0));
  const approachBonus = 1 + momentum * CONFIG.jump.maxApproachJumpBonus;
  const chargeRatio = Math.max(0, Math.min(1, player.jumpChargeRatio ?? 0));
  // Universal Charge Jump multiplier:
  // - AI / default uncharged (ratio === 0): 1.0x
  // - Boom Jump sweet-spot [0.72..0.96]: 1.10x explosive max height!
  // - Regular charged jump: smooth 0.94x (quick tap) -> 1.06x (high charge)
  const chargeMult =
    player.jumpChargePeakBoom
      ? 1.1
      : chargeRatio > 0.001
        ? 0.94 + chargeRatio * 0.12
        : 1.0;
  const rawVel = CONFIG.physics.playerBaseJumpVel * mods.jumpMult * approachBonus * chargeMult;
  return -Math.min(CONFIG.jump.maxEffectiveJumpVel * 1.06, rawVel) * synergyVelScale;
}

/**
 * Computes gravity acceleration (px/s^2) with an athletic hang-time curve around apex
 * when jump is held and a crisp descent curve afterward.
 */
export function computeEffectiveAirGravity(player: PlayerEntity, jumpHeld: boolean): number {
  if (player.grounded) return CONFIG.physics.playerGravity;

  const charMods = getCharacteristicModifiers(player, {
    isBlocking: player.blockingActiveTimer > 0,
  });
  let baseGravity = CONFIG.physics.playerGravity;
  const isHangWindow = Math.abs(player.vy) <= CONFIG.jump.hangApexVyThreshold;
  if (isHangWindow && jumpHeld) {
    baseGravity = CONFIG.physics.playerGravity * CONFIG.jump.apexGravityScale;
  } else if (player.vy > CONFIG.jump.hangApexVyThreshold) {
    baseGravity = CONFIG.physics.playerGravity * CONFIG.jump.descentGravityScale;
  }
  return baseGravity * charMods.airGravityScale;
}

/**
 * Steps responsive mid-air horizontal steering driven by pre-takeoff horizontal carry,
 * stat-capped speed, reduced sudden reversal during full-speed approaches,
 * and natural forward carry when coasting.
 */
export function stepAerialMovement(
  player: PlayerEntity,
  moveDir: number,
  dt: number,
  speedFactor: number = 1
): number {
  const mods = getCharacterGameplayModifiers(player);
  const maxAirSpeed =
    CONFIG.physics.playerBaseSpeed *
    mods.speedMult *
    speedFactor *
    CONFIG.physics.playerMaxAirSpeedFactor;

  const takeoffCarrySpeed = Math.abs(player.takeoffVx ?? 0);
  const carryRatio = Math.max(
    0,
    Math.min(1, takeoffCarrySpeed / Math.max(120, CONFIG.physics.playerBaseSpeed * mods.speedMult))
  );
  const approachCommit = Math.max(Math.max(0, Math.min(1, player.approachMomentum ?? 0)), carryRatio);

  let accel = CONFIG.physics.playerAccelAir * mods.speedMult;
  if (player.approachStage === 'HANG_APEX') {
    accel *= CONFIG.jump.airApexSteeringBoost;
  }

  if (moveDir !== 0) {
    const reversing = player.vx !== 0 && Math.sign(moveDir) !== Math.sign(player.vx);
    // Standing jumps stay agile; full-speed running approaches resist instant backward snapping
    const reversalMomentumScale = reversing
      ? Math.max(0.58, 1 - approachCommit * CONFIG.jump.airReversalMomentumDamping)
      : 1;
    const effectiveAccel = reversing
      ? accel * CONFIG.jump.airBrakeBoost * reversalMomentumScale
      : accel;
    player.vx += moveDir * effectiveAccel * dt;
    if (Math.abs(player.vx) > maxAirSpeed) {
      player.vx = Math.sign(player.vx) * maxAirSpeed;
    }
  } else {
    // Preserve natural horizontal carry from running takeoff when coasting
    const coastDamping =
      CONFIG.jump.airCoastDamping * (1 - carryRatio * 0.42);
    player.vx *= Math.exp(-Math.max(0.65, coastDamping) * dt);
  }

  return player.vx;
}

/**
 * Records touchdown impact absorption into LANDING_RECOVERY and syncs rig landing timer.
 */
export function beginLandingRecovery(player: PlayerEntity, impactVy: number): void {
  const highImpact = impactVy >= CONFIG.physics.playerBaseJumpVel * 0.78;
  player.approachStage = 'LANDING_RECOVERY';
  player.approachStageTimer = 0;
  player.landingRecoveryTimer = highImpact
    ? CONFIG.jump.landingRecoveryHighImpactSec
    : CONFIG.jump.landingRecoveryBaseSec;
  if (player.rig) {
    player.rig.landRecoverTimer = Math.max(
      player.rig.landRecoverTimer ?? 0,
      player.landingRecoveryTimer
    );
  }
  player.approachMomentum = 0;
  player.takeoffVx = 0;
  player.jumpTakeoffBoost = 0;
  player.jumpHeldThisJump = false;
  player.jumpChargeActive = false;
  player.jumpChargeRatio = 0;
  player.jumpChargeHoldSec = 0;
  player.jumpChargePeakBoom = false;
  resetPlayerCharacteristicsOnLanding(player);
}

/**
 * Advances the 8-stage Spike Approach & Jump state machine and indicates whether
 * a vertical jump takeoff impulse should fire on this tick.
 */
export function stepApproachAndJumpState(
  player: PlayerEntity,
  input: ApproachStepInput
): ApproachStepResult {
  const dt = Math.max(0, input.dt);
  const prevStage: ApproachJumpStage =
    player.approachStage ?? (player.grounded ? 'IDLE' : 'JUMP_ASCEND');
  const mods = getCharacterGameplayModifiers(player);
  const swPhase = player.spikeWindowPhase ?? 'none';
  const isSwinging =
    swPhase === 'windup' ||
    swPhase === 'contact_prep' ||
    swPhase === 'contact_window' ||
    swPhase === 'follow_through';

  // Airborne stages: allow single-use coyote-time takeoff first, else JUMP_ASCEND -> HANG_APEX <-> SPIKE_SWING -> DESCENT
  if (!player.grounded) {
    if (
      player.coyoteTimer > 0 &&
      player.vy >= 0 &&
      (input.jumpJustPressed || player.jumpBufferTimer > 0)
    ) {
      player.coyoteTimer = 0;
      player.jumpBufferTimer = 0;
      player.landingRecoveryTimer = 0;
      player.approachStage = 'JUMP_ASCEND';
      player.approachStageTimer = 0;
      player.jumpHeldThisJump = input.jumpHeld;
      player.takeoffVx = player.vx * CONFIG.jump.airMomentumCarryScale;
      player.vx = player.takeoffVx;
      player.jumpTakeoffBoost = Math.max(0, Math.min(1, player.approachMomentum ?? 0)) * CONFIG.jump.maxApproachJumpBonus;
      return {
        stage: 'JUMP_ASCEND',
        triggerTakeoff: true,
        enteredStage: 'JUMP_ASCEND',
      };
    }

    player.landingRecoveryTimer = 0;
    if (!input.jumpHeld && player.jumpHeldThisJump) {
      player.jumpHeldThisJump = false;
    }

    let nextStage: ApproachJumpStage;
    if (isSwinging) {
      nextStage = 'SPIKE_SWING';
    } else if (Math.abs(player.vy) <= CONFIG.jump.hangApexVyThreshold) {
      nextStage = 'HANG_APEX';
    } else if (player.vy < 0) {
      nextStage = 'JUMP_ASCEND';
    } else {
      nextStage = 'DESCENT';
    }

    player.approachStage = nextStage;
    player.approachStageTimer =
      nextStage === prevStage ? (player.approachStageTimer ?? 0) + dt : dt;

    return {
      stage: nextStage,
      triggerTakeoff: false,
      enteredStage: nextStage !== prevStage ? nextStage : null,
    };
  }

  // Grounded stages: IDLE <-> APPROACH_RUN -> PLANT_STEP (+ LANDING_RECOVERY)
  let momentum = Math.max(0, Math.min(1, player.approachMomentum ?? 0));
  let recoveryTimer = Math.max(0, player.landingRecoveryTimer ?? 0);
  if (recoveryTimer > 0) {
    recoveryTimer = Math.max(0, recoveryTimer - dt);
    player.landingRecoveryTimer = recoveryTimer;
  }

  const forwardSpeed = player.vx * player.facing;
  const maxRunSpeed = Math.max(120, CONFIG.physics.playerBaseSpeed * mods.speedMult);
  const hasJumpIntent = input.jumpJustPressed || player.jumpBufferTimer > 0;
  const canTakeoffFromGround = player.grounded || player.coyoteTimer > 0;

  let nextStage: ApproachJumpStage = prevStage;
  let triggerTakeoff = false;

  // Handle touchdown transition if grounded occurred outside beginLandingRecovery
  if (
    prevStage === 'JUMP_ASCEND' ||
    prevStage === 'HANG_APEX' ||
    prevStage === 'SPIKE_SWING' ||
    prevStage === 'DESCENT'
  ) {
    beginLandingRecovery(player, Math.abs(player.vy));
    recoveryTimer = player.landingRecoveryTimer ?? CONFIG.jump.landingRecoveryBaseSec;
    momentum = 0;
    nextStage = 'LANDING_RECOVERY';
  }

  if (hasJumpIntent && canTakeoffFromGround) {
    // Instant takeoff if already planted, jumping near net for a block, or below approach threshold
    const needsMicroPlant =
      prevStage !== 'PLANT_STEP' &&
      !input.nearNetBlock &&
      momentum >= CONFIG.jump.takeoffPlantMinMomentum;

    if (needsMicroPlant) {
      nextStage = 'PLANT_STEP';
      player.approachStageTimer = 0;
      player.jumpBufferTimer = Math.max(player.jumpBufferTimer, CONFIG.physics.jumpBufferTime);
    } else if (
      prevStage === 'PLANT_STEP' &&
      momentum >= CONFIG.jump.takeoffPlantMinMomentum &&
      !input.jumpJustPressed &&
      (player.approachStageTimer ?? 0) + dt < CONFIG.jump.takeoffPlantDelaySec
    ) {
      // Finish the crisp 2-tick plant compression before launching upward
      nextStage = 'PLANT_STEP';
      player.approachStageTimer = (player.approachStageTimer ?? 0) + dt;
      player.jumpBufferTimer = Math.max(player.jumpBufferTimer, CONFIG.physics.jumpBufferTime);
    } else {
      triggerTakeoff = true;
      nextStage = 'JUMP_ASCEND';
      player.coyoteTimer = 0;
      player.jumpBufferTimer = 0;
      player.approachStageTimer = 0;
      player.landingRecoveryTimer = 0;
      player.jumpHeldThisJump = input.jumpHeld;
      // Carry pre-takeoff horizontal velocity into the jump arc within character speed cap
      const maxTakeoffCarry = maxRunSpeed * CONFIG.physics.playerMaxAirSpeedFactor;
      const carryVx = player.vx * CONFIG.jump.airMomentumCarryScale;
      player.takeoffVx = Math.max(-maxTakeoffCarry, Math.min(maxTakeoffCarry, carryVx));
      player.vx = player.takeoffVx;
      player.jumpTakeoffBoost = momentum * CONFIG.jump.maxApproachJumpBonus;
    }
  } else if (forwardSpeed >= CONFIG.jump.approachMinForwardSpeed && input.moveDir === player.facing) {
    nextStage = 'APPROACH_RUN';
    const speedRatio = Math.min(1.18, forwardSpeed / maxRunSpeed);
    momentum = Math.min(1, momentum + (dt / CONFIG.jump.approachBuildTimeSec) * speedRatio);
    player.approachStageTimer =
      prevStage === 'APPROACH_RUN' ? (player.approachStageTimer ?? 0) + dt : dt;
    player.landingRecoveryTimer = 0;
  } else if (
    prevStage === 'APPROACH_RUN' &&
    momentum >= 0.24 &&
    forwardSpeed < CONFIG.jump.approachMinForwardSpeed
  ) {
    // Player braked/planted out of a forward run -> preserve momentum across the plant window
    nextStage = 'PLANT_STEP';
    player.approachStageTimer = dt;
  } else if (
    prevStage === 'PLANT_STEP' &&
    (player.approachStageTimer ?? 0) + dt < CONFIG.jump.plantWindowSec &&
    momentum >= 0.2
  ) {
    nextStage = 'PLANT_STEP';
    player.approachStageTimer = (player.approachStageTimer ?? 0) + dt;
  } else if (recoveryTimer > 0) {
    nextStage = 'LANDING_RECOVERY';
    player.approachStageTimer =
      prevStage === 'LANDING_RECOVERY' ? (player.approachStageTimer ?? 0) + dt : dt;
    momentum = Math.max(0, momentum - CONFIG.jump.approachDecayPerSec * dt);
  } else {
    nextStage = 'IDLE';
    player.approachStageTimer = prevStage === 'IDLE' ? (player.approachStageTimer ?? 0) + dt : dt;
    momentum = Math.max(0, momentum - CONFIG.jump.approachDecayPerSec * dt);
  }

  player.approachMomentum = momentum;
  player.approachStage = nextStage;

  return {
    stage: nextStage,
    triggerTakeoff,
    enteredStage: nextStage !== prevStage ? nextStage : null,
  };
}
