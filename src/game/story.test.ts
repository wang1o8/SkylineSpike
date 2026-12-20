import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_STORY_MATCHES,
  CHARACTER_SIDE_STORIES,
  STORY_CHAPTERS,
  STORY_SCENE_META,
  filterDialogueLinesByFlags,
  getEventDialogueLines,
  getSideStoryById,
  getStoryMatchById,
  getStoryProgressionSummary,
  getTournamentDialogueLines,
  resolveSpeakerIdentity,
} from './story';
import { getRivalClubById } from './modes';
import {
  completeSideStoryInSave,
  createDefaultSaveData,
  parseAndMigrateSave,
  recordStoryChoiceInSave,
} from './progression';
import { getRelationshipProgress } from './synergy';

test('Story Mode catalog loads 7 chapters (82 episodes) and 6 side stories with valid scenes and special clubs', () => {
  assert.equal(STORY_CHAPTERS.length, 7);
  assert.deepEqual(
    STORY_CHAPTERS.map((ch) => ch.matches.length),
    [10, 11, 12, 12, 12, 15, 10]
  );
  assert.equal(ALL_STORY_MATCHES.length, 82);
  assert.equal(CHARACTER_SIDE_STORIES.length, 6);

  // Every chapter, match, and side story has valid scene metadata & rival club fallback
  for (const ch of STORY_CHAPTERS) {
    assert.ok(STORY_SCENE_META[ch.sceneBg]);
    for (const m of ch.matches) {
      assert.ok(getRivalClubById(m.clubId).roster.length === 3, `Invalid clubId ${m.clubId}`);
      assert.ok(m.preDialogue.length >= 2);
      assert.ok(m.postWinDialogue.length >= 1);
      assert.ok(m.postLoseDialogue.length >= 1);
    }
  }
  for (const side of CHARACTER_SIDE_STORIES) {
    assert.ok(STORY_SCENE_META[side.sceneBg]);
    assert.ok(side.dialogue.length >= 8);
    assert.ok(side.rewardBondExp > 0);
  }
});

test('Speaker normalization maps Hinata_Aka, Kurosawa, and Hinatazaka vs rival sides accurately', () => {
  const hinataAka = resolveSpeakerIdentity('Hinata_Aka');
  assert.equal(hinataAka.speakerId, 'hinata');
  assert.equal(hinataAka.speakerName, 'Hinata (Akatsuki)');
  assert.equal(hinataAka.side, 'right');

  const kurosawa = resolveSpeakerIdentity('Kurosawa');
  assert.equal(kurosawa.speakerId, 'sei_shiori');
  assert.equal(kurosawa.speakerName, 'Kurosawa');
  assert.equal(kurosawa.side, 'right');

  for (const member of ['Hana', 'Mio', 'Rin', 'Kuroe', 'Aoi', 'Nana']) {
    assert.equal(resolveSpeakerIdentity(member).side, 'left');
  }
  for (const rival of ['Sora', 'Yuki', 'Kaya', 'Akira', 'Celeste', 'Valkyrie']) {
    assert.equal(resolveSpeakerIdentity(rival).side, 'right');
  }
});

test('getStoryProgressionSummary unlocks chapters sequentially from ch1_m10 to ch6_m15 and unlocks side stories', () => {
  const initial = getStoryProgressionSummary([], []);
  assert.equal(initial.unlockedChapterIds.has(1), true);
  assert.equal(initial.unlockedChapterIds.has(2), false);
  assert.equal(initial.unlockedChapterIds.has(7), false);
  assert.equal(initial.unlockedSideStoryIds.has('ngoai_truyen_1'), true);
  assert.equal(initial.unlockedSideStoryIds.has('ngoai_truyen_2'), false);

  const afterCh1 = getStoryProgressionSummary(['ch1_m10'], []);
  assert.equal(afterCh1.unlockedChapterIds.has(2), true);
  assert.equal(afterCh1.unlockedChapterIds.has(3), false);
  assert.equal(afterCh1.unlockedSideStoryIds.has('ngoai_truyen_2'), true);

  const afterCh6 = getStoryProgressionSummary(
    ['ch1_m10', 'ch2_m11', 'ch3_m12', 'ch4_m12', 'ch5_m12', 'ch6_m15'],
    ['ngoai_truyen_1']
  );
  for (let id = 1; id <= 7; id++) {
    assert.equal(afterCh6.unlockedChapterIds.has(id), true);
  }
  for (let i = 1; i <= 6; i++) {
    assert.equal(afterCh6.unlockedSideStoryIds.has(`ngoai_truyen_${i}`), true);
  }
  assert.equal(afterCh6.completedSideStories, 1);
});

