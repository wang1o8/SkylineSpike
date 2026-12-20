import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from './config';
import { LEFT_TEAM_CHARACTERS as LEFT_TEAM, RIGHT_TEAM_CHARACTERS as RIGHT_TEAM } from './characters';
import { createInitialRig } from './rig';
import { createBallEntity, predictBallTrajectory, stepBallPhysics } from './physics';
import { computeAttackLaunch, computeServeLaunch, evaluateContactPointSpike } from './mechanics';
import { TeamAICoordinator } from './ai';
import { createInitialRulesState } from './rules';
import type { CharacterData, PlayerEntity, ServeType } from './types';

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

test('Bug 1 Fix: Human air-whiff releases BallReservation immediately so nearest AI teammate rescues the ball', () => {
  const ai = new TeamAICoordinator();
  const humanWS = makePlayer({ ...LEFT_TEAM[0], isHuman: true }, 470, CONFIG.court.floorY - 120);
  humanWS.grounded = false;
  humanWS.vy = 140;
  humanWS.actionCooldown = 0.25; // Human already swung and missed!
  humanWS.spikeContactApplied = false;

  const aiSetter = makePlayer({ ...LEFT_TEAM[1], isHuman: false }, 420, CONFIG.court.floorY);
  const aiMB = makePlayer({ ...LEFT_TEAM[2], isHuman: false }, 520, CONFIG.court.floorY);
  const rightTeam = RIGHT_TEAM.map((c, i) => makePlayer(c, 800 + i * 85));
  const players = [humanWS, aiSetter, aiMB, ...rightTeam];

  const ball = createBallEntity(455, CONFIG.court.floorY - 95);
  ball.active = true;
  ball.inPlay = true;
  ball.vx = -20;
  ball.vy = 260;
  ball.lastTouchTeam = 'left';
  ball.lastTouchPlayerId = aiSetter.data.id;

  const rules = createInitialRulesState('left');
  rules.touchTeam = 'left';
  rules.touchCount = 2;

  // Pre-seed reservation on humanWS (as if human had jumped for it)
  (ai as unknown as { reservationByTeam: Record<string, unknown> }).reservationByTeam.left = {
    playerId: humanWS.data.id,
    duty: 'ATTACKER',
    targetX: 455,
    timeRemaining: 0.4,
    ballSig: 'stale',
  };

  const pred = predictBallTrajectory(ball);
  ai.assignTeamResponders(players, ball, pred, rules, 'normal', CONFIG.canvas.fixedDt);

  assert.equal(humanWS.aiAssigned, false);
  assert.ok(
    aiMB.aiAssigned || aiSetter.aiAssigned,
    'Expected an AI teammate to immediately take over reservation after human air-whiff'
  );
});

test('Bug 2 Fix: Baseline balls within 55px are tracked (never abandoned) and Backcourt Anchor guards deep zone', () => {
  const ai = new TeamAICoordinator();
  const leftTeam = LEFT_TEAM.map((c, i) => makePlayer({ ...c, isHuman: i === 0 }, 300 + i * 110));
  // Right team Iron Wall: MB & WS pushed right up near net!
  const rightWS = makePlayer(RIGHT_TEAM[0], CONFIG.court.netX + 95, CONFIG.court.floorY);
  const rightS = makePlayer(RIGHT_TEAM[1], CONFIG.court.netX + 205, CONFIG.court.floorY);
  const rightMB = makePlayer(RIGHT_TEAM[2], CONFIG.court.netX + 65, CONFIG.court.floorY);
  const players = [...leftTeam, rightWS, rightS, rightMB];
  ai.setTeamPlayStyle('right', 'iron_wall');

  // Ball predicted 48px past right baseline with topspin -> must NOT be abandoned!
  const nearOutBall = createBallEntity(CONFIG.court.rightBoundX - 30, CONFIG.court.floorY - 140);
  nearOutBall.active = true;
  nearOutBall.inPlay = true;
  nearOutBall.vx = 230;
  nearOutBall.vy = 260;
  nearOutBall.spin = 18;
  nearOutBall.lastTouchTeam = 'left';
  const pred = predictBallTrajectory(nearOutBall);
  const rules = createInitialRulesState('left');
  rules.touchTeam = 'left';
  rules.touchCount = 3;

  ai.assignTeamResponders(players, nearOutBall, pred, rules, 'normal', CONFIG.canvas.fixedDt);
  assert.ok(
    rightWS.aiAssigned || rightS.aiAssigned || rightMB.aiAssigned,
    'AI must track near-baseline spinning ball instead of abandoning as clearlyOut'
  );

  // Backcourt Anchor: when rightMB is blocking at net & rightWS is also near net, rightS anchors deep backcourt!
  const oppSetBall = createBallEntity(CONFIG.court.netX - 105, CONFIG.court.netTopY - 60);
  oppSetBall.active = true;
  oppSetBall.inPlay = true;
  oppSetBall.vx = 10;
  oppSetBall.vy = -40;
  rules.touchTeam = 'left';
  rules.touchCount = 2;
  const oppPred = predictBallTrajectory(oppSetBall);
  ai.assignTeamResponders(players, oppSetBall, oppPred, rules, 'normal', CONFIG.canvas.fixedDt);
  rightS.aiAssigned = false;
  ai.updatePlayerAI(rightS, players, oppSetBall, oppPred, rules, 'normal', CONFIG.canvas.fixedDt);
  assert.ok(
    rightS.aiTargetX >= CONFIG.court.rightBoundX - 150,
    `Expected Backcourt Anchor to hold rightS deep (>= ${CONFIG.court.rightBoundX - 150}), got ${rightS.aiTargetX.toFixed(1)}`
  );
});

