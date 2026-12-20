import assert from 'node:assert/strict';
import test from 'node:test';
import { getCharacterById } from './characters';
import { CONFIG } from './config';
import { computeSpikeJumpVelocity } from './jumpController';
import { computeSetLaunch } from './mechanics';
import {
  createBallEntity,
  formatSpeedKmh,
  metersToPx,
  pxSpeedToKmh,
  pxSpeedToMps,
  pxToMeters,
  stepBallPhysics,
} from './physics';
import { createInitialRig } from './rig';
import type { PlayerEntity, SetStyle } from './types';

function makeSetter(charId: string, x: number): PlayerEntity {
  const data = getCharacterById(charId);
  return {
    data,
    x,
    y: CONFIG.court.floorY as number,
    prevX: x,
    prevY: CONFIG.court.floorY,
    vx: 0,
    vy: 0,
    grounded: true,
    jumpPeakY: CONFIG.court.floorY,
    facing: data.team === 'left' ? 1 : -1,
    stamina: 100,
    maxStamina: 100,
    skillCooldown: 0,
    skillArmed: false,
    skillActiveTimer: 0,
    teamTempoBuffTimer: 0,
    actionCooldown: 0,
    animLockTimer: 0,
    lockedPose: null,
    jumpTime: 0,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    actionBufferTimer: 0,
    netFaultCooldown: 0,
    walkCycle: 0,
    spikePhase: 'none',
    spikePhaseTimer: 0,
    spikeWindowPhase: 'none',
    spikeWindowTimer: 0,
    spikeContactApplied: false,
    spikeDesiredAttackType: null,
    spikeVariant: null,
    spikeInputLocked: false,
    spikeDirHoldNorm: 0,
    spikeForcedGrade: null,
    actionAnimKind: 'none',
    actionAnimPhase: 'none',
    actionAnimTimer: 0,
    activeAttackType: null,
    blockingActiveTimer: 0,
    aiState: 'Set',
    aiDuty: 'SETTER',
    aiAssigned: true,
    aiTargetX: x,
    aiReactionTimer: 0,
    aiShouldJump: false,
    aiJumpDelay: 0,
    aiPlannedAttack: 'open',
    aiPlannedSet: 'open',
    aiSepBias: 0,
    rig: createInitialRig(0),
    approachStage: 'IDLE',
    approachStageTimer: 0,
    approachMomentum: 0,
    jumpTakeoffBoost: 0,
    landingRecoveryTimer: 0,
    jumpHeldThisJump: false,
  };
}

function simulateSetArc(
  setter: PlayerEntity,
  style: SetStyle,
  aimX: number,
  aimY: number,
  targetX: number | null = null
): { minBallY: number; landX: number; crossedNet: boolean; apexTimeSec: number; totalFlightSec: number } {
  const dir = setter.data.team === 'left' ? 1 : -1;
  const ball = createBallEntity(setter.x + dir * 10, CONFIG.court.floorY - 96);
  ball.active = true;
  ball.inPlay = true;

  const launch = computeSetLaunch(setter, ball, style, false, targetX, aimX, aimY);
  ball.vx = launch.vx;
  ball.vy = launch.vy;
  ball.spin = launch.spin;

  const dt = CONFIG.canvas.fixedDt;
  let minBallY = ball.y;
  let apexTimeSec = 0;
  let crossedNet = false;
  let steps = 0;

  for (let i = 1; i <= 180; i++) {
    steps = i;
    const res = stepBallPhysics(ball, dt);
    if (ball.y < minBallY) {
      minBallY = ball.y;
      apexTimeSec = i * dt;
    }
    if ((dir === 1 && ball.x >= CONFIG.court.netX) || (dir === -1 && ball.x <= CONFIG.court.netX)) {
      crossedNet = true;
    }
    if (res.hitFloor) break;
  }

  return {
    minBallY,
    landX: ball.x,
    crossedNet,
    apexTimeSec,
    totalFlightSec: steps * dt,
  };
}

test('pxPerMeter and speed unit conversions stay exact and consistent across court dimensions', () => {
  const attackLineMeters = pxToMeters(CONFIG.court.attackLineOffset);
  assert.ok(Math.abs(attackLineMeters - 3.0) < 1e-6, `Expected 3.0m attack line, got ${attackLineMeters}`);

  const fullCourtPx = CONFIG.court.rightBoundX - CONFIG.court.leftBoundX;
  const fullCourtMeters = pxToMeters(fullCourtPx);
  assert.ok(Math.abs(fullCourtMeters - 18.0) < 1e-6, `Expected 18.0m court, got ${fullCourtMeters}`);

  assert.ok(Math.abs(metersToPx(4.5) - 4.5 * CONFIG.units.pxPerMeter) < 1e-6);

  for (const pxPerSec of [370, 685, 1020, 1420]) {
    const mps = pxSpeedToMps(pxPerSec);
    const kmh = pxSpeedToKmh(pxPerSec);
    assert.ok(mps > 0 && kmh > 0);
    assert.ok(Math.abs(kmh - mps * 3.6) < 1e-6, 'km/h must strictly equal m/s * 3.6');
  }

  assert.equal(pxSpeedToMps(-50), 0);
  assert.equal(pxSpeedToKmh(Number.NaN), 0);
  assert.equal(pxToMeters(Number.POSITIVE_INFINITY), 0);
  assert.match(formatSpeedKmh(1000), /^\d+ km\/h$/);
});

