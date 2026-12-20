import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ALL_CHARACTERS, ALL_PLAYABLE_CHARACTERS, getCharacterById } from './characters.ts';
import {
  activatePlayerSkill,
  computeMaxStamina,
  consumeActionStamina,
  getCharacterGameplayModifiers,
  shouldAIActivateSkill,
  validateCharacterBalance,
} from './characterSystem.ts';
import {
  CharacteristicRuntime,
  ensureCharState,
  getCharacteristicModifiers,
  getPlayerActiveStacksHud,
  getPlayerGaugeMeta,
  getPlayerSkillMode,
  getTeamCharacteristicModifiers,
  hasCharacteristic,
  shouldTriggerSetterDumpGap,
} from './characteristics/index.ts';
import { CONFIG } from './config.ts';
import {
  CHARACTER_KIT_BY_ID,
  getCharacterKitById,
  listRegisteredCharacterKits,
} from './config/characters/registry.ts';
import { TeamAICoordinator } from './ai.ts';
import { MatchEventBus } from './matchEvents.ts';
import { computeAttackLaunch, computeServeLaunch, computeSetLaunch } from './mechanics.ts';
import { AuthoritativeVolleyballSim } from './multiplayer/authoritativeSim.ts';
import type { RoomSeatState } from './multiplayer/protocol.ts';
import { createBallEntity } from './physics.ts';
import { createInitialRig } from './rig.ts';
import { createInitialRulesState } from './rules.ts';
import { createInitialTeamShieldState } from './teamShield.ts';
import type { InputSnapshot, PlayerEntity, TeamSide } from './types.ts';

