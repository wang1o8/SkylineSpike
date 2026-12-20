import assert from 'node:assert/strict';
import test from 'node:test';
import { ALL_PLAYABLE_CHARACTERS, getCharacterById } from './characters';
import { CONFIG } from './config';
import {
  BASE_GACHA_RATES,
  GACHA_BANNERS,
  PITY_THRESHOLDS,
  computePullCost,
  executeGachaPull,
} from './gacha';
import {
  AWAKENING_FRAGMENT_COSTS,
  DUPLICATE_FRAGMENTS_BY_RARITY,
  MAX_AWAKENING_LEVEL,
  MAX_GACHA_HISTORY,
  SAVE_VERSION,
  STARTER_GEMS,
  STARTER_RECRUIT_TICKETS,
  applyUpgradesToCharacter,
  awakenCharacterInSave,
  createDefaultSaveData,
  parseAndMigrateSave,
} from './progression';

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

test('Save V1 migrates seamlessly to V2 preserving progress and seeding starter gems/tickets', () => {
  const legacyV1 = JSON.stringify({
    version: 1,
    exp: 85,
    level: 4,
    coins: 640,
    unlockedCharacterIds: ['hana', 'mio', 'rin', 'aoi'],
    lineupIds: ['aoi', 'mio', 'rin'],
    controlledCharacterId: 'aoi',
    statUpgrades: { hana: { attack: 2, speed: 1 } },
    storyCompletedMatchIds: ['match_1'],
  });

  const { data, recoveredFromCorruption } = parseAndMigrateSave(legacyV1);
  assert.equal(recoveredFromCorruption, false);
  assert.equal(data.version, SAVE_VERSION);
  assert.equal(data.level, 4);
  assert.equal(data.coins, 640);
  assert.equal(data.gems, STARTER_GEMS);
  assert.equal(data.recruitTickets, STARTER_RECRUIT_TICKETS);
  assert.deepEqual(data.lineupIds, ['aoi', 'mio', 'rin']);
  assert.equal(data.controlledCharacterId, 'aoi');
  assert.equal(data.gachaPity.totalPulls, 0);
  assert.deepEqual(data.characterFragments, {});
  assert.deepEqual(data.characterAwakening, {});
});

test('Save V2 sanitizes corrupted awakening levels, negative fragments, and out-of-range pity', () => {
  const dirtyV2 = JSON.stringify({
    version: 2,
    coins: 500,
    gems: 0,
    recruitTickets: 0,
    unlockedCharacterIds: ['hana', 'mio', 'rin', 'akira'],
    characterFragments: { akira: 42, fake_char: 99, hana: -10 },
    characterAwakening: { akira: 99, hana: -3, fake_char: 2 },
    gachaPity: {
      pullsSinceAPlus: 999,
      pullsSinceS: 999,
      pullsSinceSPlus: 999,
      totalPulls: 25,
      history: [{ id: 'bad' }],
    },
  });

  const { data, recoveredFromCorruption } = parseAndMigrateSave(dirtyV2);
  assert.equal(recoveredFromCorruption, false);
  assert.equal(data.gems, 0);
  assert.equal(data.recruitTickets, 0);
  assert.equal(data.characterFragments.akira, 42);
  assert.equal(data.characterFragments.fake_char, undefined);
  assert.equal(data.characterFragments.hana, undefined);
  assert.equal(data.characterAwakening.akira, MAX_AWAKENING_LEVEL);
  assert.equal(data.characterAwakening.hana, undefined);
  assert.equal(data.gachaPity.pullsSinceAPlus, 9);
  assert.equal(data.gachaPity.pullsSinceS, 79);
  assert.equal(data.gachaPity.pullsSinceSPlus, 159);
  assert.equal(data.gachaPity.history.length, 0);
});

