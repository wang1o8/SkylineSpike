import test from 'node:test';
import assert from 'node:assert/strict';
import { acBackOvershoot, acFastToSlow, acPoyong, acVibCurve, acWalkWeight } from './animCurves';
import { HEAD_RATIO_REALISTIC, REALISTIC_BASE_HEIGHT_PX } from './artStyle';
import { CONFIG, HITBOX } from './config';
import { LEFT_TEAM_CHARACTERS as LEFT_TEAM } from './characters';
import {
  ANIMATION_ACTIONS,
  ANIMATION_BOARDS,
  createSampledKeyframePose,
  sampleActionByFrameCursor,
  type AnimationActionId,
} from './animationKeyframes';
import { REALISTIC_METRICS } from './realisticRenderer';
import {
  createInitialRig,
  getBackTurnOnRetreatOption,
  setBackTurnOnRetreatOption,
  updatePlayerRig,
} from './rig';
import type { CharacterData, PlayerEntity } from './types';

function makePlayer(char: CharacterData, x: number = 320, y: number = CONFIG.court.floorY): PlayerEntity {
  return {
    data: char,
    x,
    y,
    vx: 0,
    vy: 0,
    facing: char.team === 'left' ? 1 : -1,
    grounded: y >= CONFIG.court.floorY - 0.5,
    jumpPeakY: y,
    jumpTime: 0,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    actionBufferTimer: 0,
    actionCooldown: 0,
    animLockTimer: 0,
    lockedPose: null,
    spikePhase: 'none',
    spikePhaseTimer: 0,
    actionAnimKind: 'none',
    actionAnimPhase: 'none',
    actionAnimTimer: 0,
    activeAttackType: null,
    blockingActiveTimer: 0,
    stamina: 100,
    maxStamina: 100,
    skillCooldown: 0,
    skillActiveTimer: 0,
    skillArmed: false,
    teamTempoBuffTimer: 0,
    aiState: 'Idle',
    aiTargetX: x,
    aiReactionTimer: 0,
    aiShouldJump: false,
    aiJumpDelay: 0,
    aiAssigned: false,
    aiPlannedAttack: 'open',
    aiPlannedSet: 'open',
    netFaultCooldown: 0,
    walkCycle: 0,
    rig: createInitialRig(),
  };
}

test('Athletic 7.25-head proportions & proportionally expanded spike/block hitbox reach', () => {
  assert.ok(HEAD_RATIO_REALISTIC >= 7.0 && HEAD_RATIO_REALISTIC <= 7.5);
  assert.equal(REALISTIC_BASE_HEIGHT_PX, 130);
  assert.ok(REALISTIC_METRICS.headRatio >= 7.0);
  assert.ok(REALISTIC_METRICS.thighLen >= 31 && REALISTIC_METRICS.shinLen >= 31);
  assert.ok(REALISTIC_METRICS.upperArmLen >= 21 && REALISTIC_METRICS.foreArmLen >= 20);
  assert.ok(HITBOX.spikeHand.radius >= 30);
  assert.ok(HITBOX.block.topOffset >= 135);
});

test('SSOT animation system contains 24 actions x 6 keyframes across 8 boards including all 6 new actions', () => {
  assert.equal(ANIMATION_BOARDS.length, 8);
  assert.equal(ANIMATION_ACTIONS.length, 24);
  const newIds: AnimationActionId[] = [
    'approach_charge',
    'run_back_turn',
    'land_recover',
    'receive_knockback',
    'jump_set',
    'block_impact',
  ];
  const buf = createSampledKeyframePose();
  for (const id of newIds) {
    for (let f = 0; f < 6; f++) {
      sampleActionByFrameCursor(id, f, 'smooth_snap', buf);
      assert.ok(Number.isFinite(buf.pelvisRot) && Number.isFinite(buf.waistRot) && Number.isFinite(buf.chestRot));
      assert.ok(Number.isFinite(buf.torsoYaw) && buf.torsoYaw >= -1 && buf.torsoYaw <= 1);
      assert.ok(Number.isFinite(buf.leftHandRot) && Number.isFinite(buf.rightHandRot));
    }
  }
});

test('Spike Windup -> Swing whips torsoYaw (-0.45 -> +0.55) with 3-segment C-bow spine and wrist snap', () => {
  const windupBuf = createSampledKeyframePose();
  const swingContactBuf = createSampledKeyframePose();

  sampleActionByFrameCursor('windup', 5, 'stepped', windupBuf); // F6 full C-bow load
  sampleActionByFrameCursor('swing', 2, 'stepped', swingContactBuf); // F3 whip contact

  assert.ok(windupBuf.torsoYaw <= -0.4, `Expected windup F6 torsoYaw <= -0.4, got ${windupBuf.torsoYaw}`);
  assert.ok(swingContactBuf.torsoYaw >= 0.5, `Expected swing F3 torsoYaw >= 0.5, got ${swingContactBuf.torsoYaw}`);
  assert.ok(windupBuf.chestRot < -0.15, `Expected backward chest arch in windup F6, got ${windupBuf.chestRot}`);
  assert.ok(swingContactBuf.rightHandRot > 0.5, `Expected strong downward wrist snap in swing F3, got ${swingContactBuf.rightHandRot}`);
});

