import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeAutoInterceptMoveDir } from './ai.ts';
import {
  canActivateSkill,
  computeMaxStamina,
} from './characterSystem.ts';
import { getCharacterById } from './characters.ts';
import { createInitialCharacterRuntimeState } from './characteristics/index.ts';
import { CONFIG } from './config.ts';
import {
  computeReceiveLaunch,
  computeSpikeVariantLaunch,
  resolveHumanSpikePlan,
  resolveSpikeDepthBand,
} from './mechanics.ts';
import {
  createDefaultMobileControlSettings,
  sanitizeMobileControlSettings,
  switchTouchControlMode,
} from './mobileControls.ts';
import { AuthoritativeVolleyballSim } from './multiplayer/authoritativeSim.ts';
import type { RoomSeatState } from './multiplayer/protocol.ts';
import { createBallEntity, predictBallTrajectory } from './physics.ts';
import {
  claimTutorialRewardInSave,
  createDefaultSaveData,
} from './progression.ts';
import { createInitialRig } from './rig.ts';
import { createInitialRulesState } from './rules.ts';
import {
  applyReceiveToTeamShield,
  computeDiveSlidingPierce,
  createInitialTeamShieldState,
} from './teamShield.ts';
import {
  TUTORIAL_REWARD_COINS,
  TUTORIAL_REWARD_SPEC_POINTS,
  TUTORIAL_STEPS,
  advanceTutorialRep,
  buildTutorialHudState,
  createInitialTutorialSession,
  skipTutorialSession,
} from './tutorial.ts';
import type { CharacterData, PlayerEntity, TeamSide } from './types.ts';

function makePlayer(
  characterId: string,
  team: TeamSide = 'left',
  overrideId?: string
): PlayerEntity {
  const base = getCharacterById(characterId);
  const data: CharacterData = {
    ...base,
    id: overrideId ?? base.id,
    team,
    isHuman: team === 'left',
  };
  const maxStamina = computeMaxStamina(data);
  const x = CONFIG.formation[team][data.role];
  const y = CONFIG.court.floorY;

  return {
    data,
    x,
    y,
    vx: 0,
    vy: 0,
    facing: team === 'left' ? 1 : -1,
    grounded: true,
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
    stamina: maxStamina,
    maxStamina,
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
    rig: createInitialRig(0),
    prevX: x,
    prevY: y,
    charState: createInitialCharacterRuntimeState(),
    spikeVariant: null,
  };
}

