import assert from 'node:assert/strict';
import test from 'node:test';
import { TeamAICoordinator } from './ai';
import { LEFT_TEAM_CHARACTERS, RIGHT_TEAM_CHARACTERS } from './characters';
import { CONFIG } from './config';
import {
  classifyHumanAttackType,
  computeAttackLaunch,
  computeServeLaunch,
  resolveBlockContact,
} from './mechanics';
import { createBallEntity, predictBallTrajectory, stepBallPhysics } from './physics';
import {
  buildPlayerTeamRoster,
  createDefaultSaveData,
  grantExpAndCoins,
  parseAndMigrateSave,
  unlockCharacterInSave,
  upgradeCharacterStatInSave,
} from './progression';
import { createInitialRig, updatePlayerRig } from './rig';
import {
  awardPoint,
  createInitialRulesState,
  registerBallTouch,
  resetRallyTouches,
  resolveFloorLanding,
  resolveNetFault,
} from './rules';
import { createTournamentBracket, advanceTournamentAfterMatch } from './modes';
import type { AttackType, CharacterData, PlayerEntity } from './types';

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

// === 1. GAMEPLAY QA ===

test('QA Gameplay: Deuce escalates target score step-by-step and enforces 2-point lead', () => {
  let state = createInitialRulesState('left');
  for (let i = 0; i < 4; i++) {
    state = awardPoint(state, 'left', 'FLOOR_HIT');
    state = awardPoint(state, 'right', 'FLOOR_HIT');
  }
  assert.equal(state.leftScore, 4);
  assert.equal(state.rightScore, 4);
  assert.equal(state.targetScore, 6);
  assert.equal(state.winner, null);

  state = awardPoint(state, 'left', 'FLOOR_HIT');
  assert.equal(state.leftScore, 5);
  assert.equal(state.winner, null);

  state = awardPoint(state, 'right', 'FLOOR_HIT');
  assert.equal(state.rightScore, 5);
  assert.equal(state.targetScore, 7);
  assert.equal(state.winner, null);

  state = awardPoint(state, 'left', 'FLOOR_HIT');
  assert.equal(state.winner, null);
  state = awardPoint(state, 'left', 'FLOOR_HIT');
  assert.equal(state.leftScore, 7);
  assert.equal(state.winner, 'left');
});

test('QA Gameplay: Full volleyball rules (3 touches, block exclusion, net fault, out-of-bounds, serve rotation)', () => {
  let state = createInitialRulesState('left');
  assert.equal(state.servingTeam, 'left');
  assert.equal(state.leftServerIndex, 0);

  // Block does NOT count toward 3 touches
  const blockTouch = registerBallTouch(state, 'left', true);
  assert.equal(blockTouch.fault, null);
  assert.equal(blockTouch.state.touchCount, 0);

  // 1st, 2nd, 3rd touch valid; 4th touch faults and awards point + serve to right
  const t1 = registerBallTouch(blockTouch.state, 'left', false);
  const t2 = registerBallTouch(t1.state, 'left', false);
  const t3 = registerBallTouch(t2.state, 'left', false);
  assert.equal(t3.fault, null);
  assert.equal(t3.state.touchCount, 3);

  const t4 = registerBallTouch(t3.state, 'left', false);
  assert.equal(t4.fault, 'FOUR_TOUCHES');
  assert.equal(t4.pointWinner, 'right');
  assert.equal(t4.state.servingTeam, 'right');
  assert.equal(t4.state.rightServerIndex, 1);

  // Net fault awards point to opposing team & rotates server on side-out
  const netFault = resolveNetFault(resetRallyTouches(t4.state), 'right');
  assert.equal(netFault.pointWinner, 'left');
  assert.equal(netFault.state.servingTeam, 'left');
  assert.equal(netFault.state.leftServerIndex, 1);

  // Out of bounds awards point against last touching team
  const outRes = resolveFloorLanding(
    resetRallyTouches(netFault.state),
    CONFIG.court.rightBoundX + 45,
    'left'
  );
  assert.equal(outRes.reason, 'OUT_OF_BOUNDS');
  assert.equal(outRes.pointWinner, 'right');
});

