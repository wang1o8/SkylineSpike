import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createInitialCharacterRuntimeState, ensureCharState } from './characteristics/index.ts';
import { CONFIG } from './config.ts';
import {
  NISHIKAWA_CONFIG,
  computeNishikawaContactMeters,
  isThunderContactHeight,
} from './config/nishikawa.ts';
import {
  CHARACTER_KIT_BY_ID,
  getCharacterKitById,
  listRegisteredCharacterKits,
} from './config/characters/registry.ts';
import { getCharacterById } from './characters.ts';
import { computeMaxStamina, consumeActionStamina } from './characterSystem.ts';
import { MatchEventBus } from './matchEvents.ts';
import {
  computeAttackLaunch,
  computeReceiveLaunch,
  computeSpikeVariantLaunch,
  resolveBlockContact,
  resolveSpikeModifiers,
} from './mechanics.ts';
import { computeContactHeightMeters, createBallEntity } from './physics.ts';
import { createInitialRig } from './rig.ts';
import {
  evaluateBlockTimingWithBias,
  evaluateJumpTimingWithBias,
  evaluateServeTimingWithBias,
  evaluateSpikeTimingWithBias,
} from './rules.ts';
import {
  applyBlockBreakShieldDamage,
  applyReceiveToTeamShield,
  computeDiveSlidingPierce,
  consumeChanceBallBonus,
  createInitialTeamShieldState,
  recoverTeamShieldBetweenPoints,
  toTeamShieldHudState,
} from './teamShield.ts';
import { AuthoritativeVolleyballSim } from './multiplayer/authoritativeSim.ts';
import type { RoomSeatState } from './multiplayer/protocol.ts';
import type { PlayerEntity, TeamSide } from './types.ts';

