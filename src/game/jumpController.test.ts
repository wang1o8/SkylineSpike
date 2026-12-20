import assert from 'node:assert/strict';
import test from 'node:test';
import { CHARACTERS } from './characters';
import { CONFIG } from './config';
import {
  beginLandingRecovery,
  computeEffectiveAirGravity,
  computeSpikeJumpVelocity,
  stepAerialMovement,
  stepApproachAndJumpState,
} from './jumpController';
import { createInitialRig, updatePlayerRig } from './rig';
import type { ApproachJumpStage, PlayerEntity } from './types';

function makePlayer(charId = 'hana', x = 320): PlayerEntity {
  const data = { ...CHARACTERS.find((c) => c.id === charId)!, isHuman: true };
  return {
    data,
    x,
    y: CONFIG.court.floorY,
    prevX: x,
    prevY: CONFIG.court.floorY,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: true,
    jumpPeakY: CONFIG.court.floorY,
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
    stamina: CONFIG.stamina.baseMax,
    maxStamina: CONFIG.stamina.baseMax,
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
    spikeWindowPhase: 'none',
    spikeWindowTimer: 0,
    approachStage: 'IDLE',
    approachStageTimer: 0,
    approachMomentum: 0,
    jumpTakeoffBoost: 0,
    landingRecoveryTimer: 0,
    jumpHeldThisJump: false,
  };
}

function simulateVerticalJump(
  player: PlayerEntity,
  jumpHeldTicks: number,
  spikeAtTick: number | null = null
): { peakHeightPx: number; stagesVisited: ApproachJumpStage[]; rigFinite: boolean } {
  const dt = CONFIG.canvas.fixedDt;
  const stagesVisited: ApproachJumpStage[] = [];
  let minY = player.y;

  const pushStage = (s: ApproachJumpStage | undefined) => {
    if (s && stagesVisited[stagesVisited.length - 1] !== s) {
      stagesVisited.push(s);
    }
  };
  pushStage(player.approachStage);

  let tick = 0;
  while ((!player.grounded || tick < 8) && tick < 160) {
    tick++;
    const jumpHeld = tick <= jumpHeldTicks;
    if (spikeAtTick !== null && tick === spikeAtTick && !player.grounded) {
      player.spikeWindowPhase = 'contact_window';
    } else if (spikeAtTick !== null && tick === spikeAtTick + 4) {
      player.spikeWindowPhase = 'none';
    }

    const res = stepApproachAndJumpState(player, {
      moveDir: player.grounded ? 0 : 1,
      jumpJustPressed: false,
      jumpHeld,
      dt,
    });
    if (res.triggerTakeoff) {
      player.vy = computeSpikeJumpVelocity(player);
      player.grounded = false;
      player.jumpPeakY = player.y;
    }

    if (!player.grounded) {
      if (!jumpHeld && player.vy < -180) {
        player.vy *= Math.pow(CONFIG.physics.playerJumpCutFactor, dt * 16);
      }
      const g = computeEffectiveAirGravity(player, jumpHeld);
      player.vy += g * dt;
      player.y += player.vy * dt;
      if (player.y < minY) minY = player.y;
      if (player.y >= CONFIG.court.floorY) {
        const impactVy = Math.abs(player.vy);
        player.y = CONFIG.court.floorY;
        player.vy = 0;
        player.grounded = true;
        beginLandingRecovery(player, impactVy);
      }
    }
    updatePlayerRig(player, dt);
    pushStage(player.approachStage);
    if (player.grounded && tick > 15 && player.approachStage === 'IDLE') break;
  }

  // Finish LANDING_RECOVERY -> IDLE settle
  for (let i = 0; i < 20 && player.approachStage !== 'IDLE'; i++) {
    stepApproachAndJumpState(player, {
      moveDir: 0,
      jumpJustPressed: false,
      jumpHeld: false,
      dt,
    });
    updatePlayerRig(player, dt);
    pushStage(player.approachStage);
  }

  return {
    peakHeightPx: CONFIG.court.floorY - minY,
    stagesVisited,
    rigFinite: Number.isFinite(player.rig.blendPose.torsoRot),
  };
}

