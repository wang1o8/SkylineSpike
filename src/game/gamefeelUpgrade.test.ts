import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from './config';
import { LEFT_TEAM_CHARACTERS as LEFT_TEAM, RIGHT_TEAM_CHARACTERS as RIGHT_TEAM } from './characters';
import { createInitialRig } from './rig';
import { createBallEntity, getBlockHitbox } from './physics';
import {
  createDirectionalImpactState,
  stepDirectionalImpact,
  triggerDirectionalImpact,
} from './cameraController';
import {
  FEVER_DURATION_SEC,
  FEVER_MAX,
  addTeamFever,
  applyMoraleRelief,
  applyShieldBreakMoraleDip,
  createInitialTeamFeverState,
  getTeamFeverBonuses,
  tickTeamFever,
  toTeamFeverHudState,
} from './feverSystem';
import { resolveBlockContact } from './mechanics';
import { TeamAICoordinator } from './ai';
import { createInitialRulesState } from './rules';
import { ensureConditionState } from './conditionSystem';
import { SoundEngine } from './audio';
import type { CharacterData, PlayerEntity } from './types';

function makePlayer(char: CharacterData, x: number, y: number = CONFIG.court.floorY): PlayerEntity {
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

test('Directional Impact Shake & Contact Micro-Zoom kick along ball flight vector and spring cleanly back to 0', () => {
  const cam = createDirectionalImpactState();
  triggerDirectionalImpact(cam, 900, 450, 16, 0.06, 820, 320);

  // Kicks strictly in the ball flight direction (+X, +Y) with zoom punch
  assert.ok(cam.offsetX > 10, `Expected positive directional kick X, got ${cam.offsetX}`);
  assert.ok(cam.offsetY > 4, `Expected positive directional kick Y, got ${cam.offsetY}`);
  assert.ok(cam.offsetX > cam.offsetY, 'X kick should exceed Y kick for (900, 450) flight vector');
  assert.ok(cam.zoomPulse >= 0.055);

  // Critically damped spring settles cleanly back to 0 over ~1s
  for (let i = 0; i < 65; i++) {
    stepDirectionalImpact(cam, 1 / 60);
  }
  assert.ok(Math.abs(cam.offsetX) < 0.2, `Expected offsetX to settle near 0, got ${cam.offsetX}`);
  assert.ok(Math.abs(cam.offsetY) < 0.2, `Expected offsetY to settle near 0, got ${cam.offsetY}`);
  assert.equal(cam.zoomPulse, 0);
});

test('4-State Block Logic distinguishes Shut-Down, One-Touch, Block-Out, and Block Break cleanly', () => {
  const blocker = makePlayer(RIGHT_TEAM[2], CONFIG.court.netX + 34, CONFIG.court.floorY - 145);
  blocker.grounded = false;
  blocker.vy = -10; // Right at apex
  const box = getBlockHitbox(blocker);

  const boxCenterX = box.x + box.width * 0.5;

  // 1. Shut-Down (Kill Block): centered apex contact slams straight back onto attacker side
  const killBall = createBallEntity(boxCenterX, box.handTopY + 18);
  killBall.vx = 780;
  killBall.vy = 140;
  killBall.lastActionWasSpike = true;
  killBall.lastAttackerAttack = 72;
  const killRes = resolveBlockContact(blocker, killBall, () => 0.5);
  assert.equal(killRes.outcome, 'kill_block');
  assert.equal(killRes.callout, 'SHUT DOWN!');
  assert.ok(killRes.vx < -200, 'Shut-Down must slam back into left attacker court');

  // 2. One-Touch (Soft Block): soft cushion / fingertip touch slows ball & pops high onto own court
  blocker.blockAimY = 1; // Soft cushion
  const softBall = createBallEntity(boxCenterX, box.handTopY + 8);
  softBall.vx = 840;
  softBall.vy = 120;
  softBall.lastActionWasSpike = true;
  const softRes = resolveBlockContact(blocker, softBall, () => 0.5);
  assert.equal(softRes.outcome, 'soft_block');
  assert.equal(softRes.callout, 'ONE TOUCH!');
  assert.ok(softRes.vx > 0 && softRes.vy < -320, 'One-Touch should pop high onto blocker own side');
  blocker.blockAimY = 0;

  // 3. Block-Out: high fast wipe above blocker fingertips sails outward past baseline
  const outBall = createBallEntity(boxCenterX, box.handTopY - 8);
  outBall.vx = 960;
  outBall.vy = -20;
  outBall.lastActionWasSpike = true;
  outBall.lastAttackerAttack = 78;
  const outRes = resolveBlockContact(blocker, outBall, () => 0.5);
  assert.equal(outRes.outcome, 'block_out');
  assert.equal(outRes.callout, 'BLOCK OUT!');
  assert.ok(outRes.vx > 700 && outRes.vy < -200, 'Block-Out should rocket fast outward past baseline');

  // 4. Block Break: overpowering rocket spike blasts straight through late blocker
  const weakBlocker = makePlayer(
    { ...RIGHT_TEAM[1], attributes: { ...RIGHT_TEAM[1].attributes, block: 52, jump: 58 } },
    CONFIG.court.netX + 34,
    CONFIG.court.floorY - 120
  );
  weakBlocker.grounded = false;
  weakBlocker.vy = 260; // Falling late
  const breakBall = createBallEntity(CONFIG.court.netX + 20, CONFIG.court.netTopY - 12);
  breakBall.vx = 1320;
  breakBall.vy = 320;
  breakBall.lastActionWasSpike = true;
  breakBall.lastAttackerAttack = 115;
  breakBall.lastSkillId = 'crimson_impact';
  const breakRes = resolveBlockContact(weakBlocker, breakBall, () => 0.5);
  assert.equal(breakRes.outcome, 'block_break');
  assert.equal(breakRes.callout, 'BLOCK BREAK!');
  assert.equal(breakRes.isBlockBreak, true);
});

test('Reactive 2nd-Touch Setter reads human position & approach (near net/early jump -> Quick, behind 3m -> Pipe, waiting -> Open)', () => {
  const ai = new TeamAICoordinator();
  const human = makePlayer({ ...LEFT_TEAM[0], isHuman: true }, CONFIG.court.netX - 110, CONFIG.court.floorY);
  const setter = makePlayer({ ...LEFT_TEAM[1], isHuman: false }, CONFIG.court.netX - 120, CONFIG.court.floorY);
  const mb = makePlayer({ ...LEFT_TEAM[2], isHuman: false }, CONFIG.court.netX - 160, CONFIG.court.floorY);
  const rightTeam = RIGHT_TEAM.map((c, idx) => makePlayer(c, CONFIG.court.netX + 120 + idx * 90));
  const all = [human, setter, mb, ...rightTeam];
  const rules = createInitialRulesState('left');
  rules.touchTeam = 'left';
  rules.touchCount = 1;

  // Case 1: Human close to net & jumping early -> Quick / Minus Tempo
  human.x = CONFIG.court.netX - 110;
  human.grounded = false;
  human.vy = -180;
  assert.equal(ai.chooseSetStyle(setter, all, rules, 'normal'), 'quick');

  // Case 2: Human pulled behind 3m attack line -> Pipe Attack
  human.grounded = true;
  human.vy = 0;
  human.vx = 120;
  human.x = CONFIG.court.netX - CONFIG.court.attackLineOffset - 40;
  assert.equal(ai.chooseSetStyle(setter, all, rules, 'normal'), 'pipe');

  // Case 3: Human standing still mid-court waiting -> High Open
  human.x = CONFIG.court.netX - 155;
  human.vx = 0;
  human.jumpChargeActive = false;
  assert.equal(ai.chooseSetStyle(setter, all, rules, 'normal'), 'open');
});

test('Team Fever Mode builds on highlight plays, activates buffs, drains over 8s, and links with Shield Break morale', () => {
  const fever = createInitialTeamFeverState();
  assert.equal(getTeamFeverBonuses(fever, 'left').active, false);

  // Build Fever via highlight plays (perfect receive + one-touch + shut-down + super spike + points)
  addTeamFever(fever, 'left', 'perfect_receive');
  addTeamFever(fever, 'left', 'one_touch');
  addTeamFever(fever, 'left', 'shut_down');
  addTeamFever(fever, 'left', 'super_spike');
  addTeamFever(fever, 'left', 'point_scored');
  const trigger = addTeamFever(fever, 'left', 'point_scored'); // Streak bonus pushes >= 100!

  assert.equal(trigger.activated, true);
  assert.equal(fever.left, FEVER_MAX);
  const buffs = getTeamFeverBonuses(fever, 'left');
  assert.equal(buffs.active, true);
  assert.ok(buffs.speedMult > 1.05);
  assert.ok(buffs.jumpMult > 1.04);
  assert.ok(buffs.shieldRegenPerSec > 0);
  assert.equal(toTeamFeverHudState(fever).leftActive, true);

  // Ticks smoothly down over FEVER_DURATION_SEC
  tickTeamFever(fever, FEVER_DURATION_SEC + 0.1);
  assert.equal(getTeamFeverBonuses(fever, 'left').active, false);
  assert.equal(fever.left, 0);

  // Consecutive Shield Breaks drop team morale until relieved by clutch rescue
  const team = LEFT_TEAM.map((c) => makePlayer(c, 320, CONFIG.court.floorY));
  applyShieldBreakMoraleDip(team, 2);
  applyShieldBreakMoraleDip(team, 3);
  assert.ok(
    team.some((p) => ensureConditionState(p).kind === 'discouraged'),
    'Consecutive Shield Breaks should dip team morale into discouraged'
  );
  const relieved = applyMoraleRelief(team, 'shut_down');
  assert.equal(relieved, true);
  assert.ok(
    team.every((p) => ensureConditionState(p).kind !== 'discouraged'),
    'Clutch Shut-Down should clear team discouraged state'
  );
});

test('Audio Juice methods (ducking, Boom Jump stomp, 3-tier spike SFX, net cord brush, Shut-Down) run safely headless', () => {
  const sound = new SoundEngine();
  assert.doesNotThrow(() => {
    sound.triggerPreImpactDuck(0.28);
    sound.playBoomJumpStomp(480);
    sound.playSpeedTieredSpike(92, 560);
    sound.playSpeedTieredSpike(132, 580);
    sound.playSpeedTieredSpike(168, 610, { isSuperApex: true });
    sound.releasePreImpactDuckBurst();
    sound.playNetCordBrush(640);
    sound.playShutDownBlock(640);
    sound.playShoeSqueak(0.8, 420);
  });
});