test('Gacha banners cover valid featured characters and rate table sums to 1.0', () => {
  const rateSum = Object.values(BASE_GACHA_RATES).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(rateSum - 1) < 1e-9);

  const playableIds = new Set(ALL_PLAYABLE_CHARACTERS.map((c) => c.id));
  assert.ok(GACHA_BANNERS.length >= 4);
  for (const banner of GACHA_BANNERS) {
    assert.ok(playableIds.has(banner.showcaseId));
    for (const id of banner.featuredMainPool) {
      assert.ok(playableIds.has(id), `Featured id ${id} must be playable`);
    }
  }
});

test('Gacha deducts Recruit Tickets before Gems on gem banners and rejects insufficient currency', () => {
  const base = {
    ...createDefaultSaveData(),
    gems: 1600,
    recruitTickets: 3,
    coins: 120,
  };
  const cost10 = computePullCost(base, 'starlight_legends', 10);
  assert.equal(cost10.canAfford, true);
  assert.equal(cost10.ticketsNeeded, 3);
  assert.equal(cost10.gemsNeeded, 7 * 160);

  const { save: after10, batch } = executeGachaPull(
    base,
    'starlight_legends',
    10,
    createSeededRng(42)
  );
  assert.equal(batch.ok, true);
  assert.equal(batch.results.length, 10);
  assert.equal(batch.ticketsSpent, 3);
  assert.equal(batch.gemsSpent, 1120);
  assert.equal(after10.recruitTickets, 0);
  assert.equal(after10.gems, 1600 - 1120);

  // Coin banner rejects when coins < 250
  const coinAttempt = executeGachaPull(after10, 'club_scout', 1, createSeededRng(7));
  assert.equal(coinAttempt.batch.ok, false);
  assert.equal(coinAttempt.save.coins, after10.coins);
});

test('Hard pity guarantees A+ at 10, S/S+ at 80, and S+ at 160 while resetting counters', () => {
  const alwaysWorstRng = () => 0.999; // Always rolls C unless pity intervenes

  // 10th pull guarantees at least A
  let save = { ...createDefaultSaveData(), gems: 100000, recruitTickets: 0 };
  const ten = executeGachaPull(save, 'starlight_legends', 10, alwaysWorstRng);
  assert.equal(ten.batch.ok, true);
  const tenth = ten.batch.results[9];
  assert.ok(['A', 'S', 'S+'].includes(tenth.rarity));
  assert.equal(tenth.triggeredPity, 'a_plus_10');
  assert.equal(ten.save.gachaPity.pullsSinceAPlus, 0);

  // 80th pull guarantees S or S+
  save = {
    ...createDefaultSaveData(),
    gems: 100000,
    recruitTickets: 0,
    gachaPity: {
      pullsSinceAPlus: 0,
      pullsSinceS: PITY_THRESHOLDS.S_HARD - 1,
      pullsSinceSPlus: PITY_THRESHOLDS.S_HARD - 1,
      totalPulls: 79,
      history: [],
    },
  };
  const eighty = executeGachaPull(save, 'starlight_legends', 1, alwaysWorstRng);
  assert.ok(eighty.batch.results[0].rarity === 'S' || eighty.batch.results[0].rarity === 'S+');
  assert.equal(eighty.batch.results[0].triggeredPity, 's_80');
  assert.equal(eighty.save.gachaPity.pullsSinceS, 0);

  // 160th pull strictly guarantees S+
  save = {
    ...createDefaultSaveData(),
    gems: 100000,
    recruitTickets: 0,
    gachaPity: {
      pullsSinceAPlus: 0,
      pullsSinceS: 0,
      pullsSinceSPlus: PITY_THRESHOLDS.S_PLUS_HARD - 1,
      totalPulls: 159,
      history: [],
    },
  };
  const oneSixty = executeGachaPull(save, 'starlight_legends', 1, alwaysWorstRng);
  assert.equal(oneSixty.batch.results[0].rarity, 'S+');
  assert.equal(oneSixty.batch.results[0].triggeredPity, 's_plus_160');
  assert.equal(oneSixty.save.gachaPity.pullsSinceSPlus, 0);
  assert.equal(oneSixty.save.gachaPity.pullsSinceS, 0);
  assert.equal(oneSixty.save.gachaPity.pullsSinceAPlus, 0);
});

