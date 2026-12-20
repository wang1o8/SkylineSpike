import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from './config';
import {
  LEFT_TEAM_CHARACTERS as LEFT_TEAM,
  RIGHT_TEAM_CHARACTERS as RIGHT_TEAM,
} from './characters';
import { createBallEntity, predictBallTrajectory } from './physics';
import { createInitialRig } from './rig';
import {
  computeAttackLaunch,
  computeDiveSaveLaunch,
  computeReceiveLaunch,
  computeSetLaunch,
  evaluateContactPointSpike,
} from './mechanics';
import {
  applyReceiveToTeamShield,
  createInitialTeamShieldState,
} from './teamShield';
import {
  SETTER_CHARACTER_PERSONALITY_MAP,
  SETTER_PERSONALITIES,
  getSetterPersonality,
} from './setterPersonality';
import { TeamAICoordinator, getBlockReactionDelaySec } from './ai';
import { createInitialRulesState } from './rules';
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

test('Contact-Point Spike: front-of-forehead slams steeper than behind-head, and low/late risks net clip on Normal/Hard', () => {
  const spiker = makePlayer(LEFT_TEAM[0], CONFIG.court.netX - 95, CONFIG.court.floorY - 178);
  spiker.grounded = false;

  // High in front of forehead (SWEET_FRONT)
  const frontBall = createBallEntity(spiker.x + 28, CONFIG.court.netTopY - 76);
  const frontEval = evaluateContactPointSpike(spiker, frontBall, 'open', 'PERFECT', 0, 0, 'normal');
  assert.equal(frontEval.zone, 'SWEET_FRONT');
  assert.ok(frontEval.speedBonusMult > 1.0);

  // Behind head (BEHIND_HEAD)
  const behindBall = createBallEntity(spiker.x - 24, CONFIG.court.netTopY - 68);
  const behindEval = evaluateContactPointSpike(spiker, behindBall, 'open', 'GOOD', 0, 0, 'normal');
  assert.equal(behindEval.zone, 'BEHIND_HEAD');
  assert.equal(behindEval.allowOutError, true);

  assert.ok(
    frontEval.angleDeg > behindEval.angleDeg + 14,
    `Expected front slam angle (${frontEval.angleDeg}) to be much steeper than behind-head (${behindEval.angleDeg})`
  );

  const frontLaunch = computeAttackLaunch(spiker, frontBall, 'open', 'PERFECT', 0, 0, 1.0, () => 0.5, false, 'normal');
  const behindLaunch = computeAttackLaunch(spiker, behindBall, 'open', 'GOOD', 0, 0, 1.0, () => 0.5, false, 'normal');
  assert.equal(frontLaunch.contactZone, 'SWEET_FRONT');
  assert.equal(behindLaunch.contactZone, 'BEHIND_HEAD');
  assert.ok(frontLaunch.angleDeg > behindLaunch.angleDeg + 10);

  // Low/late contact below tape risks genuine net clip on Normal/Hard, gently assisted on Easy
  const lowBall = createBallEntity(spiker.x + 16, CONFIG.court.netTopY - 4);
  const lowHard = evaluateContactPointSpike(spiker, lowBall, 'open', 'NORMAL', 0, 0, 'hard');
  const lowEasy = evaluateContactPointSpike(spiker, lowBall, 'open', 'NORMAL', 0, 0, 'easy');
  assert.equal(lowHard.zone, 'LOW_LATE');
  assert.equal(lowHard.allowNetError, true);
  assert.equal(lowEasy.allowNetError, false);
});

