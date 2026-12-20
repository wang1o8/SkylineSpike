import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyOnlineMatchToRankProgress,
  computeOnlineRankedDelta,
  createDefaultOnlineRankProgress,
  getClaimableRankTiers,
  getRankProgressPct,
  getRankTierForMmr,
  INITIAL_ONLINE_MMR,
  MAX_ONLINE_MMR,
  MIN_ONLINE_MMR,
  RANK_TIERS,
  sanitizeOnlineRankProgress,
} from './ranked';
import {
  claimOnlineRankMilestoneInSave,
  createDefaultSaveData,
  parseAndMigrateSave,
  recordOnlineRankedMatchInSave,
} from './progression';

test('Ranked MMR calculation enforces bounds, streak bonus, and tier promotions', () => {
  // Starting tier is Bronze (1000 RP)
  assert.equal(getRankTierForMmr(INITIAL_ONLINE_MMR).id, 'bronze');
  assert.equal(getRankTierForMmr(1100).id, 'silver');
  assert.equal(getRankTierForMmr(2600).id, 'starlight');
  assert.equal(getRankProgressPct(2600), 100);

  // Win streak increases RP gain compared to streak 0
  const baseWin = computeOnlineRankedDelta({
    currentMmr: 1080,
    opponentMmr: 1080,
    won: true,
    currentWinStreak: 0,
    scoreMargin: 3,
    isPvpHumanMatch: true,
  });
  const streakWin = computeOnlineRankedDelta({
    currentMmr: 1080,
    opponentMmr: 1080,
    won: true,
    currentWinStreak: 4,
    scoreMargin: 3,
    isPvpHumanMatch: true,
  });
  assert.ok(baseWin.delta >= 10);
  assert.ok(streakWin.streakBonus > 0);
  assert.ok(streakWin.delta > baseWin.delta);
  assert.equal(baseWin.promoted, true); // 1080 + >=20 crosses 1100 Silver
  assert.equal(baseWin.nextTier.id, 'silver');

  // Lower & upper MMR bounds are strictly respected
  const floorLoss = computeOnlineRankedDelta({
    currentMmr: MIN_ONLINE_MMR,
    opponentMmr: 600,
    won: false,
    currentWinStreak: 0,
  });
  assert.equal(floorLoss.nextMmr, MIN_ONLINE_MMR);

  const ceilingWin = computeOnlineRankedDelta({
    currentMmr: MAX_ONLINE_MMR,
    opponentMmr: 3500,
    won: true,
    currentWinStreak: 5,
  });
  assert.equal(ceilingWin.nextMmr, MAX_ONLINE_MMR);

  // Demotion detection works cleanly
  const demote = computeOnlineRankedDelta({
    currentMmr: 1102,
    opponentMmr: 1000,
    won: false,
    currentWinStreak: 0,
  });
  assert.equal(demote.demoted, true);
  assert.equal(demote.nextTier.id, 'bronze');
});

test('Ranked progress updates peakMmr, resets streak on loss, and sanitizes corrupt data', () => {
  let progress = createDefaultOnlineRankProgress();
  const win1 = applyOnlineMatchToRankProgress(progress, {
    won: true,
    opponentMmr: 1150,
    scoreMargin: 4,
    isPvpHumanMatch: true,
  });
  progress = win1.next;
  assert.equal(progress.wins, 1);
  assert.equal(progress.winStreak, 1);
  assert.equal(progress.peakMmr, progress.mmr);

  const loss1 = applyOnlineMatchToRankProgress(progress, {
    won: false,
    opponentMmr: 1000,
    isPvpHumanMatch: true,
  });
  assert.equal(loss1.next.winStreak, 0);
  assert.equal(loss1.next.bestWinStreak, 1);
  assert.equal(loss1.next.losses, 1);
  assert.equal(loss1.next.peakMmr, progress.peakMmr); // peakMmr never drops

  const sanitized = sanitizeOnlineRankProgress({
    mmr: 99999,
    peakMmr: 500,
    wins: -5,
    claimedTierIds: ['silver', 'invalid_tier', 'silver'],
  });
  assert.equal(sanitized.mmr, MAX_ONLINE_MMR);
  assert.equal(sanitized.peakMmr, MAX_ONLINE_MMR);
  assert.equal(sanitized.wins, 0);
  assert.deepEqual(sanitized.claimedTierIds, ['silver']);
});

test('Progression save records ranked matches, claims milestones once, and migrates legacy saves', () => {
  let save = createDefaultSaveData();
  const startCoins = save.coins;
  const startGems = save.gems;

  // Pump wins until crossing Silver (1100 RP)
  for (let i = 0; i < 6; i++) {
    const res = recordOnlineRankedMatchInSave(save, {
      won: true,
      opponentMmr: 1200,
      scoreMargin: 4,
      isPvpHumanMatch: true,
    });
    save = res.save;
  }
  assert.ok(save.onlineRank.peakMmr >= 1100);

  const claimable = getClaimableRankTiers(save.onlineRank);
  assert.ok(claimable.some((t) => t.id === 'silver'));

  const silverTier = RANK_TIERS.find((t) => t.id === 'silver')!;
  const claim1 = claimOnlineRankMilestoneInSave(save, 'silver');
  assert.equal(claim1.claimed, true);
  assert.equal(claim1.save.coins, startCoins + silverTier.rewardCoins);
  assert.equal(claim1.save.gems, startGems + silverTier.rewardGems);

  // Claiming the same milestone twice is rejected idempotently
  const claim2 = claimOnlineRankMilestoneInSave(claim1.save, 'silver');
  assert.equal(claim2.claimed, false);
  assert.equal(claim2.save.coins, claim1.save.coins);

  // Claiming an unreached milestone is rejected
  const claimHigh = claimOnlineRankMilestoneInSave(claim1.save, 'starlight');
  assert.equal(claimHigh.claimed, false);

  // Legacy save JSON without onlineRank migrates safely without losing existing coins/level
  const legacyJson = JSON.stringify({
    version: 2,
    level: 7,
    coins: 777,
    gems: 333,
    unlockedCharacterIds: ['hana', 'sora', 'kaito_m'],
    lineupIds: ['hana', 'sora', 'kaito_m'],
    controlledCharacterId: 'hana',
  });
  const migrated = parseAndMigrateSave(legacyJson);
  assert.equal(migrated.recoveredFromCorruption, false);
  assert.equal(migrated.data.level, 7);
  assert.equal(migrated.data.coins, 777);
  assert.equal(migrated.data.onlineRank.mmr, INITIAL_ONLINE_MMR);
  assert.deepEqual(migrated.data.onlineRank.claimedTierIds, []);
});
