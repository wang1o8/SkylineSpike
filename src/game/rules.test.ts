import test from 'node:test';
import assert from 'node:assert/strict';
import {
  awardPoint,
  createInitialRulesState,
  evaluateJumpTiming,
  evaluateServeTiming,
  evaluateSpikeTiming,
  registerBallTouch,
  resolveFloorLanding,
  resolveNetFault,
} from './rules';
import { predictBallTrajectory, solveBallisticVelocity } from './physics';
import { CONFIG } from './config';

test('normal win occurs at 5 points when opponent has <= 3 points', () => {
  let state = createInitialRulesState('left');
  for (let i = 0; i < 4; i++) {
    state = awardPoint(state, 'left', 'FLOOR_HIT');
  }
  assert.equal(state.leftScore, 4);
  assert.equal(state.winner, null);
  assert.equal(state.targetScore, 5);

  state = awardPoint(state, 'left', 'FLOOR_HIT');
  assert.equal(state.leftScore, 5);
  assert.equal(state.winner, 'left');
});

test('deuce raises winning target by 1 whenever both teams reach target - 1', () => {
  let state = createInitialRulesState('left');
  // Reach 4-3
  for (let i = 0; i < 4; i++) state = awardPoint(state, 'left', 'FLOOR_HIT');
  for (let i = 0; i < 3; i++) state = awardPoint(state, 'right', 'FLOOR_HIT');
  assert.equal(state.targetScore, 5);
  assert.equal(state.winner, null);

  // Reach 4-4 -> target must escalate to 6
  state = awardPoint(state, 'right', 'FLOOR_HIT');
  assert.equal(state.leftScore, 4);
  assert.equal(state.rightScore, 4);
  assert.equal(state.targetScore, 6);
  assert.equal(state.winner, null);

  // Reach 5-4 -> still no winner
  state = awardPoint(state, 'left', 'FLOOR_HIT');
  assert.equal(state.winner, null);

  // Reach 5-5 -> target escalates to 7
  state = awardPoint(state, 'right', 'FLOOR_HIT');
  assert.equal(state.targetScore, 7);
  assert.equal(state.winner, null);

  // Right scores twice -> 7-5 win
  state = awardPoint(state, 'right', 'FLOOR_HIT');
  assert.equal(state.winner, null);
  state = awardPoint(state, 'right', 'FLOOR_HIT');
  assert.equal(state.rightScore, 7);
  assert.equal(state.winner, 'right');
});

test('4th consecutive touch by same team awards point to opponent', () => {
  let state = createInitialRulesState('left');
  const t1 = registerBallTouch(state, 'left', false);
  assert.equal(t1.fault, null);
  assert.equal(t1.state.touchCount, 1);

  const t2 = registerBallTouch(t1.state, 'left', false);
  assert.equal(t2.fault, null);
  assert.equal(t2.state.touchCount, 2);

  const t3 = registerBallTouch(t2.state, 'left', false);
  assert.equal(t3.fault, null);
  assert.equal(t3.state.touchCount, 3);

  const t4 = registerBallTouch(t3.state, 'left', false);
  assert.equal(t4.fault, 'FOUR_TOUCHES');
  assert.equal(t4.pointWinner, 'right');
  assert.equal(t4.state.rightScore, 1);
});

test('block does NOT count toward the 3 touches limit', () => {
  let state = createInitialRulesState('left');
  const blk = registerBallTouch(state, 'right', true);
  assert.equal(blk.fault, null);
  assert.equal(blk.state.touchCount, 0);

  // Right team still gets 3 full legal touches after a block
  let cur = blk.state;
  for (let i = 1; i <= 3; i++) {
    const res = registerBallTouch(cur, 'right', false);
    assert.equal(res.fault, null);
    assert.equal(res.state.touchCount, i);
    cur = res.state;
  }

  // 4th non-block touch fails
  const fail = registerBallTouch(cur, 'right', false);
  assert.equal(fail.fault, 'FOUR_TOUCHES');
  assert.equal(fail.pointWinner, 'left');
});

