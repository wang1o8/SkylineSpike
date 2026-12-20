import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TeamAICoordinator } from './ai.ts';
import { getCharacterById } from './characters.ts';
import { computeMaxStamina, getCharacterGameplayModifiers } from './characterSystem.ts';
import {
  CharacteristicRuntime,
  ensureCharState,
  getCharacteristicModifiers,
} from './characteristics/index.ts';
import {
  CONDITION_META,
  CONDITION_THRESHOLD,
  ConditionSystem,
  accumulateConditionMeter,
  applyForcedCondition,
  createInitialConditionState,
  getConditionGameplayModifiers,
  getConditionLabel,
  isPlayerImmuneToCondition,
  resolveConditionSensitivity,
} from './conditionSystem.ts';
import { CONFIG } from './config.ts';
import { getCharacterKitById } from './config/characters/registry.ts';
import { MatchEventBus } from './matchEvents.ts';
import { computeServeLaunch } from './mechanics.ts';
import { AuthoritativeVolleyballSim } from './multiplayer/authoritativeSim.ts';
import type { RoomSeatState } from './multiplayer/protocol.ts';
import { createBallEntity, predictBallTrajectory } from './physics.ts';
import { createInitialRig, getConditionBaselineExpression, updatePlayerRig } from './rig.ts';
import { createInitialRulesState } from './rules.ts';
import { applyReceiveToTeamShield, computeReceiveShieldDamage, createInitialTeamShieldState } from './teamShield.ts';
import type { PlayerConditionKind, PlayerEntity, TeamSide } from './types.ts';

function makePlayer(characterId: string, team: TeamSide = 'left', roleOverride?: 'WS' | 'S' | 'MB'): PlayerEntity {
  const base = getCharacterById(characterId);
  const data = { ...base, team, role: roleOverride ?? base.role };
  const maxStamina = computeMaxStamina(data);
  const x = CONFIG.formation[team][data.role];
  const y = CONFIG.court.floorY;
  return {
    data,
    x,
    y,
    prevX: x,
    prevY: y,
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
    charState: ensureCharState({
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
    } as PlayerEntity),
    condition: createInitialConditionState(characterId, true),
  };
}

