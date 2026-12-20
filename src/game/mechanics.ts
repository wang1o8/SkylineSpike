import {
  getCharacteristicModifiers,
  getHighThirdBallParams,
  hasCharacteristic,
  type CharacteristicModifiers,
} from './characteristics/index.ts';
import { CONFIG, HITBOX, NISHIKAWA_CONFIG } from './config.ts';
import { getCharacterGameplayModifiers } from './characterSystem.ts';
import {
  computeContactHeightMeters,
  getBlockHitbox,
  getPlayerHitboxes,
  solveBallisticVelocity,
} from './physics.ts';
import { getSetterPersonality, type SetterPersonalityId } from './setterPersonality.ts';
import { computePoseRigJoints, computeTargetPose } from './rig.ts';
import { evaluateBlockTimingWithBias } from './rules.ts';
import type {
  AttackType,
  BallEntity,
  BlockOutcomeKind,
  BlockQuality,
  Difficulty,
  PlayerEntity,
  ServeType,
  SetStyle,
  SpikeVariant,
  TimingBias,
  TimingGrade,
} from './types';

// Pure volleyball contact mechanics (Attacks, Sets, Receives, Blocks, Serves)
// decoupled from animation and Canvas rendering.
// Features:
// - Rig-attached circle Hand Contact Zone check for the independent Spike Contact Window
// - Unified resolveSpikeModifiers() 6-factor Spike Power computation shared by Attack & Variant launches
// - True ballistic target-zone solver with forward-simulated net clearance & landing verification
//   for Cross-Court, Straight, Deep, Quick, Open, Pipe, Fast, Tip, and Roll Shot!

export interface SpikeHandContactZone {
  handX: number;
  handY: number;
  radius: number;
}

export interface AttackLaunchResult {
  attackType: AttackType;
  spikeVariant?: SpikeVariant;
  vx: number;
  vy: number;
  spin: number;
  angularVelocity: number;
  speed: number;
  angleDeg: number;
  targetX: number;
  expectedNetClearanceY: number;
  isSpecial: boolean;
  shotLabel: string;
  contactHeightMeters?: number;
  slidingPiercePower?: number;
  shieldDamageMult?: number;
  isThunderSpike?: boolean;
  isTopspinFeint?: boolean;
  contactZone?: 'SWEET_FRONT' | 'CROWN' | 'BEHIND_HEAD' | 'LOW_LATE';
}

export type SpikeContactZone = 'SWEET_FRONT' | 'CROWN' | 'BEHIND_HEAD' | 'LOW_LATE';

export interface ContactPointSpikeEvaluation {
  zone: SpikeContactZone;
  angleDeg: number;
  speedBonusMult: number;
  allowNetError: boolean;
  allowOutError: boolean;
  relX: number;
  relY: number;
}

/**
 * Computes direct Contact-Point Driven spike launch angle from relative ball-to-head geometry
 * (The Spike Cross feel):
 * - SWEET_FRONT (high in front of forehead): steep downward slam into the 3m zone (+6% snap)
 * - CROWN (directly overhead): sharp mid-court drive
 * - BEHIND_HEAD (behind head): flatter/lifted deep drive (risk of sailing out if far behind)
 * - LOW_LATE (near/below net tape): genuine net-clip risk on Normal/Hard when mistimed
 */
/**
 * Verifies whether a downward spike can safely use zero-gravity straight-line laser flight
 * without clipping the net or overshooting the opponent's baseline.
 * Strictly forbids flat/upward shots (vy <= 140) that would otherwise fly out of the stadium!
 */
export function canSafelyUseStraightLaserFlight(
  ballX: number,
  ballY: number,
  vx: number,
  vy: number,
  radius: number,
  team: 'left' | 'right'
): boolean {
  const dir: 1 | -1 = team === 'left' ? 1 : -1;
  if (vy <= 140 || vx * dir <= 120) return false;

  const floorContactY = CONFIG.court.floorY - radius;
  if (ballY >= floorContactY - 8) return false;

  // 1. Check net clearance along the straight ray
  const distToNet = (CONFIG.court.netX - ballX) * dir;
  if (distToNet > 0) {
    const tNet = distToNet / Math.abs(vx);
    const rayYAtNet = ballY + vy * tNet;
    if (rayYAtNet > CONFIG.court.netTopY - radius - 4) {
      return false;
    }
  }

  // 2. Check straight-ray floor intersection strictly inside opponent court (>= 28px baseline margin)
  const tFloor = (floorContactY - ballY) / vy;
  const rayLandX = ballX + vx * tFloor;
  if (dir === 1) {
    return rayLandX >= CONFIG.court.netX + 50 && rayLandX <= CONFIG.court.rightBoundX - 28;
  }
  return rayLandX <= CONFIG.court.netX - 50 && rayLandX >= CONFIG.court.leftBoundX + 28;
}

export function evaluateContactPointSpike(
  player: Pick<PlayerEntity, 'x' | 'y' | 'data' | 'jumpChargePeakBoom'>,
  ball: Pick<BallEntity, 'x' | 'y'>,
  attackType: AttackType,
  grade: TimingGrade,
  aimX: number,
  aimY: number,
  difficulty: Difficulty = 'normal'
): ContactPointSpikeEvaluation {
  const dir: 1 | -1 = player.data.team === 'left' ? 1 : -1;
  const relX = (ball.x - player.x) * dir;
  const headY = player.y - HITBOX.body.topOffsetY * (player.data.heightScale || 1);
  const relY = ball.y - headY;
  const heightAboveNet = CONFIG.court.netTopY - ball.y;

  let zone: SpikeContactZone = 'CROWN';
  if (heightAboveNet < 16 || relY > 28) {
    zone = 'LOW_LATE';
  } else if (relX >= 14 && heightAboveNet >= 44 && relY <= 14) {
    zone = 'SWEET_FRONT';
  } else if (relX <= -10) {
    zone = 'BEHIND_HEAD';
  }

  // Contact geometry directly drives dive angle (positive = downward toward opponent floor)
  const relXDeg = Math.max(-16, Math.min(24, (relX - 2) * 0.56));
  const heightDeg = Math.max(-10, Math.min(26, (heightAboveNet - 24) * 0.3));
  const baseProfileDeg =
    attackType === 'quick' ? 16 : attackType === 'pipe' ? -6 : attackType === 'fast' ? 12 : 11;
  const boomApexSteepBonus =
    zone === 'SWEET_FRONT' && (player.jumpChargePeakBoom || heightAboveNet >= 66) ? 10 : 0;

  // Player wrist directional input refines cross vs line dive
  const isCrossAim = aimY > 0.35;
  const isStraightAim = aimX * dir > 0.35 && !isCrossAim;
  const wristDeg = isCrossAim ? 12.5 : isStraightAim ? -9.5 : 0;

  let angleDeg = baseProfileDeg + relXDeg + heightDeg + wristDeg + boomApexSteepBonus;

  // Clamp angle to realistic physical envelope per zone:
  // SWEET_FRONT high apex unlocks steep 45°-62° laser slams straight into the 3m zone!
  if (zone === 'SWEET_FRONT') {
    const maxSteep = player.jumpChargePeakBoom || heightAboveNet >= 66 ? 62 : 48;
    angleDeg = Math.max(16, Math.min(maxSteep, angleDeg));
  } else if (zone === 'BEHIND_HEAD') {
    angleDeg = Math.max(-14, Math.min(12, angleDeg));
  } else if (zone === 'LOW_LATE') {
    // Low/late contact lacks height to clear net steeply — lift gently upward (-16°..-4°) instead of driving down into the net!
    angleDeg = Math.max(-16, Math.min(-4, angleDeg - 14));
  } else {
    angleDeg = Math.max(-8, Math.min(34, angleDeg));
  }

  const isHuman = Boolean(player.data.isHuman);
  const speedBonusMult = zone === 'SWEET_FRONT' && grade !== 'BAD' ? 1.06 : zone === 'LOW_LATE' ? 0.92 : 1.0;
  // Never disable net/bounds protection for AI GOOD/NORMAL spikes (only BAD grade risks errors for AI;
  // Human keeps Pro-mode Normal/Hard risk/reward on mistimed LOW_LATE / far BEHIND_HEAD contacts).
  const allowNetError = isHuman
    ? difficulty !== 'easy' && zone === 'LOW_LATE' && grade !== 'PERFECT'
    : grade === 'BAD';
  const allowOutError = isHuman
    ? difficulty !== 'easy' && zone === 'BEHIND_HEAD' && relX <= -20 && grade !== 'PERFECT'
    : grade === 'BAD';

  return {
    zone,
    angleDeg,
    speedBonusMult,
    allowNetError,
    allowOutError,
    relX,
    relY,
  };
}

export interface SpikeModifierOptions {
  attackType: AttackType;
  spikeVariant?: SpikeVariant | null;
  grade: TimingGrade;
  powerScale?: number;
  isChanceBallCounter?: boolean;
}

export interface SpikeModifierSummary {
  mods: ReturnType<typeof getCharacterGameplayModifiers>;
  charMods: CharacteristicModifiers;
  gradePower: number;
  hasPowerSkill: boolean;
  jumpHeightPx: number;
  jumpHeightFactor: number;
  approachForwardSpeed: number;
  approachFactor: number;
  alignQuality: number;
  alignmentFactor: number;
  contactHeightMeters: number;
  isEnergizeSpiker: boolean;
  isEnergizeFeint: boolean;
  isThunderContact: boolean;
  isDoubleSpikeLow: boolean;
  isSparkLow: boolean;
  energizePowerMult: number;
  chanceBallMult: number;
  totalPowerMultiplier: number;
  maxBallSpeed: number;
  slidingPiercePower: number;
  shieldDamageMult: number;
}

export interface SpikeVariantPreview {
  variant: SpikeVariant;
  keyHint: string;
  name: string;
  color: string;
  launch: AttackLaunchResult;
  points: Array<{ x: number; y: number }>;
  landX: number;
  yAtNet: number;
  clearedNet: boolean;
}

export interface BlockResolutionResult {
  quality: BlockQuality;
  outcome: BlockOutcomeKind;
  callout: string;
  vx: number;
  vy: number;
  spin: number;
  angularVelocity: number;
  timingBias?: TimingBias;
  isBlockBreak?: boolean;
  blockerPushPx?: number;
  blockerKnockbackVx?: number;
}

export interface ServeLaunchResult {
  serveType: ServeType;
  vx: number;
  vy: number;
  spin: number;
  angularVelocity: number;
  isFloatServe: boolean;
  isSpecial: boolean;
  skillEnhanced: boolean;
  label: string;
  shieldDamageMult?: number;
  slidingPiercePower?: number;
  isSkyballServe?: boolean;
}

export type SpikeDepthBand = 'short' | 'mid' | 'deep';

/**
 * Computes which of the 3 tactical landing depth bands a spike targets by combining
 * directional input, optional mobile depth override, and relative ball-to-hitter X offset.
 */
export function resolveSpikeDepthBand(
  player: Pick<PlayerEntity, 'x' | 'data'>,
  ball: Pick<BallEntity, 'x'>,
  aimX: number,
  depthOverride?: 'short' | 'deep' | null
): SpikeDepthBand {
  if (depthOverride === 'short') return 'short';
  if (depthOverride === 'deep') return 'deep';
  const dir: 1 | -1 = player.data.team === 'left' ? 1 : -1;
  if (aimX * dir > 0.25) return 'short';
  if (aimX * dir < -0.25) return 'deep';
  const relX = (ball.x - player.x) * dir;
  if (relX > CONFIG.spikeDepthBands.short.relXThresholdPx) return 'short';
  if (relX < CONFIG.spikeDepthBands.deep.relXThresholdPx) return 'deep';
  return 'mid';
}

/**
 * Resolves the human SpikeVariant + explicit 3-band depth target for gameplay controls
 * (separated Feint key vs directional/relative-ball Short/Mid/Deep spikes).
 */
export function resolveHumanSpikePlan(
  player: Pick<PlayerEntity, 'x' | 'data'>,
  ball: Pick<BallEntity, 'x'>,
  aimX: number,
  options: { isFeint?: boolean; depthOverride?: 'short' | 'deep' | null } = {}
): { variant: SpikeVariant; depthBand?: SpikeDepthBand } {
  if (options.isFeint) {
    return { variant: 'tip_drop' };
  }
  const depthBand = resolveSpikeDepthBand(player, ball, aimX, options.depthOverride);
  const variant: SpikeVariant =
    depthBand === 'short' ? 'power_down' : depthBand === 'deep' ? 'straight_line' : 'standard';
  return { variant, depthBand };
}

/**
 * Maps WASD / Arrow directional input to one of the 5 independent human spike variants:
 * - W + J (aimY < -0.3) -> power_down    (Power Down Spike)
 * - S + J (aimY >  0.3) -> tip_drop      (Tip / Drop Shot)
 * - A + J (aimX < -0.3) -> cross_court   (Cross Court Spike)
 * - D + J (aimX >  0.3) -> straight_line (Straight Line Spike)
 * - J (no direction)    -> standard      (Standard Spike)
 */
