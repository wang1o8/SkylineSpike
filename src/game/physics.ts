import { getCharacterGameplayModifiers } from './characterSystem.ts';
import { CONFIG, HITBOX } from './config.ts';
import { computeRigWorldJoints } from './rig.ts';
import type {
  BallEntity,
  BallPrediction,
  BlockHitbox,
  CapsuleHitbox,
  HitboxKind,
  PlayerEntity,
  PlayerHitboxes,
  TimingBias,
  TimingGrade,
} from './types';

export interface UnifiedContactTimingOutcome {
  grade: TimingGrade;
  timingBias: TimingBias;
  /** Signed timing error in ms (<0 = early/ascending, 0 = apex ideal, >0 = late/descending) */
  timingOffsetMs: number;
  /** Single source of truth for launch power multiplier */
  powerMult: number;
  /** Single source of truth for block/guard shield damage multiplier */
  blockDamageScale: number;
  /** Single source of truth for visual/camera/audio impact tier */
  feedbackTier: 'soft' | 'normal' | 'perfect';
}

/**
 * Single source of truth evaluating contact timing (early / perfect / late)
 * and mapping it consistently to power, block/shield damage, and visual feedback tier.
 */
export function evaluateUnifiedContactTiming(
  playerVy: number,
  ballY: number,
  idealHandY: number,
  timingWindowMult: number = 1.0
): UnifiedContactTimingOutcome {
  const safeMult = Math.max(0.5, timingWindowMult);
  const absVy = Math.abs(playerVy);
  const alignErr = Math.abs(ballY - idealHandY);
  const perfectVy = CONFIG.timing.perfectVyMax * safeMult;
  const goodVy = CONFIG.timing.goodVyMax * safeMult;
  const normalVy = CONFIG.timing.normalVyMax * safeMult;
  const perfectAlign = CONFIG.timing.perfectAlignMaxPx * safeMult;
  const goodAlign = CONFIG.timing.goodAlignMaxPx * safeMult;
  const normalAlign = CONFIG.timing.normalAlignMaxPx * safeMult;

  let grade: TimingGrade = 'BAD';
  if (absVy <= perfectVy && alignErr <= perfectAlign) {
    grade = 'PERFECT';
  } else if (absVy <= goodVy && alignErr <= goodAlign) {
    grade = 'GOOD';
  } else if (absVy <= normalVy && alignErr <= normalAlign) {
    grade = 'NORMAL';
  }

  let timingBias: TimingBias = 'perfect';
  if (grade !== 'PERFECT') {
    if (absVy > perfectVy) {
      timingBias = playerVy < 0 ? 'early' : 'late';
    } else {
      timingBias = ballY < idealHandY ? 'early' : 'late';
    }
  }

  // Approximate signed contact delta from apex in milliseconds using player gravity
  const timingOffsetMs = Math.round((playerVy / Math.max(1, CONFIG.physics.playerGravity)) * 1000);
  const powerMult = CONFIG.timing.powerMult[grade];
  const blockDamageScale =
    grade === 'PERFECT' ? 1.25 : grade === 'GOOD' ? 1.04 : grade === 'NORMAL' ? 0.85 : 0.64;
  const feedbackTier: UnifiedContactTimingOutcome['feedbackTier'] =
    grade === 'PERFECT' ? 'perfect' : grade === 'GOOD' ? 'normal' : 'soft';

  return {
    grade,
    timingBias,
    timingOffsetMs,
    powerMult,
    blockDamageScale,
    feedbackTier,
  };
}

// Dedicated animation-independent & rig-attached ball physics engine:
// - Sub-stepped integration (prevents tunneling through net, floor, or hitboxes)
// - Gravity + exponential aerodynamic drag + Magnus spin effect
// - Float Serve aerodynamic instability
// - Unified swept circle-vs-circle and circle-vs-AABB hit detection inside substeps

export interface ContactHitResult {
  player: PlayerEntity;
  hitboxKind: HitboxKind;
  centerDistPx: number;
  combinedRadiusPx: number;
  ballX: number;
  ballY: number;
  hitboxX: number;
  hitboxY: number;
}

export interface BallStepResult {
  hitFloor: boolean;
  hitNet: boolean;
  hitCeiling: boolean;
  netImpactY: number;
  blockedByPlayer: PlayerEntity | null;
  contactHit: ContactHitResult | null;
}

export interface BallStepOptions {
  hitboxScale?: number;
  humanLeniency?: number;
  enableHitContacts?: boolean;
  ignoreTouchPlayerId?: string | null;
  ignoreTouchTeam?: 'left' | 'right' | null;
}

/**
 * Converts logical canvas pixels to volleyball court meters (176px = 3.00m attack line).
 */
export function pxToMeters(px: number): number {
  if (!Number.isFinite(px)) return 0;
  return px / CONFIG.units.pxPerMeter;
}

/**
 * Converts volleyball court meters to logical canvas pixels.
 */