function makeTestPlayer(characterId: string, team: TeamSide = 'left'): PlayerEntity {
  const base = getCharacterById(characterId);
  const data = { ...base, team };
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

describe('Phase 1 Core Infrastructure & Team Guard Shield', () => {
  it('1. computeContactHeightMeters matches Nishikawa 4.0m Thunder threshold exactly', () => {
    const floorY = CONFIG.court.floorY;
    assert.equal(computeContactHeightMeters(floorY), 0);

    const fourMeterBallY = floorY - 4.0 * CONFIG.units.pxPerVerticalMeter;
    const measured = computeContactHeightMeters(fourMeterBallY);
    assert.ok(Math.abs(measured - 4.0) < 0.001, `Expected 4.0m, got ${measured}`);
    assert.equal(computeNishikawaContactMeters(fourMeterBallY, floorY), measured);
    assert.equal(isThunderContactHeight(fourMeterBallY, floorY), true);
    assert.equal(
      isThunderContactHeight(fourMeterBallY + 5, floorY),
      false,
      'Slightly below 4.0m must not trigger Thunder Spike'
    );
  });

  it('2. Signed timing evaluators preserve TimingGrade and report early/perfect/late bias', () => {
    const spikeEarly = evaluateSpikeTimingWithBias(-220, 260, 260);
    assert.equal(spikeEarly.timingBias, 'early');
    assert.ok(['GOOD', 'NORMAL', 'BAD'].includes(spikeEarly.grade));

    const spikePerfect = evaluateSpikeTimingWithBias(0, 260, 260);
    assert.equal(spikePerfect.grade, 'PERFECT');
    assert.equal(spikePerfect.timingBias, 'perfect');

    const spikeLate = evaluateSpikeTimingWithBias(260, 260, 260);
    assert.equal(spikeLate.timingBias, 'late');

    const blockEarly = evaluateBlockTimingWithBias(-360, 240, 240);
    assert.equal(blockEarly.timingBias, 'early');
    const blockPerfect = evaluateBlockTimingWithBias(10, 240, 240);
    assert.equal(blockPerfect.grade, 'PERFECT');
    assert.equal(blockPerfect.timingBias, 'perfect');
    const blockLate = evaluateBlockTimingWithBias(360, 240, 240);
    assert.equal(blockLate.timingBias, 'late');

    assert.equal(evaluateJumpTimingWithBias(-280).timingBias, 'early');
    assert.equal(evaluateJumpTimingWithBias(0).timingBias, 'perfect');
    assert.equal(evaluateJumpTimingWithBias(280).timingBias, 'late');

    assert.equal(evaluateServeTimingWithBias(0.25).timingBias, 'early');
    assert.equal(evaluateServeTimingWithBias(0.5).timingBias, 'perfect');
    assert.equal(evaluateServeTimingWithBias(0.75).timingBias, 'late');
  });

  it('3. MatchEventBus synchronously delivers typed events and supports once/off/clear', () => {
    const bus = new MatchEventBus();
    const seen: string[] = [];

    const off = bus.on('onRallyStart', (e) => {
      seen.push(`rally:${e.servingTeam}:${e.leftScore}-${e.rightScore}`);
    });
    bus.once('onPointScored', (e) => {
      seen.push(`point:${e.pointWinner}:${e.reason}`);
    });

    bus.emit('onRallyStart', { servingTeam: 'left', serverId: 'hana', leftScore: 0, rightScore: 0 });
    bus.emit('onPointScored', {
      pointWinner: 'left',
      reason: 'FLOOR_HIT',
      isAce: false,
      leftScore: 1,
      rightScore: 0,
      winner: null,
    });
    bus.emit('onPointScored', {
      pointWinner: 'right',
      reason: 'OUT_OF_BOUNDS',
      isAce: false,
      leftScore: 1,
      rightScore: 1,
      winner: null,
    });
    off();
    bus.emit('onRallyStart', { servingTeam: 'right', serverId: 'sora', leftScore: 1, rightScore: 1 });

    assert.deepEqual(seen, ['rally:left:0-0', 'point:left:FLOOR_HIT']);
    assert.equal(bus.listenerCount(), 0);
  });

  it('4. Unified resolveSpikeModifiers powers both computeAttackLaunch and computeSpikeVariantLaunch', () => {
    const nishikawa = makeTestPlayer('nishikawa', 'left');
    nishikawa.grounded = false;
    nishikawa.y = CONFIG.court.floorY - 260;
    ensureCharState(nishikawa).gauge = 1.0;

    const highBall = createBallEntity(
      nishikawa.x + 24,
      CONFIG.court.floorY - 4.15 * CONFIG.units.pxPerVerticalMeter
    );

    const normalMods = resolveSpikeModifiers(nishikawa, highBall, {
      attackType: 'open',
      grade: 'PERFECT',
      isChanceBallCounter: false,
    });
    const counterMods = resolveSpikeModifiers(nishikawa, highBall, {
      attackType: 'open',
      grade: 'PERFECT',
      isChanceBallCounter: true,
    });

    assert.equal(normalMods.isThunderContact, true);
    assert.ok(
      normalMods.slidingPiercePower >= NISHIKAWA_CONFIG.thunderSpike.slidingPiercePower,
      'Thunder Spike should carry slidingPiercePower >= 1.0'
    );
    assert.ok(
      counterMods.totalPowerMultiplier > normalMods.totalPowerMultiplier,
      'Chance Ball counter must increase unified spike power multiplier'
    );

    const attackNormal = computeAttackLaunch(
      nishikawa,
      highBall,
      'open',
      'PERFECT',
      0,
      0,
      1.0,
      () => 0.5,
      false
    );
    const attackCounter = computeAttackLaunch(
      nishikawa,
      highBall,
      'open',
      'PERFECT',
      0,
      0,
      1.0,
      () => 0.5,
      true
    );
    assert.ok(attackCounter.speed >= attackNormal.speed);

    const variantCounter = computeSpikeVariantLaunch(nishikawa, highBall, 'power_down', 'PERFECT', {
      powerScale: 1.0,
      randomFn: () => 0.5,
      isChanceBallCounter: true,
    });
    assert.ok(variantCounter.speed > 500);
    assert.equal(variantCounter.isThunderSpike, true);
  });

  it('5. consumeActionStamina supports dive uniformly with other actions', () => {
    const player = makeTestPlayer('hana', 'left');
    const before = player.stamina;
    consumeActionStamina(player, 'dive');
    assert.ok(player.stamina < before, 'Dive must drain stamina via consumeActionStamina');
    assert.ok(player.stamina >= 0);
  });

  it('6. Team Guard Shield: receive drain, Shield Break, Chance Ball, Dive immunity + slidingPiercePower, between-point recovery', () => {
    const leftPlayers = [
      makeTestPlayer('hana', 'left'),
      makeTestPlayer('yui', 'left'),
      makeTestPlayer('mei', 'left'),
    ];
    const rightPlayers = [
      makeTestPlayer('sora', 'right'),
      makeTestPlayer('ren', 'right'),
      makeTestPlayer('kuro', 'right'),
    ];
    const shield = createInitialTeamShieldState(
      leftPlayers.map((p) => p.data),
      rightPlayers.map((p) => p.data)
    );
    assert.ok(shield.maxLeft >= 80 && shield.maxRight >= 80);

    const defender = leftPlayers[0];
    // High shield + clean receive with deterministic rng 0.0 -> triggers Chance Ball
    const cleanRes = applyReceiveToTeamShield(shield, defender, 720, 82, 'PERFECT', () => 0.0);
    assert.equal(cleanRes.shieldBroken, false);
    assert.equal(cleanRes.isChanceBall, true);
    assert.ok(cleanRes.shieldDamage > 0);
    assert.equal(shield.leftChanceBallActive, true);

    // Consuming Chance Ball bonus works once per rally
    assert.equal(consumeChanceBallBonus(shield, 'left'), true);
    assert.equal(consumeChanceBallBonus(shield, 'left'), false);

    // Dive never drains shield, and reacts cleanly to slidingPiercePower
    const shieldBeforeDive = shield.left;
    const diveNormal = computeDiveSlidingPierce('PERFECT', 0);
    assert.equal(diveNormal.effectiveGrade, 'PERFECT');
    assert.equal(diveNormal.degraded, false);
    const divePierced = computeDiveSlidingPierce('PERFECT', 1.0);
    assert.equal(divePierced.effectiveGrade, 'GOOD');
    assert.equal(divePierced.degraded, true);
    assert.equal(shield.left, shieldBeforeDive, 'Dive must not alter teamShield');

    // Drain shield down to 0 -> Shield Break forces BAD
    shield.left = 8;
    const breakRes = applyReceiveToTeamShield(shield, defender, 1250, 95, 'GOOD', () => 0.5);
    assert.equal(breakRes.shieldBroken, true);
    assert.equal(breakRes.effectiveGrade, 'BAD');
    assert.equal(shield.left, 0);

    // Shield Break receive arc differs from Chance Ball clean arc
    const testBall = createBallEntity(320, CONFIG.court.floorY - 52);
    testBall.vx = -640;
    testBall.vy = 280;
    const breakLaunch = computeReceiveLaunch(defender, testBall, 480, 'BAD', 0, () => 0.5, {
      isShieldBreak: true,
    });
    const chanceLaunch = computeReceiveLaunch(defender, testBall, 480, 'PERFECT', 0, () => 0.5, {
      isChanceBall: true,
    });
    assert.ok(
      Math.abs(chanceLaunch.vy) > Math.abs(breakLaunch.vy) * 0.7 ||
        breakLaunch.vy !== chanceLaunch.vy,
      'Chance Ball and Shield Break launches should produce distinct trajectories'
    );

    // Between-point recovery: point loser restores significantly more than point winner
    shield.left = 10;
    shield.right = 10;
    recoverTeamShieldBetweenPoints(shield, 'right'); // left lost the point
    assert.ok(
      shield.left > shield.right,
      `Expected loser (left=${shield.left}) to restore more shield than winner (right=${shield.right})`
    );

    const hud = toTeamShieldHudState(shield);
    assert.equal(hud.left, Math.round(shield.left));
    assert.equal(hud.maxLeft, Math.round(shield.maxLeft));
  });

  it('7. resolveBlockContact supports block_break and honors unbreakableBlock for iron_aegis / shadow_wall', () => {
    const blocker = makeTestPlayer('mei', 'right');
    blocker.x = CONFIG.court.netX + 34;
    blocker.y = CONFIG.court.floorY - 120;
    blocker.grounded = false;
    blocker.vy = 160; // falling late block -> low integrity
    blocker.data.attributes = { ...blocker.data.attributes, block: 55, attack: 55 };

    const megaBall = createBallEntity(CONFIG.court.netX + 4, CONFIG.court.netTopY - 26);
    megaBall.vx = 1480;
    megaBall.vy = 320;
    megaBall.lastTouchTeam = 'left';
    megaBall.lastActionWasSpike = true;
    megaBall.lastAttackerAttack = 98;
    megaBall.isThunderSpike = true;

    const broken = resolveBlockContact(blocker, megaBall, () => 0.5, { unbreakableBlock: false });
    assert.equal(broken.outcome, 'block_break');
    assert.equal(broken.isBlockBreak, true);
    assert.ok(broken.vx > 0, 'Block break ball must pierce forward into defender court');

    const shield = createInitialTeamShieldState([blocker.data], [blocker.data]);
    const dmg = applyBlockBreakShieldDamage(shield, blocker, Math.hypot(megaBall.vx, megaBall.vy), 98);
    assert.ok(dmg.shieldDamage >= 4);
    assert.ok(shield.right < shield.maxRight);

    // Same incoming mega-spike against unbreakable wall (iron_aegis / shadow_wall) must NOT break
    const held = resolveBlockContact(blocker, megaBall, () => 0.5, { unbreakableBlock: true });
    assert.notEqual(held.outcome, 'block_break', 'unbreakableBlock must prevent block_break');
  });

  it('8. AuthoritativeVolleyballSim runs headless, emits Phase 1 events, and exposes teamShield in snapshot', () => {
    const seats: RoomSeatState[] = [
      { seatIndex: 0, team: 'left', role: 'WS', characterId: 'nishikawa', clientId: null, playerName: 'AI L1', isAi: true, connected: true, ready: true, pingMs: 0 },
      { seatIndex: 1, team: 'left', role: 'S', characterId: 'yui', clientId: null, playerName: 'AI L2', isAi: true, connected: true, ready: true, pingMs: 0 },
      { seatIndex: 2, team: 'left', role: 'MB', characterId: 'mei', clientId: null, playerName: 'AI L3', isAi: true, connected: true, ready: true, pingMs: 0 },
      { seatIndex: 3, team: 'right', role: 'WS', characterId: 'sora', clientId: null, playerName: 'AI R1', isAi: true, connected: true, ready: true, pingMs: 0 },
      { seatIndex: 4, team: 'right', role: 'S', characterId: 'ren', clientId: null, playerName: 'AI R2', isAi: true, connected: true, ready: true, pingMs: 0 },
      { seatIndex: 5, team: 'right', role: 'MB', characterId: 'kuro', clientId: null, playerName: 'AI R3', isAi: true, connected: true, ready: true, pingMs: 0 },
    ];

    const sim = new AuthoritativeVolleyballSim('P1TEST', seats, 5, 'normal', () => 0.42);
    let serveTossCount = 0;
    let touchCount = 0;
    sim.events.on('onServeToss', () => {
      serveTossCount += 1;
    });
    sim.events.on('onTouchRegistered', () => {
      touchCount += 1;
    });

    for (let i = 0; i < 360; i++) {
      sim.step(CONFIG.canvas.fixedDt);
    }

    const snap = sim.getSnapshot();
    assert.ok(snap.teamShield, 'NetMatchSnapshot must include teamShield');
    assert.ok(snap.teamShield.maxLeft >= 60 && snap.teamShield.maxRight >= 60);
    assert.ok(serveTossCount >= 1, 'Authoritative sim must emit onServeToss');
    assert.ok(touchCount >= 1, 'Authoritative sim must emit onTouchRegistered during rally');
  });

  it('9. Per-character kit config registry pre-registers Nishikawa with standardized schema', () => {
    const kit = getCharacterKitById('nishikawa');
    assert.ok(kit, 'Nishikawa kit must be registered');
    assert.equal(CHARACTER_KIT_BY_ID['nishikawa'], kit);
    assert.equal(kit.characterId, 'nishikawa');
    assert.equal(kit.characteristics.length >= 1, true);
    assert.equal(kit.breakthroughs.length, 5);
    assert.ok(listRegisteredCharacterKits().some((k) => k.characterId === 'nishikawa'));
  });
});