export function resolveHumanSpikeVariant(aimX: number, aimY: number): SpikeVariant {
  if (aimY < -0.3) return 'power_down';
  if (aimY > 0.3) return 'tip_drop';
  if (aimX < -0.3) return 'cross_court';
  if (aimX > 0.3) return 'straight_line';
  return 'standard';
}

/**
 * Computes the rig-attached circular striking hand zone for an airborne spiker.
 * During an active swing uses live blended rig joints; otherwise (when previewing a specific variant)
 * evaluates that variant's active swing pose kinematics.
 */
export function getSpikeHandContactZone(
  player: PlayerEntity,
  variant?: SpikeVariant | null,
  hitboxScale: number = 1.0
): SpikeHandContactZone {
  if (player.spikeWindowPhase !== 'contact_window' && player.spikeWindowPhase !== 'follow_through') {
    const targetPoseName = variant ? CONFIG.spikeVariants[variant].pose : 'spike_swing';
    const pose = computeTargetPose(targetPoseName, 0.06, 0, player.vy);
    const joints = computePoseRigJoints(
      pose,
      player.x,
      player.y,
      player.facing,
      player.data.heightScale
    );
    return {
      handX: joints.rightHand.x,
      handY: joints.rightHand.y,
      radius: HITBOX.spikeHand.radius * player.data.heightScale * hitboxScale,
    };
  }
  const hitboxes = getPlayerHitboxes(player, hitboxScale);
  return {
    handX: hitboxes.spikeHand.x,
    handY: hitboxes.spikeHand.y,
    radius: hitboxes.spikeHand.radius,
  };
}

/**
 * Strict circle-vs-circle overlap check between ball and spiker's striking hand:
 * distance(ballCenter, handCenter) < ball.radius + spikeHand.radius + leniency.
 */
export function isBallInSpikeContactZone(
  player: PlayerEntity,
  ball: Pick<BallEntity, 'x' | 'y' | 'radius'>,
  leniencyPx: number = 0,
  variant?: SpikeVariant | null,
  hitboxScale: number = 1.0
): { inZone: boolean; alignErrPx: number; handX: number; handY: number } {
  const zone = getSpikeHandContactZone(player, variant, hitboxScale);
  const alignErrPx = Math.hypot(ball.x - zone.handX, ball.y - zone.handY);
  const combinedRadius = ball.radius + zone.radius + leniencyPx;
  return {
    inZone: alignErrPx < combinedRadius,
    alignErrPx,
    handX: zone.handX,
    handY: zone.handY,
  };
}

/**
 * Lightweight deterministic forward ballistic check (zero allocation) to verify whether
 * a candidate spike velocity clears the net tape cleanly and where it lands on the court.
 */
function simulateBallisticShot(
  startX: number,
  startY: number,
  vx0: number,
  vy0: number,
  spin0: number,
  dragFactor: number,
  radius: number,
  dir: 1 | -1,
  netMarginPx: number = 0
): { clearedNet: boolean; hitNet: boolean; yAtNet: number; landX: number; flightTime: number } {
  let x = startX;
  let y = startY;
  let vx = vx0;
  let vy = vy0;
  let spin = spin0;

  const dt = 1 / 120;
  const netX = CONFIG.court.netX;
  const netHalfW = CONFIG.court.netThickness * 0.5;
  const netTopY = CONFIG.court.netTopY;
  const floorY = CONFIG.court.floorY;

  let yAtNet = startY;
  let crossedNet = false;

  for (let i = 1; i <= 260; i++) {
    const prevX = x;
    const magnusY = spin * CONFIG.physics.ballMagnusCoeff;
    vy += (CONFIG.physics.ballGravity + magnusY) * dt;
    const dragMult = Math.exp(-dragFactor * dt);
    vx *= dragMult;
    vy *= dragMult;
    spin *= Math.exp(-0.22 * dt);

    x += vx * dt;
    y += vy * dt;

    // Exact circle-vs-net-box test (matches stepBallPhysics across BOTH front & back net edges!)
    if (y + radius + netMarginPx > netTopY) {
      const closestX = Math.max(netX - netHalfW, Math.min(x, netX + netHalfW));
      const closestY = Math.max(netTopY - netMarginPx, Math.min(y, floorY));
      const dx = x - closestX;
      const dy = y - closestY;
      if (dx * dx + dy * dy < radius * radius) {
        return {
          clearedNet: false,
          hitNet: true,
          yAtNet: y,
          landX: x,
          flightTime: i * dt,
        };
      }
    }

    if (!crossedNet && ((dir === 1 && x >= netX) || (dir === -1 && x <= netX))) {
      const span = Math.abs(x - prevX);
      const frac = span > 0.0001 ? Math.abs(netX - prevX) / span : 1;
      yAtNet = y - vy * dt * (1 - frac);
      crossedNet = true;
    }

    if (y + radius >= floorY) {
      return {
        clearedNet: crossedNet,
        hitNet: false,
        yAtNet,
        landX: x,
        flightTime: i * dt,
      };
    }
  }

  return {
    clearedNet: crossedNet,
    hitNet: false,
    yAtNet,
    landX: x,
    flightTime: 260 * dt,
  };
}

/**
 * Classifies which of the 6 attack types a human player triggers based on position,
 * set tempo, momentum, and directional keys held when swinging in mid-air.
 */
export function classifyHumanAttackType(
  player: PlayerEntity,
  ball: BallEntity,
  aimX: number,
  aimY: number
): AttackType {
  const dir = player.data.team === 'left' ? 1 : -1;
  const distFromNet = Math.abs(CONFIG.court.netX - player.x);

  // Hold Up -> Tip (soft feint over block)
  if (aimY < -0.3) return 'tip';
  // Hold Back (away from net) while airborne -> Roll Shot (high-topspin looping curve over block)
  if (aimX * dir < -0.3) return 'roll';

  // Pipe Attack: attacking from behind/around the 3m attack line or on a pipe set
  if (
    distFromNet >= CONFIG.court.attackLineOffset - 18 ||
    ball.lastSetStyle === 'pipe'
  ) {
    return 'pipe';
  }

  // Quick Attack: right at the net on an explicit quick set
  if (distFromNet <= 130 && ball.lastSetStyle === 'quick') {
    return 'quick';
  }

  // Fast Attack: high-tempo shoot set combination
  if (ball.lastSetStyle === 'fast') {
    return 'fast';
  }

  // Opportunistic Quick Attack on a low rising ball right at the net
  if (distFromNet <= 120 && ball.vy < 45 && ball.y > CONFIG.court.netTopY - 62) {
    return 'quick';
  }

  return 'open';
}

/**
 * Single source of truth for all spike power multipliers shared between
 * computeAttackLaunch() and computeSpikeVariantLaunch().
 */
export function resolveSpikeModifiers(
  player: PlayerEntity,
  ball: BallEntity,
  options: SpikeModifierOptions
): SpikeModifierSummary {
  const dir: 1 | -1 = player.data.team === 'left' ? 1 : -1;
  const mods = getCharacterGameplayModifiers(player);
  const gradePower = CONFIG.timing.powerMult[options.grade];
  const powerScale = options.powerScale ?? 1.0;
  const isTipOrFeint = options.spikeVariant === 'tip_drop' || options.attackType === 'tip';

  const jumpHeightPx = Math.max(0, CONFIG.court.floorY - player.y);
  const jumpHeightFactor =
    1 +
    Math.min(1, jumpHeightPx / CONFIG.spikeWindow.jumpHeightRefPx) *
      CONFIG.spikeWindow.jumpHeightMaxBonus;

  const approachForwardSpeed = Math.max(0, player.vx * dir);
  const approachFactor =
    1 +
    Math.min(1, approachForwardSpeed / CONFIG.spikeWindow.approachSpeedRef) *
      CONFIG.spikeWindow.approachMaxBonus;

  const contactInfo = isBallInSpikeContactZone(player, ball, 0, options.spikeVariant);
  const alignQuality = Math.max(0, 1 - contactInfo.alignErrPx / CONFIG.spikeWindow.alignmentRefPx);
  const alignmentFactor = 1 + alignQuality * CONFIG.spikeWindow.alignmentMaxBonus;

  const contactHeightMeters = computeContactHeightMeters(ball.y, CONFIG.court.floorY);

  // Query data-driven Characteristic modifiers for this exact spike contact!
  const charMods = getCharacteristicModifiers(player, {
    ballY: ball.y,
    floorY: CONFIG.court.floorY,
    attackType: options.attackType,
    spikeVariant: options.spikeVariant ?? null,
    isTipOrFeint,
    isQuickSet:
      ball.lastSetStyle === 'quick' ||
      ball.lastSetStyle === 'fast' ||
      options.attackType === 'quick',
  });
  // Neutral baseline characteristic attackMult was already folded into mods.attackMult;
  // isolate the contact-specific characteristic multiplier ratio so we never double-count.
  const baseCharMods = getCharacteristicModifiers(player);
  const contactCharAttackRatio =
    baseCharMods.attackMult > 0 ? charMods.attackMult / baseCharMods.attackMult : charMods.attackMult;

  const isEnergizeSpiker = hasCharacteristic(player, 'energize_approach');
  const isEnergizeFeint = charMods.isTopspinFeint;
  const isThunderContact = options.attackType !== 'roll' && charMods.isThunderSpike;
  const isDoubleSpikeLow = !isTipOrFeint && !isThunderContact && charMods.isDoubleSpikeLow;
  const isSparkLow =
    !isTipOrFeint &&
    !isThunderContact &&
    !isDoubleSpikeLow &&
    hasCharacteristic(player, 'low_contact_bonus') &&
    contactCharAttackRatio > 1.001;

  const hasPowerSkill =
    !isTipOrFeint &&
    (isThunderContact || charMods.activeCallouts.length > 0 || charMods.isFullBodySpike);

  const energizePowerMult = options.attackType === 'roll' ? 1.0 : contactCharAttackRatio;

  const chanceBallMult =
    options.isChanceBallCounter && !isTipOrFeint
      ? CONFIG.teamShield.chanceBallCounterPowerMult
      : 1.0;

  const totalPowerMultiplier =
    gradePower *
    mods.attackMult *
    jumpHeightFactor *
    approachFactor *
    alignmentFactor *
    powerScale *
    energizePowerMult *
    chanceBallMult;

  const maxBallSpeed = isThunderContact
    ? CONFIG.physics.ballMaxSpeed * 1.12
    : CONFIG.physics.ballMaxSpeed;

  const slidingPiercePower =
    options.attackType === 'roll'
      ? 0
      : Math.max(charMods.slidingPiercePower, charMods.blockBreakBonus);

  return {
    mods,
    charMods,
    gradePower,
    hasPowerSkill,
    jumpHeightPx,
    jumpHeightFactor,
    approachForwardSpeed,
    approachFactor,
    alignQuality,
    alignmentFactor,
    contactHeightMeters,
    isEnergizeSpiker,
    isEnergizeFeint,
    isThunderContact,
    isDoubleSpikeLow,
    isSparkLow,
    energizePowerMult,
    chanceBallMult,
    totalPowerMultiplier,
    maxBallSpeed,
    slidingPiercePower,
    shieldDamageMult: charMods.shieldDamageMult,
  };
}

/**
 * Computes physically realistic ball launch velocity, spin, and verified ballistic trajectory
 * for any of the 6 attack types, factoring in all 6 Spike Power dimensions via resolveSpikeModifiers().
 */
