import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_CHARACTERISTIC_PRIMITIVES,
  CharacteristicRuntime,
  INPUT_GAUGE_PRIMITIVES,
  PRIMITIVE_HANDLERS,
  TRIGGER_PASSIVE_PRIMITIVES,
  canTriggerDoubleAirSwing,
  createInitialCharacterRuntimeState,
  ensureCharState,
  getCharacteristicModifiers,
  hasCharacteristic,
  registerAirSwing,
  shouldTriggerBlockEvasion,
  shouldTriggerSetterDumpGap,
} from './characteristics/index.ts';
import { getCharacterById } from './characters.ts';
import { activatePlayerSkill, computeMaxStamina } from './characterSystem.ts';
import { CONFIG } from './config.ts';
import {
  CHARACTER_KIT_BY_ID,
  getCharacterKitById,
  registerCharacterKit,
} from './config/characters/registry.ts';
import type { CharacterKitConfig } from './config/characters/types.ts';
import { NISHIKAWA_CONFIG } from './config/nishikawa.ts';
import { beginLandingRecovery, computeEffectiveAirGravity, computeSpikeJumpVelocity } from './jumpController.ts';
import { MatchEventBus } from './matchEvents.ts';
import {
  computeAttackLaunch,
  computeSetLaunch,
  computeSpikeVariantLaunch,
  resolveBlockContact,
  resolveSpikeModifiers,
} from './mechanics.ts';
import { AuthoritativeVolleyballSim } from './multiplayer/authoritativeSim.ts';
import type { RoomSeatState } from './multiplayer/protocol.ts';
import { computeContactHeightMeters, createBallEntity, predictBallTrajectory } from './physics.ts';
import { createInitialRig } from './rig.ts';
import type { InputSnapshot, PlayerEntity, TeamSide } from './types.ts';

