import assert from 'node:assert/strict';
import test from 'node:test';
import { getCharacterById } from './characters';
import { CLUB_SHOP_ITEMS, purchaseClubShopItemInSave } from './clubHub';
import {
  PITY_THRESHOLDS,
  computePullCost,
  executeGachaPull,
  getBannerPityProgress,
} from './gacha';
import { ALL_STORY_MATCHES } from './modes';
import {
  SAVE_VERSION,
  STARTER_CHARACTER_IDS,
  STARTER_CONTROLLED_ID,
  STORY_SCRIPTED_CONTROLLED_ID,
  STORY_SCRIPTED_LINEUP_IDS,
  WELCOME_MAIL_ID,
  WELCOME_MAIL_REWARDS,
  buildStoryMatchRoster,
  claimAllLocalMailsInSave,
  claimLocalMailInSave,
  countUnclaimedLocalMails,
  createDefaultSaveData,
  parseAndMigrateSave,
  unlockCharacterInSave,
} from './progression';

test('New save unlocks 3 free C-tier starters (mei, haru, toma) with empty wallet and 1 Welcome Mail', () => {
  const fresh = createDefaultSaveData();

  assert.equal(fresh.version, SAVE_VERSION);
  assert.deepEqual(fresh.unlockedCharacterIds, [...STARTER_CHARACTER_IDS]);
  assert.deepEqual(fresh.unlockedCharacterIds, ['mei', 'haru', 'toma']);
  assert.deepEqual(fresh.lineupIds, ['mei', 'haru', 'toma']);
  assert.equal(fresh.controlledCharacterId, STARTER_CONTROLLED_ID);
  assert.equal(fresh.controlledCharacterId, 'mei');

  // Verify all 3 starters are C-tier and cover WS, S, MB
  for (const id of fresh.unlockedCharacterIds) {
    assert.equal(getCharacterById(id).rarity, 'C');
  }
  assert.equal(getCharacterById('mei').role, 'WS');
  assert.equal(getCharacterById('haru').role, 'S');
  assert.equal(getCharacterById('toma').role, 'MB');

  // Empty initial wallet
  assert.equal(fresh.coins, 0);
  assert.equal(fresh.gems, 0);
  assert.equal(fresh.recruitTickets, 0);
  assert.equal(fresh.specialTickets, 0);
  assert.equal(fresh.storyUseFreeLineup, false);

  // Welcome Mail is seeded and unclaimed
  assert.equal(countUnclaimedLocalMails(fresh), 1);
  const welcome = fresh.localMails?.find((m) => m.id === WELCOME_MAIL_ID);
  assert.ok(welcome, 'Welcome Mail must exist on new save');
  assert.equal(welcome.claimed, false);
  assert.deepEqual(welcome.rewards, WELCOME_MAIL_REWARDS);
});

test('Welcome Mail grants exact starter rewards once and never double-claims across reloads', () => {
  const fresh = createDefaultSaveData();

  // Claim Welcome Mail
  const firstClaim = claimLocalMailInSave(fresh, WELCOME_MAIL_ID);
  assert.equal(firstClaim.claimed, true);
  assert.equal(firstClaim.save.gems, 1600);
  assert.equal(firstClaim.save.recruitTickets, 10);
  assert.equal(firstClaim.save.coins, 500);
  assert.equal(firstClaim.save.specialTickets, 0);
  assert.equal(countUnclaimedLocalMails(firstClaim.save), 0);

  // Re-claiming fails idempotently
  const secondClaim = claimLocalMailInSave(firstClaim.save, WELCOME_MAIL_ID);
  assert.equal(secondClaim.claimed, false);
  assert.equal(secondClaim.save.gems, 1600);
  assert.equal(secondClaim.save.recruitTickets, 10);
  assert.equal(secondClaim.save.coins, 500);

  // Reloading from JSON preserves claimed state and does not re-seed unclaimed Welcome Mail
  const reloaded = parseAndMigrateSave(JSON.stringify(firstClaim.save));
  assert.equal(reloaded.recoveredFromCorruption, false);
  assert.equal(countUnclaimedLocalMails(reloaded.data), 0);
  const claimAllAfterReload = claimAllLocalMailsInSave(reloaded.data);
  assert.equal(claimAllAfterReload.claimedCount, 0);
  assert.equal(claimAllAfterReload.save.gems, 1600);
});