export function computeAttackLaunch(
  player: PlayerEntity,
  ball: BallEntity,
  attackType: AttackType,
  grade: TimingGrade,
  aimX: number,
  aimY: number,
  powerScale: number = 1.0,
  randomFn: () => number = Math.random,
  isChanceBallCounter: boolean = false,
  difficulty: Difficulty = 'normal'
): AttackLaunchResult {
  const dir: 1 | -1 = player.data.team === 'left' ? 1 : -1;
  const profile = CONFIG.attacks[attackType];
  const spikeMods = resolveSpikeModifiers(player, ball, {
    attackType,
    grade,
    powerScale,
    isChanceBallCounter,
  });
  const {
    mods,
    hasPowerSkill,
    isEnergizeFeint,
    isThunderContact,
    isDoubleSpikeLow,
    isSparkLow,
  } = spikeMods;

  const rawPowerSpeed = profile.baseSpeed * spikeMods.totalPowerMultiplier;
  const targetPowerSpeed = Math.min(spikeMods.maxBallSpeed, Math.max(290, rawPowerSpeed));

  const isCrossAim = attackType !== 'tip' && attackType !== 'roll' && aimY > 0.3;
  const isStraightAim = attackType !== 'tip' && attackType !== 'roll' && !isCrossAim && aimX * dir > 0.3;

  // Cross-court and Quick spikes apply sharper topspin so they clear the net and dive aggressively!
  const crossSpinBoost = isCrossAim ? 38 : attackType === 'quick' ? 12 : attackType === 'pipe' ? 8 : 0;
  let spin =
    (profile.spin + crossSpinBoost + (attackType === 'tip' ? 0 : mods.attackSpinBonus)) *
    (grade === 'PERFECT' ? 1.26 : grade === 'GOOD' ? 1.08 : grade === 'NORMAL' ? 0.94 : 0.48);

  if (spikeMods.charMods.feintSpinOverride !== null) {
    // Topspin Feint primitive: overrides tip spin with strong downward topspin dive
    spin = spikeMods.charMods.feintSpinOverride;
  } else if (isThunderContact || spikeMods.charMods.spinMult !== 1 || spikeMods.charMods.spinBonus > 0) {
    spin = spin * spikeMods.charMods.spinMult + spikeMods.charMods.spinBonus;
  }

  // === 2. SELECT TACTICAL TARGET ZONE ON OPPONENT COURT ===
  let shotLabel =
    spikeMods.charMods.activeCallouts.length > 0
      ? spikeMods.charMods.activeCallouts[0]
      : profile.label;
  if (isEnergizeFeint) {
    shotLabel = 'TOPSPIN FEINT!';
  } else if (isThunderContact) {
    shotLabel = 'THUNDER SPIKE!';
  } else if (isDoubleSpikeLow) {
    shotLabel = 'DOUBLE SPIKE!';
  } else if (isSparkLow) {
    shotLabel = 'SPARK SPIKE!';
  }
  let targetOffsetFromNet = 315;

  if (attackType === 'tip') {
    targetOffsetFromNet =
      (aimX * dir > 0.3 ? CONFIG.attackTargets.tipOffset + 55 : CONFIG.attackTargets.tipOffset) +
      spikeMods.charMods.feintDepthBonusPx;
  } else if (attackType === 'roll') {
    targetOffsetFromNet = aimY > 0.3 ? CONFIG.attackTargets.rollOffset - 35 : CONFIG.attackTargets.rollOffset;
  } else {
    if (isCrossAim) {
      // Cross-Court Spike -> sharp mid-front/mid court zone
      targetOffsetFromNet =
        attackType === 'quick'
          ? CONFIG.attackTargets.quickOffset - 22
          : CONFIG.attackTargets.crossOffset;
      if (spikeMods.charMods.activeCallouts.length === 0) shotLabel = 'CROSS SPIKE!';
    } else if (isStraightAim) {
      // Straight / Deep Spike -> deep backcourt baseline zone
      targetOffsetFromNet =
        attackType === 'pipe'
          ? CONFIG.attackTargets.deepOffset
          : CONFIG.attackTargets.straightOffset + 35;
      if (spikeMods.charMods.activeCallouts.length === 0) shotLabel = 'LINE SPIKE!';
    } else if (attackType === 'quick') {
      targetOffsetFromNet = CONFIG.attackTargets.quickOffset;
    } else if (attackType === 'pipe') {
      targetOffsetFromNet = CONFIG.attackTargets.pipeOffset;
    } else if (attackType === 'fast') {
      targetOffsetFromNet = CONFIG.attackTargets.fastOffset;
    }
    if (spikeMods.charMods.quickAngleSteepenDeg > 0) {
      targetOffsetFromNet = Math.max(105, targetOffsetFromNet - spikeMods.charMods.quickAngleSteepenDeg * 6.5);
    }
  }

  const oppNearBound = dir === 1 ? CONFIG.court.netX + 86 : CONFIG.court.leftBoundX + 34;
  const oppFarBound = dir === 1 ? CONFIG.court.rightBoundX - 34 : CONFIG.court.netX - 86;
  const rawTargetX =
    spikeMods.charMods.aimTargetX !== null && attackType !== 'tip'
      ? spikeMods.charMods.aimTargetX
      : CONFIG.court.netX + dir * targetOffsetFromNet;
  const clampedTargetX = Math.max(
    Math.min(oppNearBound, oppFarBound),
    Math.min(Math.max(oppNearBound, oppFarBound), rawTargetX)
  );

  // === 3. SOLVE BALLISTIC TRAJECTORY ===
  const drag = ball.dragFactor ?? CONFIG.physics.ballBaseDrag;
  const radius = ball.radius ?? CONFIG.physics.ballRadius;
  let finalVx = 0;
  let finalVy = 0;
  let finalSpeed = targetPowerSpeed;
  let finalAngleDeg = profile.defaultAngleDeg;
  let expectedNetClearanceY = CONFIG.court.netTopY - radius - 12;
  let contactZone: SpikeContactZone = 'CROWN';

  // Finesse arcs (Tip & Roll Shot) use dedicated high-arc ballistic solve to loop over blockers!
  if (attackType === 'tip' || attackType === 'roll') {
    const baseFlight = isEnergizeFeint ? 0.72 : attackType === 'tip' ? 0.88 : 0.78;
    const flightTime =
      grade === 'PERFECT' ? baseFlight * 0.94 : grade === 'BAD' ? baseFlight * 1.15 : baseFlight;
    const solved = solveBallisticVelocity(
      ball.x,
      ball.y,
      clampedTargetX,
      CONFIG.court.floorY - radius,
      flightTime,
      spin
    );
    finalVx = solved.vx;
    finalVy = solved.vy;

    if (grade !== 'BAD') {
      for (let lift = 0; lift < 10; lift++) {
        const sim = simulateBallisticShot(ball.x, ball.y, finalVx, finalVy, spin, drag, radius, dir);
        expectedNetClearanceY = sim.yAtNet;
        if (sim.clearedNet && sim.yAtNet <= CONFIG.court.netTopY - radius - 22) break;
        finalVy -= 42;
      }
    }
    finalSpeed = Math.hypot(finalVx, finalVy);
    finalAngleDeg = (Math.atan2(finalVy, Math.abs(finalVx)) * 180) / Math.PI;
  } else if (grade === 'BAD') {
    // BAD timing genuinely suffers power & accuracy loss — can clip the net or sail out!
    const badBiasDeg =
      ball.y > CONFIG.court.netTopY - 22 ? 12 : (randomFn() - 0.5) * 26;
    const rawRad =
      ((profile.defaultAngleDeg + badBiasDeg) * Math.PI) / 180 +
      (randomFn() * 2 - 1) * CONFIG.timing.accuracyNoiseRad.BAD * mods.accuracyNoiseMult;
    finalSpeed = targetPowerSpeed;
    finalVx = Math.cos(rawRad) * finalSpeed * dir;
    finalVy = Math.sin(rawRad) * finalSpeed;
    const sim = simulateBallisticShot(ball.x, ball.y, finalVx, finalVy, spin, drag, radius, dir);
    expectedNetClearanceY = sim.yAtNet;
    finalAngleDeg = (Math.atan2(finalVy, Math.abs(finalVx)) * 180) / Math.PI;
  } else {
    // PERFECT / GOOD / NORMAL Power Spikes:
    // Contact-Point Driven launch (The Spike Cross feel):
    // Relative ball-to-head contact geometry drives dive angle directly instead of forcing
    // every spike into a safe ballistic solver zone!
    const contactEval = evaluateContactPointSpike(
      player,
      ball,
      attackType,
      grade,
      aimX,
      aimY,
      difficulty
    );
    contactZone = contactEval.zone;
    if (contactZone === 'SWEET_FRONT' && grade === 'PERFECT' && !isCrossAim && !isStraightAim && spikeMods.charMods.activeCallouts.length === 0) {
      shotLabel = 'SHARP SLAM!';
    }

    const netClearMargin =
      grade === 'PERFECT'
        ? CONFIG.spikeWindow.netClearanceMarginPx
        : CONFIG.spikeWindow.netClearanceMarginPx + 2;

    const hasExplicitSkillAim = spikeMods.charMods.aimTargetX !== null;
    const noiseRad =
      (randomFn() * 2 - 1) * CONFIG.timing.accuracyNoiseRad[grade] * mods.accuracyNoiseMult;

    const isInCourt = (sim: ReturnType<typeof simulateBallisticShot>, marginPx: number = 16) =>
      sim.clearedNet &&
      !sim.hitNet &&
      (dir === 1
        ? sim.landX >= CONFIG.court.netX + 55 && sim.landX <= CONFIG.court.rightBoundX - marginPx
        : sim.landX <= CONFIG.court.netX - 55 && sim.landX >= CONFIG.court.leftBoundX + marginPx);

    const solveForSpeed = (spd: number, useSpin: number) => {
      let bestDeg = -18;
      let bestErr = Infinity;
      let bestSim = simulateBallisticShot(
        ball.x,
        ball.y,
        Math.cos((-18 * Math.PI) / 180) * spd * dir,
        Math.sin((-18 * Math.PI) / 180) * spd,
        useSpin,
        drag,
        radius,
        dir,
        netClearMargin
      );

      for (let deg = 52; deg >= -40; deg -= 2) {
        const rad = (deg * Math.PI) / 180;
        const sim = simulateBallisticShot(
          ball.x,
          ball.y,
          Math.cos(rad) * spd * dir,
          Math.sin(rad) * spd,
          useSpin,
          drag,
          radius,
          dir,
          netClearMargin
        );
        if (!sim.clearedNet || sim.hitNet) continue;

        const inCourt = isInCourt(sim, 14);
        const distErr = Math.abs(sim.landX - clampedTargetX) + (inCourt ? 0 : 600);
        if (distErr < bestErr) {
          bestErr = distErr;
          bestDeg = deg;
          bestSim = sim;
        }
      }
      return { bestDeg, bestErr, bestSim };
    };

    if (!hasExplicitSkillAim) {
      // Direct contact-point driven velocity & dive angle
      const boostedSpeed = Math.min(
        spikeMods.maxBallSpeed * 1.04,
        targetPowerSpeed * contactEval.speedBonusMult
      );
      let rad = (contactEval.angleDeg * Math.PI) / 180 + noiseRad;
      finalSpeed = boostedSpeed;

      // Geometric minimum net-clearance clamp so steep SWEET_FRONT (48°-62°) slams from >160px away
      // never dive into the net body while staying as steep as physically possible!
      if (!contactEval.allowNetError) {
        const distToNet = Math.max(40, Math.abs(CONFIG.court.netX - ball.x));
        const minClearRad = Math.atan2(CONFIG.court.netTopY - radius - 14 - ball.y, distToNet);
        if (rad > minClearRad) {
          rad = minClearRad;
        }
      }

      finalVx = Math.cos(rad) * finalSpeed * dir;
      finalVy = Math.sin(rad) * finalSpeed;

      let check = simulateBallisticShot(
        ball.x,
        ball.y,
        finalVx,
        finalVy,
        spin,
        drag,
        radius,
        dir,
        Math.max(2, netClearMargin - 2)
      );

      // Genuine risk/reward: only apply net-clearance assist when NOT a mistimed LOW_LATE hit on Normal/Hard!
      if (!contactEval.allowNetError) {
        let guard = 0;
        const maxGuard = 32;
        while ((!check.clearedNet || check.hitNet) && guard < maxGuard) {
          rad -= 0.026;
          finalVx = Math.cos(rad) * finalSpeed * dir;
          finalVy = Math.sin(rad) * finalSpeed;
          check = simulateBallisticShot(
            ball.x,
            ball.y,
            finalVx,
            finalVy,
            spin,
            drag,
            radius,
            dir,
            Math.max(2, netClearMargin - 2)
          );
          guard++;
        }
      }

      // Genuine baseline risk: far behind-head hits on Normal/Hard can sail out instead of magically braking!
      // Clean SWEET_FRONT / CROWN contacts (and all non-BAD AI spikes) apply topspin snap to stay inside court.
      const isOutPastBaseline = (sim: ReturnType<typeof simulateBallisticShot>) =>
        (dir === 1 && sim.landX > CONFIG.court.rightBoundX - 12) ||
        (dir === -1 && sim.landX < CONFIG.court.leftBoundX + 12);

      if (!contactEval.allowOutError) {
        let boundGuard = 0;
        while (
          check.clearedNet &&
          !check.hitNet &&
          isOutPastBaseline(check) &&
          boundGuard < 14
        ) {
          spin += 5;
          if (check.yAtNet < CONFIG.court.netTopY - 22) {
            rad += 0.016;
          }
          finalSpeed *= 0.96;
          finalVx = Math.cos(rad) * finalSpeed * dir;
          finalVy = Math.sin(rad) * finalSpeed;
          check = simulateBallisticShot(ball.x, ball.y, finalVx, finalVy, spin, drag, radius, dir, 2);
          if (!check.clearedNet || check.hitNet) {
            rad -= 0.02;
            finalVx = Math.cos(rad) * finalSpeed * dir;
            finalVy = Math.sin(rad) * finalSpeed;
            check = simulateBallisticShot(ball.x, ball.y, finalVx, finalVy, spin, drag, radius, dir, 2);
          }
          boundGuard++;
        }
      }

      // Hard Ballistic Fallback: if iterative guards still couldn't both clear the net AND stay in-court
      // (e.g. oscillation between net-clip and baseline-out), solve directly with solveForSpeed!
      const courtMarginPx = player.data.isHuman ? 14 : 26;
      const needsNetFallback = !contactEval.allowNetError && (!check.clearedNet || check.hitNet);
      const needsOutFallback = !contactEval.allowOutError && !isInCourt(check, courtMarginPx);
      if (needsNetFallback || needsOutFallback) {
        const speedSteps = [1.0, 0.92, 0.84, 0.76, 0.68, 0.58, 0.48];
        let fallbackSpin = Math.max(spin, 35);
        for (const mult of speedSteps) {
          const trySpeed = Math.max(420, boostedSpeed * mult);
          const sol = solveForSpeed(trySpeed, fallbackSpin);
          if (isInCourt(sol.bestSim, courtMarginPx)) {
            const solRad = (sol.bestDeg * Math.PI) / 180;
            finalSpeed = trySpeed;
            spin = fallbackSpin;
            finalVx = Math.cos(solRad) * finalSpeed * dir;
            finalVy = Math.sin(solRad) * finalSpeed;
            check = sol.bestSim;
            break;
          }
          fallbackSpin += 10;
        }
      }

      expectedNetClearanceY = check.yAtNet;
      finalAngleDeg = (Math.atan2(finalVy, Math.abs(finalVx)) * 180) / Math.PI;
    } else {
      // Explicit characteristic target lock (e.g. sniper skill aimTargetX) retains precision ballistic solve
      const courtMarginPx = player.data.isHuman ? 14 : 26;
      const solution = solveForSpeed(targetPowerSpeed, spin);
      let rad = (solution.bestDeg * Math.PI) / 180 + noiseRad;
      finalSpeed = targetPowerSpeed;
      finalVx = Math.cos(rad) * finalSpeed * dir;
      finalVy = Math.sin(rad) * finalSpeed;
      let check = simulateBallisticShot(ball.x, ball.y, finalVx, finalVy, spin, drag, radius, dir, 2);
      if (!contactEval.allowOutError && !isInCourt(check, courtMarginPx)) {
        rad = (solution.bestDeg * Math.PI) / 180;
        finalVx = Math.cos(rad) * finalSpeed * dir;
        finalVy = Math.sin(rad) * finalSpeed;
        check = simulateBallisticShot(ball.x, ball.y, finalVx, finalVy, spin, drag, radius, dir, 2);
        if (!isInCourt(check, courtMarginPx)) {
          const safeSol = solveForSpeed(Math.max(440, targetPowerSpeed * 0.82), Math.max(spin, 42));
          const safeRad = (safeSol.bestDeg * Math.PI) / 180;
          finalSpeed = Math.max(440, targetPowerSpeed * 0.82);
          spin = Math.max(spin, 42);
          finalVx = Math.cos(safeRad) * finalSpeed * dir;
          finalVy = Math.sin(safeRad) * finalSpeed;
          check = safeSol.bestSim;
        }
      }
      expectedNetClearanceY = check.yAtNet;
      finalAngleDeg = (Math.atan2(finalVy, Math.abs(finalVx)) * 180) / Math.PI;
    }
  }

  const angularVelocity = dir * (spin * 0.88);

  const isSpecial =
    hasPowerSkill ||
    isThunderContact ||
    (grade === 'PERFECT' &&
      (attackType === 'quick' ||
        attackType === 'pipe' ||
        attackType === 'fast' ||
        attackType === 'open'));

  return {
    attackType,
    vx: finalVx,
    vy: finalVy,
    spin,
    angularVelocity,
    speed: finalSpeed,
    angleDeg: finalAngleDeg,
    targetX: clampedTargetX,
    expectedNetClearanceY,
    isSpecial,
    shotLabel,
    contactHeightMeters: spikeMods.contactHeightMeters,
    slidingPiercePower: spikeMods.slidingPiercePower,
    shieldDamageMult: spikeMods.shieldDamageMult,
    isThunderSpike: isThunderContact,
    isTopspinFeint: isEnergizeFeint,
    contactZone,
  };
}