test('recordStoryChoiceInSave saves storyFlags without duplicates and grants rewards only once', () => {
  const match = getStoryMatchById('ch1_m6');
  assert.ok(match);
  const choiceLine = match.preDialogue.find((l) => l.choices && l.choices.length >= 2);
  assert.ok(choiceLine && choiceLine.choices && choiceLine.choiceKey);

  const firstChoice = choiceLine.choices[0];
  const secondChoice = choiceLine.choices[1];
  const base = createDefaultSaveData();

  const res1 = recordStoryChoiceInSave(base, choiceLine.choiceKey, firstChoice);
  assert.equal(res1.firstTimeReward, true);
  assert.equal(res1.save.storyChoices[choiceLine.choiceKey], firstChoice.id);
  assert.equal(res1.save.coins, base.coins + (firstChoice.effect.bonusCoins ?? 0));
  assert.equal(res1.save.gems, base.gems + (firstChoice.effect.bonusGems ?? 0));
  assert.ok(firstChoice.setsFlag);
  assert.ok(res1.save.storyFlags?.includes(firstChoice.setsFlag));

  if (firstChoice.effect.bondPair && firstChoice.effect.bondExp) {
    const [a, b] = firstChoice.effect.bondPair;
    assert.equal(getRelationshipProgress(res1.save.relationships, a, b).exp, firstChoice.effect.bondExp);
  }

  // Replaying and switching branch updates recorded choice and setsFlag cleanly without duplicate flags or farmed rewards
  const res2 = recordStoryChoiceInSave(res1.save, choiceLine.choiceKey, secondChoice);
  assert.equal(res2.firstTimeReward, false);
  assert.equal(res2.save.storyChoices[choiceLine.choiceKey], secondChoice.id);
  assert.equal(res2.save.coins, res1.save.coins);
  assert.equal(res2.save.gems, res1.save.gems);

  // Re-choosing the same flag does not duplicate storyFlags entries
  const res3 = recordStoryChoiceInSave(res2.save, choiceLine.choiceKey, firstChoice);
  assert.equal(res3.firstTimeReward, false);
  assert.equal(
    (res3.save.storyFlags ?? []).filter((f) => f === firstChoice.setsFlag).length,
    1
  );
});

test('filterDialogueLinesByFlags respects ifFlag in main campaign, side stories, and tournaments', () => {
  const ch1m7 = getStoryMatchById('ch1_m7');
  assert.ok(ch1m7);
  const flaggedCount = ch1m7.preDialogue.filter((l) => Boolean(l.ifFlag)).length;
  assert.ok(flaggedCount >= 1);

  const withoutFlags = filterDialogueLinesByFlags(ch1m7.preDialogue, []);
  const withLamToc = filterDialogueLinesByFlags(ch1m7.preDialogue, ['co_lam_toc']);
  assert.ok(withLamToc.length > withoutFlags.length);

  // Side story ngoai_truyen_1 has embedded choice
  const side1 = getSideStoryById('ngoai_truyen_1');
  assert.ok(side1);
  assert.ok(side1.dialogue.some((l) => l.choices && l.choices.length >= 2));

  // Tournament & Event dialogues filter by storyFlags cleanly
  const sprintWithout = getTournamentDialogueLines('cup_sprint_4', 'semi', [], 'aoba');
  const sprintWith = getTournamentDialogueLines('cup_sprint_4', 'semi', ['co_lam_toc'], 'aoba');
  assert.ok(sprintWith.length > sprintWithout.length);
  assert.ok(getEventDialogueLines('evt_kurogane_rivalry', 'intro', []).length >= 4);
});

test('completeSideStoryInSave awards first-clear bond EXP, gems, and coins idempotently (including ngoai_truyen_5)', () => {
  const side5 = getSideStoryById('ngoai_truyen_5');
  assert.ok(side5);
  assert.equal(side5.characterId, 'kaede');
  assert.equal(side5.partnerId, 'aka_noa');
  assert.deepEqual(side5.bondPair, ['kaede', 'hinata']);

  const base = createDefaultSaveData();
  const first = completeSideStoryInSave(base, side5);
  assert.equal(first.firstClear, true);
  assert.ok(first.save.storyCompletedSideStoryIds.includes('ngoai_truyen_5'));
  assert.equal(first.save.gems, base.gems + side5.rewardGems);
  assert.equal(first.save.coins, base.coins + side5.rewardCoins);
  assert.equal(
    getRelationshipProgress(first.save.relationships, 'kaede', 'hinata').exp,
    side5.rewardBondExp
  );

  const replay = completeSideStoryInSave(first.save, side5);
  assert.equal(replay.firstClear, false);
  assert.equal(replay.save.gems, first.save.gems);
  assert.equal(replay.save.coins, first.save.coins);
});

test('parseAndMigrateSave safely migrates legacy saves without storyFlags and persists new story fields', () => {
  const legacyRaw = JSON.stringify({
    version: 2,
    coins: 250,
    storyCompletedMatchIds: ['ch1_m1', 'ch1_m10'],
  });
  const migrated = parseAndMigrateSave(legacyRaw).data;
  assert.deepEqual(migrated.storyCompletedMatchIds, ['ch1_m1', 'ch1_m10']);
  assert.deepEqual(migrated.storyCompletedSideStoryIds, []);
  assert.deepEqual(migrated.storyChoices, {});
  assert.deepEqual(migrated.storyFlags, []);

  const withStory = createDefaultSaveData();
  withStory.storyCompletedMatchIds = ['ch1_m1', 'ch3_m12'];
  withStory.storyCompletedSideStoryIds = ['ngoai_truyen_1', 'ngoai_truyen_2'];
  withStory.storyChoices = { ch1_m6_choice: 'chon_lam_toc' };
  withStory.storyFlags = ['co_lam_toc', 'co_lam_toc', 'co_doc_vai_bo_nho'];
  const reloaded = parseAndMigrateSave(JSON.stringify(withStory)).data;
  assert.deepEqual(reloaded.storyCompletedSideStoryIds, ['ngoai_truyen_1', 'ngoai_truyen_2']);
  assert.deepEqual(reloaded.storyChoices, { ch1_m6_choice: 'chon_lam_toc' });
  assert.deepEqual(reloaded.storyFlags, ['co_lam_toc', 'co_doc_vai_bo_nho']);
});