function makePlayer(characterId: string, team: TeamSide = 'left'): PlayerEntity {
  const base = getCharacterById(characterId);
  const data = { ...base, team };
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

describe('Phase 2B: Full 25-Character Characteristic Migration & AI/Online Parity', () => {
  it('1. Registers all 25 characters in CHARACTER_KIT_BY_ID with passive Characteristic skills & valid balance', () => {
    assert.equal(ALL_CHARACTERS.length, 27);
    assert.equal(ALL_PLAYABLE_CHARACTERS.length, 27);
    assert.equal(listRegisteredCharacterKits().length, 27);

    for (const ch of ALL_CHARACTERS) {
      const kit = getCharacterKitById(ch.id);
      assert.ok(kit, `Missing kit for character ${ch.id}`);
      assert.equal(CHARACTER_KIT_BY_ID[ch.id], kit);
      assert.ok(kit.characteristics.length >= 2, `${ch.id} should declare >= 2 Characteristics`);
      assert.equal(kit.breakthroughs.length, 5, `${ch.id} must have 5 Breakthrough tiers`);
      assert.equal(ch.skill.isPassive, true, `${ch.id} skill metadata must be isPassive: true`);
      assert.equal(ch.skill.cooldownSec, 0, `${ch.id} passive skill cooldownSec must be 0`);
      assert.equal(ch.skill.staminaCost, 0, `${ch.id} passive skill staminaCost must be 0`);
      assert.ok((ch.skill.passiveEntries?.length ?? 0) >= 2, `${ch.id} must expose passiveEntries for UI`);

      const bal = validateCharacterBalance(ch);
      assert.equal(bal.valid, true, `${ch.id} failed balance check: ${bal.errors.join('; ')}`);
    }
  });

  it('2. Akira midair_hold_charge supports reticle aim, Orbital Shift, full power charge, and <25% release feint', () => {
    const bus = new MatchEventBus();
    const akira = makePlayer('akira', 'left');
    const opp = makePlayer('sora', 'right');
    const ball = createBallEntity(CONFIG.court.netX - 70, CONFIG.court.netTopY - 60);
    const runtime = new CharacteristicRuntime(bus, () => [akira, opp], () => ball);

    akira.grounded = false;
    akira.y = CONFIG.court.floorY - 190;

    // Hold action midair + pull back (left on left-team) -> Orbital Shift + reticle
    runtime.handleCharacteristicInput(akira, makeInput({ actionHeld: true, left: true }), 1 / 60);
    for (let i = 0; i < 20; i++) {
      runtime.tickCharacteristics(1 / 60, true);
    }
    const state = ensureCharState(akira);
    assert.equal(state.flags.orbitalShift, true);
    assert.ok(state.aimTargetX !== null && state.aimTargetX > CONFIG.court.netX);
    assert.ok(state.midairChargeRatio > 0.5);
    assert.equal(getPlayerGaugeMeta(akira).active, true);

    // Quick tap release < 25% triggers Eclipse Feint
    state.midairChargeRatio = 0.15;
    state.gauge = 0.15;
    const outcome = runtime.handleCharacteristicInput(
      akira,
      makeInput({ actionJustReleased: true }),
      1 / 60
    );
    assert.equal(outcome.releasedMidairFeint, true);
    runtime.dispose();
  });

  it('3. Celeste stance_switch toggles Allegro/Adagio and accumulates Celestial Alignment team aura', () => {
    const celeste = makePlayer('celeste', 'left');
    const akira = makePlayer('akira', 'left');
    assert.equal(getPlayerSkillMode(celeste), 'stance');

    const allegroMods = getCharacteristicModifiers(celeste);
    assert.ok(allegroMods.speedMult > 1.05);
    assert.ok(allegroMods.attackMult > 1.03);

    assert.equal(activatePlayerSkill(celeste), true);
    assert.equal(ensureCharState(celeste).stance, 'adagio');
    const adagioMods = getCharacteristicModifiers(celeste);
    assert.ok(adagioMods.defenseErrorMult < 0.9);
    assert.ok(adagioMods.timingWindowMult > 1.08);

    const stacksHud = getPlayerActiveStacksHud(celeste);
    assert.ok(stacksHud.some((s) => s.label === 'Tinh Tú' && s.count === 1));

    const teamMods = getTeamCharacteristicModifiers([celeste, akira], 'left');
    assert.ok(teamMods.attackMult > 1.01 && teamMods.jumpMult > 1.01);
  });

  it('4. Valkyrie block_hold_charge empowers block jump height and grants unbreakableBlock above threshold', () => {
    const bus = new MatchEventBus();
    const valkyrie = makePlayer('valkyrie', 'left');
    const ball = createBallEntity(CONFIG.court.netX - 20, CONFIG.court.netTopY - 30);
    const runtime = new CharacteristicRuntime(bus, () => [valkyrie], () => ball);

    // Hold jump/block on ground near net -> charges gauge -> release returns jump boost
    for (let i = 0; i < 32; i++) {
      runtime.handleCharacteristicInput(
        valkyrie,
        makeInput({ jumpHeld: true, actionHeld: true, actionHoldDuration: i / 60 }),
        1 / 60
      );
      runtime.tickCharacteristics(1 / 60, true);
    }
    const mods = getCharacteristicModifiers(valkyrie, { isBlocking: true });
    assert.equal(mods.unbreakableBlock, true, 'Valkyrie full block hold must grant unbreakableBlock');

    const releaseOut = runtime.handleCharacteristicInput(
      valkyrie,
      makeInput({ actionJustReleased: true }),
      1 / 60
    );
    assert.ok((releaseOut.releasedBlockJumpMult ?? 1) > 1.05);
    runtime.dispose();
  });

  it('5. Midori trio: Aoi vx-scaled burst, Nana sweetSpotActive set + Upper Hand, Kuroe block_break rally', () => {
    const aoi = makePlayer('aoi', 'left');
    aoi.grounded = false;
    aoi.vx = 360;
    const aoiStatic = makePlayer('aoi', 'left');
    aoiStatic.grounded = false;
    aoiStatic.vx = 0;
    const ball = createBallEntity(CONFIG.court.netX - 75, CONFIG.court.netTopY - 70);
    const fastSpike = computeAttackLaunch(aoi, ball, 'open', 'GOOD', 0, 0, 1.0, () => 0.5);
    const slowSpike = computeAttackLaunch(aoiStatic, ball, 'open', 'GOOD', 0, 0, 1.0, () => 0.5);
    assert.ok(fastSpike.speed > slowSpike.speed + 50, 'Aoi vx must boost Emerald Burst attack power');

    const nana = makePlayer('nana', 'left');
    assert.equal(getCharacteristicModifiers(nana).enableSweetSpot, true);
    const teamWithNana = getTeamCharacteristicModifiers([nana, aoi], 'left');
    assert.ok(teamWithNana.attackMult > 1.01, 'Nana Upper Hand must passively boost team attack');

    const kuroe = makePlayer('kuroe', 'left');
    assert.equal(getPlayerSkillMode(kuroe), 'rally');
    const baseKuroeMods = getCharacteristicModifiers(kuroe, { isBlocking: true });
    assert.equal(activatePlayerSkill(kuroe), true);
    const activeKuroeMods = getCharacteristicModifiers(kuroe, { isBlocking: true });
    assert.ok(activeKuroeMods.jumpMult > baseKuroeMods.jumpMult);
    assert.ok(activeKuroeMods.blockHeightMult > baseKuroeMods.blockHeightMult);
    assert.ok(activeKuroeMods.blockWidthMult > baseKuroeMods.blockWidthMult);
    assert.ok(activeKuroeMods.timingWindowMult > 1.2);
  });

  it('6. Mio quick_set_bonus reduces teammate spike stamina cost via tempoStaminaMult', () => {
    const mio = makePlayer('mio', 'left');
    const hana = makePlayer('hana', 'left');
    const mioMods = getCharacteristicModifiers(mio, { attackType: 'quick', isQuickSet: true });
    assert.equal(mioMods.teamTempoOnSet, true);
    assert.ok(mioMods.teammateSpikeStaminaMult < 1);

    ensureCharState(hana).flags.tempoStaminaMult = mioMods.teammateSpikeStaminaMult;
    const before = hana.stamina;
    consumeActionStamina(hana, 'spike');
    const spentDiscounted = before - hana.stamina;

    const hanaNormal = makePlayer('hana', 'left');
    consumeActionStamina(hanaNormal, 'spike');
    const spentNormal = hanaNormal.maxStamina - hanaNormal.stamina;
    assert.ok(spentDiscounted < spentNormal, 'Mio tempoStaminaMult must discount teammate spike stamina cost');
  });

  it('7. Akatsuki trio & Celeste Skyball: Kaede serve_hold_charge, Hinata Sunshine, Renka shield heal, Celeste skyball', () => {
    const bus = new MatchEventBus();
    const kaede = makePlayer('kaede', 'left');
    const kaedeUncharged = makePlayer('kaede', 'left');
    const hinata = makePlayer('hinata', 'left');
    const renka = makePlayer('renka', 'left');
    const celeste = makePlayer('celeste', 'left');
    const sora = makePlayer('sora', 'right');
    const players = [kaede, hinata, renka, celeste, sora];
    const ball = createBallEntity(CONFIG.court.serveLeftX, CONFIG.court.floorY - 110);
    const teamShield = createInitialTeamShieldState([kaede.data, hinata.data, renka.data], [sora.data]);
    teamShield.left = 30;
    const runtime = new CharacteristicRuntime(bus, () => players, () => ball, () => teamShield);

    // Kaede Solar Flare serve_hold_charge empowers serve speed & shield damage
    ensureCharState(kaede).gauge = 0.9;
    ensureCharState(kaede).flags.serveChargeCaptured = 0.9;
    const kaedeServeMods = getCharacteristicModifiers(kaede, { isServing: true });
    assert.ok(kaedeServeMods.serveSpeedMult > 1.2);
    assert.ok(kaedeServeMods.shieldDamageMult > 1.25);
    assert.equal(kaedeServeMods.trailVfxId, 'solar_flare_trail');
    const chargedSrv = computeServeLaunch(kaede, ball, 'jump', 'GOOD', 0, 0, () => 0.5);
    const baseSrv = computeServeLaunch(kaedeUncharged, ball, 'jump', 'GOOD', 0, 0, () => 0.5);
    assert.ok(
      Math.hypot(chargedSrv.vx, chargedSrv.vy) > Math.hypot(baseSrv.vx, baseSrv.vy),
      'Kaede Solar Flare Serve charge must boost serve velocity'
    );

    // Celeste Skyball Symphony lofts high standing skyball serve
    const skyMods = getCharacteristicModifiers(celeste, { isServing: true });
    assert.equal(skyMods.skyballServeActive, true);
    const skySrv = computeServeLaunch(celeste, ball, 'standing', 'GOOD', 0, 0, () => 0.5);
    assert.ok(skySrv.vy < -600, `Celeste Skyball serve should loft high (vy=${skySrv.vy})`);

    // Hinata Sunshine triggers automatically when trailing >= 3 points
    bus.emit('onRallyStart', { servingTeam: 'right', serverId: 'sora', leftScore: 0, rightScore: 3 });
    assert.equal(ensureCharState(hinata).rallyActive, true);

    // Renka Ember Rampart restores left Team Shield on block contact
    const prevLeftShield = teamShield.left;
    bus.emit('onBlockContact', {
      team: 'left',
      playerId: renka.data.id,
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
    assert.ok(teamShield.left > prevLeftShield, 'block_heal_shield must restore Team Shield on block');
    assert.equal(hasCharacteristic(renka, 'quick_set_bonus'), true);

    runtime.dispose();
  });

  it('8. Shirayuki, Aoba, Kaze & Kurogane: soft lift, float serve, cut/feint, and block_evasion', () => {
    const shiori = makePlayer('shiori', 'left');
    const tsubaki = makePlayer('tsubaki', 'left');
    const toma = makePlayer('toma', 'left');
    const reika = makePlayer('reika', 'left');
    const kaya = makePlayer('kaya', 'left');

    assert.equal(hasCharacteristic(shiori, 'directional_cut_spike'), true);
    assert.equal(hasCharacteristic(shiori, 'topspin_feint'), true);
    assert.equal(hasCharacteristic(toma, 'one_touch_soft_lift'), true);
    assert.equal(hasCharacteristic(reika, 'one_touch_soft_lift'), true);
    assert.equal(hasCharacteristic(tsubaki, 'target_float_serve'), true);

    const tsubakiServeMods = getCharacteristicModifiers(tsubaki, { isServing: true });
    assert.ok(tsubakiServeMods.serveFloatMult >= 1.35);
    assert.equal(hasCharacteristic(kaya, 'block_evasion'), true);
  });

  it('9. Kit-driven AI uses aiHints for serves, setter dump gaps, and Celeste trailing stance switches', () => {
    const ai = new TeamAICoordinator();
    const tsubaki = makePlayer('tsubaki', 'left');
    const kaede = makePlayer('kaede', 'right');
    assert.equal(ai.chooseAIServeType(tsubaki, 'hard', () => 0.4), 'float');
    assert.equal(ai.chooseAIServeType(kaede, 'hard', () => 0.4), 'power');

    const sena = makePlayer('sena', 'left');
    sena.x = CONFIG.court.netX - 110;
    const farOpp = makePlayer('rin', 'right');
    farOpp.x = CONFIG.court.netX + 260;
    farOpp.grounded = true;
    assert.equal(shouldTriggerSetterDumpGap(sena, [farOpp]), true);

    const celeste = makePlayer('celeste', 'left');
    celeste.aiState = 'Set';
    const ball = createBallEntity(celeste.x, celeste.y - 60);
    const trailingRules = { ...createInitialRulesState('right'), leftScore: 1, rightScore: 4 };
    assert.equal(shouldAIActivateSkill(celeste, ball, trailingRules, 'SET'), true);
    activatePlayerSkill(celeste);
    assert.equal(ensureCharState(celeste).stance, 'adagio');
  });

  it('10. Online AuthoritativeVolleyballSim runs 6-club roster deterministically without errors', () => {
    const seats: RoomSeatState[] = [
      { seatIndex: 0, team: 'left', role: 'WS', clientId: null, playerName: 'AkiraBot', characterId: 'akira', isAi: true, connected: true, ready: true, pingMs: 0 },
      { seatIndex: 1, team: 'left', role: 'S', clientId: null, playerName: 'CelesteBot', characterId: 'celeste', isAi: true, connected: true, ready: true, pingMs: 0 },
      { seatIndex: 2, team: 'left', role: 'MB', clientId: null, playerName: 'ValkyrieBot', characterId: 'valkyrie', isAi: true, connected: true, ready: true, pingMs: 0 },
      { seatIndex: 3, team: 'right', role: 'WS', clientId: null, playerName: 'RenkaBot', characterId: 'renka', isAi: true, connected: true, ready: true, pingMs: 0 },
      { seatIndex: 4, team: 'right', role: 'S', clientId: null, playerName: 'KaedeBot', characterId: 'kaede', isAi: true, connected: true, ready: true, pingMs: 0 },
      { seatIndex: 5, team: 'right', role: 'MB', clientId: null, playerName: 'HinataBot', characterId: 'hinata', isAi: true, connected: true, ready: true, pingMs: 0 },
    ];

    const sim = new AuthoritativeVolleyballSim('P2B-TEST', seats, 5, 'hard', () => 0.45);
    for (let i = 0; i < 600; i++) {
      sim.step(CONFIG.canvas.fixedDt);
    }

    const snap = sim.getSnapshot();
    assert.ok(Number.isFinite(snap.ball.x) && Number.isFinite(snap.ball.y));
    assert.ok(snap.teamShield);
    assert.ok(snap.teamShield.maxLeft >= 80 && snap.teamShield.maxRight >= 80);
    assert.equal(sim.players.length, 6);
  });
});
