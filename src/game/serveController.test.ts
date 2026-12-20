import assert from 'node:assert/strict';
import test from 'node:test';
import { CHARACTERS, RIGHT_TEAM_CHARACTERS } from './characters';
import { CONFIG } from './config';
import { computeServeLaunch } from './mechanics';
import { createBallEntity, stepBallPhysics, testServeHandOverlap } from './physics';
import { createInitialRig, updatePlayerRig } from './rig';
import {
  computeServeJumpVelocity,
  computeServeTimingProgress,
  computeServeTossParams,
  getServeTossOrigin,
  getServeZoneBounds,
  isOutsideBaseline,
  stepServeMovement,
} from './serveController';
import type { PlayerEntity, ServeState, ServeType } from './types';

function makePlayer(charIndex: number, rightTeam = false): PlayerEntity {
  const data = rightTeam ? RIGHT_TEAM_CHARACTERS[charIndex] : CHARACTERS[charIndex];
  const bounds = getServeZoneBounds(data.team);
  return {
    data,
    x: bounds.readyX,
    y: CONFIG.court.floorY,
    prevX: bounds.readyX,
    prevY: CONFIG.court.floorY,
    vx: 0,
    vy: 0,
    grounded: true,
    facing: data.team === 'left' ? 1 : -1,
    actionCooldown: 0,
    jumpBufferTimer: 0,
    actionBufferTimer: 0,
    coyoteTimer: 0,
    jumpPeakY: CONFIG.court.floorY,
    jumpTime: 0,
    animLockTimer: 0,
    lockedPose: null,
    spikePhase: 'none',
    spikePhaseTimer: 0,
    blockingActiveTimer: 0,
    walkCycle: 0,
    aiState: 'Idle',
    aiTargetX: bounds.readyX,
    aiReactionTimer: 0,
    aiDuty: 'SUPPORT',
    aiAssigned: false,
    aiSepBias: 0,
    aiShouldJump: false,
    aiJumpDelay: 0,
    aiPlannedAttack: 'open',
    aiPlannedSet: 'open',
    stamina: 100,
    maxStamina: 100,
    skillCooldown: 0,
    skillArmed: false,
    skillActiveTimer: 0,
    teamTempoBuffTimer: 0,
    actionAnimKind: 'none',
    actionAnimPhase: 'none',
    actionAnimTimer: 0,
    activeAttackType: null,
    netFaultCooldown: 0,
    rig: createInitialRig(charIndex),
  };
}

test('Serving zone positions server strictly behind the baseline for both teams', () => {
  const leftBounds = getServeZoneBounds('left');
  const rightBounds = getServeZoneBounds('right');

  assert.ok(leftBounds.entryX < CONFIG.court.leftBoundX);
  assert.ok(leftBounds.readyX < CONFIG.court.leftBoundX);
  assert.ok(leftBounds.maxX < CONFIG.court.leftBoundX);
  assert.ok(isOutsideBaseline(leftBounds.readyX, 'left'));

  assert.ok(rightBounds.entryX > CONFIG.court.rightBoundX);
  assert.ok(rightBounds.readyX > CONFIG.court.rightBoundX);
  assert.ok(rightBounds.minX > CONFIG.court.rightBoundX);
  assert.ok(isOutsideBaseline(rightBounds.readyX, 'right'));
});

test('Dedicated serve movement controller never crosses baseline during positioning, ready prep, or approach', () => {
  const dt = 1 / 60;
  for (const rightTeam of [false, true]) {
    const server = makePlayer(0, rightTeam);
    const bounds = getServeZoneBounds(server.data.team);
    const forwardDir = server.data.team === 'left' ? 1 : -1;

    for (const mode of ['positioning', 'ready_prep', 'approach'] as const) {
      server.x = bounds.readyX;
      server.vx = 0;
      for (let i = 0; i < 90; i++) {
        stepServeMovement(server, forwardDir, dt, mode);
        assert.ok(
          isOutsideBaseline(server.x, server.data.team),
          `Server (${server.data.team}) crossed baseline in ${mode}: x=${server.x}`
        );
      }
      for (let i = 0; i < 90; i++) {
        stepServeMovement(server, -forwardDir, dt, mode);
        assert.ok(server.x >= bounds.minX - 0.001 && server.x <= bounds.maxX + 0.001);
      }
    }
  }
});

test('Power and jump serves toss significantly higher than standing serve and launch without teleporting', () => {
  const server = makePlayer(0, false);
  const standing = computeServeTossParams(server, 'standing', false);
  const floatServe = computeServeTossParams(server, 'float', false);
  const jumpServe = computeServeTossParams(server, 'jump', false);
  const powerServe = computeServeTossParams(server, 'power', false);
  const skillPower = computeServeTossParams(server, 'power', true);

  assert.ok(floatServe.vy < standing.vy, 'Jump float toss should go higher than standing toss');
  assert.ok(jumpServe.vy < floatServe.vy, 'Jump serve toss should go higher than float toss');
  assert.ok(powerServe.vy < jumpServe.vy, 'Power serve toss should go highest among base serves');
  assert.ok(skillPower.vy < powerServe.vy, 'Skill-enhanced toss should boost toss height');

  const origin = getServeTossOrigin(server);
  assert.ok(Math.abs(origin.x - server.x) < 40);
  assert.ok(origin.y < server.y && origin.y > server.y - 110);
});

