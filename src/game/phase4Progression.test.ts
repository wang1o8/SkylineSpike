import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CharacteristicRuntime,
  createInitialCharacterRuntimeState,
  executeCharacteristicSkillActivation,
  getCharacteristicModifiers,
} from './characteristics/index.ts';
import { getCharacterById } from './characters.ts';
import { getCharacterGameplayModifiers, validateCharacterBalance } from './characterSystem.ts';
import {
  ConditionSystem,
  applyForcedCondition,
  createInitialConditionState,
} from './conditionSystem.ts';
import { CONFIG } from './config.ts';
import { MatchEventBus } from './matchEvents.ts';
import { AuthoritativeVolleyballSim } from './multiplayer/authoritativeSim.ts';
import type { RoomSeatState } from './multiplayer/protocol.ts';
import { createBallEntity } from './physics.ts';
import {
  SAVE_VERSION,
  allocateSpecializationNodeAPInSave,
  createDefaultSaveData,
  deallocateSpecializationNodeAPInSave,
  getCharacterSpecAPBreakdown,
  getCharacterSpecializationState,
  parseAndMigrateSave,
  resetCharacterSpecPresetAPInSave,
  resolveCharacterBreakthroughScaling,
  switchCharacterSpecPresetInSave,
  unlockSpecializationNodeInSave,
} from './progression.ts';
import { createInitialRig } from './rig.ts';
import {
  calculateCharacterAPBreakdown,
  calculateCharacterAPBudget,
  createDefaultCharacterSpecializationState,
  resolveSpecializationModifiers,
} from './specialization.ts';
import type { CharacterData, PlayerEntity } from './types.ts';

function makePlayer(data: CharacterData, btLevel: number = data.breakthroughLevel ?? 0): PlayerEntity {
  return {
    data,
    x: 400,
    y: CONFIG.court.floorY,
    vx: 0,
    vy: 0,
    facing: data.team === 'left' ? 1 : -1,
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
    stamina: 100,
    maxStamina: 100,
    skillCooldown: 0,
    skillActiveTimer: 0,
    skillArmed: false,
    teamTempoBuffTimer: 0,
    aiState: 'Idle',
    aiTargetX: 400,
    aiReactionTimer: 0,
    aiShouldJump: false,
    aiJumpDelay: 0,
    aiAssigned: false,
    aiPlannedAttack: 'open',
    aiPlannedSet: 'open',
    netFaultCooldown: 0,
    walkCycle: 0,
    rig: createInitialRig(0),
    prevX: 400,
    prevY: CONFIG.court.floorY,
    charState: createInitialCharacterRuntimeState(btLevel),
    condition: createInitialConditionState(data.id, true),
  };
}

test('Phase 4.1: 3-tier stat caps enforce [55, 95] on BT0 base characters and [45, 115] on Breakthrough/Weakness characters', () => {
  assert.equal(CONFIG.characterBalance.baseMinStat, 55);
  assert.equal(CONFIG.characterBalance.baseMaxStat, 95);
  assert.equal(CONFIG.characterBalance.runtimeMaxStat, 115);
  assert.equal(CONFIG.characterBalance.weakeningMinStat, 45);

  const baseAkira = getCharacterById('akira');
  const baseCheck = validateCharacterBalance(baseAkira);
  assert.equal(baseCheck.valid, true, baseCheck.errors.join('; '));

  // Base character with a stat > 95 without breakthroughLevel/specModifiers must fail base validation
  const invalidBase: CharacterData = {
    ...baseAkira,
    attributes: { ...baseAkira.attributes, attack: 101 },
  };
  assert.equal(validateCharacterBalance(invalidBase).valid, false);

  // Breakthrough +5 character with attack = 104 and a Weakness stat at 48 must pass runtime validation
  const runtimeUpgraded: CharacterData = {
    ...baseAkira,
    breakthroughLevel: 5,
    attributes: {
      ...baseAkira.attributes,
      attack: 104,
      technique: 48,
    },
  };
  const runtimeCheck = validateCharacterBalance(runtimeUpgraded);
  assert.equal(runtimeCheck.valid, true, runtimeCheck.errors.join('; '));
});