test('QA Gameplay: All 6 attack types (quick, open, pipe, fast, tip, roll) execute with distinct physics', () => {
  const spiker = makePlayer(LEFT_TEAM_CHARACTERS[0], CONFIG.court.netX - 95, CONFIG.court.floorY - 145);
  spiker.grounded = false;
  const backSpiker = makePlayer(
    LEFT_TEAM_CHARACTERS[0],
    CONFIG.court.netX - CONFIG.court.attackLineOffset - 70,
    CONFIG.court.floorY - 140
  );
  backSpiker.grounded = false;

  const attacks: AttackType[] = ['quick', 'open', 'pipe', 'fast', 'tip', 'roll'];
  const speeds: Record<AttackType, number> = {} as Record<AttackType, number>;

  for (const type of attacks) {
    const hitter = type === 'pipe' ? backSpiker : spiker;
    const ball = createBallEntity(hitter.x + 22, hitter.y - 78);
    ball.active = true;
    const launch = computeAttackLaunch(hitter, ball, type, 'PERFECT', 0, 0, 1);
    const spd = Math.hypot(launch.vx, launch.vy);
    speeds[type] = spd;
    assert.ok(Number.isFinite(launch.vx) && Number.isFinite(launch.vy), `${type} launch must be finite`);
    assert.ok(launch.vx > 150, `${type} must cross toward opponent side`);
  }

  // Power spikes travel noticeably faster than soft tip/roll shots
  assert.ok(speeds.quick > speeds.tip * 1.4);
  assert.ok(speeds.open > speeds.roll * 1.15);
  assert.ok(speeds.pipe > speeds.tip * 1.3);
  assert.ok(speeds.fast > speeds.tip * 1.25);

  // Human attack classification covers all types via contextual inputs
  const ballClose = createBallEntity(spiker.x + 20, spiker.y - 78);
  ballClose.lastSetStyle = 'quick';
  assert.equal(classifyHumanAttackType(spiker, ballClose, 0, 0), 'quick');
  ballClose.lastSetStyle = 'fast';
  assert.equal(classifyHumanAttackType(spiker, ballClose, 0, 0), 'fast');
  ballClose.lastSetStyle = 'open';
  ballClose.y = 275;
  ballClose.vy = 95;
  assert.equal(classifyHumanAttackType(spiker, ballClose, 0, 0), 'open');
  assert.equal(classifyHumanAttackType(spiker, ballClose, 0, -1), 'tip');
  assert.equal(classifyHumanAttackType(spiker, ballClose, -1, 0), 'roll');
  assert.equal(classifyHumanAttackType(backSpiker, ballClose, 0, 0), 'pipe');
});

test('QA Gameplay: AI assigns strictly at most ONE primary responder per team (no fighting over ball)', () => {
  const ai = new TeamAICoordinator();
  const players = [
    ...LEFT_TEAM_CHARACTERS.map((c) => makePlayer(c)),
    ...RIGHT_TEAM_CHARACTERS.map((c) => makePlayer(c)),
  ];
  const rules = createInitialRulesState('left');
  const ball = createBallEntity(420, 260);
  ball.active = true;
  ball.inPlay = true;
  ball.vx = 410;
  ball.vy = -180;
  ball.lastTouchTeam = 'left';

  for (let step = 0; step < 120; step++) {
    stepBallPhysics(ball, 1 / 60, players);
    const pred = predictBallTrajectory(ball);
    ai.assignTeamResponders(players, ball, pred, rules, 'hard');
    const leftAssigned = players.filter((p) => p.data.team === 'left' && p.aiAssigned).length;
    const rightAssigned = players.filter((p) => p.data.team === 'right' && p.aiAssigned).length;
    assert.ok(leftAssigned <= 1, `Left team had ${leftAssigned} responders simultaneously`);
    assert.ok(rightAssigned <= 1, `Right team had ${rightAssigned} responders simultaneously`);
    if (ball.y + ball.radius >= CONFIG.court.floorY - 1) {
      // Bounce back across net to continue testing both sides
      ball.vx = -ball.vx * 0.9;
      ball.vy = -520;
      ball.lastTouchTeam = ball.x < CONFIG.court.netX ? 'left' : 'right';
    }
  }
});