/**
 * Computes physics launch for the 5 independent WASD + J human SpikeVariants:
 * - W + J (power_down): Steep high-velocity slam into near/mid court (hard if contact too low!)
 * - A + J (cross_court): Sweeping high-clearance curved topspin drive into mid-far gap
 * - D + J (straight_line): Blazing flat razor-low laser line-drive into deep sideline corridor
 * - S + J (tip_drop): Delicate low-power backspin fingertip push dropping short behind net
 * - J (standard): Balanced, consistent center-mid spike
 *
 * Bounded directional hold (`dirHoldNorm` in 0..1) fine-tunes angle/depth within strict caps
 * and NEVER increases power infinitely.
 */
export function computeSpikeVariantLaunch(
  player: PlayerEntity,
  ball: BallEntity,
  variant: SpikeVariant,
  grade: TimingGrade,
  options: {
    dirHoldNorm?: number;
    powerScale?: number;
    randomFn?: () => number;
    isChanceBallCounter?: boolean;
    aimX?: number;
    depthOverride?: 'short' | 'deep' | null;
    depthBand?: SpikeDepthBand;
  } = {}
): AttackLaunchResult {
  const dir: 1 | -1 = player.data.team === 'left' ? 1 : -1;
  const vProf = CONFIG.spikeVariants[variant];
  const powerScale = options.powerScale ?? 1.0;
  const randomFn = options.randomFn ?? Math.random;
  // Strictly bounded directional hold adjustment (0..1) — fine-tunes placement ONLY, NEVER power!
  const holdNorm = Math.max(0, Math.min(1, options.dirHoldNorm ?? 0));
  const pxPerM = CONFIG.units.pxPerMeter;
  const relX = (ball.x - player.x) * dir;
  const activeDepthBand: SpikeDepthBand | null =
    variant === 'tip_drop'
      ? null
      : (options.depthBand ??
        (options.aimX !== undefined || options.depthOverride !== undefined
          ? resolveSpikeDepthBand(player, ball, options.aimX ?? 0, options.depthOverride)
          : null));

  const spikeMods = resolveSpikeModifiers(player, ball, {
    attackType: vProf.attackTypeMap,
    spikeVariant: variant,
    grade,
    powerScale,
    isChanceBallCounter: options.isChanceBallCounter,
  });
  const {
    mods,
    hasPowerSkill,
    isEnergizeFeint,
    isThunderContact,
    isDoubleSpikeLow,
    isSparkLow,
  } = spikeMods;

  // Power Down / Short Spike is specifically harder when contact height is too low (near/below net tape)
  const lowContactExcess =
    variant === 'power_down' ? Math.max(0, ball.y - vProf.lowContactPenaltyY) : 0;
  const lowContactMult =
    lowContactExcess > 0 ? Math.max(0.66, 1 - lowContactExcess * 0.0068) : 1.0;

  const rawPowerSpeed = vProf.baseSpeed * vProf.powerMult * spikeMods.totalPowerMultiplier;
  const targetPowerSpeed =
    Math.min(
      spikeMods.maxBallSpeed,
      Math.max(variant === 'tip_drop' ? 280 : 340, rawPowerSpeed)
    ) * lowContactMult;

  // Bounded directional hold fine-tuning (depth & clearance within small safe range, zero power boost!)
  const holdTargetShift =
    variant === 'power_down'
      ? -holdNorm * CONFIG.dirHoldControl.maxTargetShiftPx * 0.75
      : variant === 'straight_line'
        ? holdNorm * CONFIG.dirHoldControl.maxTargetShiftPx * 0.55
        : variant === 'cross_court'
          ? -holdNorm * CONFIG.dirHoldControl.maxTargetShiftPx * 0.75
          : variant === 'tip_drop'
            ? -holdNorm * CONFIG.dirHoldControl.maxTargetShiftPx * 0.5
            : 0;
  const holdClearanceShift =
    variant === 'cross_court' || variant === 'tip_drop'
      ? holdNorm * CONFIG.dirHoldControl.maxClearanceShiftPx
      : variant === 'straight_line' || variant === 'power_down'
        ? -holdNorm * CONFIG.dirHoldControl.maxClearanceShiftPx * 0.35
        : 0;

  let spin =
    (vProf.spin + (variant === 'tip_drop' ? 0 : mods.attackSpinBonus)) *
    (grade === 'PERFECT' ? 1.2 : grade === 'GOOD' ? 1.05 : grade === 'NORMAL' ? 0.94 : 0.52);

  if (activeDepthBand === 'short') {
    spin = Math.max(spin, 128);
  }

  if (spikeMods.charMods.feintSpinOverride !== null) {
    // Topspin Feint primitive: overrides tip spin with strong downward topspin dive (+260% spin)
    spin = spikeMods.charMods.feintSpinOverride;
  } else if (isThunderContact || spikeMods.charMods.spinMult !== 1 || spikeMods.charMods.spinBonus > 0) {
    spin = spin * spikeMods.charMods.spinMult + spikeMods.charMods.spinBonus;
  }

  const oppNearBound = dir === 1 ? CONFIG.court.netX + 76 : CONFIG.court.leftBoundX + 28;
  const oppFarBound = dir === 1 ? CONFIG.court.rightBoundX - 24 : CONFIG.court.netX - 76;
  const hasDeepFeint =
    variant === 'tip_drop' &&
    (hasCharacteristic(player, 'deep_feint') || spikeMods.charMods.feintDepthBonusPx >= 180);

  let computedOffsetFromNet = vProf.targetOffsetFromNet + holdTargetShift;
  if (variant === 'tip_drop') {
    if (hasDeepFeint) {
      const minDeep = CONFIG.spikeDepthBands.deepFeint.minMeters * pxPerM;
      const maxDeep = CONFIG.spikeDepthBands.deepFeint.maxMeters * pxPerM;
      const defDeep = CONFIG.spikeDepthBands.deepFeint.defaultMeters * pxPerM;
      const bonusAdj = (spikeMods.charMods.feintDepthBonusPx - 295) * 0.45;
      computedOffsetFromNet = Math.max(minDeep, Math.min(maxDeep, defDeep + bonusAdj - holdNorm * 22));
    } else {
      const minFeint = CONFIG.spikeDepthBands.feint.minMeters * pxPerM;
      const maxFeint = CONFIG.spikeDepthBands.feint.maxMeters * pxPerM;
      computedOffsetFromNet = Math.max(
        minFeint,
        Math.min(maxFeint, CONFIG.spikeDepthBands.feint.defaultMeters * pxPerM + holdTargetShift * 0.5)
      );
    }
  } else if (activeDepthBand === 'short') {
    const band = CONFIG.spikeDepthBands.short;
    const rawShort =
      band.defaultMeters * pxPerM -
      holdNorm * 30 -
      Math.min(28, Math.max(0, relX - band.relXThresholdPx) * 0.55);
    computedOffsetFromNet = Math.max(band.minMeters * pxPerM, Math.min(band.maxMeters * pxPerM, rawShort));
  } else if (activeDepthBand === 'mid') {
    const band = CONFIG.spikeDepthBands.mid;
    const rawMid = band.defaultMeters * pxPerM - holdNorm * 22 - relX * 0.8;
    computedOffsetFromNet = Math.max(band.minMeters * pxPerM, Math.min(band.maxMeters * pxPerM, rawMid));
  } else if (activeDepthBand === 'deep') {
    const band = CONFIG.spikeDepthBands.deep;
    const rawDeep =
      band.defaultMeters * pxPerM +
      holdNorm * 26 +
      Math.min(24, Math.max(0, -relX + band.relXThresholdPx) * 0.65);
    computedOffsetFromNet = Math.max(band.minMeters * pxPerM, Math.min(band.maxMeters * pxPerM, rawDeep));
  }

  const steepTargetShift =
    variant !== 'tip_drop' &&
    activeDepthBand !== 'deep' &&
    spikeMods.charMods.quickAngleSteepenDeg > 0
      ? -spikeMods.charMods.quickAngleSteepenDeg * 6.5
      : 0;
  const rawTargetX =
    spikeMods.charMods.aimTargetX !== null && variant !== 'tip_drop' && !activeDepthBand
      ? spikeMods.charMods.aimTargetX
      : CONFIG.court.netX + dir * Math.max(88, computedOffsetFromNet + steepTargetShift);
  const clampedTargetX = Math.max(
    Math.min(oppNearBound, oppFarBound),
    Math.min(Math.max(oppNearBound, oppFarBound), rawTargetX)
  );

  const drag = ball.dragFactor ?? CONFIG.physics.ballBaseDrag;
  const radius = ball.radius ?? CONFIG.physics.ballRadius;
  const shotLabel = isEnergizeFeint
    ? 'TOPSPIN FEINT!'
    : hasDeepFeint
      ? 'DEEP FEINT!'
      : isThunderContact
        ? 'THUNDER SPIKE!'
        : isDoubleSpikeLow
          ? 'DOUBLE SPIKE!'
          : isSparkLow
            ? 'SPARK SPIKE!'
            : spikeMods.charMods.activeCallouts.length > 0
              ? spikeMods.charMods.activeCallouts[0]
              : hasPowerSkill
                ? `${player.data.skill.name.toUpperCase()}!`
                : activeDepthBand === 'deep'
                  ? 'DEEP SPIKE!'
                  : vProf.label;

  let finalVx = 0;
  let finalVy = 0;
  let finalSpeed = targetPowerSpeed;
  let finalAngleDeg = vProf.preferredAngleDeg;
  let expectedNetClearanceY = CONFIG.court.netTopY - radius - vProf.preferredClearancePx;

  if (variant === 'tip_drop') {
    // Separated Feint / Topspin Feint / Deep Feint trajectories with drag compensation
    const flightTime = isEnergizeFeint
      ? grade === 'PERFECT'
        ? 0.66
        : grade === 'GOOD'
          ? 0.70
          : grade === 'NORMAL'
            ? 0.76
            : 0.88
      : hasDeepFeint
        ? grade === 'PERFECT'
          ? 0.96
          : grade === 'GOOD'
            ? 1.00
            : grade === 'NORMAL'
              ? 1.06
              : 1.18
        : grade === 'PERFECT'
          ? 0.84
          : grade === 'GOOD'
            ? 0.88
            : grade === 'NORMAL'
              ? 0.94
              : 1.06;

    const solved = solveBallisticVelocity(
      ball.x,
      ball.y,
      clampedTargetX,
      CONFIG.court.floorY - radius,
      flightTime,
      spin
    );
    finalVx = solved.vx;
    finalVy = solved.vy;

    const minTipClearY =
      CONFIG.court.netTopY -
      radius -
      (hasDeepFeint ? 46 : vProf.minClearancePx + holdClearanceShift);
    if (grade !== 'BAD') {
      for (let lift = 0; lift < 10; lift++) {
        const sim = simulateBallisticShot(ball.x, ball.y, finalVx, finalVy, spin, drag, radius, dir, 4);
        expectedNetClearanceY = sim.yAtNet;
        if (sim.clearedNet && !sim.hitNet && sim.yAtNet <= minTipClearY) break;
        finalVy -= 34;
      }
      // Compensate horizontal drag so standard Feint (1.5-2.8m) and Deep Feint (6.5-8.0m) hit their bands
      for (let corr = 0; corr < 4; corr++) {
        const sim = simulateBallisticShot(ball.x, ball.y, finalVx, finalVy, spin, drag, radius, dir, 4);
        expectedNetClearanceY = sim.yAtNet;
        if (!sim.clearedNet || sim.hitNet) {
          finalVy -= 28;
          continue;
        }
        const err = (clampedTargetX - sim.landX) * dir;
        if (Math.abs(err) <= 18) break;
        const distDesired = Math.max(40, (clampedTargetX - ball.x) * dir);
        const distActual = Math.max(40, (sim.landX - ball.x) * dir);
        const scale = Math.max(0.82, Math.min(1.24, Math.pow(distDesired / distActual, 0.72)));
        finalVx *= scale;
      }
    }
    finalSpeed = Math.hypot(finalVx, finalVy);
    finalAngleDeg = (Math.atan2(finalVy, Math.abs(finalVx)) * 180) / Math.PI;
  } else if (grade === 'BAD') {
    // BAD timing loses power & accuracy and can clip net or go wide
    const badBiasDeg =
      variant === 'power_down' && lowContactExcess > 0 ? 16 : (randomFn() - 0.5) * 24;
    const rawRad =
      ((vProf.preferredAngleDeg + badBiasDeg) * Math.PI) / 180 +
      (randomFn() * 2 - 1) * CONFIG.timing.accuracyNoiseRad.BAD * mods.accuracyNoiseMult;
    finalSpeed = targetPowerSpeed;
    finalVx = Math.cos(rawRad) * finalSpeed * dir;
    finalVy = Math.sin(rawRad) * finalSpeed;
    const sim = simulateBallisticShot(ball.x, ball.y, finalVx, finalVy, spin, drag, radius, dir);
    expectedNetClearanceY = sim.yAtNet;
    finalAngleDeg = (Math.atan2(finalVy, Math.abs(finalVx)) * 180) / Math.PI;
  } else if (
    variant === 'power_down' &&
    activeDepthBand === null &&
    lowContactExcess > 24 &&
    grade !== 'PERFECT'
  ) {
    // Power Down Spike hit way below the net tape without PERFECT timing risks slamming into the net!
    const steepRad = ((Math.max(10, vProf.preferredAngleDeg - 14)) * Math.PI) / 180;
    finalSpeed = targetPowerSpeed;
    finalVx = Math.cos(steepRad) * finalSpeed * dir;
    finalVy = Math.sin(steepRad) * finalSpeed;
    const sim = simulateBallisticShot(ball.x, ball.y, finalVx, finalVy, spin, drag, radius, dir);
    expectedNetClearanceY = sim.yAtNet;
    finalAngleDeg = (Math.atan2(finalVy, Math.abs(finalVx)) * 180) / Math.PI;
  } else {
    // Distinct ballistic solver for Short / Mid / Deep bands & the 5 classic SpikeVariants!
    const bandCfg = activeDepthBand ? CONFIG.spikeDepthBands[activeDepthBand] : null;
    const minClearPx = bandCfg ? bandCfg.minClearancePx : vProf.minClearancePx;
    const maxClearPx = bandCfg ? bandCfg.maxClearancePx : vProf.maxClearancePx;
    const prefClearPx = bandCfg ? bandCfg.preferredClearancePx : vProf.preferredClearancePx;

    const desiredClearPx = Math.max(
      minClearPx,
      Math.min(maxClearPx, prefClearPx + holdClearanceShift)
    );
    const netClearMargin = Math.max(4, minClearPx * 0.7);
    const clearanceWeight =
      activeDepthBand === 'deep'
        ? 0.65
        : activeDepthBand === 'short'
          ? 1.6
          : activeDepthBand === 'mid'
            ? 1.0
            : variant === 'cross_court'
              ? 2.8
              : variant === 'straight_line'
                ? 2.2
                : variant === 'power_down'
                  ? 1.8
                  : 1.0;

    const minSweepDeg = activeDepthBand === 'deep' ? -44 : variant === 'straight_line' ? -42 : -38;
    const maxSweepDeg = activeDepthBand === 'deep' ? 34 : 56;

    const isInCourt = (sim: ReturnType<typeof simulateBallisticShot>, marginPx: number = 12) =>
      sim.clearedNet &&
      !sim.hitNet &&
      (dir === 1
        ? sim.landX >= CONFIG.court.netX + 55 && sim.landX <= CONFIG.court.rightBoundX - marginPx
        : sim.landX <= CONFIG.court.netX - 55 && sim.landX >= CONFIG.court.leftBoundX + marginPx);

    const scoreCandidate = (sim: ReturnType<typeof simulateBallisticShot>) => {
      const inCourt = isInCourt(sim, 10);
      const landErr = Math.abs(sim.landX - clampedTargetX);
      const actualClearPx = CONFIG.court.netTopY - (sim.yAtNet + radius);
      const clearErr = Math.abs(actualClearPx - desiredClearPx);
      const clearPenalty =
        actualClearPx < minClearPx
          ? (minClearPx - actualClearPx) * 8
          : actualClearPx > maxClearPx
            ? (actualClearPx - maxClearPx) * 3.2
            : 0;
      return landErr + clearErr * clearanceWeight + clearPenalty + (inCourt ? 0 : 750);
    };

    const solveForSpeed = (spd: number, useSpin: number) => {
      let bestDeg = -10;
      let bestCost = Infinity;
      let bestSim = simulateBallisticShot(
        ball.x,
        ball.y,
        Math.cos((-10 * Math.PI) / 180) * spd * dir,
        Math.sin((-10 * Math.PI) / 180) * spd,
        useSpin,
        drag,
        radius,
        dir,
        netClearMargin
      );

      for (let deg = maxSweepDeg; deg >= minSweepDeg; deg -= 2) {
        const rad = (deg * Math.PI) / 180;
        const sim = simulateBallisticShot(
          ball.x,
          ball.y,
          Math.cos(rad) * spd * dir,
          Math.sin(rad) * spd,
          useSpin,
          drag,
          radius,
          dir,
          netClearMargin
        );
        if (!sim.clearedNet || sim.hitNet) continue;
        const cost = scoreCandidate(sim);
        if (cost < bestCost) {
          bestCost = cost;
          bestDeg = deg;
          bestSim = sim;
        }
      }

      for (let deg = bestDeg + 1.5; deg >= bestDeg - 1.5; deg -= 0.5) {
        const rad = (deg * Math.PI) / 180;
        const sim = simulateBallisticShot(
          ball.x,
          ball.y,
          Math.cos(rad) * spd * dir,
          Math.sin(rad) * spd,
          useSpin,
          drag,
          radius,
          dir,
          netClearMargin
        );
        if (!sim.clearedNet || sim.hitNet) continue;
        const cost = scoreCandidate(sim);
        if (cost < bestCost) {
          bestCost = cost;
          bestDeg = deg;
          bestSim = sim;
        }
      }

      return { bestDeg, bestCost, bestSim };
    };

    let chosenSpeed = targetPowerSpeed;
    let solution = solveForSpeed(chosenSpeed, spin);

    // Adjust topspin if needed: extra topspin dives short/mid spikes; reduced spin helps deep spikes carry!
    if (!isInCourt(solution.bestSim, 10) || Math.abs(solution.bestSim.landX - clampedTargetX) > 26) {
      const spinCandidates =
        activeDepthBand === 'deep'
          ? [Math.min(spin, 12) - spin, -spin, -spin - 10]
          : variant === 'power_down' || activeDepthBand === 'short'
            ? [45, 85, 130]
            : variant === 'cross_court'
              ? [24, 48]
              : variant === 'standard'
                ? [18, 34]
                : [14];
      const baseSpin = spin;
      for (const deltaSpin of spinCandidates) {
        const candSpin = baseSpin + deltaSpin;
        const spinAlt = solveForSpeed(chosenSpeed, candSpin);
        if (spinAlt.bestCost < solution.bestCost) {
          solution = spinAlt;
          spin = candSpin;
        }
        if (isInCourt(solution.bestSim, 10) && Math.abs(solution.bestSim.landX - clampedTargetX) <= 26) {
          break;
        }
      }
    }

    // Gently adjust speed if required to land cleanly inside the target band without overshooting endline
    if (
      !isInCourt(solution.bestSim, 10) ||
      Math.abs(solution.bestSim.landX - clampedTargetX) > 44
    ) {
      const trimSteps =
        variant === 'power_down' && activeDepthBand !== 'short'
          ? [0.95, 0.9, 0.86]
          : [0.94, 0.88, 0.82, 0.76, 0.7, 0.64, 0.58];
      for (const mult of trimSteps) {
        const minSpd = variant === 'power_down' && activeDepthBand !== 'short' ? 1100 : 620;
        const trySpd = Math.max(minSpd, targetPowerSpeed * mult);
        const alt = solveForSpeed(trySpd, spin);
        if (alt.bestCost < solution.bestCost) {
          solution = alt;
          chosenSpeed = trySpd;
        }
        if (isInCourt(solution.bestSim, 10) && Math.abs(solution.bestSim.landX - clampedTargetX) <= 44) {
          break;
        }
      }
    }

    const noiseRad =
      (randomFn() * 2 - 1) * CONFIG.timing.accuracyNoiseRad[grade] * mods.accuracyNoiseMult;
    let rad = (solution.bestDeg * Math.PI) / 180 + noiseRad;
    finalSpeed = chosenSpeed;
    finalVx = Math.cos(rad) * finalSpeed * dir;
    finalVy = Math.sin(rad) * finalSpeed;

    // Guarantee net clearance for PERFECT/GOOD/NORMAL shots
    let check = simulateBallisticShot(ball.x, ball.y, finalVx, finalVy, spin, drag, radius, dir, 3);
    let guard = 0;
    while ((!check.clearedNet || check.hitNet) && guard < 12) {
      rad -= 0.025;
      finalVx = Math.cos(rad) * finalSpeed * dir;
      finalVy = Math.sin(rad) * finalSpeed;
      check = simulateBallisticShot(ball.x, ball.y, finalVx, finalVy, spin, drag, radius, dir, 3);
      guard++;
    }

    expectedNetClearanceY = check.yAtNet;
    finalAngleDeg = (Math.atan2(finalVy, Math.abs(finalVx)) * 180) / Math.PI;
  }

  const angularVelocity = dir * (spin * 0.88);
  const isSpecial =
    hasPowerSkill ||
    isThunderContact ||
    (variant === 'power_down' && (grade === 'PERFECT' || grade === 'GOOD')) ||
    (grade === 'PERFECT' && variant !== 'tip_drop');

  return {
    attackType: vProf.attackTypeMap,
    spikeVariant: variant,
    vx: finalVx,
    vy: finalVy,
    spin,
    angularVelocity,
    speed: finalSpeed,
    angleDeg: finalAngleDeg,
    targetX: clampedTargetX,
    expectedNetClearanceY,
    isSpecial,
    shotLabel,
    contactHeightMeters: spikeMods.contactHeightMeters,
    slidingPiercePower: spikeMods.slidingPiercePower,
    shieldDamageMult: spikeMods.shieldDamageMult,
    isThunderSpike: isThunderContact,
    isTopspinFeint: isEnergizeFeint,
  };
}