function makePlayer(characterId: string, team: TeamSide = 'left', overrideId?: string): PlayerEntity {
  const base = getCharacterById(characterId);
  const data = {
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

function makeInput(partial: Partial<InputSnapshot> = {}): InputSnapshot {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    jumpHeld: false,
    jumpJustPressed: false,
    actionHeld: false,
    actionJustPressed: false,
    actionHoldDuration: 0,
    actionJustReleased: false,
    skillJustPressed: false,
    ...partial,
  };
}

describe('Phase 2A: Data-Driven Characteristic Engine & Nishikawa 7-Skill Migration', () => {
  it('1. Registers all 38 reusable primitives (11 Input/Gauge + 27 Trigger/Passive/Stance)', () => {
    assert.equal(INPUT_GAUGE_PRIMITIVES.length, 11);
    assert.equal(TRIGGER_PASSIVE_PRIMITIVES.length, 27);
    assert.equal(ALL_CHARACTERISTIC_PRIMITIVES.length, 38);

    for (const primitive of ALL_CHARACTERISTIC_PRIMITIVES) {
      const handler = PRIMITIVE_HANDLERS[primitive];
      assert.ok(handler, `Missing handler for primitive '${primitive}'`);
      assert.equal(handler.id, primitive);
    }
  });

  it('2. Nishikawa kit exposes all 7 characteristics and normalizes online seat IDs', () => {
    const kit = getCharacterKitById('nishikawa');
    assert.ok(kit, 'Nishikawa kit must be registered');
    assert.equal(kit.characteristics.length, 7);

    const primitives = kit.characteristics.map((c) => c.primitive);
    assert.deepEqual(primitives, [
      'energize_approach',
      'height_threshold_spike',
      'double_swing',
      'high_3rd_ball',
      'trail_vfx_override',
      'topspin_feint',
      'low_contact_bonus',
    ]);

    const seatKit = getCharacterKitById('seat_0_nishikawa');
    assert.equal(seatKit, kit, 'Online seat-prefixed ID must resolve identical CharacterKitConfig');
  });

  it('3. Skill 1 (Energize / energize_approach): charges 0->1, boosts jump up to 1.25x height, resets on landing', () => {
    const bus = new MatchEventBus();
    const nishikawa = makePlayer('nishikawa', 'left');
    const ball = createBallEntity(nishikawa.x + 20, CONFIG.court.floorY - 100);
    const runtime = new CharacteristicRuntime(bus, () => [nishikawa], () => ball);

    const unchargedVel = Math.abs(computeSpikeJumpVelocity(nishikawa));
    const state = ensureCharState(nishikawa);

    // 1st action initiates approach charge
    state.charging = true;
    state.gauge = 0;

    // Tick 0.6s -> gauge ~0.5; tick another 0.6s -> gauge 1.0 (chargeDurationSec = 1.2)
    for (let i = 0; i < 36; i++) {
      runtime.tickCharacteristics(1 / 60, true);
    }
    assert.ok(Math.abs(state.gauge - 0.5) < 0.03, `Expected ~0.5 gauge after 0.6s, got ${state.gauge}`);

    for (let i = 0; i < 36; i++) {
      runtime.tickCharacteristics(1 / 60, true);
    }
    assert.ok(state.gauge >= 0.99, `Expected full gauge after 1.2s, got ${state.gauge}`);

    // 2nd press requests takeoff
    const outcome = runtime.handleCharacteristicInput(
      nishikawa,
      makeInput({ actionJustPressed: true }),
      1 / 60
    );
    assert.equal(outcome.requestJump, true);

    const chargedVel = Math.abs(computeSpikeJumpVelocity(nishikawa));
    const expectedRatio = Math.sqrt(NISHIKAWA_CONFIG.energize.maxJumpHeightMult);
    assert.ok(
      chargedVel / unchargedVel >= expectedRatio - 0.03,
      `Expected ~${expectedRatio.toFixed(3)}x jump vel, got ${(chargedVel / unchargedVel).toFixed(3)}x`
    );

    // Emit jump takeoff -> captures jumpHeightMult and clears charging flag
    nishikawa.grounded = false;
    bus.emit('onJumpTakeoff', {
      team: 'left',
      playerId: nishikawa.data.id,
      x: nishikawa.x,
      y: nishikawa.y,
      vy: -chargedVel,
      jumpHeightMult: state.jumpHeightMult,
      approachMomentum: 1,
    });
    assert.equal(state.charging, false);
    assert.ok(state.jumpHeightMult >= 1.24);

    // Landing resets gauge & approach state cleanly
    nishikawa.grounded = true;
    beginLandingRecovery(nishikawa, chargedVel);
    assert.equal(state.gauge, 0);
    assert.equal(state.jumpHeightMult, 1);
    assert.equal(state.airSwingCount, 0);

    runtime.dispose();
  });

  it('4. Skill 2 (Thunder Spike / height_threshold_spike): >= 4.0m yields +25% power, extra spin, and Sliding Pierce', () => {
    const nishikawa = makePlayer('nishikawa', 'left');
    nishikawa.grounded = false;
    nishikawa.y = CONFIG.court.floorY - 260;

    const highBallY = CONFIG.court.floorY - 4.1 * CONFIG.units.pxPerVerticalMeter;
    assert.ok(computeContactHeightMeters(highBallY) >= 4.0);
    const highBall = createBallEntity(nishikawa.x + 24, highBallY);

    const mods = resolveSpikeModifiers(nishikawa, highBall, {
      attackType: 'open',
      grade: 'PERFECT',
    });
    assert.equal(mods.isThunderContact, true);
    assert.equal(mods.isSparkLow, false);
    assert.ok(Math.abs(mods.energizePowerMult - 1.25) < 0.001);
    assert.ok(mods.slidingPiercePower >= 1.0);

    const launch = computeAttackLaunch(nishikawa, highBall, 'open', 'PERFECT', 0, 0, 1.0, () => 0.5);
    assert.equal(launch.isThunderSpike, true);
    assert.equal(launch.shotLabel, 'THUNDER SPIKE!');
    assert.ok(launch.spin > 40, `Thunder Spike should have heavy boosted topspin, got ${launch.spin}`);
  });

  it('5. Skill 7 (Spark / low_contact_bonus): < 4.0m 1st swing yields +10% power and supports Breakthrough scaling', () => {
    const nishikawa = makePlayer('nishikawa', 'left');
    nishikawa.grounded = false;
    nishikawa.y = CONFIG.court.floorY - 190;

    const lowBallY = CONFIG.court.floorY - 3.3 * CONFIG.units.pxPerVerticalMeter;
    assert.ok(computeContactHeightMeters(lowBallY) < 4.0);
    const lowBall = createBallEntity(nishikawa.x + 24, lowBallY);

    const modsBt0 = resolveSpikeModifiers(nishikawa, lowBall, {
      attackType: 'open',
      grade: 'GOOD',
    });
    assert.equal(modsBt0.isThunderContact, false);
    assert.equal(modsBt0.isSparkLow, true);
    assert.ok(Math.abs(modsBt0.energizePowerMult - 1.1) < 0.001);

    // Breakthrough +2 raises Spark from +10% to +12% purely via kit data
    ensureCharState(nishikawa).breakthroughLevel = 2;
    const modsBt2 = resolveSpikeModifiers(nishikawa, lowBall, {
      attackType: 'open',
      grade: 'GOOD',
    });
    assert.ok(Math.abs(modsBt2.energizePowerMult - 1.12) < 0.001);
  });

  it('6. Skill 3 (Double Spike / double_swing): 2 air swings with 0.15s cooldown & +15% power on 2nd low contact', () => {
    const bus = new MatchEventBus();
    const nishikawa = makePlayer('nishikawa', 'left');
    nishikawa.grounded = false;
    nishikawa.y = CONFIG.court.floorY - 210;
    const lowBall = createBallEntity(
      nishikawa.x + 20,
      CONFIG.court.floorY - 3.2 * CONFIG.units.pxPerVerticalMeter
    );
    const runtime = new CharacteristicRuntime(bus, () => [nishikawa], () => lowBall);
    const state = ensureCharState(nishikawa);

    // 1st swing permitted
    assert.equal(canTriggerDoubleAirSwing(nishikawa), true);
    const firstIsSecond = registerAirSwing(nishikawa);
    assert.equal(firstIsSecond, false);
    assert.equal(state.airSwingCount, 1);
    assert.ok(state.airSwingCooldown > 0.14);

    // Blocked while cooldown active
    assert.equal(canTriggerDoubleAirSwing(nishikawa), false);

    // Tick 0.16s -> cooldown finishes -> 2nd swing permitted
    for (let i = 0; i < 10; i++) {
      runtime.tickCharacteristics(1 / 60, true);
    }
    assert.equal(canTriggerDoubleAirSwing(nishikawa), true);

    const secondIsSecond = registerAirSwing(nishikawa);
    assert.equal(secondIsSecond, true);
    assert.equal(state.airSwingCount, 2);
    assert.equal(state.isSecondAirSwing, true);

    // 3rd swing must be blocked
    for (let i = 0; i < 15; i++) {
      runtime.tickCharacteristics(1 / 60, true);
    }
    assert.equal(canTriggerDoubleAirSwing(nishikawa), false);

    // 2nd swing low contact grants +15% (and does NOT stack Spark +10%)
    const mods = resolveSpikeModifiers(nishikawa, lowBall, {
      attackType: 'open',
      grade: 'GOOD',
    });
    assert.equal(mods.isDoubleSpikeLow, true);
    assert.equal(mods.isSparkLow, false);
    assert.ok(Math.abs(mods.energizePowerMult - 1.15) < 0.001);

    runtime.dispose();
  });

  it('7. Skill 4 (High 3rd Ball Play / high_3rd_ball): 3rd touch non-spike lofts higher & deeper than standard character', () => {
    const nishikawa = makePlayer('nishikawa', 'left');
    const baseline = makePlayer('mei', 'left');
    const ball = createBallEntity(CONFIG.court.netX - 240, CONFIG.court.floorY - 120);

    const nish3rd = computeSetLaunch(nishikawa, ball, 'open', true, null, 0, 0);
    const base3rd = computeSetLaunch(baseline, ball, 'open', true, null, 0, 0);

    assert.ok(
      nish3rd.vy < base3rd.vy - 40,
      `Expected Nishikawa 3rd ball vy (${nish3rd.vy}) much higher than baseline (${base3rd.vy})`
    );
    assert.ok(
      nish3rd.vx > 0 && base3rd.vx > 0,
      'Both 3rd-touch clears must travel over the net toward opponent side'
    );
  });

  it('8. Skill 5 (Zap Zap Trail / trail_vfx_override): onServeToss automatically activates electric trail for Nishikawa only', () => {
    const bus = new MatchEventBus();
    const nishikawa = makePlayer('nishikawa', 'left');
    const baseline = makePlayer('mei', 'right');
    const ball = createBallEntity(CONFIG.court.serveLeftX, CONFIG.court.floorY - 110);
    const runtime = new CharacteristicRuntime(bus, () => [nishikawa, baseline], () => ball);

    // Emit serve toss by Mei -> no trail override
    ball.zapZapTossActive = false;
    ball.trailVfxId = null;
    bus.emit('onServeToss', {
      team: 'right',
      playerId: baseline.data.id,
      serveType: 'jump',
      ballX: ball.x,
      ballY: ball.y,
      skillEnhanced: false,
    });
    assert.equal(ball.zapZapTossActive, false);
    assert.equal(ball.trailVfxId, null);

    // Emit serve toss by Nishikawa -> trail_vfx_override activates Zap Zap Trail!
    bus.emit('onServeToss', {
      team: 'left',
      playerId: nishikawa.data.id,
      serveType: 'jump',
      ballX: ball.x,
      ballY: ball.y,
      skillEnhanced: false,
    });
    assert.equal(ball.zapZapTossActive, true);
    assert.equal(ball.trailVfxId, 'zap_zap_trail');

    runtime.dispose();
  });

  it('9. Skill 6 (Topspin Feint / topspin_feint): tip/feint applies +260% downward topspin (36) vs standard backspin', () => {
    const nishikawa = makePlayer('nishikawa', 'left');
    const baseline = makePlayer('mei', 'left');
    nishikawa.grounded = false;
    baseline.grounded = false;
    const ball = createBallEntity(CONFIG.court.netX - 90, CONFIG.court.netTopY - 60);

    const nishTip = computeSpikeVariantLaunch(nishikawa, ball, 'tip_drop', 'PERFECT');
    const baseTip = computeSpikeVariantLaunch(baseline, ball, 'tip_drop', 'PERFECT');

    assert.equal(nishTip.isTopspinFeint, true);
    assert.equal(nishTip.spin, NISHIKAWA_CONFIG.topspinFeint.effectiveTopspin);
    assert.equal(nishTip.shotLabel, 'TOPSPIN FEINT!');
    assert.ok(baseTip.spin < 0, `Standard tip should retain backspin, got ${baseTip.spin}`);

    const nishAttackTip = computeAttackLaunch(nishikawa, ball, 'tip', 'GOOD', 0, 0, 1.0, () => 0.5);
    assert.equal(nishAttackTip.isTopspinFeint, true);
    assert.equal(nishAttackTip.spin, 36);
  });

  it('10. Phase 2B reusable primitives (midair_hold_charge, block_hold_charge, stance_switch, ace_blocker_stack, rally_buff, block_evasion, setter_dump_gap)', () => {
    const testKitId = '__phase2b_smoke_kit__';
    const syntheticKit: CharacterKitConfig = {
      characterId: testKitId,
      displayName: 'Phase2B Smoke',
      role: 'S',
      rarity: 'S',
      heightCm: 185,
      spikeStyle: 'standard',
      characteristics: [
        {
          id: 'smoke_midair',
          name: 'Midair Hold',
          primitive: 'midair_hold_charge',
          category: 'input_gauge',
          summary: 'Hold in air to charge',
          description: 'Hold in air to slow gravity and boost spike power',
          params: { chargeDurationSec: 0.5, maxPowerBonus: 0.3, hangGravityScale: 0.6 },
        },
        {
          id: 'smoke_block_hold',
          name: 'Iron Hold',
          primitive: 'block_hold_charge',
          category: 'input_gauge',
          summary: 'Unbreakable block at >=85% gauge',
          description: 'Hold block to become unbreakable',
          params: { chargeDurationSec: 0.5, unbreakableThreshold: 0.85 },
        },
        {
          id: 'smoke_stance',
          name: 'Tempo Stance',
          primitive: 'stance_switch',
          category: 'stance',
          summary: 'Switch Allegro / Adagio',
          description: 'Toggle offensive or defensive stance',
          params: { stanceA: 'allegro', stanceB: 'adagio' },
        },
        {
          id: 'smoke_ace_block',
          name: 'Ace Blocker',
          primitive: 'ace_blocker_stack',
          category: 'trigger',
          summary: 'Stacks on block',
          description: 'Gains block height per block contact',
          triggers: ['onBlockContact'],
          params: { maxStacks: 5, blockHeightPerStack: 0.04 },
        },
        {
          id: 'smoke_rally_buff',
          name: 'Rally Surge',
          primitive: 'rally_buff',
          category: 'trigger',
          summary: 'Buff for full rally',
          description: 'Active until point scored',
          params: { attackMult: 1.15 },
        },
        {
          id: 'smoke_evasion',
          name: 'Block Evasion',
          primitive: 'block_evasion',
          category: 'passive',
          summary: 'Evade blocks',
          description: 'Detects blocker near net',
        },
        {
          id: 'smoke_dump',
          name: 'Setter Dump Gap',
          primitive: 'setter_dump_gap',
          category: 'passive',
          summary: 'Dump open net gap',
          description: 'Detects open gap at net',
        },
      ],
      conditionProfile: {
        engagedSensitivity: 1,
        workedUpSensitivity: 1,
        carelessSensitivity: 1,
        discouragedSensitivity: 1,
        startingState: 'normal',
        momentumDecayPerRally: 0.1,
      },
      breakthroughs: [],
      aiHints: {
        preferredAttackTypes: ['open'],
        blockEvasionBias: 0.5,
        aggressionBias: 0.5,
        receiveRiskTolerance: 0.5,
      },
    };
    registerCharacterKit(syntheticKit);

    try {
      const bus = new MatchEventBus();
      const actor = makePlayer('hana', 'left', testKitId);
      actor.data.role = 'S';
      const opp = makePlayer('sora', 'right');
      const ball = createBallEntity(CONFIG.court.netX - 20, CONFIG.court.netTopY - 40);
      ball.vx = -980;
      ball.vy = 180;
      ball.lastActionWasSpike = true;
      ball.isThunderSpike = true;
      ball.lastAttackerAttack = 99;
      const runtime = new CharacteristicRuntime(bus, () => [actor, opp], () => ball);

      // 1) Midair hold charge slows air gravity & increases attackMult
      actor.grounded = false;
      actor.y = CONFIG.court.floorY - 180;
      runtime.handleCharacteristicInput(actor, makeInput({ actionHoldDuration: 0.2 }), 1 / 60);
      for (let i = 0; i < 18; i++) runtime.tickCharacteristics(1 / 60, true);
      assert.ok(ensureCharState(actor).midairChargeRatio > 0.5);
      const gravHolding = computeEffectiveAirGravity(actor, false);
      assert.ok(gravHolding < CONFIG.physics.playerGravity * 0.75);

      // 2) Block hold charge >= 0.85 grants unbreakableBlock in resolveBlockContact
      ensureCharState(actor).gauge = 0.95;
      actor.x = CONFIG.court.netX - 30;
      actor.blockingActiveTimer = 0.35;
      const blockMods = getCharacteristicModifiers(actor, { isBlocking: true });
      assert.equal(blockMods.unbreakableBlock, true);
      const blockRes = resolveBlockContact(actor, ball, () => 0.5);
      assert.notEqual(blockRes.outcome, 'block_break');
      assert.notEqual(blockRes.callout, 'SLIDING PIERCE!');

      // 3) Stance switch toggles allegro -> adagio -> allegro via activatePlayerSkill
      assert.equal(activatePlayerSkill(actor), true);
      assert.equal(ensureCharState(actor).stance, 'adagio');
      assert.equal(activatePlayerSkill(actor), true);
      assert.equal(ensureCharState(actor).stance, 'allegro');
      // Rally buff activates on toggle-rally character (e.g., Rin)
      const rallyActor = makePlayer('rin', 'left');
      assert.equal(activatePlayerSkill(rallyActor), true);
      assert.equal(ensureCharState(rallyActor).rallyActive, true);

      // 4) Ace blocker stack increments on onBlockContact
      bus.emit('onBlockContact', {
        team: 'left',
        playerId: actor.data.id,
        outcome: 'kill_block',
        quality: 'PERFECT',
        timingBias: 'perfect',
        incomingSpeedPx: 900,
        outgoingSpeedPx: 500,
        shieldDamage: 0,
        isBlockBreak: false,
        ballX: ball.x,
        ballY: ball.y,
      });
      assert.equal(ensureCharState(actor).stacks.ace_blocker, 1);

      // 5) Point scored resets rally_buff cleanly
      bus.emit('onPointScored', {
        pointWinner: 'left',
        reason: 'FLOOR_HIT',
        isAce: false,
        leftScore: 1,
        rightScore: 0,
        winner: null,
      });
      assert.equal(ensureCharState(actor).rallyActive, false);

      // 6) Block evasion & Setter dump gap queries
      ball.active = true;
      ball.inPlay = true;
      const pred = predictBallTrajectory(ball);
      assert.equal(shouldTriggerBlockEvasion(actor, pred, true), true);
      opp.x = CONFIG.court.netX + 260;
      opp.grounded = true;
      assert.equal(shouldTriggerSetterDumpGap(actor, [opp]), true);

      runtime.dispose();
    } finally {
      delete CHARACTER_KIT_BY_ID[testKitId];
    }
  });

  it('11. Online AuthoritativeVolleyballSim runs CharacteristicRuntime & charState deterministically for Nishikawa', () => {
    const seats: RoomSeatState[] = [
      { seatIndex: 0, team: 'left', role: 'WS', clientId: null, playerName: 'NishikawaBot', characterId: 'nishikawa', isAi: true, connected: true, ready: true, pingMs: 0 },
      { seatIndex: 1, team: 'left', role: 'S', clientId: null, playerName: 'SetterL', characterId: 'yuki', isAi: true, connected: true, ready: true, pingMs: 0 },
      { seatIndex: 2, team: 'left', role: 'MB', clientId: null, playerName: 'MidL', characterId: 'miku', isAi: true, connected: true, ready: true, pingMs: 0 },
      { seatIndex: 3, team: 'right', role: 'WS', clientId: null, playerName: 'SpikeR', characterId: 'sora', isAi: true, connected: true, ready: true, pingMs: 0 },
      { seatIndex: 4, team: 'right', role: 'S', clientId: null, playerName: 'SetterR', characterId: 'rin', isAi: true, connected: true, ready: true, pingMs: 0 },
      { seatIndex: 5, team: 'right', role: 'MB', clientId: null, playerName: 'MidR', characterId: 'kaede', isAi: true, connected: true, ready: true, pingMs: 0 },
    ];

    const sim = new AuthoritativeVolleyballSim('P2A-TEST', seats, 5, 'normal', () => 0.5);
    const nishEntity = sim.players[0];
    assert.ok(nishEntity.charState, 'Server PlayerEntity must initialize charState');
    assert.equal(hasCharacteristic(nishEntity, 'energize_approach'), true);
    assert.equal(hasCharacteristic(nishEntity, 'trail_vfx_override'), true);

    let sawServeTossTrail = false;
    sim.events.on('onServeToss', () => {
      if (sim.ball.trailVfxId === 'zap_zap_trail' && sim.ball.zapZapTossActive) {
        sawServeTossTrail = true;
      }
    });

    // Step 240 ticks (4 seconds): triggers Nishikawa serve + active rally simulation
    for (let i = 0; i < 240; i++) {
      sim.step(1 / 60);
    }

    assert.equal(
      sawServeTossTrail,
      true,
      'Online AuthoritativeVolleyballSim must activate Zap Zap Trail via CharacteristicRuntime on Nishikawa serve toss'
    );
    assert.ok(sim.tick === 240);
  });
});