test('Legacy V3 save migration preserves existing roster/currencies and safely initializes V4 fields', () => {
  const legacyV3 = JSON.stringify({
    version: 3,
    coins: 950,
    gems: 1200,
    recruitTickets: 4,
    unlockedCharacterIds: ['hana', 'mio', 'rin', 'akira'],
    lineupIds: ['akira', 'mio', 'rin'],
    controlledCharacterId: 'akira',
    gachaPity: {
      pullsSinceAPlus: 3,
      pullsSinceS: 12,
      pullsSinceSPlus: 40,
      totalPulls: 40,
      history: [],
    },
  });

  const migrated = parseAndMigrateSave(legacyV3);
  assert.equal(migrated.recoveredFromCorruption, false);
  assert.equal(migrated.data.version, SAVE_VERSION);
  assert.equal(migrated.data.coins, 950);
  assert.equal(migrated.data.gems, 1200);
  assert.equal(migrated.data.recruitTickets, 4);
  assert.equal(migrated.data.specialTickets, 0);
  assert.equal(migrated.data.storyUseFreeLineup, false);
  for (const legacyId of ['hana', 'mio', 'rin', 'akira']) {
    assert.ok(
      migrated.data.unlockedCharacterIds.includes(legacyId),
      `Legacy unlocked char ${legacyId} must be preserved`
    );
  }
  assert.deepEqual(migrated.data.lineupIds, ['akira', 'mio', 'rin']);
  assert.equal(migrated.data.controlledCharacterId, 'akira');
  assert.equal(migrated.data.gachaPity.pullsSinceSS, 0);
  assert.ok(Array.isArray(migrated.data.localMails));
  assert.equal(migrated.data.localMails.length, 1);
  assert.equal(migrated.data.localMails[0].id, WELCOME_MAIL_ID);
});

test('Shop sells Special SS Ticket for 300 Gems (x1 and x10) and rejects insufficient gems', () => {
  const item = CLUB_SHOP_ITEMS.find((i) => i.id === 'shop_special_ticket_gems');
  assert.ok(item);
  assert.equal(item.currency, 'gems');
  assert.equal(item.cost, 300);

  // Insufficient gems
  const broke = purchaseClubShopItemInSave({ ...createDefaultSaveData(), gems: 299 }, 'shop_special_ticket_gems');
  assert.equal(broke.purchased, false);
  assert.equal(broke.save.gems, 299);
  assert.equal(broke.save.specialTickets, 0);

  // Buy x1
  const buy1 = purchaseClubShopItemInSave({ ...createDefaultSaveData(), gems: 3500 }, 'shop_special_ticket_gems');
  assert.equal(buy1.purchased, true);
  assert.equal(buy1.save.gems, 3200);
  assert.equal(buy1.save.specialTickets, 1);

  // Buy x10
  const buy10 = purchaseClubShopItemInSave(buy1.save, 'shop_special_ticket_gems', { quantity: 10 });
  assert.equal(buy10.purchased, true);
  assert.equal(buy10.save.gems, 200);
  assert.equal(buy10.save.specialTickets, 11);
});