/**
 * Forward-simulates a single SpikeVariant trajectory for F3 debug visualization and automated tests.
 */
export function simulateSpikeVariantPreview(
  player: PlayerEntity,
  ball: BallEntity,
  variant: SpikeVariant,
  grade: TimingGrade = 'PERFECT'
): SpikeVariantPreview {
  const vProf = CONFIG.spikeVariants[variant];
  const launch = computeSpikeVariantLaunch(player, ball, variant, grade, {
    dirHoldNorm: 0,
    powerScale: 1,
    randomFn: () => 0.5,
  });

  const drag = ball.dragFactor ?? CONFIG.physics.ballBaseDrag;
  const radius = ball.radius ?? CONFIG.physics.ballRadius;
  const dir: 1 | -1 = player.data.team === 'left' ? 1 : -1;
  const points: Array<{ x: number; y: number }> = [{ x: ball.x, y: ball.y }];

  let x = ball.x;
  let y = ball.y;
  let vx = launch.vx;
  let vy = launch.vy;
  const dt = CONFIG.canvas.fixedDt;
  const floorY = CONFIG.court.floorY - radius;
  const netX = CONFIG.court.netX;
  const netHalfW = CONFIG.court.netThickness * 0.5;
  let yAtNet = y;
  let clearedNet = false;
  let hitNet = false;

  for (let i = 0; i < 160; i++) {
    const prevX = x;
    const prevY = y;
    const dragMult = Math.exp(-drag * dt);
    vx *= dragMult;
    vy = vy * dragMult + (CONFIG.physics.ballGravity + launch.spin * CONFIG.physics.ballMagnusCoeff) * dt;
    x += vx * dt;
    y += vy * dt;

    if (!clearedNet && ((dir === 1 && prevX <= netX && x >= netX) || (dir === -1 && prevX >= netX && x <= netX))) {
      const frac = Math.abs(x - prevX) > 1e-4 ? (netX - prevX) / (x - prevX) : 0.5;
      yAtNet = prevY + (y - prevY) * frac;
      clearedNet = yAtNet + radius <= CONFIG.court.netTopY;
    }

    const closestX = Math.max(netX - netHalfW, Math.min(x, netX + netHalfW));
    const closestY = Math.max(CONFIG.court.netTopY, Math.min(y, CONFIG.court.floorY));
    if ((x - closestX) * (x - closestX) + (y - closestY) * (y - closestY) < radius * radius) {
      hitNet = true;
      points.push({ x, y });
      break;
    }

    if (i % 2 === 0 || y >= floorY) {
      points.push({ x, y: Math.min(floorY, y) });
    }
    if (y >= floorY) break;
  }

  return {
    variant,
    keyHint: vProf.keyHint,
    name: vProf.name,
    color: vProf.debugColor,
    launch,
    points,
    landX: x,
    yAtNet,
    clearedNet: clearedNet && !hitNet,
  };
}

