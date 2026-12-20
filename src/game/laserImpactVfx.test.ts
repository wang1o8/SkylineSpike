import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { CONFIG } from './config';
import { LEFT_TEAM_CHARACTERS as LEFT_TEAM } from './characters';
import { createBallEntity, pxSpeedToKmh, stepBallPhysics } from './physics';
import { evaluateContactPointSpike } from './mechanics';
import { createInitialRig } from './rig';
import type { CharacterData, PlayerEntity } from './types';

function makePlayer(char: CharacterData, x: number, y: number): PlayerEntity {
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

test('Realistic The Spike km/h scale (arcadeSpeedScale = 1.6): normal 90-115, heavy 125-145, super ceiling ~190-210', () => {
  assert.equal(CONFIG.units.arcadeSpeedScale, 1.6);

  const normalLow = pxSpeedToKmh(920);
  const normalHigh = pxSpeedToKmh(1160);
  const heavyLow = pxSpeedToKmh(1280);
  const heavyHigh = pxSpeedToKmh(1480);
  const superCeiling = pxSpeedToKmh(2040);

  assert.ok(normalLow >= 88 && normalLow <= 96, `Expected ~90 km/h, got ${normalLow}`);
  assert.ok(normalHigh >= 110 && normalHigh <= 118, `Expected ~114 km/h, got ${normalHigh}`);
  assert.ok(heavyLow >= 122 && heavyLow <= 130, `Expected ~126 km/h, got ${heavyLow}`);
  assert.ok(heavyHigh >= 142 && heavyHigh <= 150, `Expected ~145 km/h, got ${heavyHigh}`);
  assert.ok(superCeiling >= 190 && superCeiling <= 210, `Expected ~200 km/h ceiling, got ${superCeiling}`);
});

test('Laser-Line flight keeps straight dive across net into 3m floor with ultra-low drag and steep 45-62 deg angle', () => {
  const spiker = makePlayer(LEFT_TEAM[0], CONFIG.court.netX - 82, CONFIG.court.floorY - 196);
  spiker.grounded = false;
  spiker.jumpChargePeakBoom = true;

  // High Boom Jump apex in front of forehead -> steep laser slam (>= 45 deg)
  const apexBall = createBallEntity(spiker.x + 28, CONFIG.court.netTopY - 88);
  const evalRes = evaluateContactPointSpike(spiker, apexBall, 'open', 'PERFECT', 0, 0, 'normal');
  assert.equal(evalRes.zone, 'SWEET_FRONT');
  assert.ok(
    evalRes.angleDeg >= 45 && evalRes.angleDeg <= 62,
    `Expected steep laser angle 45°-62° on Boom Jump SWEET_FRONT, got ${evalRes.angleDeg.toFixed(1)}°`
  );

  // Laser straightFlightActive persists across netX + 18 all the way down toward opponent floor!
  const laserBall = createBallEntity(CONFIG.court.netX - 45, CONFIG.court.netTopY - 82);
  laserBall.active = true;
  laserBall.inPlay = true;
  laserBall.straightFlightActive = true;
  laserBall.straightFlightOrigTeam = 'left';
  laserBall.vx = 980;
  laserBall.vy = 980; // 45 deg steep dive

  for (let i = 0; i < 10; i++) {
    stepBallPhysics(laserBall, 1 / 60);
  }
  assert.ok(laserBall.x > CONFIG.court.netX + 60, 'Laser ball should cross well past net');
  assert.equal(laserBall.straightFlightActive, true, 'Laser flight must stay straight past netX + 18');
  const ratio = Math.abs(laserBall.vy / laserBall.vx);
  assert.ok(
    Math.abs(ratio - 1.0) < 0.05,
    `Expected laser trajectory angle to stay straight (vy/vx ~ 1.0), got ${ratio.toFixed(3)}`
  );
});

test('Floor bounce restitution >= 0.85 for crisp V-bounce and zero ctx.shadowBlur / ctx.filter in hot render paths', () => {
  assert.ok(
    CONFIG.physics.ballFloorBounceRestitution >= 0.85,
    `Expected ballFloorBounceRestitution >= 0.85, got ${CONFIG.physics.ballFloorBounceRestitution}`
  );

  const engineSrc = fs.readFileSync(path.join(process.cwd(), 'src/game/engine.ts'), 'utf8');
  assert.equal(
    /\.shadowBlur\s*=/.test(engineSrc),
    false,
    'engine.ts hot render loop must never assign ctx.shadowBlur'
  );
  assert.equal(
    /ctx\.filter\s*=/.test(engineSrc),
    false,
    'engine.ts hot render loop must never assign expensive ctx.filter'
  );
});