test('Phase 4.2: AP budget formula and negative-AP guard when deallocating a Weakness node', () => {
  const baseNishikawa = getCharacterById('nishikawa');
  const sum8 =
    baseNishikawa.attributes.attack +
    baseNishikawa.attributes.defense +
    baseNishikawa.attributes.jump +
    baseNishikawa.attributes.speed +
    baseNishikawa.attributes.technique +
    baseNishikawa.attributes.serve +
    baseNishikawa.attributes.block +
    baseNishikawa.attributes.stamina;

  const ap0 = calculateCharacterAPBreakdown(sum8, 0, 0);
  const expectedStatBonus = Math.floor(Math.max(0, sum8 - 600) / 8);
  assert.equal(ap0.baseAp, 41);
  assert.equal(ap0.statScalingAp, expectedStatBonus);
  assert.equal(ap0.breakthroughAp, 0);
  assert.equal(ap0.totalAp, 41 + expectedStatBonus);

  // Breakthrough +3 adds +6 AP
  const apBt3 = calculateCharacterAPBudget(sum8, 3, 0);
  assert.equal(apBt3, 41 + expectedStatBonus + 6);

  // Save-level negative-AP guard: activate a Weakness node (+6 AP), spend all available AP,
  // then verify deallocating the Weakness node is rejected until normal AP nodes are lowered
  let save = createDefaultSaveData();
  save.unlockedCharacterIds.push('akira');
  save.specializationUnlockPoints.ws_offense = 50;
  save.specializationUnlockPoints.ws_defense = 50;
  save.specializationUnlockPoints.ws_identity = 50;

  for (const nodeId of [
    'ws_offense_growth',
    'ws_offense_enhancement',
    'ws_offense_tactics',
    'ws_offense_core',
    'ws_offense_unique',
    'ws_defense_growth',
    'ws_defense_enhancement',
  ]) {
    const u = unlockSpecializationNodeInSave(save, 'akira', nodeId);
    assert.equal(u.ok, true, u.reason);
    save = u.save;
  }

  // Activate Weakness node ws_weak_block (+6 AP, -6 BLK)
  const addWeak = allocateSpecializationNodeAPInSave(save, 'akira', 'ws_weak_block');
  assert.equal(addWeak.ok, true, addWeak.reason);
  save = addWeak.save;

  // Spend AP across offense & defense nodes so remaining availableAP < 6
  const spendPlan: Array<[string, number]> = [
    ['ws_offense_growth', 3],
    ['ws_offense_enhancement', 3],
    ['ws_offense_tactics', 2],
    ['ws_offense_core', 2],
    ['ws_defense_growth', 2],
  ];
  for (const [nodeId, count] of spendPlan) {
    for (let i = 0; i < count; i++) {
      const a = allocateSpecializationNodeAPInSave(save, 'akira', nodeId);
      assert.equal(a.ok, true, a.reason);
      save = a.save;
    }
  }

  const breakdownBefore = getCharacterSpecAPBreakdown(save, 'akira');
  assert.ok(
    breakdownBefore.availableAP < 6,
    `Expected availableAP < 6 after spending weakness bonus, got ${breakdownBefore.availableAP}`
  );

  // Attempting to remove ws_weak_block must fail because it would make availableAP < 0
  const blockedDealloc = deallocateSpecializationNodeAPInSave(
    save,
    'akira',
    'ws_weak_block'
  );
  assert.equal(blockedDealloc.ok, false);

  // Resetting AP frees all allocations and keeps unlockedNodes intact
  save = resetCharacterSpecPresetAPInSave(save, 'akira');
  const afterReset = getCharacterSpecAPBreakdown(save, 'akira');
  assert.equal(afterReset.spentAP, 0);
  assert.ok(getCharacterSpecializationState(save, 'akira').unlockedNodes.includes('ws_offense_unique'));
});