export function metersToPx(meters: number): number {
  if (!Number.isFinite(meters)) return 0;
  return meters * CONFIG.units.pxPerMeter;
}

/**
 * Computes calibrated vertical Contact Point height in meters above the court floor.
 * Matches Nishikawa's 4.0m Thunder Spike threshold (103 px/m -> ballY <= 192 at floorY = 604).
 */
export function computeContactHeightMeters(
  ballY: number,
  floorY: number = CONFIG.court.floorY
): number {
  if (!Number.isFinite(ballY) || !Number.isFinite(floorY)) return 0;
  const heightPx = Math.max(0, floorY - ballY);
  return heightPx / CONFIG.units.pxPerVerticalMeter;
}

/**
 * Converts ball/entity speed in px/s to volleyball meters/sec (m/s).
 */
export function pxSpeedToMps(speedPxPerSec: number): number {
  if (!Number.isFinite(speedPxPerSec) || speedPxPerSec <= 0) return 0;
  return (speedPxPerSec / CONFIG.units.pxPerMeter) * CONFIG.units.arcadeSpeedScale;
}

export const PX_PER_SEC_TO_KMH =
  (1 / CONFIG.units.pxPerMeter) * CONFIG.units.arcadeSpeedScale * 3.6;

/**
 * Converts ball speed in px/s to km/h (strictly m/s * 3.6).
 */
export function pxSpeedToKmh(speedPxPerSec: number): number {
  return pxSpeedToMps(speedPxPerSec) * 3.6;
}

/**
 * Formats ball speed in px/s as a rounded km/h display string.
 */
export function formatSpeedKmh(speedPxPerSec: number): string {
  return `${Math.round(pxSpeedToKmh(speedPxPerSec))} km/h`;
}

export interface BallAeroTransform {
  speed: number;
  angleRad: number;
  stretchX: number;
  squashY: number;
  trailWidthScale: number;
  hasMachCone: boolean;
  machIntensity: number;
}

/**
 * Computes Phase 8 high-speed aerodynamic visual parameters (velocity-aligned squash/stretch,
 * ribbon trail expansion, and Sonic Mach Cone shock front) from real simulated ball velocity.
 */
export function computeBallAeroTransform(
  vx: number,
  vy: number,
  isAggressiveShot: boolean = true
): BallAeroTransform {
  const speed = Math.hypot(vx, vy);
  const angleRad = speed > 1e-4 ? Math.atan2(vy, vx) : 0;

  let stretchX = 1.0;
  let squashY = 1.0;
  if (isAggressiveShot && speed >= CONFIG.juice.ballAeroStretchThreshold) {
    const ratio = Math.min(1, (speed - CONFIG.juice.ballAeroStretchThreshold) / 750);
    stretchX = 1 + ratio * CONFIG.juice.ballAeroMaxStretch;
    squashY = 1 / Math.sqrt(stretchX);
  }

  const trailWidthScale =
    speed >= CONFIG.juice.extremeTrailSpeedThreshold
      ? 1 + Math.min(0.42, (speed - CONFIG.juice.extremeTrailSpeedThreshold) / 1100)
      : 1.0;

  const hasMachCone = isAggressiveShot && speed >= CONFIG.juice.sonicMachConeSpeedThreshold;
  const machIntensity = hasMachCone
    ? Math.min(1, 0.36 + (speed - CONFIG.juice.sonicMachConeSpeedThreshold) / 520)
    : 0;

  return {
    speed,
    angleRad,
    stretchX,
    squashY,
    trailWidthScale,
    hasMachCone,
    machIntensity,
  };
}

export function createBallEntity(x: number, y: number): BallEntity {
  return {
    x,
    y,
    prevX: x,
    prevY: y,
    vx: 0,
    vy: 0,
    radius: CONFIG.physics.ballRadius,
    rotation: 0,
    angularVelocity: 0,
    spin: 0,
    dragFactor: CONFIG.physics.ballBaseDrag,
    isFloatServe: false,
    floatPhase: 0,
    floatSeed: 0,
    isServeBall: false,
    active: false,
    inPlay: false,
    contactLockTimer: 0,
    impulseSeq: 0,
    lastTouchTeam: null,
    lastTouchPlayerId: null,
    lastActionWasSpike: false,
    lastActionWasBlock: false,
    lastAttackType: null,
    lastServeType: null,
    lastSetStyle: null,
    lastActionGrade: null,
    lastSkillId: null,
    lastSkillCharId: null,
    trail: [],
    hitFlash: 0,
    sweetSpotActive: false,
    slidingPiercePower: 0,
    shieldDamageMult: 1,
    lastAttackerAttack: CONFIG.characterBalance.baselineStat,
    straightFlightActive: false,
    straightFlightOrigTeam: null,
    postPointBlastBounce: false,
    ballTrailElement: undefined,
  };
}

/**
 * Returns per-character hit leniency:
 * - Human player gets HITBOX.HIT_LENIENCY_HUMAN (default 6px, tunable in F3)
 * - AI gets strictly 0px (identical hitboxes, zero reach advantage)
 */