/**
 * Evaluates Perfect Block, Block Break, Soft One-Touch, or Recoil using Block/Jump/Attack stats,
 * MB role, directional stance (Press vs Soft One-Touch), signed block timing, and active block skills.
 */
export function resolveBlockContact(
  blocker: PlayerEntity,
  ball: BallEntity,
  randomFn: () => number = Math.random,
  options: { unbreakableBlock?: boolean } = {}
): BlockResolutionResult {
  const dir = blocker.data.team === 'left' ? 1 : -1;
  const box = getBlockHitbox(blocker);
  const mods = getCharacterGameplayModifiers(blocker);

  const aimX = blocker.blockAimX ?? 0;
  const aimY = blocker.blockAimY ?? 0;
  const wantsSoftCushion = aimY > 0.25 || aimX * dir < -0.25;
  const wantsAggressivePress = aimY < -0.25 || aimX * dir > 0.25;

  const incomingSpeed = Math.hypot(ball.vx, ball.vy);
  const timingEval = evaluateBlockTimingWithBias(
    blocker.vy,
    ball.y,
    box.handTopY,
    mods.blockPerfectWindowMult
  );
  const charBlockMods = getCharacteristicModifiers(blocker, { isBlocking: true });
  const unbreakableBlock = Boolean(options.unbreakableBlock || charBlockMods.unbreakableBlock);

  // Compute spikeImpact vs blockIntegrity for Net Block Break detection
  const baseStat = CONFIG.characterBalance.baselineStat;
  const attackerAttack = ball.lastAttackerAttack ?? baseStat;
  const piercePower = ball.slidingPiercePower ?? (ball.isThunderSpike ? 1.0 : 0);
  const spikeImpact =
    incomingSpeed *
    (1 + ((attackerAttack - baseStat) / 100) * 0.48) *
    (1 + piercePower * 0.14) *
    (ball.lastSkillId !== null ? 1.08 : 1.0);

  const blockerAttr = blocker.data.attributes;
  const statIntegrityMult =
    1 +
    ((blockerAttr.block - baseStat) / 100) * 0.85 +
    ((blockerAttr.jump - baseStat) / 100) * 0.35 +
    ((blockerAttr.attack - baseStat) / 100) * 0.22;
  const timingIntegrityMult =
    timingEval.grade === 'PERFECT'
      ? 1.18
      : timingEval.grade === 'GOOD'
        ? 1.02
        : timingEval.grade === 'NORMAL'
          ? 0.82
          : 0.66;
  const pressIntegrityMult = wantsAggressivePress ? 1.08 : wantsSoftCushion ? 0.92 : 1.0;
  const charBlockIntegrityMult =
    charBlockMods.shieldDamageMult < 1 ? 1 / Math.max(0.6, charBlockMods.shieldDamageMult) : 1.0;
  const blockIntegrity =
    CONFIG.block.breakBaseIntegrity *
    Math.max(0.55, statIntegrityMult) *
    mods.blockReboundMult *
    timingIntegrityMult *
    pressIntegrityMult *
    charBlockIntegrityMult;

  const isBlockBreak =
    !unbreakableBlock &&
    !wantsSoftCushion &&
    ball.lastActionWasSpike &&
    incomingSpeed >= CONFIG.block.breakImpactSpeedRef * 0.82 &&
    spikeImpact > blockIntegrity;

  if (isBlockBreak) {
    const attackDir = ball.vx !== 0 ? Math.sign(ball.vx) : -dir;
    const overloadRatio = Math.min(1, Math.max(0, (spikeImpact - blockIntegrity) / 420));
    const retention =
      CONFIG.block.breakPierceRetentionMin +
      overloadRatio * (CONFIG.block.breakPierceRetentionMax - CONFIG.block.breakPierceRetentionMin);
    const pierceSpeed = Math.max(
      CONFIG.block.breakPierceMinForwardSpeed,
      incomingSpeed * retention
    );
    const carryAngle = Math.atan2(
      Math.max(85, Math.abs(ball.vy) * CONFIG.block.breakDeflectVyScale + 65),
      Math.max(190, Math.abs(ball.vx))
    );
    const vx = attackDir * Math.cos(carryAngle) * pierceSpeed;
    const vy = Math.sin(carryAngle) * pierceSpeed;
    return {
      quality: 'NORMAL',
      outcome: 'block_break',
      callout: 'BLOCK BREAK!',
      vx,
      vy,
      spin: ball.spin * 0.84,
      angularVelocity: attackDir * Math.max(14, Math.abs(ball.angularVelocity) * 0.88),
      timingBias: timingEval.timingBias,
      isBlockBreak: true,
      blockerPushPx: CONFIG.block.breakBlockerPushPx,
      blockerKnockbackVx: -dir * CONFIG.block.breakBlockerKnockbackVx,
    };
  }

  // 3. Thunder Spike — Sliding Pierce: punches through non-unbreakable block retaining ~60% speed
  if (ball.isThunderSpike && !unbreakableBlock) {
    const attackDir = ball.vx !== 0 ? Math.sign(ball.vx) : -dir;
    const pierceSpeed = Math.max(
      NISHIKAWA_CONFIG.thunderSpike.pierceBlockMinForwardSpeed,
      incomingSpeed * NISHIKAWA_CONFIG.thunderSpike.pierceBlockSpeedRetention
    );
    const carryAngle = Math.atan2(
      Math.max(95, Math.abs(ball.vy) * NISHIKAWA_CONFIG.thunderSpike.pierceBlockDeflectVyScale + 85),
      Math.max(180, Math.abs(ball.vx))
    );
    const vx = attackDir * Math.cos(carryAngle) * pierceSpeed;
    const vy = Math.sin(carryAngle) * pierceSpeed;
    return {
      quality: 'NORMAL',
      outcome: 'block_recoil',
      callout: 'SLIDING PIERCE!',
      vx,
      vy,
      spin: ball.spin * 0.78,
      angularVelocity: attackDir * Math.max(12, Math.abs(ball.angularVelocity) * 0.8),
      timingBias: timingEval.timingBias,
      isBlockBreak: false,
    };
  }

  const goodJumpTiming =
    Math.abs(blocker.vy) <= CONFIG.block.perfectVyWindow * mods.blockPerfectWindowMult ||
    blocker.vy < 0;
  const handsHighEnough =
    box.handTopY <= ball.y + CONFIG.block.perfectHeightWindow * mods.blockPerfectWindowMult;

  // 4-State Block Outcome #3: BLOCK-OUT (high fast wipe off top/outer edge of blocker hands -> sails OUT for attacker point!)
  const wipedTopFingertips =
    ball.lastActionWasSpike &&
    !wantsSoftCushion &&
    incomingSpeed >= 840 &&
    ((ball.y < box.handTopY - 4 && incomingSpeed >= 900) ||
      (ball.y <= box.handTopY + 8 && !goodJumpTiming && Math.abs(ball.vy) < Math.abs(ball.vx) * 0.58));

  if (wipedTopFingertips) {
    const outDir = ball.vx !== 0 ? Math.sign(ball.vx) : -dir;
    const outVx = outDir * Math.max(790, incomingSpeed * 0.8);
    const outVy = -(260 + randomFn() * 85);
    return {
      quality: 'NORMAL',
      outcome: 'block_out',
      callout: 'BLOCK OUT!',
      vx: outVx,
      vy: outVy,
      spin: outDir * 8,
      angularVelocity: outDir * 14,
      timingBias: timingEval.timingBias,
      isBlockBreak: false,
    };
  }

  const isPerfect = goodJumpTiming && handsHighEnough && !wantsSoftCushion;

  // 4-State Block Outcome #1: SHUT-DOWN (Kill Block — centered apex stuff straight onto attacker's floor!)
  if (isPerfect) {
    const pressVxMult = wantsAggressivePress ? CONFIG.block.pressStuffVxBoost : 1.0;
    const pressVyMult = wantsAggressivePress ? CONFIG.block.pressStuffVyBoost : 1.0;
    const reboundX =
      (CONFIG.block.perfectReboundVx + Math.min(260, incomingSpeed * 0.24) + randomFn() * 75) *
      mods.blockReboundMult *
      pressVxMult;
    const reboundY =
      ball.y < CONFIG.court.netTopY + 14
        ? (CONFIG.block.perfectReboundVy + randomFn() * 90) * mods.blockReboundMult * pressVyMult
        : -220;

    return {
      quality: 'PERFECT',
      outcome: 'kill_block',
      callout: 'SHUT DOWN!',
      vx: dir * reboundX,
      vy: reboundY,
      spin: 12 * mods.blockReboundMult,
      angularVelocity: dir * -14,
      timingBias: timingEval.timingBias,
      isBlockBreak: false,
    };
  }

  // 4-State Block Outcome #2: ONE-TOUCH (Intentional soft cushion OR upper fingertip graze -> slows ball & pops high for counter!)
  const upperFingertipOneTouch =
    !wantsSoftCushion &&
    ball.y <= box.handTopY + 18 &&
    blocker.vy <= CONFIG.block.perfectVyWindow * 1.15;

  if (wantsSoftCushion || upperFingertipOneTouch) {
    const vx = -dir * (CONFIG.block.softBlockOwnSideVxBase + Math.abs(ball.vx) * 0.14);
    const vy = CONFIG.block.softBlockUpwardVy - 45 - randomFn() * 65;
    return {
      quality: 'NORMAL',
      outcome: 'soft_block',
      callout: 'ONE TOUCH!',
      vx,
      vy,
      spin: -3,
      angularVelocity: dir * -4,
      timingBias: timingEval.timingBias,
      isBlockBreak: false,
    };
  }

  const deflectBackOver = randomFn() < 0.45 && ball.y < CONFIG.court.netTopY + 10;
  const isHeavySpikeRecoil =
    !deflectBackOver &&
    (incomingSpeed >= CONFIG.block.heavySpikeSpeedThreshold || ball.lastSkillId !== null) &&
    blocker.vy > CONFIG.block.perfectVyWindow * 1.15;

  if (isHeavySpikeRecoil) {
    const vx = -dir * (CONFIG.block.recoilDeflectVxBase + Math.abs(ball.vx) * CONFIG.block.recoilSpeedTransfer);
    const vy = CONFIG.block.recoilDeflectVy - randomFn() * 60;
    return {
      quality: 'NORMAL',
      outcome: 'block_recoil',
      callout: 'BLOCK RECOIL!',
      vx,
      vy,
      spin: -6,
      angularVelocity: dir * -8,
      timingBias: timingEval.timingBias,
      isBlockBreak: false,
    };
  }

  const vx = deflectBackOver
    ? dir * (CONFIG.block.normalDeflectVx + randomFn() * 110)
    : -dir * (110 + Math.abs(ball.vx) * 0.16);
  const vy = CONFIG.block.normalDeflectVy - randomFn() * 70;

  return {
    quality: 'NORMAL',
    outcome: deflectBackOver ? 'deflect_over' : 'soft_block',
    callout: deflectBackOver ? 'BLOCK DEFLECT!' : 'ONE TOUCH!',
    vx,
    vy,
    spin: -4,
    angularVelocity: dir * -5,
    timingBias: timingEval.timingBias,
    isBlockBreak: false,
  };
}