test('Phase 4.3: Prerequisite chain, shared unlockedNodes across 3 Presets (P1/P2/P3), and Save V2->V3 migration', () => {
  let save = createDefaultSaveData();
  save.specializationUnlockPoints.ws_offense = 20;

  // Cannot unlock Tier 2 before Tier 1
  const badUnlock = unlockSpecializationNodeInSave(save, 'mei', 'ws_offense_enhancement');
  assert.equal(badUnlock.ok, false);

  // Unlock Tier 1 -> Tier 2 in Preset 1
  save = unlockSpecializationNodeInSave(save, 'mei', 'ws_offense_growth').save;
  save = unlockSpecializationNodeInSave(save, 'mei', 'ws_offense_enhancement').save;

  // Cannot allocate Tier 2 before Tier 1 has at least 1 level
  const badAlloc = allocateSpecializationNodeAPInSave(save, 'mei', 'ws_offense_enhancement');
  assert.equal(badAlloc.ok, false);

  save = allocateSpecializationNodeAPInSave(save, 'mei', 'ws_offense_growth').save;
  save = allocateSpecializationNodeAPInSave(save, 'mei', 'ws_offense_enhancement').save;

  // Switch to Preset 2: unlockedNodes are shared, but Preset 2 has 0 spent AP
  save = switchCharacterSpecPresetInSave(save, 'mei', 1);
  const stateP2 = getCharacterSpecializationState(save, 'mei');
  assert.equal(stateP2.activePresetIndex, 1);
  assert.ok(stateP2.unlockedNodes.includes('ws_offense_enhancement'));
  assert.equal(getCharacterSpecAPBreakdown(save, 'mei', 1).spentAP, 0);
  assert.ok(getCharacterSpecAPBreakdown(save, 'mei', 0).spentAP > 0);

  // Verify lossless Save V2 -> V3 migration
  const v2Raw = JSON.stringify({
    version: 2,
    coins: 777,
    gems: 888,
    unlockedCharacterIds: ['hana', 'mio', 'rin', 'akira'],
    characterAwakening: { akira: 3 },
    skillUpgrades: { akira: 3, mio: 2 },
  });
  const migrated = parseAndMigrateSave(v2Raw).data;
  assert.equal(migrated.version, SAVE_VERSION);
  assert.equal(migrated.coins, 777);
  assert.equal(migrated.gems, 888);
  assert.equal(migrated.characterBreakthrough?.akira, 3);
  assert.ok(migrated.specializationUnlockPoints.ws_offense >= 6);
  assert.equal(migrated.characterSpecialization.akira.presets.length, 3);
});