export function getHitLeniency(player: PlayerEntity, humanLeniencyOverride?: number): number {
  return player.data.isHuman
    ? (humanLeniencyOverride ?? HITBOX.HIT_LENIENCY_HUMAN)
    : HITBOX.HIT_LENIENCY_AI;
}

/**
 * Computes the dedicated hand/forearm Block AABB hitbox sized to the visible raised arms/hands.
 * No extra padding is added; only active Shadow Wall / Iron Aegis skills expand the block wall.
 */
export function getBlockHitbox(player: PlayerEntity, hitboxScale: number = 1.0): BlockHitbox {
  const s = player.data.heightScale;
  const mods = getCharacterGameplayModifiers(player);
  const nearNet =
    Math.abs(player.x - CONFIG.court.netX) <=
    HITBOX.block.netProximity * Math.max(1, mods.blockWidthMult * 0.92);
  const isActivelyBlocking =
    !player.grounded &&
    nearNet &&
    (player.blockingActiveTimer > 0 || player.lockedPose === 'block');

  const w = HITBOX.block.width * s * hitboxScale * mods.blockWidthMult;
  const h = HITBOX.block.height * s * hitboxScale * mods.blockHeightMult;
  const extraReachUp = (mods.blockHeightMult - 1) * 32;
  const handTopY = player.y - HITBOX.block.topOffset * s - extraReachUp;
  const centerX = player.x + player.facing * HITBOX.block.forwardOffset * s;

  return {
    active: isActivelyBlocking,
    x: centerX - w * 0.5,
    y: handTopY,
    width: w,
    height: h,
    handTopY,
  };
}

/**
 * Builds all unified rig-attached hitboxes for a character scaled by heightScale and hitboxScale.
 */
export function getPlayerHitboxes(player: PlayerEntity, hitboxScale: number = 1.0): PlayerHitboxes {
  const hs = player.data.heightScale;
  const joints = computeRigWorldJoints(player);
  const torsoShiftX = player.facing * player.rig.blendPose.torsoX * hs * 0.45;

  const body: CapsuleHitbox = {
    x1: player.x + torsoShiftX,
    y1: player.y - HITBOX.body.bottomOffsetY * hs,
    x2: joints.neck.x,
    y2: player.y - HITBOX.body.topOffsetY * hs,
    radius: HITBOX.body.radius * hs * hitboxScale,
  };

  const spikeHand = {
    x: joints.rightHand.x,
    y: joints.rightHand.y,
    radius: HITBOX.spikeHand.radius * hs * hitboxScale,
  };

  const setHands = {
    x: player.x + player.facing * (player.rig.blendPose.torsoX + HITBOX.setHands.offsetX) * hs,
    y: player.y + HITBOX.setHands.offsetY * hs,
    radius: HITBOX.setHands.radius * hs * hitboxScale,
  };

  const receivePlatform = {
    x: player.x + player.facing * HITBOX.receivePlatform.offsetX * hs,
    y: player.y + HITBOX.receivePlatform.offsetY * hs,
    radius: HITBOX.receivePlatform.radius * hs * hitboxScale,
  };

  const blend = HITBOX.diveReach.forearmBlend;
  const rawDiveX = joints.leftElbow.x + (joints.leftHand.x - joints.leftElbow.x) * blend;
  const rawDiveY = joints.leftElbow.y + (joints.leftHand.y - joints.leftElbow.y) * blend;
  const isActivelyDiving =
    player.lockedPose === 'dive' || player.pendingActionIntent === 'dive';
  const slideDir = Math.abs(player.vx) > 25 ? Math.sign(player.vx) : player.facing;
  const minForwardX = player.x + slideDir * 26 * hs;
  const clampedDiveX = isActivelyDiving
    ? slideDir > 0
      ? Math.max(rawDiveX, minForwardX)
      : Math.min(rawDiveX, minForwardX)
    : rawDiveX;
  const diveReach = {
    x: clampedDiveX,
    y: isActivelyDiving ? Math.min(CONFIG.court.floorY - 12, Math.max(player.y - 44 * hs, rawDiveY)) : rawDiveY,
    radius: HITBOX.diveReach.radius * hs * hitboxScale,
  };

  const block = getBlockHitbox(player, hitboxScale);

  return {
    body,
    spikeHand,
    setHands,
    receivePlatform,
    diveReach,
    block,
  };
}

/**
 * Closest point on swept segment (x1,y1)->(x2,y2) to circle center (cx,cy).
 */
export function sweptSegmentToPointDistance(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  cx: number,
  cy: number
): { dist: number; t: number; closestBallX: number; closestBallY: number } {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy;
  const t = lenSq > 1e-8 ? Math.max(0, Math.min(1, ((cx - x1) * vx + (cy - y1) * vy) / lenSq)) : 1;
  const closestBallX = x1 + vx * t;
  const closestBallY = y1 + vy * t;
  const dist = Math.hypot(closestBallX - cx, closestBallY - cy);
  return { dist, t, closestBallX, closestBallY };
}

