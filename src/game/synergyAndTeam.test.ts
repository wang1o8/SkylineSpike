import assert from 'node:assert/strict';
import test from 'node:test';
import { CONFIG } from './config';
import {
  ALL_PLAYABLE_CHARACTERS,
  getCharacterById,
} from './characters';
import {
  AWAKENING_FRAGMENT_COSTS,
  awakenCharacterInSave,
  buildPlayerTeamRoster,
  createDefaultSaveData,
  grantMatchRelationshipExp,
  parseAndMigrateSave,
  renameTeamPresetInSave,
  selectTeamPresetInSave,
  trainPairBondInSave,
  updateActiveLineupAndPresetInSave,
  type SaveData,
} from './progression';
import {
  BOND_TRAINING_COST_COINS,
  MAX_RELATIONSHIP_LEVEL,
  computeAutoOptimizedLineup,
  computeRelationshipLevel,
  evaluateTeamSynergies,
  findPairedSynergyCombo,
  getRelationshipPairKey,
} from './synergy';

test('Starter Hinatazaka trio activates Duo Combos, Full School Squad, and Classic 3-Position synergies', () => {
  const evalRes = evaluateTeamSynergies(['hana', 'mio', 'rin']);
  const ids = evalRes.synergies.map((s) => s.id);

  assert.ok(ids.includes('duo_hana_mio'));
  assert.ok(ids.includes('duo_hana_rin'));
  assert.ok(ids.includes('duo_mio_rin'));
  assert.ok(ids.includes('school_hinatazaka_3'));
  assert.ok(ids.includes('role_classic_3v3'));
  assert.equal(evalRes.hasFullRoleBalance, true);
  assert.ok(evalRes.primaryCombo?.comboSkillName);

  const paired = findPairedSynergyCombo(evalRes, 'mio', 'hana');
  assert.ok(paired);
  assert.equal(paired?.comboSkillName, 'Solar Tempo Spike');
});

test('Hoshizora legendary trio activates Starlight Supernova and full school formation', () => {
  const evalRes = evaluateTeamSynergies(['akira', 'celeste', 'valkyrie']);
  const ids = evalRes.synergies.map((s) => s.id);
  assert.ok(ids.includes('duo_akira_celeste'));
  assert.ok(ids.includes('duo_akira_valkyrie'));
  assert.ok(ids.includes('duo_celeste_valkyrie'));
  assert.ok(ids.includes('school_hoshizora_3'));
  assert.ok(ids.includes('role_classic_3v3'));

  const paired = findPairedSynergyCombo(evalRes, 'celeste', 'akira');
  assert.equal(paired?.comboSkillName, 'Starlight Supernova');
});

test('Relationship bond EXP levels pairs cleanly up to Lv.5 and scales duo bonuses', () => {
  const base = createDefaultSaveData();
  let save = {
    ...base,
    unlockedCharacterIds: [...base.unlockedCharacterIds, 'hana', 'mio', 'rin'],
    coins: 2000,
  };

  const baseEval = evaluateTeamSynergies(['hana', 'mio', 'rin'], save.relationships);
  const baseDuo = baseEval.synergies.find((s) => s.id === 'duo_hana_mio')!;
  const baseAtkBonus = baseDuo.statBonus.attack ?? 0;

  // Award match bond EXP across 2 wins (+30 EXP -> Lv.2)
  const m1 = grantMatchRelationshipExp(save, ['hana', 'mio', 'rin'], true);
  assert.equal(m1.levelUps.length, 0);
  const m2 = grantMatchRelationshipExp(m1.save, ['hana', 'mio', 'rin'], true);
  assert.equal(m2.levelUps.length, 3);
  assert.equal(m2.levelUps[0].newLevel, 2);
  save = m2.save;

  // Train hana × mio to Lv.5 via bond training
  let safety = 0;
  while (safety < 20) {
    const res = trainPairBondInSave(save, 'hana', 'mio');
    if (!res.trained) break;
    save = res.save;
    safety += 1;
  }
  const key = getRelationshipPairKey('hana', 'mio');
  assert.equal(save.relationships[key].level, MAX_RELATIONSHIP_LEVEL);
  assert.equal(computeRelationshipLevel(save.relationships[key].exp), MAX_RELATIONSHIP_LEVEL);
  assert.ok(save.coins < 2000);

  // Attempting to train beyond Lv.5 fails without deducting coins
  const coinsAtMax = save.coins;
  const overTrain = trainPairBondInSave(save, 'hana', 'mio');
  assert.equal(overTrain.trained, false);
  assert.equal(overTrain.save.coins, coinsAtMax);

  // Insufficient coins fails cleanly
  const broke = trainPairBondInSave({ ...createDefaultSaveData(), coins: BOND_TRAINING_COST_COINS - 1 }, 'hana', 'mio');
  assert.equal(broke.trained, false);

  // Lv.5 bond scales duo attack bonus above Lv.1 base
  const maxEval = evaluateTeamSynergies(['hana', 'mio', 'rin'], save.relationships);
  const maxDuo = maxEval.synergies.find((s) => s.id === 'duo_hana_mio')!;
  assert.ok((maxDuo.statBonus.attack ?? 0) > baseAtkBonus);
});