test('Duplicate pulls convert into fragments and Awakening upgrades stats within balance ceiling 95', () => {
  // Own all 21 playable characters so every pull is a guaranteed duplicate
  let save = {
    ...createDefaultSaveData(),
    gems: 50000,
    recruitTickets: 0,
    unlockedCharacterIds: ALL_PLAYABLE_CHARACTERS.map((c) => c.id),
  };

  const res = executeGachaPull(save, 'midori_wind', 10, createSeededRng(2026));
  assert.equal(res.batch.ok, true);
  for (const item of res.batch.results) {
    assert.equal(item.isNew, false);
    assert.equal(item.isDuplicate, true);
    assert.equal(item.fragmentsGained, DUPLICATE_FRAGMENTS_BY_RARITY[item.rarity]);
  }

  // Test full Awakening ★0 -> ★5 on Akira (S+ with high base stats near ceiling)
  const totalCost = AWAKENING_FRAGMENT_COSTS.reduce((a, b) => a + b, 0);
  save = {
    ...res.save,
    tieredFragments: { ...res.save.tieredFragments, 'S+': totalCost + 10 },
  };

  for (let star = 1; star <= MAX_AWAKENING_LEVEL; star++) {
    const aw = awakenCharacterInSave(save, 'akira');
    assert.equal(aw.awakened, true);
    assert.equal(aw.newLevel, star);
    save = aw.save;
  }
  assert.ok(save.tieredFragments['S+'] >= 10);

  // Attempting ★6 must fail cleanly
  const over = awakenCharacterInSave(save, 'akira');
  assert.equal(over.awakened, false);

  // Verify every single attribute obeys CONFIG.characterBalance.runtimeMaxStat (115)
  const baseAkira = getCharacterById('akira');
  const upgradedAkira = applyUpgradesToCharacter(baseAkira, save);
  for (const val of Object.values(upgradedAkira.attributes)) {
    assert.ok(
      val <= CONFIG.characterBalance.runtimeMaxStat,
      `Stat ${val} exceeded runtimeMaxStat ${CONFIG.characterBalance.runtimeMaxStat}`
    );
  }
  assert.ok(upgradedAkira.attributes.stamina > baseAkira.attributes.stamina);
});

test('500 seeded pulls stay deterministic, cap history at 50, and drop all rarities', () => {
  const rngA = createSeededRng(99123);
  const rngB = createSeededRng(99123);

  let saveA = { ...createDefaultSaveData(), gems: 500000, recruitTickets: 0 };
  let saveB = { ...createDefaultSaveData(), gems: 500000, recruitTickets: 0 };
  const rarityCounts: Record<string, number> = { C: 0, B: 0, A: 0, S: 0, 'S+': 0 };

  for (let i = 0; i < 50; i++) {
    const rA = executeGachaPull(saveA, 'starlight_legends', 10, rngA);
    const rB = executeGachaPull(saveB, 'starlight_legends', 10, rngB);
    assert.equal(rA.batch.ok, true);
    assert.deepEqual(
      rA.batch.results.map((x) => x.characterId),
      rB.batch.results.map((x) => x.characterId)
    );
    for (const item of rA.batch.results) {
      rarityCounts[item.rarity] += 1;
    }
    saveA = rA.save;
    saveB = rB.save;
  }

  assert.equal(saveA.gachaPity.totalPulls, 500);
  assert.equal(saveA.gachaPity.history.length, MAX_GACHA_HISTORY);
  for (const r of ['C', 'B', 'A', 'S', 'S+']) {
    assert.ok(rarityCounts[r] > 0, `Expected rarity ${r} to drop within 500 pulls`);
  }
});