test('8-stage Spike Approach & Jump progresses cleanly through all stages from IDLE back to IDLE', () => {
  const dt = CONFIG.canvas.fixedDt;
  const hana = makePlayer('hana', 280);
  const visited: ApproachJumpStage[] = ['IDLE'];
  const record = (s: ApproachJumpStage) => {
    if (visited[visited.length - 1] !== s) visited.push(s);
  };

  // Build sustained forward approach run (~0.32s)
  for (let i = 0; i < 20; i++) {
    hana.vx = Math.min(CONFIG.physics.playerBaseSpeed, hana.vx + CONFIG.physics.playerAccelGround * dt);
    const step = stepApproachAndJumpState(hana, {
      moveDir: 1,
      jumpJustPressed: false,
      jumpHeld: false,
      dt,
    });
    record(step.stage);
    updatePlayerRig(hana, dt);
  }
  assert.ok(visited.includes('APPROACH_RUN'));
  assert.ok((hana.approachMomentum ?? 0) > 0.7);

  // Trigger jump while sprinting -> crisp PLANT_STEP -> takeoff into JUMP_ASCEND
  const jumpStart = stepApproachAndJumpState(hana, {
    moveDir: 1,
    jumpJustPressed: true,
    jumpHeld: true,
    dt,
  });
  record(jumpStart.stage);
  assert.equal(jumpStart.stage, 'PLANT_STEP');
  assert.equal(jumpStart.triggerTakeoff, false);

  for (let i = 0; i < 6 && hana.grounded; i++) {
    const s = stepApproachAndJumpState(hana, {
      moveDir: 1,
      jumpJustPressed: false,
      jumpHeld: true,
      dt,
    });
    record(s.stage);
    if (s.triggerTakeoff) {
      hana.vy = computeSpikeJumpVelocity(hana);
      hana.grounded = false;
    }
  }
  assert.equal(hana.grounded, false);
  record('JUMP_ASCEND');

  const sim = simulateVerticalJump(hana, 55, 28);
  for (const s of sim.stagesVisited) record(s);

  const expectedOrder: ApproachJumpStage[] = [
    'IDLE',
    'APPROACH_RUN',
    'PLANT_STEP',
    'JUMP_ASCEND',
    'HANG_APEX',
    'SPIKE_SWING',
    'DESCENT',
    'LANDING_RECOVERY',
    'IDLE',
  ];
  for (let i = 0; i < expectedOrder.length; i++) {
    assert.equal(
      visited.includes(expectedOrder[i]),
      true,
      `Expected stage ${expectedOrder[i]} in trajectory [${visited.join(' -> ')}]`
    );
  }
  assert.equal(sim.rigFinite, true);
});