test('SS Gacha banner consumes Special Tickets (not Recruit Tickets), persists SS pity, and guarantees SS at 200', () => {
  const alwaysWorstRng = () => 0.999;

  // Setup: 3 special tickets, 50 regular recruit tickets, 3000 gems
  const startSave = {
    ...createDefaultSaveData(),
    specialTickets: 3,
    recruitTickets: 50,
    gems: 3000,
  };

  // Pull 10 on SS banner: spends 3 specialTickets + 7 * 300 = 2100 gems; regular recruitTickets untouched!
  const cost = computePullCost(startSave, 'multiverse_paradox', 10);
  assert.equal(cost.canAfford, true);
  assert.equal(cost.specialTicketsNeeded, 3);
  assert.equal(cost.ticketsNeeded, 0);
  assert.equal(cost.gemsNeeded, 2100);

  const after10 = executeGachaPull(startSave, 'multiverse_paradox', 10, alwaysWorstRng);
  assert.equal(after10.batch.ok, true);
  assert.equal(after10.batch.specialTicketsSpent, 3);
  assert.equal(after10.batch.ticketsSpent, 0);
  assert.equal(after10.batch.gemsSpent, 2100);
  assert.equal(after10.save.specialTickets, 0);
  assert.equal(after10.save.recruitTickets, 50);
  assert.equal(after10.save.gems, 900);

  // Verify pullsSinceSS increments to 10 and survives JSON save/load
  assert.equal(getBannerPityProgress(after10.save, 'multiverse_paradox').pullsSinceSS, 10);
  assert.equal(after10.save.gachaPity.pullsSinceSS, 10);
  const reloaded = parseAndMigrateSave(JSON.stringify(after10.save)).data;
  assert.equal(getBannerPityProgress(reloaded, 'multiverse_paradox').pullsSinceSS, 10);
  assert.equal(reloaded.gachaPity.pullsSinceSS, 10);

  // Verify Hard Pity guarantees SS at pull 200 and resets pullsSinceSS to 0
  const nearHardPity = {
    ...createDefaultSaveData(),
    specialTickets: 1,
    gachaPity: {
      pullsSinceAPlus: 0,
      pullsSinceS: 0,
      pullsSinceSPlus: 0,
      pullsSinceSS: PITY_THRESHOLDS.SS_HARD - 1,
      totalPulls: PITY_THRESHOLDS.SS_HARD - 1,
      history: [],
      byBanner: {
        multiverse_paradox: {
          pullsSinceAPlus: 0,
          pullsSinceS: 0,
          pullsSinceSPlus: 0,
          pullsSinceSS: PITY_THRESHOLDS.SS_HARD - 1,
          totalPulls: PITY_THRESHOLDS.SS_HARD - 1,
        },
      },
    },
  };
  const guaranteed = executeGachaPull(nearHardPity, 'multiverse_paradox', 1, alwaysWorstRng);
  assert.equal(guaranteed.batch.ok, true);
  assert.equal(guaranteed.batch.results[0].rarity, 'SS');
  assert.equal(guaranteed.batch.results[0].triggeredPity, 'ss_200');
  assert.equal(getBannerPityProgress(guaranteed.save, 'multiverse_paradox').pullsSinceSS, 0);
  assert.equal(guaranteed.save.gachaPity.pullsSinceSS, 0);
});

test('Gold character buying is disabled: unlockCharacterInSave rejects locked characters without spending coins', () => {
  const richSave = { ...createDefaultSaveData(), coins: 99999 };
  const res = unlockCharacterInSave(richSave, 'hana');
  assert.equal(res.unlocked, false);
  assert.equal(res.save.coins, 99999);
  assert.equal(res.save.unlockedCharacterIds.includes('hana'), false);
});

test('Story scripted vs free-lineup toggle deploys Hinatazaka temporarily when OFF and player lineup when ON', () => {
  const fresh = createDefaultSaveData();
  const match = ALL_STORY_MATCHES[0];

  // Default OFF: deploys scripted Hinatazaka lineup (hana, mio, rin) temporarily without unlocking them
  const scripted = buildStoryMatchRoster(fresh, match, false);
  assert.equal(scripted.isScripted, true);
  assert.equal(scripted.controlledCharacterId, STORY_SCRIPTED_CONTROLLED_ID);
  assert.deepEqual(
    scripted.leftTeam.map((c) => c.id),
    [...STORY_SCRIPTED_LINEUP_IDS]
  );
  assert.deepEqual(scripted.borrowedIds, ['hana', 'mio', 'rin']);
  // Fresh save's permanent unlocked roster is untouched
  assert.deepEqual(fresh.unlockedCharacterIds, ['mei', 'haru', 'toma']);

  // Toggle ON: deploys player's custom lineup (mei, haru, toma)
  const free = buildStoryMatchRoster(fresh, match, true);
  assert.equal(free.isScripted, false);
  assert.equal(free.controlledCharacterId, 'mei');
  assert.deepEqual(
    free.leftTeam.map((c) => c.id),
    ['mei', 'haru', 'toma']
  );
  assert.deepEqual(free.borrowedIds, []);

  // Toggle state persists across JSON round-trip
  const toggledSave = { ...fresh, storyUseFreeLineup: true };
  const reloaded = parseAndMigrateSave(JSON.stringify(toggledSave)).data;
  assert.equal(reloaded.storyUseFreeLineup, true);
});