test('floor landing distinguishes in-court floor hit vs out-of-bounds', () => {
  const state = createInitialRulesState('left');

  // Lands on right court -> left scores
  const r1 = resolveFloorLanding(state, CONFIG.court.netX + 180, 'left');
  assert.equal(r1.reason, 'FLOOR_HIT');
  assert.equal(r1.pointWinner, 'left');

  // Lands out beyond right boundary after left touched it -> right scores
  const r2 = resolveFloorLanding(state, CONFIG.court.rightBoundX + 40, 'left');
  assert.equal(r2.reason, 'OUT_OF_BOUNDS');
  assert.equal(r2.pointWinner, 'right');

  // Net fault by right -> left scores
  const r3 = resolveNetFault(state, 'right');
  assert.equal(r3.reason, 'NET_FAULT');
  assert.equal(r3.pointWinner, 'left');
});

test('serve transfers to winning team and rotates server index on side-out', () => {
  let state = createInitialRulesState('left');
  assert.equal(state.servingTeam, 'left');
  assert.equal(state.leftServerIndex, 0);

  // Left holds serve -> index stays 0 (Hana)
  state = awardPoint(state, 'left', 'FLOOR_HIT');
  assert.equal(state.servingTeam, 'left');
  assert.equal(state.leftServerIndex, 0);

  // Right wins side-out -> right serves and rotates index
  state = awardPoint(state, 'right', 'FLOOR_HIT');
  assert.equal(state.servingTeam, 'right');
  assert.equal(state.rightServerIndex, 1);

  // Left wins side-out back -> left serves and rotates index to 1 (Mio)
  state = awardPoint(state, 'left', 'FLOOR_HIT');
  assert.equal(state.servingTeam, 'left');
  assert.equal(state.leftServerIndex, 1);
});

test('timing evaluators classify Perfect, Good, Normal, and Bad accurately', () => {
  assert.equal(evaluateJumpTiming(25), 'PERFECT');
  assert.equal(evaluateJumpTiming(-210), 'GOOD');
  assert.equal(evaluateJumpTiming(350), 'NORMAL');
  assert.equal(evaluateJumpTiming(520), 'BAD');

  assert.equal(evaluateServeTiming(0.5), 'PERFECT');
  assert.equal(evaluateServeTiming(0.64), 'GOOD');
  assert.equal(evaluateServeTiming(0.73), 'NORMAL');
  assert.equal(evaluateServeTiming(0.88), 'BAD');

  assert.equal(evaluateSpikeTiming(40, 260, 250), 'PERFECT');
  assert.equal(evaluateSpikeTiming(200, 295, 250), 'GOOD');
  assert.equal(evaluateSpikeTiming(360, 320, 250), 'NORMAL');
  assert.equal(evaluateSpikeTiming(550, 390, 250), 'BAD');
});

test('ballistic solver and trajectory predictor agree closely on landing X for net-clearing arc', () => {
  const startX = 240;
  const startY = 300;
  const targetX = 940;
  const targetY = CONFIG.court.floorY - CONFIG.physics.ballRadius;
  const { vx, vy } = solveBallisticVelocity(startX, startY, targetX, targetY, 1.25);

  const prediction = predictBallTrajectory({
    x: startX,
    y: startY,
    vx,
    vy,
    radius: CONFIG.physics.ballRadius,
    active: true,
    spin: 0,
    dragFactor: CONFIG.physics.ballBaseDrag,
    isFloatServe: false,
  });

  assert.equal(prediction.valid, true);
  assert.equal(prediction.landingSide, 'right');
  // Slight drag compensation keeps landing very close (< 35px)
  assert.ok(Math.abs(prediction.landX - targetX) < 35, `Expected ~${targetX}, got ${prediction.landX}`);
});