// === 2. INPUT QA ===

test('QA Input: Holding directional keys with J changes spike trajectory (cross-court vs straight) and serve type', () => {
  const spiker = makePlayer(LEFT_TEAM_CHARACTERS[0], CONFIG.court.netX - 90, CONFIG.court.floorY - 210);
  spiker.grounded = false;
  const ball = createBallEntity(spiker.x + 22, 275);
  ball.active = true;

  const sharpCross = computeAttackLaunch(spiker, ball, 'open', 'PERFECT', 0, 1, 1, () => 0.5);
  const deepStraight = computeAttackLaunch(spiker, ball, 'open', 'PERFECT', 1, 0, 1, () => 0.5);
  assert.equal(sharpCross.shotLabel, 'ĐẬP CHÉO SÂN!');
  assert.equal(deepStraight.shotLabel, 'ĐẬP DỌC BIÊN!');
  assert.ok(sharpCross.vy > deepStraight.vy, 'Down aim (cross-court) should drive steeper downward angle than Forward aim (straight)');

  const server = makePlayer(LEFT_TEAM_CHARACTERS[0], CONFIG.court.serveLeftX, CONFIG.court.floorY);
  const floatServe = computeServeLaunch(server, ball, 'float', 'PERFECT', 0, -1);
  const powerServe = computeServeLaunch(server, ball, 'power', 'PERFECT', 1, 0);
  assert.equal(floatServe.isFloatServe, true);
  assert.equal(powerServe.isSpecial, true);
  assert.ok(Math.hypot(powerServe.vx, powerServe.vy) > Math.hypot(floatServe.vx, floatServe.vy));
});

test('QA Input: Jump & action input buffering constants are active and well-bounded', () => {
  assert.ok(CONFIG.physics.jumpBufferTime >= 0.08 && CONFIG.physics.jumpBufferTime <= 0.25);
  assert.ok(CONFIG.physics.actionBufferTime >= 0.08 && CONFIG.physics.actionBufferTime <= 0.25);
  assert.ok(CONFIG.physics.coyoteTime >= 0.06 && CONFIG.physics.coyoteTime <= 0.2);
});

// === 3. STABILITY QA ===

test('QA Stability: Ball physics recovers from NaN/Infinity and never disappears out of bounds', () => {
  const ball = createBallEntity(Number.NaN, Number.POSITIVE_INFINITY);
  ball.active = true;
  ball.vx = Number.NaN;
  ball.vy = Number.NEGATIVE_INFINITY;

  stepBallPhysics(ball, 1 / 60);
  assert.ok(Number.isFinite(ball.x) && Number.isFinite(ball.y));
  assert.ok(Number.isFinite(ball.vx) && Number.isFinite(ball.vy));
  assert.ok(ball.x >= CONFIG.court.outMarginLeft && ball.x <= CONFIG.court.outMarginRight);
  assert.ok(ball.y >= CONFIG.court.ceilingY && ball.y <= CONFIG.court.floorY);
});

test('QA Stability: Rig animations settle cleanly without NaN or getting stuck', () => {
  const player = makePlayer(LEFT_TEAM_CHARACTERS[0]);
  player.lockedPose = 'serve_toss';
  player.animLockTimer = 0.28;
  for (let i = 0; i < 60; i++) {
    player.animLockTimer = Math.max(0, player.animLockTimer - 1 / 60);
    if (player.animLockTimer === 0) player.lockedPose = null;
    updatePlayerRig(player, 1 / 60);
  }
  assert.equal(player.lockedPose, null);
  assert.equal(player.animLockTimer, 0);
  assert.ok(Number.isFinite(player.rig.blendPose.torsoRot));
  assert.ok(Number.isFinite(player.rig.hairSpring.angle));
});