/**
 * Strict swept circle-vs-circle overlap:
 * Returns true ONLY when min distance along segment < r1 + r2 + leniency.
 */
export function sweptCircleIntersectsCircle(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  ballRadius: number,
  cx: number,
  cy: number,
  hitboxRadius: number,
  leniency: number = 0
): {
  hit: boolean;
  dist: number;
  combinedRadius: number;
  t: number;
  closestBallX: number;
  closestBallY: number;
} {
  const seg = sweptSegmentToPointDistance(x1, y1, x2, y2, cx, cy);
  const combinedRadius = ballRadius + hitboxRadius + leniency;
  return {
    hit: seg.dist < combinedRadius,
    dist: seg.dist,
    combinedRadius,
    t: seg.t,
    closestBallX: seg.closestBallX,
    closestBallY: seg.closestBallY,
  };
}

/**
 * Strict circle-vs-AABB intersection check (zero extra padding).
 */
export function circleIntersectsRect(
  cx: number,
  cy: number,
  r: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): boolean {
  const closestX = Math.max(rx, Math.min(cx, rx + rw));
  const closestY = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy < r * r;
}

/**
 * Swept circle-vs-AABB intersection check along (x1,y1)->(x2,y2).
 */
export function sweptCircleIntersectsRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  r: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): { hit: boolean; centerDist: number; closestBallX: number; closestBallY: number; t: number } {
  const rectCenterX = rx + rw * 0.5;
  const rectCenterY = ry + rh * 0.5;
  const steps = 6;
  let bestHit = false;
  let bestT = 1;
  let bestBx = x2;
  let bestBy = y2;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const bx = x1 + (x2 - x1) * t;
    const by = y1 + (y2 - y1) * t;
    if (circleIntersectsRect(bx, by, r, rx, ry, rw, rh)) {
      bestHit = true;
      bestT = t;
      bestBx = bx;
      bestBy = by;
      break;
    }
  }

  return {
    hit: bestHit,
    centerDist: Math.hypot(bestBx - rectCenterX, bestBy - rectCenterY),
    closestBallX: bestBx,
    closestBallY: bestBy,
    t: bestT,
  };
}

/**
 * Tests whether the serving character's striking hand circle overlaps the tossed serve ball.
 */
export function testServeHandOverlap(
  server: PlayerEntity,
  prevBallX: number,
  prevBallY: number,
  ball: Pick<BallEntity, 'x' | 'y' | 'radius'>,
  hitboxScale: number = 1.0,
  humanLeniencyOverride?: number
): {
  hit: boolean;
  dist: number;
  combinedRadius: number;
  handX: number;
  handY: number;
  ballX: number;
  ballY: number;
} {
  const hitboxes = getPlayerHitboxes(server, hitboxScale);
  const hand = hitboxes.spikeHand;
  const leniency = getHitLeniency(server, humanLeniencyOverride);
  const res = sweptCircleIntersectsCircle(
    prevBallX,
    prevBallY,
    ball.x,
    ball.y,
    ball.radius,
    hand.x,
    hand.y,
    hand.radius,
    leniency
  );
  return {
    hit: res.hit,
    dist: res.dist,
    combinedRadius: res.combinedRadius,
    handX: hand.x,
    handY: hand.y,
    ballX: res.closestBallX,
    ballY: res.closestBallY,
  };
}

/**
 * Evaluates active player hitbox overlaps along a ball substep segment.
 */