/**
 * Computes launch parameters for Standing, Float, Jump, and Power serves.
 */
export function computeServeLaunch(
  server: PlayerEntity,
  ball: BallEntity,
  serveType: ServeType,
  grade: TimingGrade,
  aimX: number,
  aimY: number,
  randomFn: () => number = Math.random,
  isSkillEnhanced: boolean = false
): ServeLaunchResult {
  const dir: 1 | -1 = server.data.team === 'left' ? 1 : -1;
  const profile = CONFIG.serves[serveType];
  const mods = getCharacterGameplayModifiers(server);
  const charServeMods = getCharacteristicModifiers(server, { isServing: true });
  const baseCharServeMods = getCharacteristicModifiers(server);
  const serveSpeedRatio =
    baseCharServeMods.serveSpeedMult > 0
      ? charServeMods.serveSpeedMult / baseCharServeMods.serveSpeedMult
      : charServeMods.serveSpeedMult;

  // Bug 5 Fix: Guarantee safe 45px+ baseline margin and 25–35px net clearance on all AI & clean serves
  const baselineSafeMargin = !server.data.isHuman || grade !== 'BAD' ? 52 : 45;
  const floatSafeMargin = profile.isFloat && grade !== 'BAD' ? 28 : 0;
  const oppMinX =
    dir === 1
      ? CONFIG.court.netX + 115
      : CONFIG.court.leftBoundX + baselineSafeMargin + floatSafeMargin;
  const oppMaxX =
    dir === 1
      ? CONFIG.court.rightBoundX - baselineSafeMargin - floatSafeMargin
      : CONFIG.court.netX - 115;
  const oppMidX = (oppMinX + oppMaxX) * 0.5;
  const spread = (oppMaxX - oppMinX) * 0.44;

  const baseJitter =
    grade === 'PERFECT'
      ? 0
      : grade === 'GOOD'
        ? (randomFn() - 0.5) * 48
        : grade === 'NORMAL'
          ? (randomFn() - 0.5) * 88
          : (randomFn() - 0.5) * 165;
  const jitterPx = baseJitter * mods.accuracyNoiseMult * (isSkillEnhanced ? 0.55 : 1);

  const aimedServeX =
    charServeMods.aimTargetX !== null
      ? charServeMods.aimTargetX + jitterPx * 0.35
      : oppMidX + aimX * dir * spread + jitterPx;

  const allowOutOvershoot = server.data.isHuman && grade === 'BAD' ? 45 : 0;
  const targetX = Math.max(
    oppMinX - allowOutOvershoot,
    Math.min(oppMaxX + allowOutOvershoot, aimedServeX)
  );

  const gradeFlightScale =
    grade === 'PERFECT' ? 0.88 : grade === 'GOOD' ? 1.0 : grade === 'NORMAL' ? 1.12 : 1.26;
  const skillFlightScale = isSkillEnhanced ? CONFIG.serveSkillBonus.flightTimeScale : 1.0;
  const skyballFlightBonus = charServeMods.skyballServeActive ? 1.48 : 1.0;
  const rawFlight =
    (((profile.baseFlight * gradeFlightScale * skillFlightScale) - aimY * 0.1) *
      skyballFlightBonus) /
    Math.max(0.5, mods.serveSpeedMult * serveSpeedRatio);
  const flightTime = Math.max(0.56, rawFlight);

  const skillSpinBonus = isSkillEnhanced && !profile.isFloat ? CONFIG.serveSkillBonus.extraSpin : 0;
  const spin =
    (profile.spin + skillSpinBonus + charServeMods.spinBonus) *
    mods.serveSpeedMult *
    (grade === 'PERFECT' ? 1.15 : 1.0);
  const drag = ball.dragFactor ?? CONFIG.physics.ballBaseDrag;
  const radius = ball.radius ?? CONFIG.physics.ballRadius;

  const solved = solveBallisticVelocity(
    ball.x,
    ball.y,
    targetX,
    CONFIG.court.floorY - radius,
    flightTime,
    spin
  );

  let finalVx = solved.vx;
  let finalVy = solved.vy;
  if (charServeMods.skyballServeActive) {
    finalVy = Math.min(finalVy, -960);
  }

  if (grade !== 'BAD' || !server.data.isHuman) {
    // Guarantee >= 28–34px net clearance & >= 45px inside opponent baseline via forward simulation
    // Float serves get extra margin (54px) to absorb sinusoidal aerodynamic dip at the net tape
    const netClearMargin = charServeMods.skyballServeActive
      ? 140
      : profile.isFloat
        ? 54
        : 32;
    const desiredMinY = CONFIG.court.netTopY - radius - netClearMargin;
    const desiredSpan = Math.abs(targetX - ball.x);
    const safeMinLandX = dir === 1 ? CONFIG.court.netX + 85 : CONFIG.court.leftBoundX + 46;
    const safeMaxLandX = dir === 1 ? CONFIG.court.rightBoundX - 46 : CONFIG.court.netX - 85;

    for (let iter = 0; iter < 14; iter++) {
      const sim = simulateBallisticShot(
        ball.x,
        ball.y,
        finalVx,
        finalVy,
        spin,
        drag,
        radius,
        dir,
        netClearMargin * 0.5
      );
      if (sim.hitNet || !sim.clearedNet || sim.yAtNet > desiredMinY) {
        const deficit = sim.hitNet ? 52 : Math.max(22, (sim.yAtNet - desiredMinY) * 1.25);
        finalVy -= deficit;
        continue;
      }
      const outPastBaseline =
        (dir === 1 && sim.landX > safeMaxLandX) || (dir === -1 && sim.landX < safeMinLandX);
      if (outPastBaseline) {
        finalVx *= 0.93;
        continue;
      }
      if (iter < 12) {
        const actualSpan = Math.abs(sim.landX - ball.x);
        if (actualSpan > 40) {
          const ratio = Math.max(0.84, Math.min(1.14, desiredSpan / actualSpan));
          if (Math.abs(ratio - 1) < 0.025) break;
          finalVx *= ratio;
          continue;
        }
      }
      break;
    }
  }

  const isSpecial =
    isSkillEnhanced ||
    charServeMods.skyballServeActive ||
    charServeMods.slidingPiercePower >= 0.45 ||
    serveType === 'power' ||
    (serveType === 'jump' && grade === 'PERFECT');
  const label = charServeMods.skyballServeActive
    ? 'SKYBALL SERVE!'
    : charServeMods.slidingPiercePower >= 0.45
      ? 'SOLAR FLARE SERVE!'
      : isSkillEnhanced
        ? `${server.data.skill.name.toUpperCase()} SERVE!`
        : profile.label;

  return {
    serveType,
    vx: finalVx,
    vy: finalVy,
    spin,
    angularVelocity: profile.isFloat ? dir * 1.2 : dir * Math.max(6, spin * 0.78),
    isFloatServe: profile.isFloat || charServeMods.serveFloatMult > 1.15,
    isSpecial,
    skillEnhanced: isSkillEnhanced,
    label,
    shieldDamageMult: charServeMods.shieldDamageMult,
    slidingPiercePower: charServeMods.slidingPiercePower,
    isSkyballServe: Boolean(charServeMods.skyballServeActive),
  };
}

/**
 * Computes set launch velocity for Open, Quick, Fast, or Pipe set styles.
 */
export function computeSetLaunch(
  setter: PlayerEntity,
  ball: BallEntity,
  style: SetStyle,
  isThirdTouch: boolean,
  targetOverrideX: number | null,
  aimX: number,
  aimY: number,
  options: { isEmergencyPass?: boolean } = {}
): {
  vx: number;
  vy: number;
  spin: number;
  setStyle: SetStyle;
  expectedApexY: number;
  isHighSet: boolean;
  setterPersonality: SetterPersonalityId;
  personalityCallout: string;
} {
  const team = setter.data.team;
  const dir = team === 'left' ? 1 : -1;
  const mods = getCharacterGameplayModifiers(setter);
  const personality = getSetterPersonality(setter.data.id);

  // Emergency high bumps from a Sliding Dive break quick tempo -> force safer 'open' recovery set
  const effectiveStyle: SetStyle =
    options.isEmergencyPass && (style === 'quick' || style === 'fast') ? 'open' : style;

  const prof = CONFIG.sets[effectiveStyle];
  const isHighSet =
    !isThirdTouch &&
    ((effectiveStyle === 'open' && aimY < -0.3) || personality.id === 'high_net');
  const isLowMod = !isThirdTouch && aimY > 0.3;

  const highThirdBallParams = isThirdTouch ? getHighThirdBallParams(setter) : null;

  let targetX: number;
  if (isThirdTouch) {
    const deepOffset = highThirdBallParams ? highThirdBallParams.deepTargetOffsetFromNet : 275;
    const aimSpan = highThirdBallParams ? highThirdBallParams.aimShiftPx : 145;
    targetX =
      team === 'left'
        ? Math.min(CONFIG.court.rightBoundX - 28, CONFIG.court.netX + deepOffset + aimX * aimSpan)
        : Math.max(CONFIG.court.leftBoundX + 28, CONFIG.court.netX - deepOffset + aimX * aimSpan);
  } else if (targetOverrideX !== null) {
    targetX = targetOverrideX + aimX * 95 + dir * personality.targetNetShiftPx * 0.45;
  } else {
    targetX = CONFIG.court.netX - dir * prof.targetNetOffset + aimX * 105 + dir * personality.targetNetShiftPx;
  }

  if (!isThirdTouch) {
    const setterXDistNet = Math.abs(setter.x - CONFIG.court.netX);
    const hasFarStable = setter.charState !== undefined || setter.data.role === 'S';
    const setCharMods = getCharacteristicModifiers(setter, {
      isQuickSet: effectiveStyle === 'quick' || effectiveStyle === 'fast',
      isThirdTouch: false,
    });
    if (hasFarStable && setCharMods.defenseErrorMult < 0.85 && setterXDistNet > CONFIG.court.attackLineOffset) {
      // Far Stable Toss / Soft Second Toss pulls bad backcourt passes cleanly between 3m line and net
      const idealNetGap = Math.min(CONFIG.court.attackLineOffset - 40, prof.targetNetOffset + 25);
      const pulledX = CONFIG.court.netX - dir * idealNetGap + aimX * 65;
      targetX = targetOverrideX !== null ? targetX * 0.55 + pulledX * 0.45 : pulledX;
    }
    targetX =
      team === 'left'
        ? Math.max(CONFIG.court.leftBoundX + 55, Math.min(CONFIG.court.netX - 72, targetX))
        : Math.max(CONFIG.court.netX + 72, Math.min(CONFIG.court.rightBoundX - 55, targetX));
  }

  // Modulate set height and airtime cleanly from aimY (W = high lofty set, S = low/fast snap)
  const isSkillTempo = !isThirdTouch && mods.setFlightScale < 0.99;
  const phantomApexMult =
    !isThirdTouch && typeof setter.charState?.flags?.phantomSetApexBoostMult === 'number'
      ? setter.charState.flags.phantomSetApexBoostMult
      : 1;
  const phantomLiftPx = phantomApexMult > 1 ? Math.round((phantomApexMult - 1) * 260) : 0;
  const apexDelta =
    (aimY < 0
      ? aimY * CONFIG.setHeightControl.highApexLiftPx
      : aimY * CONFIG.setHeightControl.lowApexDropPx) +
    (isSkillTempo ? (effectiveStyle === 'quick' ? 10 : 16) : 0) +
    (!isThirdTouch ? personality.targetHeightDeltaPx : 0) -
    phantomLiftPx;
  const desiredApexY = Math.max(
    CONFIG.setHeightControl.minSafeApexY - (phantomLiftPx > 0 ? 18 : 0),
    Math.min(CONFIG.court.netTopY - 38, prof.apexY + apexDelta)
  );
  const hitDropBelowApex = Math.max(18, prof.hitY - prof.apexY);
  const targetY = isThirdTouch
    ? CONFIG.court.floorY - 36
    : Math.min(CONFIG.court.netTopY - 30, desiredApexY + hitDropBelowApex);

  const flightModSec =
    aimY < 0
      ? -aimY * CONFIG.setHeightControl.highFlightBonusSec
      : -aimY * CONFIG.setHeightControl.lowFlightCutSec;
  const thirdBallBonusSec = highThirdBallParams ? highThirdBallParams.flightTimeBonusSec : 0;
  const personalityArcSec = !isThirdTouch ? personality.arcTimeDeltaSec : 0;
  const flightTime = Math.max(
    0.42,
    (prof.flightTime + flightModSec + thirdBallBonusSec + personalityArcSec) * mods.setFlightScale
  );
  const spin =
    effectiveStyle === 'quick'
      ? isSkillTempo
        ? 14
        : 8
      : isSkillTempo
        ? 4
        : -2;

  const solved = solveBallisticVelocity(ball.x, ball.y, targetX, targetY, flightTime, spin);
  let vx = solved.vx;
  let vy = solved.vy;

  const gEff = CONFIG.physics.ballGravity + spin * CONFIG.physics.ballMagnusCoeff;

  if (isThirdTouch) {
    if (highThirdBallParams) {
      vy = Math.min(highThirdBallParams.minVy, vy - highThirdBallParams.apexLiftPx);
    } else {
      vy = Math.min(prof.minVy, vy);
    }
  } else {
    // Ensure non-quick high/mid sets reliably reach their target apex height even if picked up overhead!
    if (effectiveStyle !== 'quick' && !isLowMod) {
      const risePx = Math.max(24, ball.y - desiredApexY);
      const apexReqVy = -Math.sqrt(2 * gEff * risePx) * 1.035;
      if (vy > apexReqVy) {
        vy = apexReqVy;
      }
    }

    const minLiftVy = Math.min(-360, prof.minVy * 0.78);
    const vyClamped = vy > minLiftVy;
    if (vyClamped) {
      vy = minLiftVy;
    }

    const disc = vy * vy + 2 * gEff * Math.max(10, CONFIG.court.floorY - ball.radius - ball.y);
    const estFloorTime = Math.max(0.45, (-vy + Math.sqrt(Math.max(0, disc))) / gEff);

    // Keep horizontal arrival synchronized to the true arc & mods.setFlightScale (e.g. Blue Tempo)
    if (vyClamped) {
      const estHitTime = Math.max(0.32, Math.min(estFloorTime * 0.74, flightTime * 1.12));
      const dragFactor = Math.exp(-CONFIG.physics.ballBaseDrag * estHitTime * 0.5);
      vx = (targetX - ball.x) / Math.max(0.28, estHitTime * dragFactor);
    }

    // Hard safety guard: drag-integrated floor landing stays strictly on our own half of the net!
    const netSafetyMargin = effectiveStyle === 'quick' ? 16 : 24;
    const maxTravelToNet =
      team === 'left'
        ? Math.max(0, CONFIG.court.netX - netSafetyMargin - ball.x)
        : Math.max(0, ball.x - (CONFIG.court.netX + netSafetyMargin));
    const drag = Math.max(0.001, CONFIG.physics.ballBaseDrag);
    const floorTravelSpan = (1 - Math.exp(-drag * estFloorTime)) / drag;
    const maxSafeVxTowardNet = maxTravelToNet / Math.max(0.4, floorTravelSpan);
    if (team === 'left' && vx > maxSafeVxTowardNet) {
      vx = maxSafeVxTowardNet;
    } else if (team === 'right' && vx < -maxSafeVxTowardNet) {
      vx = -maxSafeVxTowardNet;
    }
  }

  const expectedApexY =
    vy < 0 ? ball.y - (vy * vy) / (2 * gEff * 1.04) : ball.y;

  return {
    vx,
    vy,
    spin,
    setStyle: effectiveStyle,
    expectedApexY,
    isHighSet,
    setterPersonality: personality.id,
    personalityCallout: personality.calloutLabel,
  };
}