test('Team Presets persist, switch, rename, and sanitize safely on load', () => {
  const base = createDefaultSaveData();
  let save = {
    ...base,
    unlockedCharacterIds: ['mei', 'haru', 'toma', 'aoi', 'nana', 'kuroe'],
  };

  // Switch to preset_2 and assign Midori trio
  save = selectTeamPresetInSave(save, 'preset_2');
  assert.equal(save.activePresetId, 'preset_2');
  save = updateActiveLineupAndPresetInSave(save, ['aoi', 'nana', 'kuroe'], 'aoi');
  save = renameTeamPresetInSave(save, 'preset_2', 'Đội Tốc Độ Midori');
  assert.deepEqual(save.lineupIds, ['aoi', 'nana', 'kuroe']);

  // Switch back to preset_1 -> restores starter C-tier trio
  save = selectTeamPresetInSave(save, 'preset_1');
  assert.deepEqual(save.lineupIds, ['mei', 'haru', 'toma']);

  // Round-trip through JSON save migration
  const { data } = parseAndMigrateSave(JSON.stringify(save));
  assert.equal(data.teamPresets.length, 3);
  assert.equal(data.teamPresets[1].name, 'Đội Tốc Độ Midori');
  assert.deepEqual(data.teamPresets[1].lineupIds, ['aoi', 'nana', 'kuroe']);
});

test('Stacking Stat Upgrades + ★5 Awakening + Full Synergies strictly obeys maxStat = 95', () => {
  const totalAwakenFrags = AWAKENING_FRAGMENT_COSTS.reduce((a, b) => a + b, 0);
  let save: SaveData = {
    ...createDefaultSaveData(),
    unlockedCharacterIds: ALL_PLAYABLE_CHARACTERS.map((c) => c.id),
    lineupIds: ['akira', 'celeste', 'valkyrie'] as [string, string, string],
    controlledCharacterId: 'akira',
    statUpgrades: {
      akira: { attack: 5, jump: 5, speed: 5 },
      celeste: { technique: 5, defense: 5, speed: 5 },
      valkyrie: { block: 5, jump: 5, defense: 5 },
    },
    characterFragments: { akira: totalAwakenFrags },
  };
  for (let i = 0; i < 5; i++) {
    save = awakenCharacterInSave(save, 'akira').save;
  }

  const roster = buildPlayerTeamRoster(save);
  assert.equal(roster.length, 3);
  for (const ch of roster) {
    for (const [k, val] of Object.entries(ch.attributes)) {
      assert.ok(
        (val as number) <= CONFIG.characterBalance.runtimeMaxStat,
        `${ch.id}.${k} = ${val} exceeded runtimeMaxStat ${CONFIG.characterBalance.runtimeMaxStat}`
      );
    }
  }
});

test('computeAutoOptimizedLineup selects a balanced 3-position lineup maximizing synergy power', () => {
  const unlocked = ['hana', 'mio', 'rin', 'akira', 'celeste', 'valkyrie', 'mei'];
  const best = computeAutoOptimizedLineup(unlocked);
  assert.equal(new Set(best).size, 3);
  const roles = new Set(best.map((id) => getCharacterById(id).role));
  assert.equal(roles.size, 3);
  assert.deepEqual(best.sort(), ['akira', 'celeste', 'valkyrie']);
});
