import { CONFIG } from './config.ts';
import { stepAerialMovement } from './jumpController.ts';
import type { BallEntity, PlayerEntity } from './types.ts';

export function groundVelocity(vx: number, dir: number, dt: number, speed: number, factor = 1) {
  if (!dir) return Math.sign(vx) * Math.max(0, Math.abs(vx) - CONFIG.physics.playerFrictionGround * dt);
  const reverse = Math.abs(vx) > 24 && Math.sign(vx) !== Math.sign(dir);
  const mult = reverse ? CONFIG.physics.playerReverseBrakeMult : CONFIG.physics.playerAccelStartMult;
  const cap = CONFIG.physics.playerBaseSpeed * speed * factor;
  return Math.max(-cap, Math.min(cap, vx + dir * CONFIG.physics.playerAccelGround * speed * mult * dt));
}

export function onlineVelocity(p: PlayerEntity, vx: number, grounded: boolean, dir: number, dt: number, speed: number) {
  if (grounded) return groundVelocity(vx, dir, dt, speed, p.receiveStanceActive ? 0.58 : 1);
  return stepAerialMovement({ ...p, vx, grounded }, dir, dt);
}

export function advanceSpikeWindow(player: PlayerEntity, dt: number, animSpeedMult: number, onWhiff?: () => void) {
  // Independent 5-stage Spike Contact Window state machine:
  // windup -> contact_prep -> contact_window -> follow_through -> recovery -> none
  // Hitbox overlap is resolved in stepBallPhysics() ONLY during contact_window!
  const swPhase = player.spikeWindowPhase ?? 'none';
  if (swPhase !== 'none') {
    if (
      player.grounded &&
      (swPhase === 'windup' || swPhase === 'contact_prep' || swPhase === 'contact_window')
    ) {
      player.spikeWindowPhase = 'recovery';
      player.spikeWindowTimer = 0.06;
      player.spikePhase = 'follow';
      player.actionAnimPhase = 'recovery';
    } else {
      player.spikeWindowTimer = (player.spikeWindowTimer ?? 0) - dt * animSpeedMult;
      if ((player.spikeWindowTimer ?? 0) <= 0) {
        const prof = CONFIG.attacks[player.activeAttackType ?? player.spikeDesiredAttackType ?? 'open'];
        if (swPhase === 'windup') {
          player.spikeWindowPhase = 'contact_prep';
          player.spikeWindowTimer = CONFIG.spikeWindow.contactPrepSec;
          player.spikePhase = 'windup';
          player.actionAnimPhase = 'anticipation';
        } else if (swPhase === 'contact_prep') {
          player.spikeWindowPhase = 'contact_window';
          player.spikeWindowTimer = CONFIG.spikeWindow.contactWindowSec;
          player.spikePhase = 'swing';
          player.actionAnimPhase = 'execution';
        } else if (swPhase === 'contact_window') {
          if (!player.spikeContactApplied && !player.data.isHuman) {
            onWhiff?.();
          }
          player.spikeWindowPhase = 'follow_through';
          player.spikeWindowTimer = prof.followSec;
          player.spikePhase = 'follow';
          player.actionAnimPhase = 'recovery';
        } else if (swPhase === 'follow_through') {
          player.spikeWindowPhase = 'recovery';
          player.spikeWindowTimer = CONFIG.spikeWindow.recoverySec;
          player.spikePhase = 'follow';
          player.actionAnimPhase = 'recovery';
        } else {
          player.spikeWindowPhase = 'none';
          player.spikeWindowTimer = 0;
          player.spikePhase = 'none';
          player.spikePhaseTimer = 0;
          player.activeAttackType = null;
          player.spikeDesiredAttackType = null;
          player.spikeVariant = null;
          player.spikeInputLocked = false;
          player.spikeDirHoldNorm = 0;
          player.spikeForcedGrade = null;
          player.spikeContactApplied = false;
          player.actionAnimPhase = 'none';
          player.actionAnimKind = 'none';
        }
      }
    }
  } else if (player.spikePhase !== 'none') {
    player.spikePhase = 'none';
    player.spikePhaseTimer = 0;
  }
}

export function holdReceive(player: PlayerEntity, ball: BallEntity, teamTouches: number,
    held: boolean, rawMoveDir: number, dt: number) {
  const ballHighOverheadNow = ball.y < player.y - 78 * player.data.heightScale;
  const isTouch2SetContext =
    teamTouches === 1 || (teamTouches === 2 && ballHighOverheadNow);
  const wantsHoldReceiveStance =
    player.grounded &&
    held &&
    !isTouch2SetContext;

  if (wantsHoldReceiveStance) {
    player.receiveStanceActive = true;
    player.receiveStanceHoldSec = (player.receiveStanceHoldSec ?? 0) + dt;
    // Slower grounded shuffle (~58%) in low forearm stance, trading speed for zero-whiff auto-receive!
    if (player.actionCooldown <= 0 && ball.contactLockTimer <= 0) {
      player.pendingActionIntent = 'receive';
      player.pendingActionTimer = Math.max(player.pendingActionTimer ?? 0, 0.08);
      // Pressing right before contact (<= 180ms) rewards PERFECT receive; holding early guarantees safe GOOD!
      player.pendingActionGrade = (player.receiveStanceHoldSec ?? 0) <= 0.18 ? 'PERFECT' : 'GOOD';
      player.pendingActionAimX = rawMoveDir;
      player.lockedPose = 'receive';
      player.animLockTimer = Math.max(player.animLockTimer, 0.06);
    }
  } else {
    player.receiveStanceActive = false;
    player.receiveStanceHoldSec = 0;
  }

  return wantsHoldReceiveStance;
}
