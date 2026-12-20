import assert from 'node:assert/strict';
import test from 'node:test';
import { CONFIG } from './config';
import { LEFT_TEAM_CHARACTERS, RIGHT_TEAM_CHARACTERS } from './characters';
import { canSafelyUseStraightLaserFlight, computeAttackLaunch } from './mechanics';
import { createBallEntity, stepBallPhysics } from './physics';
import { createInitialRig } from './rig';
import type { AttackType, PlayerEntity, TimingGrade } from './types';

function makePlayer(team: 'left' | 'right', x: number, y: number, isHuman = false): PlayerEntity {
  const base = team === 'left' ? LEFT_TEAM_CHARACTERS[0] : RIGHT_TEAM_CHARACTERS[0];
  return {
    data: { ...base, isHuman },
    x,
    y,
    vx: 0,
    vy: 0,
    facing: team === 'left' ? 1 : -1,
    grounded: y >= CONFIG.court.floorY - 0.5,
    jumpPeakY: y,
    jumpTime: 0.25,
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
    aiPlannedAttack: 'open',
    aiPlannedSet: 'open',
    aiJumpDelay: 0,
    aiAssigned: false,
    netFaultCooldown: 0,
    walkCycle: 0,
    rig: createInitialRig(0),
    pendingActionIntent: null,
    pendingActionTimer: 0,
  };
}

test('canSafelyUseStraightLaserFlight strictly forbids flat/upward shots (vy <= 140) and baseline overshoots', () => {
  const netTop = CONFIG.court.netTopY;
  assert.equal(
    canSafelyUseStraightLaserFlight(CONFIG.court.netX - 90, netTop - 20, 880, -40, 14, 'left'),
    false
  );
  assert.equal(
    canSafelyUseStraightLaserFlight(CONFIG.court.netX - 90, netTop - 20, 880, 0, 14, 'left'),
    false
  );
  assert.equal(
    canSafelyUseStraightLaserFlight(CONFIG.court.netX - 120, netTop - 45, 920, 180, 14, 'left'),
    false
  );
  assert.equal(
    canSafelyUseStraightLaserFlight(CONFIG.court.netX - 40, netTop - 80, 720, 680, 14, 'left'),
    true
  );
});

test('AI spike full-physics stress test (96 scenarios): 0% AI spikes sail out of bounds', () => {
  const teams: Array<'left' | 'right'> = ['left', 'right'];
  const grades: TimingGrade[] = ['PERFECT', 'GOOD', 'NORMAL'];
  const attackTypes: AttackType[] = ['open', 'quick', 'pipe', 'fast'];
  const offsetsFromNet = [55, 110, 185, 250];
  const ballHeightsAboveNet = [75, 45, 22, 5];

  let totalShots = 0;
  let outOfBoundsCount = 0;

  for (const team of teams) {
    const dir = team === 'left' ? 1 : -1;
    for (const distFromNet of offsetsFromNet) {
      for (const hAboveNet of ballHeightsAboveNet) {
        for (const grade of grades) {
          const attackType = attackTypes[totalShots % attackTypes.length];
          const ballX = CONFIG.court.netX - dir * distFromNet;
          const ballY = CONFIG.court.netTopY - hAboveNet;
          const player = makePlayer(team, ballX - dir * 16, ballY + 86, false);
          const ball = createBallEntity(ballX, ballY);
          ball.active = true;
          ball.vx = 0;
          ball.vy = 10;

          const launch = computeAttackLaunch(
            player,
            ball,
            attackType,
            grade,
            0,
            0,
            1.0,
            () => 0.5,
            false,
            'normal'
          );

          ball.vx = launch.vx;
          ball.vy = launch.vy;
          ball.spin = launch.spin;
          ball.straightFlightActive = canSafelyUseStraightLaserFlight(
            ball.x,
            ball.y,
            ball.vx,
            ball.vy,
            ball.radius,
            team
          );
          ball.straightFlightOrigTeam = ball.straightFlightActive ? team : null;

          let landedX = ball.x;
          for (let step = 0; step < 240; step++) {
            const res = stepBallPhysics(ball, 1 / 60, [], { enableHitContacts: false });
            if (res.hitFloor) {
              landedX = ball.x;
              break;
            }
          }

          const outPastBaseline =
            team === 'left'
              ? landedX > CONFIG.court.rightBoundX
              : landedX < CONFIG.court.leftBoundX;
          if (outPastBaseline) {
            outOfBoundsCount += 1;
          }
          totalShots += 1;
        }
      }
    }
  }

  assert.ok(totalShots >= 96, `Expected >= 96 simulated AI spikes, ran ${totalShots}`);
  assert.equal(
    outOfBoundsCount,
    0,
    `Expected 0 AI spikes sailing past baseline, but got ${outOfBoundsCount}/${totalShots}`
  );
});

test('Smart Slide capsule hitbox catches ball over sliding torso AND at forward outstretched hand', () => {
  const player = makePlayer('left', 340, CONFIG.court.floorY, true);
  player.vx = CONFIG.actions.diveLungeSpeed;
  player.lockedPose = 'dive';
  player.animLockTimer = CONFIG.actions.diveDuration;
  player.pendingActionIntent = 'dive';
  player.pendingActionTimer = CONFIG.actions.diveDuration;

  // Case 1: Ball dropping right above player's sliding torso/chest (previously a blind spot!)
  const torsoBall = createBallEntity(player.x, CONFIG.court.floorY - 46);
  torsoBall.active = true;
  torsoBall.inPlay = true;
  torsoBall.vx = -60;
  torsoBall.vy = 260;
  torsoBall.lastTouchTeam = 'right';
  const torsoRes = stepBallPhysics(torsoBall, 1 / 60, [player], { enableHitContacts: true });
  assert.equal(
    torsoRes.contactHit?.hitboxKind,
    'diveReach',
    'Slide capsule must catch ball above sliding torso'
  );

  // Case 2: Ball at forward outstretched hand reach during initial anticipation frame
  const handBall = createBallEntity(player.x + 48, CONFIG.court.floorY - 26);
  handBall.active = true;
  handBall.inPlay = true;
  handBall.vx = -80;
  handBall.vy = 240;
  handBall.lastTouchTeam = 'right';
  const handRes = stepBallPhysics(handBall, 1 / 60, [player], { enableHitContacts: true });
  assert.equal(
    handRes.contactHit?.hitboxKind,
    'diveReach',
    'Slide capsule must catch ball at forward outstretched hand'
  );
});
