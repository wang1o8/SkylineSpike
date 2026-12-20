import { getCharacterGameplayModifiers } from './characterSystem';
import { CONFIG } from './config';
import type { PlayerEntity, ServeState, ServeType, TeamSide } from './types';

// Dedicated out-of-bounds Serving Controller:
// - Strictly isolates serving footwork behind the baseline during preparation, toss, and approach.
// - Provides high gravity-driven toss parameters matched with character height and jump serve apex.
// - Handles smooth post-contact recovery back into court defense without reusing normal rally running logic.

export interface ServeZoneBounds {
  team: TeamSide;
  baselineX: number;
  entryX: number;
  readyX: number;
  minX: number;
  maxX: number;
  airCrossLimitX: number;
}

export type ServeMovementMode =
  | 'positioning'
  | 'ready_prep'
  | 'approach'
  | 'air_jump'
  | 'recovery';

/**
 * Computes legal serving coordinates strictly outside the team's baseline.
 */
export function getServeZoneBounds(team: TeamSide): ServeZoneBounds {
  const z = CONFIG.serveZone;
  if (team === 'left') {
    const baselineX = CONFIG.court.leftBoundX;
    return {
      team,
      baselineX,
      entryX: baselineX - z.entryOffsetOutsideBaseline,
      readyX: baselineX - z.readyOffsetOutsideBaseline,
      minX: baselineX - z.maxOffsetOutsideBaseline,
      maxX: baselineX - z.minOffsetOutsideBaseline,
      airCrossLimitX: baselineX + z.jumpAirCrossBaselineMax,
    };
  }

  const baselineX = CONFIG.court.rightBoundX;
  return {
    team,
    baselineX,
    entryX: baselineX + z.entryOffsetOutsideBaseline,
    readyX: baselineX + z.readyOffsetOutsideBaseline,
    minX: baselineX + z.minOffsetOutsideBaseline,
    maxX: baselineX + z.maxOffsetOutsideBaseline,
    airCrossLimitX: baselineX - z.jumpAirCrossBaselineMax,
  };
}

/**
 * Returns true if the given X coordinate is strictly behind the team's baseline (outside playing court).
 */
export function isOutsideBaseline(x: number, team: TeamSide): boolean {
  const baselineX = team === 'left' ? CONFIG.court.leftBoundX : CONFIG.court.rightBoundX;
  return team === 'left' ? x < baselineX : x > baselineX;
}

/**
 * Computes the physical release coordinates at the server's tossing hand (no ball teleportation).
 */
export function getServeTossOrigin(server: PlayerEntity): { x: number; y: number } {
  const hs = server.data.heightScale;
  return {
    x: server.x + server.facing * 24 * hs,
    y: server.y - 72 * hs,
  };
}

/**
 * Computes ball toss velocity and ideal contact timing for each serve style.
 * Power and Skill-Enhanced serves toss noticeably higher for dramatic aerial contact.
 */
export function computeServeTossParams(
  server: PlayerEntity,
  serveType: ServeType,
  isSkillEnhanced: boolean = false
): {
  vx: number;
  vy: number;
  idealContactTime: number;
  maxTossTimeout: number;
} {
  const prof = CONFIG.serves[serveType];
  const mods = getCharacterGameplayModifiers(server);
  const hsFactor = 1 + (server.data.heightScale - 1) * 0.25;
  const skillBoost = isSkillEnhanced ? CONFIG.serveSkillBonus.tossHeightBoost : 1.0;
  // Slightly scale toss apex when character has higher jump stat so apex aligns with reach
  const jumpReachFactor =
    prof.requiresJump ? 1 + Math.max(0, mods.jumpMult - 1) * 0.42 : 1.0;

  const vy = prof.tossVy * hsFactor * jumpReachFactor * skillBoost;
  const vx = server.facing * prof.tossVx;
  const idealContactTime = prof.idealContactTime * jumpReachFactor * skillBoost;
  const maxTossTimeout = Math.max(2.6, idealContactTime * 2.15);

  return { vx, vy, idealContactTime, maxTossTimeout };
}

/**
 * Normalizes elapsed toss time onto [0..1] where 0.5 ALWAYS aligns with ideal contact timing.
 */
export function computeServeTimingProgress(elapsed: number, idealContactTime: number): number {
  const denom = Math.max(0.25, idealContactTime * 2);
  return Math.max(0, Math.min(1, elapsed / denom));
}

/**
 * Computes takeoff vertical velocity for Jump Float, Jump, and Power serves.
 */
