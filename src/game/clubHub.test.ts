import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CLUB_MISSIONS,
  CLUB_SHOP_ITEMS,
  claimClubMissionInSave,
  countClaimableMissions,
  evaluateClubMissions,
  purchaseClubShopItemInSave,
} from './clubHub';
import { createDefaultSaveData, parseAndMigrateSave } from './progression';

test('Club Missions detect completion, grant rewards once, and persist claimedMissionIds', () => {
  const base = createDefaultSaveData();
  assert.equal(CLUB_MISSIONS.length, 8);
  assert.equal(countClaimableMissions(base), 1); // Welcome mission is immediately claimable

  const claimRes = claimClubMissionInSave(base, 'mission_welcome_club');
  assert.equal(claimRes.claimed, true);
  assert.equal(claimRes.save.gems, base.gems + 160);
  assert.equal(claimRes.save.recruitTickets, base.recruitTickets + 1);
  assert.equal(claimRes.save.coins, base.coins + 80);
  assert.equal(countClaimableMissions(claimRes.save), 0);

  // Double-claim must be rejected without granting extra rewards
  const dup = claimClubMissionInSave(claimRes.save, 'mission_welcome_club');
  assert.equal(dup.claimed, false);
  assert.equal(dup.save.gems, claimRes.save.gems);

  // Incomplete mission cannot be claimed
  const early = claimClubMissionInSave(claimRes.save, 'mission_story_3');
  assert.equal(early.claimed, false);

  // Save round-trip preserves claimedMissionIds
  const { data } = parseAndMigrateSave(JSON.stringify(claimRes.save));
  assert.deepEqual(data.claimedMissionIds, ['mission_welcome_club']);
  assert.equal(evaluateClubMissions(data)[0].claimed, true);
});

test('Club Exchange Shop purchases Tickets, Tiered Fragments, and EXP Books while rejecting insufficient funds', () => {
  assert.equal(CLUB_SHOP_ITEMS.length, 19);

  // Starter coins (0) cannot afford 300-coin ticket
  const broke = purchaseClubShopItemInSave(createDefaultSaveData(), 'shop_ticket_coins');
  assert.equal(broke.purchased, false);

  // Rich club can buy ticket, tiered fragments, and EXP strategy book
  let save = { ...createDefaultSaveData(), coins: 1000, gems: 500 };

  const ticketBuy = purchaseClubShopItemInSave(save, 'shop_ticket_coins');
  assert.equal(ticketBuy.purchased, true);
  assert.equal(ticketBuy.save.coins, 700);
  assert.equal(ticketBuy.save.recruitTickets, save.recruitTickets + 1);
  save = ticketBuy.save;

  const fragBuy = purchaseClubShopItemInSave(save, 'shop_frag_a');
  assert.equal(fragBuy.purchased, true);
  assert.equal(fragBuy.save.coins, 610);
  assert.equal(fragBuy.save.tieredFragments.A, 1);
  save = fragBuy.save;

  const expBuy = purchaseClubShopItemInSave(save, 'shop_exp_book');
  assert.equal(expBuy.purchased, true);
  assert.equal(expBuy.save.coins, 430);
  assert.ok(expBuy.save.level >= 2);
  assert.ok(expBuy.save.gems > save.gems); // Level-up gem bonus granted!
  save = expBuy.save;

  const gemTicket = purchaseClubShopItemInSave(save, 'shop_ticket_gems');
  assert.equal(gemTicket.purchased, true);
  assert.equal(gemTicket.save.gems, save.gems - 150);
  assert.equal(gemTicket.save.recruitTickets, save.recruitTickets + 1);
});