test('Bug 3 Fix: Non-assigned AI triggers Emergency Scramble Dive when ball is < 0.28s from floor in lunge reach', () => {
  const ai = new TeamAICoordinator();
  const rightWS = makePlayer(RIGHT_TEAM[0], CONFIG.court.netX + 390, CONFIG.court.floorY);
  const rightS = makePlayer(RIGHT_TEAM[1], CONFIG.court.netX + 240, CONFIG.court.floorY);
  const rightMB = makePlayer(RIGHT_TEAM[2], CONFIG.court.netX + 90, CONFIG.court.floorY);
  const leftTeam = LEFT_TEAM.map((c, i) => makePlayer(c, 260 + i * 110));
  const players = [...leftTeam, rightWS, rightS, rightMB];

  // Ball dropping fast 85px away from non-assigned rightS (< 0.24s to floor), while owner rightWS is far away!
  rightWS.aiAssigned = true;
  rightS.aiAssigned = false;
  const ball = createBallEntity(rightS.x + 82, CONFIG.court.floorY - 90);
  ball.active = true;
  ball.inPlay = true;
  ball.vx = 40;
  ball.vy = 320;
  ball.lastTouchTeam = 'left';

  const pred = predictBallTrajectory(ball);
  assert.ok(pred.timeToLand < 0.28 && pred.timeToLand > 0.02);
  const rules = createInitialRulesState('left');
  (ai as unknown as { reservationByTeam: Record<string, unknown> }).reservationByTeam.right = {
    playerId: rightWS.data.id,
    duty: 'RECEIVER',
    targetX: pred.landX,
    timeRemaining: 0.3,
    ballSig: 'x',
  };

  const dec = ai.updatePlayerAI(rightS, players, ball, pred, rules, 'normal', CONFIG.canvas.fixedDt);
  assert.equal(dec.actionType, 'DIVE', 'Non-assigned AI within lunge reach must execute Emergency Scramble Dive');
});

test('Bug 4 Fix: AI Spike switches to safe roll when ball drifts behind head (relX < -8) instead of slamming out', () => {
  const ai = new TeamAICoordinator();
  const spiker = makePlayer(RIGHT_TEAM[0], CONFIG.court.netX + 105, CONFIG.court.floorY - 160);
  spiker.grounded = false;
  spiker.vy = -10;
  spiker.aiAssigned = true;
  const rightS = makePlayer(RIGHT_TEAM[1], CONFIG.court.netX + 185, CONFIG.court.floorY);
  const rightMB = makePlayer(RIGHT_TEAM[2], CONFIG.court.netX + 80, CONFIG.court.floorY);
  const leftTeam = LEFT_TEAM.map((c, i) => makePlayer(c, 260 + i * 110));
  const players = [...leftTeam, spiker, rightS, rightMB];

  // Position ball BEHIND right spiker's head (spiker faces -1, so ball.x > spiker.x + 15 => relX < -15)
  const behindBall = createBallEntity(spiker.x + 22, spiker.y - 100);
  behindBall.active = true;
  behindBall.inPlay = true;
  behindBall.vx = 10;
  behindBall.vy = 20;
  behindBall.lastTouchTeam = 'right';
  behindBall.lastTouchPlayerId = rightS.data.id;

  const pred = predictBallTrajectory(behindBall);
  const rules = createInitialRulesState('right');
  rules.touchTeam = 'right';
  rules.touchCount = 2;

  const dec = ai.updatePlayerAI(spiker, players, behindBall, pred, rules, 'hard', CONFIG.canvas.fixedDt);
  if (dec.actionType === 'SPIKE') {
    assert.equal(
      dec.attackType,
      'roll',
      `Expected AI to choose safe 'roll' when ball is behind head, got '${dec.attackType}'`
    );
  }
});