test('Standing Receive vs Sliding Dive tradeoff and Low-Shield (<35%) Overpass / Chance Ball for both teams', () => {
  const defenderLeft = makePlayer(LEFT_TEAM[0], 340, CONFIG.court.floorY);
  const defenderRight = makePlayer(RIGHT_TEAM[0], 940, CONFIG.court.floorY);
  const ball = createBallEntity(340, CONFIG.court.floorY - 48);
  ball.vx = -860;
  ball.vy = 260;

  // Standing Receive vs Sliding Dive: Dive produces a dramatically higher Emergency Bump
  const standing = computeReceiveLaunch(defenderLeft, ball, 500, 'GOOD', 0, () => 0.5);
  const sliding = computeDiveSaveLaunch(defenderLeft, ball, 500, 'GOOD', 0, () => 0.5);
  assert.equal(sliding.isEmergencyHighBump, true);
  assert.ok(
    sliding.vy < standing.vy - 30,
    `Expected Sliding Dive vy (${sliding.vy}) to pop much higher (more negative) than Standing Receive (${standing.vy})`
  );

  // Emergency pass prevents Setter from executing fast/quick tempo
  const setter = makePlayer(LEFT_TEAM[1], 510, CONFIG.court.floorY);
  const emergencySet = computeSetLaunch(setter, ball, 'quick', false, null, 0, 0, { isEmergencyPass: true });
  assert.equal(emergencySet.setStyle, 'open');

  // Low-Shield (<35%) triggers degradation & Overpass for BOTH left (human) and right (AI) teams
  // Start at 34% shield and absorb a medium-heavy spike so Shield stays > 0 (not broken) yet < 35%
  const shield = createInitialTeamShieldState(LEFT_TEAM, RIGHT_TEAM);
  shield.left = Math.round(shield.maxLeft * 0.34);
  shield.right = Math.round(shield.maxRight * 0.34);

  const leftRes = applyReceiveToTeamShield(shield, defenderLeft, 720, 74, 'GOOD', () => 0.05);
  assert.equal(leftRes.shieldBroken, false);
  assert.equal(leftRes.lowShieldDegraded, true);
  assert.equal(leftRes.isOverpass, true);
  assert.equal(shield.rightChanceBallActive, true, 'Left Overpass should grant Chance Ball to Right');

  const rightRes = applyReceiveToTeamShield(shield, defenderRight, 720, 74, 'GOOD', () => 0.05);
  assert.equal(rightRes.shieldBroken, false);
  assert.equal(rightRes.lowShieldDegraded, true);
  assert.equal(rightRes.isOverpass, true);
  assert.equal(shield.leftChanceBallActive, true, 'Right Overpass should grant Chance Ball to Left');

  // Overpass launch trajectory actually crosses over the net toward opponent side!
  const overpassLaunch = computeReceiveLaunch(defenderLeft, ball, 500, 'NORMAL', 0, () => 0.5, {
    isOverpass: true,
    lowShieldDegraded: true,
    passQualityFactor: leftRes.passQualityFactor,
  });
  assert.equal(overpassLaunch.isOverpass, true);
  assert.ok(overpassLaunch.vx > 180, `Expected left overpass vx > 180 toward opponent court, got ${overpassLaunch.vx}`);
});

test('all 9 Setters map to 4 distinct SetterPersonalities and alter set trajectory & callout', () => {
  const allSetters = ['mio', 'tsubaki', 'hinata', 'haru', 'sena', 'yuki', 'celeste', 'nana', 'cn_nghiem'];
  const seen = new Set<string>();
  for (const id of allSetters) {
    assert.ok(SETTER_CHARACTER_PERSONALITY_MAP[id], `Setter ${id} missing from personality map`);
    const prof = getSetterPersonality(id);
    seen.add(prof.id);
    assert.ok(prof.calloutLabel.length > 0);
  }
  assert.equal(seen.size, Object.keys(SETTER_PERSONALITIES).length);

  // Verify high_net sets loftier than quick_mb for the exact same input
  const highSetter = makePlayer({ ...LEFT_TEAM[1], id: 'mio', role: 'S' }, 510, CONFIG.court.floorY);
  const quickSetter = makePlayer({ ...LEFT_TEAM[1], id: 'haru', role: 'S' }, 510, CONFIG.court.floorY);
  const setBall = createBallEntity(510, CONFIG.court.floorY - 125);
  const highRes = computeSetLaunch(highSetter, setBall, 'open', false, null, 0, 0);
  const quickRes = computeSetLaunch(quickSetter, setBall, 'open', false, null, 0, 0);
  assert.equal(highRes.setterPersonality, 'high_net');
  assert.equal(quickRes.setterPersonality, 'quick_mb');
  assert.ok(
    highRes.expectedApexY < quickRes.expectedApexY - 18,
    `Expected high_net apexY (${highRes.expectedApexY}) to be higher than quick_mb (${quickRes.expectedApexY})`
  );
});