test('Run Back-Turn uses full Back-Turn torsoYaw (<= -0.75) for retreating sprint', () => {
  const buf = createSampledKeyframePose();
  for (let f = 0; f < 6; f++) {
    sampleActionByFrameCursor('run_back_turn', f, 'stepped', buf);
    assert.ok(buf.torsoYaw <= -0.75, `Expected run_back_turn F${f + 1} torsoYaw <= -0.75, got ${buf.torsoYaw}`);
  }
});

test('updatePlayerRig transitions cleanly into all 6 new poses with finite joint angles', () => {
  const p = makePlayer(LEFT_TEAM[0]);
  const dt = CONFIG.canvas.fixedDt;

  // 1. approach_charge
  p.jumpChargeActive = true;
  updatePlayerRig(p, dt);
  assert.equal(p.rig.currentPose, 'approach_charge');
  p.jumpChargeActive = false;

  // 2. run_back_turn respects backTurnOnRetreat setting (OFF by default -> normal 'run', ON -> 'run_back_turn')
  assert.equal(getBackTurnOnRetreatOption(), false);
  p.vx = -220;
  p.facing = 1;
  updatePlayerRig(p, dt);
  assert.equal(p.rig.currentPose, 'run');

  setBackTurnOnRetreatOption(true);
  updatePlayerRig(p, dt);
  assert.equal(p.rig.currentPose, 'run_back_turn');
  setBackTurnOnRetreatOption(false);
  p.vx = 0;

  // 3. land_recover
  p.rig.landRecoverTimer = 0.16;
  updatePlayerRig(p, dt);
  assert.equal(p.rig.currentPose, 'land_recover');
  p.rig.landRecoverTimer = 0;

  // 4. receive_knockback
  p.rig.knockbackAnimTimer = 0.24;
  updatePlayerRig(p, dt);
  assert.equal(p.rig.currentPose, 'receive_knockback');
  p.rig.knockbackAnimTimer = 0;

  // 5. jump_set (airborne set)
  p.grounded = false;
  p.lockedPose = 'set';
  p.animLockTimer = 0.2;
  updatePlayerRig(p, dt);
  assert.equal(p.rig.currentPose, 'jump_set');
  p.lockedPose = null;
  p.animLockTimer = 0;

  // 6. block_impact
  p.rig.blockImpactTimer = 0.24;
  p.rig.blockImpactKind = 'shutdown';
  updatePlayerRig(p, dt);
  assert.equal(p.rig.currentPose, 'block_impact');

  // Verify zero NaN across all blended joints
  const b = p.rig.blendPose;
  for (const v of [
    b.torsoX,
    b.torsoY,
    b.torsoRot,
    b.pelvisRot ?? 0,
    b.waistRot ?? 0,
    b.chestRot ?? 0,
    b.torsoYaw ?? 0,
    b.leftHandRot ?? 0,
    b.rightHandRot ?? 0,
    b.leftFootRot ?? 0,
    b.rightFootRot ?? 0,
  ]) {
    assert.ok(Number.isFinite(v), `Expected finite bone value, got ${v}`);
  }
});

test('The-Spike animCurves (acFastToSlow, acBackOvershoot, acPoyong, acVibCurve, acWalkWeight) behave accurately', () => {
  assert.equal(acFastToSlow(0), 0);
  assert.equal(acFastToSlow(1), 1);
  assert.ok(acFastToSlow(0.3) > 0.65, 'acFastToSlow must whip rapidly in first 30%');
  assert.ok(acBackOvershoot(0.72) > 1.0, 'acBackOvershoot must overshoot past 1.0 before settling');
  assert.equal(acPoyong(0), 0);
  assert.equal(acPoyong(1), 1);
  assert.ok(Math.abs(acVibCurve(0.025, 1.5)) <= 1.51);
  assert.equal(acWalkWeight(0), 0);
  assert.equal(acWalkWeight(1), 1);
});

test('Reference-matched Idle, Jump Back Set (F4 backward arch), and Block Impact (F4 Shut-Down wrist press)', () => {
  const buf = createSampledKeyframePose();

  // Idle Ready Stance: poised forward lean (~17-21 deg) & relaxed knees
  sampleActionByFrameCursor('idle', 0, 'stepped', buf);
  const idleDeg = (buf.torsoRot * 180) / Math.PI;
  assert.ok(idleDeg >= 16 && idleDeg <= 22, `Expected reference-matched idle lean 16..22 deg, got ${idleDeg.toFixed(1)}`);

  // Jump Back Set F4: strong backward 3-segment spine arch pushing ball behind head
  sampleActionByFrameCursor('jump_set', 3, 'stepped', buf);
  assert.ok(buf.chestRot < -0.2, `Expected jump_set F4 backward chest arch (< -0.2 rad), got ${buf.chestRot}`);

  // Block Impact F3 (vertical wall) -> F4 (Shut-Down downward wrist press)
  sampleActionByFrameCursor('block_impact', 2, 'stepped', buf);
  assert.ok(buf.airborne, 'block_impact F3 must be airborne vertical wall');
  sampleActionByFrameCursor('block_impact', 3, 'stepped', buf);
  assert.ok(buf.rightHandRot > 0.55 && buf.leftHandRot > 0.55, `Expected block_impact F4 wrist snap > 0.55 rad`);
});