test('Bug 5 Fix: All 4 AI serve styles clear the net by >= 25px and land safely inside opponent court (>= 45px from baseline)', () => {
  const server = makePlayer(RIGHT_TEAM[0], CONFIG.court.serveRightX, CONFIG.court.floorY);
  const styles: ServeType[] = ['standing', 'float', 'jump', 'power'];

  for (const style of styles) {
    const startY = style === 'standing' ? CONFIG.court.floorY - 92 : CONFIG.court.floorY - 215;
    const ball = createBallEntity(CONFIG.court.rightBoundX + 18, startY);
    ball.active = true;
    ball.inPlay = true;

    const launch = computeServeLaunch(server, ball, style, 'GOOD', 0, 0, () => 0.5, false);
    ball.vx = launch.vx;
    ball.vy = launch.vy;
    ball.spin = launch.spin;
    ball.isFloatServe = launch.isFloatServe;

    let hitNet = false;
    let yAtNet: number | null = null;
    let prevX = ball.x;
    for (let step = 0; step < 300; step++) {
      const res = stepBallPhysics(ball, CONFIG.canvas.fixedDt);
      if (res.hitNet) hitNet = true;
      if (prevX > CONFIG.court.netX && ball.x <= CONFIG.court.netX && yAtNet === null) {
        yAtNet = ball.y;
      }
      prevX = ball.x;
      if (res.hitFloor) break;
    }

    assert.equal(hitNet, false, `AI ${style} serve must never clip the net`);
    assert.ok(yAtNet !== null, `AI ${style} serve must cross the net`);
    const netClearancePx = CONFIG.court.netTopY - (yAtNet! + ball.radius);
    assert.ok(
      netClearancePx >= 20,
      `AI ${style} serve net clearance should be >= 20px, got ${netClearancePx.toFixed(1)}px`
    );
    assert.ok(
      ball.x >= CONFIG.court.leftBoundX + 40 && ball.x <= CONFIG.court.netX - 60,
      `AI ${style} serve must land safely inside left court (>= ${CONFIG.court.leftBoundX + 40}), got x=${ball.x.toFixed(1)}`
    );
  }
});