function evaluateSubstepContacts(
  prevX: number,
  prevY: number,
  ball: BallEntity,
  players: readonly PlayerEntity[],
  hitboxScale: number,
  humanLeniencyOverride?: number
): ContactHitResult | null {
  let best: ContactHitResult | null = null;
  let bestT = Infinity;

  for (const p of players) {
    if (p.actionCooldown > 0) continue;

    // Never allow consecutive illegal self-double-touch on the same team (unless blocking opponent ball)
    const comingFromOtherTeam =
      ball.lastTouchTeam !== null &&
      ball.lastTouchTeam !== p.data.team &&
      ball.lastTouchPlayerId !== p.data.id;
    const isSamePlayerSelfTouch =
      ball.lastTouchTeam === p.data.team && ball.lastTouchPlayerId === p.data.id;

    const hitboxes = getPlayerHitboxes(p, hitboxScale);
    const leniency = getHitLeniency(p, humanLeniencyOverride);

    // 1. Active Block AABB (opposing side only)
    if (comingFromOtherTeam && hitboxes.block.active) {
      const blk = hitboxes.block;
      const bRes = sweptCircleIntersectsRect(
        prevX,
        prevY,
        ball.x,
        ball.y,
        ball.radius,
        blk.x,
        blk.y,
        blk.width,
        blk.height
      );
      if (bRes.hit && bRes.t < bestT) {
        bestT = bRes.t;
        best = {
          player: p,
          hitboxKind: 'block',
          centerDistPx: bRes.centerDist,
          combinedRadiusPx: ball.radius,
          ballX: bRes.closestBallX,
          ballY: bRes.closestBallY,
          hitboxX: blk.x + blk.width * 0.5,
          hitboxY: blk.y + blk.height * 0.5,
        };
        continue;
      }
    }

    if (isSamePlayerSelfTouch) continue;

    // 2. Active Spike Hand (ONLY during contact_window when arm is extended, NEVER contact_prep)
    if (!p.grounded && p.spikeWindowPhase === 'contact_window' && !p.spikeContactApplied) {
      const sh = hitboxes.spikeHand;
      const sRes = sweptCircleIntersectsCircle(
        prevX,
        prevY,
        ball.x,
        ball.y,
        ball.radius,
        sh.x,
        sh.y,
        sh.radius,
        leniency
      );
      if (sRes.hit && sRes.t < bestT) {
        bestT = sRes.t;
        best = {
          player: p,
          hitboxKind: 'spikeHand',
          centerDistPx: sRes.dist,
          combinedRadiusPx: sRes.combinedRadius,
          ballX: sRes.closestBallX,
          ballY: sRes.closestBallY,
          hitboxX: sh.x,
          hitboxY: sh.y,
        };
        continue;
      }
    }

    // 3. Active Dive Reach — continuous 3-point Capsule from sliding torso/shoulder to outstretched hand
    // Eliminates both the chest/body blind spot and first-100ms rig anticipation whiff!
    const isDiving =
      (p.pendingActionIntent === 'dive' && (p.pendingActionTimer ?? 0) > 0) ||
      (p.lockedPose === 'dive' && p.animLockTimer > 0);
    if (isDiving) {
      const dr = hitboxes.diveReach;
      const hs = p.data.heightScale || 1;
      const torsoX = p.x;
      const torsoY = p.y - 34 * hs;
      const midX = (torsoX + dr.x) * 0.5;
      const midY = (torsoY + dr.y) * 0.5;
      const capsulePoints: ReadonlyArray<readonly [number, number, number]> = [
        [dr.x, dr.y, dr.radius],
        [midX, midY, dr.radius * 0.96],
        [torsoX, torsoY, dr.radius * 0.92],
      ];
      let bestDiveHit: ReturnType<typeof sweptCircleIntersectsCircle> | null = null;
      let bestDiveX = dr.x;
      let bestDiveY = dr.y;
      for (const [cx, cy, rad] of capsulePoints) {
        const res = sweptCircleIntersectsCircle(
          prevX,
          prevY,
          ball.x,
          ball.y,
          ball.radius,
          cx,
          cy,
          rad,
          leniency
        );
        if (res.hit && (!bestDiveHit || res.t < bestDiveHit.t)) {
          bestDiveHit = res;
          bestDiveX = cx;
          bestDiveY = cy;
        }
      }
      if (bestDiveHit && bestDiveHit.t < bestT) {
        bestT = bestDiveHit.t;
        best = {
          player: p,
          hitboxKind: 'diveReach',
          centerDistPx: bestDiveHit.dist,
          combinedRadiusPx: bestDiveHit.combinedRadius,
          ballX: bestDiveHit.closestBallX,
          ballY: bestDiveHit.closestBallY,
          hitboxX: bestDiveX,
          hitboxY: bestDiveY,
        };
        continue;
      }
    }

    // 4. Active Set Hands (overhead circle, checks both X & Y via Euclidean circle)
    if (p.pendingActionIntent === 'set' && (p.pendingActionTimer ?? 0) > 0) {
      const setCircle = hitboxes.setHands;
      const stRes = sweptCircleIntersectsCircle(
        prevX,
        prevY,
        ball.x,
        ball.y,
        ball.radius,
        setCircle.x,
        setCircle.y,
        setCircle.radius,
        leniency
      );
      if (stRes.hit && stRes.t < bestT) {
        bestT = stRes.t;
        best = {
          player: p,
          hitboxKind: 'setHands',
          centerDistPx: stRes.dist,
          combinedRadiusPx: stRes.combinedRadius,
          ballX: stRes.closestBallX,
          ballY: stRes.closestBallY,
          hitboxX: setCircle.x,
          hitboxY: setCircle.y,
        };
        continue;
      }
    }

    // 5. Active Receive Platform (forearm circle in front of torso, checks full 2D X & Y)
    if (p.pendingActionIntent === 'receive' && (p.pendingActionTimer ?? 0) > 0) {
      const rec = hitboxes.receivePlatform;
      const rRes = sweptCircleIntersectsCircle(
        prevX,
        prevY,
        ball.x,
        ball.y,
        ball.radius,
        rec.x,
        rec.y,
        rec.radius,
        leniency
      );
      if (rRes.hit && rRes.t < bestT) {
        bestT = rRes.t;
        best = {
          player: p,
          hitboxKind: 'receivePlatform',
          centerDistPx: rRes.dist,
          combinedRadiusPx: rRes.combinedRadius,
          ballX: rRes.closestBallX,
          ballY: rRes.closestBallY,
          hitboxX: rec.x,
          hitboxY: rec.y,
        };
      }
    }
  }

  return best;
}