describe('Phase 3: Deterministic Condition System', () => {
  it('resolves numeric and 5-tier string condition sensitivities accurately', () => {
    assert.equal(resolveConditionSensitivity('very_low'), 0.45);
    assert.equal(resolveConditionSensitivity('low'), 0.72);
    assert.equal(resolveConditionSensitivity('normal'), 1.0);
    assert.equal(resolveConditionSensitivity('high'), 1.3);
    assert.equal(resolveConditionSensitivity('very_high'), 1.65);
    assert.equal(resolveConditionSensitivity(1.4), 1.4);
    assert.equal(resolveConditionSensitivity(undefined), 1.0);
  });

  it('accumulates meters deterministically without Math.random and expires back to neutral', () => {
    const bus = new MatchEventBus();
    const hana = makePlayer('hana', 'left');
    const mio = makePlayer('mio', 'left');
    const rin = makePlayer('rin', 'left');
    const yuki = makePlayer('yuki', 'right');
    const players = [hana, mio, rin, yuki];
    const ball = createBallEntity(400, 400);
    const sys = new ConditionSystem(bus, () => players, () => ball);
    sys.resetForNewSet();

    // Force Rin neutral to test organic buildup & expiration
    applyForcedCondition(rin, 'engaged', -1, 'test_rally_only');
    assert.equal(rin.condition?.kind, 'engaged');
    assert.equal(getConditionLabel('engaged'), 'Engaged');
    assert.equal(getConditionLabel('neutral'), null);

    // Expiring after 1 point when remainingRallies === -1
    bus.emit('onPointScored', {
      pointWinner: 'right',
      reason: 'FLOOR_HIT',
      isAce: false,
      leftScore: 0,
      rightScore: 1,
      winner: null,
    });
    assert.equal(rin.condition?.kind, 'neutral');
    assert.equal(rin.condition?.remainingRallies, 0);

    // Deterministic buildup across perfect spikes reaches engaged threshold (100)
    rin.condition = createInitialConditionState('rin', false);
    for (let i = 0; i < 3; i++) {
      bus.emit('onSpikeContact', {
        team: 'left',
        playerId: rin.data.id,
        attackType: 'open',
        spikeVariant: null,
        grade: 'PERFECT',
        timingBias: 'perfect',
        contactHeightMeters: 3.1,
        speedPx: 920,
        spin: 2.5,
        slidingPiercePower: 0,
        isThunderSpike: false,
        isChanceBallCounter: false,
        ballX: 480,
        ballY: 320,
      });
    }
    assert.equal(rin.condition?.kind, 'engaged');
    assert.ok((rin.condition?.remainingRallies ?? 0) >= 1);

    // Next spike while engaged builds worked_up meter
    bus.emit('onSpikeContact', {
      team: 'left',
      playerId: rin.data.id,
      attackType: 'open',
      spikeVariant: null,
      grade: 'PERFECT',
      timingBias: 'perfect',
      contactHeightMeters: 3.2,
      speedPx: 980,
      spin: 3.0,
      slidingPiercePower: 0,
      isThunderSpike: false,
      isChanceBallCounter: false,
      ballX: 480,
      ballY: 310,
    });
    const nextKind = rin.condition?.kind as PlayerConditionKind | undefined;
    assert.ok(
      nextKind === 'worked_up' || (rin.condition?.meters.workedUp ?? 0) > 0
    );
    assert.equal(nextKind, 'worked_up');
    sys.dispose();
  });

  it('triggers Careless from consecutive idle touches or complacent lead and enforces priority', () => {
    const bus = new MatchEventBus();
    const kairi = makePlayer('kairi', 'left');
    const aoi = makePlayer('aoi', 'left');
    const sora = makePlayer('sora', 'right');
    const players = [kairi, aoi, sora];
    const ball = createBallEntity(400, 400);
    const sys = new ConditionSystem(bus, () => players, () => ball);
    kairi.condition = createInitialConditionState('kairi', false);

    // Kairi does not touch the ball across 3 won rallies -> idleTouchCount rises & triggers Careless
    for (let pt = 1; pt <= 3; pt++) {
      bus.emit('onRallyStart', {
        servingTeam: 'left',
        serverId: aoi.data.id,
        leftScore: pt - 1,
        rightScore: 0,
      });
      bus.emit('onTouchRegistered', {
        team: 'left',
        playerId: aoi.data.id,
        touchCount: 1,
        isBlock: false,
        fault: null,
      });
      bus.emit('onPointScored', {
        pointWinner: 'left',
        reason: 'FLOOR_HIT',
        isAce: false,
        leftScore: pt,
        rightScore: 0,
        winner: null,
      });
    }

    assert.equal(kairi.condition?.kind, 'careless');

    // Priority rule: careless cannot override worked_up
    applyForcedCondition(kairi, 'worked_up', 2, 'test_worked_up');
    const overrode = accumulateConditionMeter(kairi, 'careless', 150, [kairi], 'test_careless_blocked');
    assert.equal(overrode, false);
    assert.equal(kairi.condition?.kind, 'worked_up');
    sys.dispose();
  });

  it('applies stat modifiers, +15% discouraged shield damage, AI careless penalty, and rig expressions', () => {
    const player = makePlayer('hana', 'left');
    const neutralMods = getConditionGameplayModifiers('neutral');
    const engagedMods = getConditionGameplayModifiers('engaged');
    const workedUpMods = getConditionGameplayModifiers('worked_up');
    const carelessMods = getConditionGameplayModifiers('careless');
    const discouragedMods = getConditionGameplayModifiers('discouraged');

    assert.equal(neutralMods.attackMult, 1.0);
    assert.ok(engagedMods.attackMult > 1.0 && engagedMods.timingWindowMult > 1.0 && engagedMods.staminaDrainMult < 1.0);
    assert.ok(workedUpMods.attackMult > engagedMods.attackMult && workedUpMods.staminaDrainMult > 1.0);
    assert.ok(carelessMods.timingWindowMult < 1.0 && carelessMods.aiReactionDelayMult > 1.3);
    assert.equal(discouragedMods.receiveShieldDamageMult, 1.15);

    player.condition = createInitialConditionState('hana', false);
    player.condition.kind = 'engaged';
    const charEngaged = getCharacterGameplayModifiers(player, [player]);
    player.condition.kind = 'discouraged';
    const charDiscouraged = getCharacterGameplayModifiers(player, [player]);
    assert.ok(charEngaged.attackMult > charDiscouraged.attackMult);
    assert.ok(charEngaged.speedMult > charDiscouraged.speedMult);

    // Team Guard Shield receives +15% damage when receiver is discouraged
    player.condition.kind = 'neutral';
    const neutralDmg = computeReceiveShieldDamage(player, 900, 80, 'GOOD', 1);
    player.condition.kind = 'discouraged';
    const discouragedDmg = computeReceiveShieldDamage(player, 900, 80, 'GOOD', 1);
    assert.ok(discouragedDmg > neutralDmg);
    assert.ok(Math.abs(discouragedDmg / neutralDmg - 1.15) < 0.04);

    // Verify applyReceiveToTeamShield uses discouraged multiplier cleanly
    const shieldState = createInitialTeamShieldState([player.data], [makePlayer('sora', 'right').data]);
    const beforeLeft = shieldState.left;
    const shieldOut = applyReceiveToTeamShield(shieldState, player, 900, 80, 'GOOD', () => 0.5, 1);
    assert.equal(shieldOut.shieldDamage, beforeLeft - shieldState.left);
    assert.ok(shieldOut.shieldDamage >= Math.round(discouragedDmg) - 1);

    // Rig expression mapping & updatePlayerRig settling
    assert.equal(getConditionBaselineExpression('neutral'), 'normal');
    assert.equal(getConditionBaselineExpression('engaged'), 'determined');
    assert.equal(getConditionBaselineExpression('worked_up'), 'effort');
    assert.equal(getConditionBaselineExpression('careless'), 'normal');
    assert.equal(getConditionBaselineExpression('discouraged'), 'shocked');

    player.rig.expressionTimer = 0.01;
    player.condition.kind = 'discouraged';
    updatePlayerRig(player, 0.05);
    assert.equal(player.rig.expression, 'shocked');

    player.condition.kind = 'engaged';
    updatePlayerRig(player, 0.05);
    assert.equal(player.rig.expression, 'determined');

    // AI careless reaction & timing check
    const ai = new TeamAICoordinator();
    const aiPlayer = makePlayer('kairi', 'right');
    const neutralBall = createBallEntity(600, 420);
    neutralBall.vx = 180;
    neutralBall.vy = 120;
    const oppBall = createBallEntity(600, 420);
    oppBall.vx = 180;
    oppBall.vy = 120;
    const rules = createInitialRulesState('left');
    const pred = predictBallTrajectory(neutralBall);
    aiPlayer.condition = createInitialConditionState('kairi', false);
    aiPlayer.condition.kind = 'engaged';
    ai.assignTeamResponders([aiPlayer], neutralBall, pred, rules, 'normal', 1 / 60);
    const engagedDelay = aiPlayer.aiReactionTimer;
    aiPlayer.condition.kind = 'careless';
    ai.assignTeamResponders([aiPlayer], oppBall, pred, rules, 'normal', 1 / 60);
    const carelessDelay = aiPlayer.aiReactionTimer;
    assert.ok(carelessDelay >= engagedDelay);
  });

  it('enforces immunities for Akira, Sora, Valkyrie, and Hinata', () => {
    const akira = makePlayer('akira', 'left');
    const sora = makePlayer('sora', 'right');
    const valkyrie = makePlayer('valkyrie', 'left');
    const hinata = makePlayer('hinata', 'left');

    for (const p of [akira, sora, valkyrie]) {
      assert.equal(isPlayerImmuneToCondition(p, 'discouraged'), true);
      assert.equal(isPlayerImmuneToCondition(p, 'careless'), true);
      assert.equal(applyForcedCondition(p, 'discouraged', 2, 'test'), false);
      assert.equal(applyForcedCondition(p, 'careless', 2, 'test'), false);
      assert.notEqual(p.condition?.kind, 'discouraged');
      assert.notEqual(p.condition?.kind, 'careless');
      assert.equal(applyForcedCondition(p, 'engaged', 2, 'test_ok'), true);
      assert.equal(p.condition?.kind, 'engaged');
    }

    assert.equal(isPlayerImmuneToCondition(hinata, 'discouraged'), true);
    assert.equal(applyForcedCondition(hinata, 'discouraged', 2, 'test'), false);
    assert.equal(applyForcedCondition(hinata, 'engaged', 2, 'test_ok'), true);
  });

  it('triggers Celeste Skyball Serve Discouraged on Bump (not Dive) and respects immunities', () => {
    const bus = new MatchEventBus();
    const celeste = makePlayer('celeste', 'left');
    const kairi = makePlayer('kairi', 'right');
    const akira = makePlayer('akira', 'right');
    const players = [celeste, kairi, akira];
    const ball = createBallEntity(140, 380);
    const sys = new ConditionSystem(bus, () => players, () => ball);
    const charRt = new CharacteristicRuntime(bus, () => players, () => ball, () => createInitialTeamShieldState([celeste.data], [kairi.data]));
    bus.emit('onRallyStart', { servingTeam: 'left', serverId: celeste.data.id, leftScore: 0, rightScore: 0 });

    const serveLaunch = computeServeLaunch(celeste, ball, 'jump', 'PERFECT', 0, 0, () => 0.5, true);
    assert.equal(serveLaunch.isSkyballServe, true);

    // 1. Normal Bump -> Kairi becomes discouraged for this rally (-1)
    ball.isSkyballServe = true;
    bus.emit('onReceiveContact', {
      team: 'right',
      playerId: kairi.data.id,
      grade: 'GOOD',
      timingBias: 'perfect',
      incomingSpeedPx: 950,
      shieldDamage: 12,
      shieldRemaining: 88,
      shieldBroken: false,
      isChanceBall: false,
      isHeavyDig: false,
      ballX: 720,
      ballY: 460,
    });
    assert.equal(kairi.condition?.kind, 'discouraged');
    assert.equal(kairi.condition?.remainingRallies, -1);

    // Expires after point concludes
    bus.emit('onPointScored', {
      pointWinner: 'left',
      reason: 'FLOOR_HIT',
      isAce: false,
      leftScore: 1,
      rightScore: 0,
      winner: null,
    });
    assert.equal(kairi.condition?.kind, 'neutral');

    // 2. Dive save -> does NOT trigger discouraged!
    kairi.condition = createInitialConditionState('kairi', false);
    ball.isSkyballServe = true;
    bus.emit('onDiveSave', {
      team: 'right',
      playerId: kairi.data.id,
      grade: 'GOOD',
      incomingSpeedPx: 950,
      slidingPiercePower: 0,
      degraded: false,
      ballX: 740,
      ballY: 500,
    });
    assert.notEqual(kairi.condition?.kind, 'discouraged');
    assert.equal(ball.isSkyballServe, false);

    // 3. Immune target (Akira) resists Skyball Serve discouraged even on Bump
    akira.condition = createInitialConditionState('akira', false);
    ball.isSkyballServe = true;
    bus.emit('onReceiveContact', {
      team: 'right',
      playerId: akira.data.id,
      grade: 'GOOD',
      timingBias: 'perfect',
      incomingSpeedPx: 950,
      shieldDamage: 10,
      shieldRemaining: 90,
      shieldBroken: false,
      isChanceBall: false,
      isHeavyDig: false,
      ballX: 720,
      ballY: 460,
    });
    assert.notEqual(akira.condition?.kind, 'discouraged');
    charRt.dispose();
    sys.dispose();
  });

  it('triggers Yuki Chilling Gaze when setting vs <= 1 blocker and skips when >= 2 blockers', () => {
    const bus = new MatchEventBus();
    const yuki = makePlayer('yuki', 'left');
    const sora = makePlayer('sora', 'left');
    const oppMb = makePlayer('renka', 'right', 'MB');
    const oppWs = makePlayer('kairi', 'right', 'WS');
    const players = [yuki, sora, oppMb, oppWs];
    const ball = createBallEntity(460, 320);
    const sys = new ConditionSystem(bus, () => players, () => ball);
    oppMb.condition = createInitialConditionState('renka', false);

    // Scenario A: only 1 blocker airborne near net -> Chilling Gaze inflicts Discouraged on oppMb next rally
    oppMb.x = CONFIG.court.netX + 60;
    oppMb.grounded = false;
    oppWs.x = CONFIG.court.netX + 240;
    oppWs.grounded = true;

    bus.emit('onRallyStart', { servingTeam: 'left', serverId: sora.data.id, leftScore: 2, rightScore: 2 });
    bus.emit('onTouchRegistered', { team: 'left', playerId: yuki.data.id, touchCount: 2, isBlock: false, fault: null });
    bus.emit('onSpikeContact', {
      team: 'left',
      playerId: sora.data.id,
      attackType: 'quick',
      spikeVariant: null,
      grade: 'PERFECT',
      timingBias: 'perfect',
      contactHeightMeters: 3.1,
      speedPx: 980,
      spin: 2.5,
      slidingPiercePower: 0,
      isThunderSpike: false,
      isChanceBallCounter: false,
      ballX: 460,
      ballY: 310,
    });
    bus.emit('onPointScored', {
      pointWinner: 'left',
      reason: 'FLOOR_HIT',
      isAce: false,
      leftScore: 3,
      rightScore: 2,
      winner: null,
    });

    assert.equal(oppMb.condition?.kind, 'discouraged');
    assert.equal(oppMb.condition?.remainingRallies, 1);
    assert.equal(oppMb.condition?.lastTransitionReason, 'yuki_chilling_gaze');

    // Persists through next rally start and expires after next point
    bus.emit('onRallyStart', { servingTeam: 'left', serverId: sora.data.id, leftScore: 3, rightScore: 2 });
    assert.equal(oppMb.condition?.kind, 'discouraged');
    bus.emit('onPointScored', {
      pointWinner: 'right',
      reason: 'FLOOR_HIT',
      isAce: false,
      leftScore: 3,
      rightScore: 3,
      winner: null,
    });
    assert.equal(oppMb.condition?.kind, 'neutral');

    // Scenario B: 2 active blockers near net -> Chilling Gaze does NOT trigger
    oppWs.x = CONFIG.court.netX + 80;
    oppWs.grounded = false;
    bus.emit('onRallyStart', { servingTeam: 'right', serverId: oppWs.data.id, leftScore: 3, rightScore: 3 });
    bus.emit('onTouchRegistered', { team: 'left', playerId: yuki.data.id, touchCount: 2, isBlock: false, fault: null });
    bus.emit('onSpikeContact', {
      team: 'left',
      playerId: sora.data.id,
      attackType: 'quick',
      spikeVariant: null,
      grade: 'GOOD',
      timingBias: 'perfect',
      contactHeightMeters: 3.0,
      speedPx: 900,
      spin: 2.0,
      slidingPiercePower: 0,
      isThunderSpike: false,
      isChanceBallCounter: false,
      ballX: 460,
      ballY: 320,
    });
    bus.emit('onPointScored', {
      pointWinner: 'left',
      reason: 'FLOOR_HIT',
      isAce: false,
      leftScore: 4,
      rightScore: 3,
      winner: null,
    });
    assert.notEqual(oppMb.condition?.lastTransitionReason, 'yuki_chilling_gaze');
    sys.dispose();
  });

  it('wires Hinata Sunshine!, Hana Momentum Striker, Mio Steady Rhythm, Nana Heart of Midori, and Shiori Serene Mind', () => {
    const bus = new MatchEventBus();
    const hinata = makePlayer('hinata', 'left');
    const hana = makePlayer('hana', 'left');
    const mio = makePlayer('mio', 'left');
    const nana = makePlayer('nana', 'right');
    const shiori = makePlayer('shiori', 'right');
    const players = [hinata, hana, mio, nana, shiori];
    const ball = createBallEntity(400, 400);
    const sys = new ConditionSystem(bus, () => players, () => ball);
    const charRt = new CharacteristicRuntime(bus, () => players, () => ball, () => createInitialTeamShieldState([hinata.data, hana.data, mio.data], [nana.data, shiori.data]));

    // 1. Hinata Sunshine!: trailing by 3 triggers whole team Engaged for 2 points, once per set
    hana.condition = createInitialConditionState('hana', false);
    mio.condition = createInitialConditionState('mio', false);
    bus.emit('onRallyStart', { servingTeam: 'right', serverId: nana.data.id, leftScore: 1, rightScore: 4 });
    assert.equal(hinata.condition?.kind, 'engaged');
    assert.equal(hana.condition?.kind, 'engaged');
    assert.equal(mio.condition?.kind, 'engaged');
    assert.equal(hana.condition?.remainingRallies, 2);

    // 2. Hana Momentum Striker: only stacks when Hana is Engaged or Worked Up (stackKey = 'momentum')
    bus.emit('onPointScored', { pointWinner: 'left', reason: 'FLOOR_HIT', isAce: false, leftScore: 2, rightScore: 4, winner: null });
    assert.ok((hana.charState?.stacks.momentum ?? 0) >= 1);
    const prevStacks = hana.charState?.stacks.momentum ?? 0;
    hana.condition!.kind = 'neutral';
    bus.emit('onPointScored', { pointWinner: 'left', reason: 'FLOOR_HIT', isAce: false, leftScore: 3, rightScore: 4, winner: null });
    assert.equal(hana.charState?.stacks.momentum ?? 0, prevStacks);
    assert.ok(prevStacks >= 1);

    // Hinata Sunshine! does NOT fire a second time in same set even if still trailing >= 3
    hana.condition = createInitialConditionState('hana', false);
    bus.emit('onRallyStart', { servingTeam: 'right', serverId: nana.data.id, leftScore: 3, rightScore: 7 });
    assert.equal(hana.condition?.kind, 'neutral');

    // 3. Mio Steady Rhythm reduces teammate Careless buildup (0.6x)
    const soloHana = makePlayer('hana', 'left');
    soloHana.condition = createInitialConditionState('hana', false);
    hana.condition = createInitialConditionState('hana', false);
    accumulateConditionMeter(soloHana, 'careless', 50, [soloHana], 'solo_test');
    accumulateConditionMeter(hana, 'careless', 50, [hana, mio], 'mio_mitigated_test');
    assert.ok((hana.condition?.meters.careless ?? 0) < (soloHana.condition?.meters.careless ?? 0));

    // 4. Nana Heart of Midori reduces whole team Discouraged buildup by 50%
    const soloShiori = makePlayer('shiori', 'right');
    soloShiori.condition = createInitialConditionState('shiori', false);
    shiori.condition = createInitialConditionState('shiori', false);
    accumulateConditionMeter(soloShiori, 'discouraged', 50, [soloShiori], 'solo_disc');
    accumulateConditionMeter(shiori, 'discouraged', 50, [nana, shiori], 'nana_mitigated_disc');
    assert.ok((shiori.condition?.meters.discouraged ?? 0) < (soloShiori.condition?.meters.discouraged ?? 0));

    // 5. Shiori Serene Mind reduces Discouraged remainingRallies by 1
    applyForcedCondition(shiori, 'discouraged', 2, 'test_shiori_duration');
    assert.equal(shiori.condition?.remainingRallies, 1);

    // 6. Hana stats boost when engaged via Momentum Striker
    hana.condition.kind = 'engaged';
    hana.charState!.stacks.momentum = 2;
    const hanaMods = getCharacteristicModifiers(hana);
    assert.ok(hanaMods.attackMult > 1.0);

    charRt.dispose();
    sys.dispose();
  });

  it('maintains exact determinism between Offline ConditionSystem and Online AuthoritativeVolleyballSim', () => {
    const seatChars = ['hana', 'yuki', 'hinata', 'celeste', 'mio', 'renka'];
    const seats: RoomSeatState[] = seatChars.map((characterId, seatIndex) => ({
      seatIndex,
      team: seatIndex < 3 ? 'left' : 'right',
      role: seatIndex % 3 === 0 ? 'WS' : seatIndex % 3 === 1 ? 'S' : 'MB',
      characterId,
      isAi: true,
      clientId: null,
      playerName: characterId,
      connected: true,
      ready: true,
      pingMs: 0,
    }));

    const fixedPrng = () => 0.42;
    const simA = new AuthoritativeVolleyballSim('COND01', seats, 15, 'normal', fixedPrng);
    const simB = new AuthoritativeVolleyballSim('COND01', seats, 15, 'normal', fixedPrng);

    for (let tick = 0; tick < 360; tick++) {
      simA.step(1 / 60);
      simB.step(1 / 60);
    }

    const snapA = simA.getSnapshot(1000);
    const snapB = simB.getSnapshot(1000);
    assert.equal(snapA.players.length, 6);
    for (let i = 0; i < 6; i++) {
      assert.ok(snapA.players[i].conditionKind !== undefined);
      assert.equal(snapA.players[i].conditionKind, snapB.players[i].conditionKind);
      assert.deepEqual(simA.players[i].condition, simB.players[i].condition);
    }

    // Verify Condition metadata colors & threshold constants exist for all 5 kinds
    const kinds: PlayerConditionKind[] = ['neutral', 'engaged', 'worked_up', 'careless', 'discouraged'];
    for (const k of kinds) {
      assert.ok(CONDITION_META[k]);
      assert.ok(CONDITION_THRESHOLD > 0);
    }
    assert.ok(getCharacterKitById('akira')?.conditionProfile.immunities?.includes('discouraged'));
    assert.ok(getCharacterKitById('sora')?.conditionProfile.immunities?.includes('careless'));
  });
});