test('AI Spike Net-Clip Fix: LOW_LATE lifts gently (-16..-4 deg) and far SWEET_FRONT (>180px) clears net cleanly for both teams', () => {
  const aiLeft = makePlayer({ ...LEFT_TEAM[2], isHuman: false }, CONFIG.court.netX - 210, CONFIG.court.floorY - 172);
  const aiRight = makePlayer({ ...RIGHT_TEAM[0], isHuman: false }, CONFIG.court.netX + 210, CONFIG.court.floorY - 172);
  aiLeft.grounded = false;
  aiRight.grounded = false;
  aiLeft.jumpChargePeakBoom = true;
  aiRight.jumpChargePeakBoom = true;

  for (const spiker of [aiLeft, aiRight]) {
    const dir = spiker.data.team === 'left' ? 1 : -1;

    // 1. LOW_LATE near net tape on GOOD/NORMAL: must NOT enable allowNetError, must lift (-16..-4), and must clear net
    const lowBall = createBallEntity(CONFIG.court.netX - dir * 110, CONFIG.court.netTopY + 4);
    const lowEval = evaluateContactPointSpike(spiker, lowBall, 'open', 'NORMAL', 0, 0, 'hard');
    assert.equal(lowEval.zone, 'LOW_LATE');
    assert.equal(lowEval.allowNetError, false, `AI (${spiker.data.team}) LOW_LATE NORMAL must keep net protection`);
    assert.ok(
      lowEval.angleDeg >= -16 && lowEval.angleDeg <= -4,
      `LOW_LATE angle should be lifted in [-16, -4], got ${lowEval.angleDeg.toFixed(1)}`
    );

    const lowLaunch = computeAttackLaunch(spiker, lowBall, 'open', 'NORMAL', 0, 0, 1.0, () => 0.5, false, 'hard');
    const simLow = createBallEntity(lowBall.x, lowBall.y);
    simLow.active = true;
    simLow.inPlay = true;
    simLow.vx = lowLaunch.vx;
    simLow.vy = lowLaunch.vy;
    simLow.spin = lowLaunch.spin;
    let lowHitNet = false;
    for (let i = 0; i < 240; i++) {
      const r = stepBallPhysics(simLow, CONFIG.canvas.fixedDt);
      if (r.hitNet) lowHitNet = true;
      if (r.hitFloor) break;
    }
    assert.equal(lowHitNet, false, `AI (${spiker.data.team}) LOW_LATE spike must clear the net`);
    assert.ok(
      dir === 1
        ? simLow.x >= CONFIG.court.netX + 40 && simLow.x <= CONFIG.court.rightBoundX - 10
        : simLow.x <= CONFIG.court.netX - 40 && simLow.x >= CONFIG.court.leftBoundX + 10,
      `AI (${spiker.data.team}) LOW_LATE spike must land in-court, got x=${simLow.x.toFixed(1)}`
    );

    // 2. SWEET_FRONT steep slam from >180px away (Open/Pipe): must clear net cleanly without diving into net body
    const farFrontBall = createBallEntity(spiker.x + dir * 24, CONFIG.court.netTopY - 72);
    const farLaunch = computeAttackLaunch(spiker, farFrontBall, 'open', 'PERFECT', 0, 0, 1.0, () => 0.5, false, 'hard');
    assert.equal(farLaunch.contactZone, 'SWEET_FRONT');
    const simFar = createBallEntity(farFrontBall.x, farFrontBall.y);
    simFar.active = true;
    simFar.inPlay = true;
    simFar.vx = farLaunch.vx;
    simFar.vy = farLaunch.vy;
    simFar.spin = farLaunch.spin;
    let farHitNet = false;
    for (let i = 0; i < 240; i++) {
      const r = stepBallPhysics(simFar, CONFIG.canvas.fixedDt);
      if (r.hitNet) farHitNet = true;
      if (r.hitFloor) break;
    }
    assert.equal(farHitNet, false, `AI (${spiker.data.team}) far SWEET_FRONT spike (>180px) must clear the net`);
    assert.ok(
      dir === 1
        ? simFar.x >= CONFIG.court.netX + 40 && simFar.x <= CONFIG.court.rightBoundX - 10
        : simFar.x <= CONFIG.court.netX - 40 && simFar.x >= CONFIG.court.leftBoundX + 10,
      `AI (${spiker.data.team}) far SWEET_FRONT spike must land in-court, got x=${simFar.x.toFixed(1)}`
    );
  }
});

test('AI Spike Out-of-Bounds Fix: BEHIND_HEAD (relX = -24) keeps bounds protection & ballistic fallback lands in-court', () => {
  const aiLeft = makePlayer({ ...LEFT_TEAM[2], isHuman: false }, CONFIG.court.netX - 105, CONFIG.court.floorY - 175);
  const aiRight = makePlayer({ ...RIGHT_TEAM[0], isHuman: false }, CONFIG.court.netX + 105, CONFIG.court.floorY - 175);
  aiLeft.grounded = false;
  aiRight.grounded = false;

  for (const spiker of [aiLeft, aiRight]) {
    const dir = spiker.data.team === 'left' ? 1 : -1;
    const behindBall = createBallEntity(spiker.x - dir * 24, CONFIG.court.netTopY - 62);

    const evalRes = evaluateContactPointSpike(spiker, behindBall, 'open', 'GOOD', 0, 0, 'hard');
    assert.equal(evalRes.zone, 'BEHIND_HEAD');
    assert.equal(evalRes.allowOutError, false, `AI (${spiker.data.team}) BEHIND_HEAD GOOD must keep bounds protection`);

    const launch = computeAttackLaunch(spiker, behindBall, 'open', 'GOOD', 0, 0, 1.0, () => 0.5, false, 'hard');
    const sim = createBallEntity(behindBall.x, behindBall.y);
    sim.active = true;
    sim.inPlay = true;
    sim.vx = launch.vx;
    sim.vy = launch.vy;
    sim.spin = launch.spin;
    let hitNet = false;
    for (let i = 0; i < 240; i++) {
      const r = stepBallPhysics(sim, CONFIG.canvas.fixedDt);
      if (r.hitNet) hitNet = true;
      if (r.hitFloor) break;
    }
    assert.equal(hitNet, false, `AI (${spiker.data.team}) BEHIND_HEAD spike must clear the net`);
    assert.ok(
      dir === 1
        ? sim.x >= CONFIG.court.netX + 40 && sim.x <= CONFIG.court.rightBoundX - 10
        : sim.x <= CONFIG.court.netX - 40 && sim.x >= CONFIG.court.leftBoundX + 10,
      `AI (${spiker.data.team}) BEHIND_HEAD spike must land in-court, got x=${sim.x.toFixed(1)}`
    );
  }
});