/**
 * Computes receive launch velocity (soft high pass cleanly toward Setter's optimal zone),
 * including Phase 7 Heavy Dig shock absorption, Team Shield Break recoil, and Chance Ball loft.
 */
export function computeReceiveLaunch(
  receiver: PlayerEntity,
  ball: BallEntity,
  setterX: number,
  grade: TimingGrade,
  aimX: number,
  randomFn: () => number = Math.random,
  options: {
    isShieldBreak?: boolean;
    shieldBreakLevel?: 0 | 1 | 2 | 3;
    isChanceBall?: boolean;
    isOverpass?: boolean;
    lowShieldDegraded?: boolean;
    passQualityFactor?: number;
  } = {}
): { vx: number; vy: number; spin: number; isHeavyDig: boolean; isOverpass: boolean } {
  const team = receiver.data.team;
  const mods = getCharacterGameplayModifiers(receiver);
  const incomingSpeed = Math.hypot(ball.vx, ball.vy);
  const isHeavyDig = incomingSpeed >= CONFIG.actions.heavyDigSpeedThreshold;
  const heavyRatio = isHeavyDig
    ? Math.min(1, (incomingSpeed - CONFIG.actions.heavyDigSpeedThreshold) / 650)
    : 0;

  const breakLevel: 0 | 1 | 2 | 3 =
    options.shieldBreakLevel !== undefined
      ? options.shieldBreakLevel
      : options.isShieldBreak
        ? 3
        : 0;
  const isShieldBreak = breakLevel > 0;
  const isOverpass = Boolean(options.isOverpass) && !isShieldBreak;
  const lowShieldDegraded = Boolean(options.lowShieldDegraded) && !isShieldBreak && !isOverpass;
  const passQuality = Math.max(0.35, Math.min(1.0, options.passQualityFactor ?? 1.0));
  const isChanceBall = Boolean(options.isChanceBall) && !isShieldBreak && !isOverpass;
  const recoilDir: 1 | -1 = team === 'left' ? -1 : 1;

  // Low-Shield Overpass: ball pops high and crosses straight over the net into opponent's attack zone!
  if (isOverpass) {
    const oppDir: 1 | -1 = team === 'left' ? 1 : -1;
    const overpassOffset = 125 + randomFn() * 115;
    const overpassTargetX = CONFIG.court.netX + oppDir * overpassOffset;
    const overpassTargetY = CONFIG.court.netTopY - 68;
    const solved = solveBallisticVelocity(
      ball.x,
      ball.y,
      overpassTargetX,
      overpassTargetY,
      1.05,
      -2
    );
    return {
      vx: solved.vx,
      vy: Math.min(-520, solved.vy),
      spin: -2,
      isHeavyDig,
      isOverpass: true,
    };
  }

  // Escalating 3-tier Shield Break physics (bypassing setter solve, softened for fair slide-save counterplay):
  // Tier 1 -> high recoverable backward pop (4.0-6.2m, >=68px recoil);
  // Tier 2 -> brisk mid-deep push toward back court (5.8-7.6m, >=132px recoil);
  // Tier 3+ -> deep back-court scramble launch (still saveable by an agile dive/slide).
  if (breakLevel === 1 || breakLevel === 2) {
    const pxPerM = CONFIG.units.pxPerMeter;
    const tierCfg =
      breakLevel === 1 ? CONFIG.teamShield.breakTiers.tier1 : CONFIG.teamShield.breakTiers.tier2;
    const offsetM = tierCfg.recoilMinM + randomFn() * (tierCfg.recoilMaxM - tierCfg.recoilMinM);
    const desiredRecoilX = CONFIG.court.netX + recoilDir * offsetM * pxPerM + aimX * 22;
    const guaranteedBackwardX = ball.x + recoilDir * tierCfg.minBackwardPushPx;
    const rawRecoilX =
      recoilDir < 0
        ? Math.min(desiredRecoilX, guaranteedBackwardX)
        : Math.max(desiredRecoilX, guaranteedBackwardX);
    const minOwnX = team === 'left' ? CONFIG.court.leftBoundX + 14 : CONFIG.court.netX + 180;
    const maxOwnX = team === 'left' ? CONFIG.court.netX - 180 : CONFIG.court.rightBoundX - 14;
    const targetRecoilX = Math.max(minOwnX, Math.min(maxOwnX, rawRecoilX));
    const targetRecoilY = breakLevel === 1 ? CONFIG.court.floorY - 128 : CONFIG.court.floorY - 92;
    const flightTime = CONFIG.actions.receiveArcTime + tierCfg.extraArcSec;
    const spin = breakLevel === 1 ? -2 : recoilDir * 3;
    const solved = solveBallisticVelocity(
      ball.x,
      ball.y,
      targetRecoilX,
      targetRecoilY,
      flightTime,
      spin
    );
    return {
      vx: solved.vx,
      vy: solved.vy,
      spin,
      isHeavyDig,
      isOverpass: false,
    };
  }

  if (breakLevel >= 3) {
    const speedFactor = Math.min(1.16, Math.max(0.88, incomingSpeed / 1020));
    const reboundSpeedX = (310 + randomFn() * 100) * speedFactor;
    const vx = recoilDir * reboundSpeedX + aimX * 45;
    const vy = -(420 + randomFn() * 80);
    const spin = recoilDir * (7 + randomFn() * 5);
    return {
      vx,
      vy,
      spin,
      isHeavyDig,
      isOverpass: false,
    };
  }

  const rawJitter = isChanceBall
    ? 0
    : grade === 'PERFECT'
      ? 0
      : grade === 'GOOD'
        ? (randomFn() - 0.5) * 32
        : grade === 'NORMAL'
          ? (randomFn() - 0.5) * 78
          : (randomFn() - 0.5) * 185;

  const lowShieldJitterBoost = lowShieldDegraded ? (1 - passQuality) * 115 * (randomFn() - 0.5) : 0;
  const lowShieldBackwardDrift = lowShieldDegraded ? recoilDir * (1 - passQuality) * 82 : 0;
  const jitter = rawJitter * mods.defenseErrorMult + lowShieldJitterBoost;
  const heavyRecoilPx =
    isHeavyDig && grade !== 'PERFECT' && !isChanceBall
      ? recoilDir *
        heavyRatio *
        CONFIG.actions.heavyDigRecoilMaxPx *
        mods.defenseErrorMult *
        (grade === 'GOOD' ? 0.45 : grade === 'NORMAL' ? 1.0 : 1.45)
      : 0;

  const rawTargetX = setterX + aimX * 125 + jitter + heavyRecoilPx + lowShieldBackwardDrift;
  const minX =
    team === 'left'
      ? CONFIG.court.leftBoundX + (grade === 'BAD' ? -58 : 42)
      : CONFIG.court.netX + 62;
  const maxX =
    team === 'left'
      ? CONFIG.court.netX - 62
      : CONFIG.court.rightBoundX + (grade === 'BAD' ? 58 : -42);
  const targetX = Math.max(minX, Math.min(maxX, rawTargetX));

  const extraArcSec = isChanceBall
    ? CONFIG.teamShield.chanceBallExtraArcSec
    : lowShieldDegraded
      ? (1 - passQuality) * 0.24
      : isHeavyDig && grade !== 'BAD'
        ? heavyRatio * CONFIG.actions.heavyDigExtraArcSec * Math.max(0.75, 1.8 - mods.defenseErrorMult)
        : 0;
  const flightTime = grade === 'BAD' ? 0.92 : CONFIG.actions.receiveArcTime + extraArcSec;
  const { vx, vy } = solveBallisticVelocity(
    ball.x,
    ball.y,
    targetX,
    CONFIG.court.floorY - 128,
    flightTime,
    -3
  );

  const minVy = isChanceBall ? CONFIG.actions.receiveMinVy - 35 : CONFIG.actions.receiveMinVy;
  return {
    vx,
    vy: Math.min(CONFIG.actions.receiveMaxVy, Math.max(minVy, vy)),
    spin: -3,
    isHeavyDig,
    isOverpass: false,
  };
}

/**
 * Computes Sliding Dive save trajectory (The Spike Cross tradeoff):
 * Preserves Team Guard Shield & rescues extreme spikes, BUT pops a very high, steep
 * Emergency Bump toward mid-own-court — breaking fast-tempo offense and giving opponent blockers
 * time to form a double block!
 */
export function computeDiveSaveLaunch(
  diver: PlayerEntity,
  ball: BallEntity,
  setterX: number,
  grade: TimingGrade,
  aimX: number,
  randomFn: () => number = Math.random
): { vx: number; vy: number; spin: number; isEmergencyHighBump: boolean } {
  const team = diver.data.team;
  const midOwnX =
    team === 'left'
      ? CONFIG.court.netX - 240
      : CONFIG.court.netX + 240;
  // Pull heavily toward mid-court instead of crisp Setter target so it breaks fast-tempo offense
  const emergencyTargetX =
    midOwnX * 0.65 + setterX * 0.35 + aimX * 55 + (randomFn() - 0.5) * 48;
  const minX = team === 'left' ? CONFIG.court.leftBoundX + 52 : CONFIG.court.netX + 96;
  const maxX = team === 'left' ? CONFIG.court.netX - 96 : CONFIG.court.rightBoundX - 52;
  const targetX = Math.max(minX, Math.min(maxX, emergencyTargetX));

  const emergencyFlightTime =
    CONFIG.actions.receiveArcTime + (grade === 'PERFECT' ? 0.36 : 0.46);
  const solved = solveBallisticVelocity(
    ball.x,
    ball.y,
    targetX,
    CONFIG.court.floorY - 148,
    emergencyFlightTime,
    -1.5
  );
  // Guarantee a dramatic high emergency pop!
  const vy = Math.min(
    CONFIG.actions.diveSaveMaxVy - 55,
    Math.max(CONFIG.actions.diveSaveMinVy - 45, solved.vy - 42)
  );
  return {
    vx: solved.vx * 0.88,
    vy,
    spin: -1.5,
    isEmergencyHighBump: true,
  };
}