/**
 * Advances ball physics using continuous sub-stepping so fast spikes and power serves
 * never tunnel through the net, floor, or active player hitboxes.
 */
export function stepBallPhysics(
  ball: BallEntity,
  dt: number,
  players: readonly PlayerEntity[] = [],
  options: BallStepOptions = {}
): BallStepResult {
  const result: BallStepResult = {
    hitFloor: false,
    hitNet: false,
    hitCeiling: false,
    netImpactY: CONFIG.court.netTopY,
    blockedByPlayer: null,
    contactHit: null,
  };

  if (!ball.active || dt <= 0) return result;

  const hitboxScale = options.hitboxScale ?? HITBOX.DEFAULT_HITBOX_SCALE;
  const enableHitContacts = options.enableHitContacts ?? false;

  if (ball.contactLockTimer > 0) {
    ball.contactLockTimer = Math.max(0, ball.contactLockTimer - dt);
  }

  if (
    !Number.isFinite(ball.x) ||
    !Number.isFinite(ball.y) ||
    !Number.isFinite(ball.vx) ||
    !Number.isFinite(ball.vy)
  ) {
    ball.x = CONFIG.court.netX;
    ball.y = CONFIG.court.netTopY - 80;
    ball.prevX = ball.x;
    ball.prevY = ball.y;
    ball.vx = 0;
    ball.vy = 120;
    ball.spin = 0;
  }

  const speedNow = Math.hypot(ball.vx, ball.vy);
  const substeps = speedNow > 1350 ? 6 : speedNow > 600 ? CONFIG.physics.ballSubsteps : 2;
  const subDt = dt / substeps;

  for (let s = 0; s < substeps; s++) {
    const prevX = ball.x;
    const prevY = ball.y;

    // 1. Straight-line Laser Power Spike mode vs Gravity + Magnus spin + drag
    // Stays laser-straight all the way across the net into the 3m floor until impact!
    const spdBeforeStep = Math.hypot(ball.vx, ball.vy);
    let keepStraightFlight = false;
    if (CONFIG.powerSpikeStraight && ball.straightFlightActive) {
      if (spdBeforeStep < CONFIG.physics.straightSpikeMinSpeed * 0.85) {
        ball.straightFlightActive = false;
      } else {
        keepStraightFlight = true;
      }
    }

    if (!keepStraightFlight) {
      // Gravity + Magnus spin vertical acceleration (topspin > 0 curves ball downward)
      const magnusAccelY = ball.spin * CONFIG.physics.ballMagnusCoeff;
      ball.vy += (CONFIG.physics.ballGravity + magnusAccelY) * subDt;
    }

    // 2. Float Serve knuckleball aero-flutter
    if (ball.isFloatServe) {
      ball.floatPhase += CONFIG.physics.ballFloatFreq * subDt;
      const flutterY =
        Math.sin(ball.floatPhase + ball.floatSeed) * CONFIG.physics.ballFloatAmpY +
        Math.cos(ball.floatPhase * 1.7 + ball.floatSeed) * (CONFIG.physics.ballFloatAmpY * 0.42);
      const flutterX =
        Math.cos(ball.floatPhase * 1.3 + ball.floatSeed) * CONFIG.physics.ballFloatAmpX;
      ball.vy += flutterY * subDt;
      ball.vx += flutterX * subDt;
    }

    // 3. Exponential aerodynamic drag & spin decay (ultra-low drag during laser-line dive)
    const effectiveDrag = keepStraightFlight ? Math.min(0.022, ball.dragFactor * 0.16) : ball.dragFactor;
    const dragMult = Math.exp(-effectiveDrag * subDt);
    ball.vx *= dragMult;
    ball.vy *= dragMult;
    ball.spin *= Math.exp(-0.22 * subDt);

    // 4. Clamp terminal velocity
    const spd = Math.hypot(ball.vx, ball.vy);
    if (spd > CONFIG.physics.ballMaxSpeed) {
      const k = CONFIG.physics.ballMaxSpeed / spd;
      ball.vx *= k;
      ball.vy *= k;
    }

    // 5. Integrate position & visual rotation
    ball.x += ball.vx * subDt;
    ball.y += ball.vy * subDt;
    ball.rotation += ball.angularVelocity * subDt;

    // 6. Ceiling bounce (gym rafters)
    if (ball.y - ball.radius < CONFIG.court.ceilingY) {
      ball.y = CONFIG.court.ceilingY + ball.radius;
      if (ball.vy < 0) {
        ball.vy = Math.abs(ball.vy) * 0.52;
        result.hitCeiling = true;
      }
    }

    // 7. Unified Swept Player Hitbox Collision (gated by 0.12s per-ball cooldown)
    if (ball.inPlay && ball.contactLockTimer <= 0 && players.length > 0 && !result.contactHit) {
      if (enableHitContacts) {
        const hit = evaluateSubstepContacts(
          prevX,
          prevY,
          ball,
          players,
          hitboxScale,
          options.humanLeniency
        );
        if (hit) {
          if (hit.hitboxKind === 'block') {
            const box = getBlockHitbox(hit.player, hitboxScale);
            const pushDir = hit.player.data.team === 'left' ? 1 : -1;
            ball.x =
              pushDir === 1
                ? Math.max(hit.ballX, box.x + box.width + ball.radius * 0.65)
                : Math.min(hit.ballX, box.x - ball.radius * 0.65);
            ball.y = hit.ballY;
            result.blockedByPlayer = hit.player;
          } else {
            ball.x = hit.ballX;
            ball.y = hit.ballY;
          }
          result.contactHit = hit;
          return result;
        }
      } else {
        // Legacy block-only check when external callers handle grounded touches themselves
        for (const p of players) {
          if (p.actionCooldown > 0) continue;
          const comingFromOtherSide =
            ball.lastTouchTeam !== null &&
            ball.lastTouchTeam !== p.data.team &&
            ball.lastTouchPlayerId !== p.data.id;
          if (!comingFromOtherSide) continue;

          const box = getBlockHitbox(p, hitboxScale);
          if (!box.active) continue;

          const bRes = sweptCircleIntersectsRect(
            prevX,
            prevY,
            ball.x,
            ball.y,
            ball.radius,
            box.x,
            box.y,
            box.width,
            box.height
          );
          if (bRes.hit) {
            const pushDir = p.data.team === 'left' ? 1 : -1;
            ball.x =
              pushDir === 1
                ? Math.max(bRes.closestBallX, box.x + box.width + ball.radius * 0.65)
                : Math.min(bRes.closestBallX, box.x - ball.radius * 0.65);
            result.blockedByPlayer = p;
            result.contactHit = {
              player: p,
              hitboxKind: 'block',
              centerDistPx: bRes.centerDist,
              combinedRadiusPx: ball.radius,
              ballX: bRes.closestBallX,
              ballY: bRes.closestBallY,
              hitboxX: box.x + box.width * 0.5,
              hitboxY: box.y + box.height * 0.5,
            };
            return result;
          }
        }
      }
    }

    // 8. Solid Net collision (continuous segment check prevents tunneling)
    const netHalfW = CONFIG.court.netThickness * 0.5;
    const netTopY = CONFIG.court.netTopY;
    const netX = CONFIG.court.netX;

    const crossedNetLow =
      ((prevX < netX && ball.x >= netX) || (prevX > netX && ball.x <= netX)) &&
      ball.y + ball.radius > netTopY + 6;

    if (ball.y + ball.radius > netTopY || crossedNetLow) {
      const closestX = Math.max(netX - netHalfW, Math.min(ball.x, netX + netHalfW));
      const closestY = Math.max(netTopY, Math.min(ball.y, CONFIG.court.floorY));
      const dx = ball.x - closestX;
      const dy = ball.y - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq < ball.radius * ball.radius || crossedNetLow) {
        result.hitNet = true;
        result.netImpactY = closestY;
        ball.isFloatServe = false;

        const hitTopTape =
          !crossedNetLow && prevY + ball.radius <= netTopY + 13 && ball.y < netTopY + 12;
        if (hitTopTape) {
          ball.y = netTopY - ball.radius - 0.5;
          ball.vy =
            -Math.abs(ball.vy) * CONFIG.physics.ballNetBounceRestitution -
            CONFIG.physics.ballNetTapeRollBoost;
          ball.vx *= 0.82;
          ball.spin *= 0.5;
          ball.angularVelocity += (ball.vx >= 0 ? 1 : -1) * 4;
        } else {
          const pushSide = prevX <= netX ? -1 : 1;
          ball.x = netX + pushSide * (netHalfW + ball.radius + 1.0);
          ball.vx =
            pushSide *
            Math.max(92, Math.abs(ball.vx) * CONFIG.physics.ballNetBounceRestitution);
          ball.vy *= 0.78;
          ball.spin *= -0.4;
          ball.angularVelocity *= -0.65;
        }
      }
    }

    // 9. Side gym walls (beyond out-of-bounds lines)
    if (ball.x - ball.radius < CONFIG.court.outMarginLeft) {
      ball.x = CONFIG.court.outMarginLeft + ball.radius;
      ball.vx = Math.abs(ball.vx) * 0.45;
    } else if (ball.x + ball.radius > CONFIG.court.outMarginRight) {
      ball.x = CONFIG.court.outMarginRight - ball.radius;
      ball.vx = -Math.abs(ball.vx) * 0.45;
    }

    // 10. Floor contact (stop sub-stepping immediately on floor touch)
    if (ball.y + ball.radius >= CONFIG.court.floorY) {
      ball.y = CONFIG.court.floorY - ball.radius;
      ball.isFloatServe = false;
      result.hitFloor = true;
      break;
    }
  }

  return result;
}