export function computeServeJumpVelocity(server: PlayerEntity, serveType: ServeType): number {
  const mods = getCharacterGameplayModifiers(server);
  const prof = CONFIG.serves[serveType];
  return -CONFIG.physics.playerBaseJumpVel * mods.jumpMult * prof.jumpVelMult;
}

/**
 * Dedicated serving movement controller:
 * - In positioning/ready_prep/approach: keeps server strictly behind the baseline!
 * - In air_jump: permits small natural airborne momentum past the baseline after a legal behind-line takeoff.
 * - In recovery: smoothly moves server back onto the defensive home court position while ball is live.
 */
export function stepServeMovement(
  player: PlayerEntity,
  moveDir: number,
  dt: number,
  mode: ServeMovementMode
): void {
  const team = player.data.team;
  const bounds = getServeZoneBounds(team);
  const mods = getCharacterGameplayModifiers(player);

  const speedFactor =
    mode === 'positioning'
      ? CONFIG.serveZone.prepMoveSpeedFactor
      : mode === 'ready_prep'
        ? CONFIG.serveZone.prepMoveSpeedFactor
        : mode === 'approach'
          ? CONFIG.serveZone.approachMoveSpeedFactor
          : mode === 'recovery'
            ? CONFIG.serveZone.recoveryMoveSpeedFactor
            : CONFIG.serveZone.approachMoveSpeedFactor;

  const maxSpeed =
    CONFIG.physics.playerBaseSpeed *
    mods.speedMult *
    speedFactor *
    (player.grounded ? 1 : CONFIG.physics.playerMaxAirSpeedFactor);
  const accel =
    (player.grounded ? CONFIG.physics.playerAccelGround : CONFIG.physics.playerAccelAir) *
    mods.speedMult;

  if (moveDir !== 0) {
    player.vx += moveDir * accel * dt;
    if (Math.abs(player.vx) > maxSpeed) {
      player.vx = Math.sign(player.vx) * maxSpeed;
    }
  } else if (player.grounded) {
    const friction = CONFIG.physics.playerFrictionGround * dt;
    if (Math.abs(player.vx) <= friction) {
      player.vx = 0;
    } else {
      player.vx -= Math.sign(player.vx) * friction;
    }
  } else {
    player.vx *= Math.exp(-2.6 * dt);
  }

  player.x += player.vx * dt;

  if (player.grounded && Math.abs(player.vx) > 20) {
    player.walkCycle += Math.abs(player.vx) * dt * 0.052;
  }

  // Always face the opposing court while serving
  player.facing = team === 'left' ? 1 : -1;

  if (mode === 'recovery') {
    const minLeft = Math.max(bounds.minX, Math.min(player.x, CONFIG.court.leftBoundX - 24));
    const maxRight = Math.min(bounds.maxX, Math.max(player.x, CONFIG.court.rightBoundX + 24));
    if (team === 'left') {
      player.x = Math.max(minLeft, Math.min(CONFIG.court.netX - CONFIG.court.playerNetBuffer, player.x));
    } else {
      player.x = Math.max(CONFIG.court.netX + CONFIG.court.playerNetBuffer, Math.min(maxRight, player.x));
    }
    return;
  }

  if (mode === 'air_jump' && !player.grounded) {
    if (team === 'left') {
      if (player.x < bounds.minX) {
        player.x = bounds.minX;
        player.vx = Math.max(0, player.vx);
      } else if (player.x > bounds.airCrossLimitX) {
        player.x = bounds.airCrossLimitX;
        player.vx = Math.min(0, player.vx);
      }
    } else {
      if (player.x > bounds.maxX) {
        player.x = bounds.maxX;
        player.vx = Math.min(0, player.vx);
      } else if (player.x < bounds.airCrossLimitX) {
        player.x = bounds.airCrossLimitX;
        player.vx = Math.max(0, player.vx);
      }
    }
    return;
  }

  // Strict baseline containment for ALL grounded prep/toss/approach states
  if (player.x < bounds.minX) {
    player.x = bounds.minX;
    player.vx = Math.max(0, player.vx);
  } else if (player.x > bounds.maxX) {
    player.x = bounds.maxX;
    player.vx = Math.min(0, player.vx);
  }
}

/**
 * Returns true if the given ServeState is part of the pre-rally serving sequence.
 */
export function isPreContactServeState(state: ServeState): boolean {
  return (
    state === 'SERVE_POSITIONING' ||
    state === 'SERVE_READY' ||
    state === 'SERVE_TOSS' ||
    state === 'SERVE_APPROACH' ||
    state === 'SERVE_JUMP' ||
    state === 'SERVE_CONTACT'
  );
}