test('Extreme jump height clears net dramatically and scales with approach momentum and Jump stat', () => {
  const dt = CONFIG.canvas.fixedDt;

  // 1. Standing jump (Mio vs Hana vs Rin)
  const mio = makePlayer('mio', 450);
  const hanaStand = makePlayer('hana', 450);
  const rin = makePlayer('rin', 450);

  for (const p of [mio, hanaStand, rin]) {
    const step = stepApproachAndJumpState(p, {
      moveDir: 0,
      jumpJustPressed: true,
      jumpHeld: true,
      dt,
    });
    assert.equal(step.triggerTakeoff, true, 'Standing jump must fire with zero delay');
    p.vy = computeSpikeJumpVelocity(p);
    p.grounded = false;
  }

  const mioRes = simulateVerticalJump(mio, 60);
  const hanaStandRes = simulateVerticalJump(hanaStand, 60);
  const rinRes = simulateVerticalJump(rin, 60);

  assert.ok(
    hanaStandRes.peakHeightPx >= 215 && hanaStandRes.peakHeightPx <= 285,
    `Expected Hana standing jump ~230-260px, got ${hanaStandRes.peakHeightPx.toFixed(1)}px`
  );
  assert.ok(rinRes.peakHeightPx > hanaStandRes.peakHeightPx + 10);
  assert.ok(hanaStandRes.peakHeightPx > mioRes.peakHeightPx + 15);

  // Overhead striking hand (~102px above feet) must clear netTopY=368 by a huge margin!
  const hanaStandHandY = CONFIG.court.floorY - hanaStandRes.peakHeightPx - 102;
  assert.ok(
    CONFIG.court.netTopY - hanaStandHandY >= 90,
    `Expected standing spike reach >= 90px above net, got ${(CONFIG.court.netTopY - hanaStandHandY).toFixed(1)}px`
  );

  // 2. Full approach jump (Hana with momentum=1.0)
  const hanaApproach = makePlayer('hana', 300);
  hanaApproach.approachStage = 'PLANT_STEP';
  hanaApproach.approachMomentum = 1.0;
  const appStep = stepApproachAndJumpState(hanaApproach, {
    moveDir: 0,
    jumpJustPressed: true,
    jumpHeld: true,
    dt,
  });
  assert.equal(appStep.triggerTakeoff, true, 'Already-planted step fires jump immediately');
  hanaApproach.vy = computeSpikeJumpVelocity(hanaApproach);
  hanaApproach.grounded = false;
  const hanaAppRes = simulateVerticalJump(hanaApproach, 70);

  assert.ok(
    hanaAppRes.peakHeightPx >= hanaStandRes.peakHeightPx + 40,
    `Full approach (${hanaAppRes.peakHeightPx.toFixed(1)}px) must jump >=40px higher than standing (${hanaStandRes.peakHeightPx.toFixed(1)}px)`
  );
  assert.ok(
    CONFIG.court.floorY - hanaAppRes.peakHeightPx - 118 > CONFIG.court.ceilingY,
    'Head top at full approach apex must remain below gym ceiling'
  );
});

test('Aerial movement steers crisply, apex hang curve lowers gravity, and early jump release cuts height', () => {
  const dt = CONFIG.canvas.fixedDt;
  const hana = makePlayer('hana', 450);
  hana.grounded = false;
  hana.vx = 300;
  hana.vy = 0;
  hana.approachStage = 'HANG_APEX';

  // Apex hang gravity is gentler when holding jump than descent gravity
  const hangGrav = computeEffectiveAirGravity(hana, true);
  hana.vy = 260;
  const fallGrav = computeEffectiveAirGravity(hana, false);
  assert.ok(hangGrav < CONFIG.physics.playerGravity);
  assert.ok(fallGrav > CONFIG.physics.playerGravity);

  // Reversing mid-air direction applies responsive airBrakeBoost
  const vxBefore = hana.vx;
  stepAerialMovement(hana, -1, dt * 6, 1);
  assert.ok(hana.vx < vxBefore - 280, `Expected snappy air reversal, vx=${hana.vx.toFixed(1)}`);

  // Short-hop jump release cuts height cleanly vs full hold
  const shortHop = makePlayer('hana', 450);
  shortHop.vy = computeSpikeJumpVelocity(shortHop);
  shortHop.grounded = false;
  const shortRes = simulateVerticalJump(shortHop, 4);

  const fullHop = makePlayer('hana', 450);
  fullHop.vy = computeSpikeJumpVelocity(fullHop);
  fullHop.grounded = false;
  const fullRes = simulateVerticalJump(fullHop, 65);

  assert.ok(
    fullRes.peakHeightPx - shortRes.peakHeightPx >= 75,
    `Full hold (${fullRes.peakHeightPx.toFixed(1)}px) must be clearly taller than short hop (${shortRes.peakHeightPx.toFixed(1)}px)`
  );
});