test('Court Skins registry, Shop purchase/equip, mode priority rules, and SaveData migration invariants', async () => {
  const {
    ALL_COURT_SKINS,
    ALL_COURT_THEMES,
    ALL_MODE_COURT_THEMES,
    getCourtThemeDef,
    resolveEffectiveCourtTheme,
  } = await import('./courtThemes');
  const {
    equipCourtSkinInSave,
    purchaseCourtSkinInSave,
    setOverrideStoryCourtWithSkinInSave,
  } = await import('./clubHub');

  assert.equal(ALL_MODE_COURT_THEMES.length, 6);
  assert.equal(ALL_COURT_SKINS.length, 8);
  assert.equal(ALL_COURT_THEMES.length, 14);

  // Verify pricing and Vietnamese rarity tiers
  assert.equal(getCourtThemeDef('skin_hinatazaka').price, 0);
  assert.equal(getCourtThemeDef('skin_hinatazaka').skinTier, 'Thường');
  assert.equal(getCourtThemeDef('skin_aoba').price, 1200);
  assert.equal(getCourtThemeDef('skin_aoba').currency, 'coins');
  assert.equal(getCourtThemeDef('skin_midori').price, 2200);
  assert.equal(getCourtThemeDef('skin_midori').skinTier, 'Hiếm');
  assert.equal(getCourtThemeDef('skin_kaze').price, 2500);
  assert.equal(getCourtThemeDef('skin_akatsuki').price, 220);
  assert.equal(getCourtThemeDef('skin_akatsuki').currency, 'gems');
  assert.equal(getCourtThemeDef('skin_akatsuki').skinTier, 'Sử Thi');
  assert.equal(getCourtThemeDef('skin_shirayuki').price, 260);
  assert.equal(getCourtThemeDef('skin_kurogane').price, 380);
  assert.equal(getCourtThemeDef('skin_hoshizora').price, 600);
  assert.equal(getCourtThemeDef('skin_hoshizora').skinTier, 'Huyền Thoại');

  // Default SaveData has skin_hinatazaka unlocked and equippedCourtSkin === null
  let save = createDefaultSaveData();
  assert.deepEqual(save.ownedCourtSkins, ['skin_hinatazaka']);
  assert.equal(save.equippedCourtSkin, null);
  assert.equal(save.overrideStoryCourtWithSkin, false);

  // Insufficient funds rejected
  assert.equal(purchaseCourtSkinInSave(save, 'skin_aoba').purchased, false);

  // Purchase skin_aoba with coins -> deducts 1200 coins, adds to ownedCourtSkins, and auto-equips
  save = { ...save, coins: 2000, gems: 700 };
  const buyAoba = purchaseCourtSkinInSave(save, 'skin_aoba');
  assert.equal(buyAoba.purchased, true);
  assert.equal(buyAoba.save.coins, 800);
  assert.ok(buyAoba.save.ownedCourtSkins.includes('skin_aoba'));
  assert.equal(buyAoba.save.equippedCourtSkin, 'skin_aoba');
  save = buyAoba.save;

  // Purchase skin_hoshizora with gems -> deducts 600 gems and auto-equips
  const buyHoshi = purchaseCourtSkinInSave(save, 'skin_hoshizora');
  assert.equal(buyHoshi.purchased, true);
  assert.equal(buyHoshi.save.gems, 100);
  assert.equal(buyHoshi.save.equippedCourtSkin, 'skin_hoshizora');
  save = buyHoshi.save;

  // Priority rules in resolveEffectiveCourtTheme
  // 1) Quick Match uses equippedCourtSkin by default, or selectedCourtTheme when chosen
  assert.equal(
    resolveEffectiveCourtTheme({
      mode: 'quick',
      equippedCourtSkin: save.equippedCourtSkin,
      overrideStoryCourtWithSkin: false,
      modeDefaultTheme: 'gym_morning',
      ownedCourtSkins: save.ownedCourtSkins,
    }),
    'skin_hoshizora'
  );
  assert.equal(
    resolveEffectiveCourtTheme({
      mode: 'quick',
      selectedCourtTheme: 'night_court',
      equippedCourtSkin: save.equippedCourtSkin,
      overrideStoryCourtWithSkin: false,
      modeDefaultTheme: 'gym_morning',
      ownedCourtSkins: save.ownedCourtSkins,
    }),
    'night_court'
  );

  // 2) Story / Tournament / Event keep modeDefaultTheme when overrideStoryCourtWithSkin === false
  assert.equal(
    resolveEffectiveCourtTheme({
      mode: 'story',
      equippedCourtSkin: save.equippedCourtSkin,
      overrideStoryCourtWithSkin: false,
      modeDefaultTheme: 'championship_hall',
      ownedCourtSkins: save.ownedCourtSkins,
    }),
    'championship_hall'
  );

  // 3) When overrideStoryCourtWithSkin === true, Story / Tournament / Event use equippedCourtSkin
  save = setOverrideStoryCourtWithSkinInSave(save, true);
  assert.equal(
    resolveEffectiveCourtTheme({
      mode: 'story',
      equippedCourtSkin: save.equippedCourtSkin,
      overrideStoryCourtWithSkin: save.overrideStoryCourtWithSkin,
      modeDefaultTheme: 'championship_hall',
      ownedCourtSkins: save.ownedCourtSkins,
    }),
    'skin_hoshizora'
  );

  // Unequip to null
  const unequipRes = equipCourtSkinInSave(save, null);
  assert.equal(unequipRes.equipped, true);
  assert.equal(unequipRes.save.equippedCourtSkin, null);

  // Migration invariant: unowned equippedCourtSkin resets to null, skin_hinatazaka is always included
  const migrated = parseAndMigrateSave(
    JSON.stringify({
      ...save,
      ownedCourtSkins: ['skin_aoba'],
      equippedCourtSkin: 'skin_kurogane', // not owned!
    })
  ).data;
  assert.ok(migrated.ownedCourtSkins.includes('skin_hinatazaka'));
  assert.ok(migrated.ownedCourtSkins.includes('skin_aoba'));
  assert.equal(migrated.equippedCourtSkin, null);
});

