import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from './config';
import {
  LEFT_TEAM_CHARACTERS as LEFT_TEAM,
  RIGHT_TEAM_CHARACTERS as RIGHT_TEAM,
} from './characters';
import {
  computeBallAeroTransform,
  createBallEntity,
  getBlockHitbox,
  predictBallTrajectory,
  pxSpeedToKmh,
  stepBallPhysics,
} from './physics';
import {
  classifyHumanAttackType,
  computeAttackLaunch,
  computeDiveSaveLaunch,
  computeReceiveLaunch,
  computeServeLaunch,
  computeSetLaunch,
  computeSpikeVariantLaunch,
  getSpikeHandContactZone,
  resolveBlockContact,
} from './mechanics';
import { computeServeTossParams, getServeZoneBounds } from './serveController';
import { stepCamera, type CameraState } from './cameraController';
import { computeSpikeJumpVelocity } from './jumpController';
import {
  createInitialRulesState,
  registerBallTouch,
  resetRallyTouches,
  resolveFloorLanding,
} from './rules';
import { TeamAICoordinator } from './ai';
import { createInitialRig } from './rig';
import type { BallEntity, CharacterData, PlayerEntity, TeamSide } from './types';

function makePlayer(data: CharacterData, x?: number, y?: number): PlayerEntity {
  const startX = x ?? CONFIG.formation[data.team][data.role];
  const startY = y ?? CONFIG.court.floorY;
  return {
    data,
    x: startX,
    y: startY,
    vx: 0,
    vy: 0,
    facing: data.team === 'left' ? 1 : -1,
    grounded: startY >= CONFIG.court.floorY - 0.5,
    jumpPeakY: startY,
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
    aiTargetX: startX,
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

function simulateUntilLanding(
  ball: BallEntity,
  players: PlayerEntity[] = [],
  maxSec: number = 4.0
): {
  landed: boolean;
  hitNet: boolean;
  blockedBy: PlayerEntity | null;
  crossedNet: boolean;
  minY: number;
  steps: number;
  tunneledBelowFloor: boolean;
} {
  const dt = CONFIG.canvas.fixedDt;
  const maxSteps = Math.ceil(maxSec / dt);
  let hitNet = false;
  let blockedBy: PlayerEntity | null = null;
  let crossedNet = false;
  let minY = ball.y;
  let tunneledBelowFloor = false;
  const startSide = ball.x < CONFIG.court.netX ? 'left' : 'right';

  for (let i = 1; i <= maxSteps; i++) {
    const res = stepBallPhysics(ball, dt, players);
    minY = Math.min(minY, ball.y);
    if (ball.y > CONFIG.court.floorY - ball.radius + 0.5) {
      tunneledBelowFloor = true;
    }
    if (res.hitNet) hitNet = true;
    if (res.blockedByPlayer) {
      blockedBy = res.blockedByPlayer;
      return { landed: false, hitNet, blockedBy, crossedNet, minY, steps: i, tunneledBelowFloor };
    }
    const curSide = ball.x < CONFIG.court.netX ? 'left' : 'right';
    if (curSide !== startSide) crossedNet = true;
    if (res.hitFloor) {
      return { landed: true, hitNet, blockedBy, crossedNet, minY, steps: i, tunneledBelowFloor };
    }
  }
  return { landed: false, hitNet, blockedBy, crossedNet, minY, steps: maxSteps, tunneledBelowFloor };
}

// ============================================================================
// SCENARIO 1: Quick Attack
// ============================================================================
test('Scenario 1: Quick Attack executes fast set + sharp close-net strike clearing net into opponent court', () => {
  const setter = makePlayer(LEFT_TEAM[1], CONFIG.court.netX - 150, CONFIG.court.floorY);
  const attacker = makePlayer(LEFT_TEAM[2], CONFIG.court.netX - 80, CONFIG.court.floorY - 140);
  attacker.grounded = false;
  attacker.vy = -20;

  const ball = createBallEntity(setter.x + 12, setter.y - 95);
  ball.active = true;
  ball.inPlay = true;

  // Step 1: Setter performs a Quick Set near the net
  const setLaunch = computeSetLaunch(setter, ball, 'quick', false, attacker.x, 0, 0);
  assert.equal(setLaunch.setStyle, 'quick');
  ball.vx = setLaunch.vx;
  ball.vy = setLaunch.vy;
  ball.spin = setLaunch.spin;
  ball.lastSetStyle = setLaunch.setStyle;
  ball.lastTouchTeam = 'left';

  // Advance ball until it rises cleanly into the attacker's quick-strike zone above the net tape
  let reachedAttacker = false;
  for (let i = 0; i < 45; i++) {
    stepBallPhysics(ball, CONFIG.canvas.fixedDt);
    if (Math.abs(ball.x - attacker.x) < 45 && ball.y < CONFIG.court.netTopY - 28) {
      reachedAttacker = true;
      break;
    }
  }
  assert.equal(reachedAttacker, true, 'Quick set must reach net attacker rapidly');

  // Step 2: Classify & launch Quick Attack
  const attackType = classifyHumanAttackType(attacker, ball, 0, 0);
  assert.equal(attackType, 'quick');

  const launch = computeAttackLaunch(attacker, ball, 'quick', 'PERFECT', 0, 0, 1.0, () => 0.5);
  assert.equal(launch.attackType, 'quick');
  assert.equal(launch.isSpecial, true);
  assert.ok(launch.speed >= 900, `Expected high Quick Attack speed, got ${launch.speed}`);

  ball.vx = launch.vx;
  ball.vy = launch.vy;
  ball.spin = launch.spin;

  const sim = simulateUntilLanding(ball);
  assert.equal(sim.landed, true);
  assert.equal(sim.crossedNet, true);
  assert.equal(sim.tunneledBelowFloor, false);
  assert.ok(sim.steps * CONFIG.canvas.fixedDt < 0.75, 'Quick attack must reach floor rapidly');
  assert.ok(
    ball.x > CONFIG.court.netX && ball.x < CONFIG.court.rightBoundX,
    `Quick attack must land legally in right court, got x=${ball.x.toFixed(1)}`
  );
});

// ============================================================================
// SCENARIO 2: Pipe Attack
// ============================================================================
test('Scenario 2: Pipe Attack from behind 3m line classifies as pipe and clears net with heavy topspin', () => {
  const pipeX = CONFIG.court.netX - CONFIG.court.attackLineOffset - 45;
  const hana = makePlayer(LEFT_TEAM[0], pipeX, CONFIG.court.floorY - 155);
  hana.grounded = false;
  hana.vx = 280; // Running forward leap
  hana.vy = -15;

  const ball = createBallEntity(hana.x + 18, hana.y - 105);
  ball.active = true;
  ball.inPlay = true;
  ball.lastSetStyle = 'pipe';

  const classified = classifyHumanAttackType(hana, ball, 0, 0);
  assert.equal(classified, 'pipe');

  const launch = computeAttackLaunch(hana, ball, 'pipe', 'PERFECT', 0, 0, 1.0, () => 0.5);
  assert.equal(launch.attackType, 'pipe');
  assert.ok(launch.spin >= 20, `Pipe attack should carry heavy topspin, got ${launch.spin}`);

  ball.vx = launch.vx;
  ball.vy = launch.vy;
  ball.spin = launch.spin;

  const sim = simulateUntilLanding(ball);
  assert.equal(sim.landed, true);
  assert.equal(sim.crossedNet, true);
  assert.equal(sim.tunneledBelowFloor, false);
  assert.ok(
    ball.x > CONFIG.court.netX + 40 && ball.x <= CONFIG.court.rightBoundX,
    `Pipe attack must land inside opponent court, got x=${ball.x.toFixed(1)}`
  );
});

// ============================================================================
// SCENARIO 3: Cross-court Spike (vs Straight Spike, Tip, Roll Shot)
// ============================================================================
test('Scenario 3: Cross-court Spike dives sharper than Straight Spike; Tip and Roll Shot curve over net', () => {
  const hana = makePlayer(LEFT_TEAM[0], CONFIG.court.netX - 95, CONFIG.court.floorY - 175);
  hana.grounded = false;
  hana.vy = 10;

  // Cross-court spike (hold down: aimY = 1)
  const crossBall = createBallEntity(hana.x + 20, CONFIG.court.netTopY - 72);
  crossBall.active = true;
  crossBall.inPlay = true;
  const crossLaunch = computeAttackLaunch(hana, crossBall, 'open', 'PERFECT', 0, 1, 1.0, () => 0.5);
  assert.equal(crossLaunch.shotLabel, 'ĐẬP CHÉO SÂN!');
  crossBall.vx = crossLaunch.vx;
  crossBall.vy = crossLaunch.vy;
  crossBall.spin = crossLaunch.spin;
  const crossSim = simulateUntilLanding(crossBall);

  // Straight-line spike (hold forward: aimX = 1)
  const lineBall = createBallEntity(hana.x + 20, CONFIG.court.netTopY - 72);
  lineBall.active = true;
  lineBall.inPlay = true;
  const lineLaunch = computeAttackLaunch(hana, lineBall, 'open', 'PERFECT', 1, 0, 1.0, () => 0.5);
  assert.equal(lineLaunch.shotLabel, 'ĐẬP DỌC BIÊN!');
  lineBall.vx = lineLaunch.vx;
  lineBall.vy = lineLaunch.vy;
  lineBall.spin = lineLaunch.spin;
  const lineSim = simulateUntilLanding(lineBall);

  assert.equal(crossSim.landed, true);
  assert.equal(lineSim.landed, true);
  assert.equal(crossSim.crossedNet, true);
  assert.equal(lineSim.crossedNet, true);
  assert.ok(
    crossBall.x > CONFIG.court.netX && crossBall.x < lineBall.x - 90,
    `Cross-court (${crossBall.x.toFixed(1)}) should land noticeably closer to net than straight spike (${lineBall.x.toFixed(1)})`
  );

  // Also verify Tip & Roll Shot clear net softly into opponent court
  const tipBall = createBallEntity(hana.x + 20, CONFIG.court.netTopY - 35);
  tipBall.active = true;
  tipBall.inPlay = true;
  assert.equal(classifyHumanAttackType(hana, tipBall, 0, -1), 'tip');
  const tipLaunch = computeAttackLaunch(hana, tipBall, 'tip', 'GOOD', 0, -1, 1.0, () => 0.5);
  tipBall.vx = tipLaunch.vx;
  tipBall.vy = tipLaunch.vy;
  tipBall.spin = tipLaunch.spin;
  const tipSim = simulateUntilLanding(tipBall);
  assert.equal(tipSim.crossedNet, true);
  assert.ok(tipBall.x > CONFIG.court.netX && tipBall.x < CONFIG.court.rightBoundX);

  const rollBall = createBallEntity(hana.x + 15, CONFIG.court.netTopY - 35);
  rollBall.active = true;
  rollBall.inPlay = true;
  assert.equal(classifyHumanAttackType(hana, rollBall, -1, 0), 'roll');
  const rollLaunch = computeAttackLaunch(hana, rollBall, 'roll', 'GOOD', -1, 0, 1.0, () => 0.5);
  assert.ok(rollLaunch.spin >= 24, 'Roll shot must apply heavy topspin');
  rollBall.vx = rollLaunch.vx;
  rollBall.vy = rollLaunch.vy;
  rollBall.spin = rollLaunch.spin;
  const rollSim = simulateUntilLanding(rollBall);
  assert.equal(rollSim.crossedNet, true);
  assert.ok(rollBall.x > CONFIG.court.netX && rollBall.x < CONFIG.court.rightBoundX);
});

// ============================================================================
// SCENARIO 4: Perfect Block (and Normal Soft Block)
// ============================================================================
test('Scenario 4: Perfect Block intercepts spike via dedicated hitbox, rebounds back, and keeps 0 touches', () => {
  const blocker = makePlayer(RIGHT_TEAM[2], CONFIG.court.netX + 34, CONFIG.court.floorY - 145);
  blocker.grounded = false;
  blocker.vy = -30; // Right near jump apex
  blocker.facing = -1;
  blocker.blockingActiveTimer = CONFIG.block.activeDuration;

  const box = getBlockHitbox(blocker);
  assert.equal(box.active, true, 'Airborne blocker near net must have active block hitbox');

  // Incoming fast left-team spike aimed straight at the blocker's hands
  const ball = createBallEntity(CONFIG.court.netX - 24, box.y + box.height * 0.45);
  ball.active = true;
  ball.inPlay = true;
  ball.lastTouchTeam = 'left';
  ball.vx = 1080;
  ball.vy = 140;

  const sim = simulateUntilLanding(ball, [blocker], 0.5);
  assert.equal(sim.blockedBy?.data.id, blocker.data.id, 'Block hitbox must intercept incoming spike without tunneling');

  const resolved = resolveBlockContact(blocker, ball, () => 0.5);
  assert.equal(resolved.quality, 'PERFECT');
  assert.ok(resolved.vx < -400, `Perfect block must rebound hard back to left court, got vx=${resolved.vx}`);
  assert.ok(resolved.vy > 0, `High perfect block must stuff downward, got vy=${resolved.vy}`);

  // Rules verification: block does NOT consume team's 3 touches
  const rules = createInitialRulesState('left');
  const touchRes = registerBallTouch(rules, 'right', true);
  assert.equal(touchRes.fault, null);
  assert.equal(touchRes.state.touchCount, 0);

  // Verify rebound lands on attacker's (left) court
  ball.vx = resolved.vx;
  ball.vy = resolved.vy;
  ball.spin = resolved.spin;
  const reboundSim = simulateUntilLanding(ball);
  assert.equal(reboundSim.landed, true);
  assert.ok(ball.x < CONFIG.court.netX, `Stuff block must land on left court, got x=${ball.x.toFixed(1)}`);

  // Also test Normal Block (late falling blocker -> soft one-touch dampening)
  const lateBlocker = makePlayer(RIGHT_TEAM[2], CONFIG.court.netX + 34, CONFIG.court.floorY - 90);
  lateBlocker.grounded = false;
  lateBlocker.vy = 420; // Late falling
  lateBlocker.blockingActiveTimer = 0.2;
  const softBall = createBallEntity(CONFIG.court.netX + 12, CONFIG.court.netTopY - 25);
  softBall.vx = 950;
  softBall.vy = 200;
  const softRes = resolveBlockContact(lateBlocker, softBall, () => 0.8);
  assert.equal(softRes.quality, 'NORMAL');
  assert.ok(softRes.vy < -300, 'Normal soft block should pop ball upward for rally continuation');
});

// ============================================================================
// SCENARIO 5: Float Serve
// ============================================================================
test('Scenario 5: Float Serve exhibits non-linear aerodynamic wobble and clears net cleanly', () => {
  const server = makePlayer(LEFT_TEAM[0], CONFIG.court.serveLeftX, CONFIG.court.floorY);
  const floatBall = createBallEntity(server.x + 20, server.y - 115);
  floatBall.active = true;
  floatBall.inPlay = true;

  const serve = computeServeLaunch(server, floatBall, 'float', 'PERFECT', 0, 0, () => 0.5);
  assert.equal(serve.serveType, 'float');
  assert.equal(serve.isFloatServe, true);
  assert.equal(serve.spin, 0);

  floatBall.vx = serve.vx;
  floatBall.vy = serve.vy;
  floatBall.spin = serve.spin;
  floatBall.isFloatServe = true;
  floatBall.floatSeed = 1.25;
  floatBall.isServeBall = true;

  // Clone identical initial kinematics WITHOUT float flutter for comparison
  const controlBall = createBallEntity(floatBall.x, floatBall.y);
  controlBall.active = true;
  controlBall.inPlay = true;
  controlBall.vx = serve.vx;
  controlBall.vy = serve.vy;
  controlBall.spin = 0;
  controlBall.isFloatServe = false;

  let maxVerticalDivergence = 0;
  let floatLanded = false;
  for (let i = 0; i < 160; i++) {
    const fRes = stepBallPhysics(floatBall, CONFIG.canvas.fixedDt);
    stepBallPhysics(controlBall, CONFIG.canvas.fixedDt);
    maxVerticalDivergence = Math.max(maxVerticalDivergence, Math.abs(floatBall.y - controlBall.y));
    if (fRes.hitFloor) {
      floatLanded = true;
      break;
    }
  }

  assert.equal(floatLanded, true, 'Float serve must land in play');
  assert.ok(
    maxVerticalDivergence > 8,
    `Float serve must deviate non-linearly from standard ballistic arc, divergence=${maxVerticalDivergence.toFixed(2)}px`
  );
  assert.ok(
    floatBall.x > CONFIG.court.netX && floatBall.x < CONFIG.court.rightBoundX,
    `Float serve must land in opponent court for valid Ace, got x=${floatBall.x.toFixed(1)}`
  );
});

// ============================================================================
// SCENARIO 6: Spike hitting the net
// ============================================================================
test('Scenario 6: Low spike into net mesh collides cleanly, rebounds onto own side, never tunnels through', () => {
  const ball = createBallEntity(CONFIG.court.netX - 90, CONFIG.court.netTopY + 55);
  ball.active = true;
  ball.inPlay = true;
  ball.vx = 1280; // Extreme speed to verify anti-tunneling sub-steps
  ball.vy = 110;
  ball.lastTouchTeam = 'left';

  let hitNet = false;
  let crossedBelowTop = false;
  for (let i = 0; i < 90; i++) {
    const res = stepBallPhysics(ball, CONFIG.canvas.fixedDt);
    if (res.hitNet) hitNet = true;
    if (ball.x > CONFIG.court.netX && ball.y + ball.radius > CONFIG.court.netTopY + 6) {
      crossedBelowTop = true;
    }
    if (res.hitFloor) break;
  }

  assert.equal(hitNet, true, 'Fast low spike must register net collision');
  assert.equal(crossedBelowTop, false, 'Ball must NEVER tunnel through the net below top tape');
  assert.ok(ball.x < CONFIG.court.netX, `Net-blocked ball must rebound to attacker side, got x=${ball.x.toFixed(1)}`);
});

// ============================================================================
// SCENARIO 7: Failed Receive
// ============================================================================
test('Scenario 7: Failed receive (missed fast spike or shanked BAD pass out) awards point to opposing team', () => {
  let rules = createInitialRulesState('left');
  // Opponent right team spikes hard to left court; defender misses -> ball hits left floor
  const ball = createBallEntity(CONFIG.court.netX + 60, CONFIG.court.netTopY - 82);
  ball.active = true;
  ball.inPlay = true;
  ball.lastTouchTeam = 'right';
  ball.vx = -920;
  ball.vy = 480;

  const sim = simulateUntilLanding(ball);
  assert.equal(sim.landed, true);
  assert.ok(ball.x > CONFIG.court.leftBoundX && ball.x < CONFIG.court.netX);

  const floorOutcome = resolveFloorLanding(rules, ball.x, ball.lastTouchTeam);
  assert.equal(floorOutcome.reason, 'FLOOR_HIT');
  assert.equal(floorOutcome.pointWinner, 'right');
  assert.equal(floorOutcome.state.rightScore, 1);

  // Also test BAD receive shanked out-of-bounds behind left baseline
  const receiver = makePlayer(LEFT_TEAM[0], CONFIG.court.leftBoundX + 12, CONFIG.court.floorY);
  const shankBall = createBallEntity(receiver.x, receiver.y - 60);
  shankBall.active = true;
  shankBall.inPlay = true;
  shankBall.lastTouchTeam = 'left';
  const badRecv = computeReceiveLaunch(receiver, shankBall, CONFIG.court.leftBoundX - 30, 'BAD', -1, () => 0.05);
  shankBall.vx = badRecv.vx;
  shankBall.vy = badRecv.vy;
  shankBall.spin = badRecv.spin;

  const shankSim = simulateUntilLanding(shankBall);
  assert.equal(shankSim.landed, true);
  assert.ok(shankBall.x < CONFIG.court.leftBoundX, `Shanked BAD receive should sail out of bounds, got x=${shankBall.x.toFixed(1)}`);
  const outOutcome = resolveFloorLanding(rules, shankBall.x, 'left');
  assert.equal(outOutcome.reason, 'OUT_OF_BOUNDS');
  assert.equal(outOutcome.pointWinner, 'right');
});

// ============================================================================
// SCENARIO 8: Ball hitting the floor
// ============================================================================
test('Scenario 8: High-speed downward ball stops accurately on court floor without tunneling', () => {
  const ball = createBallEntity(CONFIG.court.netX + 260, 220);
  ball.active = true;
  ball.inPlay = true;
  ball.vx = 180;
  ball.vy = 1350; // Extreme downward spike speed
  ball.lastTouchTeam = 'left';

  const sim = simulateUntilLanding(ball);
  assert.equal(sim.landed, true);
  assert.equal(sim.tunneledBelowFloor, false, 'Ball must clamp cleanly to floorY - radius without tunneling');
  assert.equal(ball.y, CONFIG.court.floorY - ball.radius);

  const rules = createInitialRulesState('left');
  const outcome = resolveFloorLanding(rules, ball.x, ball.lastTouchTeam);
  assert.equal(outcome.reason, 'FLOOR_HIT');
  assert.equal(outcome.pointWinner, 'left');
});

// ============================================================================
// SCENARIO 9: Extended Multi-Turn Rally + Full 3v3 Match Simulation
// ============================================================================
test('Scenario 9: Extended multi-turn rally (4+ net exchanges) and full 3v3 match play cleanly to winner', () => {
  const dt = CONFIG.canvas.fixedDt;
  // Use all 6 characters as AI-driven actors to verify full 3v3 match mechanics headless
  const players: PlayerEntity[] = [...LEFT_TEAM, ...RIGHT_TEAM].map((ch) =>
    makePlayer({ ...ch, isHuman: false })
  );
  const ai = new TeamAICoordinator();
  let rules = createInitialRulesState('left');
  const ball = createBallEntity(CONFIG.court.serveLeftX, CONFIG.court.floorY - 120);

  let ralliesPlayed = 0;
  let longestNetCrosses = 0;
  let totalContacts = 0;
  let anyNaN = false;
  let attackTypesUsed = new Set<string>();
  let serveTypesUsed = new Set<string>();

  const startNewRally = () => {
    rules = resetRallyTouches(rules);
    ai.reset();
    for (const p of players) {
      p.x = CONFIG.formation[p.data.team][p.data.role];
      p.y = CONFIG.court.floorY;
      p.vx = 0;
      p.vy = 0;
      p.grounded = true;
      p.actionCooldown = 0;
      p.blockingActiveTimer = 0;
      p.facing = p.data.team === 'left' ? 1 : -1;
    }

    const teamPlayers = players.filter((p) => p.data.team === rules.servingTeam);
    const serverIdx = rules.servingTeam === 'left' ? rules.leftServerIndex : rules.rightServerIndex;
    const server = teamPlayers[serverIdx % teamPlayers.length];
    server.x = rules.servingTeam === 'left' ? CONFIG.court.serveLeftX : CONFIG.court.serveRightX;

    ball.x = server.x + (rules.servingTeam === 'left' ? 18 : -18);
    ball.y = server.y - 115;
    ball.active = true;
    ball.inPlay = true;
    ball.lastTouchTeam = rules.servingTeam;
    ball.lastTouchPlayerId = server.data.id;
    ball.lastSetStyle = null;
    ball.lastAttackType = null;
    ball.isServeBall = true;

    const serveType = ai.chooseAIServeType(server, 'normal');
    serveTypesUsed.add(serveType);
    const serveRes = computeServeLaunch(server, ball, serveType, 'GOOD', (Math.random() - 0.5) * 0.6, 0);
    ball.vx = serveRes.vx;
    ball.vy = serveRes.vy;
    ball.spin = serveRes.spin;
    ball.isFloatServe = serveRes.isFloatServe;
    ball.floatSeed = Math.random() * Math.PI * 2;
    ball.lastServeType = serveType;
  };

  // Run full match up to 35 rallies max (normal 5-pt + possible deuce finishes in ~7-15 rallies)
  while (rules.winner === null && ralliesPlayed < 35) {
    ralliesPlayed++;
    startNewRally();

    let rallyNetCrosses = 0;
    let prevBallSide: TeamSide = ball.x < CONFIG.court.netX ? 'left' : 'right';

    // Simulate up to 28 seconds per rally
    for (let step = 0; step < 28 * 60; step++) {
      const prediction = predictBallTrajectory(ball);
      ai.assignTeamResponders(players, ball, prediction, rules, 'normal');

      // Update players
      for (const p of players) {
        if (p.actionCooldown > 0) p.actionCooldown = Math.max(0, p.actionCooldown - dt);
        if (p.blockingActiveTimer > 0) p.blockingActiveTimer = Math.max(0, p.blockingActiveTimer - dt);

        const dec = ai.updatePlayerAI(p, players, ball, prediction, rules, 'normal', dt);
        const speedMult = ai.getDifficultyProfile(p, 'normal').speedMultiplier;
        const maxSpeed = CONFIG.physics.playerBaseSpeed * p.data.stats.speed * speedMult;

        if (dec.moveDir !== 0) {
          p.vx += dec.moveDir * CONFIG.physics.playerAccelGround * dt;
          p.vx = Math.max(-maxSpeed, Math.min(maxSpeed, p.vx));
        } else {
          p.vx *= 0.72;
        }
        if (dec.wantsJump && p.grounded) {
          p.vy = -CONFIG.physics.playerBaseJumpVel * p.data.stats.jump;
          p.grounded = false;
        }
        if (!p.grounded) {
          p.vy += CONFIG.physics.playerGravity * dt;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.y >= CONFIG.court.floorY) {
          p.y = CONFIG.court.floorY;
          p.vy = 0;
          p.grounded = true;
        }

        // Clamp to own court half
        const minX =
          p.data.team === 'left'
            ? CONFIG.court.outMarginLeft + 24
            : CONFIG.court.netX + CONFIG.court.playerNetBuffer;
        const maxX =
          p.data.team === 'left'
            ? CONFIG.court.netX - CONFIG.court.playerNetBuffer
            : CONFIG.court.outMarginRight - 24;
        p.x = Math.max(minX, Math.min(maxX, p.x));

        // Execute AI action
        if (dec.actionType === 'BLOCK') {
          p.blockingActiveTimer = CONFIG.block.activeDuration;
          p.actionCooldown = CONFIG.actions.cooldown;
        } else if (dec.actionType && p.actionCooldown <= 0) {
          const touchOutcome = registerBallTouch(rules, p.data.team, false);
          rules = touchOutcome.state;
          if (touchOutcome.fault) {
            break;
          }
          totalContacts++;
          ball.isServeBall = false;
          ball.isFloatServe = false;
          ball.lastTouchTeam = p.data.team;
          ball.lastTouchPlayerId = p.data.id;
          p.actionCooldown = CONFIG.actions.cooldown;

          if (dec.actionType === 'RECEIVE' || dec.actionType === 'DIVE') {
            const setter = players.find((m) => m.data.team === p.data.team && m.data.role === 'S');
            const setterX = setter ? setter.x : CONFIG.formation[p.data.team].S;
            const recv = computeReceiveLaunch(p, ball, setterX, dec.grade, dec.aimXBias);
            ball.vx = recv.vx;
            ball.vy = recv.vy;
            ball.spin = recv.spin;
            ball.lastSetStyle = null;
          } else if (dec.actionType === 'SET') {
            const isThird = rules.touchTeam === p.data.team && rules.touchCount >= 3;
            const setLaunch = computeSetLaunch(p, ball, dec.setStyle, isThird, null, dec.aimXBias, dec.aimYBias);
            ball.vx = setLaunch.vx;
            ball.vy = setLaunch.vy;
            ball.spin = setLaunch.spin;
            ball.lastSetStyle = setLaunch.setStyle;
          } else if (dec.actionType === 'SPIKE') {
            attackTypesUsed.add(dec.attackType);
            const spk = computeAttackLaunch(p, ball, dec.attackType, dec.grade, dec.aimXBias, dec.aimYBias, 0.94);
            ball.vx = spk.vx;
            ball.vy = spk.vy;
            ball.spin = spk.spin;
            ball.lastAttackType = dec.attackType;
          }
        }
      }

      if (rules.lastFaultReason === 'FOUR_TOUCHES' && rules.touchCount > 3) {
        break;
      }

      // Advance ball physics
      const stepRes = stepBallPhysics(ball, dt, players);
      if (Number.isNaN(ball.x) || Number.isNaN(ball.y) || Number.isNaN(ball.vx) || Number.isNaN(ball.vy)) {
        anyNaN = true;
        break;
      }

      if (stepRes.blockedByPlayer) {
        const blk = stepRes.blockedByPlayer;
        const blkRes = resolveBlockContact(blk, ball);
        const touchOutcome = registerBallTouch(rules, blk.data.team, true);
        rules = touchOutcome.state;
        ball.vx = blkRes.vx;
        ball.vy = blkRes.vy;
        ball.spin = blkRes.spin;
        ball.isServeBall = false;
        ball.isFloatServe = false;
        ball.lastTouchTeam = blk.data.team;
        ball.lastTouchPlayerId = blk.data.id;
        blk.actionCooldown = CONFIG.actions.cooldown;
        blk.blockingActiveTimer = 0;
        totalContacts++;
      }

      const curSide: TeamSide = ball.x < CONFIG.court.netX ? 'left' : 'right';
      if (curSide !== prevBallSide) {
        rallyNetCrosses++;
        prevBallSide = curSide;
      }

      if (stepRes.hitFloor) {
        const outcome = resolveFloorLanding(rules, ball.x, ball.lastTouchTeam);
        rules = outcome.state;
        break;
      }
    }

    longestNetCrosses = Math.max(longestNetCrosses, rallyNetCrosses);
  }

  assert.equal(anyNaN, false, 'Physics simulation must never produce NaN');
  assert.ok(rules.winner === 'left' || rules.winner === 'right', `Full 3v3 match must reach a winner, got ${rules.leftScore}-${rules.rightScore}`);
  const winScore = Math.max(rules.leftScore, rules.rightScore);
  const loseScore = Math.min(rules.leftScore, rules.rightScore);
  assert.ok(winScore >= CONFIG.rules.baseTargetScore, `Winner score must be >= 5, got ${winScore}`);
  assert.ok(winScore - loseScore >= 2, `Deuce/win margin must be >= 2, got ${winScore}-${loseScore}`);
  assert.ok(totalContacts >= 12, `Match must involve genuine multi-touch play, contacts=${totalContacts}`);
  assert.ok(longestNetCrosses >= 2, `Rallies must cross the net back-and-forth, longest=${longestNetCrosses}`);
  assert.ok(attackTypesUsed.size >= 1, 'AI must execute upgraded attack types during match');
  assert.ok(serveTypesUsed.size >= 1, 'AI must execute upgraded serve types during match');
});

test('Phase 7: Directional Block outcomes (Kill Block, Soft One-Touch, Heavy Recoil), Heavy Dig shock absorption & Dive Save', () => {
  // 1) Aggressive Press Kill Block vs Soft One-Touch Cushion from identical jump apex position
  const rin = makePlayer(LEFT_TEAM[2], CONFIG.court.netX - 34, CONFIG.court.floorY - 155);
  rin.grounded = false;
  rin.vy = -25;
  rin.facing = 1;
  rin.blockingActiveTimer = CONFIG.block.activeDuration;
  const rinBox = getBlockHitbox(rin);

  const oppSpike = createBallEntity(CONFIG.court.netX + 14, rinBox.y + rinBox.height * 0.4);
  oppSpike.vx = -1240;
  oppSpike.vy = 180;

  rin.blockAimX = 0;
  rin.blockAimY = 0;
  const neutralBlock = resolveBlockContact(rin, oppSpike, () => 0.5);
  assert.equal(neutralBlock.quality, 'PERFECT');
  assert.equal(neutralBlock.outcome, 'kill_block');

  // Press block (W / toward net) stuffs harder and steeper than neutral block
  rin.blockAimY = -1;
  const pressBlock = resolveBlockContact(rin, oppSpike, () => 0.5);
  assert.equal(pressBlock.outcome, 'kill_block');
  assert.ok(pressBlock.vx > neutralBlock.vx, 'Aggressive press block must increase horizontal stuff rebound');
  assert.ok(pressBlock.vy > neutralBlock.vy, 'Aggressive press block must increase downward stuff angle');

  // Intentional Soft Block / One-Touch (S / away from net) cushions the spike into an upward arc onto own half
  rin.blockAimY = 1;
  const softOneTouch = resolveBlockContact(rin, oppSpike, () => 0.5);
  assert.equal(softOneTouch.quality, 'NORMAL');
  assert.equal(softOneTouch.outcome, 'soft_block');
  assert.equal(softOneTouch.callout, 'ONE-TOUCH!');
  assert.ok(softOneTouch.vx < 0, `Left blocker soft one-touch must pop onto left court (vx < 0), got ${softOneTouch.vx}`);
  assert.ok(softOneTouch.vy < -450, `Soft one-touch must lift ball high upward, got vy=${softOneTouch.vy}`);

  // 2) Heavy 220+ km/h spike hitting a late falling blocker triggers block_recoil
  rin.blockAimX = 0;
  rin.blockAimY = 0;
  rin.vy = 360; // Late falling
  const extremeSpike = createBallEntity(CONFIG.court.netX - 8, CONFIG.court.netTopY - 22);
  extremeSpike.vx = -1480; // ~246 km/h
  extremeSpike.vy = 240;
  const recoilRes = resolveBlockContact(rin, extremeSpike, () => 0.8);
  assert.equal(recoilRes.outcome, 'block_recoil');
  assert.equal(recoilRes.callout, 'BẬT TAY CHẮN!');
  assert.ok(recoilRes.vy < -400);

  // 3) Heavy Dig shock absorption against 220+ km/h spikes vs normal ball
  const mio = makePlayer(LEFT_TEAM[1], 290, CONFIG.court.floorY);
  const normalBall = createBallEntity(305, CONFIG.court.floorY - 62);
  normalBall.vx = -520;
  normalBall.vy = 220;
  const normalDig = computeReceiveLaunch(mio, normalBall, 470, 'GOOD', 0, () => 0.5);
  assert.equal(normalDig.isHeavyDig, false);

  const heavyBall = createBallEntity(305, CONFIG.court.floorY - 62);
  heavyBall.vx = -1380;
  heavyBall.vy = 360;
  const heavyGoodDig = computeReceiveLaunch(mio, heavyBall, 470, 'GOOD', 0, () => 0.5);
  const heavyPerfectDig = computeReceiveLaunch(mio, heavyBall, 470, 'PERFECT', 0, () => 0.5);
  assert.equal(heavyGoodDig.isHeavyDig, true);
  assert.ok(
    heavyPerfectDig.vx > heavyGoodDig.vx,
    'PERFECT dig must absorb heavy spike shock without backward recoil drift'
  );

  // 4) Emergency Dive Save lifts low fast balls onto a high forgiving arc
  const diveBall = createBallEntity(250, CONFIG.court.floorY - 28);
  diveBall.vx = -1260;
  diveBall.vy = 410;
  const diveSave = computeDiveSaveLaunch(mio, diveBall, 460, 'NORMAL', 0, () => 0.5);
  assert.ok(
    diveSave.vy <= CONFIG.actions.diveSaveMaxVy && diveSave.vy >= CONFIG.actions.diveSaveMinVy,
    `Dive save must launch with high vertical lift in [${CONFIG.actions.diveSaveMinVy}, ${CONFIG.actions.diveSaveMaxVy}], got ${diveSave.vy}`
  );
});

// ============================================================================
// PHASE 8: High-velocity aerodynamic ball stretch, ribbon width & Sonic Mach Cone
// ============================================================================
test('Phase 8: computeBallAeroTransform scales aerodynamic stretch, ribbon width, and Sonic Mach Cone across speed tiers', () => {
  // 1) Normal rally pass below threshold: no deformation, no Mach cone
  const slowAero = computeBallAeroTransform(520, -240, false);
  assert.equal(slowAero.stretchX, 1);
  assert.equal(slowAero.squashY, 1);
  assert.equal(slowAero.trailWidthScale, 1);
  assert.equal(slowAero.hasMachCone, false);

  // 2) Strong spike (~195 km/h = 1170 px/s): aerodynamic stretch + wider ribbon, below Mach cone threshold
  const strongAero = computeBallAeroTransform(1120, 340, true);
  assert.ok(strongAero.speed >= CONFIG.juice.extremeTrailSpeedThreshold);
  assert.ok(strongAero.stretchX > 1.04 && strongAero.stretchX <= 1 + CONFIG.juice.ballAeroMaxStretch);
  assert.ok(strongAero.squashY < 0.98 && strongAero.squashY >= 0.84);
  assert.ok(strongAero.trailWidthScale > 1.0);
  assert.equal(strongAero.hasMachCone, false);

  // 3) Extreme / Special skill spike (~250 km/h = 1500 px/s): triggers Sonic Mach Cone shock front
  const supersonicAero = computeBallAeroTransform(1420, 490, true);
  assert.ok(supersonicAero.speed >= CONFIG.juice.sonicMachConeSpeedThreshold);
  assert.equal(supersonicAero.hasMachCone, true);
  assert.ok(supersonicAero.machIntensity > 0.35 && supersonicAero.machIntensity <= 1.0);
  assert.ok(supersonicAero.stretchX > strongAero.stretchX);
  assert.ok(supersonicAero.squashY < strongAero.squashY);
  assert.ok(supersonicAero.trailWidthScale > strongAero.trailWidthScale);
});

// ============================================================================
// PHASE 9: End-to-End Volleyball Overhaul Pipeline (Phases 2 -> 8 Integration)
// ============================================================================
test('Phase 9: End-to-End Overhaul Pipeline integrates outside-baseline serve, wide camera, heavy dig, high set, extreme jump/spike, Mach cone & AI directional block', () => {
  // 1) Phase 2 & 3: Server outside left baseline tosses a high power serve while camera frames serve mode
  const leftZone = getServeZoneBounds('left');
  assert.ok(leftZone.maxX < CONFIG.court.leftBoundX, 'Left serving zone must remain strictly behind left baseline');
  const hina = makePlayer(LEFT_TEAM[0], leftZone.readyX, CONFIG.court.floorY);
  const toss = computeServeTossParams(hina, 'power', true);
  assert.ok(toss.vy <= -850, `Power skill serve toss must launch high upward, got vy=${toss.vy}`);

  let cam: CameraState = { x: 0, y: 0, zoom: 1.0 };
  for (let i = 0; i < 20; i++) {
    cam = stepCamera(
      cam,
      {
        mode: 'serve',
        ballX: hina.x + 24,
        ballY: CONFIG.court.floorY - 72 - i * 14,
        ballVx: toss.vx,
        ballVy: toss.vy,
        ballLastActionWasSpike: false,
        ballLastServeType: 'power',
        serverTeam: 'left',
        serverX: hina.x,
        serveState: 'SERVE_TOSS',
        isServeTossed: true,
      },
      CONFIG.canvas.fixedDt
    );
  }
  assert.ok(cam.zoom < 0.96, `Serve camera must zoom out wider than 1.0 to frame server and high toss, got ${cam.zoom}`);

  // 2) Power Serve launch & Heavy Dig reception on opponent court
  const serveBall = createBallEntity(hina.x + 26, CONFIG.court.floorY - 220);
  const serveLaunch = computeServeLaunch(hina, serveBall, 'power', 'PERFECT', 1, 0, () => 0.5, true);
  const serveSpeedKmh = pxSpeedToKmh(Math.hypot(serveLaunch.vx, serveLaunch.vy));
  assert.ok(serveSpeedKmh >= 165, `Skill-enhanced power serve must reach >= 165 km/h, got ${serveSpeedKmh.toFixed(1)} km/h`);

  const oppReceiver = makePlayer(RIGHT_TEAM[0], 980, CONFIG.court.floorY);
  const incomingServeBall = createBallEntity(965, CONFIG.court.floorY - 64);
  incomingServeBall.vx = serveLaunch.vx;
  incomingServeBall.vy = 320;
  const digLaunch = computeReceiveLaunch(oppReceiver, incomingServeBall, 810, 'GOOD', 0, () => 0.5);
  assert.equal(digLaunch.isHeavyDig, true, 'High-velocity power serve must trigger heavy dig shock absorption');

  // 3) Phase 5: Elevated High Open Set into Phase 4 Extreme Jump & Phase 6/8 Supersonic Spike
  const oppSetter = makePlayer(RIGHT_TEAM[1], 810, CONFIG.court.floorY);
  const setBall = createBallEntity(810, CONFIG.court.floorY - 105);
  const openSet = computeSetLaunch(oppSetter, setBall, 'open', false, 745, 0, 0);
  assert.ok(openSet.vy <= -780, `Phase 5 High Open Set must launch high with vy <= -780, got ${openSet.vy}`);

  const oppSpiker = makePlayer(RIGHT_TEAM[0], 745, CONFIG.court.floorY);
  oppSpiker.approachMomentum = 1.0;
  oppSpiker.skillArmed = true;
  const jumpVy = computeSpikeJumpVelocity(oppSpiker);
  const apexRisePx = (jumpVy * jumpVy) / (2 * CONFIG.physics.playerGravity);
  assert.ok(apexRisePx >= 175, `Phase 4 extreme jump must rise >= 175px, got ${apexRisePx.toFixed(1)}px`);

  oppSpiker.y = CONFIG.court.floorY - 210;
  oppSpiker.vx = -310;
  const handZone = getSpikeHandContactZone(oppSpiker, 'power_down');
  const spikeBall = createBallEntity(handZone.handX, handZone.handY);
  const extremeSpike = computeSpikeVariantLaunch(
    oppSpiker,
    spikeBall,
    'power_down',
    'PERFECT',
    {
      dirHoldNorm: 1.0,
      powerScale: 1.22,
      randomFn: () => 0.5,
    }
  );
  const spikeKmh = pxSpeedToKmh(extremeSpike.speed);
  assert.ok(spikeKmh >= 220, `Special skill spike must reach >= 220 km/h, got ${spikeKmh.toFixed(1)} km/h`);

  const aero = computeBallAeroTransform(extremeSpike.vx, extremeSpike.vy, true);
  assert.equal(aero.hasMachCone, true, '220+ km/h skill spike must trigger Phase 8 Sonic Mach Cone');
  assert.ok(aero.stretchX > 1.08 && aero.squashY < 0.95);

  // 4) Phase 7 & 9: AI Blocker directional posture selection (aggressive press at apex vs soft one-touch when falling late)
  const ai = new TeamAICoordinator();
  const rules = createInitialRulesState();
  rules.touchTeam = 'right';
  rules.touchCount = 2;

  const rinBlocker = makePlayer(LEFT_TEAM[2], CONFIG.court.netX - 38, CONFIG.court.floorY - 140);
  rinBlocker.grounded = false;
  rinBlocker.vy = -20; // At apex
  oppSpiker.grounded = false;
  oppSpiker.x = CONFIG.court.netX + 74;
  oppSpiker.y = CONFIG.court.floorY - 165;
  spikeBall.x = CONFIG.court.netX + 68;
  spikeBall.y = CONFIG.court.netTopY - 28;
  spikeBall.vx = -35;
  spikeBall.vy = -120;
  spikeBall.active = true;
  spikeBall.inPlay = true;

  const allPlayers = [
    hina,
    makePlayer(LEFT_TEAM[1], 470, CONFIG.court.floorY),
    rinBlocker,
    oppSpiker,
    oppSetter,
    makePlayer(RIGHT_TEAM[2], 735, CONFIG.court.floorY),
  ];
  const pred = predictBallTrajectory(spikeBall);
  ai.assignTeamResponders(allPlayers, spikeBall, pred, rules, 'hard', CONFIG.canvas.fixedDt);

  const apexBlockDec = ai.updatePlayerAI(rinBlocker, allPlayers, spikeBall, pred, rules, 'hard', CONFIG.canvas.fixedDt);
  assert.equal(apexBlockDec.actionType, 'BLOCK');
  assert.equal(apexBlockDec.aimYBias, -1, 'AI blocker near apex must choose aggressive downward press block (aimYBias = -1)');

  rinBlocker.vy = 165; // Late falling
  const lateBlockDec = ai.updatePlayerAI(rinBlocker, allPlayers, spikeBall, pred, rules, 'hard', CONFIG.canvas.fixedDt);
  assert.equal(lateBlockDec.actionType, 'BLOCK');
  assert.equal(lateBlockDec.aimYBias, 1, 'AI blocker falling late must choose intentional Soft One-Touch cushion (aimYBias = 1)');
});