test('Phase 4.4: Breakthrough scaling works identically in Offline and Online (Nishikawa BT+2 Spark & Sora BT+5 Pierce)', () => {
  // 1. Nishikawa BT+2 increases Spark (<4.0m) bonus to 1.12x
  const nishiBt0 = makePlayer(getCharacterById('nishikawa'), 0);
  const nishiBt2Data: CharacterData = {
    ...getCharacterById('nishikawa'),
    breakthroughLevel: 2,
    resolvedParamOverrides: resolveCharacterBreakthroughScaling('nishikawa', 'WS', 2).paramOverrides,
  };
  const nishiBt2 = makePlayer(nishiBt2Data, 2);

  // Contact at 3.5m (< 4.0m threshold)
  const ballY35m = CONFIG.court.floorY - 3.5 * CONFIG.units.pxPerVerticalMeter;
  const mods0 = getCharacteristicModifiers(nishiBt0, { ballY: ballY35m, attackType: 'open' });
  const mods2 = getCharacteristicModifiers(nishiBt2, { ballY: ballY35m, attackType: 'open' });
  assert.ok(Math.abs(mods0.attackMult - 1.1) < 1e-6);
  assert.ok(Math.abs(mods2.attackMult - 1.12) < 1e-6);

  // 2. Sora BT+5 increases High-Altitude Smash (>=4.0m) slidingPiercePower to 0.96 in both Offline and Online
  const soraBt5Scaling = resolveCharacterBreakthroughScaling('sora', 'WS', 5);
  assert.equal(soraBt5Scaling.paramOverrides.slidingPiercePower, 0.96);

  const seats: RoomSeatState[] = [
    {
      seatIndex: 0,
      team: 'left',
      role: 'WS',
      isAi: false,
      clientId: 'c1',
      playerName: 'SoraP1',
      characterId: 'sora',
      ready: true,
      connected: true,
      pingMs: 10,
      breakthroughLevel: 5,
    },
    {
      seatIndex: 1,
      team: 'left',
      role: 'S',
      isAi: true,
      clientId: null,
      playerName: 'AI',
      characterId: 'kuroe',
      ready: true,
      connected: true,
      pingMs: 0,
    },
    {
      seatIndex: 2,
      team: 'left',
      role: 'MB',
      isAi: true,
      clientId: null,
      playerName: 'AI',
      characterId: 'reika',
      ready: true,
      connected: true,
      pingMs: 0,
    },
    {
      seatIndex: 3,
      team: 'right',
      role: 'WS',
      isAi: true,
      clientId: null,
      playerName: 'AI',
      characterId: 'hana',
      ready: true,
      connected: true,
      pingMs: 0,
    },
    {
      seatIndex: 4,
      team: 'right',
      role: 'S',
      isAi: true,
      clientId: null,
      playerName: 'AI',
      characterId: 'mio',
      ready: true,
      connected: true,
      pingMs: 0,
    },
    {
      seatIndex: 5,
      team: 'right',
      role: 'MB',
      isAi: true,
      clientId: null,
      playerName: 'AI',
      characterId: 'rin',
      ready: true,
      connected: true,
      pingMs: 0,
    },
  ];
  const sim = new AuthoritativeVolleyballSim('BT5ROOM', seats);
  const onlineSora = sim.players[0];
  const ballY42m = CONFIG.court.floorY - 4.2 * CONFIG.units.pxPerVerticalMeter;
  const onlineSoraMods = getCharacteristicModifiers(onlineSora, {
    ballY: ballY42m,
    attackType: 'open',
  });
  assert.ok(Math.abs(onlineSoraMods.slidingPiercePower - 0.96) < 1e-6);
});