test('All 4 serve styles achieve real hand-to-ball overlap without teleporting across both teams', () => {
  const dt = 1 / 60;
  const styles: ServeType[] = ['standing', 'float', 'jump', 'power'];

  for (const rightTeam of [false, true]) {
    for (const style of styles) {
      const server = makePlayer(0, rightTeam);
      const bounds = getServeZoneBounds(server.data.team);
      server.x = bounds.readyX;
      server.prevX = server.x;

      const origin = getServeTossOrigin(server);
      const ball = createBallEntity(origin.x, origin.y);
      ball.active = true;
      const toss = computeServeTossParams(server, style, false);
      ball.vx = toss.vx;
      ball.vy = toss.vy;

      const requiresJump = CONFIG.serves[style].requiresJump;
      const jumpDelay = style === 'power' ? 0.25 : style === 'jump' ? 0.23 : 0.20;
      let state: ServeState = 'SERVE_TOSS';
      let overlapped = false;
      let peakBallY = ball.y;

      for (let step = 0; step < 150; step++) {
        const elapsed = (step + 1) * dt;
        const prevBx = ball.x;
        const prevBy = ball.y;
        stepBallPhysics(ball, dt);
        if (ball.y < peakBallY) peakBallY = ball.y;

        const idealStandX = ball.x - server.facing * 24;
        const moveDir = Math.abs(idealStandX - server.x) > 6 ? (idealStandX > server.x ? 1 : -1) : 0;

        if (server.grounded) {
          if (elapsed >= 0.12 && state === 'SERVE_TOSS') state = 'SERVE_APPROACH';
          stepServeMovement(server, moveDir, dt, state === 'SERVE_APPROACH' ? 'approach' : 'ready_prep');
          assert.ok(
            isOutsideBaseline(server.x, server.data.team),
            `${style} (${server.data.team}) crossed baseline before takeoff at x=${server.x}`
          );
          if (requiresJump && elapsed >= jumpDelay) {
            server.vy = computeServeJumpVelocity(server, style);
            server.grounded = false;
            state = 'SERVE_JUMP';
          }
        } else {
          stepServeMovement(server, moveDir, dt, 'air_jump');
        }

        if (!server.grounded) {
          server.vy += CONFIG.physics.playerGravity * dt;
          server.y += server.vy * dt;
          if (server.y >= CONFIG.court.floorY) {
            server.y = CONFIG.court.floorY;
            server.vy = 0;
            server.grounded = true;
          }
        }

        if (elapsed >= toss.idealContactTime - 0.09) {
          state = 'SERVE_CONTACT';
          server.lockedPose =
            style === 'float' ? 'serve_float' : requiresJump ? 'serve_jump' : 'serve_hit';
          server.animLockTimer = 0.3;
          server.actionAnimKind = 'serve';
          server.actionAnimPhase = 'execution';
        }

        updatePlayerRig(server, dt);

        if (state === 'SERVE_CONTACT') {
          const hit = testServeHandOverlap(server, prevBx, prevBy, ball, 1.0, 0);
          if (hit.hit) {
            overlapped = true;
            const launch = computeServeLaunch(server, ball, style, 'PERFECT', 0, 0, () => 0.5);
            assert.ok(Math.hypot(launch.vx, launch.vy) > 400);
            break;
          }
        }
      }

      assert.ok(
        overlapped,
        `Expected real hand overlap for ${style} serve on ${server.data.team} team (peakBallY=${peakBallY.toFixed(1)})`
      );
      if (style === 'power') {
        assert.ok(peakBallY < 200, `Power serve toss apex (${peakBallY.toFixed(1)}) should reach very high`);
      }
    }
  }
});

test('Skill-enhanced serve produces faster ball speed and spin than regular serve', () => {
  const server = makePlayer(0, false);
  const ball = createBallEntity(server.x + 24, 240);
  const base = computeServeLaunch(server, ball, 'power', 'PERFECT', 0, 0, () => 0.5, false);
  const skill = computeServeLaunch(server, ball, 'power', 'PERFECT', 0, 0, () => 0.5, true);

  assert.ok(Math.hypot(skill.vx, skill.vy) > Math.hypot(base.vx, base.vy));
  assert.ok(skill.spin > base.spin);
  assert.equal(skill.skillEnhanced, true);
  assert.equal(skill.isSpecial, true);
  assert.equal(computeServeTimingProgress(0.87, 0.87), 0.5);
});
