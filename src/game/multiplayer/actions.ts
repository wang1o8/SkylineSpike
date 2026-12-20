import { consumeActionStamina } from '../characterSystem.ts';
import { predictBallTrajectory } from '../physics.ts';
import { CONFIG, HITBOX } from '../config.ts';
import { advanceSpikeWindow } from '../courtMotion.ts';
import { canTriggerDoubleAirSwing, hasCharacteristic, registerAirSwing } from '../characteristics/index.ts';
import { resolveHumanSpikePlan } from '../mechanics.ts';
import type { BallEntity, PlayerEntity } from '../types.ts';

export type Intent = 'rcv' | 'slide' | 'spike' | 'block';

export function advanceAction(p: PlayerEntity, dt: number, speed: number) {
  advanceSpikeWindow(p, dt, speed);
  p.pendingActionTimer = Math.max(0, (p.pendingActionTimer ?? 0) - dt);
  if (!p.pendingActionTimer) {
    if (p.pendingActionIntent === 'dive') p.actionCooldown = Math.max(p.actionCooldown, CONFIG.actions.cooldown);
    p.pendingActionIntent = null;
  }
  p.blockingActiveTimer = Math.max(0, p.blockingActiveTimer - dt);
}

export function armAction(p: PlayerEntity, ball: BallEntity, touches: number, intent: Intent,
    x: number, y: number, feint: boolean, depth: 'short' | 'deep' | null) {
  if (p.actionCooldown > 0) return;
  const nearNet = Math.abs(p.x - CONFIG.court.netX) <= HITBOX.block.netProximity;
  if (intent === 'block') {
    if (!nearNet) return;
    p.blockingActiveTimer = 0.42;
    p.blockAimX = x;
    p.blockAimY = y;
    p.lockedPose = 'block';
    p.animLockTimer = 0.32;
  } else if (!p.grounded) {
    const phase = p.spikeWindowPhase ?? 'none';
    const double = hasCharacteristic(p, 'double_swing');
    const retry = double && !p.spikeContactApplied && phase === 'follow_through';
    if (!retry && phase !== 'none' && phase !== 'recovery') return;
    if (double) {
      if (!canTriggerDoubleAirSwing(p)) return;
      registerAirSwing(p);
    }
    const variant = touches === 1 && nearNet ? 'tip_drop'
      : resolveHumanSpikePlan(p, ball, x, {isFeint: feint, depthOverride: depth}).variant;
    const profile = CONFIG.spikeVariants[variant];
    p.activeAttackType = profile.attackTypeMap;
    p.spikeVariant = variant;
    p.spikeInputLocked = true;
    p.spikeContactApplied = false;
    p.spikeWindowPhase = 'windup';
    p.spikeWindowTimer = Math.max(0.018, profile.windupSec * (retry ? 0.72 : 1));
    p.spikePhase = 'windup';
    p.spikePhaseTimer = p.spikeWindowTimer;
    p.spikeAimX = x;
    p.spikeAimY = y;
    p.spikeDepthOverride = depth;
    p.pendingIsFeint = feint;
    p.actionAnimKind = 'spike';
    p.actionAnimPhase = 'anticipation';
  } else if (intent === 'rcv' || intent === 'slide') {
    if (intent === 'slide') {
      if (p.pendingActionIntent === 'dive' || p.lockedPose === 'dive' ||
          p.stamina < CONFIG.actions.diveStaminaCost * 0.6) return;
      p.jumpChargeActive = false;
      p.jumpChargeHoldSec = 0;
      const landing = predictBallTrajectory(ball).landX;
      const target = Math.abs(landing - p.x) >= 18 ? landing : ball.x;
      const direction = Math.abs(x) > 0.15 ? Math.sign(x) : target >= p.x ? 1 : -1;
      p.vx = direction * CONFIG.actions.diveLungeSpeed;
      consumeActionStamina(p, 'dive');
    }
    const set = touches === 1 || (touches === 2 && ball.y < p.y - 78 * p.data.heightScale);
    p.pendingActionIntent = intent === 'slide' ? 'dive' : set ? 'set' : 'receive';
    p.pendingActionTimer = intent === 'slide' ? CONFIG.actions.diveDuration : CONFIG.actions.intentWindowSec;
    p.pendingActionAimX = x;
    p.pendingActionAimY = y;
    p.lockedPose = p.pendingActionIntent;
    p.animLockTimer = intent === 'slide' ? CONFIG.actions.diveDuration : 0.2;
  }
}