test('AI Block Baiting waits human reaction delay (115-190ms) and Iron Wall commits Double Block early', () => {
  assert.equal(getBlockReactionDelaySec('easy', 'balanced'), 0.19);
  assert.equal(getBlockReactionDelaySec('normal', 'balanced'), 0.15);
  assert.equal(getBlockReactionDelaySec('hard', 'balanced'), 0.115);
  assert.ok(getBlockReactionDelaySec('normal', 'iron_wall') < getBlockReactionDelaySec('normal', 'balanced'));

  const ai = new TeamAICoordinator();
  ai.setTeamPlayStyle('right', 'iron_wall');

  const leftSpiker = makePlayer(LEFT_TEAM[0], CONFIG.court.netX - 88, CONFIG.court.floorY - 140);
  leftSpiker.grounded = false;
  leftSpiker.vy = -120;
  const rightMB = makePlayer(RIGHT_TEAM[2], CONFIG.court.netX + 68, CONFIG.court.floorY);
  rightMB.aiAssigned = true;
  const rightWS = makePlayer(RIGHT_TEAM[0], CONFIG.court.netX + 102, CONFIG.court.floorY);
  rightWS.aiAssigned = false;
  const rightS = makePlayer(RIGHT_TEAM[1], CONFIG.court.netX + 185, CONFIG.court.floorY);

  const allPlayers = [leftSpiker, rightMB, rightWS, rightS];
  const ball = createBallEntity(leftSpiker.x + 12, CONFIG.court.netTopY - 40);
  ball.active = true;
  ball.inPlay = true;
  ball.vx = 15;
  ball.vy = -30;

  const rules = createInitialRulesState('left');
  rules.touchTeam = 'left';
  rules.touchCount = 2;

  // Manually designate rightMB as blocker via internal state for deterministic reaction-delay test
  (ai as unknown as { blockerIdByTeam: Record<string, string | null> }).blockerIdByTeam.right = rightMB.data.id;
  const pred = predictBallTrajectory(ball);

  // At t = 0.05s (< 123ms iron_wall normal reaction delay): spiker jump age accumulates, blocker has not yet reacted
  ai.updatePlayerAI(rightMB, allPlayers, ball, pred, rules, 'normal', 0.05);
  assert.ok(ai.getSpikerJumpAge('left') >= 0.049 && ai.getSpikerJumpAge('left') < 0.12);

  // Advance past reaction delay (total 0.15s) -> MB commits jump AND Iron Wall WS double-blocks!
  const decMB = ai.updatePlayerAI(rightMB, allPlayers, ball, pred, rules, 'normal', 0.10);
  assert.equal(decMB.wantsJump, true, 'AI MB should commit block jump once reaction delay elapses');
  const decWS = ai.updatePlayerAI(rightWS, allPlayers, ball, pred, rules, 'normal', 0.016);
  assert.equal(decWS.wantsJump, true, 'Iron Wall WS should commit early Double Block alongside MB');
});

test('5 TeamPlayStyles produce contrasting set selection (Power Ace -> WS vs Quick Tempo -> MB)', () => {
  const ai = new TeamAICoordinator();
  const setter = makePlayer({ ...RIGHT_TEAM[1], id: 'mio', role: 'S' }, CONFIG.court.netX + 110, CONFIG.court.floorY);
  const mb = makePlayer(RIGHT_TEAM[2], CONFIG.court.netX + 82, CONFIG.court.floorY);
  const ws = makePlayer(RIGHT_TEAM[0], CONFIG.court.netX + 260, CONFIG.court.floorY);
  const opp1 = makePlayer(LEFT_TEAM[0], 380, CONFIG.court.floorY);
  const opp2 = makePlayer(LEFT_TEAM[2], 520, CONFIG.court.floorY);
  const opp3 = makePlayer(LEFT_TEAM[1], 240, CONFIG.court.floorY);
  const all = [setter, mb, ws, opp1, opp2, opp3];
  const rules = createInitialRulesState('right');

  ai.setTeamPlayStyle('right', 'power_ace');
  const powerSet = ai.chooseSetStyle(setter, all, rules, 'hard');
  assert.ok(
    powerSet === 'open' || powerSet === 'pipe',
    `Expected power_ace to funnel to Ace (open/pipe), got ${powerSet}`
  );

  // Quick Tempo with a quick_mb setter should immediately favor quick MB attack
  const quickSetter = makePlayer({ ...RIGHT_TEAM[1], id: 'haru', role: 'S' }, CONFIG.court.netX + 110, CONFIG.court.floorY);
  ai.setTeamPlayStyle('right', 'quick_tempo');
  const quickSet = ai.chooseSetStyle(quickSetter, [quickSetter, mb, ws, opp1, opp2, opp3], rules, 'hard');
  assert.equal(quickSet, 'quick');
});