test('Phase 4.5: Flagship Unique Specialization Nodes (Aoi, Kaede, Celeste, Valkyrie) execute deterministically', () => {
  // 1. Aoi Unique Node: ignores Worked Up jump penalty (-3%)
  const aoiSpecState = createDefaultCharacterSpecializationState();
  aoiSpecState.unlockedNodes = ['ws_identity_unique'];
  aoiSpecState.presets[0].allocations = { ws_identity_unique: 1 };
  const aoiSpecMods = resolveSpecializationModifiers('WS', 'aoi', aoiSpecState, 620, 0);
  assert.equal(aoiSpecMods.ignoreWorkedUpJumpPenalty, true);

  const aoiNormal = getCharacterById('aoi');
  const aoiUpgraded: CharacterData = { ...aoiNormal, specModifiers: aoiSpecMods };
  const aoiNormalPlayer = makePlayer(aoiNormal);
  aoiNormalPlayer.condition!.kind = 'worked_up';
  const aoiUniquePlayer = makePlayer(aoiUpgraded);
  aoiUniquePlayer.condition!.kind = 'worked_up';

  const modsWorkedUpNormal = getCharacterGameplayModifiers(aoiNormalPlayer);
  const modsWorkedUpUnique = getCharacterGameplayModifiers(aoiUniquePlayer);
  assert.ok(
    modsWorkedUpUnique.jumpMult > modsWorkedUpNormal.jumpMult,
    `Expected Aoi Unique jumpMult (${modsWorkedUpUnique.jumpMult}) > normal Worked Up jumpMult (${modsWorkedUpNormal.jumpMult})`
  );

  // 2. Kaede Unique Node: converts Discouraged -> Worked Up
  const kaedeSpecState = createDefaultCharacterSpecializationState();
  kaedeSpecState.unlockedNodes = ['mb_identity_unique'];
  kaedeSpecState.presets[0].allocations = { mb_identity_unique: 1 };
  const kaedeSpecMods = resolveSpecializationModifiers('MB', 'kaede', kaedeSpecState, 620, 0);
  const kaedePlayer = makePlayer({ ...getCharacterById('kaede'), specModifiers: kaedeSpecMods });
  applyForcedCondition(kaedePlayer, 'discouraged', 2, 'test_discouraged');
  assert.equal(kaedePlayer.condition?.kind, 'worked_up');

  // 3. Celeste Unique Node: at 5 Celestial Alignment stacks, converts Discouraged -> Engaged
  const celesteSpecState = createDefaultCharacterSpecializationState();
  celesteSpecState.unlockedNodes = ['s_identity_unique'];
  celesteSpecState.presets[0].allocations = { s_identity_unique: 1 };
  const celesteSpecMods = resolveSpecializationModifiers('S', 'celeste', celesteSpecState, 640, 0);
  const celestePlayer = makePlayer({
    ...getCharacterById('celeste'),
    specModifiers: celesteSpecMods,
  });
  celestePlayer.charState!.stacks.celestial = 4;
  applyForcedCondition(celestePlayer, 'discouraged', 2, 'test_skyball');
  assert.equal(celestePlayer.condition?.kind, 'discouraged');
  executeCharacteristicSkillActivation(celestePlayer);
  assert.equal(celestePlayer.charState!.stacks.celestial, 5);
  assert.equal(celestePlayer.condition?.kind, 'engaged');

  // 4. Valkyrie Unique Node: kill_block drains 30% of opponent spikers' charge gauge
  const valkSpecState = createDefaultCharacterSpecializationState();
  valkSpecState.unlockedNodes = ['mb_defense_unique'];
  valkSpecState.presets[0].allocations = { mb_defense_unique: 1 };
  const valkSpecMods = resolveSpecializationModifiers('MB', 'valkyrie', valkSpecState, 640, 0);
  assert.equal(valkSpecMods.stuffBlockDrainOpponentGaugeRatio, 0.3);

  const bus = new MatchEventBus();
  const valkyriePlayer = makePlayer({
    ...getCharacterById('valkyrie'),
    team: 'left',
    specModifiers: valkSpecMods,
  });
  const oppSpiker = makePlayer({
    ...getCharacterById('nishikawa'),
    team: 'right',
  });
  oppSpiker.charState!.gauge = 0.9;
  const ball = createBallEntity(CONFIG.court.netX, 260);
  const players = [valkyriePlayer, oppSpiker];
  const runtime = new CharacteristicRuntime(bus, () => players, () => ball);
  const condSys = new ConditionSystem(bus, () => players, () => ball);

  bus.emit('onBlockContact', {
    playerId: valkyriePlayer.data.id,
    team: 'left',
    outcome: 'kill_block',
    quality: 'PERFECT',
    timingBias: 'perfect',
    incomingSpeedPx: 950,
    outgoingSpeedPx: 620,
    shieldDamage: 0,
    isBlockBreak: false,
    ballX: CONFIG.court.netX,
    ballY: 260,
  });

  assert.ok(Math.abs(oppSpiker.charState!.gauge - 0.6) < 1e-6);
  runtime.dispose();
  condSys.dispose();
});