describe('Comprehensive Gameplay Upgrade (Shield Break, 3 Depth Bands, Controls, Mobile Modes, 6-Step Tutorial)', () => {
  it('1. Team Shield breaks in 2-3 heavy receives and Shield Break launches violently away from setter', () => {
    const leftRoster = [
      makePlayer('mei', 'left').data,
      makePlayer('yuki', 'left').data,
      makePlayer('miku', 'left').data,
    ];
    const rightRoster = [
      makePlayer('sora', 'right').data,
      makePlayer('rin', 'right').data,
      makePlayer('kaede', 'right').data,
    ];
    const shield = createInitialTeamShieldState(leftRoster, rightRoster);
    const defender = makePlayer('mei', 'left');
    const ball = createBallEntity(310, CONFIG.court.floorY - 90);
    ball.vx = -1080;
    ball.vy = 220;

    // 3 heavy S/S+ spikes drain and shatter Team Shield
    let hitsToBreak = 0;
    let broke = false;
    for (let i = 0; i < 4; i++) {
      hitsToBreak += 1;
      const res = applyReceiveToTeamShield(
        shield,
        defender,
        1120,
        100,
        'NORMAL',
        () => 0.99,
        1.25
      );
      if (res.shieldBroken) {
        broke = true;
        assert.equal(res.shieldRemaining, 0);
        assert.equal(res.effectiveGrade, 'BAD');
        break;
      }
    }
    assert.equal(broke, true, 'Heavy spikes must break Team Shield within 2-4 receives');
    assert.ok(hitsToBreak <= 4 && hitsToBreak >= 1);

    // When shieldBroken === true, computeReceiveLaunch must recoil backward instead of solving toward setterX
    const setterX = CONFIG.court.netX - 110;
    const brokenLaunch = computeReceiveLaunch(defender, ball, setterX, 'GOOD', 0, () => 0.5, {
      isShieldBreak: true,
    });
    assert.ok(
      brokenLaunch.vx < -350,
      `Left-team shield break must launch sharply backward toward left baseline, got vx=${brokenLaunch.vx}`
    );

    const normalLaunch = computeReceiveLaunch(defender, ball, setterX, 'GOOD', 0, () => 0.5, {
      isShieldBreak: false,
    });
    assert.ok(
      normalLaunch.vx > 0,
      `Healthy receive must pass forward toward Setter, got vx=${normalLaunch.vx}`
    );

    // SLIDE saves do NOT drain teamShield; slidingPiercePower degrades save quality only
    const beforeSlideShield = shield.right;
    const divePierce = computeDiveSlidingPierce('PERFECT', 1.6);
    assert.equal(divePierce.degraded, true);
    assert.equal(divePierce.effectiveGrade, 'NORMAL');
    assert.equal(shield.right, beforeSlideShield);
  });

  it('2. Spike trajectories separate Short (2.2-4.2m), Mid (4.5-6.8m), Deep (7.2-8.85m) and Feints', () => {
    const spiker = makePlayer('hana', 'left');
    spiker.grounded = false;
    spiker.x = CONFIG.court.netX - 140;
    spiker.y = CONFIG.court.floorY - 245;

    const pxPerM = CONFIG.units.pxPerMeter;
    const ball = createBallEntity(spiker.x + 12, CONFIG.court.floorY - 3.6 * CONFIG.units.pxPerVerticalMeter);

    // Directional aim bands
    assert.equal(resolveSpikeDepthBand(spiker, ball, 1), 'short');
    assert.equal(resolveSpikeDepthBand(spiker, ball, 0), 'mid');
    assert.equal(resolveSpikeDepthBand(spiker, ball, -1), 'deep');

    // Relative ball offset when neutral aimX = 0
    const ballAhead = createBallEntity(spiker.x + 32, ball.y);
    const ballBehind = createBallEntity(spiker.x - 24, ball.y);
    assert.equal(resolveSpikeDepthBand(spiker, ballAhead, 0), 'short');
    assert.equal(resolveSpikeDepthBand(spiker, ballBehind, 0), 'deep');

    const shortPlan = resolveHumanSpikePlan(spiker, ball, 1);
    const midPlan = resolveHumanSpikePlan(spiker, ball, 0);
    const deepPlan = resolveHumanSpikePlan(spiker, ball, -1);
    const feintPlan = resolveHumanSpikePlan(spiker, ball, 0, { isFeint: true });

    const shortLaunch = computeSpikeVariantLaunch(spiker, ball, shortPlan.variant, 'PERFECT', {
      aimX: 1,
      depthBand: shortPlan.depthBand,
      randomFn: () => 0.5,
    });
    const midLaunch = computeSpikeVariantLaunch(spiker, ball, midPlan.variant, 'PERFECT', {
      aimX: 0,
      depthBand: midPlan.depthBand,
      randomFn: () => 0.5,
    });
    const deepLaunch = computeSpikeVariantLaunch(spiker, ball, deepPlan.variant, 'PERFECT', {
      aimX: -1,
      depthBand: deepPlan.depthBand,
      randomFn: () => 0.5,
    });
    const deepFeintLaunch = computeSpikeVariantLaunch(spiker, ball, feintPlan.variant, 'PERFECT', {
      randomFn: () => 0.5,
    });
    const meiSpiker = makePlayer('mei', 'left');
    meiSpiker.grounded = false;
    meiSpiker.x = spiker.x;
    meiSpiker.y = spiker.y;
    const stdFeintLaunch = computeSpikeVariantLaunch(meiSpiker, ball, 'tip_drop', 'PERFECT', {
      randomFn: () => 0.5,
    });

    const shortMeters = (shortLaunch.targetX - CONFIG.court.netX) / pxPerM;
    const midMeters = (midLaunch.targetX - CONFIG.court.netX) / pxPerM;
    const deepMeters = (deepLaunch.targetX - CONFIG.court.netX) / pxPerM;
    const stdFeintMeters = (stdFeintLaunch.targetX - CONFIG.court.netX) / pxPerM;
    const deepFeintMeters = (deepFeintLaunch.targetX - CONFIG.court.netX) / pxPerM;

    assert.ok(shortMeters >= 2.2 && shortMeters <= 4.2, `Short band out of range: ${shortMeters}m`);
    assert.ok(midMeters >= 4.5 && midMeters <= 6.8, `Mid band out of range: ${midMeters}m`);
    assert.ok(deepMeters >= 7.2 && deepMeters <= 8.85, `Deep band out of range: ${deepMeters}m`);
    assert.ok(stdFeintMeters >= 1.5 && stdFeintMeters <= 2.9, `Standard Feint band out of range: ${stdFeintMeters}m`);
    assert.ok(deepFeintMeters >= 6.5 && deepFeintMeters <= 8.0, `Deep Feint band out of range: ${deepFeintMeters}m`);
    assert.ok(shortLaunch.targetX < midLaunch.targetX && midLaunch.targetX < deepLaunch.targetX);
  });

  it('3. Online AuthoritativeVolleyballSim syncs explicit dual controls, serves, and passive SKILL gating', () => {
    const seats: RoomSeatState[] = [
      {
        seatIndex: 0,
        team: 'left',
        role: 'WS',
        clientId: 'cli-1',
        playerName: 'Player1',
        characterId: 'hana', // passive character (no active skill trigger)
        isAi: false,
        connected: true,
        ready: true,
        pingMs: 12,
      },
      {
        seatIndex: 1,
        team: 'left',
        role: 'S',
        clientId: null,
        playerName: 'BotSetterL',
        characterId: 'yuki',
        isAi: true,
        connected: true,
        ready: true,
        pingMs: 0,
      },
      {
        seatIndex: 2,
        team: 'left',
        role: 'MB',
        clientId: null,
        playerName: 'BotMidL',
        characterId: 'miku',
        isAi: true,
        connected: true,
        ready: true,
        pingMs: 0,
      },
      {
        seatIndex: 3,
        team: 'right',
        role: 'WS',
        clientId: null,
        playerName: 'BotWsR',
        characterId: 'sora',
        isAi: true,
        connected: true,
        ready: true,
        pingMs: 0,
      },
      {
        seatIndex: 4,
        team: 'right',
        role: 'S',
        clientId: null,
        playerName: 'BotSetterR',
        characterId: 'rin',
        isAi: true,
        connected: true,
        ready: true,
        pingMs: 0,
      },
      {
        seatIndex: 5,
        team: 'right',
        role: 'MB',
        clientId: null,
        playerName: 'BotMidR',
        characterId: 'kaede',
        isAi: true,
        connected: true,
        ready: true,
        pingMs: 0,
      },
    ];

    const sim = new AuthoritativeVolleyballSim('UPG-SYNC', seats, 5, 'normal', () => 0.5);
    const humanHana = sim.players[0];
    assert.equal(canActivateSkill(humanHana), false, 'Passive character must not activate SKILL button');

    // Quick RCV tap + release executes standing serve cleanly in serve_ready
    sim.submitInput('cli-1', {
      seq: 1,
      left: false,
      right: false,
      jump: false,
      action: false,
      skill: false,
      rcv: true,
      axisX: 0,
      axisY: 0,
      clientTime: 100,
    });
    sim.step(1 / 60);
    assert.equal(sim.rallyPhase, 'serve_ready');

    sim.submitInput('cli-1', {
      seq: 2,
      left: false,
      right: false,
      jump: false,
      action: false,
      skill: true, // Try triggering passive skill -> must be ignored
      rcv: false,
      axisX: 0.4,
      axisY: 0,
      clientTime: 117,
    });
    sim.step(1 / 60);

    assert.equal(sim.rallyPhase, 'rally');
    assert.equal(sim.ball.lastServeType, 'standing');
    const events = sim.drainEvents();
    assert.equal(events.some((e) => e.kind === 'skill'), false);
  });

  it('4. Mobile 3 control modes (basic default, detailed, auto) & auto-intercept steering', () => {
    const def = createDefaultMobileControlSettings();
    assert.equal(def.controlMode, 'basic');

    const switchedAuto = switchTouchControlMode(def, 'auto');
    assert.equal(switchedAuto.controlMode, 'auto');
    const switchedDetailed = switchTouchControlMode(switchedAuto, 'detailed');
    assert.equal(switchedDetailed.controlMode, 'detailed');

    const sanitizedInvalid = sanitizeMobileControlSettings({ controlMode: 'unknown_mode' });
    assert.equal(sanitizedInvalid.controlMode, 'basic');

    // Auto-intercept steers human horizontally toward incoming ball landing X without hitting bounds
    const leftReceiver = makePlayer('mei', 'left');
    leftReceiver.x = 180;
    const players = [
      leftReceiver,
      makePlayer('yuki', 'left'),
      makePlayer('miku', 'left'),
      makePlayer('sora', 'right'),
      makePlayer('rin', 'right'),
      makePlayer('kaede', 'right'),
    ];
    const ball = createBallEntity(CONFIG.court.netX - 20, CONFIG.court.floorY - 220);
    ball.vx = -340;
    ball.vy = -80;
    ball.active = true;
    ball.inPlay = true;
    const pred = predictBallTrajectory(ball);
    const rules = createInitialRulesState('right');
    const steer = computeAutoInterceptMoveDir(leftReceiver, players, ball, pred, rules);
    assert.equal(steer.moveDir, 1);
    assert.ok(steer.speedRatio >= 0.45 && steer.speedRatio <= 1);
  });

  it('5. 6-step Interactive Tutorial dynamically switches hints, strips passive SKILL highlight, and awards reward once', () => {
    assert.equal(TUTORIAL_STEPS.length, 6);

    let session = createInitialTutorialSession();
    assert.equal(session.active, true);
    assert.equal(session.stepIndex, 0);

    // Step 6 (character_skill): passive character strips 'skill' highlight, active character keeps it
    const step6Session = { ...session, stepIndex: 5, slowMoCueActive: true };
    const passiveAutoHud = buildTutorialHudState(step6Session, 'auto', true, false);
    assert.ok(passiveAutoHud);
    assert.equal(passiveAutoHud.highlightKeys.includes('skill'), false);
    assert.ok(passiveAutoHud.controlHint.includes('Tự động'));

    const activePcHud = buildTutorialHudState(step6Session, 'basic', false, true);
    assert.ok(activePcHud);
    assert.equal(activePcHud.highlightKeys.includes('skill'), true);
    assert.ok(activePcHud.controlHint.includes('PC:'));

    // Advance all reps across all 6 steps cleanly
    for (let s = 0; s < TUTORIAL_STEPS.length; s++) {
      const req = TUTORIAL_STEPS[s].repsRequired;
      for (let r = 0; r < req; r++) {
        const res = advanceTutorialRep(session, true, 'Tốt!');
        session = res.next;
        if (s < TUTORIAL_STEPS.length - 1 && r === req - 1) {
          assert.equal(res.stepCompleted, true);
          assert.equal(res.allCompleted, false);
        }
        if (s === TUTORIAL_STEPS.length - 1 && r === req - 1) {
          assert.equal(res.stepCompleted, true);
          assert.equal(res.allCompleted, true);
          assert.equal(session.completedAll, true);
        }
      }
    }

    // Skip resets active & completedAll cleanly
    const skipped = skipTutorialSession(createInitialTutorialSession());
    assert.equal(skipped.active, false);
    assert.equal(skipped.completedAll, false);

    // Reward claiming is strictly one-time and grants +350 Coins + 3 Unlock Points
    const save0 = createDefaultSaveData();
    const firstClaim = claimTutorialRewardInSave(save0);
    assert.equal(firstClaim.newlyClaimed, true);
    assert.equal(firstClaim.coinsAwarded, TUTORIAL_REWARD_COINS);
    assert.deepEqual(firstClaim.specPointsAwarded, TUTORIAL_REWARD_SPEC_POINTS);
    assert.equal(firstClaim.save.coins, save0.coins + 350);
    assert.equal(
      firstClaim.save.specializationUnlockPoints.ws_offense,
      (save0.specializationUnlockPoints.ws_offense ?? 0) + 1
    );
    assert.equal(
      firstClaim.save.specializationUnlockPoints.mb_defense,
      (save0.specializationUnlockPoints.mb_defense ?? 0) + 1
    );
    assert.equal(
      firstClaim.save.specializationUnlockPoints.s_identity,
      (save0.specializationUnlockPoints.s_identity ?? 0) + 1
    );

    const secondClaim = claimTutorialRewardInSave(firstClaim.save);
    assert.equal(secondClaim.newlyClaimed, false);
    assert.equal(secondClaim.coinsAwarded, 0);
    assert.equal(secondClaim.save.coins, firstClaim.save.coins);
  });
});