let predictScratchBall: BallEntity | null = null;

/**
 * Predicts ball landing point & curved trajectory by forward-simulating exact ball physics.
 */
export function predictBallTrajectory(
  ball: Pick<
    BallEntity,
    | 'x'
    | 'y'
    | 'vx'
    | 'vy'
    | 'radius'
    | 'active'
    | 'spin'
    | 'dragFactor'
    | 'isFloatServe'
    | 'straightFlightActive'
    | 'straightFlightOrigTeam'
  >,
  targetY: number = CONFIG.court.floorY - CONFIG.physics.ballRadius
): BallPrediction {
  const empty: BallPrediction = {
    valid: false,
    landX: ball.x,
    landY: targetY,
    timeToLand: 0,
    netCrossX: CONFIG.court.netX,
    netCrossY: ball.y,
    timeToNet: -1,
    landingSide: ball.x < CONFIG.court.netX ? 'left' : 'right',
    points: [],
  };

  if (!ball.active) return empty;

  if (!predictScratchBall) {
    predictScratchBall = createBallEntity(0, 0);
  }
  const sim = predictScratchBall;
  sim.x = ball.x;
  sim.y = ball.y;
  sim.vx = ball.vx;
  sim.vy = ball.vy;
  sim.radius = ball.radius;
  sim.rotation = 0;
  sim.angularVelocity = 0;
  sim.spin = ball.spin ?? 0;
  sim.dragFactor = ball.dragFactor ?? CONFIG.physics.ballBaseDrag;
  sim.isFloatServe = false;
  sim.floatPhase = 0;
  sim.floatSeed = 0;
  sim.isServeBall = false;
  sim.active = true;
  sim.inPlay = false;
  sim.straightFlightActive = Boolean(ball.straightFlightActive);
  sim.straightFlightOrigTeam = ball.straightFlightOrigTeam ?? null;

  const dt = 1 / 60;
  const maxSteps = 210;
  const points: Array<{ x: number; y: number; t?: number }> = [{ x: sim.x, y: sim.y, t: 0 }];
  let timeToNet = -1;
  let netCrossY = sim.y;
  let prevX = sim.x;

  for (let i = 1; i <= maxSteps; i++) {
    const stepRes = stepBallPhysics(sim, dt);
    const t = i * dt;

    if (timeToNet < 0) {
      if (
        (prevX < CONFIG.court.netX && sim.x >= CONFIG.court.netX) ||
        (prevX > CONFIG.court.netX && sim.x <= CONFIG.court.netX)
      ) {
        timeToNet = t;
        netCrossY = sim.y;
      }
    }
    prevX = sim.x;

    if (i % 3 === 0) {
      points.push({ x: sim.x, y: sim.y, t });
    }

    if (stepRes.hitFloor || (sim.vy > 0 && sim.y >= targetY)) {
      points.push({ x: sim.x, y: CONFIG.court.floorY, t });
      let landingSide: BallPrediction['landingSide'];
      if (sim.x < CONFIG.court.leftBoundX) {
        landingSide = 'out_left';
      } else if (sim.x > CONFIG.court.rightBoundX) {
        landingSide = 'out_right';
      } else if (sim.x < CONFIG.court.netX) {
        landingSide = 'left';
      } else {
        landingSide = 'right';
      }

      return {
        valid: true,
        landX: sim.x,
        landY: CONFIG.court.floorY,
        timeToLand: t,
        netCrossX: CONFIG.court.netX,
        netCrossY,
        timeToNet,
        landingSide,
        points,
      };
    }
  }

  return {
    ...empty,
    valid: true,
    landX: sim.x,
    landY: sim.y,
    timeToLand: maxSteps * dt,
    netCrossY,
    timeToNet,
    landingSide: sim.x < CONFIG.court.netX ? 'left' : 'right',
    points,
  };
}

/**
 * Solves initial velocity (vx, vy) to launch the ball from (startX, startY)
 * to (targetX, targetY) in flightTime seconds, compensating for drag and Magnus spin.
 */
export function solveBallisticVelocity(
  startX: number,
  startY: number,
  targetX: number,
  targetY: number,
  flightTime: number,
  spin: number = 0
): { vx: number; vy: number } {
  const safeT = Math.max(0.22, flightTime);
  const gEff = CONFIG.physics.ballGravity + spin * CONFIG.physics.ballMagnusCoeff;
  const dragComp = 1 + CONFIG.physics.ballBaseDrag * safeT * 0.48;
  const vx = ((targetX - startX) / safeT) * dragComp;
  const vy =
    ((targetY - startY - 0.5 * gEff * safeT * safeT) / safeT) *
    (1 + CONFIG.physics.ballBaseDrag * safeT * 0.2);
  return { vx, vy };
}