test('Set profiles differentiate High Open, Pipe, Fast, and Low Quick arcs while staying on setter side', () => {
  const mio = makeSetter('mio', CONFIG.court.netX - 150);
  const yuki = makeSetter('yuki', CONFIG.court.netX + 150);

  const openHigh = simulateSetArc(mio, 'open', 0, -1, CONFIG.court.netX - 135);
  const openStd = simulateSetArc(mio, 'open', 0, 0, CONFIG.court.netX - 135);
  const pipeArc = simulateSetArc(mio, 'pipe', 0, 0, CONFIG.court.netX - 235);
  const fastArc = simulateSetArc(mio, 'fast', 0, 0, CONFIG.court.netX - 135);
  const quickArc = simulateSetArc(mio, 'quick', 0, 0, CONFIG.court.netX - 78);

  // Lower canvas Y = higher physical apex in the gym
  assert.ok(
    openHigh.minBallY < openStd.minBallY - 12,
    `W High Set (${openHigh.minBallY.toFixed(1)}) must peak higher than standard Open (${openStd.minBallY.toFixed(1)})`
  );
  assert.ok(
    openStd.minBallY < pipeArc.minBallY,
    `Open (${openStd.minBallY.toFixed(1)}) must peak higher than Pipe (${pipeArc.minBallY.toFixed(1)})`
  );
  assert.ok(
    pipeArc.minBallY < fastArc.minBallY,
    `Pipe (${pipeArc.minBallY.toFixed(1)}) must peak higher than Fast (${fastArc.minBallY.toFixed(1)})`
  );
  assert.ok(
    fastArc.minBallY < quickArc.minBallY,
    `Fast (${fastArc.minBallY.toFixed(1)}) must peak higher than Quick (${quickArc.minBallY.toFixed(1)})`
  );

  for (const [label, arc] of [
    ['openHigh', openHigh],
    ['openStd', openStd],
    ['pipe', pipeArc],
    ['fast', fastArc],
    ['quick', quickArc],
  ] as const) {
    assert.equal(arc.crossedNet, false, `${label} must stay on left court before landing`);
    assert.ok(arc.landX < CONFIG.court.netX - 12, `${label} landed too close/past net: ${arc.landX}`);
  }

  // Verify symmetric right-side team sets stay cleanly on right half
  const yukiHigh = simulateSetArc(yuki, 'open', 0, -1, CONFIG.court.netX + 135);
  const yukiQuick = simulateSetArc(yuki, 'quick', 0, 0, CONFIG.court.netX + 78);
  assert.equal(yukiHigh.crossedNet, false);
  assert.equal(yukiQuick.crossedNet, false);
  assert.ok(yukiHigh.minBallY < yukiQuick.minBallY);
});

test('Elevated Open and Pipe sets align cleanly with Phase 4 extreme jump reach', () => {
  const mio = makeSetter('mio', CONFIG.court.netX - 150);
  const hana = makeSetter('hana', CONFIG.court.netX - 140);
  hana.approachMomentum = 0.9;
  const takeoffVy = computeSpikeJumpVelocity(hana);

  // Estimate Hana's Phase 4 apex foot Y and striking hand Y
  let y: number = CONFIG.court.floorY;
  let vy = takeoffVy;
  let minFootY: number = y;
  const dt = CONFIG.canvas.fixedDt;
  for (let i = 0; i < 90; i++) {
    const g =
      Math.abs(vy) <= CONFIG.jump.hangApexVyThreshold
        ? CONFIG.physics.playerGravity * CONFIG.jump.apexGravityScale
        : vy > CONFIG.jump.hangApexVyThreshold
          ? CONFIG.physics.playerGravity * CONFIG.jump.descentGravityScale
          : CONFIG.physics.playerGravity;
    vy += g * dt;
    y += vy * dt;
    if (y < minFootY) minFootY = y;
    if (y >= CONFIG.court.floorY) break;
  }
  const apexHandY = minFootY - CONFIG.spikeWindow.handTopOffset;

  const openArc = simulateSetArc(mio, 'open', 0, 0, CONFIG.court.netX - 135);
  // Ball apex should sit slightly above or level with striking hand so spiker catches it at HANG_APEX!
  assert.ok(
    openArc.minBallY <= apexHandY + 10 && openArc.minBallY >= CONFIG.setHeightControl.minSafeApexY,
    `Open set apex (${openArc.minBallY.toFixed(1)}) should clear/align with extreme jump hand (${apexHandY.toFixed(1)})`
  );
});