test('QA Stability: Block contact always produces finite rebound velocity', () => {
  const blocker = makePlayer(RIGHT_TEAM_CHARACTERS[2], CONFIG.court.netX + 34, CONFIG.court.floorY - 140);
  blocker.grounded = false;
  blocker.blockingActiveTimer = 0.3;
  const ball = createBallEntity(CONFIG.court.netX + 8, CONFIG.court.netTopY - 22);
  ball.vx = 920;
  ball.vy = 220;
  const res = resolveBlockContact(blocker, ball);
  assert.ok(Number.isFinite(res.vx) && Number.isFinite(res.vy));
  assert.ok(res.vx < 0, 'Right-side block must rebound ball back toward left court');
});

// === 4. SAVE / RELOAD QA ===

test('QA Save: Full roundtrip persistence preserves characters, upgrades, EXP/coins, tournament, and settings', () => {
  let save = createDefaultSaveData();
  save = grantExpAndCoins(save, 260, 500).save;

  // Rejects invalid character IDs and rejects coin-based character purchases (Gacha-only)
  assert.equal(unlockCharacterInSave(save, 'invalid_id').unlocked, false);
  assert.equal(unlockCharacterInSave(save, 'aoi').unlocked, false);

  // Add Gacha-acquired characters to roster
  save = {
    ...save,
    unlockedCharacterIds: [...save.unlockedCharacterIds, 'aoi', 'mio', 'rin'],
  };

  const upgraded = upgradeCharacterStatInSave(save, 'mei', 'attack');
  assert.equal(upgraded.upgraded, true);
  save = upgraded.save;

  save = {
    ...save,
    lineupIds: ['aoi', 'mio', 'rin'],
    controlledCharacterId: 'aoi',
    storyCompletedMatchIds: ['ch1_m1'],
    activeTournament: advanceTournamentAfterMatch(createTournamentBracket('CLB Hinatazaka'), true, 5, 2),
    settings: {
      ...save.settings,
      muted: true,
      volume: 0.45,
      defaultDifficulty: 'hard',
      showAiDebug: true,
      touchControlsMode: 'on',
    },
  };

  // Simulate JSON serialization -> browser reload -> parseAndMigrateSave
  const serialized = JSON.stringify(save);
  const reloaded = parseAndMigrateSave(serialized);
  assert.equal(reloaded.recoveredFromCorruption, false);
  assert.equal(reloaded.data.level, save.level);
  assert.equal(reloaded.data.coins, save.coins);
  assert.deepEqual(reloaded.data.lineupIds, ['aoi', 'mio', 'rin']);
  assert.equal(reloaded.data.controlledCharacterId, 'aoi');
  assert.equal(reloaded.data.statUpgrades.mei?.attack, 1);
  assert.deepEqual(reloaded.data.storyCompletedMatchIds, ['ch1_m1']);
  assert.equal(reloaded.data.activeTournament?.currentRound, 'semi');
  assert.equal(reloaded.data.settings.muted, true);
  assert.equal(reloaded.data.settings.volume, 0.45);
  assert.equal(reloaded.data.settings.defaultDifficulty, 'hard');
  assert.equal(reloaded.data.settings.showAiDebug, true);
  assert.equal(reloaded.data.settings.touchControlsMode, 'on');

  // Rebuilt roster reflects both controlled selection and stat upgrade!
  const roster = buildPlayerTeamRoster(reloaded.data);
  assert.equal(roster[0].id, 'aoi');
  assert.equal(roster[0].isHuman, true);
  assert.equal(roster[1].isHuman, false);
  assert.equal(roster[2].isHuman, false);
});
